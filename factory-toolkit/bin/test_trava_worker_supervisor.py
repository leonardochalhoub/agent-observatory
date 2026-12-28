"""SUPERVISOR não roda sozinho suíte nem build (lição 125). Eventos falsos; nada é executado."""
import json
import os
import shlex
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HOOK = Path(__file__).with_name("trava_worker_comando.py")
PESADOS = (
    "vitest", "npx vitest run", "npm test", "npm t", "npm run build", "next build", "npx next build",
    "playwright test", "pnpm exec playwright test", "npm run e2e", "cd app && npm test",
    "cd app\nnpm run build", "timeout 590 npx vitest run > log 2>&1", "CI=1 nohup npm test &",
    "bash -c 'npm run build'", "(cd app; yarn test)",
)
LIVRES = (
    "cat vitest.config.ts", "grep -rn 'npm test' .", "git log --oneline", "npx vitest --version",
    "npx playwright test --list", "npm run lint", "bash fatia3.sh", "python bin/folha.py aceite tasks/T.md",
    "cvg loop tasks/T.md", "echo 'npm test'", "cat > pedido.md <<EOF\nnpm test\nEOF",
)


WORKER = "Papel: worker Ana | agentspec:dev:shell-script-specialist\nfaça"
SUPERVISOR = "Papel: SUPERVISOR Bia\nfaça"


class Supervisor(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.d = Path(temporary.name)
        self.registro = self.d / "nascimentos.jsonl"
        linhas = [("sup", "supervisor"), ("exe", "executor"), ("duas", "supervisor"), ("duas", "executor"), ("orcaw", "supervisor")]
        self.registro.write_text("lixo sup\n" + "".join(json.dumps({"sessao": s, "papel": p}) + "\n" for s, p in linhas))

    def recusa(self, command, session="sup", pedido=None, **extra):
        event = {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": str(self.d), "session_id": session, **extra}
        if pedido:
            conversa = self.d / "conversa.jsonl"
            conversa.write_text(json.dumps({"type": "user", "message": {"content": pedido}}) + "\n")
            event["transcript_path"] = str(conversa)
        result = subprocess.run(
            [sys.executable, "-I", str(HOOK)], input=json.dumps(event), text=True, capture_output=True,
            check=True, timeout=5, env={**os.environ, "CVG_NASCIMENTOS": str(self.registro)},
        )
        saida = json.loads(result.stdout or "{}").get("hookSpecificOutput", {})
        return saida.get("permissionDecisionReason")

    def test_supervisor_nao_roda_suite_nem_build(self):
        for command in PESADOS:
            with self.subTest(command=command):
                self.assertIn("Isto é de WORKER: abra um", self.recusa(command) or "")

    def test_consulta_leitura_e_fechamento_passam(self):
        for command in LIVRES:
            with self.subTest(command=command):
                self.assertIsNone(self.recusa(command))

    def test_worker_e_duvida_passam(self):
        for session in ("exe", "duas", "outra", ""):
            with self.subTest(session=session):
                self.assertIsNone(self.recusa("npm test", session))
        self.assertIsNone(self.recusa("npm test", agent_id="a1"))
        self.assertIsNone(self.recusa("npm test", "orcaw", pedido="=== TASK ===\nPapel: worker Ana | x"))
        self.assertIsNotNone(self.recusa("npm test", "orcaw", pedido="Papel: supervisor Ana | x"))


class Bot(unittest.TestCase):
    """Lição 126: sessão na pasta de um bot não abre WORKER."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.d = Path(temporary.name)
        self.bot = self.d / "bots" / "manager"
        self.bot.mkdir(parents=True)
        self.excecoes = self.d / "excecoes.jsonl"

    def recusa(self, spec, cwd=None, prefixo="", flag="--spec", pastas=(), orca="orca", fim="", modelo="sonnet"):
        command = f"{prefixo}{orca} orchestration worker-start --agent claude --model {modelo} --effort medium {flag} {shlex.quote(spec)}{fim}"
        event = {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": str(cwd or self.bot), "session_id": "s"}
        result = subprocess.run(
            [sys.executable, "-I", str(HOOK), *pastas], input=json.dumps(event), text=True, capture_output=True,
            check=True, timeout=20, env={**os.environ, "FABRICA_PASTA_BOTS": str(self.d / "bots"),
                                         "FABRICA_EXCECOES": str(self.excecoes), "CVG_NASCIMENTOS": str(self.d / "n")},
        )
        return json.loads(result.stdout or "{}").get("hookSpecificOutput", {}).get("permissionDecisionReason")

    def test_bot_com_worker(self):
        self.assertIn("Bot não abre WORKER", self.recusa(WORKER) or "")
        self.assertIn("Bot não abre WORKER", self.recusa(WORKER, pastas=(str(self.d / "app"),)) or "")  # fora do escopo
        self.assertIn("Bot não abre WORKER", self.recusa(WORKER, prefixo="cd .\ntimeout 60 ") or "")
        (self.bot / "p.md").write_text(WORKER)
        self.assertIn("Bot não abre WORKER", self.recusa("p.md", flag="--spec-file") or "")

    def test_bot_com_supervisor(self):
        self.assertIsNone(self.recusa(SUPERVISOR))
        (self.bot / "p.md").write_text(SUPERVISOR)
        self.assertIsNone(self.recusa("p.md", flag="--spec-file"))

    def test_bot_sem_papel(self):
        self.assertIn("Bot não abre WORKER", self.recusa("faça a tarefa 1") or "")

    def test_supervisor_com_worker(self):
        self.assertIsNone(self.recusa(WORKER, cwd=self.d))

    def test_formas_que_os_bots_escrevem(self):
        formas = ('"${ORCA_CLI_COMMAND:-orca}"', "${ORCA_CLI_COMMAND:-orca}", "$O", '"$O"', "orca-ide", "'orca'",
                  "O=orca; $O", "O=orca\n$O", "X=1 $O", "cd . && $O", "timeout 60 $O", "R=$($O")
        for forma in formas:
            with self.subTest(forma=forma):
                fim = ")" if forma.startswith("R=$(") else ""
                self.assertIn("Bot não abre WORKER", self.recusa(WORKER, orca=forma, fim=fim) or "")
                self.assertIsNone(self.recusa(SUPERVISOR, orca=forma, fim=fim))
                self.assertIsNone(self.recusa(WORKER, cwd=self.d, orca=forma, fim=fim))
                self.assertIn("modelo não permitido", self.recusa(WORKER, cwd=self.d, orca=forma, fim=fim, modelo="opus") or "")

    def test_sem_papel_vale_como_worker_em_qualquer_pasta(self):
        (self.d / "sem.md").write_text("faça a tarefa 1")
        (self.d / "sup.md").write_text(SUPERVISOR)
        for forma in ("orca", '"${ORCA_CLI_COMMAND:-orca}"'):
            for spec, flag in (("faça a tarefa 1", "--spec"), ("sem.md", "--spec-file")):
                for modelo, motivo in (("opus", "modelo não permitido"), ("sonnet", "especialista")):
                    with self.subTest(forma=forma, flag=flag, modelo=modelo):
                        recusa = self.recusa(spec, cwd=self.d, orca=forma, flag=flag, modelo=modelo) or ""
                        self.assertIn(motivo, recusa)
                        self.assertIn("falta a linha Papel:", recusa)
            for spec, flag in ((SUPERVISOR, "--spec"), ("sup.md", "--spec-file"), ("Papel: designer Ivo\nfaça", "--spec")):
                with self.subTest(forma=forma, spec=spec):
                    self.assertIsNone(self.recusa(spec, cwd=self.d, orca=forma, flag=flag, modelo="opus"))

    def test_spec_file_ilegivel_diz_o_conserto(self):
        for caminho in ("nao-existe.md", "~/p.md", "$S/p.md"):
            for cwd in (self.d, self.bot):
                with self.subTest(caminho=caminho, cwd=cwd):
                    recusa = self.recusa(caminho, cwd=cwd, flag="--spec-file") or ""
                    self.assertIn("não consegui ler o --spec-file", recusa)
                    self.assertIn("caminho absoluto", recusa)

    def test_excecao_do_dono_fica_no_registro(self):
        self.assertIsNone(self.recusa(WORKER, prefixo="EXCECAO_DO_DONO='abre direto' "))
        self.assertIn("abre direto", self.excecoes.read_text())
        self.assertIsNotNone(self.recusa(WORKER, prefixo="EXCECAO_DO_DONO= "))


if __name__ == "__main__":
    unittest.main()
