"""F20 revisor-sem-edicao: quem só julga não edita. Claude sem ferramentas e sem MCP; Gemini e Kimi recusados; Codex como está;
o `folha.py fundo` recusa como executor o especialista declarado só como juiz.

Hermético: CLIs falsas no PATH gravam os argumentos; nenhum juiz de verdade é chamado.
"""
import importlib.util, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_folha import Base, BOM  # noqa: E402
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

RAIZ = Path(__file__).resolve().parent.parent
VERIFY = RAIZ / ".agents/skills/task-to-runtime-contract/scripts/verify-work.py"
PROMPT = "JULGUE ESTE DIFF"
# o juiz de mentira só cria arquivo se a CLI NÃO tiver sido aberta sem ferramentas
FALSO = '''#!/bin/sh
echo "$@" | tr ' ' '\\n' > "$ARGS"
printf '%s\\n' "$@" > "$ARGS"
tools=0; prev=x
for a in "$@"; do [ "$prev" = "--tools" ] && [ -z "$a" ] && tools=1; prev="$a"; done
[ $tools = 1 ] || echo "editei" > editado.txt
echo '{"verdict":"UPHELD"}'
'''


def carrega():
    spec = importlib.util.spec_from_file_location("verify_work", VERIFY)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


class Dispatch(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.bin = Path(self.t.name, "bin")
        self.cwd = Path(self.t.name, "vazia")
        self.bin.mkdir(), self.cwd.mkdir()
        self.args = Path(self.t.name, "args")
        for cli in ("claude", "codex", "gemini", "kimi"):
            (self.bin / cli).write_text(FALSO)
            (self.bin / cli).chmod(0o755)
        os.environ["PATH"] = f"{self.bin}:{os.environ['PATH']}"
        os.environ["ARGS"] = str(self.args)
        self.addCleanup(lambda: os.environ.pop("ARGS", None))
        self.vw = carrega()

    def chama(self, motor):
        return self.vw._dispatch(motor, PROMPT, 30, str(self.cwd))

    def argv(self):
        return self.args.read_text().splitlines()

    def test_claude_abre_sem_ferramentas_e_sem_mcp(self):
        ok, _ = self.chama("claude")
        self.assertTrue(ok)
        a = self.argv()
        i = a.index("--tools")
        self.assertEqual(a[i + 1], "", a)
        self.assertIn("--strict-mcp-config", a)
        self.assertGreater(a.index(PROMPT), i + 1, "o prompt não pode vir logo depois de --tools: seria lido como nome de ferramenta")
        self.assertIn("-p", a)

    def test_juiz_de_mentira_nao_cria_arquivo_na_arvore(self):
        self.chama("claude")
        self.assertFalse((self.cwd / "editado.txt").exists())

    def test_gemini_e_kimi_sao_recusados_sem_chamar_a_cli(self):
        for motor in ("gemini", "kimi"):
            with self.subTest(motor=motor):
                self.args.unlink(missing_ok=True)
                ok, msg = self.chama(motor)
                self.assertFalse(ok)
                self.assertIn("sem modo de leitura conferido nesta máquina", msg)
                self.assertFalse(self.args.exists(), "a CLI foi chamada")

    def test_codex_segue_somente_leitura(self):
        ok, _ = self.chama("codex")
        self.assertTrue(ok)
        a = self.argv()
        self.assertEqual(a[a.index("--sandbox") + 1], "read-only")


class SoJuiz(Base):
    def setUp(self):
        super().setUp()
        self.falso("cvg", 'echo "$*" >> $CHAMADAS\necho GREEN\n')

    def fundo(self, spec, agente):
        # o relógio (inicio) e o fundo acham a folha pelo nome do arquivo: o nome tem de bater com o id (T-20261213-x)
        self.commit("cvg/tasks/T-20261213-x.md", spec)
        self.assertEqual(self.run_folha("inicio", "cvg/tasks/T-20261213-x.md").returncode, 0)
        self.env["CVG_CLAUDE_AGENT"] = agente
        return self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", "cvg/tasks/T-20261213-x.md", "--agent", "claude")

    def chamadas(self):
        p = Path(self.t.name, "chamadas")
        return p.read_text() if p.exists() else ""

    def test_especialista_so_de_juiz_e_recusado_antes_do_motor(self):
        r = self.fundo(BOM, "agentspec:python:code-reviewer")
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("juiz", r.stdout + r.stderr)
        self.assertEqual(self.chamadas(), "")

    def test_declarado_como_worker_e_juiz_e_aceito(self):
        spec = BOM.replace("- juiz: Vera | agentspec:python:code-reviewer", "- juiz: Vera | `agentspec:data-engineering:sql-optimizer`")
        r = self.fundo(spec, "agentspec:data-engineering:sql-optimizer")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("loop", self.chamadas())

    def test_spec_legada_sem_papeis_nao_e_juiz_mas_preflight_recusa(self):
        spec = BOM.split("## Papéis")[0]
        agente = "agentspec:python:python-developer"
        self.commit("cvg/tasks/T-20261213-x.md", spec)
        self.env["CVG_CLAUDE_AGENT"] = agente

        # A classificação específica do revisor continua tratando ausência de Papéis como legado.
        self.assertFalse(__import__("folha").so_juiz(
            ["loop", "--issue", "cvg/tasks/T-20261213-x.md", "--agent", "claude"], str(self.d)))

        r = self.fundo(spec, agente)
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("## Papéis sem '- supervisor:", r.stdout + r.stderr)
        self.assertIn("## Papéis sem '- worker:", r.stdout + r.stderr)
        self.assertIn("## Papéis sem '- juiz:", r.stdout + r.stderr)
        self.assertEqual(self.chamadas(), "")


if __name__ == "__main__":
    unittest.main()
