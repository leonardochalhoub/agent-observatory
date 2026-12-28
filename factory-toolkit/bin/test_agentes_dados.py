"""Guarda do acervo commitado em agentes/: índice e arquivos batem, sem segredo, sem o nome 'Aurora' como persona."""
import hashlib, json, re, unittest
from pathlib import Path

DIR = Path(__file__).resolve().parent.parent / "agentes"
SEGREDO = re.compile(r"ghp_[A-Za-z0-9]{30}|github_pat_[A-Za-z0-9_]{30}|\bsk-[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----")
ANTIGOS = ("claude-best-practices-specialist", "agentspec:python:python-developer",
           "agentspec:dev:shell-script-specialist", "agentspec:architect:genai-architect",
           "especialista-telas", "especialista-dados-ts", "designer", "administrador", "financista")


class Acervo(unittest.TestCase):
    def setUp(self):
        self.indice = [json.loads(l) for l in (DIR / "indice.jsonl").read_text().splitlines()]

    def test_indice_bate_com_os_arquivos(self):
        nomes = [e["nome"] for e in self.indice]
        self.assertEqual(len(nomes), len(set(nomes)))
        for e in self.indice:
            texto = (DIR / e["arquivo"]).read_text()
            self.assertEqual(hashlib.sha256(texto.encode()).hexdigest(), e["hash"], e["nome"])
            self.assertNotRegex(e["nome"] + e["especialidade"] + texto, r"\bAurora\b", e["nome"])
            self.assertTrue(e["especialidade"] and e["licenca"], e["nome"])

    def test_ids_exigidos_seguem_aceitos(self):
        conhecidos = {x for e in self.indice for x in (e["nome"], *e["aliases"])}
        self.assertEqual([a for a in ANTIGOS if a not in conhecidos], [])
        self.assertEqual(sum(e["fonte"] == "agentspec" for e in self.indice), 58)

    def test_sem_segredo(self):
        for p in DIR.rglob("*"):
            if p.is_file():
                self.assertIsNone(SEGREDO.search(p.read_text(errors="ignore")), str(p))


if __name__ == "__main__":
    unittest.main()
