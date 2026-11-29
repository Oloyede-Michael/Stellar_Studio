import json
import unittest
from io import BytesIO
from unittest.mock import Mock, patch
from urllib.error import HTTPError

from contract_agent import AgentBuildError, ModelBadRequest, ModelEndpoint, build_contract
from contract_runtime import BuildResult, Stage, TEMPLATES, read_template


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
