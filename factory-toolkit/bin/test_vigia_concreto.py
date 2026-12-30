#!/usr/bin/env python3
"""Vigia, tarefa 368 (vigia-so-concreto): só manda ordem com alvo com nome e ação; o silêncio é registrado uma vez por
fato (R-7, R-8; A-6, A-7). Hermético como o test_vigia_etapa.py."""
import json, os, sys, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402
import test_vigia_etapa as te  # noqa: E402

SUITE = "npx playwright test"


class Concreto(te.Base, tv.Caso):
    SESSAO = f"C{os.getpid()}"

    def texto(self):
        """Aqui só a ordem de fato."""
        return self.arq().read_text() if self.arq().exists() else ""

    def silencios(self, sinal=None):
        arq = self.vigia / "silencios.jsonl"
        linhas = [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []
        return [l for l in linhas if sinal in (None, l["sinal"])]

    def base_parada(self, n):
        self.estimativa(n, tv.ha(minutes=30))
        self.item(n)
        self.folha(inicio=tv.ha(minutes=10))
        self.parado_sem_atividade(tv.ha(minutes=10))

    def falhas(self, n, linha):
        self.tarefa(n)
        self.folha(slug="passo", inicio=tv.ha(minutes=5))
        self.rodada("loop-passo-a", [linha], quando=tv.ha(minutes=5))
        self.rodada("loop-passo-b", [linha], quando=tv.ha(minutes=4))

    def repetidos(self, n, comandos):
        self.tarefa(n)
        self.folha(inicio=tv.ha(minutes=5))
        for c in comandos:
            p = self.processo(["bash", "-c", 'exec -a "$0" sleep 600', c])
            self.registro(p.pid, 1)

    def test_a6_parado_sem_alvo_nao_gera_ordem_e_registra_uma_vez(self):
        self.base_parada(1)
        self.gira(voltas=4)
        self.assertFalse(self.arq().exists(), self.texto())
        linhas = self.silencios("parado")
        self.assertEqual(len(linhas), 1, linhas)
        self.assertEqual(linhas[0]["tarefa"], 1)
        self.assertTrue(linhas[0]["motivo"])

    def test_a6_passou_do_previsto_sem_alvo_nao_gera_ordem_e_a_medicao_continua(self):
        self.tarefa(2)
        self.folha_de(20)
        self.etapa(40)
        self.assertIn("tempo", self.mede()[0]["sinais"])
        self.gira(voltas=4)
        self.assertFalse(self.arq().exists(), self.texto())
        self.assertEqual(len(self.silencios("tempo")), 1, self.silencios())
        casos = [json.loads(l) for l in (self.vigia / "casos.jsonl").read_text().splitlines()]
        self.assertEqual([(c["tarefa"], c["silencio"]) for c in casos], [(2, True)])

    def test_a6_ciclo_passado_cala_e_registra(self):
        self.tarefa(3)
        self.folha(inicio=tv.ha(minutes=200))
        self.gira(voltas=3)
        self.assertFalse(self.arq().exists(), self.texto())
        self.assertEqual(len(self.silencios("ciclo")), 1, self.silencios())

    def test_a6_mesmo_teste_em_3_processos_sai_com_o_nome(self):
        self.repetidos(4, ["python3 test_caixa.py"] * 3)
        self.gira()
        self.assertIn("test_caixa.py", self.texto())
        self.assertIn("motivo: o mesmo teste roda em 3 processos", self.texto())
        self.assertEqual(self.silencios("teste-repetido"), [])

    def test_tres_testes_diferentes_calam(self):
        self.repetidos(5, ["python3 test_a.py", "python3 test_b.py", "python3 test_c.py"])
        self.gira()
        self.assertFalse(self.arq().exists(), self.texto())
        self.assertEqual(len(self.silencios("teste-repetido")), 1, self.silencios())

    def test_mesma_falha_sai_com_o_nome_do_teste(self):
        self.falhas(6, "FAIL: test_troco (caixa.Troco)")
        self.gira()
        self.assertIn("test_troco", self.texto())
        self.assertIn("folha passo", self.texto())

    def test_mesma_falha_sem_nome_cala(self):
        self.falhas(7, "ERROR:")
        self.gira()
        self.assertFalse(self.arq().exists(), self.texto())
        self.assertEqual(len(self.silencios("mesma-falha")), 1, self.silencios())

    def test_worker_parado_sai_com_o_nome(self):
        self.base_parada(8)
        arq = self.home / f".claude/projects/loja/{self.SESSAO}/subagents/agent-a1.jsonl"
        arq.parent.mkdir(parents=True)
        arq.write_text(json.dumps({"type": "user", "timestamp": tv.iso(tv.ha(minutes=9))}) + "\n")
        arq.with_suffix(".meta.json").write_text(json.dumps({"agentType": "agentspec:python:python-developer"}))
        os.utime(arq, (tv.ha(minutes=9).timestamp(),) * 2)
        self.gira()
        self.assertIn("WORKER agentspec:python:python-developer", self.texto())
        self.assertIn("parado há", self.texto())

    def test_suite_inteira_sai_com_o_comando(self):
        self.tarefa(9)
        self.folha_de(20)
        (self.t / "tests/e2e").mkdir(parents=True)  # o comando de teste roda com cwd em self.t
        (self.t / "tests/e2e/loja.spec.ts").write_text("test('a', f)\n")
        (self.t / "playwright.config.ts").write_text("export default { testDir: 'tests/e2e' }\n")
        self.etapa(40, tela=True)
        self.comando(SUITE)
        self.gira()
        self.assertIn(f"`{SUITE}`", self.texto())
        self.assertIn("suíte inteira", self.texto())


if __name__ == "__main__":
    unittest.main()
