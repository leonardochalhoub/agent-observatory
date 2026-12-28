"""Provas protegidas do fechamento quando há causa medida."""
import unittest

from test_desempenho_fecha import Caso


class FechamentoComLicaoDeIncidente(Caso):
    def test_sem_licao_bloqueia_vaga_medida_com_pausa_presente(self):
        self.caso()
        medida = self.compara()
        self.assertIn("esperando vaga 10 min", medida)
        self.assertIn("em pausa no item 90 min", medida)
        erro = self.fecha("--causa", "vaga", "--minutos", "10", "--nota", "espera medida",
                          "--sem-licao", "caso único", rc=1)
        self.assertIn("evento medido exige lição", erro.lower())
        self.assertEqual(self.fechada(), {})

    def test_parada_medida_sob_previsao_pede_licao_com_saldo(self):
        self.fato(previsto_min=15)
        self.registro(0, 5, 10)
        self.orca((2, "waiting"), (5, "in_progress"))
        medida = self.compara()
        self.assertIn("real 10 min", medida)
        self.assertIn("em pausa no item 3 min", medida)
        erro = self.fecha("--causa", "parada", "--minutos", "3", "--nota", "pausa medida",
                          "--sem-licao", "caso único", rc=1)
        self.assertIn("evento medido exige lição", erro.lower())
        self.assertEqual(self.fechada(), {})
        out = self.fecha("--causa", "parada", "--minutos", "3", "--nota", "pausa medida",
                         "--licao", "Registre a pausa medida antes de fechar", "--onde", "skills/testes/SKILL.md")
        self.assertIn("FECHADA: tarefa 312", out)
        self.assertEqual(self.fechada()["causas"]["parada"], 3)

    def test_tarefa_sem_evento_e_sem_atraso_fecha_sem_licao(self):
        self.fato(previsto_min=15)
        self.registro(0, 5, 10)
        self.orca()
        out = self.fecha()
        self.assertIn("FECHADA: tarefa 312", out)
        self.assertEqual(self.fechada()["causas"], {})


if __name__ == "__main__":
    unittest.main()
