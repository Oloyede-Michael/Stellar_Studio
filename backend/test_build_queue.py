import unittest
from unittest.mock import patch

import modal

from modal_backend import advance_build, fetch_build
from studio_server import paused_build


class BuildQueueTests(unittest.TestCase):
    def test_incomplete_call_queues_saved_draft_and_can_finish_without_a_client(self):
        job_id = "studio-test"
        originals = {"src/lib.rs": "original"}
        draft = {"src/lib.rs": "saved draft"}
        ready = (draft, "passed", "verified", "", b"verified-wasm", "hash", "preview")
        job = {"inputs": ("owner", "project", originals, "Make a workshop app", None),
               "call_id": "fc-first", "retry_at": 0, "retries": 0, "resume": None}
        with (patch("modal_backend.pending_builds") as pending, patch("modal_backend.finished_builds") as finished,
              patch("modal_backend.recovery") as recovery, patch("modal_backend.build_workspace") as worker,
              patch("modal_backend.modal.FunctionCall.from_id") as lookup):
            lookup.return_value.get.side_effect = [paused_build(draft), paused_build(draft), ready]
            recovery.get.return_value = {"sources": draft, "diagnostics": "stock rule", "next_turn": 4}
            worker.spawn.return_value.object_id = "fc-second"
            finished.get.return_value = None
            pending.get.return_value = job
            with self.assertRaises(TimeoutError):
                fetch_build(job_id)

            advance_build(job_id, job, 100)
            queued = pending.put.call_args.args[1]
            self.assertEqual(queued["inputs"][2:4], (draft, "Make a workshop app"))
            self.assertEqual(queued["resume"]["diagnostics"], "stock rule")
            self.assertIsNone(queued["call_id"])
            self.assertEqual(queued["retry_at"], 130)
            finished.put.assert_not_called()

            advance_build(job_id, queued, 129)
            worker.spawn.assert_not_called()
            advance_build(job_id, queued, 130)
            running = pending.put.call_args.args[1]
            self.assertEqual(running["call_id"], "fc-second")
            advance_build(job_id, running, 131)
            finished.put.assert_called_once_with(job_id, {"result": ready})
            pending.pop.assert_called_once_with(job_id, None)

    def test_pending_function_timeout_from_polling_is_not_a_new_attempt(self):
        with (patch("modal_backend.pending_builds") as pending,
              patch("modal_backend.modal.FunctionCall.from_id") as lookup):
            lookup.return_value.get.side_effect = modal.exception.TimeoutError()
            advance_build("studio-test", {"call_id": "fc-running"}, 100)
            pending.put.assert_not_called()
