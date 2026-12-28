"""A prova do teste-corrigido (folha.prova) roda numa cópia limpa do HEAD. Projeto Node tem node_modules fora do git:
sem a cópia, o eval não acha o `next` e a prova fica vermelha com código certo. A cópia usa o mesmo script do laço
(copy-node-modules.sh). Repositório descartável; nenhum comando da Factory real roda."""
import os, stat, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

SPEC = Path("cvg/tasks/T-20261225-ola.md")


def sh(cwd, *cmd):
    return subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, check=True).stdout


class ProvaComDependencias(unittest.TestCase):
    def setUp(self):
        import folha
        self.folha = folha
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.repo = Path(t.name, "repo")
        self.repo.mkdir()
        Path(self.repo, ".gitignore").write_text("node_modules/\n")
        Path(self.repo, "package.json").write_text("{}\n")
        # o binário do projeto fica só no node_modules (ignorado pelo git), como o `next` de um projeto Node
        Path(self.repo, "node_modules/.bin").mkdir(parents=True)
        ferramenta = Path(self.repo, "node_modules/.bin/tool")
        ferramenta.write_text("#!/bin/sh\necho ferramenta-ok\n")
        ferramenta.chmod(ferramenta.stat().st_mode | stat.S_IXUSR)
        sh(self.repo, "git", "init", "-q", "-b", "main")
        sh(self.repo, "git", "add", "-A")
        sh(self.repo, "git", "-c", "user.email=a@b", "-c", "user.name=a", "commit", "-qm", "base")
        # o eval de mentira: roda o binário do projeto a partir da raiz da cópia da prova
        self.stub = Path(t.name, "prova.sh")
        self.stub.write_text("node_modules/.bin/tool\n")
        self.antes = self.folha.PROVA_RUNNER
        self.folha.PROVA_RUNNER = self.stub
        self.addCleanup(setattr, self.folha, "PROVA_RUNNER", self.antes)

    def test_prova_do_head_recebe_node_modules_do_checkout(self):
        rc, saida = self.folha.prova(self.repo, SPEC, None)
        self.assertEqual(rc, 0, saida)
        self.assertIn("ferramenta-ok", saida)

    def test_checkout_segue_com_node_modules_e_limpo(self):
        rc, _ = self.folha.prova(self.repo, SPEC, None)
        self.assertEqual(rc, 0)
        self.assertTrue(Path(self.repo, "node_modules/.bin/tool").is_file(), "o checkout perdeu o node_modules")
        self.assertEqual(sh(self.repo, "git", "status", "--porcelain"), "", "a cópia sujou o checkout")


if __name__ == "__main__":
    unittest.main()
