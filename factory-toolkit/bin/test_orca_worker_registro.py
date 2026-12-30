"""O WORKER especialista do projeto e o modelo de nome curto entram no registro; o caso errado continua recusado."""
import json, os, subprocess, unittest
from pathlib import Path
from unittest.mock import patch

from test_orca_worker import (BOM, COMMIT, DISPATCH, SPECIALIST, SUPERVISOR, TASK, WORKER, Base,  # noqa: E402
                              cli_result, orca_worker)
import folha

SONNET = "claude-sonnet-5-6"


def evidencia(linha=f"Papel: worker Teca | {SPECIALIST}", lancado="sonnet", admitido=SONNET):
    def fake_run(argv, **kwargs):
        r = json.loads(cli_result(argv))
        result = r["result"]
        if "tasks" in result:
            result["tasks"][1]["spec"] = linha
        elif result["dispatch"]["id"] == DISPATCH:
            opts = result["worker"]["startOptions"]
            opts["launch"]["effective"]["model"] = lancado
            opts["runtime"]["model"] = admitido
        return subprocess.CompletedProcess(argv, 0, json.dumps(r), "")
    with patch.object(orca_worker.subprocess, "run", side_effect=fake_run):
        return orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)


class Registro(unittest.TestCase):
    def test_linha_papel_aceita_especialista_sem_agentspec(self):
        for nome in ("especialista-telas", "especialista-dados-ts", "agentspec:python:python-developer"):
            self.assertEqual(evidencia(f"Papel: worker Teca | {nome}\nresto")["especialista"], nome)
        self.assertEqual(evidencia("Papel: worker Teca | especialista-telas.")["especialista"], "especialista-telas")

    def test_linha_papel_recusa_nome_com_barra_ou_frase(self):
        for nome in ("../x", "a/b", "..", "dois nomes", "a:b"):
            with self.subTest(nome), self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "primeira linha"):
                evidencia(f"Papel: worker Teca | {nome}")

    def test_nome_curto_casa_com_o_id_completo_da_mesma_familia(self):
        for curto, completo in (("sonnet", SONNET), ("haiku", "claude-haiku-5-5"), ("opus", "claude-opus-5-6"),
                                ("haiku", "claude-haiku-4-5-20251001")):
            with self.subTest(curto):
                self.assertEqual(evidencia(lancado=curto, admitido=completo)["modelo"], completo)

    def test_recusa_modelo_diferente(self):
        for lancado, admitido in (("sonnet", "claude-haiku-5-5"), ("sonnet", "claude-opus-5-6"),
                                  ("claude-sonnet-5-5", SONNET), ("sonet", SONNET), (SONNET, "sonnet"),
                                  ("sonnet", "claude-sonnet-5-6-outro"), (None, SONNET)):
            with self.subTest(f"{lancado} x {admitido}"), self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "diverge"):
                evidencia(lancado=lancado, admitido=admitido)

    def test_recusa_registro_sem_modelo_admitido(self):
        with self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "modelo admitido"):
            evidencia(admitido=None)


class RetomadaComNomeCurto(unittest.TestCase):
    def cadeia(self, origem, retomada):
        """Despacho retomado: a origem lançou `origem`, a retomada repete `retomada`; admitido sonnet 5.6."""
        def worker(lancado, action):
            return {"state": "succeeded", "startOptions": {"agent": "claude",
                    "launch": {"effective": {"agent": "claude", "model": lancado, "effort": "medium"}},
                    "runtime": {"source": "admitted", "model": SONNET, "effort": "medium"}},
                    "effects": [{"kind": "terminal", "action": action, "id": "h", "sessionId": WORKER}]}
        def recurso(owner, prior):
            return {"id": "r", "terminalHandle": "h", "originDispatchId": "ctx_old", "ownerDispatchId": owner,
                    "priorOwnerDispatchIds": prior}
        def registro(did, follow, lancado, action):
            return {"dispatch": {"id": did, "runId": "run_test", "taskId": TASK, "creatorDispatchId": "ctx_supervisor",
                                 "followUpOf": follow, "status": "completed"},
                    "worker": worker(lancado, action), "terminalResource": recurso(DISPATCH, ["ctx_old"])}
        registros = {DISPATCH: registro(DISPATCH, "ctx_old", retomada, "reused"),
                     "ctx_old": registro("ctx_old", None, origem, "created")}

        def fake_run(argv, **kwargs):
            did = argv[argv.index("--dispatch") + 1] if "--dispatch" in argv else None
            saida = json.dumps({"ok": True, "result": registros[did]}) if did in registros else cli_result(argv)
            return subprocess.CompletedProcess(argv, 0, saida, "")
        with patch.object(orca_worker.subprocess, "run", side_effect=fake_run):
            return orca_worker.evidencia(DISPATCH, SUPERVISOR, "orca", COMMIT)

    def test_cadeia_aceita_nome_curto(self):
        self.assertEqual(self.cadeia("sonnet", "sonnet")["modelo"], SONNET)

    def test_cadeia_recusa_outro_modelo_na_origem_ou_na_retomada(self):
        for origem, retomada in (("haiku", "sonnet"), ("sonnet", "opus")):
            with self.subTest(f"{origem}/{retomada}"), self.assertRaisesRegex(orca_worker.EvidenciaInvalida, "diverge"):
                self.cadeia(origem, retomada)


class Fim(Base):
    def fim(self, nome, arquivos=(), soltos=()):
        """preflight, commit do WORKER com `arquivos`, aceite e fim --aceita com `Papel:` = nome e modelo `sonnet`."""
        self.env.update(CODEX_SESSION_ID="codex-supervisor", ORCA_AGENT_SESSION_ID=SUPERVISOR)
        self.commit("spec.md", BOM)
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        base = self.git("rev-parse", "HEAD")
        for caminho, texto in arquivos:
            Path(self.d, caminho).parent.mkdir(parents=True, exist_ok=True)
            self.commit(caminho, texto)
        self.commit("worker.md", "resultado do WORKER\n")
        worker_commit = self.git("rev-parse", "HEAD")
        self.falso("taskspec", '[ "$1" = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "spec.md", "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        for caminho in soltos:  # criado e não commitado: não prova
            Path(self.d, caminho).parent.mkdir(parents=True, exist_ok=True)
            Path(self.d, caminho).write_text("# agente\n")
        child = {"dispatch": {"id": DISPATCH, "runId": "run_test", "taskId": TASK,
                              "creatorDispatchId": "ctx_supervisor", "status": "completed"},
                 "worker": {"state": "succeeded", "startOptions": {"agent": "claude",
                            "launch": {"effective": {"agent": "claude", "model": "sonnet", "effort": "medium"}},
                            "runtime": {"source": "admitted", "model": SONNET, "effort": "medium"}},
                            "effects": [{"kind": "terminal", "sessionId": WORKER}]}}
        parent = {"dispatch": {"id": "ctx_supervisor", "runId": "run_test", "status": "completed"},
                  "worker": {"state": "succeeded", "effects": [{"kind": "terminal", "sessionId": SUPERVISOR}]}}
        tasks = {"tasks": [{"id": TASK, "spec": f"Papel: worker Teca | {nome}", "result": f"commit {worker_commit}"}]}
        orca = Path(self.fake, "orca")
        orca.write_text("#!/usr/bin/env python3\nimport json,sys\na=sys.argv[1:]\n"
                        f"child={child!r}\nparent={parent!r}\ntasks={tasks!r}\n"
                        "r = tasks if 'task-list' in a else child if a[a.index('--dispatch')+1] == 'ctx_worker' else parent\n"
                        "print(json.dumps({'ok': True, 'result': r}))\n")
        orca.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(orca)
        ledger = Path(self.d, "factory/runs.jsonl")
        antes = ledger.read_text() if ledger.exists() else ""
        r = self.run_folha("fim", "spec.md", "--aceita", "--orca-worker-dispatch", DISPATCH,
                           "--worker-commit", worker_commit)
        return r, antes, ledger.read_text() if ledger.exists() else ""

    def registrado(self, nome, **kw):
        r, _, depois = self.fim(nome, **kw)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        linha = json.loads(depois.splitlines()[-1])
        executor = next(x for x in linha["executores"] if x.get("dispatch") == DISPATCH)
        self.assertEqual((executor["especialista"], executor["modelo"]), (nome, SONNET))

    def recusado(self, nome, **kw):
        r, antes, depois = self.fim(nome, **kw)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("nada gravado", r.stdout + r.stderr)
        self.assertEqual(antes, depois)

    def test_registra_especialista_da_biblioteca_sem_agentspec(self):
        self.registrado("especialista-telas")

    def test_registra_agente_do_projeto(self):
        self.registrado("especialista-so-daqui", arquivos=[(".claude/agents/custom/especialista-so-daqui.md", "# agente\n")])

    def test_registra_pela_definicao_do_catalogo(self):
        catalogo = "agentes:\n- agent: especialista-so-daqui\n  origin: projeto\n  definicao: docs/agente.md\n"
        self.registrado("especialista-so-daqui",
                        arquivos=[("docs/agente.md", "# agente\n"), ("factory/catalog.yaml", catalogo)])

    def test_recusa_nome_desconhecido(self):
        self.recusado("especialista-inventado")

    def test_recusa_arquivo_nao_commitado(self):
        self.recusado("especialista-so-daqui", soltos=[".claude/agents/especialista-so-daqui.md"])

    def test_recusa_generico_mesmo_com_arquivo(self):
        self.recusado("general-purpose", arquivos=[(".claude/agents/general-purpose.md", "# x\n")])

    def test_recusa_definicao_que_nao_existe(self):
        catalogo = "agentes:\n- agent: especialista-so-daqui\n  origin: projeto\n  definicao: ../fora.md\n"
        self.recusado("especialista-so-daqui", arquivos=[("factory/catalog.yaml", catalogo)])


class Regra(unittest.TestCase):
    def test_sem_contrato_so_a_biblioteca_vale(self):
        self.assertEqual(folha.falha_do_especialista("especialista-telas"), "")
        self.assertIn("não está na biblioteca", folha.falha_do_especialista("especialista-so-daqui"))


if __name__ == "__main__":
    unittest.main()
