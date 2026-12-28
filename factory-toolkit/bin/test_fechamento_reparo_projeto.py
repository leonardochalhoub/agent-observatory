#!/usr/bin/env python3
"""Reparo de lições por fechamento não pode cruzar projetos."""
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
RULE = "Regra sintética compartilhada: medir a causa antes de fechar."
ZERO = datetime.datetime(2026, 12, 1, 10, tzinfo=datetime.timezone.utc)


def hora(minutos):
    return (ZERO + datetime.timedelta(minutes=minutos)).strftime("%Y-%m-%dT%H:%M:%SZ")


class ReparoPorProjeto(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.data = self.root / "dados"
        self.factory = self.root / "factory"
        self.home = self.root / "home"
        self.tmp = self.root / "tmp"
        self.session_dir = self.home / ".claude/projects/p"  # claude-only: fixture sintética do formato público de transcript
        self.a = self.root / "padaria-a"
        self.b = self.root / "padaria-b"
        for path in (self.data, self.factory / "bin", self.factory / "skills/da-fabrica",
                     self.home, self.tmp, self.session_dir,
                     self.a / "factory", self.a / "skills/teste",
                     self.b / "factory", self.b / "skills/teste"):
            path.mkdir(parents=True, exist_ok=True)
        source = Path(os.environ.get("REPARO_DESEMPENHO_SOURCE", SOURCE))
        shutil.copy(source, self.factory / "bin/desempenho.py")
        self.script = self.factory / "bin/desempenho.py"
        (self.factory / "factories.yaml").write_text(
            f"- id: padaria-a\n  repos: [{self.a}]\n- id: padaria-b\n  repos: [{self.b}]\n")
        (self.factory / "skills/da-fabrica/SKILL.md").write_text("# factory\n")
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.home), "TMPDIR": str(self.tmp),
                    "FABRICA_DESEMPENHO_DIR": str(self.data), "PYTHONIOENCODING": "utf-8",
                    "FABRICA_VAGAS": "8", "FABRICA_VAGAS_PROJETO": "8"}
        orca = self.root / "orca"
        orca.write_text('#!/bin/sh\nprintf \'{"ok":true,"result":{"events":[]}}\'\n')
        orca.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(orca)
        self._git_init(self.a)
        self._git_init(self.b)
        for name, project in (("padaria-a", self.a), ("padaria-b", self.b)):
            (project / "skills/teste/SKILL.md").write_text(f"# {name}\n\n{RULE}\n")
            self._git_commit(project, "introduce shared synthetic rule")
            revision = self._git(project, "rev-parse", "HEAD")
            lesson = {"fato": "licao", "projeto": name, "tarefa": 73142, "hora": hora(152),
                      "licao": RULE, "onde": "anotacao.md"}
            if name == "padaria-a":
                self.append(lesson)
            else:
                self.lesson_b = lesson
            self._prepare_close(project, name, revision)

    def _git(self, project, *args):
        return subprocess.run(["git", *args], cwd=project, env=self.env,
                              check=True, capture_output=True, text=True).stdout.strip()

    def _git_init(self, project):
        self._git(project, "init", "-q")
        self._git(project, "config", "user.name", "fixture")
        self._git(project, "config", "user.email", "fixture@example.invalid")
        skill = project / "skills/teste/SKILL.md"
        skill.write_text("# initial\n")
        self._git(project, "add", "skills/teste/SKILL.md")
        self._git(project, "commit", "-qm", "initial")

    def _git_commit(self, project, message):
        self._git(project, "add", "skills/teste/SKILL.md")
        self._git(project, "commit", "-qm", message)

    def _prepare_close(self, project, name, revision):
        (project / "factory/runs.jsonl").write_text(json.dumps({
            "task_id": "T-73142", "supervisor_sessao": {"claude": "s-73142"},
            "started_at": hora(0), "ended_at": hora(150), "accepted": True,
            "verify": "SKIPPED"}) + "\n")
        self._git(project, "add", "factory/runs.jsonl")
        self._git(project, "commit", "-qm", "medidor")
        if name != "padaria-a":
            return
        self.append({"fato": "estimativa", "projeto": name, "tarefa": 73142, "hora": hora(0),
                     "quando": "antes", "pontos": 1, "previsto_min": 15, "teto_min": 30,
                     "sessao": "s-73142"},
                    {"fato": "causa", "projeto": name, "tarefa": 73142, "hora": hora(151),
                     "causa": "parada", "minutos": 110, "nota": "fixture"})
        (self.session_dir / "s-73142.jsonl").write_text(
            "".join(json.dumps({"timestamp": hora(m)}) + "\n" for m in range(0, 151, 5)))

    def append(self, *facts):
        with (self.data / "desempenho.jsonl").open("a", encoding="utf-8") as ledger:
            for fact in facts:
                ledger.write(json.dumps(fact) + "\n")

    def ledger(self):
        return [json.loads(row) for row in (self.data / "desempenho.jsonl").read_text().splitlines()]

    def comando(self, cwd, *args):
        return subprocess.run([sys.executable, str(self.script), *args], cwd=cwd,
                              env=self.env, capture_output=True, text=True, timeout=30)

    def test_numero_global_de_outro_projeto_recusa_sem_mudar_bytes(self):
        self.append({"fato": "estimativa", "projeto": "padaria-b", "tarefa": 73142,
                     "hora": hora(0), "quando": "antes", "pontos": 1, "previsto_min": 15,
                     "teto_min": 30, "sessao": "s-73142"})
        ledger = (self.data / "desempenho.jsonl").read_bytes()
        runs_a = (self.a / "factory/runs.jsonl").read_bytes()
        runs_b = (self.b / "factory/runs.jsonl").read_bytes()
        result = self.comando(self.a, "fecha", "padaria-a", "73142", "--licao", RULE, "--onde", "teste")
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("padaria-b", result.stderr + result.stdout)
        self.assertEqual((self.data / "desempenho.jsonl").read_bytes(), ledger)
        self.assertEqual((self.a / "factory/runs.jsonl").read_bytes(), runs_a)
        self.assertEqual((self.b / "factory/runs.jsonl").read_bytes(), runs_b)

    def test_licao_depois_do_fechamento_fica_pendente_sem_escrever(self):
        result = self.comando(self.a, "fecha", "padaria-a", "73142", "--licao", RULE, "--onde", "teste")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        antes_injecao = self.comando(self.a, "confere-licoes", "--listar")
        self.assertEqual(antes_injecao.returncode, 0, antes_injecao.stdout + antes_injecao.stderr)
        self.assertEqual(antes_injecao.stdout.splitlines(), [])
        # Injeta a lição B depois do fechamento A: mesmo número/regra, contexto de projeto distinto.
        self.append(self.lesson_b)
        lessons = [row for row in self.ledger() if row.get("fato") == "licao"]
        self.assertEqual(len(lessons), 3)
        repaired = next(row for row in lessons if row.get("projeto") == "padaria-a" and row.get("skill"))
        self.assertEqual(repaired["projeto"], "padaria-a")
        self.assertTrue(repaired.get("reparo_de"))
        antes_auditoria = (self.data / "desempenho.jsonl").read_bytes()
        depois_injecao = self.comando(self.a, "confere-licoes", "--listar")
        self.assertEqual(depois_injecao.returncode, 0, depois_injecao.stdout + depois_injecao.stderr)
        pendente = next(row for row in lessons if row.get("fato") == "licao" and row.get("projeto") == "padaria-b")
        self.assertEqual(pendente, self.lesson_b)
        identidade_b = hashlib.sha256(json.dumps(self.lesson_b, sort_keys=True, ensure_ascii=False,
                                                 separators=(",", ":")).encode()).hexdigest()
        self.assertEqual(depois_injecao.stdout.splitlines(), [identidade_b])
        audit = self.comando(self.a, "confere-licoes")
        self.assertEqual(audit.returncode, 1, audit.stdout + audit.stderr)
        self.assertRegex(audit.stdout, r"lições sem evidência[: ]+1")
        self.assertFalse(any(row.get("projeto") == "padaria-b" and row.get("skill") for row in lessons))
        self.assertEqual((self.data / "desempenho.jsonl").read_bytes(), antes_auditoria)


if __name__ == "__main__":
    unittest.main()
