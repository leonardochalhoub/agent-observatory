"""folha.py fundo com comando de tela: limite de 180 s e --tela-longa (T-20261230-teto-por-tarefa, B-2).

Repo descartável com um commit, HOME e Vigia de teste. FABRICA_TELA_TETO_S=1 nos testes: o limite de 180 s não vira espera.
Rode na raiz do projeto: python3 -m unittest bin/test_fundo_tela.py
"""
import os, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))  # roda também com `python3 -m unittest bin/...`
FOLHA = str(BIN / "folha.py")


def msg(saida):
    return saida.stdout + saida.stderr


class Tela(unittest.TestCase):
    """O fundo mata comando de tela no limite, deixa passar com --tela-longa e não confunde e2e de arquivo com tela."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.repo, self.home = self.t / "repo", self.t / "home"
        self.repo.mkdir(), self.home.mkdir()
        self.env = {**os.environ, "HOME": str(self.home), "TMPDIR": str(self.t), "FABRICA_TELA_TETO_S": "1",
                    "FABRICA_VIGIA_DIR": str(self.t / "vigia"), "FABRICA_DESEMPENHO_DIR": str(self.t / "desempenho"),
                    "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "FABRICA_AGORA_DIR": str(self.t / "agora"),
                    "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"), "FABRICA_USO": str(self.t / "sem-uso"),
                    "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        self.env.pop("CLAUDE_CODE_SESSION_ID", None)
        self.env.pop("ORCA_AGENT_SESSION_ID", None)
        self.git("init", "-q")
        self.git("commit", "-q", "--allow-empty", "-m", "base")
        self.marca = self.t / "marca"  # o comando de tela escreve aqui só se chega ao fim

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.repo, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def fundo(self, *antes_do_comando, cmd):
        return subprocess.run([sys.executable, FOLHA, "fundo", "teste", "--leve", "--de-novo", "--espera", "5",
                               *antes_do_comando, "--", *cmd], cwd=self.repo, env=self.env, capture_output=True, text=True, timeout=60)

    def tela(self, dorme):
        """Um comando com `playwright` como argumento: o nome que o folha.py reconhece como comando de tela."""
        codigo = f"import pathlib, time; time.sleep({dorme}); pathlib.Path({str(self.marca)!r}).write_text('fim')"
        return [sys.executable, "-c", codigo, "playwright"]

    def test_tela_sem_tela_longa_morre_no_limite_e_cita_a_opcao(self):
        r = self.fundo(cmd=self.tela(3))
        self.assertNotEqual(r.returncode, 0, msg(r))
        self.assertIn("--tela-longa", msg(r))
        self.assertFalse(self.marca.exists(), "morreu antes do fim do comando")

    def test_com_tela_longa_e_motivo_o_comando_passa(self):
        r = self.fundo("--tela-longa", "login com Chromium: passa de 1 s", cmd=self.tela(2))
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertTrue(self.marca.exists(), "o comando chegou ao fim")

    def test_motivo_vazio_e_recusado(self):
        r = self.fundo("--tela-longa", "", cmd=self.tela(0))
        self.assertEqual(r.returncode, 2, msg(r))
        self.assertIn("motivo", msg(r))
        self.assertFalse(self.marca.exists(), "recusado: o comando nem começa")

    def test_e2e_so_no_nome_do_arquivo_de_unidade_passa(self):
        cmd = [sys.executable, "-c", "import time; time.sleep(2)", "tests/unit/test_e2e_parser.py"]
        r = self.fundo(cmd=cmd)
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertNotIn("--tela-longa", msg(r))

    def test_sem_o_env_o_limite_vale_180(self):
        env = {**os.environ, "HOME": str(self.home)}
        env.pop("FABRICA_TELA_TETO_S", None)
        codigo = f"import sys; sys.path.insert(0, {str(BIN)!r}); import folha; print(folha.TELA_TETO_S)"
        r = subprocess.run([sys.executable, "-c", codigo], cwd=self.repo, env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(float(r.stdout or "nan"), 180.0, msg(r))


if __name__ == "__main__":
    unittest.main()
