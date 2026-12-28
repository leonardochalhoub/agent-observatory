"""Regressão: a linha canônica da skill não pode contornar o teto da regra."""
from pathlib import Path

from test_licao_evento_skill import LicaoEventoSkill


class RegraCanonicaDoEvento(LicaoEventoSkill):
    test_sem_onde_cli_recusa_sem_gravar = None
    test_skill_commitada_prova_regra_e_retry_nao_duplica = None
    test_regra_ausente_recusa_sem_gravar_com_explicacao = None
    test_arquivo_avulso_recusa_sem_gravar_com_explicacao = None

    def test_regra_canonica_acima_do_teto_recusa_sem_gravar_e_regra_curta_libera(self):
        tarefa, inicio = self.abrir_evento_medido()
        skill = self.d / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        longa = self.REGRA + " " + ("Contexto versionado adicional da evidência observada. " * 8)
        skill.write_text(f"# Skill de fixture\n\nRegra: {longa}.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-q", "-m", "adicionar regra canônica longa")
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        antes = ledger.read_bytes() if ledger.exists() else b""

        resultado = self.run_folha("licao", "spec.md", "--causa", "parada",
                                   "--regra", self.REGRA, "--onde", "teste")
        self.assertNotEqual(resultado.returncode, 0, resultado.stdout + resultado.stderr)
        self.assertIn("240", resultado.stdout + resultado.stderr)
        self.assertEqual(ledger.read_bytes() if ledger.exists() else b"", antes)
        self.assertEqual(self.fato_evento(tarefa, inicio), [])

        skill.write_text(f"# Skill de fixture\n\nRegra: {self.REGRA}.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-q", "-m", "encurtar regra canônica")
        liberada = self.run_folha("licao", "spec.md", "--causa", "parada",
                                  "--regra", self.REGRA, "--onde", "teste")
        self.assertEqual(liberada.returncode, 0, liberada.stdout + liberada.stderr)
        fatos = self.fato_evento(tarefa, inicio)
        self.assertEqual(len(fatos), 1, self.ledger_evento())
        self.assertEqual(fatos[0].get("regra"), f"Regra: {self.REGRA}.")
        self.assertEqual(self.run_folha("preflight", "spec.md").returncode, 0)
