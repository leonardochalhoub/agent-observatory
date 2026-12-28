"""Comportamento vermelho nos caminhos reais de fechamento e liberação da próxima tarefa."""
import sys
import os
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_desempenho_fecha import Caso
import desempenho


class CaminhoRealFechamento(unittest.TestCase):
    def setUp(self):
        self.c = Caso()
        self.c.setUp()
        self.addCleanup(self.c.doCleanups)

    def test_bloqueia_fechamento_sem_causa_e_licao(self):
        self.c.caso()
        msg = self.c.fecha(rc=1)
        self.assertIn("FALHA: muito acima do previsto", msg)
        self.assertIn("falta a lição", msg)
        self.assertEqual(self.c.fechada(), {})

    def test_libera_com_causa_medida_e_registro_correto(self):
        self.c.caso()
        msg = self.c.fecha("--causa", "parada", "--minutos", "90", "--nota", "pausa medida",
                           "--licao", "Registre a causa medida antes de fechar", "--onde", "testes")
        self.assertIn("FECHADA: tarefa 312", msg)
        self.assertEqual(self.c.fechada()["causas"]["parada"], 90)
        licoes = [x for x in self.c.linhas() if x["fato"] == "licao"]
        self.assertEqual(len(licoes), 1)
        self.assertEqual(licoes[0]["causa"], "parada")

    def test_recusa_causa_de_evento_que_nao_tem_aquela_medida(self):
        self.c.caso()
        msg = self.c.fecha("--causa", "vaga", "--minutos", "90", "--nota", "pausa medida",
                           "--licao", "Registre a causa medida antes de fechar", "--onde", "testes", rc=1)
        self.assertIn("só há", msg)
        self.assertEqual(self.c.fechada(), {})

    def test_tarefa_sem_atraso_fecha_sem_executor_ou_licao(self):
        # Uma tarefa de dez minutos, sem evento de executor/parada e dentro do previsto.
        self.c.fato(previsto_min=15)
        self.c.registro(0, 5, 10)
        self.c.orca((0, "in_progress"), (10, "completed"))
        msg = self.c.fecha()
        self.assertIn("FECHADA: tarefa 312", msg)
        self.assertFalse([x for x in self.c.linhas() if x["fato"] == "licao"])

    def test_proxima_estimativa_bloqueada_e_liberada_apos_licao_do_evento(self):
        import contextlib
        import io
        from unittest.mock import patch

        pendente = {
            "projeto": "padaria", "n": 312, "previsto": 15, "real": 150,
            "tempos": {"esperando vaga": 0, "parada": 0, "refeita por preparo": 0},
            "fatos": [], "indice": {}, "fim": 1768048800,
        }
        with tempfile.TemporaryDirectory() as isolado:
            env = {**os.environ, "FABRICA_DESEMPENHO_DIR": isolado}
            patchers = [
                patch.dict(os.environ, env),
                patch.object(desempenho, "TRAVA_DO_FIM_DESDE", "2025-12-31T00:00:00Z"),
                patch.object(desempenho, "estimadas_antes", return_value=[312]),
                patch.object(desempenho, "pausas", return_value=[(1767140000, "done")]),
                patch.object(desempenho, "_orca", {312: (None, [(1767140000, "done")])}),
                patch.object(desempenho, "analisa", return_value=pendente),
                patch.object(desempenho, "grava_fechamento", wraps=desempenho.grava_fechamento),
            ]
            with patchers[0], patchers[1], patchers[2], patchers[3], patchers[4], patchers[5], patchers[6] as grava:
                with self.assertRaises(desempenho.Falha) as bloqueio:
                    desempenho.trava_do_fim("padaria", 313)
                self.assertIn("sem causa e lição", str(bloqueio.exception))
                self.assertEqual(grava.call_count, 1)

                pendente["tempos"] = {"esperando vaga": 0, "parada": 6000, "refeita por preparo": 0}
                pendente["fatos"] = [
                    {"fato": "causa", "causa": "parada", "minutos": 100, "nota": "pausa medida"},
                    {"fato": "licao", "causa": "parada", "licao": "Registre pausa medida", "onde": "skills/testes/SKILL.md"},
                ]
                saida = io.StringIO()
                with contextlib.redirect_stdout(saida):
                    desempenho.trava_do_fim("padaria", 313)
                self.assertEqual(grava.call_count, 2)
                self.assertIn("Fechei a tarefa 312", saida.getvalue())
                self.assertEqual(grava.call_args.args[0]["fatos"][0]["causa"], "parada")
                self.assertTrue((Path(isolado) / "tarefas.jsonl").exists())


if __name__ == "__main__":
    unittest.main()
