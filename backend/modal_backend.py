"""Deploy with: python -m modal deploy --strategy=recreate modal_backend.py"""

import logging
import os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import modal

from contract_runtime import ACCEPTANCE_ROOT, STARTER, TEMPLATE_ROOT, UserRuntimes, acceptance_image
from contract_agent import build_contract
from opencode_runner import build_with_opencode
from studio_server import Handler, Studio, run_build

APP_NAME = "stella-studio-api"
LOGGER = logging.getLogger(__name__)
PORT = 8090
STORE = Path("/studio-data")
app = modal.App(APP_NAME)
projects = modal.Volume.from_name("stella-studio-projects", create_if_missing=True)
activity = modal.Dict.from_name("stella-studio-build-activity", create_if_missing=True)
recovery = modal.Dict.from_name("stella-studio-build-recovery", create_if_missing=True)
model_secret_name = os.environ.get("STELLA_MODEL_SECRET", "").strip()
model_url_override = os.environ.get("STELLA_MODEL_URL_OVERRIDE", "").strip()
agent_runner_name = os.environ.get("STELLA_AGENT_RUNNER", "opencode" if model_secret_name else "studio").strip()
model_secrets = [modal.Secret.from_name(model_secret_name)] if model_secret_name else []


def with_workspace_sources(base):
    return (
        # Modal imports this module again inside its containers. Keep the Secret selection identical.
        base.env({"STELLA_MODEL_SECRET": model_secret_name,
                  "STELLA_AGENT_RUNNER": agent_runner_name,
                  "STELLA_MODEL_URL_OVERRIDE": model_url_override})
        .add_local_python_source("contract_runtime", "contract_agent", "stellar_reference", "studio_server",
                                 "acceptance_policy", "opencode_runner")
        .add_local_dir(STARTER, "/root/contracts/starter",
                       ignore=["target/**", "**/__pycache__/**", ".env*"])
        .add_local_dir(TEMPLATE_ROOT, "/root/contracts/templates", ignore=["**/__pycache__/**", ".env*"])
        .add_local_dir(ACCEPTANCE_ROOT, "/root/acceptance")
        .add_local_dir(Path(__file__).resolve().parent / "docs" / "stellar", "/root/docs/stellar")
    )


@app.function(image=with_workspace_sources(acceptance_image.pip_install("mcp==1.30.0")), timeout=5400,
              retries=modal.Retries(max_retries=2, initial_delay=5.0), max_containers=2, secrets=model_secrets)
def build_workspace(owner, project_id, sources, prompt, acceptance_profile=None):
    # Model inference runs outside the sandbox and can outlast an idle timeout.
    deployed_app = modal.App.lookup(APP_NAME)
    runtimes = UserRuntimes(deployed_app, idle_timeout=None)
    runner = (partial(build_with_opencode, modal_app=deployed_app, model_secret_name=model_secret_name)
              if agent_runner_name == "opencode" else build_contract)
    build_id = modal.current_function_call_id()
    try:
        return run_build(runtimes, owner, project_id, sources, prompt,
                         lambda events: activity.put(build_id, events), acceptance_profile=acceptance_profile,
                         agent_runner=runner, recovery=recovery.get(build_id) if prompt else None,
                         save_recovery=lambda saved: recovery.put(build_id, saved))
    finally:
        try:
            runtimes.close(user_id=owner, project_id=project_id)
        except modal.exception.Error:
            LOGGER.warning("Could not release the build sandbox")


def enqueue_build(owner, project_id, sources, prompt, acceptance_profile):
    return build_workspace.spawn(owner, project_id, sources, prompt, acceptance_profile).object_id


def fetch_build(build_id):
    return modal.FunctionCall.from_id(build_id).get(timeout=0)


@app.function(
    image=with_workspace_sources(modal.Image.debian_slim(python_version="3.11")),
    volumes={str(STORE): projects},
    max_containers=1,
    secrets=model_secrets,
)
@modal.web_server(PORT, label="stella-studio-api", startup_timeout=60, requires_proxy_auth=True)
def workspace_api():
    Handler.studio = Studio(STORE / "studio.sqlite3", spawn_build=enqueue_build,
                            fetch_build=fetch_build, fetch_activity=activity.get, fetch_recovery=recovery.get,
                            checkpoint=projects.commit)
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
