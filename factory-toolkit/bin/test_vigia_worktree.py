#!/usr/bin/env python3
"""T-331: a folha roda numa worktree (JSON "raiz" = worktree), mas o vigia lê a raiz do repositório.

Hermético: HOME e FABRICA_VIGIA_RAIZES apontam para pastas temporárias. Só chama folhas_da_sessao, rodadas e
arquivos_da_tarefa; nenhum modelo, nenhum Orca. Uso: python3 bin/test_vigia_worktree.py
"""
import hashlib, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
SESSAO = "S331"
GIT_ENV = {"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}

sys.path.insert(0, str(BIN))
import vigia  # noqa: E402


def git(pasta, *args):
    subprocess.run(["git", "-C", str(pasta), *args], check=True, capture_output=True, env={**os.environ, **GIT_ENV})


class FolhaEmWorktree(unittest.TestCase):
    def setUp(self):
        self.t = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.t, True)
        self.repo, self.laco = self.t / "repo", self.t / "laco"
        self.repo.mkdir()
        git(self.repo, "init", "-q")
        (self.repo / "README.md").write_text("r\n")
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "base")
        git(self.repo, "worktree", "add", "-q", "-b", "task/passo", str(self.laco))
        # o trabalho acontece na worktree: um arquivo commitado e um sem commit
        (self.laco / "src").mkdir()
        (self.laco / "src/a.py").write_text("x = 1\n")
        git(self.laco, "add", "-A")
        git(self.laco, "commit", "-q", "-m", "feat")
        (self.laco / "src/b.py").write_text("y = 2\n")
        # o que folha.py grava: JSON com a raiz da WORKTREE, na pasta do git comum
        pasta = self.repo / ".git" / "folha"
        pasta.mkdir()
        (pasta / "passo.json").write_text(json.dumps({
            "task": "passo", "raiz": str(self.laco), "size": "S", "estimate_min": 20, "inicio": "2026-12-25T10:00:00Z",
            "vereditos": [], "supervisor": {"sessao": SESSAO, "especialista": "agentspec:python:python-developer"}}))
        # pasta de rodada: o sufixo é sha1 da raiz da WORKTREE (folha.py:1592)
        sufixo = hashlib.sha1(str(self.laco).encode()).hexdigest()[:8]
        rodada = pasta / f"loop-passo-{sufixo}"
        rodada.mkdir()
        (rodada / "log").write_text("FAIL: test_x quebrou\n")
        (rodada / "rc").write_text("1\n")
        for nome, valor in (("FABRICA_VIGIA_RAIZES", str(self.repo)), ("HOME", str(self.t / "home"))):
            antigo = os.environ.get(nome)
            os.environ[nome] = valor
            self.addCleanup(lambda n=nome, a=antigo: os.environ.__setitem__(n, a) if a is not None else os.environ.pop(n, None))

    def folhas(self):
        return vigia.folhas_da_sessao(SESSAO)

    def test_folhas_da_sessao_devolve_a_worktree(self):
        # hoje devolve a raiz do repositório (vem de raizes()); o JSON diz que a folha vive na worktree
        self.assertEqual([r for r, _, _ in self.folhas()], [str(self.laco)])

    def test_arquivos_da_tarefa_acha_o_trabalho_da_worktree(self):
        t = {"folhas": [(r, s) for r, s, _ in self.folhas()], "inicio": 0}
        arquivos = vigia.arquivos_da_tarefa(t)
        self.assertIn("src/b.py", arquivos)  # sem commit: git status na worktree
        self.assertIn("src/a.py", arquivos)  # commitado na worktree: git log na worktree

    def test_rodadas_acha_a_pasta_do_laco(self):
        (raiz, slug, _), = self.folhas()
        rodadas = vigia.rodadas(raiz, slug)
        self.assertEqual(len(rodadas), 1)
        self.assertEqual(rodadas[0]["rc"], 1)

    def test_contagem_le_o_spec_da_worktree(self):
        (self.laco / "tasks").mkdir()
        (self.laco / "tasks/passo.md").write_text("---\ntests:\n  paths:\n    - tests/test_a.py\n---\n")
        t = {"folhas": [(r, s) for r, s, _ in self.folhas()]}
        self.assertEqual(vigia._do_spec(t, {"folha": "passo"}), ["tests/test_a.py"])

    def test_sem_raiz_valida_usa_a_do_repositorio(self):
        arq = self.repo / ".git/folha/passo.json"
        for raiz in (None, str(self.t / "sumiu"), 7):
            arq.write_text(json.dumps({"raiz": raiz, "supervisor": {"sessao": SESSAO}}))
            self.assertEqual([r for r, _, _ in self.folhas()], [str(self.repo)])


if __name__ == "__main__":
    unittest.main(verbosity=2)
