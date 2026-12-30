#!/usr/bin/env python3
"""Trava formas-de-proc: código que lê o comando de outro processo pede as formas reais de /proc na spec."""
import sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import folha  # noqa: E402
import travas  # noqa: E402
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

LE = 'partes = Path(f"/proc/{pid}/cmdline").read_bytes()\n'
SECAO = "## Formas lidas de /proc\nLidas em 25/12:\n- `/bin/bash -c source snap.sh && eval 'npm test'`\n\n"


class FormasDeProc(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.raiz = Path(t.name)
        (self.raiz / "bin").mkdir()

    def frase(self, codigo=LE, corpo="Conta o comando da sessão.\n", chave="touches_paths", secao=""):
        (self.raiz / "bin/vigia.py").write_text(codigo)
        (self.raiz / "spec.md").write_text(f"---\n{chave}:\n  - bin/vigia.py\n---\n\n## Goal\n{corpo}\n{secao}## Fim\n")
        return travas.formas_de_proc("spec.md", str(self.raiz))

    def test_recusa_sem_as_formas(self):
        self.assertIn("Formas lidas de /proc", self.frase())
        self.assertIn("bin/vigia.py", self.frase(chave="creates_paths"))

    def test_passa_com_data_e_forma_entre_crases(self):
        self.assertEqual(self.frase(secao=SECAO), "")

    def test_secao_sem_data_ou_sem_forma_nao_vale(self):
        self.assertTrue(self.frase(secao=SECAO.replace("Lidas em 25/12:\n", "")))
        self.assertTrue(self.frase(secao="## Formas lidas de /proc\nLidas em 25/12.\n\n"))

    def test_forma_de_outra_secao_nao_vale(self):
        self.assertTrue(self.frase(secao="## Formas lidas de /proc\nLidas em 25/12.\n## Outra\n- `npm test`\n"))

    def test_contrato_comum_passa(self):
        self.assertEqual(self.frase(codigo="x = 1\n"), "")
        self.assertEqual(self.frase(codigo="# fala de cmdline e de /proc sem ler\n"), "")
        self.assertEqual(self.frase(corpo="Muda a cor.\n"), "")

    def test_arquivo_de_teste_tocado_nao_dispara(self):
        (self.raiz / "bin/test_x.py").write_text(LE)
        (self.raiz / "spec.md").write_text("---\ntouches_paths:\n  - bin/test_x.py\n---\ncomando\n")
        self.assertEqual(travas.formas_de_proc("spec.md", str(self.raiz)), "")

    def test_preflight_recusa_e_grava_a_licao(self):
        self.frase()
        anotado = []
        original = folha.licao.anota
        folha.licao.anota = anotado.append
        self.addCleanup(setattr, folha.licao, "anota", original)
        erro, aviso = folha.trava_do_contrato("spec.md", self.raiz, (self.raiz / "spec.md").read_text(), "ferramenta-S")
        self.assertIn("formas-de-proc", erro or "")
        self.assertIsNone(aviso)
        self.assertEqual([a["fato"] for a in anotado], ["barrou"])


if __name__ == "__main__":
    unittest.main()
