"""Connect a tool-calling model to a single user's contract runtime."""

import json
import os
from dataclasses import dataclass
from time import monotonic, sleep
from typing import TYPE_CHECKING
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from stellar_reference import DOC_TOPICS, read_stellar_docs
from contract_runtime import SOURCE_PATHS

RETRYABLE_MODEL_STATUS = {408, 429, 500, 502, 503, 504}
MODEL_REQUEST_DEADLINE = 360

if TYPE_CHECKING:
    from contract_runtime import BuildResult, ContractRuntime


FILE_PARAMETER = {"type": "string", "enum": list(SOURCE_PATHS)}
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
    "Soroban Rust SDK 30 contract. Read and edit src/lib.rs and src/test.rs. "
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
    "Summarize what you built and what the tests verified. Deployment is a separate "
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

    def next_message(self, messages: list[dict], tool_choice: str) -> dict:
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


def build_contract(
    prompt: str, runtime: "ContractRuntime", endpoint: ModelEndpoint,
) -> AgentResult:
    if not prompt.strip():
        raise ValueError("Describe the contract to build.")

    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT + "\n\nStellar contract reference\n\n"
            + read_stellar_docs("soroban-contracts"),
        },
        {"role": "user", "content": prompt},
    ]
    build = None
    sources = {}
    for _ in range(12):
        verified = build is not None and build.wasm is not None
        message = endpoint.next_message(messages, "auto" if verified else "required")
        calls = message.get("tool_calls") or []
        if not calls:
            if verified:
                return AgentResult(message.get("content") or "Contract built and tested.", build, sources)
            raise RuntimeError("The model stopped before the contract built and passed its tests.")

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
                    output = {"source": runtime.read_source(arguments["path"])}
                elif name == "replace_source":
                    runtime.replace_source(arguments["path"], arguments["source"])
                    build = None
                    output = {"saved": arguments["path"]}
                elif name == "build_and_test":
                    sources = {path: runtime.read_source(path) for path in SOURCE_PATHS}
                    build = runtime.build_and_test()
                    output = {
                        "build_exit_code": build.build.exit_code,
                        "build_log": build.build.log[-12000:],
                        "test_exit_code": build.tests.exit_code if build.tests else None,
                        "test_log": build.tests.log[-12000:] if build.tests else "",
                        "frontend_log": build.frontend.log[-12000:] if build.frontend else "",
                        "wasm_sha256": build.wasm_sha256,
                    }
                else:
                    output = {"error": "Unknown contract tool."}
            except (KeyError, TypeError, ValueError) as error:
                output = {"error": str(error)}
            messages.append({
                "role": "tool",
                "tool_call_id": call["id"],
                "content": json.dumps(output),
            })

    if build is not None and build.wasm is not None:
        return AgentResult("Contract built and tested.", build, sources)
    raise RuntimeError("The agent reached its tool limit before obtaining a passing build.")
