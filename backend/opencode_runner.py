"""Draft project source with OpenCode and verify it in Studio's offline runtime."""

import json
import logging
import re
from secrets import token_urlsafe
from collections.abc import Callable
from time import monotonic, sleep
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import modal
import modal.experimental
from modal.exception import Error as ModalError
from modal.stream_type import StreamType

from acceptance_policy import suite_instructions
from contract_agent import (
    APP_REQUEST, PREVIEW_REQUEST, RETRYABLE_MODEL_STATUS, AgentBuildError, AgentResult, AgentUnavailable, ModelEndpoint,
    build_contract, build_output, repair_context, repair_sdk_compile_errors,
)
from contract_runtime import MAX_SOURCE_BYTES, PROJECT, SOURCE_PATHS, STARTER, TEMPLATES, ContractRuntime, read_template
from stellar_reference import DOC_TOPICS, read_stellar_docs

OPENCODE_VERSION = "2.4.3"
MODEL_STARTUP_BUDGET = 300
OPENCODE_BUDGET = 555
INITIAL_DRAFT_SECONDS = 240
REPAIR_DRAFT_SECONDS = 75
PREVIEW_DRAFT_SECONDS = 130
MAX_DRAFT_ATTEMPTS = 6
STOP_GRACE_SECONDS = 20
CONTRACT_PATHS = ("src/lib.rs", "src/test.rs")
PREVIEW_PATHS = ("preview/index.html", "preview/app.js")
PREVIEW_FILES = tuple(path for path in SOURCE_PATHS if path.startswith("preview/"))
PREVIEW_WORKSPACE = "/workspace/preview-draft"
REPAIR_REQUEST = re.compile(r"\b(?:fix|repair|debug|failing|compile error|build error)\b", re.IGNORECASE)
LOGGER = logging.getLogger(__name__)
OPENCODE_ENV = {
    "OPENCODE_DISABLE_MODELS_FETCH": "1",
    "OPENCODE_DISABLE_AUTOUPDATE": "1",
    "OPENCODE_DISABLE_FREE_MODELS": "1",
    "OPENCODE_DISABLE_DEFAULT_PLUGINS": "1",
}
# The Modal proxy injects the model credential on HTTPS requests over HTTP/1.1.
# Bridge OpenCode's streaming client through Python's HTTP/1.1 transport.
OPENCODE_MODEL_BRIDGE = """
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

upstream = sys.argv[1] + "/chat/completions"
opener = build_opener(NoRedirect())

class Completions(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/v1/chat/completions":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", 0))
        if not 0 < length <= 2_000_000:
            self.send_error(413)
            return
        request = Request(upstream, data=self.rfile.read(length), headers={"Content-Type": "application/json"})
        try:
            response = opener.open(request, timeout=100)
        except HTTPError as error:
            response = error
        except OSError:
            self.send_error(502)
            return
        with response:
            self.send_response(response.status)
            self.send_header("Content-Type", response.headers.get("Content-Type", "application/json"))
            self.end_headers()
            for line in response:
                self.wfile.write(line)

ThreadingHTTPServer(("127.0.0.1", 9080), Completions).serve_forever()
"""
OPENCODE_REQUEST = """
import base64
import json
import os
import sys
from urllib.request import Request, urlopen

credential = base64.b64encode(("opencode:" + os.environ["OPENCODE_PASSWORD"]).encode()).decode()
headers = {"Authorization": "Basic " + credential, "Content-Type": "application/json"}

def request(path, data, timeout):
    req = Request("http://127.0.0.1:4096" + path, data=json.dumps(data).encode(), headers=headers)
    with urlopen(req, timeout=timeout) as response:
        return json.load(response)["data"] if response.status != 204 else None

session = request("/api/session", {"location": {"directory": os.getcwd()}, "title": "Studio build"}, 10)
session_id = session["id"]
request(f"/api/session/{session_id}/prompt", {"text": json.loads(sys.argv[1]), "agent": "studio"}, 10)
wait_path = f"/api/experimental/session/{session_id}/wait"
try:
    request(wait_path, {}, int(sys.argv[2]))
except TimeoutError:
    request(f"/api/session/{session_id}/interrupt", {}, 5)
    request(wait_path, {}, 5)
"""
opencode_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ca-certificates", "nodejs", "npm", "ripgrep")
    .run_commands(f"npm install --global --no-audit --no-fund @opencode/cli@{OPENCODE_VERSION}")
    .run_commands(f"mkdir -p {PROJECT}/src {PROJECT}/preview")
    .add_local_file(STARTER / "Cargo.toml", f"{PROJECT}/Cargo.toml", copy=True)
)

STUDIO_INSTRUCTIONS = (
    "You write Soroban SDK 30 projects for Stellar Studio. Work from the current source and the user's request. "
    "Identify each required actor, permission and state transition. Use the smallest public interface that "
    "covers the requested workflow. Write tests for success, explicitly unauthorized actors, and state that "
    "must remain unchanged on failure. Keep negative tests specific. Trace the generated SDK client's error "
    "type before asserting an exact error. Use named test parameters with their contract types for MockAuthInvoke "
    "and pass those same values to the client. Use distinct actors and satisfy other preconditions so each "
    "business-rule test reaches the intended guard. For a user asking to fix tests, preserve the contract unless "
    "the failure shows that the contract violates the request. "
    "Implement changes directly in the allowed files. Copy techniques from the provided verified examples, "
    "and prefer the workspace's pinned SDK over online examples. If a preview is requested, use native HTML, "
    "CSS and JavaScript. The preview is an offline simulation. Build the requested interactions and use "
    "type=button handlers, since the sandbox blocks form submissions. "
    "Studio performs the actual compiler, contract and browser checks after each draft. Use its exact "
    "diagnostics to repair the cause. Explain material assumptions in your short summary."
)


def opencode_config(model: str, paths=SOURCE_PATHS) -> dict:
    return {
        "model": "studio/contract",
        "default_agent": "studio",
        "snapshots": False,
        "agents": {"studio": {"mode": "primary", "steps": 12, "system": STUDIO_INSTRUCTIONS}},
        "providers": {"studio": {
            "package": "@opencode/ai/providers/openai-compatible",
            "settings": {"baseURL": "http://127.0.0.1:9080/v1"},
            "models": {"contract": {
                "modelID": model,
                "limit": {"context": 32768, "output": 4096},
                "capabilities": {"tools": True, "input": ["text"], "output": ["text"]},
                "body": {"temperature": 0.2, "chat_template_kwargs": {"enable_thinking": False}},
            }},
        }},
        "permissions": [
            {"action": "*", "resource": "*", "effect": "deny"},
            *({"action": action, "resource": "*", "effect": "allow"} for action in ("read", "glob", "grep")),
            *({"action": "edit", "resource": path, "effect": "allow"} for path in paths),
        ],
    }


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def wait_for_model(endpoint: ModelEndpoint, report: Callable[[str], None]) -> None:
    """Start the scale-to-zero GPU and wait until the configured model is served."""
    headers = {"Authorization": f"Bearer {endpoint.key}"} if endpoint.key else {}
    request = Request(endpoint.base_url.rstrip("/") + "/models", headers=headers)
    opener = build_opener(NoRedirect())
    deadline = monotonic() + MODEL_STARTUP_BUDGET
    warming = False
    while (remaining := deadline - monotonic()) > 0:
        try:
            with opener.open(request, timeout=min(12, remaining)) as response:
                models = json.load(response)["data"]
            if endpoint.model not in {model["id"] for model in models}:
                raise RuntimeError("The model endpoint did not list the configured Qwen model.")
            return
        except HTTPError as error:
            error.close()
            if error.code not in RETRYABLE_MODEL_STATUS:
                raise RuntimeError(f"The model readiness check failed with HTTP {error.code}.") from error
        except (TimeoutError, URLError):
            pass
        except (KeyError, TypeError, ValueError) as error:
            raise RuntimeError("The model endpoint returned an invalid model list.") from error
        if not warming:
            warming = True
            report("Waiting for the Studio agent to start")
        sleep(max(0, min(5, deadline - monotonic())))
    raise RuntimeError("Qwen did not become ready within five minutes.")


def build_with_opencode(
    prompt: str, runtime: ContractRuntime, endpoint: ModelEndpoint, report: Callable[[str], None],
    *, acceptance_profile: str | None, modal_app: modal.App, model_secret_name: str,
) -> AgentResult:
    initial = {path: runtime.read_source(path) for path in SOURCE_PATHS}
    if any(prompt.strip() == template["prompt"] and initial == read_template(template["id"])
           for template in TEMPLATES):
        return build_contract(prompt, runtime, endpoint, report, acceptance_profile=acceptance_profile)

    url = urlsplit(endpoint.base_url)
    if url.scheme != "https" or not url.hostname or url.username or url.password or not model_secret_name:
        raise AgentBuildError("OpenCode needs an HTTPS model endpoint and its Modal secret.", initial, None)
    policy = modal.experimental.OutboundPolicy().with_header_replacement(
        domain=url.hostname, secret=modal.Secret.from_name(model_secret_name),
        headers={"Authorization": "Bearer $STELLA_MODEL_API_KEY"},
    )
    sources = initial.copy()
    verified = None
    sandbox = None
    try:
        wait_for_model(endpoint, report)
    except RuntimeError as error:
        raise AgentUnavailable(str(error), sources, verified) from error
    try:
        deadline = monotonic() + OPENCODE_BUDGET
        report("Opening your Studio workspace")
        sandbox = modal.Sandbox.create(
            "sleep", "infinity", app=modal_app, image=opencode_image,
            _experimental_outbound_policy=policy, timeout=OPENCODE_BUDGET + 30, cpu=2, memory=4096,
        )
        files = sandbox.filesystem
        files.write_text(json.dumps(opencode_config(endpoint.model)), f"{PROJECT}/opencode.json")
        for path, contents in initial.items():
            files.write_text(contents, f"{PROJECT}/{path}")
        files.make_directory(f"{PROJECT}/stellar-reference")
        for topic in DOC_TOPICS:
            files.write_text(read_stellar_docs(topic), f"{PROJECT}/stellar-reference/{topic}.md")
        loan_example = read_template("loan-requests")
        files.write_text(loan_example["src/test.rs"], f"{PROJECT}/stellar-reference/authorization-tests.rs")
        files.write_text(loan_example["src/lib.rs"], f"{PROJECT}/stellar-reference/contract-example.rs")

        instructions = (
            f"{prompt}\n\nUse stellar-reference/soroban-contracts.md for the pinned SDK patterns and "
            "stellar-reference/authorization-tests.rs for concrete SDK 30 authorization tests. "
            "Use stellar-reference/preview-design.md when editing the interface."
        )
        starter = read_template("starter")
        requested_app = bool(APP_REQUEST.search(prompt))
        requested_preview = requested_app or bool(PREVIEW_REQUEST.search(prompt))
        separate_preview = requested_app or (requested_preview and initial == starter)
        requirements = suite_instructions(acceptance_profile)
        if requirements:
            instructions += "\n\n" + requirements
        if initial == starter and requested_app:
            files.make_directory(PREVIEW_WORKSPACE)
            files.make_directory(f"{PREVIEW_WORKSPACE}/preview")
            files.write_text(json.dumps(opencode_config(endpoint.model, PREVIEW_FILES)), f"{PREVIEW_WORKSPACE}/opencode.json")
            for path in PREVIEW_FILES:
                files.write_text(initial[path], f"{PREVIEW_WORKSPACE}/{path}")
            files.make_directory(f"{PREVIEW_WORKSPACE}/stellar-reference")
            files.write_text(read_stellar_docs("preview-design"), f"{PREVIEW_WORKSPACE}/stellar-reference/preview-design.md")
        if initial != starter and (requested_app or REPAIR_REQUEST.search(prompt)):
            report("Reproducing the existing build")
            verified = runtime.build_and_test(report, acceptance_profile=acceptance_profile)
        server_env = {**OPENCODE_ENV, "OPENCODE_PASSWORD": token_urlsafe(32)}
        sandbox.exec(
            "python", "-c", OPENCODE_MODEL_BRIDGE, endpoint.base_url.rstrip("/"), timeout=OPENCODE_BUDGET,
            stdout=StreamType.DEVNULL, stderr=StreamType.DEVNULL,
        )
        sandbox.exec(
            "opencode", "serve", "--hostname", "127.0.0.1", "--port", "4096",
            workdir=PROJECT, env=server_env, timeout=OPENCODE_BUDGET,
            stdout=StreamType.DEVNULL, stderr=StreamType.DEVNULL,
        )
        ready = sandbox.exec(
            "python", "-c",
            "import socket, time\n"
            "for _ in range(40):\n"
            "    try:\n"
            "        with socket.create_connection(('127.0.0.1', 4096), timeout=0.25):\n"
            "            break\n"
            "    except OSError:\n"
            "        time.sleep(0.25)\n"
            "else:\n"
            "    raise SystemExit(1)",
            timeout=12,
        )
        if ready.wait():
            raise AgentBuildError("The isolated OpenCode server did not start.", sources, verified)

        def start_draft(message, workdir, seconds):
            return sandbox.exec(
                "python", "-c", OPENCODE_REQUEST, json.dumps(message), str(seconds),
                workdir=workdir, env=server_env, timeout=seconds + STOP_GRACE_SECONDS,
                stdout=StreamType.DEVNULL, stderr=StreamType.DEVNULL,
            )

        no_changes = False
        for attempt in range(MAX_DRAFT_ATTEMPTS):
            remaining = int(deadline - monotonic()) - STOP_GRACE_SECONDS
            if remaining < 10:
                break
            message = instructions
            diagnostics = build_output(verified) if verified else {}
            stage = diagnostics.get("failed_stage")
            contract_missing = any(sources[path] == starter[path] for path in CONTRACT_PATHS)
            preview_missing = any(sources[path] == starter[path] for path in PREVIEW_PATHS)
            turn_budget = INITIAL_DRAFT_SECONDS if sources == initial else REPAIR_DRAFT_SECONDS
            protected = ()
            preview_process = None
            if separate_preview and requested_app and contract_missing and not stage:
                if attempt == 0 and initial == starter:
                    report("Studio is drafting the contract and preview")
                    preview_process = start_draft(
                        f"{prompt}\n\nBuild just the simulated browser preview. Edit only preview/index.html, "
                        "preview/app.js, and preview/style.css. Use stellar-reference/preview-design.md. "
                        "Keep the interface compact and exercise the requested roles and actions. " + requirements,
                        PREVIEW_WORKSPACE, min(remaining, PREVIEW_DRAFT_SECONDS),
                    )
                else:
                    report("Studio is drafting the contract and tests")
                message += ("\n\nIn this turn, implement the smart contract and its tests first. Edit only "
                            "src/lib.rs and src/test.rs. Studio will combine the contract with the separate preview.")
                protected = PREVIEW_FILES
            elif separate_preview and preview_missing and verified and stage in (None, "browser acceptance", "preview build"):
                report("Studio is building the browser preview")
                message += ("\n\nIn this turn, only edit files under preview/. The existing contract is the source "
                            "of truth. Build the requested interactive demo. Update index.html, app.js and style.css "
                            "together, including the handlers for every visible action.")
                if stage:
                    message += "\n\nPreview verification failed:\n" + diagnostics["log"]
                turn_budget = PREVIEW_DRAFT_SECONDS
                protected = CONTRACT_PATHS
            elif stage:
                report("Studio is refining the draft after a check")
                message = (
                    f"Fix the specific {stage} failure below. Make the smallest change that addresses the cause "
                    "and stop after saving it. Leave working features and unrelated files alone. If a contract "
                    "call succeeded when the test expected rejection, fix the contract rule and preserve the "
                    "test assertion. Only change test setup if it misrepresents an actor or SDK behavior.\n\n"
                    f"Original request for context:\n{prompt}\n\n"
                    f"Studio verification failed:\n{diagnostics['log']}\n\n{repair_context(diagnostics, sources)}"
                )
                if requirements:
                    message += "\n\n" + requirements
                turn_budget = REPAIR_DRAFT_SECONDS
            else:
                report("Studio is preparing project changes" if attempt == 0 else "Studio is continuing your draft")
            if no_changes:
                message += ("\n\nThe last session saved no edits. Use the file editing tools now. Make the smallest "
                            "concrete change that advances the request before stopping. Do not just describe the work.")
            seconds = min(remaining, turn_budget)
            process = start_draft(message, PROJECT, seconds)
            process.wait()
            if preview_process:
                preview_process.wait()
                protected = ()
                for path in PREVIEW_FILES:
                    local_preview = f"{PREVIEW_WORKSPACE}/{path}"
                    contents = (files.read_text(local_preview) if files.stat(local_preview).size <= MAX_SOURCE_BYTES
                                else initial[path])
                    files.write_text(contents, f"{PROJECT}/{path}")
            updated = {}
            for path in SOURCE_PATHS:
                stored = f"{PROJECT}/{path}"
                if files.stat(stored).size > MAX_SOURCE_BYTES:
                    raise AgentBuildError(f"OpenCode's {path} exceeds Studio's source limit.", sources, verified)
                updated[path] = files.read_text(stored)
                if path in protected and updated[path] != sources[path]:
                    files.write_text(sources[path], stored)
                    updated[path] = sources[path]
            no_changes = updated == sources
            if no_changes:
                LOGGER.info("OpenCode attempt %s saved no changes (exit %s)", attempt + 1, process.returncode)
                continue
            for path in SOURCE_PATHS:
                if updated[path] != sources[path]:
                    runtime.replace_source(path, updated[path])
                    sources[path] = updated[path]

            report("Studio is verifying your draft")
            verified = runtime.build_and_test(report, acceptance_profile=acceptance_profile)
            if verified.build.exit_code:
                repaired = repair_sdk_compile_errors(sources["src/lib.rs"], verified.build.log)
                if repaired != sources["src/lib.rs"]:
                    report("Correcting Soroban SDK compile errors")
                    runtime.replace_source("src/lib.rs", repaired)
                    sources["src/lib.rs"] = repaired
                    files.write_text(repaired, f"{PROJECT}/src/lib.rs")
                    verified = runtime.build_and_test(report, acceptance_profile=acceptance_profile)
            expected = []
            if requested_preview:
                expected.extend(PREVIEW_PATHS)
            if requested_app or sources["src/lib.rs"] != starter["src/lib.rs"]:
                expected.extend(CONTRACT_PATHS)
            missing = [path for path in expected if sources[path] == starter[path]]
            if verified.wasm and not missing and sources != initial:
                return AgentResult("Studio built and verified your project.", verified, sources)
        message = ("OpenCode reached the repair limit. Your latest draft was saved." if sources != initial else
                   "OpenCode reached its limit without saving any project edits.")
        raise AgentBuildError(message, sources, verified)
    except ModalError as error:
        raise AgentBuildError("The OpenCode workspace stopped. Your latest draft was saved.", sources, verified) from error
    finally:
        if sandbox is not None:
            try:
                sandbox.terminate()
            except ModalError:
                LOGGER.warning("Could not release the OpenCode workspace")
