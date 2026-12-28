#!/usr/bin/env python3
"""`desempenho.py fecha` recusa o git pendente da pasta da tarefa. Hermético: repositórios inventados."""
import os, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import desempenho


class RegraDoGit(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        self.t = Path(tmp.name).resolve()
        self.git("init", "-q", "--bare", "-b", "main", "origem.git")
        self.git("clone", "-q", "origem.git", "tarefa")
        os.chdir(self.t / "tarefa")
        for chave, valor in (("user.name", "fixture"), ("user.email", "fixture@example.invalid")):
            self.git("config", chave, valor)
        self.commit("VERSION", "1.0.0")
        self.git("push", "-q", "origin", "HEAD:main")
        self.git("checkout", "-qb", "feature/aurora")

    def git(self, *args):
        aqui = Path.cwd()
        cwd = aqui if self.t in (aqui, *aqui.parents) else self.t
        subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True)

    def commit(self, nome, texto):
        Path(nome).write_text(texto + "\n")
        self.git("add", nome)
        self.git("commit", "-qm", nome)

    def entrega(self, versao="1.0.1", juntar=True):
        self.commit("pao.txt", "pao")
        if versao:
            self.commit("VERSION", versao)
        self.git("push", "-q", "origin", "feature/aurora")
        if juntar:
            self.entrega_junta()

    def entrega_junta(self):
        """A junção acontece na origem, como num PR."""
        self.git("checkout", "-q", "--detach", "origin/main")
        self.git("merge", "-q", "--no-ff", "feature/aurora", "-m", "junta")
        self.git("push", "-q", "origin", "HEAD:main")
        self.git("checkout", "-q", "feature/aurora")

    def recusa(self, *trechos):
        falta = desempenho.falta_no_git()
        self.assertEqual(len(falta), len(trechos), falta)
        for linha, trecho in zip(falta, trechos):
            self.assertIn(trecho, linha)

    def test_arquivo_sem_commit(self):
        self.entrega()
        Path("solto.txt").write_text("x")
        self.recusa("arquivo sem commit: git status")

    def test_commit_sem_envio(self):
        self.entrega(juntar=False)
        self.commit("leite.txt", "leite")
        self.recusa("commit sem envio: git push -u origin feature/aurora", "sem junção na main")

    def test_versao_sem_subir_antes_e_depois_da_juncao(self):
        self.entrega(versao=None, juntar=False)
        self.recusa("versão sem subir", "sem junção")
        self.entrega_junta()
        self.recusa("versão sem subir")

    def test_ramo_sem_juncao(self):
        self.entrega(juntar=False)
        self.recusa("ramo feature/aurora sem junção na main: python3")

    def test_limpo_passa(self):
        self.recusa()  # ramo recém-aberto, sem mudança
        self.entrega()
        self.recusa()

    def test_sem_repositorio_passa(self):
        (self.t / "solta").mkdir()
        os.chdir(self.t / "solta")
        self.recusa()

    def test_sem_remoto_cobra_so_o_commit(self):
        self.entrega(juntar=False)
        self.git("remote", "remove", "origin")
        self.recusa()
        Path("solto.txt").write_text("x")
        self.recusa("arquivo sem commit: git status")

    def test_pasta_alheia_suja_nao_conta(self):
        self.entrega()
        self.git("worktree", "add", "-q", str(self.t / "alheia"), "-b", "feature/outra", "origin/main")
        (self.t / "alheia/sujo.txt").write_text("x")
        self.recusa()


if __name__ == "__main__":
    unittest.main()
