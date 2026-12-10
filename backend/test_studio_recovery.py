import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

from contract_agent import AgentBuildError, AgentResult, AgentUnavailable, ModelEndpoint
from contract_runtime import BuildResult, Stage, read_template
from chain_runtime import chain_sources
from studio_server import PAUSED_MESSAGE, Studio, public_build_text, run_build


class StudioRecoveryTests(unittest.TestCase):
    def test_existing_activity_uses_studio_names(self):
        self.assertEqual(public_build_text("Waiting for the Qwen model to start"),
                         "Waiting for the Studio agent to start")
        self.assertEqual(public_build_text("Verifying OpenCode's draft"), "Verifying Studio's draft")

    def setUp(self):
        self.sources = read_template("starter")
        self.draft = {**self.sources, "src/test.rs": "saved failing test"}
        self.failed = BuildResult(Stage(0, "compiled"), tests=Stage(1, "A duplicate borrow succeeded"))
        self.endpoint = ModelEndpoint("https://model.example/v1", "qwen")

    def test_verification_failure_stays_in_the_same_job_and_continues_with_saved_source(self):
        runtimes = Mock()
        first, second = Mock(), Mock()
        runtimes.open.side_effect = [first, second]
        fixed = {**self.draft, "src/lib.rs": "repaired contract"}
        passed = BuildResult(Stage(0, "compiled"), tests=Stage(0, "passed"), wasm=b"verified")
        runner = Mock(side_effect=[AgentBuildError("Out of turns", self.draft, self.failed),
                                   AgentResult("Complete", passed, fixed)])
        checkpoint = Mock()
        with patch("studio_server.ModelEndpoint.from_environment", return_value=self.endpoint):
            result = run_build(runtimes, "owner", "project", self.sources, "Build a lending app.",
                               agent_runner=runner, save_recovery=checkpoint)

        self.assertEqual(result[0:2], (fixed, "passed"))
        self.assertEqual(result[4], b"verified")
        self.assertIn("Continuing from your saved draft", result[-1])
        self.assertIn("A duplicate borrow succeeded", runner.call_args.args[0])
        self.assertIn("Build a lending app.", runner.call_args.args[0])
        second.replace_source.assert_any_call("src/test.rs", self.draft["src/test.rs"])
        self.assertEqual(checkpoint.call_args.args[0]["sources"], self.draft)
        self.assertEqual(checkpoint.call_args.args[0]["next_turn"], 1)
        runtimes.close.assert_called_once_with(user_id="owner", project_id="project")

    def test_repeated_errors_leave_a_resumable_draft_without_deployable_artifacts(self):
        runtimes = Mock()
        runner = Mock(side_effect=AgentBuildError("Internal diagnostic", self.draft, self.failed))
        with patch("studio_server.ModelEndpoint.from_environment", return_value=self.endpoint):
            result = run_build(runtimes, "owner", "project", self.sources, "Build a lending app.",
                               agent_runner=runner, recovery={"sources": self.draft, "next_turn": 1})

        self.assertEqual(runner.call_count, 3)
        self.assertEqual(result[:3], (self.draft, "draft", PAUSED_MESSAGE))
        self.assertEqual(result[4:7], (None, None, None))

    def test_agent_availability_does_not_repeat_the_startup_wait_in_one_worker(self):
        runner = Mock(side_effect=AgentUnavailable("Still starting", self.draft, None))
        with patch("studio_server.ModelEndpoint.from_environment", return_value=self.endpoint):
            result = run_build(Mock(), "owner", "project", self.sources, "Make an app.", agent_runner=runner)
        runner.assert_called_once()
        self.assertEqual(result[:3], (self.draft, "draft", PAUSED_MESSAGE))

    def test_non_soroban_results_are_saved_without_a_soroban_suite(self):
        with TemporaryDirectory() as temp:
            studio = Studio(Path(temp) / "studio.sqlite3", spawn_build=Mock())
            for chain in ("sui", "evm", "solana"):
                with self.subTest(chain=chain):
                    with studio.db(write=True) as db:
                        db.execute("INSERT INTO projects(id, owner, name, chain, status, source) VALUES (?, ?, ?, ?, 'running', '{}')",
                                   (chain, "owner", chain, chain))
                    sources = chain_sources(chain)
                    result = (sources, "passed", "checks passed", "", b"artifact", "hash", "preview")
                    studio.record_build("owner", chain, None, result, chain=chain)
                    with studio.db() as db:
                        row = studio.project(db, "owner", chain)
                        self.assertEqual(row["status"], "passed")
                        self.assertEqual(row["chain"], chain)
                        self.assertIsNone(row["acceptance_profile"])
                        self.assertEqual(studio.project(db, "owner", chain, artifact=True)["wasm"], b"artifact")
