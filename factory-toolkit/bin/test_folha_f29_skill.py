#!/usr/bin/env python3
"""Prova F29: fim de folha com executor exige evidência de skill."""
import subprocess
import json
import sys
import unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
import test_licao_no_laco as laco  # importa helpers; unittest não descobre a suíte herdada


class F29SemOnde(unittest.TestCase):
    def setUp(self):
        self.fixture = laco.Laco(methodName="runTest")
        self.fixture.setUp()
        self.addCleanup(self.fixture.doCleanups)

    def test_fim_sem_onde_recusa_sem_gravar_e_mantem_relogio(self):
        f = self.fixture
        f.levanta_executor()
        before = laco.do_registro(f.reg())
        r = f.fim("--causa", "codigo", "--regra", laco.REGRA_TELA)
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(laco.do_registro(f.reg()), before)
        self.assertTrue(f.folha_aberta(), "a recusa precisa deixar o relógio aberto")

    def test_fim_com_onde_grava_evidencia_versionada_e_retry_nao_duplica(self):
        f = self.fixture
        skill = Path(f.d) / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text("# Skill teste\n\n" + laco.REGRA_TELA + "\n")
        f.git("add", "skills/teste/SKILL.md")
        f.git("commit", "-m", "adicionar regra da tela à skill teste")
        revision = f.git("rev-parse", "HEAD")

        f.levanta_executor()
        result = f.fim("--causa", "codigo", "--regra", laco.REGRA_TELA, "--onde", "teste")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        auditoria = subprocess.run(
            [sys.executable, str(laco.RAIZ / "bin/desempenho.py"), "confere-licoes", "--geral"],
            cwd=f.d, env=f.env, capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(auditoria.returncode, 0, auditoria.stdout + auditoria.stderr)
        self.assertRegex(auditoria.stdout, r"lições: 1\b")
        self.assertRegex(auditoria.stdout, r"lições sem evidência: 0\b")
        rows = laco.do_registro(f.reg())
        evidence = [row for row in rows if row.get("fato") == "licao_evidencia"]
        self.assertEqual(len(evidence), 1, rows)
        ident = laco.id_de("codigo", laco.REGRA_TELA)
        self.assertEqual(evidence[0].get("projeto"), "agent-observatory")
        self.assertEqual(evidence[0].get("tarefa"), laco.TASK)
        self.assertEqual(evidence[0].get("id"), ident)
        self.assertEqual(evidence[0].get("skill"), "teste")
        self.assertEqual(evidence[0].get("onde"), "skills/teste/SKILL.md")
        self.assertEqual(evidence[0].get("revisao_skill"), revision)
        specialists = [row for row in rows if row.get("fato") == "licao_especialista"]
        self.assertEqual(len(specialists), 1, rows)
        self.assertEqual(evidence[0].get("inicio"), specialists[0].get("inicio"))
        self.assertEqual(set(specialists[0]), {"fato", "papel", "especialista", "regra", "causa", "tarefa",
                                                "projeto", "inicio", "hora", "id", "forma", "grupo"})
        self.assertEqual({k: specialists[0][k] for k in ("fato", "papel", "especialista", "regra", "causa", "id")},
                         {"fato": "licao_especialista", "papel": "executor", "especialista": laco.ESP,
                          "regra": laco.REGRA_TELA, "causa": "codigo", "id": ident})
        self.assertEqual(specialists[0]["tarefa"], laco.TASK)
        self.assertEqual(specialists[0]["inicio"], evidence[0]["inicio"])
        self.assertEqual(specialists[0]["grupo"], "tela")

        ledger_path = f.reg() / "licoes.jsonl"
        medidor_path = Path(f.d, "factory/runs.jsonl")
        ledger_before_retry = ledger_path.read_bytes()
        medidor_before_retry = medidor_path.read_bytes()
        retry = f.fim("--causa", "codigo", "--regra", laco.REGRA_TELA, "--onde", "teste")
        self.assertNotEqual(retry.returncode, 0, retry.stdout + retry.stderr)
        self.assertIn("folha", retry.stdout.lower() + retry.stderr.lower())
        self.assertEqual(ledger_path.read_bytes(), ledger_before_retry)
        self.assertEqual(medidor_path.read_bytes(), medidor_before_retry)

    def _assert_recusa_de_produto(self, result, motivo):
        saida = result.stdout + result.stderr
        self.assertNotEqual(result.returncode, 0, saida)
        if result.returncode == 2:
            self.fail(f"rc 2 indica recusa do parser, esperado motivo de produto {motivo!r}: {saida}")
        self.assertIn("FALHA:", saida)
        self.assertIn(motivo, saida)

    def test_destino_arquivo_avulso_recusa_sem_gravar_com_relogio_aberto(self):
        f = self.fixture
        f.levanta_executor()
        before = laco.do_registro(f.reg())
        skill = Path(f.d, "skills/teste")
        skill.parent.mkdir(parents=True)
        skill.write_text("# não é diretório\n")
        r = f.fim("--causa", "codigo", "--regra", laco.REGRA_TELA, "--onde", "teste")
        self._assert_recusa_de_produto(r, "skill")
        self.assertEqual(laco.do_registro(f.reg()), before)
        self.assertEqual(f.medidor(), [])
        self.assertTrue(f.folha_aberta())

    def test_skill_sem_regra_versionada_recusa_sem_gravar_com_relogio_aberto(self):
        f = self.fixture
        f.levanta_executor()
        skill = Path(f.d, "skills/teste/SKILL.md")
        skill.parent.mkdir(parents=True)
        skill.write_text("# Skill teste\n")
        f.git("add", "skills/teste/SKILL.md")
        f.git("commit", "-m", "adicionar skill sem regra")
        before = laco.do_registro(f.reg())
        r = f.fim("--causa", "codigo", "--regra", laco.REGRA_TELA, "--onde", "teste")
        self._assert_recusa_de_produto(r, "regra")
        self.assertEqual(laco.do_registro(f.reg()), before)
        self.assertEqual(f.medidor(), [])
        self.assertTrue(f.folha_aberta())

    def test_voltou_com_evidencia_valida_preserva_origem_e_prova(self):
        f = self.fixture
        skill = Path(f.d, "skills/teste/SKILL.md")
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text("# Skill teste\n\n" + laco.REGRA_TELA + "\n")
        f.git("add", "skills/teste/SKILL.md")
        f.git("commit", "-m", "versionar regra histórica da skill")
        revision = f.git("rev-parse", "HEAD")
        origem = laco.licao(laco.REGRA_TELA, legado=True, especialista=laco.ESP)
        origem["tarefa"] = laco.TASK
        ident = laco.id_de("codigo", laco.REGRA_TELA)
        prova = {"fato": "licao_evidencia", "projeto": origem["projeto"], "tarefa": origem["tarefa"],
                 "inicio": origem["inicio"], "id": ident, "skill": "teste", "regra": laco.REGRA_TELA,
                 "revisao_skill": revision}
        laco.semeia(f.reg(), origem, prova)
        f.levanta_executor()
        result = f.fim("--causa", "codigo", "--voltou", ident)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        rows = laco.do_registro(f.reg())
        self.assertEqual(rows[:2], [origem, prova])
        retornos = [row for row in rows if row.get("fato") == "voltou"]
        self.assertEqual(len(retornos), 1, rows)
        self.assertEqual(retornos[0].get("id"), ident)

    def test_voltou_licao_legada_sem_evidencia_recusa_antes_de_gravar(self):
        f = self.fixture
        f.levanta_executor()
        antiga = laco.licao(laco.REGRA_TELA, legado=True, especialista=laco.ESP)
        laco.semeia(f.reg(), antiga)
        before = laco.do_registro(f.reg())
        r = f.fim("--causa", "codigo", "--voltou", laco.id_de("codigo", laco.REGRA_TELA))
        self._assert_recusa_de_produto(r, "evidência")
        self.assertEqual(laco.do_registro(f.reg()), before)
        self.assertEqual(f.medidor(), [])
        self.assertTrue(f.folha_aberta())


    def test_evento_medido_coexiste_com_f29_no_mesmo_ciclo(self):
        f = self.fixture
        f.prepara_evidencia(laco.REGRA_TELA)
        revision = f.git("rev-parse", "HEAD")
        f.levanta_executor()
        estado = json.loads(Path(f.d, ".git/folha/tela-x.json").read_text())
        inicio = estado["inicio"]
        evento = laco.licao("Registre pausas medidas vinculadas à folha.", especialista=laco.ESP,
                            causa="parada", papel="supervisor")
        evento.update(tarefa=laco.TASK, projeto="agent-observatory", inicio=inicio,
                      evento="medido", incidente={"projeto": "agent-observatory", "folha": "tela-x",
                                                  "inicio": inicio, "sessao": laco.SESSAO, "evento": "pausa"})
        laco.semeia(f.reg(), evento)
        ledger = f.reg() / "licoes.jsonl"
        before = ledger.read_bytes()
        result = f.fim("--causa", "codigo", "--regra", laco.REGRA_TELA,
                       "--onde", "teste", "--voltou", "nenhuma")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        rows = laco.do_registro(f.reg())
        self.assertIn(evento, rows)
        self.assertEqual(ledger.read_bytes()[:len(before)], before)
        f29 = [row for row in rows if row.get("fato") == "licao_especialista" and row.get("inicio") == inicio
               and row.get("evento") is None]
        self.assertEqual(len(f29), 1, rows)
        self.assertEqual((f29[0]["projeto"], f29[0]["tarefa"], f29[0]["inicio"], f29[0]["grupo"]),
                         ("agent-observatory", laco.TASK, inicio, "tela"))
        evidence = [row for row in rows if row.get("fato") == "licao_evidencia" and row.get("inicio") == inicio]
        self.assertEqual(len(evidence), 1, rows)
        self.assertEqual(evidence[0]["revisao_skill"], revision)
        self.assertEqual(evidence[0]["id"], f29[0]["id"])


if __name__ == "__main__":
    unittest.main()
