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


def said(text, **extra):
    return {"type": "user", "isSidechain": False, "message": {"role": "user", "content": text}, **extra}


ORCA = "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.\nYour task ID is: t"
CVG = "You are executing ONE Converge task under a signed contract.\n"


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
    def transcript(self, *lines, name="s.jsonl"):
        if "subagents" not in name:
            lines = (said(ORCA), *lines)  # papel de worker por padrão
        return super().transcript(*lines, name=name)

    def role_output(self, *head, total=250000, event="PreToolUse"):
        path = Base.transcript(self, *head, call(total, "a"), name="r.jsonl")
        return self.send(json.dumps({"hook_event_name": event, "transcript_path": str(path),
                                     "tool_name": "Agent", "tool_input": {}}))

    def test_interactive_session_gets_nothing(self):
        for head in ((), (said("oi, abra um worker"),), (said("[Orca: you are in your first run]"),),
                     (said("veja este texto: " + ORCA),), (said("You are working inside Orca, a multi-agent IDE."),),
                     (said("oi"), said(ORCA)), (said("oi"), said(CVG))):
            for event in ("PreToolUse", "UserPromptSubmit"):
                self.assertEqual(self.role_output(*head, event=event), {}, head)

    def test_dispatched_worker_and_cvg_executor_are_limited(self):
        blocks = [{"type": "text", "text": ORCA}]
        for head in ((said(ORCA),), (said(CVG),), (said(blocks),),
                     ({"type": "attachment"}, said("aviso", isMeta=True), said(ORCA))):
            self.assertIn("additionalContext", self.role_output(*head, total=160000), head)
            self.assertNotIn("permissionDecision", self.role_output(*head, total=200000), head)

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

    def test_below_warn_is_silent(self):
        self.assertEqual(self.hook(159999, tool="Agent"), {})
        self.assertEqual(self.hook(159999, event="UserPromptSubmit"), {})

    def test_warns_from_160k_without_blocking(self):
        out = self.hook(160000, tool="Agent", prev=150000)
        self.assertNotIn("permissionDecision", out)
        self.assertIn("HANDOFF", out["additionalContext"])
        self.assertIn("160k", out["additionalContext"])
        self.assertIn("grave HANDOFF como segurança e siga a folha", out["additionalContext"])
        self.assertNotIn("passagem", out["additionalContext"])

    def test_warning_repeats_only_every_10k(self):
        self.assertEqual(self.hook(168000, prev=163000), {})
        self.assertIn("additionalContext", self.hook(171000, prev=168000))

    def test_prompt_submit_warns_and_never_blocks(self):
        for total in (165000, 260000):
            out = self.hook(total, event="UserPromptSubmit")
            self.assertEqual(out["hookEventName"], "UserPromptSubmit")
            self.assertIn("additionalContext", out)
            self.assertNotIn("permissionDecision", out)

    def test_warns_new_work_tools_from_200k_without_blocking(self):
        for tool in ("Agent", "Task", "Workflow", "CronCreate", "RemoteTrigger"):
            out = self.hook(200000, tool=tool, prev=199000)
            self.assertNotIn("permissionDecision", out, tool)
            self.assertIn("HANDOFF", out["additionalContext"], tool)
            self.assertIn("nada é bloqueado", out["additionalContext"], tool)
            self.assertIn("grave HANDOFF como segurança e siga a folha", out["additionalContext"], tool)
            self.assertNotIn("passagem", out["additionalContext"], tool)
        self.assertNotIn("permissionDecision", self.hook(199999, tool="Agent", prev=150000))

    def test_consecutive_calls_above_200k_all_warn(self):
        for tool in ("Read", "Agent"):
            out = self.hook(202000, tool=tool, prev=201000)
            self.assertIn("HANDOFF", out["additionalContext"], tool)
            self.assertNotIn("permissionDecision", out, tool)





    def test_bash_is_only_warned_never_blocked(self):
        for command in ("orca orchestration worker-start --spec x", "cvg loop --issue s.md",
                        "codex exec x", "git commit -m x"):
            out = self.hook(250000, tool="Bash", tool_input={"command": command}, prev=239000)
            self.assertNotIn("permissionDecision", out, command)
            self.assertIn("HANDOFF", out["additionalContext"])

    def test_never_blocks_save_or_report_tools(self):
        for tool in ("Write", "Edit", "Read", "Bash", "Skill", "SendMessage", "AskUserQuestion", "TaskCreate"):
            self.assertNotIn("permissionDecision", self.hook(250000, tool=tool, prev=249000), tool)

    def test_compaction_counts_as_the_previous_measurement(self):
        boundary = {"type": "system", "subtype": "compact_boundary", "compactMetadata": {"postTokens": 24000}}
        payload = {"hook_event_name": "PreToolUse", "tool_name": "Read", "tool_input": {},
                   "transcript_path": str(self.transcript(call(165000, "a"), boundary, call(166000, "b")))}
        self.assertIn("additionalContext", self.send(json.dumps(payload)))

    def test_first_call_above_warn_is_a_crossing(self):
        payload = {"hook_event_name": "PreToolUse", "tool_name": "Read", "tool_input": {},
                   "transcript_path": str(self.transcript(call(165000, "a")))}
        self.assertIn("additionalContext", self.send(json.dumps(payload)))



    def test_subagent_uses_its_own_transcript(self):
        parent = self.transcript(call(250000, "a"), name="sess.jsonl")
        self.transcript(call(50000, "b", isSidechain=True), name="sess/subagents/agent-ab1.jsonl")
        self.transcript(call(210000, "c", isSidechain=True), name="sess/subagents/agent-cd2.jsonl")
        payload = {"hook_event_name": "PreToolUse", "transcript_path": str(parent),
                   "tool_name": "Agent", "tool_input": {}}
        session = Base.transcript(self, said("oi"), call(250000, "a"), name="chat.jsonl")
        self.transcript(call(210000, "c", isSidechain=True), name="chat/subagents/agent-cd2.jsonl")
        for out in (self.send(json.dumps({**payload, "transcript_path": str(session), "agent_id": "cd2"})),
                    self.send(json.dumps({**payload, "agent_id": "cd2"}))):
            self.assertIn("additionalContext", out)
            self.assertNotIn("permissionDecision", out)
        self.assertEqual(self.send(json.dumps({**payload, "agent_id": "ab1"})), {})
        for agent in ("sumiu", "", None, 5):
            self.assertEqual(self.send(json.dumps({**payload, "agent_id": agent})), {}, agent)

    def test_fails_open(self):
        for stdin in ("", "lixo", "[]", "{}", json.dumps({"hook_event_name": "PreToolUse", "tool_name": "Agent",
                      "transcript_path": "/nao/existe"}), json.dumps({"transcript_path": 5})):
            self.assertEqual(self.send(stdin), {}, stdin)
        transcript = str(self.transcript(call(210000, "a")))
        base = {"hook_event_name": "PreToolUse", "transcript_path": transcript, "tool_input": {}}
        self.assertEqual(self.send(json.dumps(base)), {})
        for tool in (5, None, "", ["Agent"], {"a": 1}):
            self.assertEqual(self.send(json.dumps({**base, "tool_name": tool})), {}, tool)


class Readme(unittest.TestCase):
    def test_readme_describes_the_200k_advice(self):
        # só o item do aviso de 200k (até o próximo item), com espaços normalizados
        lines = (SCRIPT.parent.parent / "README.md").read_text(encoding="utf-8").splitlines()
        start = next(i for i, line in enumerate(lines) if "A partir de 200k" in line)
        end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("- ")), len(lines))
        text = " ".join(" ".join(lines[start:end]).split())
        self.assertIn("nada é bloqueado", text)
        self.assertIn("grave HANDOFF como segurança e siga a folha", text)
        whole = " ".join(" ".join(lines).split())
        self.assertNotIn("diz para grave", whole)
        self.assertNotIn("preparar a passagem", whole)


if __name__ == "__main__":
    unittest.main()
