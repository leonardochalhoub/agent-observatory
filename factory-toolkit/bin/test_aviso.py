#!/usr/bin/env python3
"""Factory atualizada: quem começou antes da mudança é avisado, uma vez por versão, do que reler.

Hermético: a Factory é uma cópia deste checkout num repositório temporário, com o origin/main dela."""
import shutil, subprocess, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_folha  # noqa: E402 (o módulo, não as classes: importadas, os testes delas rodariam aqui de novo)

RAIZ = Path(__file__).resolve().parent.parent
LICAO = "skills/factory-licoes/licoes/999-licao-nova.md"
AVISO = "FACTORY ATUALIZADA"


class Aviso(test_folha.Base):
    def setUp(self):
        super().setUp()
        self.commit("spec.md", test_folha.BOM)
        self.factory = Path(self.t.name, "factory")
        for parte in ("bin", "skills"):
            shutil.copytree(RAIZ / parte, self.factory / parte, symlinks=True, ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(RAIZ / "config", self.factory / "config")
        self.na_factory("init", "-q")
        self.publica("bin/nada.txt", "1")

    def na_factory(self, *a):
        return subprocess.run(["git", "-C", str(self.factory), *a], env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def publica(self, nome, texto):
        """Um merge na Factory: commit e origin/main no commit novo."""
        arq = self.factory / nome
        arq.parent.mkdir(parents=True, exist_ok=True)
        with arq.open("a") as f:
            f.write(texto)
        self.na_factory("add", "-A")
        self.na_factory("commit", "-qm", nome)
        self.na_factory("update-ref", "refs/remotes/origin/main", "HEAD")

    def folha(self, cwd=None):
        r = subprocess.run([sys.executable, str(self.factory / "bin/folha.py"), "testes", "spec.md"],
                           cwd=cwd or self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)  # aviso nunca bloqueia
        self.assertIn("TESTES=OK", r.stdout)
        return r.stderr

    def test_a_primeira_folha_guarda_a_versao_calada_e_sem_sujar(self):
        self.assertNotIn(AVISO, self.folha())
        self.assertNotIn(AVISO, self.folha())
        self.assertEqual(self.git("status", "--porcelain"), "")

    def test_mostra_uma_vez_por_versao_o_que_reler(self):
        self.folha()
        self.publica(LICAO, "lição\n")
        self.publica("skills/factory/SKILL.md", "\nregra nova\n")
        self.publica("bin/outro.py", "x = 1\n")
        saida = self.folha()
        self.assertEqual(saida.count(AVISO), 1, saida)
        for arq in (LICAO, "skills/factory/SKILL.md"):
            self.assertIn(str(self.factory.resolve() / arq), saida)
        self.assertNotIn("outro.py", saida)
        self.assertNotIn(AVISO, self.folha())
        self.publica(LICAO, "mais\n")
        saida = self.folha()
        self.assertIn(LICAO, saida)
        self.assertNotIn("factory/SKILL.md", saida)

    def test_mudanca_so_de_codigo_nao_avisa(self):
        self.folha()
        self.publica("bin/outro.py", "x = 1\n")
        self.assertNotIn(AVISO, self.folha())

    def test_cada_worktree_tem_a_sua_versao_vista(self):
        self.folha()
        self.publica(LICAO, "lição\n")
        outra = Path(self.t.name, "arvore")
        self.git("worktree", "add", "-q", "--detach", str(outra))
        self.assertNotIn(AVISO, self.folha(outra))  # nasceu já na versão nova
        self.assertIn(AVISO, self.folha())

    def test_o_que_nao_se_le_nao_derruba(self):
        self.folha()
        marca = self.d / ".git/factory-vista"
        self.assertTrue(marca.is_file())
        marca.write_text("lixo que não é commit\n")
        self.publica(LICAO, "lição\n")
        self.folha()  # sem versão anterior válida: recomeça
        self.assertNotIn(AVISO, self.folha())
        self.na_factory("update-ref", "-d", "refs/remotes/origin/main")
        self.folha()


if __name__ == "__main__":
    unittest.main()
