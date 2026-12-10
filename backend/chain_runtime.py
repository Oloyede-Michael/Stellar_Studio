"""Prebuilt toolchains and isolated build stages for Chainwork Studio."""

import json
import re
from dataclasses import dataclass
from pathlib import Path

import modal

from contract_runtime import (
    MAX_ARTIFACT_BYTES, PROJECT, SOURCE_PATHS, BuildResult, ContractRuntime, Stage,
)

ROOT = Path(__file__).resolve().parent / "chain_projects"
PREVIEW_PATHS = tuple(path for path in SOURCE_PATHS if path.startswith("preview/"))
SOLC = "0.8.30"
SUI = "testnet-v1.85.2"
AGAVE = "v3.1.10"
FOUNDRY = "v1.7.1"
SBF = "studio_program.so"
ARTIFACT_DIR = "/tmp/chainwork-artifact"
MOVE_PACKAGE = "/tmp/chainwork-move.json"


@dataclass(frozen=True)
class Chain:
    label: str
    network: str
    sources: tuple[str, str]
    manifest: str
    build: tuple[str, ...]
    test: tuple[str, ...]
    passing: str

    @property
    def paths(self):
        return self.sources + PREVIEW_PATHS


CHAINS = {
    "evm": Chain("Solidity", "Ethereum Sepolia", ("src/StudioContract.sol", "test/StudioContract.t.sol"),
                 "foundry.toml", ("forge", "build", "--force", "--out", ARTIFACT_DIR),
                 ("forge", "test", "--out", ARTIFACT_DIR, "--color", "never"), r"\b[1-9]\d* passed\b"),
    "sui": Chain("Sui Move", "Sui Testnet", ("sources/studio.move", "tests/check_in_tests.move"),
                 "Move.toml", ("sui", "move", "build", "--build-env", "testnet", "--dump-bytecode-as-base64",
                              "--no-tree-shaking"), ("sui", "move", "test", "--build-env", "testnet"),
                 r"\bpassed: [1-9]\d*\b"),
    "solana": Chain("Solana Rust", "Solana Devnet", ("src/lib.rs", "src/tests.rs"), "Cargo.toml",
                    ("cargo", "build-sbf", "--offline", "--sbf-out-dir", ARTIFACT_DIR, "--", "--locked"),
                    ("cargo", "test", "--locked", "--offline", "--lib"), r"\b[1-9]\d* passed\b"),
}


def chain_sources(chain):
    return {path: (ROOT / path if path in PREVIEW_PATHS else ROOT / chain / path).read_text(encoding="utf-8")
            for path in CHAINS[chain].paths}


def workspace_image(chain):
    spec = CHAINS[chain]
    base = (modal.Image.from_registry("ubuntu:24.04", add_python="3.11")
            .apt_install("ca-certificates", "curl", "nodejs", "npm")
            .run_commands("npm install --prefix /opt/stella-preview --no-audit --no-fund esbuild@0.25.12"))
    if chain == "evm":
        base = base.run_commands(
            f"curl -fLsS https://github.com/foundry-rs/foundry/releases/download/{FOUNDRY}/"
            f"foundry_{FOUNDRY}_linux_amd64.tar.gz -o /tmp/foundry.tgz",
            "tar -xzf /tmp/foundry.tgz -C /usr/local/bin forge cast anvil",
            f"curl -fLsS https://github.com/ethereum/solidity/releases/download/v{SOLC}/solc-static-linux "
            f"-o /usr/local/bin/solc && chmod 755 /usr/local/bin/solc",
            "forge --version && solc --version",
            f"mkdir -p {PROJECT}/lib/openzeppelin-contracts {PROJECT}/lib/forge-std",
            f"curl -fLsS https://codeload.github.com/OpenZeppelin/openzeppelin-contracts/tar.gz/v5.4.0 "
            f"| tar -xz --strip-components=1 -C {PROJECT}/lib/openzeppelin-contracts",
            "curl -fLsS https://codeload.github.com/foundry-rs/forge-std/tar.gz/v1.9.7 "
            f"| tar -xz --strip-components=1 -C {PROJECT}/lib/forge-std",
        ).env({"FOUNDRY_SOLC": "/usr/local/bin/solc"})
    elif chain == "sui":
        base = base.apt_install("git", "libssl3t64").run_commands(
            f"curl -fLsS https://github.com/MystenLabs/sui/releases/download/{SUI}/sui-{SUI}-ubuntu-x86_64.tgz "
            "-o /tmp/sui.tgz",
            "mkdir /tmp/sui-release && tar -xzf /tmp/sui.tgz -C /tmp/sui-release",
            "find /tmp/sui-release -name sui -type f -exec install -m 755 {} /usr/local/bin/sui \\;",
            "sui --version",
        )
    else:
        base = (base.apt_install("bzip2", "build-essential", "libssl-dev", "libudev1", "pkg-config")
                .env({"CARGO_HOME": "/opt/cargo", "RUSTUP_HOME": "/opt/rustup", "CARGO_BUILD_JOBS": "2",
                      "PATH": "/opt/solana/bin:/opt/cargo/bin:/usr/local/bin:/usr/bin:/bin"})
                .run_commands(
                    "curl -fLsS https://sh.rustup.rs -o /tmp/rustup.sh",
                    "sh /tmp/rustup.sh -y --no-modify-path --profile minimal --default-toolchain 1.91.1",
                    f"curl -fLsS https://github.com/anza-xyz/agave/releases/download/{AGAVE}/"
                    "solana-release-x86_64-unknown-linux-gnu.tar.bz2 -o /tmp/agave.tar.bz2",
                    "mkdir /opt/solana && tar -xjf /tmp/agave.tar.bz2 -C /opt/solana --strip-components=1",
                    "solana --version && cargo build-sbf --version",
                ))
    base = base.add_local_dir(ROOT / chain, PROJECT, copy=True).add_local_dir(ROOT / "preview", f"{PROJECT}/preview", copy=True)
    # Install only pinned dependencies and precompile the starter to prime each toolchain cache.
    prefix = f"cd {PROJECT} && "
    if chain == "solana":
        base = base.run_commands(prefix + "cargo fetch --locked", prefix + "cargo build-sbf -- --locked",
                                 prefix + "cargo test --locked --offline --lib")
        return base.env({"CARGO_NET_OFFLINE": "true"})
    return base.run_commands(prefix + " ".join(spec.build), prefix + " ".join(spec.test))


class ChainRuntime(ContractRuntime):
    def __init__(self, sandbox, modal_app, chain):
        super().__init__(sandbox, modal_app)
        self.chain = chain
        self.spec = CHAINS[chain]

    def _source_path(self, path):
        if path not in self.spec.paths:
            raise ValueError("Choose an editable project file.")
        return f"{PROJECT}/{path}"

    def _artifact(self):
        files = self._sandbox.filesystem
        if self.chain == "solana":
            path = f"{ARTIFACT_DIR}/{SBF}"
            if files.stat(path).size > MAX_ARTIFACT_BYTES:
                raise ValueError("The compiled program exceeds 512 KiB.")
            binary = files.read_bytes(path)
            if not binary.startswith(b"\x7fELF"):
                raise ValueError("The program compiler did not produce an ELF file.")
            return binary
        if self.chain == "evm":
            path = f"{ARTIFACT_DIR}/StudioContract.sol/StudioContract.json"
            artifact = json.loads(files.read_text(path))
            bytecode = artifact["bytecode"]["object"]
            if not re.fullmatch(r"0x(?:[0-9a-fA-F]{2})+", bytecode):
                raise ValueError("StudioContract must compile to deployable bytecode without unresolved libraries.")
            payload = {"abi": artifact["abi"], "bytecode": bytecode}
        else:
            if files.stat(MOVE_PACKAGE).size > MAX_ARTIFACT_BYTES:
                raise ValueError("The compiled Move package exceeds 512 KiB.")
            output = files.read_text(MOVE_PACKAGE)
            payload = next((json.loads(line) for line in reversed(output.splitlines()) if line.startswith('{"modules":')), None)
            if not payload or not payload["modules"]:
                raise ValueError("The Move compiler did not export a publishable package.")
            payload = {"modules": payload["modules"], "dependencies": payload["dependencies"]}
        artifact = json.dumps(payload, separators=(",", ":")).encode()
        if len(artifact) > MAX_ARTIFACT_BYTES:
            raise ValueError("The compiled artifact exceeds 512 KiB.")
        return artifact

    def build_and_test(self, report=None, *, acceptance_profile=None):
        with self._lock:
            if report:
                report(f"Compiling your {self.spec.label} project")
            if self.chain == "solana":
                cleanup = self._run("rm", "-f", f"{ARTIFACT_DIR}/{SBF}")
                if cleanup.exit_code:
                    return BuildResult(cleanup)
            build = (self._run("bash", "-c", 'output="$1"; shift; "$@" > "$output"',
                               "move-build", MOVE_PACKAGE, *self.spec.build) if self.chain == "sui" else
                     self._run(*self.spec.build))
            if build.exit_code:
                return BuildResult(build)
            try:
                artifact = self._artifact()
            except (ValueError, KeyError, FileNotFoundError) as error:
                return BuildResult(Stage(1, f"{build.log[-4000:]}\n{error}"))
            if report:
                report("Running contract tests")
            tests = self._run(*self.spec.test)
            if not tests.exit_code and not re.search(self.spec.passing, tests.log, re.IGNORECASE):
                tests = Stage(1, f"{tests.log}\nAt least one contract test must pass.")
            if tests.exit_code:
                return BuildResult(build, tests)
            if report:
                report("Building browser preview")
            frontend, preview = self._compile_preview()
            if frontend.exit_code:
                return BuildResult(build, tests, frontend=frontend)
            starter = all(self._sandbox.filesystem.read_text(f"{PROJECT}/{path}") == contents
                          for path, contents in chain_sources(self.chain).items())
            _, browser = self._acceptance("event-check-in" if starter else None, artifact, preview, report)
            passed = browser is not None and browser.exit_code == 0
            # Preserve the existing queue/storage wire format. The project chain identifies the artifact type.
            return BuildResult(build, tests, artifact if passed else None, preview if passed else None,
                               frontend, acceptance_browser=browser)
