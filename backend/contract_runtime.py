"""Server-side build tools for Stella Studio's Soroban workspace."""

import base64
import re
from collections.abc import Callable
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from threading import Lock

import modal

from acceptance_policy import BROWSER_ONLY, CROWDFUNDING, project_suite

PROJECT = "/workspace/contract"
WASM_PATH = "/tmp/stella-build/stella_starter.wasm"
SOURCE_PATHS = (
    "src/lib.rs",
    "src/test.rs",
    "preview/index.html",
    "preview/style.css",
    "preview/app.js",
)
MAX_SOURCE_BYTES = 128 * 1024
MAX_ARTIFACT_BYTES = 512 * 1024
CAPTURE_COMMAND_OUTPUT = """
import sys
from collections import deque
source = sys.stdin.buffer
first = source.read(24 * 1024)
tail = deque(maxlen=5)
omitted = False
for chunk in iter(lambda: source.read(8 * 1024), b''):
    omitted |= len(tail) == tail.maxlen
    tail.append(chunk)
output = first + (b'\\n[Truncated middle of command output]\\n' if omitted else b'') + b''.join(tail)
sys.stdout.write(output.decode('utf-8', errors='replace'))
"""
STARTER = Path(__file__).resolve().parent / "contracts" / "starter"
TEMPLATE_ROOT = STARTER.parent / "templates"
ACCEPTANCE_ROOT = Path(__file__).resolve().parent / "acceptance"
ACCEPTANCE_WORK = "/tmp/stella-acceptance"
ACCEPTANCE_TOOLS = "/opt/stella-acceptance"
TEMPLATES = (
    {
        "id": "starter",
        "name": "Digest registry",
        "description": "Store a digest that only the owner can update.",
        "prompt": (
            "Build a Soroban digest registry on Stellar Testnet. Let anyone read the current 32-byte digest "
            "and require the owner's authorization to update it. Give the browser preview a way to enter and "
            "look up a digest. Test the empty registry, an authorized update, and a rejected update from another signer."
        ),
    },
    {
        "id": "counter",
        "name": "Account counter",
        "description": "Track a separate, authorized count for each account.",
        "prompt": (
            "Build a Soroban counter on Stellar Testnet that tracks a separate count for each account. Start every "
            "count at zero and require the account owner's authorization to increment it. Create a browser preview "
            "for looking up and incrementing a count. Test that counts stay independent and other signers cannot change them."
        ),
    },
    {
        "id": "loan-requests",
        "name": "Loan requests",
        "description": "Let borrowers request tokens and the administrator pay each request once.",
        "prompt": (
            "Build a Soroban loan-request app on Stellar Testnet. Let borrowers submit authenticated requests for a "
            "positive amount of a configured token. Only the administrator can disburse tokens to the borrower, once "
            "per request. Create a browser preview for submitting requests and checking whether they were paid. "
            "Test unauthorized disbursement, duplicate payments, and a failed transfer."
        ),
    },
)


def read_template(template_id: str) -> dict[str, str]:
    if not any(template["id"] == template_id for template in TEMPLATES):
        raise ValueError("Choose an available project template.")
    root = STARTER if template_id == "starter" else TEMPLATE_ROOT / template_id
    return {path: (root / path).read_text(encoding="utf-8") for path in SOURCE_PATHS}

app = modal.App("stella-contract-runtime")
image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("build-essential", "ca-certificates", "curl", "libdbus-1-3", "libudev1", "nodejs", "npm")
    .env({
        "CARGO_HOME": "/opt/cargo",
        "RUSTUP_HOME": "/opt/rustup",
        "PATH": "/opt/cargo/bin:/usr/local/bin:/usr/bin:/bin",
    })
    .run_commands(
        "curl -fsSL https://sh.rustup.rs -o /tmp/rustup-init.sh",
        "sh /tmp/rustup-init.sh -y --no-modify-path --profile minimal"
        " --default-toolchain 1.91.1 --target wasm32v1-none",
        "curl -fsSL https://github.com/stellar/stellar-cli/releases/download/v30.0.1/"
        "stellar-cli-30.0.1-x86_64-unknown-linux-gnu.tar.gz -o /tmp/stellar.tar.gz",
        "tar -xzf /tmp/stellar.tar.gz -C /usr/local/bin stellar",
        "stellar --version",
        "npm install --prefix /opt/stella-preview --no-audit --no-fund esbuild@0.25.12",
    )
    .add_local_file(STARTER / "Cargo.toml", f"{PROJECT}/Cargo.toml", copy=True)
    .add_local_file(STARTER / "Cargo.lock", f"{PROJECT}/Cargo.lock", copy=True)
    .add_local_file(STARTER / "rust-toolchain.toml", f"{PROJECT}/rust-toolchain.toml", copy=True)
    .add_local_dir(STARTER / "src", f"{PROJECT}/src", copy=True)
    .add_local_dir(STARTER / "preview", f"{PROJECT}/preview", copy=True)
    .run_commands(f"cd {PROJECT} && cargo fetch --locked")
    .env({"CARGO_NET_OFFLINE": "true", "CARGO_BUILD_JOBS": "2"})
    .run_commands(
        f"cd {PROJECT} && stellar contract build --locked --out-dir /tmp/stella-image-build",
        f"cd {PROJECT} && cargo test --lib --locked --offline --no-run",
    )
)
acceptance_image = (
    image.apt_install("chromium")
    .run_commands(f"npm install --prefix {ACCEPTANCE_TOOLS} --no-audit --no-fund playwright-core@1.58.2")
    .add_local_file(ACCEPTANCE_ROOT / "browser.cjs", f"{ACCEPTANCE_TOOLS}/browser.cjs", copy=True)
    .add_local_file(ACCEPTANCE_ROOT / "crowdfunding.rs", f"{PROJECT}/tests/studio_acceptance.rs", copy=True)
    .run_commands(f"cd {PROJECT} && cargo test --test studio_acceptance --locked --offline --no-run")
)


@dataclass(frozen=True)
class Stage:
    exit_code: int
    log: str


@dataclass(frozen=True)
class BuildResult:
    build: Stage
    tests: Stage | None = None
    wasm: bytes | None = None
    preview: str | None = None
    frontend: Stage | None = None
    acceptance_contract: Stage | None = None
    acceptance_browser: Stage | None = None

    @property
    def wasm_sha256(self) -> str | None:
        return sha256(self.wasm).hexdigest() if self.wasm is not None else None


class ContractRuntime:
    """One project's live sandbox. Keep this handle on the Studio server."""

    def __init__(self, sandbox: modal.Sandbox, modal_app: modal.App = app) -> None:
        self._sandbox = sandbox
        self._modal_app = modal_app
        self._lock = Lock()

    def read_source(self, path: str) -> str:
        with self._lock:
            return self._sandbox.filesystem.read_text(self._source_path(path))

    def replace_source(self, path: str, source: str) -> None:
        if not isinstance(source, str):
            raise ValueError("Source must be UTF-8 text.")
        if len(source.encode("utf-8")) > MAX_SOURCE_BYTES:
            raise ValueError("Source file is over 128 KiB.")
        with self._lock:
            self._sandbox.filesystem.write_text(source, self._source_path(path))

    def build_and_test(self, report: Callable[[str], None] | None = None, *,
                       acceptance_profile: str | None = None) -> BuildResult:
        with self._lock:
            if report:
                report("Compiling smart contract")
            cleanup = self._run("rm", "-f", WASM_PATH)
            if cleanup.exit_code:
                return BuildResult(build=cleanup)

            build = self._run("stellar", "contract", "build", "--locked",
                              "--out-dir", "/tmp/stella-build")
            if build.exit_code:
                return BuildResult(build=build)

            files = self._sandbox.filesystem
            if files.stat(WASM_PATH).size > MAX_ARTIFACT_BYTES:
                return BuildResult(build=Stage(1, "Compiled Wasm exceeds 512 KiB."))

            wasm = files.read_bytes(WASM_PATH)
            if not wasm.startswith(b"\x00asm\x01\x00\x00\x00"):
                return BuildResult(build=Stage(1, "Compiler output is not Wasm."))

            if report:
                report("Building browser preview")
            frontend, preview = self._compile_preview()
            if frontend.exit_code:
                return BuildResult(build=build, frontend=frontend)
            suite = acceptance_profile or project_suite("", {"src/lib.rs": files.read_text(f"{PROJECT}/src/lib.rs")})

            # Capture the bytes before native tests can modify sandbox files.
            tests = self._test_contract(report)
            if tests.exit_code:
                return BuildResult(build, tests, frontend=frontend)

            contract_check, browser_check = self._acceptance(suite, wasm, preview, report)
            passed = browser_check is not None and browser_check.exit_code == 0
            return BuildResult(build, tests, wasm if passed else None, preview if passed else None, frontend,
                               contract_check, browser_check)

    def _compile_preview(self):
        frontend = self._run(
            "/opt/stella-preview/node_modules/.bin/esbuild", "preview/app.js", "preview/style.css",
            "--bundle", "--platform=browser", "--outdir=/tmp/stella-preview",
        )
        if frontend.exit_code:
            return frontend, None
        files = self._sandbox.filesystem

        def encoded(path: str) -> str:
            if files.stat(path).size > MAX_ARTIFACT_BYTES:
                raise ValueError("Compiled preview file exceeds 512 KiB.")
            return base64.b64encode(files.read_bytes(path)).decode("ascii")

        markup = files.read_text(f"{PROJECT}/preview/index.html")
        css = encoded("/tmp/stella-preview/style.css")
        script = encoded("/tmp/stella-preview/app.js")
        preview = (f'<link rel="stylesheet" href="data:text/css;base64,{css}">'
                   f'{markup}<script src="data:application/javascript;base64,{script}"></script>')
        return frontend, preview

    def _acceptance(self, suite: str | None, wasm: bytes, preview: str,
                    report: Callable[[str], None] | None) -> tuple[Stage | None, Stage | None]:
        if report:
            report("Preparing independent acceptance checks")
        verifier = modal.Sandbox.create(
            "sleep", "infinity", app=self._modal_app, image=acceptance_image, block_network=True,
            cpu=(2, 2), memory=(3072, 3072), timeout=180, idle_timeout=60,
        )
        try:
            files = verifier.filesystem
            files.make_directory(ACCEPTANCE_WORK)
            contract = None
            if suite == CROWDFUNDING:
                if report:
                    report("Checking crowdfunding rules against compiled Wasm")
                files.write_bytes(wasm, f"{ACCEPTANCE_WORK}/candidate.wasm")
                contract = run_in_sandbox(verifier, "cargo", "test", "--test", "studio_acceptance", "--locked", "--offline",
                                          timeout=60)
                if contract.exit_code:
                    return contract, None

            if report:
                report("Running independent browser checks")
            files.write_text(preview, f"{ACCEPTANCE_WORK}/preview.html")
            browser = run_in_sandbox(verifier, "node", f"{ACCEPTANCE_TOOLS}/browser.cjs", suite or BROWSER_ONLY,
                                     f"{ACCEPTANCE_WORK}/preview.html", timeout=50)
            return contract, browser
        finally:
            verifier.terminate()

    def test_contract(self, report: Callable[[str], None] | None = None) -> Stage:
        """Check a test-only repair before repeating the full verification."""
        with self._lock:
            return self._test_contract(report)

    def _test_contract(self, report: Callable[[str], None] | None) -> Stage:
        if report:
            report("Running contract tests")
        tests = self._run("cargo", "test", "--lib", "--locked", "--offline")
        if tests.exit_code == 0 and not re.search(r"(?m)^test result: ok\. [1-9]\d* passed;", tests.log):
            return Stage(1, f"{tests.log}\nAt least one contract test must pass before export.")
        return tests

    def is_running(self) -> bool:
        return self._sandbox.poll() is None

    def close(self) -> None:
        with self._lock:
            self._sandbox.terminate(wait=True)

    @staticmethod
    def _source_path(path: str) -> str:
        if path not in SOURCE_PATHS:
            raise ValueError("Choose an editable file in src/ or preview/.")
        return f"{PROJECT}/{path}"

    def _run(self, *args: str) -> Stage:
        return run_in_sandbox(self._sandbox, *args, timeout=480)


def run_in_sandbox(sandbox: modal.Sandbox, *args: str, timeout: int) -> Stage:
    # Keep the root diagnostics as well as the end of the command output.
    process = sandbox.exec(
        "bash", "-o", "pipefail", "-c", 'capture="$1"; shift; "$@" 2>&1 | python -c "$capture"',
        "stella-runner", CAPTURE_COMMAND_OUTPUT, *args, workdir=PROJECT, timeout=timeout,
    )
    log = process.stdout.read()
    return Stage(process.wait(), log)


class UserRuntimes:
    """Session registry for a single Studio backend process."""

    def __init__(self, modal_app: modal.App = app, *, idle_timeout: int | None = 300) -> None:
        self._app = modal_app
        self._idle_timeout = idle_timeout
        self._live: dict[tuple[str, str, str], ContractRuntime] = {}
        self._lock = Lock()

    def open(self, *, user_id: str, project_id: str, chain: str = "stellar") -> ContractRuntime:
        """Use the authenticated user ID supplied by the Studio backend."""
        if not user_id or not project_id:
            raise ValueError("User and project IDs are required.")

        key = (user_id, project_id, chain)
        with self._lock:
            current = self._live.get(key)
            if current is not None and current.is_running():
                return current

            sandbox_image = image
            if chain != "stellar":
                from chain_runtime import ChainRuntime, workspace_image
                sandbox_image = workspace_image(chain)
            sandbox = modal.Sandbox.create(
                "sleep", "infinity",
                app=self._app,
                image=sandbox_image,
                block_network=True,
                cpu=(2, 2),
                memory=(4096, 4096),
                timeout=1800,
                idle_timeout=self._idle_timeout,
            )
            runtime = ContractRuntime(sandbox, self._app) if chain == "stellar" else ChainRuntime(sandbox, self._app, chain)
            self._live[key] = runtime
            return runtime

    def close(self, *, user_id: str, project_id: str, chain: str = "stellar") -> None:
        key = (user_id, project_id, chain)
        with self._lock:
            runtime = self._live.get(key)
            if runtime is not None:
                runtime.close()
                del self._live[key]


@app.local_entrypoint()
def verify_templates() -> None:
    """Build every project template and run its tests in an isolated sandbox."""
    from concurrent.futures import ThreadPoolExecutor

    runtimes = UserRuntimes()

    def verify(template_id):
        identity = {"user_id": "template-verification", "project_id": template_id}
        try:
            runtime = runtimes.open(**identity)
            for path, contents in read_template(template_id).items():
                runtime.replace_source(path, contents)
            result = runtime.build_and_test()
            if not result.wasm or not result.preview:
                log = "\n".join(stage.log[-5000:] for stage in (
                    result.build, result.frontend, result.tests, result.acceptance_contract, result.acceptance_browser,
                ) if stage)
                raise RuntimeError(f"{template_id} failed:\n{log}")
            tests = re.search(r"(?m)^test result: ok\. [1-9]\d* passed;", result.tests.log)
            print(f"{template_id}: {tests.group()} Wasm SHA-256 {result.wasm_sha256}", flush=True)
        finally:
            runtimes.close(**identity)

    with ThreadPoolExecutor(max_workers=2) as workers:
        list(workers.map(verify, (template["id"] for template in TEMPLATES)))


@app.local_entrypoint()
def smoke() -> None:
    """Check per-user isolation and export the starter without deploying it."""
    runtimes = UserRuntimes()
    alice = {"user_id": "smoke-alice", "project_id": "same-project"}
    bob = {"user_id": "smoke-bob", "project_id": "same-project"}
    try:
        first = runtimes.open(**alice)
        original = first.read_source("src/lib.rs")
        revised = original + "\n// First user's workspace edit.\n"
        first.replace_source("src/lib.rs", revised)

        reopened = runtimes.open(**alice)
        second = runtimes.open(**bob)
        if reopened.read_source("src/lib.rs") != revised:
            raise RuntimeError("The first user's session lost its edit.")
        if second.read_source("src/lib.rs") != original:
            raise RuntimeError("A source edit crossed the user boundary.")
        runtimes.close(**bob)
        print("Confirmed separate files for two users and reuse across calls.")

        result = first.build_and_test()
        print(result.build.log)
        if result.tests is not None:
            print(result.tests.log)
        if result.wasm is None:
            raise RuntimeError("The contract failed to build and pass tests.")

        output = Path("build/stella_starter.wasm")
        output.parent.mkdir(exist_ok=True)
        output.write_bytes(result.wasm)
        print(f"Exported {output} (SHA-256 {result.wasm_sha256}).")
    finally:
        try:
            runtimes.close(**bob)
        finally:
            runtimes.close(**alice)


@app.local_entrypoint()
def agent(prompt: str, output: str = "build/generated") -> None:
    """Generate, build, and test a contract using the configured model endpoint."""
    from contract_agent import ModelEndpoint, build_contract

    endpoint = ModelEndpoint.from_environment()
    destination = Path(output)
    if destination.exists():
        raise FileExistsError(f"Choose a new output directory. {destination} already exists.")
    runtimes = UserRuntimes(idle_timeout=None)
    project = {"user_id": "local-cli-user", "project_id": "contract-agent"}
    try:
        result = build_contract(prompt, runtimes.open(**project), endpoint)
        (destination / "src").mkdir(parents=True, exist_ok=False)
        for name, source in result.sources.items():
            path = destination / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(source, encoding="utf-8")
        for name in ("Cargo.toml", "Cargo.lock", "rust-toolchain.toml"):
            (destination / name).write_bytes((STARTER / name).read_bytes())

        wasm_path = destination / "stella_starter.wasm"
        wasm_path.write_bytes(result.build.wasm)
        print(result.summary)
        print(result.build.tests.log)
        print(f"Exported {wasm_path} (SHA-256 {result.build.wasm_sha256}).")
    finally:
        runtimes.close(**project)
