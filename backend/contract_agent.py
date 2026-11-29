"""Connect a tool-calling model to a single user's contract runtime."""

import json
import os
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
    ("read_source", "Read a contract or frontend source file.", {"path": FILE_PARAMETER}),
    ("replace_source", "Replace a contract or frontend source file in this project.", {
        "path": FILE_PARAMETER,
        "source": {"type": "string", "description": "Complete contents of the file."},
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
                "required": list(properties),
                "additionalProperties": False,
            },
        },
    }
    for name, description, properties in TOOL_DEFINITIONS
]
SYSTEM_PROMPT = (
    "You are Stella Studio's contract builder. Implement the user's request as a "
    "Soroban Rust SDK 30 contract. Read the existing code and edit src/lib.rs and src/test.rs "
    "where the request requires contract changes. Use replace_source to write changes. "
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
    "Use the pinned dependencies already in the workspace. Run build_and_test after "
    "editing and use the actual compiler and test results to fix errors. "
    "When a build fails, inspect its diagnostics and correct the source before retrying. "
    "Save the requested changes before writing the final summary. Summarize what you built "
    "and what the tests verified. Deployment is a separate "
    "user action. You have no wallet or deployment tool."
)


@dataclass(frozen=True)
class ModelEndpoint:
    base_url: str
    model: str
    key: str | None = None

    @classmethod
    def from_environment(cls) -> "ModelEndpoint":
        base_url = os.environ.get("STELLA_MODEL_BASE_URL", "").strip()
        if not base_url:
            raise ValueError("Set STELLA_MODEL_BASE_URL to the Modal vLLM endpoint, including /v1.")
        return cls(
            base_url=base_url,
            model=os.environ.get("STELLA_MODEL_NAME", "Qwen/Qwen3.8-27B"),
            key=os.environ.get("STELLA_MODEL_API_KEY"),
        )

    def next_message(self, messages: list[dict], tool_choice: str | dict) -> dict:
        body = {
            "model": self.model,
            "messages": messages,
            "tools": TOOLS,
            "tool_choice": tool_choice,
            "max_tokens": 8192,
        }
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
                    return json.load(response)["choices"][0]["message"]
            except HTTPError as error:
                if error.code not in RETRYABLE_MODEL_STATUS:
                    raise RuntimeError(f"Model request failed with HTTP {error.code}.") from error
                error.close()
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
    return {
        "build_exit_code": build.build.exit_code,
        "build_log": build.build.log[-12000:],
        "test_exit_code": build.tests.exit_code if build.tests else None,
        "test_log": build.tests.log[-12000:] if build.tests else "",
        "frontend_log": build.frontend.log[-12000:] if build.frontend else "",
        "wasm_sha256": build.wasm_sha256,
    }


def verify_sources(runtime: "ContractRuntime", sources: dict[str, str]) -> "BuildResult":
    for path, contents in sources.items():
        runtime.replace_source(path, contents)
    return runtime.build_and_test()


def build_contract(
    prompt: str, runtime: "ContractRuntime", endpoint: ModelEndpoint,
) -> AgentResult:
    if not prompt.strip():
        raise ValueError("Describe the contract to build.")
    initial = {path: runtime.read_source(path) for path in SOURCE_PATHS}
    untouched_starter = initial == read_template("starter")
    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT + (
                "\nThis project is an untouched Digest registry starter."
                if untouched_starter else "\nThis project has its own source. Work on those files."
            ) + "\n\nStellar contract reference\n\n"
            + read_stellar_docs("soroban-contracts"),
        },
        {"role": "user", "content": prompt},
    ]
    sources = initial.copy()
    build = last_build = None
    empty_turns = 0
    for _ in range(MAX_AGENT_TURNS):
        choice: str | dict = "auto" if build and build.wasm else "required"
        can_use_template = untouched_starter and sources == initial
        if empty_turns and (not can_use_template or empty_turns > 1):
            choice = {"type": "function", "function": {"name": "replace_source"}}
        try:
            message = endpoint.next_message(messages, choice)
        except RuntimeError as error:
            if build and build.wasm:
                return AgentResult("Studio built and tested the updated project.", build, sources)
            raise AgentBuildError(str(error), sources, last_build) from error
        calls = [
            call for call in message.get("tool_calls") or []
            if isinstance(call, dict) and isinstance(call.get("id"), str)
            and isinstance(call.get("function"), dict)
            and isinstance(call["function"].get("name"), str)
        ]
        if not calls:
            if build and build.wasm:
                return AgentResult(message.get("content") or "Contract built and tested.", build, sources)
            if sources != initial and build is None:
                build = last_build = verify_sources(runtime, sources)
                if build.wasm:
                    return AgentResult("Studio built and tested the updated project.", build, sources)
            empty_turns += 1
            if empty_turns >= MAX_EMPTY_TURNS:
                break
            if message.get("content"):
                messages.append({"role": "assistant", "content": message["content"]})
            detail = (
                "Studio ran the workspace checks. Fix these diagnostics with replace_source, then call "
                "build_and_test:\n" + json.dumps(build_output(build))
                if build else
                "Studio still needs saved source changes for this request. "
                + ("Use use_project_template if a template covers the request. " if can_use_template else "")
                + "Use read_source if needed, then call replace_source with complete file contents before you summarize."
            )
            messages.append({"role": "user", "content": detail})
            continue

        empty_turns = 0
        messages.append({"role": "assistant", "content": message.get("content"), "tool_calls": calls})
        for call in calls:
            function = call["function"]
            name = function["name"]
            try:
                arguments = json.loads(function["arguments"])
                if name == "read_stellar_docs":
                    topic = arguments["topic"]
                    output = {"topic": topic, "reference": read_stellar_docs(topic)}
                elif name == "read_source":
                    output = {"source": sources[arguments["path"]]}
                elif name == "replace_source":
                    path, contents = arguments["path"], arguments["source"]
                    if sources[path] != contents:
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
                    sources = read_template(template_id)
                    build = None
                    output = {"template": template_id, "files": list(sources)}
                elif name == "build_and_test":
                    if sources == initial:
                        output = {"error": "Apply the requested source changes with replace_source before testing."}
                    else:
                        if build is None:
                            build = last_build = verify_sources(runtime, sources)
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

    if sources != initial and build is None:
        build = last_build = verify_sources(runtime, sources)
    if build and build.wasm:
        return AgentResult("Contract built and tested.", build, sources)
    message = (
        "The latest draft was saved. Fix the build log errors or describe the next change to the agent."
        if sources != initial else
        "The model did not save any source changes. Describe the files or behavior to add and try again."
    )
    raise AgentBuildError(message, sources, last_build)
