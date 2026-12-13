"""Evals da trava de contexto. Só stdlib: python -m unittest discover -s tests"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "hooks" / "context_guard.py"


def call(total, mid, **extra):
    """Linha de resposta do modelo cujo contexto soma `total`."""
    usage = {"input_tokens": 7, "cache_read_input_tokens": total - 1007,
             "cache_creation_input_tokens": 1000, "output_tokens": 50000}
    return {"type": "assistant", "isSidechain": False,
            "message": {"id": mid, "model": "claude-x", "usage": usage}, **extra}


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)

    def transcript(self, *lines, name="s.jsonl"):
        path = self.dir / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("".join((l if isinstance(l, str) else json.dumps(l)) + "\n" for l in lines))
        return path

    def run_script(self, *args, stdin=""):
        return subprocess.run([sys.executable, "-I", str(SCRIPT), *args], input=stdin,
                              capture_output=True, text=True, timeout=20)


class Measure(Base):
    def measured(self, *lines):
        r = self.run_script(str(self.transcript(*lines)))
        self.assertEqual(r.returncode, 0, r.stderr)
        return int(r.stdout)

    def test_sums_last_call_without_output(self):
        self.assertEqual(self.measured(call(90000, "a"), {"type": "user"}, call(120000, "b")), 120000)

    def test_ignores_sidechain_synthetic_and_broken_lines(self):
        synthetic = call(1007, "c")
        synthetic["message"]["model"] = "<synthetic>"
        self.assertEqual(self.measured(call(130000, "a"), call(999000, "b", isSidechain=True),
                                       synthetic, "{quebrado", "[1]", ""), 130000)

    def test_compaction_resets_to_post_tokens(self):
        boundary = {"type": "system", "subtype": "compact_boundary",
                    "compactMetadata": {"preTokens": 276000, "postTokens": 24000}}
        self.assertEqual(self.measured(call(276000, "a"), boundary), 24000)

    def test_huge_lines_and_multibyte(self):
        noise = {"type": "attachment", "text": "ção" * 200000}
        self.assertEqual(self.measured(noise, call(150000, "a"), noise), 150000)

    def test_partial_or_bad_usage_is_not_a_measurement(self):
        for usage in ({}, {"input_tokens": 5}, None, "x",
                      {"input_tokens": "1", "cache_read_input_tokens": 2, "cache_creation_input_tokens": 3},
                      {"input_tokens": 0, "cache_read_input_tokens": 0, "cache_creation_input_tokens": 0}):
            bad = call(1007, "z")
            bad["message"]["usage"] = usage
            self.assertEqual(self.measured(call(210000, "a"), bad), 210000, usage)

    def test_compaction_without_post_tokens_is_unmeasurable(self):
        boundary = {"type": "system", "subtype": "compact_boundary", "compactMetadata": {}}
        r = self.run_script(str(self.transcript(call(276000, "a"), boundary)))
        self.assertEqual((r.returncode, r.stdout), (1, ""))

    def test_unmeasurable_exits_1_silently(self):
        for path in (self.dir / "nao-existe.jsonl", self.transcript({"type": "user"})):
            r = self.run_script(str(path))
            self.assertEqual((r.returncode, r.stdout), (1, ""))


class Hook(Base):
    def hook(self, total, event="PreToolUse", tool="Read", tool_input=None, prev=None, **extra):
        lines = [call(prev if prev is not None else total, "p"), call(total, "q")]
        payload = {"hook_event_name": event, "transcript_path": str(self.transcript(*lines)),
                   "tool_name": tool, "tool_input": tool_input or {}, **extra}
        return self.send(json.dumps(payload))

    def send(self, stdin):
        r = self.run_script("--hook", stdin=stdin)
        self.assertEqual(r.returncode, 0, r.stderr)
        if not r.stdout.strip():
            return {}
        out = json.loads(r.stdout)["hookSpecificOutput"]
        self.assertNotEqual(out.get("permissionDecision"), "allow")
        return out

    def bash(self, command, total=210000):
        return self.hook(total, tool="Bash", tool_input={"command": command})

    def test_below_warn_is_silent(self):
        self.assertEqual(self.hook(159999, tool="Agent"), {})
        self.assertEqual(self.hook(159999, event="UserPromptSubmit"), {})

    def test_warns_from_160k_without_blocking(self):
        out = self.hook(160000, tool="Agent", prev=150000)
        self.assertNotIn("permissionDecision", out)
        self.assertIn("HANDOFF", out["additionalContext"])
        self.assertIn("160k", out["additionalContext"])

    def test_warning_repeats_only_every_10k(self):
        self.assertEqual(self.hook(168000, prev=163000), {})
        self.assertIn("additionalContext", self.hook(171000, prev=168000))

    def test_prompt_submit_warns_and_never_blocks(self):
        for total in (165000, 260000):
            out = self.hook(total, event="UserPromptSubmit")
            self.assertEqual(out["hookEventName"], "UserPromptSubmit")
            self.assertIn("additionalContext", out)
            self.assertNotIn("permissionDecision", out)

    def test_blocks_new_work_tools_from_200k(self):
        for tool in ("Agent", "Task", "Workflow", "CronCreate", "RemoteTrigger"):
            out = self.hook(200000, tool=tool)
            self.assertEqual(out.get("permissionDecision"), "deny", tool)
            self.assertIn("HANDOFF", out["permissionDecisionReason"])
        self.assertNotIn("permissionDecision", self.hook(199999, tool="Agent", prev=150000))

    def test_blocks_new_work_commands(self):
        for command in (
            "orca orchestration worker-start --spec 'x' --agent claude",
            "orca orchestration dispatch --task t --to y",
            "cd /x && cvg loop --issue s.md --agent claude",
            "cvg tasks new slug S",
            "cvg compose materialize",
            "taskspec batch plan.yaml",
            "orca worktree create --name n --agent codex",
            "orca terminal create --command 'codex'",
            "orca terminal split --command \"claude --model sonnet\"",
            "claude -p 'faça isso'",
            "FOO=1 timeout 600 codex exec 'faça'",
            "echo ok\nnohup agy -p 'x' &",
            "/usr/local/bin/cvg loop --issue s.md",
        ):
            self.assertEqual(self.bash(command).get("permissionDecision"), "deny", command)

    def test_redirections_and_shell_keywords_do_not_hide_new_work(self):
        for command in (
            "codex exec< prompt.txt",
            "codex exec<<<'faça'",
            "codex exec <<EOF\nfaça\nEOF",
            "claude -p>out.txt",
            "cvg loop>log 2>&1 --issue s.md",
            ">log cvg loop --issue s.md",
            "2>/dev/null codex exec x",
            "if true; then codex exec x; fi",
            "for i in 1; do cvg loop --issue $i; done",
            "{ claude -p x; }",
            "! codex exec x",
            "out=$(codex exec x)",
        ):
            self.assertEqual(self.bash(command).get("permissionDecision"), "deny", command)
        for command in ("echo x > codex exec", "cat < claude -p", "cvg loop --issue s --estimate>out",
                        "git log >cvg 2>&1"):
            self.assertNotIn("permissionDecision", self.bash(command), command)

    def test_substitution_is_one_argument_and_is_scanned(self):
        for command in (
            "orca worktree create feature-$(date +%s) --agent codex",
            "orca worktree create --name $(basename $(pwd)) --agent codex",
            "echo $(codex exec x)",
            "ls <(codex exec x)",
            "echo $((1+2)); codex exec x",
            "timeout -k 5 600 codex exec x",
            "codex -c a=b exec x",
            "claude --model sonnet -p x",
        ):
            self.assertEqual(self.bash(command).get("permissionDecision"), "deny", command)
        for command in ("orca orchestration send --body $(echo ok)", "cvg loop --issue $(ls s) --estimate",
                        "echo $(date) codex exec"):
            self.assertNotIn("permissionDecision", self.bash(command), command)

    def test_handoff_prefix_only_counts_in_spec_or_prompt(self):
        for command in (
            "orca orchestration dispatch --prompt 'status=HANDOFF pending'",
            "orca orchestration worker-start --spec 'faça x' --name HANDOFF:1",
            "orca orchestration worker-start --spec 'HANDOFF pendente' --agent claude",
        ):
            self.assertEqual(self.bash(command).get("permissionDecision"), "deny", command)
        for command in (
            "orca orchestration worker-start --spec='HANDOFF: siga' --agent claude",
            "orca orchestration dispatch --prompt 'HANDOFF: siga'",
        ):
            self.assertNotIn("permissionDecision", self.bash(command), command)

    def test_first_call_above_warn_is_a_crossing(self):
        payload = {"hook_event_name": "PreToolUse", "tool_name": "Read", "tool_input": {},
                   "transcript_path": str(self.transcript(call(165000, "a")))}
        self.assertIn("additionalContext", self.send(json.dumps(payload)))

    def test_invalid_syntax_fails_open(self):
        for command in ("codex exec >", "codex exec <", "codex exec > ; echo", "cvg loop 2>",
                        "codex exec 'sem fim"):
            self.assertNotIn("permissionDecision", self.bash(command), command)

    def test_quotes_comments_and_continuations(self):
        for command in (
            "echo \"<<EOF\"\ncodex exec x",
            "echo ok # don't\ncodex exec x",
            "cvg \\\nloop --issue s.md",
            "cat <<-EOF\n\ttexto\n\tEOF\ncodex exec x",
            "orca worktree create --name n --agent=codex",
            "orca terminal create --command=codex",
        ):
            self.assertEqual(self.bash(command).get("permissionDecision"), "deny", command)
        for command in ("git status # ; cvg loop", "# codex exec x", "echo 'a\ncodex exec x'"):
            self.assertNotIn("permissionDecision", self.bash(command), command)

    def test_never_blocks_save_commit_report(self):
        for command in (
            "git add factory/HANDOFF.md && git commit -m 'passagem: não rodei cvg loop'",
            "git commit -m \"$(cat <<'EOF'\npassagem\ncvg loop --issue s.md\nclaude -p x\nEOF\n)\"",
            "cat > factory/HANDOFF.md <<EOF\norca orchestration worker-start --spec x\ndon't\nEOF",
            "git push -u origin branch; gh pr create --body 'orca orchestration dispatch'",
            "orca orchestration send --type worker_done --body 'parei antes do cvg loop'",
            "orca orchestration ask --question 'quem continua?'",
            "orca orchestration task-update --note n",
            "cvg loop --issue s.md --estimate",
            "cvg tasks accept s.md",
            "cvg verify --judge codex",
            "cvg lesson cvg/docs/lessons/x.md",
            "orca terminal create --command 'npm run dev'",
            "grep -r 'codex exec' .",
            "codex --version",
            "echo 'aspas abertas",
        ):
            self.assertEqual(self.bash(command, total=250000).get("permissionDecision"), None, command)
        for tool in ("Write", "Edit", "Read", "Skill", "SendMessage", "AskUserQuestion"):
            out = self.hook(250000, tool=tool, prev=249000)
            self.assertNotIn("permissionDecision", out, tool)

    def test_successor_launch_for_handoff_passes(self):
        for command in (
            "orca orchestration worker-start --spec 'HANDOFF: leia factory/HANDOFF.md' --agent claude",
            "orca worktree create --name n --agent claude --prompt 'HANDOFF: continue'",
        ):
            self.assertNotIn("permissionDecision", self.bash(command), command)
        self.assertEqual(self.bash("cvg loop --issue 'HANDOFF.md'").get("permissionDecision"), "deny")

    def test_subagent_uses_its_own_transcript(self):
        parent = self.transcript(call(250000, "a"), name="sess.jsonl")
        self.transcript(call(50000, "b", isSidechain=True), name="sess/subagents/agent-ab1.jsonl")
        self.transcript(call(210000, "c", isSidechain=True), name="sess/subagents/agent-cd2.jsonl")
        payload = {"hook_event_name": "PreToolUse", "transcript_path": str(parent),
                   "tool_name": "Agent", "tool_input": {}}
        self.assertEqual(self.send(json.dumps({**payload, "agent_id": "ab1"})), {})
        self.assertEqual(self.send(json.dumps({**payload, "agent_id": "cd2"}))["permissionDecision"], "deny")
        for agent in ("sumiu", "", None, 5):
            self.assertEqual(self.send(json.dumps({**payload, "agent_id": agent})), {}, agent)

    def test_fails_open(self):
        for stdin in ("", "lixo", "[]", "{}", json.dumps({"hook_event_name": "PreToolUse", "tool_name": "Agent",
                      "transcript_path": "/nao/existe"}), json.dumps({"transcript_path": 5})):
            self.assertEqual(self.send(stdin), {}, stdin)
        self.assertEqual(self.hook(210000, tool="Bash", tool_input={"command": 5}, prev=209000), {})


if __name__ == "__main__":
    unittest.main()
