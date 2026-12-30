#!/usr/bin/env python3
"""Prova comportamental: evento medido não deve liberar sem evidência Git de skill."""
import json
from pathlib import Path

from test_folha_retomada_evento import EventoDaRetomada
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class LicaoEventoSkill(EventoDaRetomada):
    # Reutiliza somente a preparação isolada da retomada; os testes dela não são esta prova.
    test_fim_com_atraso_exige_licao_e_cli_libera = None
    test_fim_sem_incidente_fecha_sem_licao = None
    test_pausa_abaixo_da_previsao_consulta_orca_e_exige_licao = None
    test_licao_de_outro_projeto_nao_libera_evento = None
    test_segunda_pausa_exige_licao_nova_pela_cli = None
    test_causa_e_regra_corretas_liberam_sem_executor_e_retry_nao_duplica = None
    test_comando_oficial_registra_regra_na_recusa_e_libera_com_saldo = None
    test_fundo_nao_inicia_comando_sem_licao = None
    test_outra_causa_nao_libera = None
    test_pausa_orca_encerrada_abaixo_do_previsto_exige_licao = None
    test_sem_licao_bloqueia_com_mensagem_da_trava = None

    def ledger_evento(self):
        registro = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        if not registro.exists():
            return []
        return [json.loads(linha) for linha in registro.read_text().splitlines()]

    REGRA = "Registrar a pausa medida antes de retomar"

    def instala_skill_com_regra_commitada(self):
        skill = self.d / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text(f"# Skill de fixture\n\nRegra: {self.REGRA}.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-q", "-m", "adicionar regra de skill")
        return self.git("rev-parse", "HEAD")

    def fato_evento(self, tarefa, inicio):
        return [f for f in self.ledger_evento() if f.get("fato") == "licao_especialista"
                and f.get("tarefa") == tarefa and f.get("inicio") == inicio]

    def test_sem_onde_cli_recusa_sem_gravar(self):
        tarefa, inicio = self.abrir_evento_medido()
        pendente = self.run_folha("preflight", "spec.md")
        self.assertEqual(pendente.returncode, 1, pendente.stdout + pendente.stderr)
        self.assertIn("LIÇÃO PENDENTE causa=parada", pendente.stdout)

        resultado = self.run_folha("licao", "spec.md", "--causa", "parada",
                                   "--regra", self.REGRA)
        self.assertNotEqual(resultado.returncode, 0, resultado.stdout + resultado.stderr)
        self.assertEqual(self.fato_evento(tarefa, inicio), [], self.ledger_evento())

    def test_skill_commitada_prova_regra_e_retry_nao_duplica(self):
        tarefa, inicio = self.abrir_evento_medido()
        revision = self.instala_skill_com_regra_commitada()
        resultado = self.run_folha("licao", "spec.md", "--causa", "parada",
                                   "--regra", self.REGRA,
                                   "--onde", "teste")
        self.assertEqual(resultado.returncode, 0, resultado.stdout + resultado.stderr)
        fatos = self.fato_evento(tarefa, inicio)
        self.assertEqual(len(fatos), 1, self.ledger_evento())
        fato = fatos[0]
        self.assertEqual(fato.get("causa"), "parada")
        self.assertEqual(fato.get("skill"), "teste")
        self.assertEqual(fato.get("revisao_skill"), revision)
        self.assertEqual(fato.get("regra"), f"Regra: {self.REGRA}.")

        retry = self.run_folha("licao", "spec.md", "--causa", "parada",
                               "--regra", self.REGRA, "--onde", "teste")
        self.assertEqual(retry.returncode, 0, retry.stdout + retry.stderr)
        self.assertEqual(self.fato_evento(tarefa, inicio), [fato], self.ledger_evento())
        preflight = self.run_folha("preflight", "spec.md")
        self.assertEqual(preflight.returncode, 0, preflight.stdout + preflight.stderr)
        self.assertIn("saldo remanescente: 15 min", preflight.stdout)

    def test_regra_ausente_recusa_sem_gravar_com_explicacao(self):
        tarefa, inicio = self.abrir_evento_medido()
        skill = self.d / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text("# Skill de fixture\n\nRegra: registrar outra coisa.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-q", "-m", "adicionar skill sem a regra pedida")

        resultado = self.run_folha("licao", "spec.md", "--causa", "parada",
                                   "--regra", self.REGRA, "--onde", "teste")
        self.assertNotEqual(resultado.returncode, 0, resultado.stdout + resultado.stderr)
        self.assertIn("falta a regra", resultado.stdout + resultado.stderr)
        self.assertEqual(self.fato_evento(tarefa, inicio), [], self.ledger_evento())

    def test_arquivo_avulso_recusa_sem_gravar_com_explicacao(self):
        tarefa, inicio = self.abrir_evento_medido()
        (self.d / "regra.md").write_text(f"# Regra\n\n{self.REGRA}.\n")

        resultado = self.run_folha("licao", "spec.md", "--causa", "parada",
                                   "--regra", self.REGRA, "--onde", "regra.md")
        self.assertNotEqual(resultado.returncode, 0, resultado.stdout + resultado.stderr)
        self.assertIn("arquivo avulso não vale", resultado.stdout + resultado.stderr)
        self.assertEqual(self.fato_evento(tarefa, inicio), [], self.ledger_evento())


# unittest's module loader would otherwise run tests from the imported helper class too.
del EventoDaRetomada

if __name__ == "__main__":
    import unittest
    unittest.main()
