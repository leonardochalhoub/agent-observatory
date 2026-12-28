"""A forma observada do lançamento em follow-ups mantém o runtime admitido."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))
import orca_worker
from test_orca_worker import cli_result, envelope, DISPATCH, SUPERVISOR, WORKER, COMMIT


class FollowupNulos(unittest.TestCase):
    def records(self, *, absent=False, incompatible=False):
        origin, middle = "ctx_origin", "ctx_middle"
        resource = {"id": "wtr_same", "terminalHandle": "handle_same",
                    "originDispatchId": origin, "ownerDispatchId": DISPATCH,
                    "priorOwnerDispatchIds": [origin, middle]}
        final = json.loads(cli_result(["worker-show", "--dispatch", DISPATCH]))["result"]
        final["dispatch"].update(runId="run_test", creatorDispatchId="ctx_supervisor", followUpOf=middle)
        final["worker"]["effects"] = [{"kind": "terminal", "sessionId": WORKER}]
        final["worker"]["startOptions"]["runtime"] = {"source": "admitted", "model": "gpt-6-luna", "effort": "high"}
        final["terminalResource"] = dict(resource)
        records = {DISPATCH: final,
            "ctx_supervisor": {"dispatch": {"id": "ctx_supervisor", "runId": "run_test"},
                "worker": {"state": "succeeded", "effects": [{"kind": "terminal", "sessionId": SUPERVISOR}]}},
            middle: {"dispatch": {"id": middle, "runId": "run_test", "creatorDispatchId": "ctx_supervisor", "followUpOf": origin},
                "worker": {"state": "succeeded", "effects": []}, "terminalResource": dict(resource)},
            origin: {"dispatch": {"id": origin, "runId": "run_test", "creatorDispatchId": "ctx_supervisor"},
                "worker": {"state": "failed", "startOptions": {"launch": {"effective": {"agent": "codex", "model": "gpt-6-luna", "effort": "high"}},
                "runtime": {"model": "gpt-6-luna", "effort": "high"}}, "effects": [{"kind": "terminal", "action": "created", "id": "handle_same", "sessionId": WORKER}]},
                "terminalResource": dict(resource)} }
        # Only the two follow-ups omit model and effort in their launch records.
        for did in (middle, DISPATCH):
            effective = records[did]["worker"].setdefault("startOptions", {}).setdefault("launch", {}).setdefault("effective", {})
            if absent:
                effective.pop("model", None)
                effective.pop("effort", None)
            else:
                effective.update(model=None, effort=None)
        if incompatible:
            records[DISPATCH]["worker"]["startOptions"]["launch"]["effective"]["model"] = "other-model"

        def run(argv, **kwargs):
            if "worker-show" in argv:
                did = argv[argv.index("--dispatch") + 1]
                return subprocess.CompletedProcess(argv, 0, json.dumps({"ok": True, "result": records[did]}), "")
            return subprocess.CompletedProcess(argv, 0, envelope(json.loads(cli_result(argv))["result"]), "")
        return run

    def test_four_null_followups_accept_origin_runtime_and_official_parent(self):
        with patch.object(orca_worker.subprocess, "run", side_effect=self.records()):
            evidence = orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        self.assertEqual((evidence["modelo"], evidence["esforco"]), ("gpt-6-luna", "high"))

    def test_explicit_incompatible_last_followup_is_rejected(self):
        with patch.object(orca_worker.subprocess, "run", side_effect=self.records(incompatible=True)):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "diverge do lançamento oficial"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_diagnostic_keys_absent_accepts_and_keeps_explicit_mismatch_rejected(self):
        with patch.object(orca_worker.subprocess, "run", side_effect=self.records(absent=True)):
            evidence = orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        self.assertEqual(evidence["modelo"], "gpt-6-luna")
        with patch.object(orca_worker.subprocess, "run", side_effect=self.records(absent=True, incompatible=True)):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "diverge do lançamento oficial"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)


if __name__ == "__main__":
    unittest.main()
