"""Limita o gancho Claude às raízes configuradas no lançamento."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HOOK = Path(__file__).with_name("trava_worker_comando.py")


class ProjectScope(unittest.TestCase):
    def test_only_refuses_inside_configured_root(self):
        with tempfile.TemporaryDirectory() as temporary:
            project = Path(temporary) / "project"
            command = (
                "orca orchestration worker-start --model opus --effort high "
                "--spec 'Papel: worker Example | example.'"
            )
            for cwd, expected in (
                (project / "new-worktree", "deny"),
                (project.with_name("project-other"), None),
            ):
                with self.subTest(cwd=cwd):
                    event = {
                        "cwd": str(cwd),
                        "tool_name": "Bash",
                        "tool_input": {"command": command},
                    }
                    result = subprocess.run(
                        [sys.executable, "-I", str(HOOK), str(project)],
                        input=json.dumps(event), text=True, capture_output=True,
                        check=True, timeout=5,
                    )
                    decision = json.loads(result.stdout or "{}").get("hookSpecificOutput", {})
                    self.assertEqual(decision.get("permissionDecision"), expected)


if __name__ == "__main__":
    unittest.main()
