"""Contrato do WORKER Orca verificado pelo registro oficial, sem fixtures de conversa."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))
import folha
import orca_worker
from test_folha import Base, BOM  # noqa: E402
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

DISPATCH = "ctx_worker"
TASK = "task_worker"
SUPERVISOR = "session_supervisor"
WORKER = "session_worker"
SPECIALIST = "agentspec:python:python-developer"
COMMIT = "9be57f247c7fe7381abbf115ff772b30c78b42bc"


def envelope(result):
    return json.dumps({"ok": True, "result": result})


def cli_result(args):
    if "worker-show" in args:
        dispatch = args[args.index("--dispatch") + 1]
        if dispatch == DISPATCH:
            return envelope({"dispatch": {"id": DISPATCH, "runId": "run_test", "taskId": TASK,
                                             "creatorDispatchId": "ctx_supervisor", "status": "completed"},
                             "worker": {"state": "succeeded", "startOptions": {"agent": "codex",
                                         "launch": {"effective": {"agent": "codex", "model": "gpt-6-luna", "effort": "xhigh"}},
                                         "runtime": {"source": "admitted", "model": "gpt-6-luna", "effort": "xhigh"}},
                                         "effects": [{"kind": "terminal", "sessionId": WORKER}]}})
        return envelope({"dispatch": {"id": "ctx_supervisor", "runId": "run_test", "status": "completed"},
                         "worker": {"state": "succeeded", "effects": [{"kind": "terminal", "sessionId": SUPERVISOR}]}})
    return envelope({"tasks": [{"id": "task_other", "spec": f"Papel: worker Fake | {SPECIALIST}", "result": COMMIT},
                        {"id": TASK, "spec": f"Papel: worker Luna | {SPECIALIST}\ntexto não usado",
                         "result": json.dumps({"body": f"Aceito o commit {COMMIT}."})}]})


class OrcaWorker(unittest.TestCase):
    def evidence(self, output=None):
        def fake_run(argv, **kwargs):
            return subprocess.CompletedProcess(argv, 0, output or cli_result(argv), "")
        with patch.object(orca_worker.subprocess, "run", side_effect=fake_run):
            return orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_uses_official_dispatch_exact_task_spec_and_effective_model(self):
        e = self.evidence()
        self.assertEqual((e["dispatch"], e["task_id"], e["supervisor_session"]), (DISPATCH, TASK, SUPERVISOR))
        self.assertEqual((e["worker_session"], e["worker"], e["especialista"], e["modelo"], e["esforco"]),
                         (WORKER, "Luna", SPECIALIST, "gpt-6-luna", "xhigh"))

    def test_accepts_redispatched_parent_only_with_official_resource_chain(self):
        origin = "ctx_origin"
        def chained(args):
            if "worker-show" not in args:
                return cli_result(args)
            dispatch = args[args.index("--dispatch") + 1]
            data = json.loads(cli_result(args))["result"]
            resource = {"id": "wtr_same", "terminalHandle": "handle_same",
                        "originDispatchId": origin, "ownerDispatchId": "ctx_supervisor",
                        "priorOwnerDispatchIds": [origin]}
            if dispatch == DISPATCH:
                return envelope(data)
            if dispatch == "ctx_supervisor":
                return envelope({"dispatch": {"id": dispatch, "runId": "run_test",
                    "followUpOf": origin}, "worker": {"state": "ready", "effects": []},
                    "terminalResource": resource})
            return envelope({"dispatch": {"id": origin, "runId": "run_test"},
                "worker": {"state": "succeeded", "effects": [{"kind": "terminal",
                    "sessionId": SUPERVISOR}]}, "terminalResource": resource})
        with patch.object(orca_worker.subprocess, "run", side_effect=lambda argv, **kw:
                          subprocess.CompletedProcess(argv, 0, chained(argv), "")):
            self.assertEqual(orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)["supervisor_session"], SUPERVISOR)

    def test_reopened_worker_fixture_carries_same_terminal_through_intermediate(self):
        origin, middle, parent = "ctx_origin", "ctx_middle", "ctx_parent"
        resource = {"id": "wtr_same", "terminalHandle": "handle_same",
                    "originDispatchId": origin, "ownerDispatchId": DISPATCH,
                    "priorOwnerDispatchIds": [origin, middle]}
        final = json.loads(cli_result(["worker-show", "--dispatch", DISPATCH]))["result"]
        final["dispatch"].update(runId="run_test", creatorDispatchId="ctx_supervisor", followUpOf=middle)
        final["worker"]["startOptions"]["launch"]["effective"] = {"agent": "codex"}
        final["worker"]["startOptions"]["runtime"] = {"source": "admitted", "model": "gpt-6-luna", "effort": "high"}
        final["worker"]["effects"] = [{"kind": "terminal", "sessionId": WORKER}]
        final["terminalResource"] = dict(resource)
        records = {
            DISPATCH: final,
            "ctx_supervisor": {"dispatch": {"id": "ctx_supervisor", "runId": "run_test"},
                     "worker": {"state": "succeeded", "effects": [{"kind": "terminal", "sessionId": SUPERVISOR}] }},
            parent: {"dispatch": {"id": parent, "runId": "run_test", "creatorDispatchId": "ctx_supervisor",
                                   "followUpOf": middle},
                     "worker": {"state": "succeeded", "effects": []}, "terminalResource": dict(resource)},
            middle: {"dispatch": {"id": middle, "runId": "run_test", "creatorDispatchId": "ctx_supervisor",
                                   "followUpOf": origin},
                     "worker": {"state": "succeeded", "effects": []}, "terminalResource": dict(resource)},
            origin: {"dispatch": {"id": origin, "runId": "run_test", "creatorDispatchId": "ctx_supervisor"},
                     "worker": {"state": "failed", "startOptions": {"launch": {"effective": {"agent": "codex", "model": "gpt-6-luna", "effort": "high"}}, "runtime": {"model": "gpt-6-luna", "effort": "high"}}, "effects": [{"kind": "terminal", "action": "created",
                              "id": "handle_same", "sessionId": WORKER}]},
                     "terminalResource": dict(resource)},
        }
        def run(argv, **kwargs):
            if "worker-show" in argv:
                did = argv[argv.index("--dispatch") + 1]
                return subprocess.CompletedProcess(argv, 0, envelope(records[did]), "")
            return subprocess.CompletedProcess(argv, 0, cli_result(argv), "")
        with patch.object(orca_worker.subprocess, "run", side_effect=run):
            evidence = orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        self.assertEqual((evidence["worker_session"], evidence["modelo"], evidence["esforco"]), (WORKER, "gpt-6-luna", "high"))

    def chained_records(self, *, changed=None, initial_sha=True, worker_effect=None):
        """WORKER has a direct terminal; the sessionless supervisor follows two links."""
        origin, mid1, parent, later = "ctx_origin", "ctx_mid1", "ctx_supervisor", "ctx_later"
        final = json.loads(cli_result(["worker-show", "--dispatch", DISPATCH]))["result"]
        final["dispatch"].update(status="completed", runId="run_test", taskId=TASK,
                                 creatorDispatchId=parent)
        final["worker"]["effects"] = [{"kind": "terminal", "sessionId": WORKER}]
        final["worker"]["startOptions"]["runtime"]["effort"] = "high"
        final["worker"]["startOptions"]["launch"]["effective"] = {"agent": "codex"}
        final["worker"]["startOptions"]["launch"]["effective"].update(model="gpt-6-luna", effort="high")
        resource = {"id": "resource_fixture", "terminalHandle": "handle_fixture",
                    "originDispatchId": origin, "ownerDispatchId": later,
                    "priorOwnerDispatchIds": [origin, mid1, parent]}
        records = {DISPATCH: final}
        chain = [origin, mid1, parent]
        for i, did in enumerate(chain):
            next_owner = chain[i + 1] if i + 1 < len(chain) else parent
            records[did] = {"dispatch": {"id": did, "runId": "run_test", "followUpOf": chain[i-1] if i else None},
                            "worker": {"state": "failed" if i == 0 else "succeeded", "effects": []},
                            "terminalResource": dict(resource, ownerDispatchId=later)}
        records[origin]["worker"]["effects"] = [{"kind": "terminal", "sessionId": SUPERVISOR}]
        # Each transfer names the same resource and advances through its official followUpOf link.
        for i, did in enumerate(chain[1:]):
            records[did]["dispatch"]["followUpOf"] = chain[i]
        records[parent]["dispatch"]["followUpOf"] = mid1
        records[parent]["terminalResource"] = dict(resource)
        records[later] = {"dispatch": {"id": later, "runId": "run_test"}, "worker": {"state": "ready", "effects": []}, "terminalResource": dict(resource)}
        if changed:
            changed(records, resource)
        def run(argv, **kwargs):
            if "worker-show" in argv:
                did = argv[argv.index("--dispatch") + 1]
                return subprocess.CompletedProcess(argv, 0, envelope(records[did]), "")
            tasks = json.loads(cli_result(argv))["result"]["tasks"]
            tasks[1]["result"] = COMMIT if initial_sha else "result sem sha"
            return subprocess.CompletedProcess(argv, 0, envelope(tasks), "")
        return run

    def test_multihop_worker_has_own_terminal_and_sessionless_supervisor_is_reopened(self):
        with patch.object(orca_worker.subprocess, "run", side_effect=self.chained_records()):
            e = orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        self.assertEqual((e["supervisor_session"], e["modelo"], e["esforco"]), (SUPERVISOR, "gpt-6-luna", "high"))

    def test_reopened_supervisor_reuses_recreated_terminal_resource_by_official_link(self):
        origin, parent = "ctx_origin", "ctx_supervisor"
        final = json.loads(cli_result(["worker-show", "--dispatch", DISPATCH]))["result"]
        final["dispatch"].update(runId="run_test", creatorDispatchId=parent)
        final["worker"]["effects"] = [{"kind": "terminal", "sessionId": WORKER}]
        final["worker"]["startOptions"]["runtime"]["effort"] = "high"
        final["worker"]["startOptions"]["launch"]["effective"]["effort"] = "high"
        common = {"worktreeId": "wt_fixture", "terminalHandle": "handle_fixture",
                  "endpointIncarnation": "inc_fixture", "endpointId": "endpoint_fixture"}
        original = dict(common, id="resource_origin", endpointId="endpoint_origin", originDispatchId=origin)
        current = dict(common, id="resource_recreated", endpointId="endpoint_recreated", originDispatchId=parent,
                       priorOwnerDispatchIds=[parent, "ctx_later"])
        records = {
            DISPATCH: final,
            parent: {"dispatch": {"id": parent, "runId": "run_test", "followUpOf": origin},
                     "worker": {"state": "ready", "effects": [{"kind": "terminal", "action": "reused", "id": "handle_fixture"}]},
                     "terminalResource": current},
            origin: {"dispatch": {"id": origin, "runId": "run_test"},
                     "worker": {"state": "succeeded", "effects": [{"kind": "terminal", "action": "created",
                              "id": "handle_fixture", "sessionId": SUPERVISOR}]},
                     "terminalResource": original},
        }
        def run(argv, **kwargs):
            if "worker-show" in argv:
                did = argv[argv.index("--dispatch") + 1]
                return subprocess.CompletedProcess(argv, 0, envelope(records[did]), "")
            tasks = json.loads(cli_result(argv))
            tasks["result"]["tasks"][1]["result"] = COMMIT
            return subprocess.CompletedProcess(argv, 0, envelope(tasks["result"]), "")
        with patch.object(orca_worker.subprocess, "run", side_effect=run):
            evidence = orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        self.assertEqual(evidence["supervisor_session"], SUPERVISOR)

        for field, value in (("terminalHandle", "other_handle"),
                             ("worktreeId", "other_worktree"), ("endpointIncarnation", "other_incarnation")):
            with self.subTest(field=field):
                saved = current.get(field)
                current[field] = value
                with patch.object(orca_worker.subprocess, "run", side_effect=run):
                    with self.assertRaises(orca_worker.EvidenciaInvalida):
                        orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
                if saved is None: current.pop(field, None)
                else: current[field] = saved
        records[parent]["worker"]["effects"][0]["action"] = "created"
        with patch.object(orca_worker.subprocess, "run", side_effect=run):
            with self.assertRaises(orca_worker.EvidenciaInvalida):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        records[parent]["dispatch"]["runId"] = "other_run"
        with patch.object(orca_worker.subprocess, "run", side_effect=run):
            with self.assertRaises(orca_worker.EvidenciaInvalida):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_rejects_sha_only_on_initial_task(self):
        def direct_without_task_sha(args):
            result = json.loads(cli_result(args))
            if "task-list" in args:
                result["result"]["tasks"][1]["result"] = "resultado sem SHA"
            return json.dumps(result)
        with patch.object(orca_worker.subprocess, "run", side_effect=lambda argv, **kw:
                          subprocess.CompletedProcess(argv, 0, direct_without_task_sha(argv), "")):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "SHA completo"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_rejects_multihop_resource_handle_or_run_mismatch(self):
        for field, value in (("terminalHandle", "other"), ("id", "other")):
            def change(records, resource, field=field, value=value):
                records["ctx_supervisor"]["terminalResource"][field] = value
            with self.subTest(field=field), patch.object(orca_worker.subprocess, "run", side_effect=self.chained_records(changed=change)):
                with self.assertRaises(orca_worker.EvidenciaInvalida):
                    orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)
        def change_run(records, resource): records["ctx_supervisor"]["dispatch"]["runId"] = "different"
        with patch.object(orca_worker.subprocess, "run", side_effect=self.chained_records(changed=change_run)):
            with self.assertRaises(orca_worker.EvidenciaInvalida):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_rejects_dispatch_created_by_another_supervisor(self):
        def fake_run(argv, **kwargs):
            return subprocess.CompletedProcess(argv, 0, cli_result(argv), "")
        with patch.object(orca_worker.subprocess, "run", side_effect=fake_run):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "supervisora"):
                orca_worker.evidencia(DISPATCH, "someone-else", "orca", COMMIT)

    def test_rejects_task_without_first_line_specialist(self):
        original = cli_result
        def no_specialist(args):
            result = json.loads(original(args))
            if "task-list" in args:
                result["result"]["tasks"][1]["spec"] = "Pedido sem papel de WORKER"
            return json.dumps(result)
        with patch.object(orca_worker.subprocess, "run", side_effect=lambda argv, **kw:
                          subprocess.CompletedProcess(argv, 0, no_specialist(argv), "")):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "espec"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_rejects_missing_admitted_model(self):
        original = cli_result
        def no_model(args):
            result = json.loads(original(args))
            if "worker-show" in args and args[args.index("--dispatch") + 1] == DISPATCH:
                result["result"]["worker"]["startOptions"].pop("runtime")
            return json.dumps(result)
        with patch.object(orca_worker.subprocess, "run", side_effect=lambda argv, **kw:
                          subprocess.CompletedProcess(argv, 0, no_model(argv), "")):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "modelo admitido"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_rejects_runtime_and_launch_model_divergence(self):
        original = cli_result
        def divergent(args):
            result = json.loads(original(args))
            if "worker-show" in args and args[args.index("--dispatch") + 1] == DISPATCH:
                result["result"]["worker"]["startOptions"]["runtime"]["model"] = "other-model"
            return json.dumps(result)
        with patch.object(orca_worker.subprocess, "run", side_effect=lambda argv, **kw:
                          subprocess.CompletedProcess(argv, 0, divergent(argv), "")):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "diverge"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_rejects_commit_not_in_official_task_result(self):
        original = cli_result
        def other_commit(args):
            result = json.loads(original(args))
            if "task-list" in args:
                result["result"]["tasks"][1]["result"] = "WORKER finalizou sem citar este commit"
            return json.dumps(result)
        with patch.object(orca_worker.subprocess, "run", side_effect=lambda argv, **kw:
                          subprocess.CompletedProcess(argv, 0, other_commit(argv), "")):
            with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "resultado oficial"):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_old_clock_uses_stable_registered_codex_session(self):
        with tempfile.TemporaryDirectory() as td:
            reg = Path(td, "nascimentos.jsonl")
            reg.write_text(json.dumps({"papel": "supervisor", "motor": "codex", "sessao": "codex-session",
                                       "orca": SUPERVISOR, "pasta": td}) + "\n")
            env = {"CVG_NASCIMENTOS": str(reg), "CODEX_SESSION_ID": "codex-session",
                   "CLAUDE_CODE_SESSION_ID": "other-claude-session", "ORCA_AGENT_SESSION_ID": SUPERVISOR}
            with patch.dict(os.environ, env, clear=True):
                self.assertEqual(folha.supervisor_orca_registrada({"raiz": td, "supervisor": {"sessao": ""}}), SUPERVISOR)

    def test_birth_in_other_worktree_is_valid_when_codex_and_orca_identities_match(self):
        with tempfile.TemporaryDirectory() as td, tempfile.TemporaryDirectory() as birth:
            reg = Path(td, "nascimentos.jsonl")
            reg.write_text(json.dumps({"papel": "supervisor", "motor": "codex", "sessao": "codex-session",
                                       "orca": SUPERVISOR, "pasta": birth}) + "\n")
            env = {"CVG_NASCIMENTOS": str(reg), "CODEX_SESSION_ID": "codex-session",
                   "ORCA_AGENT_SESSION_ID": SUPERVISOR}
            with patch.dict(os.environ, env, clear=True):
                self.assertEqual(folha.supervisor_orca_registrada({"raiz": td, "supervisor": {"sessao": ""}}), SUPERVISOR)

    def test_rejects_birth_linked_to_another_codex_session(self):
        with tempfile.TemporaryDirectory() as td:
            reg = Path(td, "nascimentos.jsonl")
            reg.write_text(json.dumps({"papel": "supervisor", "motor": "codex", "sessao": "other-codex",
                                       "orca": SUPERVISOR, "pasta": td}) + "\n")
            with patch.dict(os.environ, {"CVG_NASCIMENTOS": str(reg), "CODEX_SESSION_ID": "codex-session",
                                         "ORCA_AGENT_SESSION_ID": SUPERVISOR}, clear=True):
                self.assertIsNone(folha.supervisor_orca_registrada({"raiz": td, "supervisor": {"sessao": ""}}))

    def test_rejects_old_clock_with_no_stable_supervisor_record(self):
        with tempfile.TemporaryDirectory() as td:
            with patch.dict(os.environ, {"CVG_NASCIMENTOS": str(Path(td, "missing.jsonl")),
                                         "CODEX_SESSION_ID": "codex-session", "ORCA_AGENT_SESSION_ID": SUPERVISOR}, clear=True):
                self.assertIsNone(folha.supervisor_orca_registrada({"raiz": td, "supervisor": {"sessao": ""}}))

    def test_commit_must_exist_and_be_ancestor_of_accept(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            env = {"GIT_AUTHOR_NAME": "test", "GIT_AUTHOR_EMAIL": "test@example.invalid",
                   "GIT_COMMITTER_NAME": "test", "GIT_COMMITTER_EMAIL": "test@example.invalid"}
            (root / "a").write_text("worker\n")
            subprocess.run(["git", "add", "a"], cwd=root, env=env, check=True)
            subprocess.run(["git", "commit", "-q", "-m", "worker"], cwd=root, env=env, check=True)
            commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
            self.assertEqual(orca_worker.commit_verificado(root, commit, commit), commit)
            self.assertRaises(orca_worker.EvidenciaInvalida, orca_worker.commit_verificado, root, "f" * 40, commit)
            subprocess.run(["git", "checkout", "--orphan", "unrelated"], cwd=root, env=env, check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            (root / "other").write_text("other\n")
            subprocess.run(["git", "add", "other"], cwd=root, env=env, check=True)
            subprocess.run(["git", "commit", "-q", "-m", "other"], cwd=root, env=env, check=True)
            unrelated = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
            self.assertRaises(orca_worker.EvidenciaInvalida, orca_worker.commit_verificado, root, commit, unrelated)

    def test_rejects_malformed_or_non_orca_result(self):
        with patch.object(orca_worker.subprocess, "run", return_value=subprocess.CompletedProcess([], 1, "{}", "")):
            with self.assertRaises(orca_worker.EvidenciaInvalida):
                orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)


class FimOrca(Base):
    def test_fim_aceita_worker_orca_com_clock_e_registra_proveniencia(self):
        self.env.update(CODEX_SESSION_ID="codex-supervisor", ORCA_AGENT_SESSION_ID=SUPERVISOR)
        self.commit("spec.md", BOM)
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        base = self.git("rev-parse", "HEAD")
        self.commit("worker.md", "resultado do WORKER\n")
        worker_commit = self.git("rev-parse", "HEAD")
        self.falso("taskspec", '[ "$1" = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "spec.md", "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

        child = {"dispatch": {"id": DISPATCH, "runId": "run_test", "taskId": TASK,
                               "creatorDispatchId": "ctx_supervisor", "status": "completed"},
                 "worker": {"state": "succeeded", "startOptions": {"agent": "codex",
                    "resolvedWorktreeId": "repo::/tmp/worker", "launch": {"effective": {"agent": "codex", "model": "gpt-6-luna", "effort": "xhigh"}},
                    "runtime": {"source": "admitted", "model": "gpt-6-luna", "effort": "xhigh"}},
                    "effects": [{"kind": "terminal", "sessionId": WORKER}]}}
        parent = {"dispatch": {"id": "ctx_supervisor", "runId": "run_test", "status": "completed"},
                  "worker": {"state": "succeeded", "effects": [{"kind": "terminal", "sessionId": SUPERVISOR}]}}
        tasks = {"tasks": [{"id": TASK, "status": "completed",
                 "spec": f"Papel: worker Luna | {SPECIALIST}\nbrief", "result": f"commit {worker_commit}"}]}
        orca = Path(self.fake, "orca")
        orca.write_text("#!/usr/bin/env python3\nimport json,sys\na=sys.argv[1:]\n"
                        f"child={json.dumps(child)}\nparent={json.dumps(parent)}\ntasks={json.dumps(tasks)}\n"
                        "if 'worker-show' in a: print(json.dumps({'ok': True, 'result': child if a[a.index('--dispatch')+1] == 'ctx_worker' else parent}))\n"
                        "else: print(json.dumps({'ok': True, 'result': tasks}))\n")
        orca.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(orca)
        r = self.run_folha("fim", "spec.md", "--aceita", "--orca-worker-dispatch", DISPATCH,
                           "--worker-commit", worker_commit)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        line = json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])
        executor = next(x for x in line["executores"] if x.get("dispatch") == DISPATCH)
        self.assertEqual((executor["task_id"], executor["especialista"], executor["modelo"],
                          executor["esforco"], executor["commit"], executor["supervisor_sessao"]),
                         (TASK, SPECIALIST, "gpt-6-luna", "xhigh", worker_commit, SUPERVISOR))


if __name__ == "__main__":
    unittest.main()
