"""Regression tests for the Factory worker-role header and Claude exceptions.

Uses the real local specialist catalogue and the hook decision function only;
it never invokes worker-start, Claude, a provider, or an installed hook.
"""
import importlib.util
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("trava_worker_comando", ROOT / "trava_worker_comando.py")
HOOK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(HOOK)

CATALOG_SPECIALIST = "agentspec:architect:genai-architect"
WORKER_REGISTRATION = {"kind": "worker", "source": "factory-dispatch", "trusted": True}
SUPERVISOR_REGISTRATION = {"kind": "supervisor", "source": "factory-dispatch", "trusted": True}
DESIGNER_REGISTRATION = {"kind": "designer", "source": "factory-dispatch", "trusted": True}


def event(command, *, role="worker", registration=None):
    value = {"tool_name": "Bash", "tool_input": {"command": command}, "role": role}
    if registration is not None:
        value["target_registration"] = registration
    return value


class WorkerRoleHeader(unittest.TestCase):
    def test_factory_worker_header_terminal_period_keeps_catalog_specialist_valid(self):
        command = (
            "orca orchestration worker-start --model gpt-6-luna --effort high "
            "--agent codex --spec 'Papel: worker Ondine | "
            "agentspec:architect:genai-architect.' --worktree current"
        )
        self.assertTrue(HOOK.specialist_is_known(
            f"Papel: worker Ondine | {CATALOG_SPECIALIST}"
        ), "precondition: the unpunctuated specialist exists in the real catalogue")
        self.assertIsNone(HOOK.checa(event(command, registration=WORKER_REGISTRATION)))

    def test_identified_worker_without_catalog_specialist_is_denied(self):
        command = (
            "orca orchestration worker-start --model gpt-6-luna --effort high "
            "--agent codex --spec 'Papel: worker Ondine |' --worktree current"
        )
        reason = HOOK.checa(event(command, registration=WORKER_REGISTRATION))
        self.assertIn("catálogo", reason or "")

    def test_legacy_claude_print_allows_luna_and_haiku_with_explicit_effort_and_catalog_agent(self):
        for model in ("gpt-6-luna", "haiku"):
            with self.subTest(model=model):
                command = (
                    f"claude -p --model {model} --effort high "
                    f"--agent {CATALOG_SPECIALIST} 'synthetic prompt'"
                )
                self.assertIsNone(HOOK.checa(event(command)))

    def test_trusted_worker_claude_opus_is_denied_without_print_flag(self):
        command = f"claude --model opus --agent {CATALOG_SPECIALIST} 'synthetic prompt'"
        reason = HOOK.checa(event(command, registration=WORKER_REGISTRATION))
        self.assertIn("modelo não permitido", reason or "")

    def test_trusted_non_worker_exceptions_remain_allowed(self):
        for registration in (SUPERVISOR_REGISTRATION, DESIGNER_REGISTRATION):
            with self.subTest(kind=registration["kind"]):
                command = f"claude --model opus --agent {CATALOG_SPECIALIST} 'synthetic prompt'"
                self.assertIsNone(HOOK.checa(event(command, registration=registration)))


if __name__ == "__main__":
    unittest.main(verbosity=2)
