"""Portão e carga: folha.py aceita a biblioteca, claude.sh carrega a definição escolhida; ajustes do sync real."""
import json, os, subprocess, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402
from test_agentes import Base, agente  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
MOTOR = RAIZ / ".agents/skills/task-loop/scripts/engines/claude.sh"


def spec(especialista):
    return f"## Papéis\n- supervisor: Lia | genai-architect\n- worker: Ana | {especialista}\n- juiz: Vera | revisor\n"


class Portao(Base):
    def setUp(self):
        super().setUp()
        self.fonte("a", {"agents/x/genai-architect.md": agente("genai-architect"), "agents/revisor.md": agente(corpo="um"),
                         "agents/designer.md": agente("designer", "Telas.")})
        self.cli("sync")
        self.escrever("a", {"agents/revisor.md": agente(corpo="dois")})
        self.cli("sync")
        self.proj = self.raiz / "proj"
        (self.proj / "factory").mkdir(parents=True)

    def problemas(self, especialista):
        codigo = ("import sys,json;from pathlib import Path;sys.path.insert(0,sys.argv[1]);import folha;"
                  "print(json.dumps(folha.problemas_dos_papeis(sys.argv[2], Path(sys.argv[3]))))")
        r = subprocess.run([sys.executable, "-c", codigo, str(RAIZ / "bin"), spec(especialista), str(self.proj)],
                           env={**os.environ, "AGENTES_DIR": str(self.dir)}, text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout)

    def test_aceita_qualquer_agente_do_indice(self):
        self.assertEqual(self.problemas("designer"), [])

    def test_recusa_desconhecido_e_versao_antiga(self):
        self.assertTrue(self.problemas("nao-existe"))
        self.assertTrue(self.problemas("revisor_v1"))

    def test_projeto_sem_definicao_vale_se_esta_na_biblioteca(self):
        (self.proj / "factory/catalog.yaml").write_text(
            "roles:\n  r:\n    - { agent: designer, origin: projeto }\n    - { agent: so-do-projeto, origin: projeto }\n")
        self.assertEqual(self.problemas("designer"), [])
        self.assertTrue(self.problemas("so-do-projeto"))

    def motor(self, nome, work=None, rc=0):
        work = work or self.proj
        stub = self.raiz / "claude-falso"
        stub.write_text('#!/usr/bin/env python3\nimport sys,json,pathlib\na=sys.argv[1:]\n'
                        'if "--agents" in a: a.append("JSON="+pathlib.Path(a[a.index("--agents")+1]).read_text())\n'
                        f'pathlib.Path({str(self.raiz / "args.json")!r}).write_text(json.dumps(a))\n')
        stub.chmod(0o755)
        (self.raiz / "p.txt").write_text("faça")
        r = subprocess.run(["bash", str(MOTOR), "--prompt-file", str(self.raiz / "p.txt"), "--workdir", str(work), "--model", "haiku"],
                           env=com_supervisor({**os.environ, "AGENTES_DIR": str(self.dir), "CVG_CLAUDE_CMD": str(stub)}, self.raiz / "n.jsonl", nome),
                           text=True, capture_output=True)
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        return json.loads((self.raiz / "args.json").read_text()) if rc == 0 else r.stderr

    def test_motor_carrega_da_biblioteca(self):
        a = self.motor("designer")
        self.assertEqual(a[a.index("--agent") + 1], "designer")
        dados = json.loads(a[-1][5:])
        self.assertEqual(list(dados), ["designer"])
        self.assertIn("Telas.", dados["designer"]["prompt"])

    def test_motor_nao_troca_o_agente_do_projeto(self):
        d = self.proj / ".claude/agents"
        d.mkdir(parents=True)
        (d / "designer.md").write_text(agente("designer", "do projeto"))
        self.assertNotIn("--agents", self.motor("designer"))
        self.assertIn("não está na biblioteca", self.motor("outro-qualquer", rc=2))


class Ajustes(Base):
    def test_apoio_por_plugin_e_alias_sem_sufixo(self):
        self.fonte("p", {"plugins/seg/agents/x.md": agente("x", "Rode ${CLAUDE_PLUGIN_ROOT}/scripts/s.sh"),
                         "plugins/seg/scripts/s.sh": "echo oi\n",
                         "ua-plugin/agents/guia.md": agente("guia", "Guia.")}, alias_plugin=True)
        self.cli("sync")
        saida = self.raiz / "a.json"
        apoio = Path(self.cli("carregar", "seg:x", "--saida", str(saida)).splitlines()[1])
        self.assertEqual((apoio / "scripts/s.sh").read_text(), "echo oi\n")
        self.assertIn(f"{apoio}/scripts/s.sh", json.loads(saida.read_text())["x"]["prompt"])
        self.assertIn("ua:guia", self.indice()["guia"]["aliases"])
        foto = self.foto()
        self.cli("sync")
        self.assertEqual(self.foto(), foto)

    def test_descobrir_pula_repo_vazio(self):
        bindir = self.raiz / "bin"
        bindir.mkdir()
        gh = bindir / "gh"
        gh.write_text('#!/bin/sh\necho \'[{"name":"vazio","defaultBranchRef":{"name":""}}]\'\n')
        gh.chmod(0o755)
        (self.dir / "fontes.json").write_text(json.dumps({"fontes": [], "descobrir": {"dono": "d", "licenca": "x", "globs": ["**/*.md"]}}))
        antes = os.environ["PATH"]
        os.environ["PATH"] = f"{bindir}:{antes}"
        self.addCleanup(os.environ.__setitem__, "PATH", antes)
        self.assertNotIn("FALHA", self.cli("sync"))


del Base


if __name__ == "__main__":
    unittest.main()
