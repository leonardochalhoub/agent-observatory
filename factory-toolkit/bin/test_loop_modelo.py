"""Modelo e esforço do cvg loop são conjunto fechado: valor fora dele falha alto, nunca cai no padrão.

Hermético: o kernel roda em pasta temporária fora de git (falha antes de qualquer tentativa)
e os adaptadores chamam um CLI falso que só grava os argumentos recebidos.
"""
import os, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
SCRIPTS = RAIZ / ".agents/skills/task-loop/scripts"
KERNEL = SCRIPTS / "loop-kernel.sh"
ENGINES = SCRIPTS / "engines"
ESFORCOS = ("low", "medium", "high", "xhigh", "max")
MODELOS_CODEX = ("gpt-6-luna", "gpt-6.2-sol")


def sh(cwd, *cmd, env=None):
    return subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, env=env)


class Kernel(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.dir = t.name

    def roda(self, *args):
        return sh(self.dir, "bash", str(KERNEL), "--issue", "x", *args)

    def test_modelo_desconhecido_falha_antes_de_qualquer_tentativa(self):
        for valor in ("gpt-5.4", "claude-fable-5-2", "Haiku", "claude-haiku-5", ""):
            with self.subTest(valor=valor):
                r = self.roda("--model", valor)
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertIn("--model", r.stderr)

    def test_modelo_desconhecido_com_igual_tambem_falha(self):
        r = self.roda("--model=gpt-5.4")
        self.assertEqual(r.returncode, 2, r.stderr)
        self.assertIn("--model", r.stderr)

    def test_esforco_desconhecido_falha_antes_de_qualquer_tentativa(self):
        for valor in ("ultra", "MEDIUM", "", "minimal"):
            with self.subTest(valor=valor):
                r = self.roda("--effort", valor)
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertIn("--effort", r.stderr)

    def test_apelido_e_id_completo_passam_na_leitura(self):
        for valor in ("haiku", "sonnet", "opus", "claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"):
            with self.subTest(valor=valor):
                r = self.roda("--model", valor)
                self.assertNotEqual(r.returncode, 2, r.stderr)
                self.assertNotIn("--model", r.stderr)

    def test_todo_esforco_do_conjunto_passa_na_leitura(self):
        for valor in ESFORCOS:
            with self.subTest(valor=valor):
                r = self.roda("--effort", valor)
                self.assertNotEqual(r.returncode, 2, r.stderr)
                self.assertNotIn("--effort", r.stderr)

    def test_kernel_aceita_luna_e_sol_com_codex(self):
        for modelo in MODELOS_CODEX:
            with self.subTest(modelo=modelo):
                r = self.roda("--model", modelo, "--agent", "codex")
                self.assertNotEqual(r.returncode, 2, r.stderr)
                self.assertNotIn("--model", r.stderr)

    def test_kernel_recusa_modelos_codex_com_outro_agente(self):
        for modelo in MODELOS_CODEX:
            with self.subTest(modelo=modelo):
                r = self.roda("--model", modelo, "--agent", "claude")
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertIn("requires --agent codex", r.stderr)


class Adaptadores(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.dir = Path(t.name)
        self.prompt = self.dir / "prompt.md"
        self.prompt.write_text("tarefa")
        self.argv = self.dir / "argv.txt"
        stub = self.dir / "cli-falso.sh"
        stub.write_text('#!/usr/bin/env bash\nprintf "%s\\n" "$@" > "$TEST_ARGV"\necho ok\n')
        stub.chmod(0o755)
        self.env = com_supervisor({**os.environ, "TEST_ARGV": str(self.argv), "CVG_CLAUDE_CMD": str(stub),
                                   "CVG_CODEX_CMD": str(stub), "CVG_KIMI_CMD": str(stub)}, self.dir / "nasc.jsonl")

    def adapta(self, nome, *args):
        return sh(self.dir, "bash", str(ENGINES / f"{nome}.sh"), "--prompt-file", str(self.prompt),
                  "--workdir", str(self.dir), *args, env=self.env)

    def chamou(self):
        return self.argv.exists()

    def depois_de(self, flag):
        linhas = self.argv.read_text().splitlines()
        return linhas[linhas.index(flag) + 1]

    def test_claude_repassa_tier_e_esforco_max(self):
        r = self.adapta("claude", "--model", "haiku", "--effort", "max")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.depois_de("--model"), "haiku")
        self.assertEqual(self.depois_de("--effort"), "max")

    def test_claude_repassa_o_especialista_pelo_agent_da_cli(self):
        # quem está fora da biblioteca nem chega à CLI (test_motor_autorizado.py); a carga é testada em test_agentes_gate.py
        r = self.adapta("claude", "--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue(self.depois_de("--agent"))

    def test_claude_recusa_especialista_com_caracter_invalido(self):
        self.env["CVG_CLAUDE_AGENT"] = "x; rm -rf ~"
        r = self.adapta("claude", "--model", "haiku")
        self.assertEqual(r.returncode, 2, r.stderr)
        self.assertFalse(self.chamou())

    def test_claude_recusa_id_completo_no_adaptador(self):
        r = self.adapta("claude", "--model", "claude-haiku-5-5")
        self.assertEqual(r.returncode, 2, r.stderr)
        self.assertFalse(self.chamou())

    def test_claude_recusa_esforco_desconhecido(self):
        r = self.adapta("claude", "--model", "haiku", "--effort", "ultra")
        self.assertEqual(r.returncode, 2, r.stderr)
        self.assertFalse(self.chamou())

    def test_codex_traduz_tier_e_aceita_low(self):
        r = self.adapta("codex", "--model", "haiku", "--effort", "low")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.depois_de("--model"), "gpt-5.4-mini")
        self.assertIn("model_reasoning_effort=low", self.argv.read_text())

    def test_codex_recusa_esforco_que_nao_tem(self):
        for valor in ("xhigh", "max"):
            with self.subTest(valor=valor):
                if self.argv.exists():
                    self.argv.unlink()
                r = self.adapta("codex", "--model", "haiku", "--effort", valor)
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertFalse(self.chamou())

    def test_codex_repassa_modelo_exato_e_cada_esforco(self):
        for modelo in MODELOS_CODEX:
            for esforco in ESFORCOS:
                with self.subTest(modelo=modelo, esforco=esforco):
                    r = self.adapta("codex", "--model", modelo, "--effort", esforco)
                    self.assertEqual(r.returncode, 0, r.stderr)
                    self.assertEqual(self.depois_de("--model"), modelo)
                    self.assertEqual(self.depois_de("-c"), f"model_reasoning_effort={esforco}")

    def test_claude_aceita_vazio_como_padrao(self):
        r = self.adapta("claude", "--model", "haiku", "--effort", "")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertNotIn("--effort", self.argv.read_text().splitlines())

    def test_claude_recusa_valor_invalido_mesmo_seguido_de_valido(self):
        for args in (("--model", "claude-haiku-5-5", "--model", "haiku"),
                     ("--effort", "ultra", "--effort", "max")):
            with self.subTest(args=args):
                if self.argv.exists():
                    self.argv.unlink()
                r = self.adapta("claude", *args)
                self.assertEqual(r.returncode, 2, r.stderr)
                self.assertFalse(self.chamou())

    def test_kimi_avisa_que_nao_aplica_esforco(self):
        r = self.adapta("kimi", "--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("NOTE", r.stdout + r.stderr)
        self.assertTrue(self.chamou())


class Skills(unittest.TestCase):
    def test_skill_fabrica_nao_diz_mais_que_id_completo_e_ignorado(self):
        texto = (RAIZ / "skills/fabrica/SKILL.md").read_text()
        self.assertNotIn("id completo é ignorado", texto)

    def test_licao_do_modelo_na_skill_fabrica_licoes(self):
        texto = (RAIZ / "skills/fabrica-licoes/SKILL.md").read_text()
        self.assertIn("claude-haiku-5-5", texto)


if __name__ == "__main__":
    unittest.main()
