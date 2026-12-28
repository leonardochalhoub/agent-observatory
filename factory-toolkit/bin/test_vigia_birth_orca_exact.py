"""Red contract for exact Factory birth to Orca dispatch correlation.

All task, dispatch and session values are synthetic; FakeOrca does not send,
stop, start or contact a provider.
"""
import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("sem_worker_daemon", ROOT / "sem_worker_daemon.py")
DAEMON = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DAEMON)

ORCA_SESSION = "orca-session-target-fixture"
OTHER_ORCA_SESSION = "orca-session-decoy-fixture"
DISPATCH = "dispatch-live-target-fixture"
OTHER_DISPATCH = "dispatch-live-decoy-fixture"


def birth(*, orca, sessao, despacho="", folder="/same/folder", timestamp=100):
    return {
        "papel": "supervisor", "orca": orca, "sessao": sessao,
        "despacho": despacho, "pasta": folder, "t": timestamp,
        "motor": "codex", "especialista": "synthetic-specialist",
    }


def show(dispatch, *session_ids):
    return {
        "dispatch": {"id": dispatch, "runId": "run-fixture", "taskId": "task-fixture"},
        "worker": {"effects": [{"sessionId": session_id} for session_id in session_ids]},
    }


class FakeOrca:
    def __init__(self, detail):
        self.detail = detail
        self.calls = []

    def __call__(self, *args, **kwargs):
        self.calls.append(args)
        if args[:3] == ("bot", "work", "list"):
            if "--bot" not in args:
                raise AssertionError("work list must name its bot")
            return {"items": [{
                "dispatchId": DISPATCH, "title": "synthetic active supervisor",
                "workspace": "/same/folder", "startedAt": 100000,
                "state": "working", "agent": "unlisted-runtime-fixture",
            }]}
        if args[:2] == ("orchestration", "worker-show"):
            if "--full" not in args:
                raise AssertionError("session identity requires worker-show --full")
            return self.detail
        if args[:3] == ("bot", "item", "list"):
            return {"items": []}
        raise AssertionError("unexpected Orca command")


class ExactBirthOrcaCorrelation(unittest.TestCase):
    def resolve(self, dispatch, detail, births):
        return DAEMON.supervisor_por_worker_show(dispatch, detail, births)

    def test_exact_orca_session_wins_over_same_folder_and_time(self):
        decoy = birth(orca=OTHER_ORCA_SESSION, sessao="session-decoy-fixture")
        target = birth(orca=ORCA_SESSION, sessao="session-target-fixture")
        result = self.resolve(DISPATCH, show(DISPATCH, ORCA_SESSION), [decoy, target])
        self.assertEqual(result, target)

    def test_requires_exact_dispatch_id_and_orca_field_not_factory_sessao(self):
        target = birth(orca=ORCA_SESSION, sessao="session-target-fixture")
        self.assertIsNone(self.resolve(OTHER_DISPATCH, show(DISPATCH, ORCA_SESSION), [target]))
        self.assertIsNone(self.resolve(DISPATCH, show(DISPATCH, "session-target-fixture"), [target]))

    def test_ambiguous_duplicate_orca_births_fail_closed(self):
        first = birth(orca=ORCA_SESSION, sessao="session-target-fixture", timestamp=99)
        second = birth(orca=ORCA_SESSION, sessao="session-duplicate-fixture", timestamp=101)
        self.assertIsNone(self.resolve(DISPATCH, show(DISPATCH, ORCA_SESSION), [first, second]))

    def test_vivos_attaches_exact_birth_for_runtime_missing_from_fixed_allowlist(self):
        target = birth(orca=ORCA_SESSION, sessao="session-target-fixture")
        fake = FakeOrca(show(DISPATCH, ORCA_SESSION))
        with patch.object(DAEMON, "orca", fake), patch.object(DAEMON, "nascimentos", return_value=([target], [])):
            result = DAEMON.vivos()
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["id"], DISPATCH)
        self.assertEqual(result[0]["nascimento"], target)
        self.assertTrue(any(args[:2] == ("orchestration", "worker-show") for args in fake.calls))


if __name__ == "__main__":
    unittest.main(verbosity=2)
