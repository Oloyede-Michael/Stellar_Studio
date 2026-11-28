"""Local Studio API. Next.js proxies requests here on the same origin."""

import argparse
import json
import os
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
from threading import Lock
from uuid import uuid4

import modal

from contract_agent import ModelEndpoint, build_contract
from contract_runtime import MAX_SOURCE_BYTES, SOURCE_PATHS, STARTER, UserRuntimes

ROOT = Path(__file__).resolve().parent
COOKIE = "stella_workspace"
PROJECT_ROUTE = re.compile(r"/projects/([0-9a-f]{32})(?:/(build|wasm))?\Z")


class RequestError(Exception):
    def __init__(self, status: HTTPStatus, message: str) -> None:
        self.status = status
        super().__init__(message)


class Studio:
    def __init__(self, database: Path) -> None:
        self.database = database
        self.database.parent.mkdir(parents=True, exist_ok=True)
        self.starter = {path: (STARTER / path).read_text(encoding="utf-8") for path in SOURCE_PATHS}
        self.jobs = ThreadPoolExecutor(max_workers=2)
        self.runtime_lock = Lock()
        self.runtimes = None
        with self.db() as db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL,
                    source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft',
                    log TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '',
                    wasm BLOB, wasm_hash TEXT, preview TEXT,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            """)
            db.execute("UPDATE projects SET status='failed', log='Build interrupted by a server restart.' WHERE status='running'")

    @contextmanager
    def db(self):
        with closing(sqlite3.connect(self.database, timeout=10)) as connection:
            connection.row_factory = sqlite3.Row
            with connection:
                yield connection

    @staticmethod
    def project(db, owner: str, project_id: str, *, artifact: bool = False):
        fields = "wasm" if artifact else "id, name, source, status, log, summary, wasm_hash, preview, updated_at"
        row = db.execute(f"SELECT {fields} FROM projects WHERE owner=? AND id=?", (owner, project_id)).fetchone()
        if row is None:
            raise RequestError(HTTPStatus.NOT_FOUND, "Project not found.")
        return row

    def build(self, owner: str, project_id: str, sources: dict, prompt: str) -> None:
        try:
            with self.runtime_lock:
                if self.runtimes is None:
                    app = modal.App.lookup("stella-studio-workspaces", create_if_missing=True)
                    self.runtimes = UserRuntimes(app)
            runtime = self.runtimes.open(user_id=owner, project_id=project_id)
            for path, contents in sources.items():
                runtime.replace_source(path, contents)
            summary = ""
            if prompt:
                result = build_contract(prompt, runtime, ModelEndpoint.from_environment())
                sources, summary, build = result.sources, result.summary, result.build
            else:
                build = runtime.build_and_test()
            log = "\n\n".join(
                f"{label}\n{stage.log}" for label, stage in (
                    ("Contract build", build.build), ("Preview build", build.frontend), ("Contract tests", build.tests),
                ) if stage is not None
            )
            status = "passed" if build.wasm is not None else "failed"
            wasm, wasm_hash, preview = build.wasm, build.wasm_sha256, build.preview
        except Exception as error:
            status, log, summary = "failed", str(error)[:4000], ""
            wasm = wasm_hash = preview = None
        with self.db() as db:
            db.execute("""UPDATE projects SET source=?, status=?, log=?, summary=?, wasm=?, wasm_hash=?,
                        preview=?, updated_at=CURRENT_TIMESTAMP WHERE owner=? AND id=?""",
                       (json.dumps(sources), status, log[-96000:], summary[:8000], wasm, wasm_hash,
                        preview, owner, project_id))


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
            if method != "GET" and self.headers.get("X-Stella-Request") != "1":
                raise RequestError(HTTPStatus.FORBIDDEN, "Workspace request required.")
            owner = self.owner()
            self.route(method, owner)
        except RequestError as error:
            self.write_json({"error": str(error)}, error.status)
        except (TypeError, ValueError, UnicodeError):
            self.write_json({"error": "Invalid workspace request."}, HTTPStatus.BAD_REQUEST)

    def owner(self):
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
                    rows = db.execute("""SELECT id, name, status, updated_at FROM projects
                                         WHERE owner=? ORDER BY updated_at DESC, rowid DESC""", (owner,)).fetchall()
                self.write_json({"projects": [dict(row) for row in rows],
                                 "agent_enabled": bool(os.environ.get("STELLA_MODEL_BASE_URL", "").strip())})
                return
            if method == "POST":
                name = self.body().get("name", "")
                if not isinstance(name, str) or not 0 < len(name.strip()) <= 80:
                    raise RequestError(HTTPStatus.BAD_REQUEST, "Use a project name between 1 and 80 characters.")
                project_id = uuid4().hex
                with self.studio.db() as db:
                    db.execute("INSERT INTO projects (id, owner, name, source) VALUES (?, ?, ?, ?)",
                               (project_id, owner, name.strip(), json.dumps(self.studio.starter)))
                self.write_json({"id": project_id}, HTTPStatus.CREATED)
                return
        match = PROJECT_ROUTE.fullmatch(self.path)
        if not match:
            raise RequestError(HTTPStatus.NOT_FOUND, "Workspace route not found.")
        project_id, action = match.groups()

        if method == "GET":
            with self.studio.db() as db:
                row = self.studio.project(db, owner, project_id, artifact=action == "wasm")
            if action == "wasm":
                wasm = row["wasm"]
                if wasm is None:
                    raise RequestError(HTTPStatus.NOT_FOUND, "Build and pass the project tests first.")
                self.start_response(HTTPStatus.OK, "application/wasm", len(wasm))
                self.wfile.write(wasm)
                return
            if action is None:
                data = dict(row)
                data["source"] = json.loads(data["source"])
                self.write_json(data)
                return

        if (method, action) in (("PUT", None), ("POST", "build")):
            data = self.body()
            source = data.get("source")
            prompt = data.get("prompt", "")
            if not isinstance(prompt, str) or len(prompt) > 8000:
                raise RequestError(HTTPStatus.BAD_REQUEST, "Keep the prompt within 8,000 characters.")
            if (not isinstance(source, dict) or set(source) != set(SOURCE_PATHS)
                    or any(not isinstance(text, str) or len(text.encode()) > MAX_SOURCE_BYTES
                           for text in source.values())):
                raise RequestError(HTTPStatus.BAD_REQUEST, "Send the workspace's five source files within 128 KiB each.")
            if prompt and not os.environ.get("STELLA_MODEL_BASE_URL", "").strip():
                raise RequestError(HTTPStatus.SERVICE_UNAVAILABLE, "Set STELLA_MODEL_BASE_URL to enable the model.")
            with self.studio.db() as db:
                db.execute("BEGIN IMMEDIATE")
                row = self.studio.project(db, owner, project_id)
                if row["status"] == "running":
                    raise RequestError(HTTPStatus.CONFLICT, "A build is already running.")
                if action == "build" or source != json.loads(row["source"]):
                    db.execute("""UPDATE projects SET source=?, status=?, log='', summary='', wasm=NULL,
                                wasm_hash=NULL, preview=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=? AND owner=?""",
                               (json.dumps(source), "running" if action else "draft", project_id, owner))
            if action == "build":
                self.studio.jobs.submit(self.studio.build, owner, project_id, source, prompt)
            self.write_json({"id": project_id}, HTTPStatus.ACCEPTED if action else HTTPStatus.OK)
            return
        raise RequestError(HTTPStatus.METHOD_NOT_ALLOWED, "Method unavailable for this workspace route.")


def main():
    parser = argparse.ArgumentParser(description="Run Stella Studio's local workspace API.")
    parser.add_argument("--port", type=int, default=8090)
    parser.add_argument("--db", type=Path, default=ROOT / "data" / "studio.sqlite3")
    options = parser.parse_args()
    Handler.studio = Studio(options.db)
    with ThreadingHTTPServer(("127.0.0.1", options.port), Handler) as server:
        print(f"Stella Studio workspace API at http://127.0.0.1:{options.port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
