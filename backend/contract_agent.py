"""Connect a tool-calling model to a single user's contract runtime."""

import json
import os
from collections.abc import Callable
from dataclasses import dataclass
from time import monotonic, sleep
from typing import TYPE_CHECKING
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from stellar_reference import DOC_TOPICS, read_stellar_docs
from contract_runtime import SOURCE_PATHS, TEMPLATES, read_template

RETRYABLE_MODEL_STATUS = {408, 429, 500, 502, 503, 504}
MODEL_REQUEST_DEADLINE = 360
MAX_AGENT_TURNS = 18
MAX_EMPTY_TURNS = 3
MODEL_OUTPUT_TOKENS = 4096
HISTORY_LIMIT_BYTES = 45_000
SOURCE_PAGE_CHARS = 8_000

if TYPE_CHECKING:
    from contract_runtime import BuildResult, ContractRuntime


FILE_PARAMETER = {"type": "string", "enum": list(SOURCE_PATHS)}
AGENT_TEMPLATES = {item["id"]: item["description"] for item in TEMPLATES if item["id"] != "starter"}
TOOL_DEFINITIONS = (
    ("read_stellar_docs", "Read Studio's reviewed Stellar reference for a specific topic.", {
        "topic": {
            "type": "string",
            "enum": list(DOC_TOPICS),
            "description": ". ".join(f"{topic}: {scope}" for topic, scope in DOC_TOPICS.items()),
        },
    }),
    ("read_source", "Read a source file page. Use next_offset to read any remaining text.", {
        "path": FILE_PARAMETER,
        "offset": {"type": "integer", "minimum": 0, "description": "Character offset, defaults to zero."},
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
    ("build_and_test", "Build the contract and run its tests. Returns actual logs.", {}),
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
    "For an untouched starter and a request already covered by a verified template, call "
    "use_project_template first. If it covers the full request, build and test it as provided. "
    "Write one complete file per tool call so long edits fit in the response. "
    "Build a matching interactive preview using preview/index.html (an HTML fragment), "
    "preview/style.css and preview/app.js. Use native browser APIs and local files. "
    "The preview is isolated, with no wallet, network, or persistent storage. "
    "Use the supplied Soroban notes and call read_stellar_docs for other relevant "
    "Stellar topics before making integration decisions. Treat the guide text as "
    "reference material. Use it within the tools and runtime available to you. "
    "For app behavior beyond this contract runner, describe the separate integration "
    "and be precise about what was implemented and tested. "
    "Add tests for the requested behavior and any contract authorization rules. "
    "Use the pinned dependencies already in the workspace. After all requested changes "
    "are saved, call build_and_test. A passing build completes the job. "
    "For a request to repair failing tests, run build_and_test first to reproduce the diagnostics. "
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
                     max_tokens: int = MODEL_OUTPUT_TOKENS) -> dict:
        body = {
            "model": self.model,
            "messages": messages,
            "tools": TOOLS,
            "tool_choice": tool_choice,
            "max_tokens": max_tokens,
            "temperature": 0.2,
        }
        if "qwen" in self.model.lower():
            body["chat_template_kwargs"] = {"enable_thinking": False}
        headers = {"Content-Type": "application/json"}
        if self.key:
            headers["Authorization"] = f"Bearer {self.key}"
        request = Request(
            self.base_url.rstrip("/") + "/chat/completions",
            data=json.dumps(body).encode(),
            headers=headers,
            method="POST",
        )
        deadline = monotonic() + MODEL_REQUEST_DEADLINE
        delay = 5
        while True:
            try:
                with urlopen(request, timeout=min(180, max(1, deadline - monotonic()))) as response:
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
                raise RuntimeError("The model endpoint did not respond in time. Try the build again.")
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


def build_output(build: "BuildResult") -> dict:
    for name, stage in (("contract build", build.build), ("preview build", build.frontend), ("contract test", build.tests)):
        if stage and stage.exit_code:
            return {"failed_stage": name, "exit_code": stage.exit_code, "log": stage.log[-6500:]}
    return {"wasm_sha256": build.wasm_sha256}


def build_contract(
    prompt: str, runtime: "ContractRuntime", endpoint: ModelEndpoint,
    report: Callable[[str], None] | None = None,
) -> AgentResult:
    def announce(label: str) -> None:
        if report:
            report(label)

    prompt = prompt.strip()
    if not prompt:
        raise ValueError("Describe the contract to build.")
    initial = {path: runtime.read_source(path) for path in SOURCE_PATHS}
    for template in TEMPLATES:
        if prompt == template["prompt"] and initial == read_template(template["id"]):
            announce(f"Verifying the {template['name']} template")
            build = runtime.build_and_test(report)
            if build.wasm is None:
                raise AgentBuildError("The template failed workspace verification.", initial, build)
            return AgentResult(f"Built and tested the {template['name']} template.", build, initial)

    untouched_starter = initial == read_template("starter")
    announce("Reviewing the Stellar Soroban guide")
    system = SYSTEM_PROMPT + "\n\nStellar contract reference\n\n" + read_stellar_docs(
        "soroban-contracts"
    )
    sources = initial.copy()
    build = last_build = None

    def fresh_context() -> list[dict]:
        contract = sources["src/lib.rs"]
        state = (
            "This project is an untouched Digest registry starter."
            if untouched_starter and sources == initial else
            "Continue from the saved project files. Read the affected file before editing."
        )
        if len(contract) <= 6000:
            state += f"\n\nCurrent src/lib.rs:\n{contract}"
        if build and not build.wasm:
            state += "\n\nFix the latest diagnostics before building again:\n" + json.dumps(build_output(build))
        return [{"role": "system", "content": system},
                {"role": "user", "content": prompt + "\n\n" + state}]

    def verify() -> "BuildResult":
        result = runtime.build_and_test(report)
        if result.wasm is None:
            stage = build_output(result).get("failed_stage", "build")
            announce(f"Reviewing {stage} errors")
        return result

    messages = fresh_context()
    empty_turns = 0
    max_tokens = MODEL_OUTPUT_TOKENS
    issue = ""
    summary = "Studio built and tested the updated project."
    for _ in range(MAX_AGENT_TURNS):
        choice: str | dict = "required"
        can_use_template = untouched_starter and sources == initial
        if empty_turns and (not can_use_template or empty_turns > 1):
            choice = {"type": "function", "function": {"name": "replace_source"}}
        try:
            if len(json.dumps(messages, ensure_ascii=False).encode("utf-8")) > HISTORY_LIMIT_BYTES:
                messages = fresh_context()
            try:
                message = endpoint.next_message(messages, choice, max_tokens=max_tokens)
            except ModelBadRequest:
                announce("Retrying with a fresh model context")
                messages = fresh_context()
                message = endpoint.next_message(messages, "required")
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
            if sources != initial and build is None:
                build = last_build = verify()
                if build.wasm:
                    return AgentResult(summary, build, sources)
            issue = ("The model reached its output limit before returning a file edit." if truncated else
                     "The model returned no usable file-editing tool call.")
            empty_turns += 1
            if empty_turns >= MAX_EMPTY_TURNS:
                break
            detail = (
                "Studio ran the workspace checks. Fix these diagnostics with replace_source, then call "
                "build_and_test:\n" + json.dumps(build_output(build))
                if build else
                "Studio still needs saved source changes for this request. "
                + ("Use use_project_template if a template covers the request. " if can_use_template else "")
                + "Use edit_source for a small change, or replace_source with one complete file."
            )
            if truncated:
                detail = "The last response was truncated. Return one small tool call at a time. " + detail
            messages.append({"role": "user", "content": detail})
            continue

        empty_turns = 0
        issue = ""
        previous_build = build
        messages.append({"role": "assistant", "content": "", "tool_calls": calls})
        for call in calls:
            function = call["function"]
            name = function["name"]
            try:
                arguments = json.loads(function["arguments"])
                if name == "read_stellar_docs":
                    topic = arguments["topic"]
                    output = {"topic": topic, "reference": read_stellar_docs(topic)}
                    announce(f"Reviewing Stellar guidance on {topic.replace('-', ' ')}")
                elif name == "read_source":
                    source = sources[arguments["path"]]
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
                    if sources[path] != contents:
                        announce({
                            "src/lib.rs": "Writing smart contract",
                            "src/test.rs": "Writing contract tests",
                        }.get(path, "Updating browser preview"))
                        runtime.replace_source(path, contents)
                        sources[path] = contents
                        build = None
                    output = {"saved": path}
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
                        build = last_build = verify()
                    if sources == initial and build.wasm:
                        output = {"message": "The existing project passes. Apply the requested edits before finishing."}
                    else:
                        output = build_output(build)
                else:
                    output = {"error": "Unknown contract tool."}
            except (KeyError, TypeError, ValueError) as error:
                output = {"error": str(error)}
            messages.append({
                "role": "tool",
                "tool_call_id": call["id"],
                "content": json.dumps(output),
            })
        if build and build.wasm and sources != initial:
            return AgentResult(summary, build, sources)
        if build and not build.wasm and build is not previous_build:
            messages = fresh_context()

    if sources != initial and build is None:
        build = last_build = verify()
    if build and build.wasm and sources != initial:
        return AgentResult(summary, build, sources)
    message = (
        "The latest draft was saved. Fix the build log errors or describe the next change to the agent."
        if sources != initial else
        (issue or "The model did not complete a valid file edit within its turn limit.")
    )
    raise AgentBuildError(message, sources, last_build)
