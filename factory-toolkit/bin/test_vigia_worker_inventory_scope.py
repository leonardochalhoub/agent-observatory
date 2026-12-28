"""Red contract for efficient Orca worker inventory scoping.

All records, task ids and dispatch ids are synthetic. The fake charges virtual
latency; this test never calls Orca, sends a message, starts a service, or sleeps.
"""
import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("sem_worker_daemon", ROOT / "sem_worker_daemon.py")
DAEMON = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DAEMON)

SUP_A = "dispatch-supervisor-a-fixture"
SUP_B = "dispatch-supervisor-b-fixture"
CHILD_A = "dispatch-worker-a-fixture"
CHILD_B = "dispatch-worker-b-fixture"
WRONG_PARENT = "dispatch-worker-wrong-parent-fixture"
UNRELATED = "dispatch-history-unrelated-fixture"
RUN = "run-fixture-20261226"
TASK_A = "task-supervisor-a-fixture"
TASK_B = "task-supervisor-b-fixture"


def summary(dispatch, task_id, run=RUN):
    return {
        "dispatchId": dispatch,
        "runId": run,
        "projection": {"parent": {"taskId": task_id}},
    }


def detail(dispatch, creator, task_id, created_at):
    return {
        "dispatch": {"id": dispatch, "creatorDispatchId": creator,
                     "createdAt": created_at, "status": "working", "runId": RUN},
        "projection": {"role": "worker", "parent": {"taskId": task_id}},
    }


def supervisor_detail(dispatch, task_id, *, run=RUN):
    return {
        "dispatch": {"id": dispatch, "runId": run, "taskId": task_id,
                     "createdAt": "2026-12-26T12:00:00Z", "status": "working"},
        # A Supervisor dispatch can itself project as worker; the Factory birth
        # record selected it before this inventory helper is called.
        "projection": {"role": "worker"},
    }


class FakeOrca:
    """Synthetic metadata inventory with virtual, realistic query costs."""
    def __init__(self):
        self.calls = []
        self.virtual_seconds = 0.0
        self.pages = {
            None: {"workers": [
                summary(CHILD_A, TASK_A),
                summary(WRONG_PARENT, TASK_A),
                summary(CHILD_B, TASK_B),
                summary(UNRELATED, "task-old-fixture", "run-old-fixture"),
            ], "page": {"hasMore": True, "nextCursor": "cursor-fixture-2"}},
            "cursor-fixture-2": {"workers": [
                summary("dispatch-other-task-fixture", "task-old-fixture", "run-old-fixture"),
            ], "page": {"hasMore": False, "nextCursor": ""}},
        }
        self.details = {
            SUP_A: supervisor_detail(SUP_A, TASK_A),
            SUP_B: supervisor_detail(SUP_B, TASK_B),
            "dispatch-supervisor-missing-run-fixture": {
                "dispatch": {"id": "dispatch-supervisor-missing-run-fixture", "taskId": TASK_A},
                "projection": {"role": "worker"},
            },
            "dispatch-supervisor-missing-task-fixture": {
                "dispatch": {"id": "dispatch-supervisor-missing-task-fixture", "runId": RUN},
                "projection": {"role": "worker"},
            },
            CHILD_A: detail(CHILD_A, SUP_A, TASK_A, "2026-12-26T12:00:02Z"),
            WRONG_PARENT: detail(WRONG_PARENT, SUP_B, TASK_A, "2026-12-26T12:00:01Z"),
            CHILD_B: detail(CHILD_B, SUP_B, TASK_B, "2026-12-26T12:00:03Z"),
        }

    def __call__(self, *args, **kwargs):
        self.calls.append(args)
        if args[:2] == ("orchestration", "worker-list"):
            self.virtual_seconds += 0.65
            self.assert_run_scoped(args)
            cursor = args[args.index("--cursor") + 1] if "--cursor" in args else None
            return self.pages[cursor]
        if args[:2] == ("orchestration", "worker-show"):
            self.virtual_seconds += 0.55
            return self.details[args[args.index("--dispatch") + 1]]
        raise AssertionError("unexpected Orca command")

    @staticmethod
    def assert_run_scoped(args):
        assert "--run" in args, "worker-list must be scoped to the target run"
        assert args[args.index("--run") + 1] == RUN


class WorkerInventoryScope(unittest.TestCase):
    def inventory(self, targets, fake):
        with patch.object(DAEMON, "orca", fake):
            return DAEMON.inventario_workers(targets)

    def test_scopes_by_run_then_parent_task_and_keeps_exact_creator_decision(self):
        fake = FakeOrca()
        targets = [SUP_A, SUP_B]
        result = self.inventory(targets, fake)
        self.assertEqual(result, {SUP_A: CHILD_A, SUP_B: CHILD_B})
        lists = [args for args in fake.calls if args[:2] == ("orchestration", "worker-list")]
        shows = [args[args.index("--dispatch") + 1] for args in fake.calls
                 if args[:2] == ("orchestration", "worker-show")]
        self.assertEqual(len(lists), 2, "one paginated run inventory, not one per supervisor")
        self.assertTrue(all("--run" in args and RUN in args for args in lists))
        self.assertEqual(set(shows), {SUP_A, SUP_B, CHILD_A, WRONG_PARENT, CHILD_B})
        self.assertNotIn(UNRELATED, shows)
        self.assertLessEqual(fake.virtual_seconds, 8.0)
        self.assertGreaterEqual(fake.virtual_seconds, 4.0)

    def test_empty_targets_do_not_query_orca(self):
        fake = FakeOrca()
        self.assertEqual(self.inventory([], fake), {})
        self.assertEqual(fake.calls, [])
        self.assertEqual(fake.virtual_seconds, 0.0)

    def test_missing_run_or_task_metadata_fails_closed_without_global_scan(self):
        fake = FakeOrca()
        targets = [
            "dispatch-supervisor-missing-run-fixture",
            "dispatch-supervisor-missing-task-fixture",
        ]
        self.assertIsNone(self.inventory(targets, fake))
        self.assertEqual([call[:2] for call in fake.calls], [("orchestration", "worker-show")])


if __name__ == "__main__":
    unittest.main(verbosity=2)
