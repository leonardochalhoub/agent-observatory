"""Red integration contract for the Orca worker selector in volta/laco.

Every Orca payload and Factory birth below is synthetic. The CLI is faked,
time is fixed, and no real send, stop, service, or provider is invoked.
"""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("sem_worker_daemon", ROOT / "sem_worker_daemon.py")
DAEMON = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DAEMON)


NOW = 1_800_000_000.0
SUP_EMPTY = "dispatch-supervisor-no-child-fixture"
SUP_HAS_CHILD = "dispatch-supervisor-with-child-fixture"
WORKER = "dispatch-worker-fixture"
DESIGNER = "dispatch-designer-fixture"
CHILD = "dispatch-orca-child-fixture"
CHILD_LATER = "dispatch-orca-child-later-fixture"


class StopAfterOneCycle(BaseException):
    pass


class ControlledClock:
    def __init__(self, age):
        self.now = NOW - 8 if age == 90 else NOW
        self.sleeps = []

    def time(self):
        return self.now

    def sleep(self, seconds):
        self.sleeps.append(seconds)
        if seconds == DAEMON.AVISO - 82 and self.now < NOW:
            self.now += seconds
            return
        raise StopAfterOneCycle()


def supervisor(dispatch, folder, *, agent, age=90):
    return {
        "id": dispatch,
        "title": "synthetic supervisor task",
        "pasta": folder,
        "desde": NOW - age,
        "bot": "fixture bot",
        "agente": agent,
    }


def birth(dispatch, folder, *, session, role="supervisor", age=90, specialist="fake-specialist"):
    return {
        "papel": role,
        "despacho": dispatch,
        "pasta": folder,
        "sessao": session,
        "orca": f"session-{session}",
        "motor": "codex",
        "modelo": "",
        "esforco": "",
        "especialista": specialist,
        "t": NOW - age,
    }


def worker_show(dispatch_id, creator, created_at, role="worker", agent="claude"):
    return {
        "dispatch": {"id": dispatch_id, "creatorDispatchId": creator,
                     "createdAt": created_at, "status": "working",
                     "runId": "fixture-run", "taskId": "task-synthetic"},
        "projection": {"role": role, "parent": {"taskId": "task-synthetic"}},
        "worker": {"startOptions": {
            "agent": agent,
            "launch": {"effective": {"agent": agent, "model": "fixture-model", "effort": "high"}},
            "runtime": {"model": "fixture-model", "effort": "high", "source": "admitted"},
        }},
    }


class FakeOrca:
    """Payload shapes mirror work-list, item-show, worker-list and worker-show."""
    def __init__(self, age=90, clock=None):
        self.age = age
        self.clock = clock
        self.calls = []
        self.sent = []
        self.inventory_times = []
        self.pages = {
            None: {"workers": [
                {"dispatchId": DESIGNER},
                {"dispatchId": "dispatch-unrelated-fixture"},
            ], "page": {"hasMore": True, "nextCursor": "worker-page-fixture-2"}},
            "worker-page-fixture-2": {"workers": [
                {"dispatchId": CHILD_LATER}, {"dispatchId": CHILD},
            ], "page": {"hasMore": False, "nextCursor": ""}},
        }
        for page in self.pages.values():
            for item in page["workers"]:
                item["projection"] = {"parent": {"taskId": "task-synthetic"}}
        self.shows = {
            DESIGNER: worker_show(DESIGNER, SUP_EMPTY, "2026-12-26T11:00:00Z", role="designer"),
            "dispatch-unrelated-fixture": worker_show("dispatch-unrelated-fixture", "dispatch-other-parent", "2026-12-26T11:00:01Z"),
            CHILD_LATER: worker_show(CHILD_LATER, SUP_HAS_CHILD, "2026-12-26T11:00:04Z", agent="codex"),
            CHILD: worker_show(CHILD, SUP_HAS_CHILD, "2026-12-26T11:00:03Z", agent="claude"),
        }
        for dispatch, session in ((SUP_EMPTY, "sup-empty"), (SUP_HAS_CHILD, "sup-child")):
            detail = worker_show(dispatch, None, "2026-12-26T10:00:00Z")
            detail["worker"]["effects"] = [{"sessionId": f"session-{session}"}]
            self.shows[dispatch] = detail

    def __call__(self, *args, **kwargs):
        self.calls.append(args)
        if args[:3] == ("bot", "work", "list"):
            return {"items": [
                {"dispatchId": SUP_EMPTY, "title": "synthetic supervisor without worker", "workspace": "/work/fake/sup-empty",
                 "startedAt": 1000 * (NOW - self.age), "state": "working", "agent": "codex"},
                {"dispatchId": SUP_HAS_CHILD, "title": "synthetic supervisor with worker", "workspace": "/work/fake/sup-child",
                 "startedAt": 1000 * (NOW - self.age), "state": "working", "agent": "claude"},
            ]}
        if args[:3] == ("bot", "item", "list"):
            bot = args[args.index("--bot") + 1]
            return {"items": [{"number": 71}, {"number": 72}] if bot == DAEMON.BOTS[1] else []}
        if args[:3] == ("bot", "item", "show"):
            number = args[3]
            dispatch = WORKER if number == "71" else DESIGNER
            agent = "codex" if number == "71" else "claude"
            return {"item": {"links": [{"kind": "dispatch", "state": "working", "agent": agent,
                                          "ref": dispatch, "title": "synthetic child task",
                                          "startedAt": 1000 * (NOW - self.age)}]}}
        if args[:2] == ("orchestration", "worker-list"):
            if self.clock:
                self.inventory_times.append(self.clock.time())
            cursor = args[args.index("--cursor") + 1] if "--cursor" in args else None
            return self.pages[cursor]
        if args[:2] == ("orchestration", "worker-show"):
            dispatch_id = args[args.index("--dispatch") + 1]
            if dispatch_id == WORKER:
                return worker_show(WORKER, SUP_HAS_CHILD, "2026-12-26T11:00:02Z", agent="codex")
            return self.shows[dispatch_id]
        if args[:2] == ("orchestration", "send"):
            self.sent.append(args)
            return {"sent": True}
        raise AssertionError("loop issued an unsupported Orca command")


class WorkerLoopIntegration(unittest.TestCase):
    def one_cycle(self, age=90, prior_memo=None):
        controlled = ControlledClock(age)
        fake = FakeOrca(age, controlled)
        supers = [
            birth(SUP_EMPTY, "/work/fake/sup-empty", session="sup-empty", age=age),
            birth(SUP_HAS_CHILD, "/work/fake/sup-child", session="sup-child", age=age),
        ]
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            memo_path, lock_path = root / "memo.json", root / "lock"
            if prior_memo is not None:
                memo_path.write_text(json.dumps(prior_memo))

            patches = (
                patch.object(DAEMON, "orca", fake),
                patch.object(DAEMON, "nascimentos", return_value=(supers, [])),
                patch.object(DAEMON, "time"),
                patch.object(DAEMON, "TRAVA", str(lock_path)),
                patch.object(DAEMON, "MEMO", str(memo_path)),
                patch.object(DAEMON, "na_fila", return_value=None),
                patch.object(DAEMON, "diz"),
            )
            with patches[0], patches[1], patches[2] as clock, patches[3], patches[4], patches[5], patches[6]:
                clock.time.side_effect = controlled.time
                clock.sleep.side_effect = controlled.sleep
                with self.assertRaises(StopAfterOneCycle):
                    DAEMON.laco()
        return fake, controlled

    def test_90s_warns_only_supervisor_without_worker_and_reuses_one_paginated_inventory(self):
        fake, clock = self.one_cycle(age=90)
        targets = [args[args.index("--to") + 1] for args in fake.sent]
        self.assertEqual(targets, [f"dispatch:{SUP_EMPTY}"])
        self.assertEqual(clock.sleeps, [DAEMON.AVISO - 82, DAEMON.VOLTA])

    def test_one_paginated_inventory_is_shared_across_supervisors(self):
        fake, clock = self.one_cycle(age=90)
        self.assertEqual(sum(args[:2] == ("orchestration", "worker-list") for args in fake.calls), 2,
                         "two pages are one shared inventory, not a scan per Supervisor")
        self.assertTrue(fake.inventory_times)
        self.assertTrue(all(t < NOW for t in fake.inventory_times), "heavy inventory was fetched only before the 90 s check")
        self.assertEqual(clock.sleeps, [DAEMON.AVISO - 82, DAEMON.VOLTA])
        self.assertFalse(any(args[:2] == ("orchestration", "worker-stop") for args in fake.calls))
        targets = [args[args.index("--to") + 1] for args in fake.sent]
        self.assertNotIn(f"dispatch:{WORKER}", targets)
        self.assertNotIn(f"dispatch:{DESIGNER}", targets)

    def test_180s_escalation_remains_distinct_and_child_worker_suppresses_parent_alert(self):
        fake, _clock = self.one_cycle(age=180, prior_memo={SUP_EMPTY: 1})
        targets = [args[args.index("--to") + 1] for args in fake.sent]
        self.assertEqual(targets, [DAEMON.EU])
        self.assertFalse(any(f"dispatch:{SUP_HAS_CHILD}" == target for target in targets))
        self.assertFalse(any(args[:2] == ("orchestration", "worker-stop") for args in fake.calls))


if __name__ == "__main__":
    unittest.main(verbosity=2)
