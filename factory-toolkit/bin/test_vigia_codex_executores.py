#!/usr/bin/env python3
"""Red contract: normal Vigia measurement lists Codex executors by exact Orca parent.

The birth fixtures mirror task-loop's executor registration: Codex workers have
no `sessao`, but do have `folha`, `pai`, `orca`, and `despacho`. Fake Orca data
provides the active dispatch inventory and full dispatch/session metadata. All
values and files are synthetic; this test never opens a real conversation.
"""
import json
import os
import subprocess
import sys
import textwrap

import test_vigia as base  # noqa: E402 — isolated fixtures and normal `vigia.py mede` entry


SUP_SESSION_A = "codex-supervisor-session-a-fixture"
SUP_SESSION_B = "codex-supervisor-session-b-fixture"
SUP_ORCA_A = "orca-supervisor-session-a-fixture"
SUP_ORCA_B = "orca-supervisor-session-b-fixture"
SUP_DISPATCH_A = "dispatch-codex-supervisor-a-fixture"
SUP_DISPATCH_B = "dispatch-codex-supervisor-b-fixture"
SUP_TASK_A = "orca-task-supervisor-a-fixture"
SUP_TASK_B = "orca-task-supervisor-b-fixture"

WORKER_A = "dispatch-codex-worker-a-fixture"
WORKER_DECOY = "dispatch-codex-worker-wrong-parent-fixture"
WORKER_FINISHED = "dispatch-codex-worker-finished-fixture"
WORKER_ORCA_A = "orca-worker-session-a-fixture"
WORKER_ORCA_DECOY = "orca-worker-session-decoy-fixture"
WORKER_ORCA_FINISHED = "orca-worker-session-finished-fixture"

WORKER_TASK_A = "T-fixture-codex-worker-a"
WORKER_TASK_DECOY = "T-fixture-codex-worker-wrong-parent"
WORKER_TASK_FINISHED = "T-fixture-codex-worker-finished"
RUN = "run-codex-executor-fixture"
SAME_FOLDER = "/workspace/synthetic-codex-fixture"


def dispatch(dispatch_id, *, creator=None, task_id, status, role="worker", parent_task=None,
             session=None, created_at=None):
    result = {
        "dispatch": {
            "id": dispatch_id,
            "creatorDispatchId": creator,
            "runId": RUN,
            "taskId": task_id,
            "status": status,
        },
        "projection": {"role": role},
    }
    if parent_task is not None:
        result["projection"]["parent"] = {"taskId": parent_task}
    if created_at is not None:
        result["dispatch"]["createdAt"] = created_at
    result["worker"] = {"effects": [{"sessionId": session}]} if session else {"effects": []}
    return result


class CodexExecutorOrca(base.Caso):
    def conversa_codex_parada(self, sessao):
        conversa = self.home / ".codex/sessions/2026/12/26" / f"rollout-{sessao}.jsonl"
        conversa.parent.mkdir(parents=True, exist_ok=True)
        linhas = [
            {"type": "session_meta", "payload": {"id": sessao}},
            {"type": "event_msg", "payload": {"type": "message", "role": "user",
             "content": [{"type": "input_text", "text": "synthetic fixture input"}]}},
            {"type": "event_msg", "payload": {"type": "message", "role": "assistant",
             "content": [{"type": "output_text", "text": "synthetic fixture response"}]}},
        ]
        conversa.write_text("".join(json.dumps(l) + "\n" for l in linhas))
        parada = base.ha(minutes=7).timestamp()
        os.utime(conversa, (parada, parada))

    def _orca_fake(self, details, active):
        fixture = {
            "run": RUN,
            "active": active,
            "details": details,
        }
        fixture_path = self.t / "synthetic-orca-workers.json"
        fixture_path.write_text(json.dumps(fixture))
        self.orca.write_text(textwrap.dedent("""\
            #!/usr/bin/env python3
            import json, os, pathlib, sys
            args = sys.argv[1:]
            if args[:2] == ["orchestration", "worker-list"]:
                data = json.loads(pathlib.Path(os.environ["FAKE_WORKER_FIXTURE"]).read_text())
                if "--run" not in args or args[args.index("--run") + 1] != data["run"]:
                    sys.exit(81)
                if "--terminal-state" not in args or args[args.index("--terminal-state") + 1] != "active":
                    sys.exit(82)
                if "--full" not in args or "--json" not in args:
                    sys.exit(83)
                print(json.dumps({"ok": True, "result": {"workers": data["active"],
                    "page": {"hasMore": False, "nextCursor": ""}}}))
                sys.exit(0)
            if args[:2] == ["orchestration", "worker-show"]:
                data = json.loads(pathlib.Path(os.environ["FAKE_WORKER_FIXTURE"]).read_text())
                dispatch_id = args[args.index("--dispatch") + 1]
                detail = data["details"].get(dispatch_id)
                if detail is None or "--full" not in args or "--json" not in args:
                    sys.exit(83)
                print(json.dumps({"ok": True, "result": detail}))
                sys.exit(0)
            if args[:3] == ["bot", "item", "show"]:
                item = pathlib.Path(os.environ["FAKE_ORCA_DIR"]) / (args[3] + ".json")
                if not item.is_file():
                    sys.exit(84)
                print(item.read_text())
                sys.exit(0)
            sys.exit(85)
            """))
        self.orca.chmod(0o755)
        return self.ambiente(FAKE_WORKER_FIXTURE=str(fixture_path))

    def test_lista_tarefa_papel_tempo_e_isola_workers_pelo_dispatch_pai(self):
        tarefa_a, tarefa_b = 743, 744
        self.estimativa(tarefa_a, base.ha(minutes=20), sessao=SUP_SESSION_A)
        self.estimativa(tarefa_b, base.ha(minutes=20), sessao=SUP_SESSION_B)
        self.conversa_codex_parada(SUP_SESSION_A)
        self.conversa_codex_parada(SUP_SESSION_B)
        self.item(tarefa_a)
        self.item(tarefa_b)

        nascimento = self.t / "nascimentos.jsonl"
        rows = [
            {"papel": "supervisor", "motor": "codex", "sessao": SUP_SESSION_A,
             "orca": SUP_ORCA_A, "despacho": SUP_DISPATCH_A, "pasta": SAME_FOLDER},
            {"papel": "supervisor", "motor": "codex", "sessao": SUP_SESSION_B,
             "orca": SUP_ORCA_B, "despacho": SUP_DISPATCH_B, "pasta": SAME_FOLDER},
            # Executor Codex births intentionally have no `sessao` field.
            {"papel": "executor", "motor": "codex", "folha": WORKER_TASK_A,
             "pai": SUP_ORCA_A, "orca": WORKER_ORCA_A, "despacho": WORKER_A,
             "pasta": SAME_FOLDER, "hora": base.iso(base.ha(minutes=11))},
            # Same parent claim, folder, and approximate time as A, but Orca's
            # exact creator dispatch says it belongs to supervisor B.
            {"papel": "executor", "motor": "codex", "folha": WORKER_TASK_DECOY,
             "pai": SUP_ORCA_A, "orca": WORKER_ORCA_DECOY, "despacho": WORKER_DECOY,
             "pasta": SAME_FOLDER, "hora": base.iso(base.ha(minutes=11))},
            # A birth remains in the local registry after completion; it must
            # not be counted as an active executor.
            {"papel": "executor", "motor": "codex", "folha": WORKER_TASK_FINISHED,
             "pai": SUP_ORCA_A, "orca": WORKER_ORCA_FINISHED, "despacho": WORKER_FINISHED,
             "pasta": SAME_FOLDER, "hora": base.iso(base.ha(minutes=11))},
        ]
        nascimento.write_text("".join(json.dumps(row) + "\n" for row in rows))

        started = base.iso(base.ha(minutes=6))
        details = {
            SUP_DISPATCH_A: dispatch(SUP_DISPATCH_A, task_id=SUP_TASK_A, status="working", session=SUP_ORCA_A),
            SUP_DISPATCH_B: dispatch(SUP_DISPATCH_B, task_id=SUP_TASK_B, status="working", session=SUP_ORCA_B),
            WORKER_A: dispatch(WORKER_A, creator=SUP_DISPATCH_A, task_id=WORKER_TASK_A,
                               status="dispatched", parent_task=SUP_TASK_A, session=WORKER_ORCA_A,
                               created_at=started),
            WORKER_DECOY: dispatch(WORKER_DECOY, creator=SUP_DISPATCH_B, task_id=WORKER_TASK_DECOY,
                                   status="dispatched", parent_task=SUP_TASK_B, session=WORKER_ORCA_DECOY,
                                   created_at=started),
            WORKER_FINISHED: dispatch(WORKER_FINISHED, creator=SUP_DISPATCH_A,
                                      task_id=WORKER_TASK_FINISHED, status="completed",
                                      parent_task=SUP_TASK_A, session=WORKER_ORCA_FINISHED,
                                      created_at=base.iso(base.ha(minutes=11))),
        }
        active = [
            {"dispatchId": worker, "runId": RUN,
             "projection": {"parent": {"taskId": parent_task}}}
            for worker, parent_task in ((WORKER_A, SUP_TASK_A), (WORKER_DECOY, SUP_TASK_B))
        ]
        env = self._orca_fake(details, active)
        env["CVG_NASCIMENTOS"] = str(nascimento)

        medicoes = {m["tarefa"]: m for m in self.mede(env)}
        self.assertEqual(set(medicoes), {tarefa_a, tarefa_b})

        workers_a = medicoes[tarefa_a].get("executores", [])
        workers_b = medicoes[tarefa_b].get("executores", [])
        self.assertEqual([w.get("tarefa") for w in workers_a], [WORKER_TASK_A],
                         "a medida A deve listar apenas o executor ativo ligado ao dispatch pai A")
        self.assertEqual(workers_b, [], "um birth que declara pai A não pode vazar para a medida B")
        self.assertNotIn("parado", medicoes[tarefa_a]["sinais"],
                         "o executor ativo evita cobrar a tarefa do pai como parada")
        self.assertIn("parado", medicoes[tarefa_b]["sinais"],
                      "sem executor ligado por evidência, o pai B continua sujeito à cobrança de parada")
        worker = workers_a[0]
        self.assertEqual(worker.get("papel"), "executor")
        self.assertEqual(worker.get("despacho"), WORKER_A)
        self.assertEqual(worker.get("orca"), WORKER_ORCA_A)
        self.assertAlmostEqual(worker.get("duracao_s", 0), 6 * 60, delta=5,
                               msg="a duração vem do createdAt do dispatch Orca exato")

    def test_nascimentos_reais_sem_dispatch_exigem_pai_orca_e_worktree_vivo_exatos(self):
        tarefa = 745
        native_session = "codex-native-supervisor-session-fixture"
        supervisor_orca = "7a8b9c00-1111-4222-8333-abcdefabcdef"
        raiz = self.t / "worktrees"
        worktree = raiz / "cvg-wt-native-00-live"
        encerrada = raiz / "cvg-wt-native-finished"
        for pasta in (worktree, encerrada):
            pasta.mkdir(parents=True, exist_ok=True)
        self.estimativa(tarefa, base.ha(minutes=20), sessao=native_session)
        self.conversa_codex_parada(native_session)
        self.item(tarefa)

        rows = [{"papel": "supervisor", "motor": "codex", "sessao": native_session,
                 "orca": supervisor_orca, "despacho": "", "pasta": str(self.repo)}]
        births = []
        for i in range(43):
            pasta = raiz / ("cvg-wt-native-00-live" if i == 0 else f"cvg-wt-native-{i:02d}-finished")
            pasta.mkdir(parents=True, exist_ok=True)
            birth = {"papel": "executor", "motor": "codex", "folha": f"T-real-codex-{i:02d}",
                     "pasta": str(pasta), "hora": base.iso(base.ha(minutes=8)), "ciclo": i + 1,
                     "pai": supervisor_orca, "orca": f"9c0d1e{i:02d}-3333-4444-8555-bcdefabcdef0",
                     "despacho": ""}
            births.append(birth)
        rows.extend(births)
        # Same folder/time is insufficient: this worker's raw Orca parent is different.
        rows.append({"papel": "executor", "motor": "codex", "folha": "T-wrong-parent",
                     "pasta": str(worktree), "hora": births[0]["hora"], "ciclo": 1,
                     "pai": "a0b1c2d3-4444-4555-8666-cdefabcdef01", "orca": "decoy-worker-orca",
                     "despacho": ""})
        # A dead runner leaves a birth but has no live process in its exact worktree.
        rows.append({"papel": "executor", "motor": "codex", "folha": "T-finished-runner",
                     "pasta": str(encerrada), "hora": births[0]["hora"], "ciclo": 2,
                     "pai": supervisor_orca, "orca": "finished-worker-orca", "despacho": ""})
        nascimento = self.t / "nascimentos-native.jsonl"
        nascimento.write_text("".join(json.dumps(row) + "\n" for row in rows))

        # A harmless live process is the local activity witness, with cwd exactly the registered worktree.
        proc = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"], cwd=worktree)
        self.procs.append(proc)
        env = self._orca_fake({}, [])
        env["CVG_NASCIMENTOS"] = str(nascimento)
        medidas = {m["tarefa"]: m for m in self.mede(env)}

        self.assertEqual(len(births), 43)
        self.assertTrue(all(b["despacho"] == "" and b["folha"].startswith("T-") and
                            str(b["pasta"]).startswith(str(raiz) + os.sep) and b["ciclo"] and b["hora"] and
                            b["pai"] == supervisor_orca for b in births))
        self.assertNotEqual(native_session, supervisor_orca)
        executores = medidas[tarefa].get("executores", [])
        self.assertEqual([w.get("folha", w.get("tarefa")) for w in executores], [births[0]["folha"]],
                         "mede deve expor o executor vivo via pai Orca cru e worktree exato")
        self.assertEqual(executores[0].get("orca"), births[0]["orca"])
        self.assertAlmostEqual(executores[0].get("duracao_s", 0), 8 * 60, delta=5,
                               msg="a duração sem despacho vem da hora exata do nascimento")


if __name__ == "__main__":
    import unittest

    unittest.main(verbosity=2)
