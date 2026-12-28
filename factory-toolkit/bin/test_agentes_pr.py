"""sync --pr (um PR só enquanto aberto) e pendência que some quando a origem volta."""
import json, os, shutil, subprocess, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from test_agentes import Base, agente, git  # noqa: E402

CLI = Path(__file__).with_name("agentes.py")

GH = """#!/usr/bin/env python3
import sys, pathlib
log = pathlib.Path(__file__).with_name("gh.log"); a = sys.argv[1:]
with log.open("a") as f: f.write(" ".join(a[:2]) + "\\n")
aberto = pathlib.Path(__file__).with_name("aberto")
if a[:2] == ["pr", "list"]:
    print('[{"headRefName":"agentes/sync","url":"u1"}]' if aberto.exists() else "[]")
elif a[:2] == ["pr", "create"]:
    aberto.write_text("x"); print("u1")
"""


class Pr(Base):
    def setUp(self):
        super().setUp()
        self.fonte("a", {"agents/revisor.md": agente(corpo="um")})
        ferramenta = self.raiz / "ferramenta"
        (ferramenta / "bin").mkdir(parents=True)
        (ferramenta / "agentes").mkdir()
        shutil.copy(CLI, ferramenta / "bin/agentes.py")
        shutil.copy(self.dir / "fontes.json", ferramenta / "agentes/fontes.json")
        git(ferramenta, "init", "-q", "-b", "main")
        git(ferramenta, "add", "-A")
        git(ferramenta, "commit", "-qm", "base")
        self.origem = self.raiz / "origem.git"
        subprocess.run(["git", "clone", "-q", "--bare", str(ferramenta), str(self.origem)], check=True)
        git(ferramenta, "remote", "add", "origin", str(self.origem))
        self.ferramenta = ferramenta
        self.bin = self.raiz / "fake"
        self.bin.mkdir()
        (self.bin / "gh").write_text(GH)
        (self.bin / "gh").chmod(0o755)

    def pr(self):
        env = {**os.environ, "PATH": f"{self.bin}:{os.environ['PATH']}", "AGENTES_CACHE": str(self.raiz / "cache"),
               "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        env.pop("AGENTES_DIR", None)
        r = subprocess.run([sys.executable, str(self.ferramenta / "bin/agentes.py"), "sync", "--pr"], env=env, text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return r.stdout

    def criados(self):
        return (self.bin / "gh.log").read_text().count("pr create")

    def test_um_pr_so_enquanto_aberto(self):
        self.assertIn("u1", self.pr())
        self.assertEqual(self.criados(), 1)
        ponta = git(self.origem, "rev-parse", "agentes/sync")
        self.assertIn("u1", self.pr())
        self.assertEqual(self.criados(), 1)
        self.escrever("a", {"agents/revisor.md": agente(corpo="dois")})
        self.pr()
        self.assertEqual(self.criados(), 1)
        self.assertNotEqual(git(self.origem, "rev-parse", "agentes/sync"), ponta)
        self.assertIn("dois", git(self.origem, "show", "agentes/sync:agentes/def/a/revisor.md"))
        self.assertEqual(git(self.ferramenta, "worktree", "list").count("\n"), 0)

    def test_sem_mudanca(self):
        self.pr()
        git(self.origem, "update-ref", "refs/heads/main", "refs/heads/agentes/sync")
        (self.bin / "aberto").unlink()
        self.assertIn("SEM MUDANCA", self.pr())
        self.assertEqual(self.criados(), 1)


class Pendencia(Base):
    def test_pendencia_some_quando_a_origem_volta(self):
        self.fonte("a", {"agents/revisor.md": agente(corpo="um")})
        self.cli("sync")
        self.escrever("a", {"agents/revisor.md": agente(corpo="um https://exemplo.invalid/x")})
        self.assertIn("PENDENTE revisor", self.cli("sync"))
        self.escrever("a", {"agents/revisor.md": agente(corpo="um")})
        self.assertNotIn("PENDENTE", self.cli("sync"))
        self.assertFalse((self.dir / "pendentes/revisor.md").exists())


del Base


if __name__ == "__main__":
    unittest.main()
