"""Contrato de pre-exec para 358. Recebe eventos fake; jamais executa provedor."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOOK = ROOT / "bin/trava_worker_comando.py"

class Gate(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory(); self.addCleanup(self.t.cleanup)
        self.d = Path(self.t.name); self.log = self.d / "provider.log"
        fake = self.d / "fake-cli"
        fake.write_text(f'#!/bin/sh\nprintf "%s\\n" "$*" >> "{self.log}"\n')
        fake.chmod(0o755)
    def decisão(self, tool, command, role="worker"):
        event={"tool_name":tool,"tool_input":{"command":command},"cwd":str(self.d),"role":role}
        r=subprocess.run([sys.executable,"-I",str(HOOK)],input=json.dumps(event),text=True,capture_output=True,timeout=5)
        self.assertEqual(r.returncode,0,r.stderr)
        return json.loads(r.stdout) if r.stdout.strip() else {}
    def denied(self, tool, command):
        out=self.decisão(tool,command)
        self.assertNotIn("decision", out)
        specific=out.get("hookSpecificOutput", {})
        self.assertEqual(specific.get("permissionDecision"),"deny",out)
        self.assertTrue(specific.get("permissionDecisionReason"))
        self.assertFalse(self.log.exists(),"provider/worker must not start")
    def test_worker_start_forbidden_models_direct_and_absolute(self):
        for exe in ("orca", "/usr/local/bin/orca"):
            for model in ("opus","claude-opus-5-5"):
                with self.subTest(exe=exe,model=model): self.denied("Bash",f"{exe} orchestration worker-start --agent agentspec:python:code-reviewer --model {model} --effort high --spec 'Papel: worker Rui | agentspec:python:code-reviewer' --worktree current")
    def test_claude_cli_absolute_path_and_compound_command(self):
        for command in ("claude -p --model opus --agent code-reviewer x", "/opt/claude/bin/claude --print --model sonnet --agent code-reviewer x", "echo ok && /opt/claude/bin/claude -p --model opus x"):
            with self.subTest(command=command): self.denied("Bash",command)
    def test_sonnet_worker_so_de_low_ate_high(self):
        for model in ("sonnet","claude-sonnet-5-5","claude-sonnet-5-6"):
            for effort in ("low","medium","high"):
                out=self.decisão("Bash",f"orca orchestration worker-start --agent agentspec:python:code-reviewer --model {model} --effort {effort} --spec 'Papel: worker Rui | agentspec:python:code-reviewer'")
                self.assertNotEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)
            for effort in ("xhigh","max"):
                with self.subTest(model=model, effort=effort):
                    self.denied("Bash",f"orca orchestration worker-start --agent agentspec:python:code-reviewer --model {model} --effort {effort} --spec 'Papel: worker Rui | agentspec:python:code-reviewer'")
    def test_worker_without_catalog_specialist_is_denied(self):
        self.denied("Bash","orca orchestration worker-start --model gpt-6-luna --effort high --spec 'Papel: worker Rui | fazer tarefa'")
    def test_allowed_worker_matrix(self):
        for model in ("gpt-6-luna","haiku","claude-haiku-5-5"):
            for effort in ("high","xhigh","max"):
                out=self.decisão("Bash",f"orca orchestration worker-start --agent agentspec:python:code-reviewer --model {model} --effort {effort} --spec 'Papel: worker Rui | agentspec:python:code-reviewer'")
                self.assertNotEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)
    def test_does_not_flag_unrelated_words_or_non_worker_roles(self):
        for command,role in (("echo 'claude --model opus'", "worker"),("/opt/claude/bin/claude -p --model opus 'Papel: Designer'", "designer"),("echo worker-start", "supervisor")):
            out=self.decisão("Bash",command,role)
            self.assertNotEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)

if __name__ == "__main__": unittest.main()
