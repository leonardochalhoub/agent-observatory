#!/usr/bin/env python3
"""Contrato sintético para reparar lições antigas por identidade e evidência Git."""
import datetime
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SOURCE = Path(__file__).resolve().with_name("desempenho.py")
ZERO = datetime.datetime(2026, 12, 1, 10, tzinfo=datetime.timezone.utc)
RULE_A = "Regra sintética alfa: verificar o estado antes de fechar."
RULE_B = "Regra sintética beta: registrar o resultado observado."


def hora(minutos):
    return (ZERO + datetime.timedelta(minutes=minutos)).strftime("%Y-%m-%dT%H:%M:%SZ")


class ReparaLicoes(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.t = Path(temp.name)
        self.data = self.t / "ledger"
        self.project = self.t / "projeto"
        self.factory = self.t / "factory"
        self.home = self.t / "home"
        self.tmp = self.t / "tmp"
        for path in (self.data, self.project / "skills/alfa", self.project / "skills/beta",
                     self.factory / "bin", self.home, self.tmp):
            path.mkdir(parents=True, exist_ok=True)
        shutil.copy(SOURCE, self.factory / "bin/desempenho.py")
        self.script = self.factory / "bin/desempenho.py"
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.home), "TMPDIR": str(self.tmp),
                    "FABRICA_DESEMPENHO_DIR": str(self.data), "PYTHONIOENCODING": "utf-8"}
        self.git("init", "-q")
        self.git("config", "user.name", "fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        (self.project / "skills/alfa/SKILL.md").write_text("# Alfa\n")
        (self.project / "skills/beta/SKILL.md").write_text("# Beta\n")
        self.git("add", ".")
        self.git("commit", "-qm", "skills iniciais")

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=self.project, env=self.env,
                              check=True, capture_output=True, text=True).stdout.strip()

    def comando(self, *args):
        return subprocess.run([sys.executable, str(self.script), *args], cwd=self.project,
                              env=self.env, capture_output=True, text=True, timeout=30)

    def append(self, *facts):
        with (self.data / "desempenho.jsonl").open("ab") as f:
            for fact in facts:
                f.write((json.dumps(fact, ensure_ascii=False, separators=(",", ":")) + "\n").encode())

    def ledger_bytes(self):
        path = self.data / "desempenho.jsonl"
        return path.read_bytes() if path.exists() else b""

    def introduce(self, skill, rule, indexed=False):
        skill_path = self.project / f"skills/{skill}/SKILL.md"
        if indexed:
            doc = self.project / f"skills/{skill}/procedimento.md"
            doc.write_text(rule + "\n")
            skill_path.write_text(f"# {skill}\n\nVer também: [procedimento](procedimento.md)\n")
            self.git("add", str(skill_path.relative_to(self.project)), str(doc.relative_to(self.project)))
        else:
            skill_path.write_text(f"# {skill}\n\n{rule}\n")
            self.git("add", str(skill_path.relative_to(self.project)))
        self.git("commit", "-qm", "introduzir regra sintética")
        return self.git("rev-parse", "HEAD")

    def test_listar_exibe_hash_canonico_sem_texto_privado(self):
        fact = {"fato": "licao", "projeto": "fixture", "tarefa": 19, "hora": hora(1),
                "licao": "PRIVADO_FIXTURE_NAO_EXIBIR", "onde": "arquivo-secreto"}
        self.append(fact)
        result = self.comando("confere-licoes", "--listar")
        identity = hashlib.sha256(json.dumps(fact, sort_keys=True, ensure_ascii=False,
                                             separators=(",", ":")).encode()).hexdigest()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(identity, result.stdout)
        self.assertNotIn("PRIVADO_FIXTURE_NAO_EXIBIR", result.stdout)
        self.assertNotIn("arquivo-secreto", result.stdout)

    def test_reparo_exato_inclui_linha_sem_tarefa_e_preserva_bytes(self):
        first = {"fato": "licao", "projeto": "fixture", "tarefa": 19, "hora": hora(1),
                 "licao": "privado um", "onde": "antigo"}
        second = {"fato": "licao", "projeto": "fixture", "hora": hora(1),
                  "licao": "privado dois", "onde": "antigo"}
        third = {"fato": "licao", "projeto": "fixture", "tarefa": 19, "hora": hora(1),
                 "licao": "privado tres", "onde": "antigo"}
        self.append(first, second, third)
        before = self.ledger_bytes()
        listed = self.comando("confere-licoes", "--listar")
        ids = [line for line in listed.stdout.splitlines() if len(line.strip()) == 64]
        self.assertEqual(len(ids), 3, listed.stdout + listed.stderr)
        expected = [hashlib.sha256(json.dumps(fact, sort_keys=True, ensure_ascii=False,
                                               separators=(",", ":")).encode()).hexdigest()
                    for fact in (first, second, third)]
        self.assertEqual(ids, expected)
        revision = self.introduce("alfa", RULE_A, indexed=True)
        repaired = self.comando("repara-licao", ids[1], "--onde", "alfa", "--regra", RULE_A)
        self.assertEqual(repaired.returncode, 0, repaired.stdout + repaired.stderr)
        after = self.ledger_bytes()
        self.assertTrue(after.startswith(before))
        # A revisão aparece na evidência acrescentada ao fato sem tarefa.
        appended = [json.loads(line) for line in after[len(before):].splitlines()]
        self.assertTrue(any(row.get("revisao_skill") == revision for row in appended))
        after_list = self.comando("confere-licoes", "--listar")
        self.assertEqual(after_list.returncode, 0, after_list.stdout + after_list.stderr)
        self.assertNotIn(ids[1], after_list.stdout)
        self.assertIn(ids[0], after_list.stdout)
        self.assertIn(ids[2], after_list.stdout)
        again = self.comando("repara-licao", ids[1], "--onde", "alfa", "--regra", RULE_A)
        self.assertEqual(again.returncode, 0, again.stdout + again.stderr)
        self.assertEqual(self.ledger_bytes(), after)
        audit = self.comando("confere-licoes")
        self.assertEqual(audit.returncode, 1, audit.stdout + audit.stderr)
        self.assertIn(revision, after.decode())
        audit_list = self.comando("confere-licoes", "--listar")
        self.assertIn(ids[0], audit_list.stdout)
        self.assertIn(ids[2], audit_list.stdout)

    def test_conferencia_exige_revisao_e_regra_real_do_fato(self):
        fact = {"fato": "licao", "projeto": "fixture", "tarefa": 20,
                "licao": "privado fixture", "onde": "antigo"}
        self.append(fact)
        before = self.ledger_bytes()
        identity = hashlib.sha256(json.dumps(fact, sort_keys=True, ensure_ascii=False,
                                             separators=(",", ":")).encode()).hexdigest()
        no_rule = self.comando("repara-licao", identity, "--onde", "alfa", "--regra", RULE_A)
        self.assertNotEqual(no_rule.returncode, 0)
        self.assertEqual(self.ledger_bytes(), before)
        other_revision = self.introduce("beta", RULE_B)
        wrong_fact = self.comando("repara-licao", "f" * 64, "--onde", "beta", "--regra", RULE_B)
        self.assertNotEqual(wrong_fact.returncode, 0)
        self.assertEqual(self.ledger_bytes(), before)
        # Evidência adulterada aponta a regra de outro fato; conferência falha e é read-only.
        tampered = dict(fact, skill="beta", regra=RULE_B, revisao_skill=other_revision)
        self.append(tampered)
        invalid_before_audit = self.ledger_bytes()
        audit = self.comando("confere-licoes")
        self.assertNotEqual(audit.returncode, 0, audit.stdout + audit.stderr)
        self.assertEqual(self.ledger_bytes(), invalid_before_audit)

    def test_fechamento_legado_continua_disponivel(self):
        result = self.comando("fecha", "fixture", "999")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.ledger_bytes(), b"")


if __name__ == "__main__":
    unittest.main()
