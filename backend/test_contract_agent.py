import json
import subprocess
import sys
import unittest
from io import BytesIO
from unittest.mock import Mock, patch
from urllib.error import HTTPError

from modal.exception import Error as ModalError

from acceptance_policy import CROWDFUNDING, project_suite
from contract_agent import (AgentBuildError, ModelBadRequest, ModelEndpoint, build_contract, build_output,
                            repair_context, repair_sdk_compile_errors)
from contract_runtime import CAPTURE_COMMAND_OUTPUT, BuildResult, Stage, TEMPLATES, UserRuntimes, read_template
from stellar_reference import LOOKUP_TOPICS


def tool(name, arguments, call_id):
    return {
        "id": call_id,
        "type": "function",
        "function": {"name": name, "arguments": json.dumps(arguments)},
    }


class AgentTests(unittest.TestCase):
    def setUp(self):
        self.sources = read_template("starter")
        self.runtime = Mock()
        self.runtime.read_source.side_effect = self.sources.__getitem__
        self.runtime.replace_source.side_effect = self.sources.__setitem__
        self.runtime.build_and_test.return_value = BuildResult(Stage(0, ""), wasm=b"wasm")
        self.runtime.test_contract.return_value = Stage(0, "")
        self.endpoint = Mock()

    def test_template_prompt_calls_workspace_build_without_inference(self):
        for template in TEMPLATES:
            with self.subTest(template=template["id"]):
                self.sources.clear()
                self.sources.update(read_template(template["id"]))
                self.runtime.build_and_test.reset_mock()
                result = build_contract(template["prompt"], self.runtime, self.endpoint)
                self.assertEqual(result.sources, self.sources)
                self.runtime.build_and_test.assert_called_once()
        self.endpoint.next_message.assert_not_called()

    def test_stellar_lookup_supplies_cached_excerpts_and_sends_only_public_query(self):
        requests = []
        lookups = [
            {"tool_calls": [tool("lookup_stellar_docs", {"topic": "tokens"}, "docs")]},
            {"tool_calls": [tool("lookup_stellar_docs", {"topic": "tokens"}, "repeat")]},
            {"tool_calls": [
                tool("replace_source", {"path": "src/lib.rs", "source": "revised contract"}, "write"),
                tool("build_and_test", {}, "build"),
            ]},
        ]

        def next_message(messages, choice, **kwargs):
            requests.append(json.loads(json.dumps(messages)))
            return lookups[len(requests) - 1]

        self.endpoint.next_message.side_effect = next_message
        excerpts = ("Title: Testing\nLink: https://developers.stellar.org/docs/build/guides/tokens/stellar-asset-contract",)
        with patch("stellar_reference._search_stellar_docs", return_value=excerpts) as search:
            result = build_contract("Add transfer support for my private product.", self.runtime, self.endpoint)

        search.assert_awaited_once_with(LOOKUP_TOPICS["tokens"], 8)
        self.assertIn("Before editing Rust, map each state-changing entrypoint", requests[0][0]["content"])
        for index in (1, 2):
            self.assertEqual(list(excerpts), json.loads(requests[index][-1]["content"])["snippets"])
        self.assertEqual("revised contract", result.sources["src/lib.rs"])

    def test_unavailable_stellar_mcp_leaves_local_docs_and_build_available(self):
        self.endpoint.next_message.side_effect = [
            {"tool_calls": [tool("lookup_stellar_docs", {"topic": "authorization"}, "docs")]},
            {"tool_calls": [
                tool("replace_source", {"path": "src/lib.rs", "source": "revised contract"}, "write"),
                tool("build_and_test", {}, "build"),
            ]},
        ]
        with patch("mcp.client.streamable_http.streamable_http_client", side_effect=TimeoutError):
            result = build_contract("Add a restricted edit.", self.runtime, self.endpoint)

        messages = self.endpoint.next_message.call_args.args[0]
        docs = next(message for message in messages if message.get("tool_call_id") == "docs")
        self.assertIn("read_verified_example", json.loads(docs["content"])["fallback"])
        self.assertIn("Stellar contract reference", messages[0]["content"])
        self.assertEqual(b"wasm", result.build.wasm)

    def test_truncated_response_retries_then_applies_a_targeted_edit(self):
        before = self.sources["src/lib.rs"].splitlines()[0]
        self.endpoint.next_message.side_effect = [
            {"finish_reason": "length"},
            {"tool_calls": [tool("edit_source", {
                "path": "src/lib.rs", "old": before, "new": before + "\n// revised"
            }, "edit")]},
            {"tool_calls": [tool("build_and_test", {}, "verify")]},
        ]
        result = build_contract("Add a comment to the contract.", self.runtime, self.endpoint)
        self.assertIn("// revised", result.sources["src/lib.rs"])
        self.assertEqual(result.sources, self.sources)
        self.assertEqual(self.endpoint.next_message.call_args_list[1].kwargs["max_tokens"], 8192)
        self.assertEqual(self.endpoint.next_message.call_count, 3)
        self.runtime.build_and_test.assert_called_once()

    def test_repeated_truncation_reports_why_no_edit_was_saved(self):
        self.endpoint.next_message.return_value = {"finish_reason": "length"}
        with self.assertRaisesRegex(AgentBuildError, "output limit"):
            build_contract("Add a new method.", self.runtime, self.endpoint)
        self.runtime.build_and_test.assert_not_called()

    def test_model_rejection_after_failed_tests_recovers_with_latest_diagnostics(self):
        failing_test = "token_client.mint(&client, &1000);"
        corrected_test = "asset_client.mint(&client, &1000);"
        diagnostics = "error[E0599]: no method named `mint` found for struct `Client`"
        self.runtime.build_and_test.side_effect = [
            BuildResult(Stage(0, ""), tests=Stage(1, diagnostics)),
            BuildResult(Stage(0, ""), tests=Stage(0, ""), wasm=b"wasm"),
        ]
        turns = iter([
            {"tool_calls": [
                tool("replace_source", {"path": "src/test.rs", "source": failing_test}, "write"),
                {"id": "broken", "function": {"name": "edit_source", "arguments": "{"}},
            ]},
            {"tool_calls": [tool("build_and_test", {}, "build")]},
            ModelBadRequest("The model request exceeded its context window (HTTP 400)."),
            {"tool_calls": [tool("edit_source", {
                "path": "src/test.rs", "old": failing_test, "new": corrected_test,
            }, "fix")]},
            {"tool_calls": [tool("build_and_test", {}, "rebuild")]},
        ])
        requests = []

        def next_message(messages, choice, **kwargs):
            requests.append(json.loads(json.dumps(messages)))
            turn = next(turns)
            if isinstance(turn, Exception):
                raise turn
            return turn

        self.endpoint.next_message.side_effect = next_message
        activity = []
        result = build_contract("Build and test an asset transfer.", self.runtime, self.endpoint, activity.append)
        self.assertEqual(result.sources["src/test.rs"], corrected_test)
        self.assertNotIn('"broken"', json.dumps(requests[1]))
        self.assertEqual([message["role"] for message in requests[3]], ["system", "user"])
        self.assertIn("StellarAssetClient", requests[3][0]["content"])
        self.assertIn(diagnostics, requests[3][1]["content"])
        self.assertIn("Reviewing contract test errors", activity)
        self.assertIn("Retrying with a fresh model context", activity)

    def test_known_sdk_compile_errors_are_corrected_and_verified_before_model_retry(self):
        contract = (
            "#[contracterror]\n#[repr(u32)]\npub enum Error { Missing = 1 }\n"
            "pub fn check(env: Env) {\n"
            "    let tool = env.storage().persistent().get::<Tool>(&key);\n"
            "    if tool.is_none() { panic!(Error::Missing); }\n"
            "    let other = registry.get::<Tool>(&key);\n"
            "}\n"
            "pub fn no_environment() {\n"
            "    panic!(Error::Missing);\n"
            "}\n"
        )
        failure = (
            "error[E0107]: method takes 2 generic arguments but 1 generic argument was supplied\n"
            "  --> src/lib.rs:5:43\n"
            "error: format argument must be a string literal\n  --> src/lib.rs:6:32\n"
            "error[E0107]: method takes 2 generic arguments but 1 generic argument was supplied\n"
            "  --> src/lib.rs:7:26\n"
            "error: format argument must be a string literal\n  --> src/lib.rs:10:12\n"
        )
        self.assertEqual(contract, repair_sdk_compile_errors(contract, "error: unrelated failure"))
        self.runtime.build_and_test.side_effect = [BuildResult(Stage(1, failure)),
                                                   BuildResult(Stage(0, ""), wasm=b"wasm")]
        self.endpoint.next_message.return_value = {"tool_calls": [
            tool("replace_source", {"path": "src/lib.rs", "source": contract}, "draft"),
            tool("build_and_test", {}, "build"),
        ]}
        result = build_contract("Fix these SDK calls.", self.runtime, self.endpoint)
        self.assertIn("persistent().get::<_, Tool>(&key)", result.sources["src/lib.rs"])
        self.assertIn("panic_with_error!(&env, Error::Missing)", result.sources["src/lib.rs"])
        self.assertIn("registry.get::<Tool>(&key)", result.sources["src/lib.rs"])
        self.assertIn("panic!(Error::Missing)", result.sources["src/lib.rs"])
        self.assertEqual(2, self.runtime.build_and_test.call_count)
        self.endpoint.next_message.assert_called_once()

    def test_stalled_agent_verifies_latest_draft_and_keeps_plan_for_next_repair(self):
        self.runtime.build_and_test.side_effect = [
            BuildResult(Stage(1, "error: original compile failure")),
            BuildResult(Stage(1, "error: latest draft diagnostic")),
            BuildResult(Stage(0, ""), wasm=b"wasm"),
        ]
        plan = "Only the current borrower can return the tool. Test wrong signer and cleared borrower."
        read = {"tool_calls": [tool("read_stellar_docs", {"topic": "soroban-contracts"}, "read")]}
        turns = iter([
            {"tool_calls": [tool("plan_contract", {"plan": plan}, "plan")]},
            {"tool_calls": [
                tool("replace_source", {"path": "src/lib.rs", "source": "initial draft"}, "draft"),
                tool("build_and_test", {}, "build"),
            ]},
            {"tool_calls": [tool("replace_source", {"path": "src/lib.rs", "source": "unchecked edit"}, "edit")]},
            read, read, read, read,
            {"tool_calls": [
                tool("replace_source", {"path": "src/lib.rs", "source": "corrected draft"}, "fix"),
                tool("build_and_test", {}, "rebuild"),
            ]},
        ])
        requests = []

        def next_message(messages, choice, **kwargs):
            requests.append(messages[1]["content"])
            return next(turns)

        self.endpoint.next_message.side_effect = next_message
        activity = []
        result = build_contract("Build a workshop tool lending contract.", self.runtime, self.endpoint, activity.append)
        self.assertIn("Checking the latest saved changes", activity)
        self.assertIn("latest draft diagnostic", requests[-1])
        self.assertIn(plan, requests[-1])
        self.assertEqual("corrected draft", result.sources["src/lib.rs"])

    def test_continuous_repair_edits_recheck_latest_source(self):
        self.runtime.build_and_test.side_effect = [
            BuildResult(Stage(1, "error: initial compile failure")),
            BuildResult(Stage(0, ""), wasm=b"wasm"),
        ]
        self.endpoint.next_message.side_effect = [
            {"tool_calls": [tool("build_and_test", {}, "build")]},
            *[
                {"tool_calls": [tool("replace_source", {
                    "path": "src/lib.rs", "source": f"Repair draft {index}",
                }, f"draft-{index}")]}
                for index in range(1, 6)
            ],
        ]
        result = build_contract("Repair an existing contract.", self.runtime, self.endpoint)
        self.assertEqual("Repair draft 5", result.sources["src/lib.rs"])
        self.assertEqual(2, self.runtime.build_and_test.call_count)

    def test_repairs_continue_past_old_turn_limit_with_compiler_context(self):
        diagnostics = "error[E0515]: cannot return value referencing local variable `invoke`\n  --> src/test.rs:1:1\n  | MockAuth"
        failed = BuildResult(Stage(0, ""), tests=Stage(1, diagnostics))
        passed = BuildResult(Stage(0, ""), tests=Stage(0, ""), wasm=b"wasm")
        self.runtime.build_and_test.side_effect = [failed, passed]
        self.runtime.test_contract.side_effect = [failed.tests] * 9 + [passed.tests]
        turns = []
        for attempt in range(11):
            turns.extend([
                {"tool_calls": [tool("replace_source", {
                    "path": "src/test.rs", "source": f"// repair {attempt}",
                }, f"edit-{attempt}")]},
                {"tool_calls": [tool("build_and_test", {}, f"check-{attempt}")]},
            ])
        self.endpoint.next_message.side_effect = turns
        result = build_contract("Fix the nested token authorization test.", self.runtime, self.endpoint)
        self.assertEqual("// repair 10", result.sources["src/test.rs"])
        self.assertEqual(22, self.endpoint.next_message.call_count)
        retry = self.endpoint.next_message.call_args_list[4]
        self.assertTrue(retry.kwargs["think"])
        self.assertIn("The same error survived", retry.args[0][1]["content"])
        self.assertIn("Move the mock_auths call into the helper", retry.args[0][1]["content"])
        self.assertIn("Current src/test.rs around line 1", retry.args[0][1]["content"])
        self.assertEqual(2, self.runtime.build_and_test.call_count)

    def test_passing_contract_keeps_running_while_requested_preview_is_starter(self):
        def write(path, source):
            return tool("replace_source", {"path": path, "source": source}, path)

        self.endpoint.next_message.side_effect = [
            {"tool_calls": [write("src/lib.rs", "contract"), write("src/test.rs", "tests"),
                            tool("build_and_test", {}, "intermediate")]},
            {"tool_calls": [write("preview/index.html", "markup"), write("preview/app.js", "script"),
                            tool("build_and_test", {}, "final")]},
        ]
        result = build_contract("Make an event check-in page. Give me a preview I can try.", self.runtime, self.endpoint)
        followup = self.endpoint.next_message.call_args_list[1].args[0]
        remaining = json.loads(next(message["content"] for message in followup
                                    if message.get("tool_call_id") == "intermediate"))["remaining_work"]
        self.assertIn("preview/index.html, preview/app.js", remaining)
        self.assertEqual("script", result.sources["preview/app.js"])
        self.assertEqual(2, self.runtime.build_and_test.call_count)

    def test_independent_browser_failure_returns_to_agent_for_repair(self):
        broken = "const pledge = 10; pledge();"
        fixed = "function pledge() {} pledge();"
        failing = BuildResult(Stage(0, ""), tests=Stage(0, ""), acceptance_contract=Stage(0, ""),
                              acceptance_browser=Stage(1, "Preview JavaScript failed: pledge is not a function"))
        passing = BuildResult(Stage(0, ""), tests=Stage(0, ""), acceptance_contract=Stage(0, ""),
                              acceptance_browser=Stage(0, ""), wasm=b"wasm")
        self.runtime.build_and_test.side_effect = [failing, passing]
        self.endpoint.next_message.side_effect = [
            {"tool_calls": [tool("replace_source", {"path": "preview/app.js", "source": broken}, "write"),
                            tool("build_and_test", {}, "verify")]},
            {"tool_calls": [tool("edit_source", {"path": "preview/app.js", "old": broken, "new": fixed}, "fix"),
                            tool("build_and_test", {}, "recheck")]},
        ]
        result = build_contract("Fix the preview controls.", self.runtime, self.endpoint,
                                acceptance_profile=CROWDFUNDING)
        self.assertIn("pledge is not a function", self.endpoint.next_message.call_args_list[1].args[0][1]["content"])
        self.assertEqual(fixed, result.sources["preview/app.js"])
        for call in self.runtime.build_and_test.call_args_list:
            self.assertEqual(CROWDFUNDING, call.kwargs["acceptance_profile"])

    def test_preview_revision_receives_interaction_guide(self):
        initial = self.sources.copy()
        self.endpoint.next_message.return_value = {"tool_calls": [
            tool("replace_source", {"path": "preview/index.html", "source": "<main>Receipt workspace</main>"}, "design"),
            tool("build_and_test", {}, "verify"),
        ]}
        result = build_contract("Polish the delivery receipt UI. Keep the contract and tests unchanged.",
                                self.runtime, self.endpoint)
        system = self.endpoint.next_message.call_args.args[0][0]["content"]
        self.assertIn("Studio preview design reference", system)
        self.assertIn("switching roles", system)
        self.assertIn("Keep the confirmed receipt visible and locked", system)
        self.assertEqual(initial["src/lib.rs"], result.sources["src/lib.rs"])
        self.assertEqual(initial["src/test.rs"], result.sources["src/test.rs"])

    def test_crowdfunding_suite_selected_from_request_or_existing_contract(self):
        self.assertIsNone(project_suite("Build an account counter.", self.sources))
        self.assertEqual(CROWDFUNDING, project_suite("Build LaunchJar.", self.sources))
        self.sources["src/lib.rs"] = "fn create_campaign() {} fn pledge() {} fn claim_refund() {}"
        self.assertEqual(CROWDFUNDING, project_suite("", self.sources))

    def test_app_preview_does_not_finish_before_contract_and_tests(self):
        self.endpoint.next_message.side_effect = [
            {"tool_calls": [tool("replace_source", {
                "path": "preview/index.html", "source": "<main>LaunchJar</main>",
            }, "markup"), tool("build_and_test", {}, "verify")]},
            *([{}] * 10),
        ]
        with self.assertRaisesRegex(AgentBuildError, r"src/lib\.rs, src/test\.rs") as error:
            build_contract("Build a crowdfunding dApp.", self.runtime, self.endpoint)
        self.assertEqual("<main>LaunchJar</main>", error.exception.sources["preview/index.html"])
        self.assertEqual(1, self.runtime.build_and_test.call_count)

    def test_runtime_failure_retains_previous_successful_edits(self):
        original_tests = self.sources["src/test.rs"]
        self.runtime.replace_source.side_effect = [None, ModalError("Sandbox unavailable")]
        self.endpoint.next_message.return_value = {"tool_calls": [
            tool("replace_source", {"path": "src/lib.rs", "source": "revised contract"}, "contract"),
            tool("replace_source", {"path": "src/test.rs", "source": "unsaved tests"}, "tests"),
        ]}
        with self.assertRaisesRegex(AgentBuildError, "latest draft was saved") as error:
            build_contract("Update the contract.", self.runtime, self.endpoint)
        self.assertEqual("revised contract", error.exception.sources["src/lib.rs"])
        self.assertEqual(original_tests, error.exception.sources["src/test.rs"])

    def test_hosted_runtime_can_stay_alive_during_long_inference(self):
        with patch("contract_runtime.modal.Sandbox.create") as create:
            UserRuntimes(idle_timeout=None).open(user_id="user", project_id="project")
        self.assertIsNone(create.call_args.kwargs["idle_timeout"])
        self.assertEqual(1800, create.call_args.kwargs["timeout"])
        self.assertTrue(create.call_args.kwargs["block_network"])

    def test_compiler_feedback_keeps_errors_before_repeated_trait_diagnostics(self):
        root = "error: enum variant Pledge has unsupported named fields\n  --> src/lib.rs:11:5\n"
        followon = "error[E0277]: Key does not implement TryFromVal\n  --> src/lib.rs:200:10\n" + "detail " * 110 + "\n"
        tail = "error[E0599]: no method named `contract_id`\n  --> src/lib.rs:216:36\n"
        log = root + followon * 90 + "\n" + tail
        capture = subprocess.run([sys.executable, "-c", CAPTURE_COMMAND_OUTPUT], input=log.encode(),
                                 capture_output=True, check=True).stdout.decode().replace("\r\n", "\n")
        self.assertIn(root, capture)
        self.assertIn(tail, capture)
        self.assertLess(len(capture), 66_000)
        diagnostics = build_output(BuildResult(Stage(101, capture)))
        self.assertIn(root.rstrip(), diagnostics["log"])
        self.assertEqual(diagnostics["log"].count("Key does not implement TryFromVal"), 1)
        self.assertIn(tail.rstrip(), diagnostics["log"])
        context = repair_context(diagnostics, {"src/lib.rs": "#[contracttype]"})
        self.assertIn("current_contract_address()", context)
        self.assertIn("Pledge((u32, Address))", context)

    def test_failed_authorization_assertion_is_preserved_and_explained(self):
        log = (
            "running tests\n" + "test test::another_case ... ok\n" * 250
            + "---- test::wrong_signer_cannot_cancel stdout ----\n"
            "thread 'test::wrong_signer_cannot_cancel' panicked at src/test.rs:7:5:\n"
            "assertion `left == right` failed\n  left: Err(Err(Abort))\n right: Err(Ok(NotReserved))\n"
            + "snapshot detail\n" * 250 + "error: test failed, to rerun pass `--lib`\n"
        )
        diagnostics = build_output(BuildResult(Stage(0, ""), tests=Stage(101, log)))
        self.assertIn("wrong_signer_cannot_cancel", diagnostics["log"])
        self.assertIn("Err(Err(Abort))", diagnostics["log"])
        self.assertIn("Err(Ok(NotReserved))", diagnostics["log"])
        guidance = repair_context(diagnostics, self.sources)
        self.assertIn("require_auth", guidance)
        self.assertIn("owner's record and counters are unchanged", guidance)
        self.assertIn("typed domain error separately", guidance)

    def test_opaque_wrong_signer_assertion_explains_both_rejection_paths(self):
        log = ("---- test::non_manager_cannot_add stdout ----\n"
               "thread 'test::non_manager_cannot_add' panicked at src/test.rs:2:5:\n"
               "assertion failed: matches!(result, Err(Ok(e)) if e == Error::NotManager.into())\n")
        sources = {"src/test.rs": "let result = client.try_add_tool(&id);\nassert!(matches!(result, Err(Ok(_))));",
                   "src/lib.rs": "pub fn add_tool(env: Env, id: u32) { manager.require_auth(); }"}
        guidance = repair_context({"failed_stage": "contract test", "log": log}, sources)
        self.assertIn("This assertion hid the actual result", guidance)
        self.assertIn("Contract entrypoint under test", guidance)
        self.assertIn("verify the attempted write did not happen", guidance)

    def test_rejected_context_returns_a_safe_user_facing_error(self):
        endpoint = ModelEndpoint("https://model.example/v1", "stella-studio-qwen")
        failure = HTTPError("https://model.example", 400, "Bad Request", {}, BytesIO(
            b'{"error":{"message":"Maximum context length exceeded. raw source content"}}'
        ))
        with patch("contract_agent.urlopen", side_effect=failure):
            with self.assertRaisesRegex(ModelBadRequest, r"^The model request exceeded its context window \(HTTP 400\).$"):
                endpoint.next_message([], "required")

    def test_qwen_request_disables_thinking_and_exposes_truncation(self):
        endpoint = ModelEndpoint("https://model.example/v1", "stella-studio-qwen")
        with patch("contract_agent.urlopen") as request:
            response = request.return_value.__enter__.return_value
            response.read.return_value = b'{"choices":[{"message":{},"finish_reason":"length"}]}'
            message = endpoint.next_message([], "required")
            body = json.loads(request.call_args.args[0].data)
        self.assertEqual(body["chat_template_kwargs"], {"enable_thinking": False})
        self.assertEqual(body["max_tokens"], 4096)
        self.assertEqual(message["finish_reason"], "length")


if __name__ == "__main__":
    unittest.main()
