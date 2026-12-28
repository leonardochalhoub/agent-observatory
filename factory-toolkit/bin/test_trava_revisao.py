"""A sessão que só gravou --revisao tem relógio: o preflight a deixa começar (T-20261225-conferir-revisao).

Reusa o cenário de test_trava_da_estimativa.py sem rodar de novo os testes dele."""
import sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_trava_da_estimativa as te  # noqa: E402 (o módulo, não a classe)


class TestSoRevisao(te.Trava):
    locals().update({n: None for n in dir(te.Trava) if n.startswith("test_")})  # só o cenário, sem os testes

    def test_sessao_que_so_gravou_revisao_comeca_no_relogio_dela(self):
        self.fato(minutos=90, sessao="s-9", orca="o-9")  # outra sessão estimou
        self.fato("revisao", minutos=5)
        self.assertNotIn("a tarefa 312", self.pre())

    def test_revisao_feita_depois_de_outra_tarefa_passa_a_valer(self):
        self.fato(minutos=90, tarefa=300)
        self.fato(minutos=90, sessao="s-9", orca="o-9")
        self.fato("revisao", minutos=31)
        self.assertIn("a tarefa 312 chegou ao teto", self.pre(rc=1))

    def test_revisao_de_outra_sessao_nao_vale(self):
        self.fato("revisao", sessao="s-9", orca="o-9")
        self.assertIn("não tem estimativa", self.pre(rc=1))
        self.fato("revisao", minutos=5)  # a desta sessão destrava
        self.pre()


if __name__ == "__main__":
    unittest.main()
