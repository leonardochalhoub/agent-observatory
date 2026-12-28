#!/usr/bin/env python3
"""Regressões da auditoria geral de lições, com dados isolados."""
import hashlib
import importlib.util
import json
import unittest
from pathlib import Path

FIXTURE_PATH = Path(__file__).resolve().with_name("test_licao_evidencia_skill.py")
spec = importlib.util.spec_from_file_location("test_licao_evidencia_skill", FIXTURE_PATH)
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)


class AuditoriaGeral(unittest.TestCase):
    git = fixture.EvidenciaSkill.git
    comando = fixture.EvidenciaSkill.comando
    append = fixture.EvidenciaSkill.append
    caso = fixture.EvidenciaSkill.caso

    def setUp(self):
        fixture.EvidenciaSkill.setUp(self)

    def append_licoes(self, *facts):
        path = self.data / "licoes.jsonl"
        with path.open("a") as stream:
            for fact in facts:
                stream.write(json.dumps(fact) + "\n")

    def identidade(self, **changes):
        fact = {"fato": "licao_especialista", "projeto": "padaria", "tarefa": 368,
                "inicio": fixture.hora(0), "id": hashlib.sha1("falha medida|RegistraracausamedidanoprocedimentodaFactory".encode()).hexdigest()[:8],
                "papel": "worker", "especialista": "teste",
                "regra": "Registrar a causa medida no procedimento da Factory",
                "causa": "falha medida", "hora": "2026-12-01T12:31:00Z"}
        fact.update(changes)
        return fact

    def instalar_prova(self):
        skill = self.project / "skills/teste/SKILL.md"
        regra = "Registrar a causa medida no procedimento da Factory"
        skill.write_text("# Skill de teste\n\nRegra: " + regra + ".\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-qm", "incorporar regra comprovada")
        revision = self.git("rev-parse", "HEAD")
        fechada = self.comando("fecha", "padaria", "368", "--licao", regra, "--onde", "teste")
        self.assertEqual(fechada.returncode, 0, fechada.stdout + fechada.stderr)
        return revision

    def test_auditoria_geral_considera_os_dois_ledgers_e_preserva_reparo_default(self):
        self.instalar_prova()
        # F29 permanece sem vínculo de evidência; a prova válida foi criada pela CLI.
        self.append_licoes(self.identidade())
        desempenho = (self.data / "desempenho.jsonl").read_bytes()
        licoes = (self.data / "licoes.jsonl").read_bytes()
        geral = self.comando("confere-licoes", "--geral")
        self.assertEqual(geral.returncode, 1, geral.stdout + geral.stderr)
        self.assertRegex(geral.stdout, r"lições: 2")
        self.assertRegex(geral.stdout, r"lições sem evidência: 1")
        self.assertEqual((self.data / "desempenho.jsonl").read_bytes(), desempenho)
        self.assertEqual((self.data / "licoes.jsonl").read_bytes(), licoes)
        reparo = self.comando("confere-licoes")
        self.assertEqual(reparo.returncode, 0, reparo.stdout + reparo.stderr)

    def test_prova_git_exata_libera_apenas_identidade_canonica(self):
        revision = self.instalar_prova()
        # Use a regra que `fecha` gravou depois de validá-la contra o commit da skill.
        fechada = next(json.loads(row) for row in (self.data / "desempenho.jsonl").read_text().splitlines()
                       if json.loads(row).get("fato") == "licao")
        local = self.identidade()
        evidencia = {"fato": "licao_evidencia", "projeto": local["projeto"], "tarefa": local["tarefa"],
                     "inicio": local["inicio"], "id": local["id"], "skill": "teste",
                     "onde": "skills/teste/SKILL.md", "regra": fechada["regra"],
                     "revisao_skill": revision}
        divergente_projeto = self.identidade(projeto="outro-projeto")
        divergente_tempo = self.identidade(inicio=fixture.hora(5))
        self.append_licoes(local, evidencia, divergente_projeto, divergente_tempo)
        result = self.comando("confere-licoes", "--geral")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertRegex(result.stdout, r"lições: 4")
        self.assertRegex(result.stdout, r"lições sem evidência: 2")
        listed = self.comando("confere-licoes", "--geral", "--listar")
        self.assertEqual(listed.returncode, 0, listed.stdout + listed.stderr)
        self.assertEqual(len(listed.stdout.splitlines()), 2)
        expected = {hashlib.sha256(json.dumps(row, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
                    for row in (divergente_projeto, divergente_tempo)}
        self.assertEqual(set(listed.stdout.splitlines()), expected)



if __name__ == "__main__":
    unittest.main()
