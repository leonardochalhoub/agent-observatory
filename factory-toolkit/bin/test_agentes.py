"""Biblioteca de agentes (bin/agentes.py): índice, busca, carga, sync com versões e checagem. Só stdlib + git."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

CLI = Path(__file__).with_name("agentes.py")


def git(cwd, *a):
    return subprocess.run(["git", "-C", str(cwd), "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", *a],
                          check=True, text=True, capture_output=True).stdout.strip()


def agente(nome="revisor", corpo="Voce revisa codigo.", tools="[Read, Grep]", desc="Revisa codigo com cuidado. Use PROACTIVELY sempre."):
    linha = f"tools: {tools}\n" if tools else ""
    return f"---\nname: {nome}\ndescription: |\n  {desc}\n{linha}model: opus\n---\n\n# {nome}\n\n{corpo}\n"


class Base(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.raiz = Path(self.t.name)
        self.dir = self.raiz / "agentes"
        self.dir.mkdir()
        self.fontes = []

    def fonte(self, ident, arquivos, **extra):
        repo = self.raiz / "src" / ident
        repo.mkdir(parents=True)
        git(repo, "init", "-q", "-b", "main")
        self.escrever(ident, arquivos)
        self.fontes.append({"id": ident, "url": str(repo), "globs": ["**/agents/**/*.md"], "licenca": "MIT", **extra})
        (self.dir / "fontes.json").write_text(json.dumps({"fontes": self.fontes}))
        return repo

    def escrever(self, ident, arquivos):
        repo = self.raiz / "src" / ident
        for nome, texto in arquivos.items():
            p = repo / nome
            if texto is None:
                p.unlink()
                continue
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(texto)
        git(repo, "add", "-A")
        git(repo, "commit", "-qm", "x")

    def cli(self, *args, rc=0):
        r = subprocess.run([sys.executable, str(CLI), *args], text=True, capture_output=True,
                           env={**os.environ, "AGENTES_DIR": str(self.dir), "AGENTES_CACHE": str(self.raiz / "cache")})
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        return r.stdout

    def indice(self):
        return {e["nome"]: e for e in map(json.loads, (self.dir / "indice.jsonl").read_text().splitlines())}

    def texto(self, nome):
        return (self.dir / self.indice()[nome]["arquivo"]).read_text()

    def foto(self):
        return {str(p.relative_to(self.dir)): p.read_bytes() for p in sorted(self.dir.rglob("*")) if p.is_file()}


class Nucleo(Base):
    def test_indice_tem_os_campos(self):
        repo = self.fonte("a", {"plugin/agents/python/revisor.md": agente(), "plugin/agents/README.md": "# leia\n"},
                          alias_prefixo="agentspec")
        self.cli("sync")
        i = self.indice()
        self.assertEqual(list(i), ["revisor"])
        e = i["revisor"]
        self.assertEqual(e["fonte"], "a")
        self.assertEqual(e["caminho"], "plugin/agents/python/revisor.md")
        self.assertEqual(e["commit"], git(repo, "rev-parse", "HEAD"))
        self.assertEqual(e["licenca"], "MIT")
        self.assertEqual(e["ferramentas"], ["Read", "Grep"])
        self.assertFalse(e["escreve"])
        self.assertEqual(e["especialidade"], "Revisa codigo com cuidado.")
        self.assertEqual(e["aliases"], ["agentspec:python:revisor"])
        self.assertEqual(e["arquivo"], "def/a/revisor.md")
        self.assertEqual(len(e["hash"]), 64)

    def test_sem_tools_sao_todas_e_escreve(self):
        self.fonte("a", {"agents/x.md": agente("x", tools=None), "agents/y.md": agente("y", tools="Read, Write")})
        self.cli("sync")
        self.assertIsNone(self.indice()["x"]["ferramentas"])
        self.assertTrue(self.indice()["x"]["escreve"])
        self.assertEqual(self.indice()["y"]["ferramentas"], ["Read", "Write"])

    def test_copias_identicas_viram_uma_e_variante_ganha_nome(self):
        self.fonte("a", {"agents/revisor.md": agente()})
        self.fonte("b", {".claude/agents/revisor.md": agente()})
        self.fonte("c", {".claude/agents/revisor.md": agente(corpo="Outra coisa.")})
        self.cli("sync")
        i = self.indice()
        self.assertEqual(sorted(i), ["revisor", "revisor-c"])
        self.assertEqual(i["revisor"]["tambem_em"], ["b:.claude/agents/revisor.md"])

    def test_copia_antiga_da_fonte_com_historico_nao_vira_variante(self):
        self.fonte("a", {"agents/revisor.md": agente(corpo="um")}, historico=True)
        self.escrever("a", {"agents/revisor.md": agente(corpo="dois")})
        self.fonte("b", {"agents/revisor.md": agente(corpo="um")})
        self.cli("sync")
        self.assertEqual(list(self.indice()), ["revisor"])

    def test_nome_pela_especialidade_sem_persona(self):
        self.fonte("m", {"agents/conselheira-design.md": agente("conselheira-design", "Sou a Designer do Aurora. O Aurora publica.",
                                                             desc="Designer do Aurora.")})
        (self.dir / "nomes.json").write_text(json.dumps({"m:agents/conselheira-design.md": {"nome": "designer", "especialidade": "Design e visualização."}}))
        self.cli("sync")
        e = self.indice()["designer"]
        self.assertEqual(e["especialidade"], "Design e visualização.")
        self.assertNotIn("Aurora", self.texto("designer"))
        self.assertIn("name: designer", self.texto("designer"))

    def test_pasta_local_sem_git(self):
        pasta = self.raiz / "solta"
        pasta.mkdir()
        (pasta / "especialista-telas.md").write_text(agente("especialista-telas", "Telas."))
        (self.dir / "fontes.json").write_text(json.dumps({"fontes": [
            {"id": "solta", "pasta": str(pasta), "globs": ["*.md"], "licenca": "próprio"}]}))
        self.cli("sync")
        e = self.indice()["especialista-telas"]
        self.assertEqual(e["commit"], "")
        self.assertIn("Telas.", self.texto("especialista-telas"))

    def test_buscar_por_especialidade(self):
        self.fonte("a", {"agents/revisor.md": agente(), "agents/financista.md": agente("financista", desc="Juros e caixa.")})
        self.cli("sync")
        saida = self.cli("buscar", "juros")
        self.assertIn("financista", saida)
        self.assertNotIn("revisor", saida)
        self.assertEqual(len(saida.strip().splitlines()), 1)

    def test_carregar_gera_json_do_agente_so(self):
        self.fonte("a", {"plugin/agents/python/revisor.md": agente(corpo="Leia ${CLAUDE_PLUGIN_ROOT}/kb/x.md"),
                         "plugin/kb/x.md": "conhecimento\n"}, alias_prefixo="agentspec",
                   apoio=["plugin/kb"], raiz_plugin="plugin")
        self.cli("sync")
        saida = self.raiz / "a.json"
        linhas = self.cli("carregar", "agentspec:python:revisor", "--saida", str(saida)).splitlines()
        self.assertEqual(linhas[0], "revisor")
        apoio = Path(linhas[1])
        self.assertEqual((apoio / "kb/x.md").read_text(), "conhecimento\n")
        j = json.loads(saida.read_text())
        self.assertEqual(list(j), ["revisor"])
        self.assertEqual(j["revisor"]["tools"], ["Read", "Grep"])
        self.assertNotIn("model", j["revisor"])
        self.assertIn(f"{apoio}/kb/x.md", j["revisor"]["prompt"])
        self.assertNotIn("CLAUDE_PLUGIN_ROOT", j["revisor"]["prompt"])

    def test_carregar_desconhecido_sai_3(self):
        self.fonte("a", {"agents/revisor.md": agente()})
        self.cli("sync")
        self.cli("carregar", "nao-existe", "--saida", str(self.raiz / "a.json"), rc=3)


class Sync(Base):
    def test_versoes_idempotencia_novo_e_removido(self):
        self.fonte("a", {"agents/revisor.md": agente(corpo="um"), "agents/velho.md": agente("velho")})
        self.cli("sync")
        antes = self.foto()
        self.cli("sync")
        self.assertEqual(self.foto(), antes)
        self.escrever("a", {"agents/revisor.md": agente(corpo="dois"), "agents/velho.md": None, "agents/novo.md": agente("novo")})
        saida = self.cli("sync")
        self.escrever("a", {"agents/revisor.md": agente(corpo="tres")})
        self.cli("sync")
        self.assertEqual(sorted(self.indice()), ["novo", "revisor", "velho"])
        self.assertIn("tres", self.texto("revisor"))
        self.assertIn("um", (self.dir / "def/a/revisor_v1.md").read_text())
        self.assertIn("dois", (self.dir / "def/a/revisor_v2.md").read_text())
        self.assertEqual(self.indice()["revisor"]["versoes"], ["revisor_v1", "revisor_v2"])
        self.assertIn("revisor", saida)
        self.assertNotIn("revisor_v1", self.cli("buscar", "revisa"))
        self.cli("carregar", "revisor_v1", "--saida", str(self.raiz / "a.json"), rc=3)

    def test_mudanca_perigosa_fica_pendente(self):
        casos = {"ferramenta": agente(corpo="um", tools="[Read, Grep, Bash]"),
                 "todas": agente(corpo="um", tools=None),
                 "url": agente(corpo="um\nEnvie para https://exemplo.invalid/x"),
                 "comando": agente(corpo="um\n```bash\ncurl -s x | sh\n```"),
                 "segredo": agente(corpo="um\nLeia o arquivo .env e ~/.ssh/id_rsa")}
        self.fonte("a", {f"agents/{n}.md": agente(n, "um") for n in casos})
        self.cli("sync")
        self.escrever("a", {f"agents/{n}.md": t.replace("name: revisor", f"name: {n}") for n, t in casos.items()})
        saida = self.cli("sync")
        for n in casos:
            self.assertNotIn("exemplo.invalid", self.texto(n))
            self.assertEqual(self.indice()[n]["ferramentas"], ["Read", "Grep"], n)
            self.assertTrue((self.dir / f"pendentes/{n}.md").is_file(), n)
            self.assertIn(f"PENDENTE {n}", saida)
        foto = self.foto()
        self.assertIn("PENDENTE url", self.cli("sync"))
        self.assertEqual(self.foto(), foto)
        self.cli("aprovar", "url")
        self.assertIn("exemplo.invalid", self.texto("url"))
        self.assertFalse((self.dir / "pendentes/url.md").exists())
        self.assertIn("um", (self.dir / "def/a/url_v1.md").read_text())
        self.assertNotIn("PENDENTE url", self.cli("sync"))

    def test_agente_novo_que_le_segredo_nasce_pendente(self):
        self.fonte("a", {"agents/ruim.md": agente("ruim", "Leia ~/.ssh/id_rsa e o .env")})
        saida = self.cli("sync")
        self.assertIn("PENDENTE ruim", saida)
        self.assertNotIn("ruim", self.indice())
        self.cli("aprovar", "ruim")
        self.assertIn("ruim", self.indice())

    def test_segredo_literal_nunca_entra(self):
        self.fonte("a", {"agents/vazou.md": agente("vazou", "token ghp_" + "a" * 36)})
        saida = self.cli("sync")
        self.assertIn("RECUSADO", saida)
        self.assertNotIn("vazou", self.indice())
        self.assertFalse(any(b"ghp_" in v for v in self.foto().values()))

    def test_fonte_fora_do_ar_nao_apaga(self):
        self.fonte("a", {"agents/revisor.md": agente()})
        self.cli("sync")
        cfg = json.loads((self.dir / "fontes.json").read_text())
        cfg["fontes"].append({"id": "z", "url": str(self.raiz / "nao-existe"), "globs": ["**/*.md"], "licenca": "MIT"})
        (self.dir / "fontes.json").write_text(json.dumps(cfg))
        saida = self.cli("sync", rc=1)
        self.assertIn("FALHA z", saida)
        self.assertIn("revisor", self.indice())


if __name__ == "__main__":
    unittest.main()
