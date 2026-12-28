#!/usr/bin/env python3
"""Contrato de bin/escrita.py (A-12, E) e do que bin/spec.py soma a ele. Sem rede; cada caso monta o texto em TMPDIR."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ESCRITA = RAIZ / "bin/escrita.py"
NOMES = RAIZ / "bin/nomes.json"
SPEC = RAIZ / "bin/spec.py"
sys.path.insert(0, str(RAIZ / "bin"))
from test_spec import COMPLETA  # molde de spec válida; não copiamos o texto aqui

FRASE = "o supervisor Teo chamou a WORKER Caio, com Sonnet 5.6, e a SUPERVISOR Beatriz"


def roda(script, *args, env, cwd):
    r = subprocess.run([sys.executable, str(script), *args], cwd=cwd, env=env, text=True, capture_output=True, timeout=60)
    return r.returncode, r.stdout + r.stderr


class Base(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.d = Path(t.name)
        self.env = {**os.environ, "HOME": str(self.d), "FACTORY_SPECS_DIR": str(self.d / "specs")}

    def arquivo(self, nome, texto):
        p = self.d / nome; p.write_text(texto, encoding="utf-8"); return p

    def escrita(self, texto, nome="a.md"):
        return roda(ESCRITA, str(self.arquivo(nome, texto)), env=self.env, cwd=self.d)

    def spec(self, *args):
        return roda(SPEC, *args, env=self.env, cwd=self.d)


class Escrita(Base):
    def test_frase_do_pedido_da_quatro_erros(self):
        rc, out = self.escrita(FRASE + "\n")
        erros = [l for l in out.splitlines() if l.startswith("a.md:1:")]
        self.assertEqual(rc, 1, out)
        self.assertIn("ESCRITA=RECUSADA", out, out)
        self.assertEqual(len(erros), 4, out)
        self.assertEqual(sum("papel em minúsculas" in l for l in erros), 1, out)
        self.assertEqual(sum("gênero" in l for l in erros), 2, out)
        self.assertEqual(sum("modelo sem negrito" in l for l in erros), 1, out)

    def test_mesmas_palavras_em_codigo_ou_citacao_nao_dao_erro(self):
        texto = (f"Em crase: `{FRASE}`.\n\n```\n{FRASE}\n```\n\n"
                 f'Entre aspas: "{FRASE}" e “{FRASE}”.\n\n'
                 f"<!-- {FRASE} -->\n\nCom negrito: **Sonnet 5.6**.\n")
        rc, out = self.escrita(texto)
        self.assertEqual(rc, 0, out)
        self.assertIn("ESCRITA=OK", out, out)

    def test_papel_certo_passa(self):
        rc, out = self.escrita("O SUPERVISOR Caio e a SUPERVISORA Beatriz, com **Sonnet 5.6**, falam com o WORKER Caio.\n")
        self.assertEqual(rc, 0, out)
        self.assertIn("ESCRITA=OK", out, out)

    def test_nome_fora_da_lista_nao_da_erro_de_genero(self):
        self.assertNotIn("zoroastro", json.loads(NOMES.read_text(encoding="utf-8")))
        rc, out = self.escrita("A WORKER Zoroastro e a SUPERVISORA Zoroastro chegaram.\n")
        self.assertEqual(rc, 0, out)
        self.assertIn("ESCRITA=OK", out, out)

    def test_rotulo_de_ficha_nao_e_prosa(self):
        # a ficha da Factory escreve o papel como rótulo em todo registro: não é papel em minúsculas
        texto = ("Papel: worker Tito | agentspec:python:python-developer; leia a definição dele.\n\n## Papéis\n"
                 "- supervisor: Sandra | agentspec:architect:genai-architect\n"
                 "- worker: Tito | agentspec:python:python-developer\n"
                 "- juiz: Vera | agentspec:python:code-reviewer\n")
        rc, out = self.escrita(texto)
        self.assertEqual(rc, 0, out)
        self.assertIn("ESCRITA=OK", out, out)

    def test_nomes_json_tem_os_generos(self):
        nomes = json.loads(NOMES.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(nomes), 100)
        self.assertTrue(set(nomes.values()) <= {"m", "f"}, nomes)
        self.assertEqual((nomes["caio"], nomes["beatriz"]), ("m", "f"))

    def test_readme_do_repositorio_fica_com_zero_erros(self):
        rc, out = roda(ESCRITA, str(RAIZ / "README.md"), env=self.env, cwd=self.d)
        self.assertEqual(rc, 0, out)
        self.assertIn("ESCRITA=OK", out, out)


class Specs(Base):
    def com_erro(self):
        texto = COMPLETA.replace("## 1. Pedido\n", "## 1. Pedido\n\nO supervisor pediu isto.\n", 1)
        return texto, texto.split("\n").index("O supervisor pediu isto.") + 1

    def test_confere_soma_o_erro_de_escrita_com_a_linha(self):
        texto, linha = self.com_erro()
        rc, out = self.spec("confere", str(self.arquivo("spec.md", texto)))
        self.assertEqual(rc, 1, out)
        self.assertIn(f"ERRO linha {linha}: papel em minúsculas: supervisor", out, out)

    def test_confere_da_spec_sem_erro_passa(self):
        rc, out = self.spec("confere", str(self.arquivo("spec.md", COMPLETA)))
        self.assertEqual(rc, 0, out)

    def test_registro_recusa_o_erro_e_nao_rele_o_registrado(self):
        texto, linha = self.com_erro()
        pasta = self.d / "specs" / "999"; pasta.mkdir(parents=True)
        (pasta / "v1.md").write_text(texto, encoding="utf-8")  # registrada antes da conferência: não é relida
        rc, out = self.spec("registra", "999", str(self.arquivo("nova.md", COMPLETA)))
        self.assertEqual(rc, 0, out)
        self.assertIn("REGISTRADA", out, out)
        self.assertTrue((pasta / "v2.md").is_file(), out)
        rc, out = self.spec("registra", "999", str(self.arquivo("errada.md", texto)))
        self.assertEqual(rc, 1, out)
        self.assertIn(f"ERRO linha {linha}:", out, out)
        self.assertFalse((pasta / "v3.md").exists())


if __name__ == "__main__":
    unittest.main()
