"""Contrato para a trava de escopo multi-motor (implementada pelo laço)."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GATE = ROOT / "bin" / "check_motor_scope.py"


class MotorScopeContract(unittest.TestCase):
    def run_gate(self, files, changed=None):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, body in files.items():
                p = root / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(body, encoding="utf-8")
            return subprocess.run(
                [sys.executable, str(GATE), "--root", str(root), "--files", *files,
                 "--changed", *(changed if changed is not None else list(files))],
                text=True, capture_output=True, check=False,
            )

    def test_claude_only_reader_is_rejected(self):
        result = self.run_gate({"bin/new_reader.py": 'ROOT = "~/.claude/projects"\n'})
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_other_motor_reader_is_accepted(self):
        result = self.run_gate({"bin/reader.py": 'ROOTS = ["~/.claude/projects", "~/.codex/sessions"]\n'})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_explicit_reason_is_accepted(self):
        result = self.run_gate({"bin/reader.py": 'ROOT = "~/.claude/projects"  # claude-only: legacy export format\n'})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_non_reader_text_is_not_a_false_positive(self):
        result = self.run_gate({"bin/docs.py": 'message = "Claude projects are discussed here"\n'})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_unchanged_legacy_is_accepted(self):
        result = self.run_gate({"bin/legacy.py": 'ROOT = "~/.claude/projects"\n'}, changed=[])
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_normal_factory_test_entrypoint(self):
        self.assertTrue(GATE.exists(), "laço precisa entregar bin/check_motor_scope.py")

    def test_gate_checks_real_factory_diff(self):
        changed = set()
        commands = [
            ["git", "diff", "--name-only", "--diff-filter=ACMRT", "origin/main...HEAD"],
            ["git", "diff", "--cached", "--name-only", "--diff-filter=ACMRT"],
            ["git", "diff", "--name-only", "--diff-filter=ACMRT"],
            ["git", "ls-files", "--others", "--exclude-standard"],
        ]
        for command in commands:
            output = subprocess.run(command, cwd=ROOT, text=True,
                                    capture_output=True, check=True).stdout.splitlines()
            changed.update(p for p in output if p.endswith(".py"))
        changed = sorted(changed)
        result = subprocess.run(
            [sys.executable, str(GATE), "--root", str(ROOT), "--files", *changed,
             "--changed", *changed], cwd=ROOT, text=True, capture_output=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
