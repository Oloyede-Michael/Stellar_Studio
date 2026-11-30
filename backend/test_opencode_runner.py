import json
import unittest
from io import BytesIO
from types import SimpleNamespace
from urllib.error import HTTPError
from unittest.mock import Mock, patch

from contract_agent import ModelEndpoint
from contract_runtime import PROJECT, SOURCE_PATHS, BuildResult, Stage, read_template
from opencode_runner import (
    OPENCODE_REQUEST, PREVIEW_FILES, PREVIEW_WORKSPACE, REPAIR_DRAFT_SECONDS,
    build_with_opencode, opencode_config, wait_for_model,
)


class OpenCodeRunnerTests(unittest.TestCase):
    def test_fresh_app_combines_contract_and_isolated_preview_before_verifying(self):
        source = read_template("starter")
        runtime = Mock()
        runtime.read_source.side_effect = source.__getitem__
        runtime.build_and_test.return_value = BuildResult(Stage(0, ""), wasm=b"verified")
        order = []
        with patch("opencode_runner.wait_for_model"), patch("opencode_runner.modal.Sandbox.create") as create:
            sandbox = create.return_value
            files = sandbox.filesystem
            contents = {}
            files.write_text.side_effect = lambda value, path: contents.__setitem__(path, value)
            files.read_text.side_effect = contents.__getitem__
            files.stat.side_effect = lambda path: SimpleNamespace(size=len(contents[path]))

            def draft(*args, **kwargs):
                if args[:3] != ("python", "-c", OPENCODE_REQUEST):
                    return SimpleNamespace(wait=lambda: 0)
                workspace = kwargs["workdir"]
                order.append(("start", workspace))

                def finish():
                    order.append(("finish", workspace))
                    if workspace == PREVIEW_WORKSPACE:
                        for path in PREVIEW_FILES:
                            contents[f"{workspace}/{path}"] = f"preview {path}"
                    else:
                        contents[f"{workspace}/src/lib.rs"] = "contract"
                        contents[f"{workspace}/src/test.rs"] = "tests"
                    return 0

                return SimpleNamespace(wait=finish)

            sandbox.exec.side_effect = draft
            result = build_with_opencode(
                "Make a lost-and-found app for the front desk.", runtime, ModelEndpoint("https://model.example/v1", "qwen"),
                Mock(), acceptance_profile=None, modal_app=Mock(), model_secret_name="model",
            )
        self.assertEqual(order[:2], [("start", PREVIEW_WORKSPACE), ("start", PROJECT)])
        self.assertEqual(result.sources["src/lib.rs"], "contract")
        self.assertEqual(result.sources["preview/app.js"], "preview preview/app.js")
        runtime.build_and_test.assert_called_once()

    def test_only_verified_draft_is_returned_and_build_errors_reach_next_attempt(self):
        source = read_template("loan-requests")
        runtime = Mock()
        runtime.read_source.side_effect = source.__getitem__
        failed = BuildResult(Stage(0, ""), tests=Stage(1, "error[E0308]: SDK test type mismatch"))
        passed = BuildResult(Stage(0, ""), tests=Stage(0, ""), wasm=b"valid-wasm")
        runtime.build_and_test.side_effect = [failed, failed, passed]
        endpoint = ModelEndpoint("https://model.example/v1", "qwen", "private-worker-token")

        with patch("opencode_runner.wait_for_model"), patch("opencode_runner.modal.Sandbox.create") as create:
            draft = create.return_value
            contents = {}
            files = draft.filesystem
            files.write_text.side_effect = lambda value, path: contents.__setitem__(path, value)
            files.read_text.side_effect = contents.__getitem__
            files.stat.side_effect = lambda path: SimpleNamespace(size=len(contents[path]))
            turns = iter([None, "failed attempt", "fixed test"])

            def edit(*args, **kwargs):
                if args[:3] != ("python", "-c", OPENCODE_REQUEST):
                    return SimpleNamespace(wait=lambda: 0)
                updated = next(turns)
                if updated:
                    contents[f"{PROJECT}/src/test.rs"] = updated
                return SimpleNamespace(wait=lambda: 0, returncode=0)

            draft.exec.side_effect = edit
            result = build_with_opencode(
                "Repair the contract tests.", runtime, endpoint, Mock(),
                acceptance_profile=None, modal_app=Mock(), model_secret_name="model",
            )
        self.assertIn("SDK test type mismatch", json.loads(draft.exec.call_args.args[3]))
        self.assertIn("preserve the test assertion", json.loads(draft.exec.call_args.args[3]))
        self.assertEqual(int(draft.exec.call_args.args[4]), REPAIR_DRAFT_SECONDS)
        self.assertIn("last session saved no edits", json.loads(draft.exec.call_args_list[-2].args[3]))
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

    def test_model_cold_start_retries_until_served(self):
        endpoint = ModelEndpoint("https://model.example/v1", "qwen", "private-worker-token")
        report = Mock()
        model_list = BytesIO(b'{"data": [{"id": "qwen"}]}')
        unavailable = HTTPError(endpoint.base_url, 503, "starting", None, None)
        with patch("opencode_runner.build_opener") as opener, patch("opencode_runner.sleep"):
            open_request = opener.return_value.open
            open_request.side_effect = [unavailable, TimeoutError(), model_list]
            wait_for_model(endpoint, report)
        self.assertEqual(open_request.call_count, 3)
        request = open_request.call_args.args[0]
        self.assertEqual(request.full_url, endpoint.base_url + "/models")
        self.assertEqual(request.get_header("Authorization"), f"Bearer {endpoint.key}")
        report.assert_called_once_with("Waiting for the Studio agent to start")
