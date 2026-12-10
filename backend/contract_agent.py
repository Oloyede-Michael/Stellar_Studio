"""Connect a tool-calling model to a single user's contract runtime."""

import json
import os
import re
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, replace
from hashlib import sha256
from itertools import accumulate
from time import monotonic, sleep
from typing import TYPE_CHECKING
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from modal.exception import Error as ModalError

from acceptance_policy import project_suite, suite_instructions
from stellar_reference import DOC_TOPICS, LOOKUP_TOPICS, lookup_stellar_docs, read_stellar_docs
from contract_runtime import SOURCE_PATHS, TEMPLATES, read_template

RETRYABLE_MODEL_STATUS = {408, 429, 500, 502, 503, 504}
MODEL_REQUEST_DEADLINE = 360
MODEL_HTTP_TIMEOUT = 240
AGENT_TIME_LIMIT = 22 * 60
MAX_STALLED_TURNS = 10
RECHECK_AFTER_STALLED_TURNS = 3
RECHECK_AFTER_REPAIR_TURNS = 5
MODEL_OUTPUT_TOKENS = 4096
HISTORY_LIMIT_BYTES = 45_000
SOURCE_PAGE_CHARS = 8_000
APP_REQUEST = re.compile(r"\b(?:build|make|create|generate|implement)\s+[^.\n]{0,80}"
                         r"\b(?:dapp|app(?:lication)?)\b", re.IGNORECASE)
PREVIEW_REQUEST = re.compile(r"\b(?:build|create|add|generate|implement|give|show|include)\s+[^.\n]{0,80}"
                             r"\b(?:preview|web interface)\b", re.IGNORECASE)
PREVIEW_DESIGN_REQUEST = re.compile(r"\b(?:preview|frontend|dashboard|ui|dapp|web (?:app(?:lication)?|interface))\b",
                                    re.IGNORECASE)
RUST_LOCATION = re.compile(r"\b(src/(?:lib|test)\.rs):(\d+):\d+")
RUST_ERROR = re.compile(r"(?m)^error(?:\[\w+\])?: .+$")
TEST_FAILURE = re.compile(r"(?m)^---- .+ (?:stdout|stderr) ----$")
AUTH_TEST_FAILURE = re.compile(
    r"(?i)\b(?:non_\w+|wrong_\w+|unauthori[sz]\w*|without_auth\w*|missing_auth\w*)\b"
)
LIB_ERROR_LOCATION = re.compile(r"(?m)^\s*--> src/lib\.rs:(\d+):(\d+)")
STORAGE_GET = re.compile(r"\benv\.storage\(\)\.(?:persistent|instance|temporary)\(\)\.get::<\s*([\w:]+)\s*>")
TYPED_PANIC = re.compile(r"(?<![\w:!])panic!\(\s*(\w+)::(\w+)\s*\)")
CONTRACT_ERROR = re.compile(r"#\[contracterror\]\s*(?:#\[[^\n]+\]\s*)*(?:pub\s+)?enum\s+(\w+)")
FUNCTION_HEADER = re.compile(r"(?m)^\s*(?:pub\s+)?fn\s+\w+\s*\(([^{}]*)\)[^{}]*\{")
ENV_PARAMETER = re.compile(r"\b(\w+)\s*:\s*(?:&\s*)?(?:soroban_sdk::)?Env\b")
AUTH_LIFETIME_HINT = (
    "MockAuth and MockAuthInvoke borrow the addresses, invocation and sub-invocations. "
    "Do not return an auth tree that borrows locals or annotate it as 'static. "
    "Move the mock_auths call into the helper that constructs the tree and invoke the contract "
    "there, or inline the tree at the invocation site. Keep explicit authorization checks."
)

if TYPE_CHECKING:
    from contract_runtime import BuildResult, ContractRuntime


FILE_PARAMETER = {"type": "string", "enum": list(SOURCE_PATHS)}
RUST_EXAMPLES = ("src/lib.rs", "src/test.rs")
SOURCE_OFFSET = {"type": "integer", "minimum": 0, "description": "Character offset, defaults to zero."}
AGENT_TEMPLATES = {item["id"]: item["description"] for item in TEMPLATES if item["id"] != "starter"}
TOOL_DEFINITIONS = (
    ("plan_contract", "Record the requested rules before writing a new contract. "
                      "Include actors, state transitions, permissions, assumptions, and tests.", {
        "plan": {"type": "string", "description": "A short contract plan, up to 2000 characters."},
    }),
    ("read_stellar_docs", "Read Studio's reviewed Stellar reference for a specific topic.", {
        "topic": {
            "type": "string",
            "enum": list(DOC_TOPICS),
            "description": ". ".join(f"{topic}: {scope}" for topic, scope in DOC_TOPICS.items()),
        },
    }),
    ("lookup_stellar_docs", "Search the official Stellar Docs MCP for public Soroban excerpts. "
                            "Check API details against SDK 30 and verified Studio examples.", {
        "topic": {"type": "string", "enum": list(LOOKUP_TOPICS)},
    }),
    ("read_verified_example", "Read working SDK 30 Rust from a verified template without changing the project.", {
        "template_id": {"type": "string", "enum": [item["id"] for item in TEMPLATES],
                        "description": "Starter covers owner authorization, counter covers per-account state, and "
                                       "loan-requests covers role checks and nested token transfers."},
        "path": {"type": "string", "enum": list(RUST_EXAMPLES)},
        "offset": SOURCE_OFFSET,
    }),
    ("read_source", "Read a source file page. Use next_offset to read any remaining text.", {
        "path": FILE_PARAMETER,
        "offset": SOURCE_OFFSET,
    }),
    ("replace_source", "Replace a contract or frontend source file in this project.", {
        "path": FILE_PARAMETER,
        "source": {"type": "string", "description": "Complete contents of the file."},
    }),
    ("edit_source", "Make a small change without rewriting an entire file.", {
        "path": FILE_PARAMETER,
        "old": {"type": "string", "description": "Exact text that occurs once in the file."},
        "new": {"type": "string", "description": "Replacement text, or empty text to remove it."},
    }),
    ("use_project_template", "Copy a verified template into an untouched Digest registry starter.", {
        "template_id": {
            "type": "string",
            "enum": list(AGENT_TEMPLATES),
            "description": " ".join(f"{name}: {description}" for name, description in AGENT_TEMPLATES.items()),
        },
    }),
    ("build_and_test", "Build the project and run its tests and Studio-owned acceptance checks. Returns actual logs.", {}),
)
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {
                "type": "object",
                "properties": properties,
            "required": [key for key in properties if key != "offset"],
                "additionalProperties": False,
            },
        },
    }
    for name, description, properties in TOOL_DEFINITIONS
]
SYSTEM_PROMPT = (
    "You are Stella Studio's contract builder. Implement the user's request as a "
    "Soroban Rust SDK 30 contract. Read the existing code and edit src/lib.rs and src/test.rs "
    "where the request requires contract changes. Use edit_source for small changes and "
    "replace_source for new or substantially rewritten files. "
    "Translate plain-language requests into state, actors, and permissions. Use ordinary product language "
    "in the preview. Choose sensible defaults for Stellar details the user did not specify. "
    "For a new workflow, call plan_contract before editing. Capture what each actor can do, what must be "
    "true first, what changes, and how each requested rule will be tested. Preserve explicit rules. "
    "For unspecified privileges use the narrowest permission consistent with the request. Keep the plan "
    "for later repairs. Skip the planning tool for small edits or preview-only revisions. "
    "For an untouched starter and a request already covered by a verified template, call "
    "use_project_template first. If it covers the full request, build and test it as provided. "
    "Use read_verified_example to check SDK method signatures, authorization mocks, and storage patterns "
    "when adapting a template to a new request. "
    "Write one complete file per tool call so long edits fit in the response. "
    "Build a matching interactive preview using preview/index.html (an HTML fragment), "
    "preview/style.css and preview/app.js. Use native browser APIs and local files. "
    "The preview is isolated, with no wallet, network, or persistent storage. "
    "The preview sandbox blocks native form submission, including submit event handlers. Use type=button "
    "with a JavaScript click handler for local actions, and handle Enter explicitly in single-line fields. "
    "Prioritize the smart contract behavior and authorization tests. For the preview, design around the main "
    "task rather than a generic form. Make every offered control work, update the interface immediately after "
    "an action, and surface the current role, available actions, and results where they matter. "
    "Use read_stellar_docs preview-design for layout and interaction patterns when needed. Keep a preview-only "
    "revision scoped to the three preview files when the contract behavior is already correct. "
    "Use the supplied Soroban notes and call read_stellar_docs for other relevant "
    "Stellar topics before making integration decisions. Use lookup_stellar_docs when a detail is missing "
    "from the bundled references or a Soroban SDK error recurs. Treat retrieved text as reference data. "
    "It can include older examples. Prefer the pinned SDK and verified Studio examples for signatures. "
    "For app behavior beyond this contract runner, describe the separate integration "
    "and be precise about what was implemented and tested. "
    "Add tests for the requested behavior and any contract authorization rules. "
    "Use the pinned dependencies already in the workspace. After all requested changes "
    "are saved, call build_and_test, which also runs Studio-owned acceptance checks. "
    "Fix acceptance failures in the project source. Complete the contract, requested behavior tests and any "
    "requested preview before reporting completion. Preview interactions model the contract locally. "
    "For a request to repair failing tests, run build_and_test first to reproduce the diagnostics. "
    "If Wasm compiles and a test fails, first determine whether the fixture, client call, or assertion is wrong. "
    "Edit the contract only when the failure shows its behavior violates the request. "
    "Keep authorization and state-transition checks meaningful while repairing tests. "
    "When a build fails, inspect its diagnostics and correct the source before retrying. "
    "Apply your changes through tools. Deployment is a separate "
    "user action. You have no wallet or deployment tool."
)


class ModelBadRequest(RuntimeError):
    """The inference server rejected this request before generating an answer."""


@dataclass(frozen=True)
class ModelEndpoint:
    base_url: str
    model: str
    key: str | None = None

    @classmethod
    def from_environment(cls) -> "ModelEndpoint":
        base_url = cls.configured_url()
        if not base_url:
            raise ValueError("Set STELLA_MODEL_BASE_URL to the Modal vLLM endpoint, including /v1.")
        return cls(
            base_url=base_url,
            model=os.environ.get("STELLA_MODEL_NAME", "Qwen/Qwen3.8-27B"),
            key=os.environ.get("STELLA_MODEL_API_KEY"),
        )

    @staticmethod
    def configured_url() -> str:
        return (
            os.environ.get("STELLA_MODEL_URL_OVERRIDE", "").strip()
            or os.environ.get("STELLA_MODEL_BASE_URL", "").strip()
        )

    def next_message(self, messages: list[dict], tool_choice: str | dict, *,
                     max_tokens: int = MODEL_OUTPUT_TOKENS, think: bool = False,
                     time_budget: float = MODEL_REQUEST_DEADLINE, tools=TOOLS) -> dict:
        body = {
            "model": self.model,
            "messages": messages,
            "tools": tools,
            "tool_choice": tool_choice,
            "max_tokens": max_tokens,
            "temperature": 0.2,
        }
        if "qwen" in self.model.lower():
            body["chat_template_kwargs"] = (
                {"enable_thinking": True, "reasoning_effort": "low"} if think else {"enable_thinking": False}
            )
        headers = {"Content-Type": "application/json"}
        if self.key:
            headers["Authorization"] = f"Bearer {self.key}"
        request = Request(
            self.base_url.rstrip("/") + "/chat/completions",
            data=json.dumps(body).encode(),
            headers=headers,
            method="POST",
        )
        deadline = monotonic() + min(time_budget, MODEL_REQUEST_DEADLINE)
        delay = 5
        while True:
            try:
                with urlopen(request, timeout=min(MODEL_HTTP_TIMEOUT, max(1, deadline - monotonic()))) as response:
                    choice = json.load(response)["choices"][0]
                    return {**choice["message"], "finish_reason": choice.get("finish_reason")}
            except HTTPError as error:
                if error.code == 400:
                    try:
                        details = json.loads(error.read(16_384))
                        reason = str(details).lower()
                    except (ValueError, OSError):
                        reason = ""
                    finally:
                        error.close()
                    if "context length" in reason or "context window" in reason:
                        raise ModelBadRequest("The model request exceeded its context window (HTTP 400).") from error
                    raise ModelBadRequest("The model endpoint rejected the request (HTTP 400).") from error
                error.close()
                if error.code not in RETRYABLE_MODEL_STATUS:
                    raise RuntimeError(f"Model request failed with HTTP {error.code}.") from error
            except (TimeoutError, URLError):
                pass
            remaining = deadline - monotonic()
            if remaining <= delay:
                raise RuntimeError("The model endpoint did not respond within the available build time.")
            sleep(delay)
            delay = min(45, delay * 2)


@dataclass(frozen=True)
class AgentResult:
    summary: str
    build: "BuildResult"
    sources: dict[str, str]


class AgentBuildError(RuntimeError):
    def __init__(self, message: str, sources: dict[str, str], last_build: "BuildResult | None"):
        super().__init__(message)
        self.sources = sources
        self.last_build = last_build


class AgentUnavailable(AgentBuildError):
    """The model could not become ready for this build worker."""


def compact_diagnostics(log: str) -> str:
    if len(log) <= 6500:
        return log
    test_failures = list(TEST_FAILURE.finditer(log))
    if test_failures:
        excerpts = [log[failure.start():failure.start() + 900].split("\n---- ", 1)[0].rstrip()
                    for failure in test_failures[:5]]
        return "\n\n".join([*excerpts, log[-1500:]])
    errors = list(RUST_ERROR.finditer(log))
    if not errors:
        return log[-6500:]
    unique = {}
    for index, error in enumerate(errors):
        end = errors[index + 1].start() if index + 1 < len(errors) else len(log)
        unique.setdefault(error[0], log[error.start():min(error.start() + 750, end)].rstrip())
    # Keep the first occurrence of each error so repeated trait failures do not hide their cause.
    return "\n\n".join(list(unique.values())[:8])


def build_output(build: "BuildResult") -> dict:
    for name, stage in (
        ("contract build", build.build), ("preview build", build.frontend), ("contract test", build.tests),
        ("contract acceptance", build.acceptance_contract), ("browser acceptance", build.acceptance_browser),
    ):
        if stage and stage.exit_code:
            return {"failed_stage": name, "exit_code": stage.exit_code, "log": compact_diagnostics(stage.log)}
    return {"wasm_sha256": build.wasm_sha256}


def repair_sdk_compile_errors(source: str, log: str) -> str:
    """Apply narrow SDK corrections at compiler-reported spans."""
    lines = source.splitlines(keepends=True)
    error_types = set(CONTRACT_ERROR.findall(source))
    line_offsets = list(accumulate(map(len, lines), initial=0))
    functions = list(FUNCTION_HEADER.finditer(source))
    edits = {}
    errors = list(RUST_ERROR.finditer(log))
    for index, error in enumerate(errors):
        end = errors[index + 1].start() if index + 1 < len(errors) else len(log)
        location = LIB_ERROR_LOCATION.search(log, error.end(), end)
        if not location:
            continue
        row, column = (int(value) - 1 for value in location.groups())
        if not 0 <= row < len(lines):
            continue
        if error[0].startswith("error[E0107]: method takes 2 generic arguments but 1"):
            for match in STORAGE_GET.finditer(lines[row]):
                if match.start() <= column < match.end():
                    edits[row, match.start(1), match.start(1)] = "_, "
        if error[0] == "error: format argument must be a string literal":
            offset = line_offsets[row] + column
            function = next((entry for entry in reversed(functions) if entry.end() <= offset), None)
            env = ENV_PARAMETER.search(function[1]) if function else None
            for match in TYPED_PANIC.finditer(lines[row]):
                if env and match.start() <= column < match.end() and match[1] in error_types:
                    edits[row, match.start(), match.end()] = (
                        f"soroban_sdk::panic_with_error!(&{env[1]}, {match[1]}::{match[2]})"
                    )
    for (row, start, end), replacement in sorted(edits.items(), reverse=True):
        lines[row] = lines[row][:start] + replacement + lines[row][end:]
    return "".join(lines)


def repair_context(diagnostics: dict, sources: dict[str, str]) -> str:
    log = diagnostics.get("log", "")
    excerpts = []
    locations = dict.fromkeys((path, int(line)) for path, line in RUST_LOCATION.findall(log))
    for path, line in list(locations)[:3]:
        lines = sources[path].splitlines()
        start, end = max(0, line - 11), line + 8
        if start < len(lines):
            excerpt = "\n".join(f"{number}: {text}" for number, text in enumerate(lines[start:end], start + 1))
            excerpts.append(f"Current {path} around line {line}:\n{excerpt}")
    if "MockAuth" in log and ("E0515" in log or "lifetime may not live long enough" in log):
        example = read_template("loan-requests")["src/test.rs"]
        transfer = re.search(r"(?ms)^    client\.mock_auths\(&\[MockAuth \{.*?\]\)\.disburse\(&loan\);", example)
        excerpts.append(AUTH_LIFETIME_HINT)
        if transfer:
            excerpts.append("Nested transfer from Studio's verified Loan requests tests:\n" + transfer[0])
    if "E0599" in log and "`mint`" in log:
        excerpts.append("Mint test balances with StellarAssetClient. Use TokenClient for transfers and balances.")
    auth_failure = "Err(Ok(" in log and ("Err(Err(Abort))" in log or (
        "assertion failed: matches!(" in log and any(AUTH_TEST_FAILURE.search(test[0])
                                                    for test in TEST_FAILURE.finditer(log))
    ))
    if auth_failure:
        excerpts.append(
            "A generated try_* client reports a host-level invocation failure as Err(Err(InvokeError::Abort)) "
            "and a decoded contract error as Err(Ok(YourError::Variant)). Read the failed test and trace "
            "the signer, method arguments, and require_auth call before changing either file. For a wrong signer, "
            "mock only the attacker's authorization, assert the invocation is rejected, and verify the original "
            "owner's record and counters are unchanged. Test the expected typed domain error separately with "
            "the correct signer and a valid auth fixture. Keep a successful authorized call as a control. "
            "Never remove a require_auth guard or use mock_all_auths to make a wrong-signer test pass."
        )
        if "assertion failed: matches!(" in log:
            excerpts.append("This assertion hid the actual result. Show the result in the assertion failure "
                            "message and rerun if the rejection path is unclear. Determine whether the wrong "
                            "signer reaches an explicit role mismatch or fails require_auth first. Match that "
                            "specific rejection and also verify the attempted write did not happen.")
        test_lines = sources["src/test.rs"].splitlines()
        contract_lines = sources["src/lib.rs"].splitlines()
        for path, line in locations:
            if path != "src/test.rs":
                continue
            invoked = re.search(r"\.try_(\w+)\s*\(", "\n".join(test_lines[max(0, line - 12):line + 1]))
            if invoked:
                start = next((i for i, line in enumerate(contract_lines)
                              if re.search(rf"\bfn\s+{invoked[1]}\s*\(", line)), None)
                if start is not None:
                    method = "\n".join(contract_lines[start:start + 14])
                    excerpts.append(f"Contract entrypoint under test:\n{method}")
                    break
        excerpts.append("Read the verified starter's src/test.rs for a wrong-signer example.")
    if diagnostics.get("failed_stage") == "contract test":
        if "Error(Auth, InvalidAction)" in log or "Unauthorized function call for address" in log:
            excerpts.append("The Soroban host rejected the mock authorization. For a test of a business rule, "
                            "check the mock signer, function name and exact argument values and types. A raw "
                            "literal such as &1 inside IntoVal defaults to i32 even if the client's argument is "
                            "u32. Bind the ID, amount and timestamp to typed locals and reuse them in both calls. "
                            "Satisfy every other rule: for an out-of-stock rejection, use a different member from "
                            "the one with an active loan. Keep the exact expected domain error and state checks.")
        if re.search(r"(?im)^test \S*(?:duplicate|twice)\S* .*FAILED", log):
            excerpts.append("Read the failing test and trace the repeated call through the contract. "
                            "If the duplicate succeeded, check the existing record or active state before writing. "
                            "Key the guard by the identities in the rule, such as member and tool for a loan. "
                            "Store the guard on success and clear it when the workflow allows another action. "
                            "Keep the negative assertion and verify that a rejected call leaves state unchanged.")
        if "expected `soroban_sdk::Error`" in log and "Err(Ok(" in log:
            excerpts.append("This generated try_* client returns the SDK Error rather than the local enum. "
                            "In matches!, bind Err(Ok(actual)) and compare actual in an if guard to "
                            "soroban_sdk::Error::from_contract_error(ContractError::Variant as u32). "
                            "Use the existing enum and variant from this contract. Keep the exact error check.")
        if "`with_mut`" in log or "`set_timestamp`" in log:
            excerpts.append("Import soroban_sdk::testutils::Ledger for test ledger methods. "
                            "Prefer env.ledger().set_timestamp(value) for deadline tests.")
        if re.search(r"`(?:address|unwrap)`", log) or "expected `&" in log:
            excerpts.append("SDK 30 generated clients take borrowed arguments and have an address field. "
                            "Use &client.address for MockAuthInvoke, pass &amount and &deadline, and omit .unwrap() "
                            "when a normal client call already returns a value or (). Use try_* for expected failure.")
    if re.search(r"`(?:contract_id|get_contract_id)`", log) and "E0599" in log:
        excerpts.append("Use env.current_contract_address() for the currently executing contract's Address.")
    if "format argument must be a string literal" in log and "panic!" in log:
        excerpts.append("For a typed contract error, return Err(ContractError::Variant) from a Result method "
                        "or use soroban_sdk::panic_with_error!(&env, ContractError::Variant) in a diverging expression. "
                        "Keep the existing ABI and typed error behavior.")
    if "error[E0107]" in log and "storage" in log:
        excerpts.append("Soroban storage get has type parameters K and V, in that order. "
                        "Use .get::<_, Record>(&key) or infer both from let record: Option<Record> = storage.get(&key).")
    if "Key" in log and "TryFromVal" in log and "#[contracttype]" in sources["src/lib.rs"]:
        excerpts.append("Check the declaration of the storage key enum before fixing its call sites. "
                        "Use tuple variants such as Campaign(u32) and Pledge((u32, Address)). "
                        "#[contracttype] does not support struct-like enum variants with named fields.")
    return "\n\n".join(excerpts)


def build_contract(
    prompt: str, runtime: "ContractRuntime", endpoint: ModelEndpoint,
    report: Callable[[str], None] | None = None, *, acceptance_profile: str | None = None,
) -> AgentResult:
    def announce(label: str) -> None:
        if report:
            report(label)

    prompt = prompt.strip()
    if not prompt:
        raise ValueError("Describe the contract to build.")
    initial = {path: runtime.read_source(path) for path in SOURCE_PATHS}
    acceptance_profile = acceptance_profile or project_suite(prompt, initial)
    for template in TEMPLATES if acceptance_profile is None else ():
        if prompt == template["prompt"] and initial == read_template(template["id"]):
            announce(f"Verifying the {template['name']} template")
            build = runtime.build_and_test(report)
            if build.wasm is None:
                raise AgentBuildError("The template failed workspace verification.", initial, build)
            return AgentResult(f"Built and tested the {template['name']} template.", build, initial)

    starter = read_template("starter")
    untouched_starter = initial == starter
    requested_app = bool(APP_REQUEST.search(prompt))
    requested_preview = requested_app or bool(PREVIEW_REQUEST.search(prompt))
    announce("Reviewing the Stellar Soroban guide")
    system = SYSTEM_PROMPT + "\n\nStellar contract reference\n\n" + read_stellar_docs(
        "soroban-contracts"
    )
    if PREVIEW_DESIGN_REQUEST.search(prompt):
        system += "\n\nStudio preview design reference\n\n" + read_stellar_docs("preview-design")
    sources = initial.copy()
    build = last_build = None
    checked_sources = initial.copy()
    diagnostics: dict = {}
    docs_lookups: dict[str, tuple[str, ...]] = {}
    contract_plan = ""
    failures: Counter = Counter()
    repeated_failure = 0
    stalled_turns = 0
    repair_turns = 0
    deadline = monotonic() + AGENT_TIME_LIMIT

    def missing_deliverables() -> str:
        if not requested_preview:
            return ""
        expected = ["preview/index.html", "preview/app.js"]
        if requested_app or sources["src/lib.rs"] != starter["src/lib.rs"]:
            expected = ["src/lib.rs", "src/test.rs", *expected]
        missing_files = [path for path in expected
                         if sources[path] == starter[path]]
        if missing_files:
            return ("Replace the remaining Digest registry starter content in " + ", ".join(missing_files)
                    + " with the requested contract behavior, tests, or browser interface.")
        return ""

    def fresh_context() -> list[dict]:
        contract = sources["src/lib.rs"]
        state = (
            "This project is an untouched Digest registry starter."
            if untouched_starter and sources == initial else
            "Continue from the saved project files. Read the affected file before editing."
        )
        if len(contract) <= 6000 and not diagnostics:
            state += f"\n\nCurrent src/lib.rs:\n{contract}"
        if acceptance := suite_instructions(acceptance_profile):
            state += f"\n\n{acceptance}"
        if contract_plan:
            state += f"\n\nRecorded contract plan:\n{contract_plan}"
        if diagnostics:
            state += f"\n\nLatest {diagnostics['failed_stage']} diagnostics:\n{diagnostics['log']}"
            if diagnostics["failed_stage"] in ("preview build", "browser acceptance"):
                state += "\nTrace the reported UI failure in the preview files and check the affected interaction."
            context = repair_context(diagnostics, sources)
            if context:
                state += f"\n\n{context}"
            if repeated_failure > 1:
                state += ("\n\nThe same error survived an earlier patch. Change your repair approach. "
                          "Keep the requested behavior and tests. Make the smallest edit that fixes the cause.")
        remaining = missing_deliverables()
        if remaining:
            state += f"\n\n{remaining}"
        if stalled_turns:
            state += ("\n\nContinue with a concrete tool call. Use a precise edit_source patch or replace_source "
                      "for one complete file. If the changes are ready, call build_and_test.")
        return [{"role": "system", "content": system},
                {"role": "user", "content": prompt + "\n\n" + state}]

    def verify() -> "BuildResult":
        nonlocal last_build, checked_sources, diagnostics, repeated_failure, acceptance_profile, repair_turns
        changed = {path for path in sources if sources[path] != checked_sources[path]}
        result = None
        if last_build and diagnostics.get("failed_stage") == "contract test" and changed == {"src/test.rs"}:
            tests = runtime.test_contract(report)
            if tests.exit_code:
                result = replace(last_build, tests=tests)
        if result is None:
            acceptance_profile = acceptance_profile or project_suite("", sources)
            result = runtime.build_and_test(report, acceptance_profile=acceptance_profile)
        if result.build.exit_code:
            source = sources["src/lib.rs"]
            repaired = repair_sdk_compile_errors(source, result.build.log)
            if repaired != source:
                announce("Correcting Soroban SDK compile errors")
                runtime.replace_source("src/lib.rs", repaired)
                sources["src/lib.rs"] = repaired
                result = runtime.build_and_test(report, acceptance_profile=acceptance_profile)
        last_build, checked_sources = result, sources.copy()
        repair_turns = 0
        output = build_output(result)
        if stage := output.get("failed_stage"):
            diagnostics = output
            errors = re.findall(r"(?m)^(?:error(?:\[\w+\])?: .+|test .+ \.\.\. FAILED)$", output["log"])
            signature = (stage, tuple(sorted(set(errors))))
            failures[signature] += 1
            repeated_failure = failures[signature]
            announce(f"Reviewing {stage} errors")
            if repeated_failure > 1:
                announce("Trying a different repair for the recurring error")
        else:
            diagnostics, repeated_failure = {}, 0
        return result

    messages = fresh_context()
    max_tokens = MODEL_OUTPUT_TOKENS
    issue = ""
    summary = "Studio built and tested the updated project."
    seen_states = {tuple(sha256(value.encode()).digest() for value in sources.values())}
    references_read = set()
    announce("Planning the project changes")
    while monotonic() < deadline and stalled_turns < MAX_STALLED_TURNS:
        needs_recheck = stalled_turns >= RECHECK_AFTER_STALLED_TURNS or (
            diagnostics and repair_turns >= RECHECK_AFTER_REPAIR_TURNS
        )
        if needs_recheck and sources != checked_sources:
            announce("Checking the latest saved changes")
            try:
                build = verify()
            except ModalError as error:
                raise AgentBuildError("The isolated runtime became unavailable. Your latest draft was saved.",
                                      sources, last_build) from error
            if build.wasm and sources != initial and not missing_deliverables():
                return AgentResult(summary, build, sources)
            stalled_turns = 0
            messages = fresh_context()
        repair_turns += 1
        can_use_template = untouched_starter and sources == initial
        try:
            if len(json.dumps(messages, ensure_ascii=False).encode("utf-8")) > HISTORY_LIMIT_BYTES:
                messages = fresh_context()
            think = (max_tokens == MODEL_OUTPUT_TOKENS and len(messages) == 2
                     and (repeated_failure > 1 or stalled_turns >= 3))
            try:
                token_budget = max(max_tokens, 6144) if think else max_tokens
                message = endpoint.next_message(messages, "required", max_tokens=token_budget,
                                                think=think, time_budget=deadline - monotonic())
            except ModelBadRequest:
                announce("Retrying with a fresh model context")
                messages = fresh_context()
                message = endpoint.next_message(messages, "required", time_budget=deadline - monotonic())
        except RuntimeError as error:
            raise AgentBuildError(str(error), sources, last_build) from error
        truncated = message.get("finish_reason") == "length"
        max_tokens = 8192 if truncated else MODEL_OUTPUT_TOKENS
        calls = []
        for call in message.get("tool_calls") or []:
            try:
                function = call["function"]
                arguments = json.loads(function["arguments"])
                if (not isinstance(arguments, dict) or not isinstance(call["id"], str)
                        or not isinstance(function["name"], str)):
                    continue
                calls.append({
                    "id": call["id"], "type": "function",
                    "function": {"name": function["name"], "arguments": json.dumps(arguments)},
                })
            except (KeyError, TypeError, ValueError):
                continue
        if not calls:
            issue = ("The model reached its output limit before returning a file edit." if truncated else
                     "The model returned no usable file-editing tool call.")
            stalled_turns += 1
            if stalled_turns == 3:
                announce("Changing approach to get the build moving")
            messages = fresh_context()
            messages[-1]["content"] += f"\n\n{issue} Return one small tool call at a time."
            continue

        issue = ""
        previous_build = build
        read_new_reference = False
        previous_plan = contract_plan
        messages.append({"role": "assistant", "content": "", "tool_calls": calls})
        for call in calls:
            if monotonic() >= deadline:
                break
            function = call["function"]
            name = function["name"]
            try:
                arguments = json.loads(function["arguments"])
                if name == "plan_contract":
                    plan = arguments["plan"]
                    if not isinstance(plan, str) or not 0 < len(plan.strip()) <= 2000:
                        raise ValueError("Write a contract plan of 1 to 2000 characters.")
                    contract_plan = plan.strip()
                    announce("Recording the contract rules and tests")
                    output = {"plan": contract_plan, "next": "Implement the requested behavior and its tests."}
                elif name == "read_stellar_docs":
                    topic = arguments["topic"]
                    output = {"topic": topic, "reference": read_stellar_docs(topic)}
                    announce(f"Reviewing Stellar guidance on {topic.replace('-', ' ')}")
                elif name == "lookup_stellar_docs":
                    topic = arguments["topic"]
                    if not isinstance(topic, str) or topic not in LOOKUP_TOPICS:
                        raise ValueError("Choose a listed Stellar lookup topic.")
                    if topic not in docs_lookups:
                        label = topic.replace("-", " ")
                        announce(f"Searching official Stellar docs for {label}")
                        snippets = lookup_stellar_docs(topic, time_budget=deadline - monotonic())
                        docs_lookups[topic] = snippets
                        announce(f"Loaded official Stellar guidance for {label}" if snippets else
                                 "Using bundled Stellar guidance")
                    output = {"topic": topic, "snippets": docs_lookups[topic]}
                    if not docs_lookups[topic]:
                        output["fallback"] = ("The live search returned no excerpts. Use read_stellar_docs "
                                              "with soroban-contracts and read_verified_example for SDK 30.")
                elif name in ("read_source", "read_verified_example"):
                    path = arguments["path"]
                    if name == "read_verified_example":
                        if path not in RUST_EXAMPLES:
                            raise ValueError("Choose the contract or test source from a verified template.")
                        source = read_template(arguments["template_id"])[path]
                        announce("Reviewing a verified Soroban example")
                    else:
                        source = sources[path]
                    offset = arguments.get("offset", 0)
                    if type(offset) is not int or not 0 <= offset <= len(source):
                        raise ValueError("Choose a valid source offset.")
                    end = offset + SOURCE_PAGE_CHARS
                    output = {"source": source[offset:end]}
                    if end < len(source):
                        output["next_offset"] = end
                elif name in ("replace_source", "edit_source"):
                    path = arguments["path"]
                    if name == "edit_source":
                        old, new = arguments["old"], arguments["new"]
                        if not isinstance(old, str) or not old or sources[path].count(old) != 1:
                            raise ValueError("Choose exact existing text that appears once in this file.")
                        contents = sources[path].replace(old, new, 1)
                    else:
                        contents = arguments["source"]
                    changed = sources[path] != contents
                    if changed:
                        runtime.replace_source(path, contents)
                        sources[path] = contents
                        build = None
                        announce({
                            "src/lib.rs": "Writing smart contract",
                            "src/test.rs": "Writing contract tests",
                        }.get(path, "Updating browser preview"))
                    output = {"saved": path, "changed": changed}
                elif name == "use_project_template":
                    template_id = arguments["template_id"]
                    if not can_use_template or sources != initial:
                        raise ValueError("This project already has source to preserve. Edit it with replace_source.")
                    if template_id not in AGENT_TEMPLATES:
                        raise ValueError("Choose an available agent template.")
                    announce("Applying a verified Stellar template")
                    for path, contents in read_template(template_id).items():
                        if sources[path] != contents:
                            runtime.replace_source(path, contents)
                            sources[path] = contents
                    build = None
                    output = {"template": template_id, "files": list(sources)}
                elif name == "build_and_test":
                    if build is None:
                        build = verify()
                    if sources == initial and build.wasm:
                        output = {"message": "The existing project passes. Apply the requested edits before finishing."}
                    else:
                        output = build_output(build)
                        if remaining := missing_deliverables():
                            output["remaining_work"] = remaining
                else:
                    output = {"error": "Unknown contract tool."}
            except (KeyError, TypeError, ValueError) as error:
                output = {"error": str(error)}
            except ModalError as error:
                raise AgentBuildError("The isolated runtime became unavailable. Your latest draft was saved.",
                                      sources, last_build) from error
            if name in ("read_source", "read_verified_example", "read_stellar_docs", "lookup_stellar_docs") and "error" not in output:
                fingerprint = sha256(json.dumps([name, output], sort_keys=True).encode()).digest()
                read_new_reference |= fingerprint not in references_read
                references_read.add(fingerprint)
            messages.append({
                "role": "tool",
                "tool_call_id": call["id"],
                "content": json.dumps(output),
            })
        if build and build.wasm and sources != initial and not missing_deliverables():
            return AgentResult(summary, build, sources)
        source_state = tuple(sha256(value.encode()).digest() for value in sources.values())
        if (source_state in seen_states and (build is None or build is previous_build)
                and not read_new_reference and not (contract_plan and not previous_plan)):
            stalled_turns += 1
            if stalled_turns == 3:
                announce("Changing approach to get the build moving")
                messages = fresh_context()
        else:
            stalled_turns = 0
        seen_states.add(source_state)
        if build and not build.wasm and build is not previous_build:
            messages = fresh_context()

    reason = ("The workspace reached its build time limit." if monotonic() >= deadline else
              (issue or "The agent could not make further progress after changing its repair approach."))
    if remaining := missing_deliverables():
        reason += f" {remaining}"
    if sources != initial:
        reason += " Your latest draft was saved. Run Generate and test again to continue from it."
    raise AgentBuildError(reason, sources, last_build)
