"""Deploy with: python -m modal deploy --strategy=recreate modal_backend.py"""

import logging
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import sleep, time
from uuid import uuid4

import modal

from contract_runtime import ACCEPTANCE_ROOT, STARTER, TEMPLATE_ROOT, UserRuntimes, acceptance_image
from contract_agent import build_contract
from chain_agent import authoring_image
from chain_runtime import ROOT as CHAIN_PROJECTS
from opencode_runner import build_with_opencode
from studio_server import Handler, Studio, recovery_delay, run_build

APP_NAME = os.environ.get("CHAINWORK_MODAL_APP", "chainwork-studio-api")
STORE_PREFIX = APP_NAME.removesuffix("-api")
LOGGER = logging.getLogger(__name__)
PORT = 8090
STORE = Path("/studio-data")
app = modal.App(APP_NAME)
projects = modal.Volume.from_name(f"{STORE_PREFIX}-projects", create_if_missing=True)
activity = modal.Dict.from_name(f"{STORE_PREFIX}-build-activity", create_if_missing=True)
recovery = modal.Dict.from_name(f"{STORE_PREFIX}-build-recovery", create_if_missing=True)
pending_builds = modal.Dict.from_name(f"{STORE_PREFIX}-pending-builds", create_if_missing=True)
finished_builds = modal.Dict.from_name(f"{STORE_PREFIX}-finished-builds", create_if_missing=True)
JOB_PREFIX = "studio-"
model_secret_name = os.environ.get("STELLA_MODEL_SECRET", "").strip()
model_url_override = os.environ.get("STELLA_MODEL_URL_OVERRIDE", "").strip()
agent_runner_name = os.environ.get("STELLA_AGENT_RUNNER", "opencode" if model_secret_name else "studio").strip()
model_secrets = [modal.Secret.from_name(model_secret_name)] if model_secret_name else []
sui_docs_secret = os.environ.get("CHAINWORK_SUI_DOCS_SECRET", "").strip()
build_secrets = model_secrets + ([modal.Secret.from_name(sui_docs_secret)] if sui_docs_secret else [])


def with_workspace_sources(base):
    return (
        # Modal imports this module again inside its containers. Keep the Secret selection identical.
        base.env({"CHAINWORK_MODAL_APP": APP_NAME, "CHAINWORK_SUI_DOCS_SECRET": sui_docs_secret,
                  "STELLA_MODEL_SECRET": model_secret_name,
                  "STELLA_AGENT_RUNNER": agent_runner_name,
                  "STELLA_MODEL_URL_OVERRIDE": model_url_override})
        .add_local_python_source("contract_runtime", "contract_agent", "stellar_reference", "studio_server",
                                 "acceptance_policy", "opencode_runner", "chain_runtime", "chain_agent")
        .add_local_dir(STARTER, "/root/contracts/starter",
                       ignore=["target/**", "**/__pycache__/**", ".env*"])
        .add_local_dir(TEMPLATE_ROOT, "/root/contracts/templates", ignore=["**/__pycache__/**", ".env*"])
        .add_local_dir(ACCEPTANCE_ROOT, "/root/acceptance")
        .add_local_dir(CHAIN_PROJECTS, "/root/chain_projects", ignore=["**/target/**", "**/out/**", "**/cache/**"])
        .add_local_dir(Path(__file__).resolve().parent / "docs" / "stellar", "/root/docs/stellar")
    )


@app.function(image=with_workspace_sources(authoring_image(acceptance_image.pip_install("mcp==1.30.0"))), timeout=5400,
              retries=modal.Retries(max_retries=2, initial_delay=5.0), max_containers=2, secrets=build_secrets)
def build_workspace(owner, project_id, sources, prompt, acceptance_profile=None, *, job_id=None, resume=None,
                    chain="stellar"):
    build_id = modal.current_function_call_id()
    if job_id:
        # Wait for the dispatcher to register this call before using the GPU.
        for _ in range(20):
            job = pending_builds.get(job_id)
            if not job or (job["call_id"] and job["call_id"] != build_id):
                return None
            if job["call_id"] == build_id:
                break
            sleep(0.5)
        else:
            return None
    # Model inference runs outside the sandbox and can outlast an idle timeout.
    deployed_app = modal.App.lookup(APP_NAME)
    runtimes = UserRuntimes(deployed_app, idle_timeout=None)
    runner = (partial(build_with_opencode, modal_app=deployed_app, model_secret_name=model_secret_name)
              if agent_runner_name == "opencode" else build_contract)
    try:
        return run_build(runtimes, owner, project_id, sources, prompt,
                         lambda events: activity.put(build_id, events), acceptance_profile=acceptance_profile,
                         agent_runner=runner, recovery=(recovery.get(build_id) or resume) if prompt else None,
                         save_recovery=lambda saved: recovery.put(build_id, saved), chain=chain)
    finally:
        try:
            runtimes.close(user_id=owner, project_id=project_id, chain=chain)
        except modal.exception.Error:
            LOGGER.warning("Could not release the build sandbox")


def enqueue_build(owner, project_id, sources, prompt, acceptance_profile, *, previous_call_id=None, chain="stellar"):
    inputs = (owner, project_id, sources, prompt, acceptance_profile)
    chain_args = {"chain": chain} if chain != "stellar" else {}
    if not prompt:
        return build_workspace.spawn(*inputs, **chain_args).object_id
    job_id = JOB_PREFIX + uuid4().hex
    pending_builds.put(job_id, {"inputs": inputs, "call_id": previous_call_id,
                                "retry_at": 0, "retries": 0, "resume": None, **chain_args})
    try:
        dispatch_builds.spawn()
    except modal.exception.Error:
        LOGGER.warning("The scheduled dispatcher will start the queued build")
    return job_id


def poll_worker(call_id):
    try:
        return modal.FunctionCall.from_id(call_id).get(timeout=0)
    except (modal.exception.FunctionTimeoutError, modal.exception.OutputExpiredError):
        return None
    except (TimeoutError, modal.exception.TimeoutError, modal.exception.ConnectionError, modal.exception.ServiceError):
        raise TimeoutError from None
    except Exception as error:
        LOGGER.warning("Build worker ended: %s", type(error).__name__)
        return None


def verified_result(result):
    return result and result[1] == "passed" and result[4] is not None


def advance_build(job_id, job, now):
    chain_args = {"chain": job["chain"]} if "chain" in job else {}
    call_id = job["call_id"]
    if not call_id:
        if job["retry_at"] <= now:
            call = build_workspace.spawn(*job["inputs"], job_id=job_id, resume=job["resume"], **chain_args)
            pending_builds.put(job_id, {**job, "call_id": call.object_id})
        return
    try:
        result = poll_worker(call_id)
    except TimeoutError:
        return
    if verified_result(result):
        try:
            finished_builds.put(job_id, {"result": result})
        except modal.exception.RequestSizeError:
            finished_builds.put(job_id, {"call_id": call_id})
        pending_builds.pop(job_id, None)
        recovery.pop(call_id, None)
        return
    saved = recovery.get(call_id) or job["resume"] or {}
    inputs = job["inputs"]
    sources = result[0] if result else saved.get("sources", inputs[2])
    attempts = job["retries"] + 1
    pending_builds.put(job_id, {
        "inputs": (*inputs[:2], sources, *inputs[3:]), "call_id": None,
        "retry_at": now + recovery_delay(attempts - 1), "retries": attempts,
        "resume": {"sources": sources, "diagnostics": saved.get("diagnostics", ""), "next_turn": 1}, **chain_args,
    })
    recovery.pop(call_id, None)


@app.function(schedule=modal.Period(minutes=1), timeout=120, max_containers=1,
              image=with_workspace_sources(modal.Image.debian_slim(python_version="3.11")))
def dispatch_builds():
    for job_id, job in pending_builds.items():
        try:
            advance_build(job_id, job, time())
        except Exception:
            LOGGER.warning("Could not dispatch a Studio build this cycle")


def fetch_build(build_id):
    if build_id.startswith(JOB_PREFIX):
        pending = pending_builds.get(build_id)
        result = finished_builds.get(build_id)
        if result:
            if "result" in result:
                return result["result"]
            build_id = result["call_id"]
        elif pending is not None:
            if pending["call_id"]:
                result = poll_worker(pending["call_id"])
                if verified_result(result):
                    return result
            raise TimeoutError
        else:
            raise modal.exception.OutputExpiredError("The saved build record expired.")
    return modal.FunctionCall.from_id(build_id).get(timeout=0)


def fetch_activity(build_id):
    if build_id.startswith(JOB_PREFIX):
        job = pending_builds.get(build_id)
        if not job or not job["call_id"]:
            return ["Studio is working on your project"]
        build_id = job["call_id"]
    return activity.get(build_id)


@app.function(
    image=with_workspace_sources(modal.Image.debian_slim(python_version="3.11")),
    volumes={str(STORE): projects},
    max_containers=1,
    secrets=model_secrets,
)
@modal.web_server(PORT, label=APP_NAME, startup_timeout=60, requires_proxy_auth=True)
def workspace_api():
    Handler.studio = Studio(STORE / "studio.sqlite3", spawn_build=enqueue_build,
                            fetch_build=fetch_build, fetch_activity=fetch_activity, fetch_recovery=recovery.get,
                            adopt_build=enqueue_build, checkpoint=projects.commit)
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    Thread(target=Handler.studio.recover_existing, daemon=True).start()
