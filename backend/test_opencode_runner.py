import json
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from contract_agent import ModelEndpoint
from contract_runtime import PROJECT, SOURCE_PATHS, BuildResult, Stage, read_template
from opencode_runner import OPENCODE_REQUEST, build_with_opencode, opencode_config


class OpenCodeRunnerTests(unittest.TestCase):
    def test_only_verified_draft_is_returned_and_build_errors_reach_next_attempt(self):
        source = read_template("loan-requests")
        runtime = Mock()
        runtime.read_source.side_effect = source.__getitem__
        failed = BuildResult(Stage(0, ""), tests=Stage(1, "error[E0308]: SDK test type mismatch"))
        passed = BuildResult(Stage(0, ""), tests=Stage(0, ""), wasm=b"valid-wasm")
        runtime.build_and_test.side_effect = [failed, failed, passed]
        endpoint = ModelEndpoint("https://model.example/v1", "qwen", "private-worker-token")

        with patch("opencode_runner.modal.Sandbox.create") as create:
            draft = create.return_value
            contents = {}
            files = draft.filesystem
            files.write_text.side_effect = lambda value, path: contents.__setitem__(path, value)
            files.read_text.side_effect = contents.__getitem__
            files.stat.side_effect = lambda path: SimpleNamespace(size=len(contents[path]))
            turns = iter(["failed attempt", "fixed test"])

            def edit(*args, **kwargs):
                if args[:3] != ("python", "-c", OPENCODE_REQUEST):
                    return SimpleNamespace(wait=lambda: 0)
                contents[f"{PROJECT}/src/test.rs"] = next(turns)
                return SimpleNamespace(wait=lambda: 0, returncode=0)

            draft.exec.side_effect = edit
            result = build_with_opencode(
                "Repair the contract tests.", runtime, endpoint, Mock(),
                acceptance_profile=None, modal_app=Mock(), model_secret_name="model",
            )
        self.assertIn("SDK test type mismatch", json.loads(draft.exec.call_args.args[3]))
        self.assertEqual(result.sources["src/test.rs"], "fixed test")
        self.assertEqual(result.build.wasm, b"valid-wasm")
        self.assertEqual(3, runtime.build_and_test.call_count)
        draft.terminate.assert_called_once()
        self.assertNotIn(endpoint.key, repr(draft.exec.call_args_list))
        self.assertNotIn(endpoint.key, repr(files.write_text.call_args_list))

    def test_runner_config_contains_only_scoped_edits_and_no_model_token(self):
        endpoint = ModelEndpoint("https://model.example/v1", "qwen", "private-worker-token")
        config = opencode_config(endpoint.model)
        self.assertNotIn(endpoint.key, json.dumps(config))
        self.assertEqual(config["permissions"][0], {"action": "*", "resource": "*", "effect": "deny"})
        self.assertEqual({rule["action"] for rule in config["permissions"][1:]}, {"read", "glob", "grep", "edit"})
        self.assertEqual(tuple(rule["resource"] for rule in config["permissions"] if rule["action"] == "edit"),
                         SOURCE_PATHS)
