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
    def decisão(self, tool, command, role="worker", registration=None):
        event={"tool_name":tool,"tool_input":{"command":command},"cwd":str(self.d),"role":role}
        if registration is not None: event["target_registration"] = registration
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

    def test_claude_model_sem_print_usa_registro_alvo_nao_p_flag(self):
        for command in ("claude --model opus --agent agentspec:python:code-reviewer", "/opt/claude/bin/claude --model=sonnet --agent agentspec:python:code-reviewer"):
            with self.subTest(command=command):
                out=self.decisão("Bash",command,registration={"kind":"worker","source":"factory-dispatch","trusted":True})
                self.assertEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)

    def test_claude_worker_model_and_effort_defaults_fail_closed(self):
        for command in ("claude --agent agentspec:python:code-reviewer", "claude --model gpt-6-luna --agent agentspec:python:code-reviewer", "claude --model haiku --effort low --agent agentspec:python:code-reviewer"):
            with self.subTest(command=command):
                out=self.decisão("Bash",command,registration={"kind":"worker","source":"factory-dispatch","trusted":True})
                self.assertEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)
                self.assertIn("worker",out.get("hookSpecificOutput", {}).get("permissionDecisionReason","").lower())

    def test_supervisor_launching_worker_still_checks_target_model(self):
        # O papel de quem chama não converte o worker em Supervisor.
        out=self.decisão("Bash","/usr/bin/orca-ide orchestration worker-start --model opus --effort high --spec 'Papel: worker Rui | agentspec:python:code-reviewer'",role="supervisor")
        self.assertEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)

    def test_worker_start_spec_file_task_and_terminal_arguments_are_classified(self):
        specfile=self.d/"worker.md"; specfile.write_text("Papel: worker Rui | agentspec:python:code-reviewer\n")
        commands=(
            f"orca-ide orchestration worker-start --spec-file {specfile} --terminal term-1 --model opus --effort high",
            "orca-ide orchestration worker-start --task task-7 --terminal term-1 --model opus --effort high",
            "orca-ide orchestration worker-start --spec 'Papel: worker Rui | agentspec:python:code-reviewer' --terminal term-1 --model gpt-6-luna",
        )
        for command in commands:
            with self.subTest(command=command):
                out=self.decisão("Bash",command,registration={"kind":"worker","source":"factory-dispatch","trusted":True})
                self.assertEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)

    def test_target_registration_for_supervisor_is_not_worker(self):
        out=self.decisão("Bash","claude --model opus --agent supervisor-tool",registration={"kind":"supervisor","source":"factory-dispatch","trusted":True})
        self.assertNotEqual(out.get("hookSpecificOutput", {}).get("permissionDecision"),"deny",out)

if __name__ == "__main__": unittest.main()
