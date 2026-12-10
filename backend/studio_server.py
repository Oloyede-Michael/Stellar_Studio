"""Studio workspace API shared by local development and the Modal web function."""

import argparse
import json
import logging
import re
import secrets
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from hashlib import sha256
from http import HTTPStatus
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock, Timer
from time import sleep
from uuid import uuid4

import modal

from acceptance_policy import project_suite
from chain_runtime import CHAINS, chain_sources
from contract_agent import AgentBuildError, AgentUnavailable, ModelEndpoint, build_contract, build_output
from contract_runtime import MAX_SOURCE_BYTES, SOURCE_PATHS, TEMPLATES, UserRuntimes, read_template

ROOT = Path(__file__).resolve().parent
COOKIE = "stella_workspace"
PROJECT_ROUTE = re.compile(r"/projects/([0-9a-f]{32})(?:/(build|wasm|artifact))?\Z")
INTERNAL_BUILD_NAMES = re.compile(r"\b(?:OpenCode|Qwen(?: model)?)\b", re.IGNORECASE)
LOGGER = logging.getLogger(__name__)
RECOVERY_APPROACHES = (
    "Resolve the earliest remaining problem before working on anything else.",
    "Trace the failing behavior from its caller to the exact operation. Use a different repair from earlier attempts.",
    "Rework the smallest blocked part from the project requirements and verified examples. Preserve the other behavior.",
)
RECOVERY_MESSAGES = (
    "Continuing from your saved draft",
    "Trying another way to complete your project",
    "Reworking the remaining part of your project",
)
PAUSED_MESSAGE = "Studio is working on your project."


def public_build_text(text):
    return INTERNAL_BUILD_NAMES.sub(
        lambda name: "Studio" if name[0].casefold() == "opencode" else "Studio agent", text,
    )


def recovery_delay(attempt):
    return min(1800, 30 * 2 ** min(attempt, 6))


class RequestError(Exception):
    def __init__(self, status: HTTPStatus, message: str) -> None:
        self.status = status
        super().__init__(message)


class Studio:
    def __init__(self, database: Path, *, spawn_build=None, fetch_build=None,
                 fetch_activity=None, fetch_recovery=None, adopt_build=None, checkpoint=None) -> None:
        self.database = database
        self.database.parent.mkdir(parents=True, exist_ok=True)
        self.templates = {template["id"]: read_template(template["id"]) for template in TEMPLATES}
        self.spawn_build = spawn_build
        self.fetch_build = fetch_build
        self.fetch_activity = fetch_activity
        self.fetch_recovery = fetch_recovery
        self.adopt_build = adopt_build
        self.checkpoint = checkpoint
        self.write_lock = Lock()
        self.jobs = ThreadPoolExecutor(max_workers=2) if spawn_build is None else None
        self.runtime_lock = Lock()
        self.runtimes = None
        with self.db(write=True) as db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL,
                    source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft',
                    log TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '',
                    wasm BLOB, wasm_hash TEXT, preview TEXT, build_id TEXT,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            """)
            columns = {row["name"] for row in db.execute("PRAGMA table_info(projects)")}
            if "build_id" not in columns:
                db.execute("ALTER TABLE projects ADD COLUMN build_id TEXT")
            if "activity" not in columns:
                db.execute("ALTER TABLE projects ADD COLUMN activity TEXT NOT NULL DEFAULT '[]'")
            if "acceptance_profile" not in columns:
                db.execute("ALTER TABLE projects ADD COLUMN acceptance_profile TEXT")
            if "build_prompt" not in columns:
                db.execute("ALTER TABLE projects ADD COLUMN build_prompt TEXT NOT NULL DEFAULT ''")
            if "latest_request" not in columns:
                db.execute("ALTER TABLE projects ADD COLUMN latest_request TEXT NOT NULL DEFAULT ''")
                db.execute("UPDATE projects SET latest_request=build_prompt WHERE build_prompt!=''")
            if "chain" not in columns:
                db.execute("ALTER TABLE projects ADD COLUMN chain TEXT NOT NULL DEFAULT 'stellar'")
            db.execute("""UPDATE projects SET status='failed', log='Build interrupted by a server restart.'
                          WHERE status='running' AND build_id IS NULL AND build_prompt=''""")

    def recover_existing(self):
        with self.db() as db:
            interrupted = db.execute("""SELECT owner, id, source, build_id FROM projects
                                        WHERE build_prompt!='' AND (status='draft' OR (status='running'
                                        AND (build_id IS NULL OR build_id LIKE 'fc-%')))""").fetchall()
        for row in interrupted:
            try:
                self.resume_in_background(row["owner"], row["id"], row["build_id"], json.loads(row["source"]),
                                          adopt=self.adopt_build is not None)
            except Exception:
                LOGGER.warning("Could not recover a saved Studio build")

    def resume_in_background(self, owner, project_id, previous_id, sources, *, adopt=False):
        with self.db(write=True) as db:
            db.execute("BEGIN IMMEDIATE")
            row = self.project(db, owner, project_id)
            if row["build_id"] != previous_id or not row["build_prompt"] or row["status"] not in ("running", "draft"):
                return
            args = (owner, project_id, sources, row["build_prompt"], row["acceptance_profile"])
            chain_args = {"chain": row["chain"]} if row["chain"] != "stellar" else {}
            if adopt and previous_id:
                build_id = self.adopt_build(*args, previous_call_id=previous_id, **chain_args)
            else:
                build_id = self.spawn_build(*args, **chain_args) if self.spawn_build else None
            db.execute("""UPDATE projects SET status='running', source=?, build_id=?, log='',
                          activity=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner=?""",
                       (json.dumps(sources), build_id, json.dumps([PAUSED_MESSAGE]), project_id, owner))
        if self.jobs is not None:
            self.jobs.submit(self.build, *args, **chain_args)

    @contextmanager
    def db(self, *, write=False):
        if write:
            with self.write_lock:
                with self.db() as connection:
                    yield connection
                if self.checkpoint:
                    self.checkpoint()
            return
        with closing(sqlite3.connect(self.database, timeout=10)) as connection:
            connection.row_factory = sqlite3.Row
            with connection:
                yield connection

    @staticmethod
    def project(db, owner: str, project_id: str, *, artifact: bool = False):
        fields = "wasm, chain" if artifact else (
            "id, name, chain, source, status, log, summary, wasm_hash, preview, updated_at, build_id, activity, "
            "acceptance_profile, build_prompt, latest_request"
        )
        row = db.execute(f"SELECT {fields} FROM projects WHERE owner=? AND id=?", (owner, project_id)).fetchone()
        if row is None:
            raise RequestError(HTTPStatus.NOT_FOUND, "Project not found.")
        return row

    def build(self, owner: str, project_id: str, sources: dict, prompt: str, acceptance_profile: str | None,
              *, retry=0, recovery=None, chain="stellar") -> None:
        latest = {}
        try:
            with self.runtime_lock:
                if self.runtimes is None:
                    app = modal.App.lookup("stella-studio-workspaces", create_if_missing=True)
                    self.runtimes = UserRuntimes(app, idle_timeout=None)
            def publish(activity):
                with self.db(write=True) as db:
                    db.execute("UPDATE projects SET activity=? WHERE owner=? AND id=? AND status='running'",
                               (json.dumps(activity), owner, project_id))
            def checkpoint_draft(saved):
                latest.update(saved)
                with self.db(write=True) as db:
                    db.execute("""UPDATE projects SET source=? WHERE owner=? AND id=?
                                  AND status='running' AND build_id IS NULL""",
                               (json.dumps(saved["sources"]), owner, project_id))
            result = run_build(self.runtimes, owner, project_id, sources, prompt, publish,
                               acceptance_profile=acceptance_profile, recovery=recovery,
                               save_recovery=checkpoint_draft, chain=chain)
        except Exception as error:
            result = paused_build(sources) if prompt else failed_build(sources, error)
        if prompt and result[1] != "passed":
            saved = {**latest, "sources": result[0], "next_turn": 1}
            with self.db(write=True) as db:
                db.execute("""UPDATE projects SET source=?, activity=? WHERE owner=? AND id=?
                              AND status='running' AND build_id IS NULL""",
                           (json.dumps(saved["sources"]), json.dumps([PAUSED_MESSAGE]), owner, project_id))
            timer = Timer(recovery_delay(retry), self.jobs.submit,
                          args=(self.build, owner, project_id, saved["sources"], prompt, acceptance_profile),
                          kwargs={"retry": retry + 1, "recovery": saved, "chain": chain})
            timer.daemon = True
            timer.start()
            return
        self.record_build(owner, project_id, None, result, chain=chain)

    def record_build(self, owner, project_id, build_id, result, *, chain="stellar"):
        sources, status, log, summary, wasm, wasm_hash, preview, *activity = result
        suite = project_suite("", sources) if chain == "stellar" else None
        with self.db(write=True) as db:
            db.execute("""UPDATE projects SET source=?, status=?, log=?, summary=?, wasm=?, wasm_hash=?,
                        preview=?, activity=COALESCE(?, activity), build_id=NULL, updated_at=CURRENT_TIMESTAMP,
                        build_prompt=CASE WHEN ?='draft' THEN build_prompt ELSE '' END,
                        acceptance_profile=COALESCE(acceptance_profile, ?)
                        WHERE owner=? AND id=? AND status='running' AND build_id IS ?""",
                       (json.dumps(sources), status, log[-96000:], summary[:8000], wasm, wasm_hash,
                        preview, json.dumps(activity[0]) if activity else None, status, suite,
                        owner, project_id, build_id))

    def live_activity(self, build_id):
        if build_id and self.fetch_activity:
            try:
                return self.fetch_activity(build_id) or []
            except Exception:
                LOGGER.warning("Live build activity is temporarily unavailable")
        return []

    def reconcile_build(self, owner, project_id):
        if not self.fetch_build:
            return
        with self.db() as db:
            row = self.project(db, owner, project_id)
        if not row["build_id"]:
            if row["status"] == "draft" and row["build_prompt"]:
                self.resume_in_background(owner, project_id, None, json.loads(row["source"]))
            return
        try:
            result = self.fetch_build(row["build_id"])
        except Exception as error:
            if isinstance(error, (modal.exception.ConnectionError, modal.exception.ServiceError)):
                LOGGER.warning("Could not read build status temporarily")
                return
            if isinstance(error, (TimeoutError, modal.exception.TimeoutError)) and not isinstance(error, modal.exception.FunctionTimeoutError):
                return
            sources = json.loads(row["source"])
            if row["build_prompt"]:
                if self.fetch_recovery:
                    try:
                        saved = self.fetch_recovery(row["build_id"]) or {}
                        sources = saved.get("sources", sources)
                    except Exception:
                        LOGGER.warning("Could not retrieve the latest saved draft")
                result = paused_build(sources)
            else:
                result = failed_build(sources, "Studio could not finish this build.")
        if row["build_prompt"] and (result[1] != "passed" or result[4] is None):
            self.resume_in_background(owner, project_id, row["build_id"], result[0])
            return
        if len(result) == 7:
            result = (*result, self.live_activity(row["build_id"]))
        self.record_build(owner, project_id, row["build_id"], result, chain=row["chain"])


def failed_build(sources, error):
    return sources, "failed", str(error)[:4000], "", None, None, None


def paused_build(sources):
    return sources, "draft", PAUSED_MESSAGE, "", None, None, None


def build_log(build):
    if build is None:
        return ""
    def excerpt(log):
        if len(log) <= 28000:
            return log
        return log[:14000] + "\n[Truncated middle of build log]\n" + log[-14000:]

    return "\n\n".join(
        f"{label}\n{excerpt(stage.log)}" for label, stage in (
            ("Contract build", build.build), ("Preview build", build.frontend), ("Contract tests", build.tests),
            ("Independent contract acceptance", build.acceptance_contract),
            ("Independent browser acceptance", build.acceptance_browser),
        ) if stage is not None
    )


def run_build(runtimes, owner, project_id, sources, prompt, publish=None, *,
              acceptance_profile=None, agent_runner=build_contract, recovery=None, save_recovery=None, chain="stellar"):
    recovery = recovery or {}
    activity = list(recovery.get("activity", []))
    sources = recovery.get("sources", sources)
    identity = {"user_id": owner, "project_id": project_id}
    if chain != "stellar":
        from chain_agent import build_chain
        identity["chain"] = chain
        agent_runner = build_chain

    def report(label):
        nonlocal publish
        if prompt and (label.endswith(" failure") or label.endswith(" errors")):
            label = "Refining your project after a check"
        if activity and activity[-1] == label:
            return
        activity.append(label)
        del activity[:-80]
        if publish:
            try:
                publish(activity)
            except Exception:
                LOGGER.warning("Could not publish build activity")
                publish = None

    try:
        report("Preparing your workspace")
        if prompt:
            endpoint = ModelEndpoint.from_environment()
            diagnostics = recovery.get("diagnostics", "")
            for turn in range(recovery.get("next_turn", 0), len(RECOVERY_APPROACHES) + 1):
                request = prompt
                if turn:
                    report(RECOVERY_MESSAGES[turn - 1])
                    request += ("\n\nStudio is resuming the same request from the current saved draft. "
                                "Keep the original requirements and checks. Repair or complete only the remaining work. "
                                + RECOVERY_APPROACHES[turn - 1])
                    if diagnostics:
                        request += "\n\nPrevious verification output:\n" + diagnostics
                try:
                    runtime = runtimes.open(**identity)
                    for path, contents in sources.items():
                        runtime.replace_source(path, contents)
                    result = agent_runner(request, runtime, endpoint, report, acceptance_profile=acceptance_profile)
                    build = result.build
                    if build.wasm is not None:
                        return (result.sources, "passed", build_log(build), result.summary,
                                build.wasm, build.wasm_sha256, build.preview, activity)
                    raise AgentBuildError("Project verification is incomplete.", result.sources, build)
                except AgentUnavailable as error:
                    return (*paused_build(error.sources), activity)
                except AgentBuildError as error:
                    sources = error.sources
                    diagnostics = build_output(error.last_build).get("log", "") if error.last_build else ""
                except (OSError, RuntimeError, modal.exception.Error) as error:
                    LOGGER.warning("Build session interrupted: %s", type(error).__name__)
                    sleep(min(10, 2 ** turn))
                if save_recovery:
                    try:
                        save_recovery({"sources": sources, "diagnostics": diagnostics, "next_turn": turn + 1,
                                       "activity": activity.copy()})
                    except Exception:
                        LOGGER.warning("Could not save the build checkpoint")
                try:
                    runtimes.close(**identity)
                except modal.exception.Error:
                    LOGGER.warning("Could not release the previous build workspace")
            return (*paused_build(sources), activity)
        runtime = runtimes.open(**identity)
        for path, contents in sources.items():
            runtime.replace_source(path, contents)
        build = runtime.build_and_test(report, acceptance_profile=acceptance_profile)
        status = "passed" if build.wasm is not None else "failed"
        return sources, status, build_log(build), "", build.wasm, build.wasm_sha256, build.preview, activity
    except Exception as error:
        if prompt:
            LOGGER.warning("Studio paused a build: %s", type(error).__name__)
            return (*paused_build(sources), activity)
        return (*failed_build(sources, error), activity)


class Handler(BaseHTTPRequestHandler):
    studio: Studio

    def do_GET(self):
        self.handle_api("GET")

    def do_POST(self):
        self.handle_api("POST")

    def do_PUT(self):
        self.handle_api("PUT")

    def handle_api(self, method: str):
        self.new_cookie = None
        try:
            if method == "GET" and self.path == "/health":
                self.write_json({"status": "ok", "service": "chainwork-workspace", "chains": tuple(CHAINS)})
                return
            if method != "GET" and self.headers.get("X-Stella-Request") != "1":
                raise RequestError(HTTPStatus.FORBIDDEN, "Workspace request required.")
            owner = self.owner()
            self.route(method, owner)
        except RequestError as error:
            self.write_json({"error": str(error)}, error.status)
        except (TypeError, ValueError, UnicodeError):
            self.write_json({"error": "Invalid workspace request."}, HTTPStatus.BAD_REQUEST)
        except Exception as error:
            self.log_error("Workspace operation failed")
            LOGGER.error("Workspace operation failed with %s", type(error).__name__)
            self.write_json({"error": "The workspace service could not complete the request."},
                            HTTPStatus.SERVICE_UNAVAILABLE)

    def owner(self):
        user_header = self.headers.get("X-Studio-User", "").strip()
        if user_header and re.fullmatch(r"[A-Za-z0-9_-]{1,128}", user_header):
            return sha256(f"user:{user_header}".encode("utf-8")).hexdigest()

        cookie = SimpleCookie()
        try:
            cookie.load(self.headers.get("Cookie", ""))
        except CookieError:
            cookie = SimpleCookie()
        session = cookie[COOKIE].value if COOKIE in cookie else ""
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", session):
            session = secrets.token_urlsafe(32)
            self.new_cookie = f"{COOKIE}={session}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000"
        return sha256(session.encode("ascii")).hexdigest()

    def body(self):
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= 2_000_000 or self.headers.get_content_type() != "application/json":
            raise RequestError(HTTPStatus.BAD_REQUEST, "Expected a JSON workspace request.")
        parsed = json.loads(self.rfile.read(size))
        if not isinstance(parsed, dict):
            raise ValueError("Expected a JSON object.")
        return parsed

    def start_response(self, status, content_type, length):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if self.new_cookie:
            self.send_header("Set-Cookie", self.new_cookie)
        self.end_headers()

    def write_json(self, payload, status=HTTPStatus.OK):
        data = json.dumps(payload).encode()
        self.start_response(status, "application/json", len(data))
        self.wfile.write(data)

    def route(self, method, owner):
        if self.path == "/projects":
            if method == "GET":
                with self.studio.db() as db:
                    rows = db.execute("""SELECT id, name, chain, status, updated_at FROM projects
                                         WHERE owner=? ORDER BY updated_at DESC, rowid DESC""", (owner,)).fetchall()
                self.write_json({"projects": [dict(row) for row in rows],
                                 "templates": TEMPLATES,
                                 "chains": tuple(CHAINS),
                                 "agent_enabled": bool(ModelEndpoint.configured_url())})
                return
            if method == "POST":
                data = self.body()
                name = data.get("name", "")
                if not isinstance(name, str) or not 0 < len(name.strip()) <= 80:
                    raise RequestError(HTTPStatus.BAD_REQUEST, "Use a project name between 1 and 80 characters.")
                template_id = data.get("template_id", "starter")
                if not isinstance(template_id, str) or template_id not in self.studio.templates:
                    raise RequestError(HTTPStatus.BAD_REQUEST, "Choose an available project template.")
                chain = data.get("chain", "stellar")
                if not isinstance(chain, str) or chain not in (*CHAINS, "stellar"):
                    raise RequestError(HTTPStatus.BAD_REQUEST, "Choose Solana, Sui or Solidity.")
                starter = self.studio.templates[template_id] if chain == "stellar" else chain_sources(chain)
                project_id = uuid4().hex
                with self.studio.db(write=True) as db:
                    db.execute("INSERT INTO projects (id, owner, name, source, chain) VALUES (?, ?, ?, ?, ?)",
                               (project_id, owner, name.strip(), json.dumps(starter), chain))
                self.write_json({"id": project_id, "chain": chain}, HTTPStatus.CREATED)
                return
        match = PROJECT_ROUTE.fullmatch(self.path)
        if not match:
            raise RequestError(HTTPStatus.NOT_FOUND, "Workspace route not found.")
        project_id, action = match.groups()

        if method == "GET":
            self.studio.reconcile_build(owner, project_id)
        if method == "GET":
            with self.studio.db() as db:
                row = self.studio.project(db, owner, project_id, artifact=action in ("wasm", "artifact"))
            if action in ("wasm", "artifact"):
                wasm = row["wasm"]
                if wasm is None or (action == "wasm" and row["chain"] != "stellar"):
                    raise RequestError(HTTPStatus.NOT_FOUND, "Build and pass the project tests first.")
                content_type = {"stellar": "application/wasm", "solana": "application/octet-stream"}.get(
                    row["chain"], "application/json")
                self.start_response(HTTPStatus.OK, content_type, len(wasm))
                self.wfile.write(wasm)
                return
            if action is None:
                data = dict(row)
                build_id = data.pop("build_id")
                data.pop("acceptance_profile")
                build_prompt = data.pop("build_prompt")
                data["can_resume"] = bool(build_prompt) and data["status"] == "draft"
                data["latest_request"] = data["latest_request"] or build_prompt
                events = self.studio.live_activity(build_id) or json.loads(data["activity"])
                data["activity"] = [public_build_text(label) for label in events]
                data["log"] = public_build_text(data["log"])
                data["summary"] = public_build_text(data["summary"])
                data["source"] = json.loads(data["source"])
                self.write_json(data)
                return

        if (method, action) in (("PUT", None), ("POST", "build")):
            data = self.body()
            source = data.get("source")
            prompt = data.get("prompt", "")
            resume = action == "build" and data.get("resume") is True
            if not isinstance(prompt, str) or len(prompt) > 8000:
                raise RequestError(HTTPStatus.BAD_REQUEST, "Keep the prompt within 8,000 characters.")
            with self.studio.db(write=True) as db:
                db.execute("BEGIN IMMEDIATE")
                row = self.studio.project(db, owner, project_id)
                chain = row["chain"]
                paths = CHAINS[chain].paths if chain in CHAINS else SOURCE_PATHS
                if not resume and (not isinstance(source, dict) or set(source) != set(paths)
                        or any(not isinstance(text, str) or len(text.encode()) > MAX_SOURCE_BYTES
                               for text in source.values())):
                    raise RequestError(HTTPStatus.BAD_REQUEST, "Send the five editable files for this chain, within 128 KiB each.")
                if row["status"] == "running":
                    raise RequestError(HTTPStatus.CONFLICT, "A build is already running.")
                previous_source = json.loads(row["source"])
                if resume:
                    if row["status"] != "draft" or not row["build_prompt"]:
                        raise RequestError(HTTPStatus.CONFLICT, "This project has no paused build to continue.")
                    source, prompt = previous_source, row["build_prompt"]
                if prompt and not ModelEndpoint.configured_url():
                    raise RequestError(HTTPStatus.SERVICE_UNAVAILABLE, "Studio's model is temporarily unavailable.")
                acceptance_profile = (row["acceptance_profile"] or project_suite(prompt, source)
                                      or project_suite("", previous_source)) if chain == "stellar" else None
                chain_args = {"chain": chain} if chain != "stellar" else {}
                if action == "build" or source != previous_source:
                    build_id = (self.studio.spawn_build(owner, project_id, source, prompt, acceptance_profile, **chain_args)
                                if action and self.studio.spawn_build else None)
                    db.execute("""UPDATE projects SET source=?, status=?, log='', summary='', activity='[]', wasm=NULL,
                                wasm_hash=NULL, preview=NULL, build_id=?, acceptance_profile=?, build_prompt=?,
                                latest_request=CASE WHEN ?!='' THEN ? ELSE latest_request END,
                                updated_at=CURRENT_TIMESTAMP
                                WHERE id=? AND owner=?""",
                               (json.dumps(source), "running" if action else "draft", build_id, acceptance_profile,
                                prompt if action else "", prompt if action else "", prompt,
                                project_id, owner))
            if action == "build" and self.studio.jobs is not None:
                self.studio.jobs.submit(self.studio.build, owner, project_id, source, prompt, acceptance_profile, **chain_args)
            self.write_json({"id": project_id}, HTTPStatus.ACCEPTED if action else HTTPStatus.OK)
            return
        raise RequestError(HTTPStatus.METHOD_NOT_ALLOWED, "Method unavailable for this workspace route.")


def main():
    parser = argparse.ArgumentParser(description="Run Stella Studio's local workspace API.")
    parser.add_argument("--port", type=int, default=8090)
    parser.add_argument("--db", type=Path, default=ROOT / "data" / "studio.sqlite3")
    options = parser.parse_args()
    Handler.studio = Studio(options.db)
    Handler.studio.recover_existing()
    with ThreadingHTTPServer(("127.0.0.1", options.port), Handler) as server:
        print(f"Stella Studio workspace API at http://127.0.0.1:{options.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
