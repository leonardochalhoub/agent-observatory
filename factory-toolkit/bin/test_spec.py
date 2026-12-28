"""Spec registrada (dono, 24/12/2026): conferidor, registro com versões e modelo. Todos os dados são inventados."""
import ast
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SCRIPT = RAIZ / "bin/spec.py"
REAIS = Path(os.path.expanduser("~")) / ".local/share/agent-observatory-specs"  # só leitura; nunca vai para o repositório
# a F63 é anterior à conferência da escrita (A-12) e não é relida
ARQUIVOS_REAIS = ("SPEC_F61_ORDEM_DO_QUADRO.md", "SPEC_F64_SPEC_NA_TAREFA.md")

FICHA = """- **Tarefa:** 999
- **Versão:** 1
- **Data:** 24/12/2026 10:00
- **Autor:** Bot Professor
- **Factory:** Agent Observatory
- **Pontos:** 8
- **Prazo:** 2 h 30 previstos, teto de 5 h
- **Risco:** nenhum
"""

COMPLETA = "# Spec de exemplo, em português simples\n\n" + FICHA + """
## 1. Pedido
- **P1** · você, 24/12/2026 09:00, chat do Professor: "quero que toda tarefa saia de uma spec"
- **P2** · você, 24/12/2026 09:05, chat do Professor: "o conferidor recusa o que falta"

## 2. Objetivo

Nenhuma tarefa nova começa sem a spec registrada, e a spec sempre tem o mesmo formato.

## 3. Escopo

**Dentro**

- O modelo e o conferidor.

**Fora**

- A tela da tarefa.

## 4. Requisitos

**Registro**

- **R-1.** Tarefa nova **DEVE** ter a spec conferida antes de começar. [P1, D1] Prova: A-1.
- **R-2.** A versão anterior **NÃO DEVE** ser alterada. [P2, F1] Prova: A-2.

## 5. Critérios de aceite

- **A-1.** Spec com seção faltando é recusada, e a mensagem diz qual falta.
- **A-2.** Registrar de novo cria a versão seguinte e deixa a anterior igual.

## 6. Partes e prazo

- **1. `spec-registrada`** (Factory): o modelo e o conferidor. R-1 e R-2.

## 7. Decisões

- **D1** · 24/12/2026: a regra vale para toda tarefa nova.

## 8. Referências

- **F1** · medida, 24/12/2026 09:30: exemplo inventado para o teste.

## 9. Versões

- **v1** · 24/12/2026 10:00: primeira.

## Anexo técnico, para os agentes

Texto livre, que o conferidor não lê. ## 1. Pedido aqui não conta.
"""

# 1 ponto: cinco seções (D2), numeração mantida, meia página
MEIA = "# Trocar o texto de um botão\n\n" + FICHA.replace("**Pontos:** 8", "**Pontos:** 1") + """
## 1. Pedido
- **P1** · você, 24/12/2026 09:00, chat do Professor: "o botão de pedidos diz Salvar, e não Gravar"

## 2. Objetivo

O botão de salvar pedidos mostra "Salvar", como no resto da Factory. Não muda mais nada na tela.

## 4. Requisitos

- **R-1.** O botão **DEVE** dizer "Salvar". [P1] Prova: A-1.
- **R-2.** O botão **NÃO DEVE** dizer "Gravar". [P1] Prova: A-1.

## 5. Critérios de aceite

- **A-1.** O texto do botão, na tela de pedidos, é "Salvar" e não "Gravar".

## 6. Partes e prazo

- **1. `botao-salvar`** (painel, tela): o texto do botão, nos três idiomas. R-1 e R-2.

Conta de tempo: uma parte, poucos minutos. Ninguém precisa de mais do que isto para começar.
"""


def troca(texto, de, para):
    assert de in texto, de  # o teste não pode trocar nada que não existe
    return texto.replace(de, para, 1)


class Base(unittest.TestCase):
    def setUp(self):
        self.assertTrue(SCRIPT.is_file(), f"falta {SCRIPT}")
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.specs = self.raiz / "specs"

    def arquivo(self, nome, texto):
        caminho = self.raiz / nome
        if isinstance(texto, bytes):
            caminho.write_bytes(texto)
        else:
            caminho.write_text(texto, encoding="utf-8")
        return caminho

    def spec(self, *args, rc=0):
        amb = {"PATH": os.environ.get("PATH", ""), "HOME": str(self.raiz), "FACTORY_SPECS_DIR": str(self.specs),
               "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        r = subprocess.run([sys.executable, str(SCRIPT), *args], cwd=self.raiz, env=amb, text=True,
                           capture_output=True, timeout=20)
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r

    def versoes(self, tarefa=999):
        pasta = self.specs / str(tarefa)
        return sorted(p.name for p in pasta.glob("v*.md")) if pasta.exists() else []


class Conferidor(Base):
    def confere(self, texto, rc=1):
        return self.spec("confere", str(self.arquivo("spec.md", texto)), rc=rc).stdout

    def test_completa_e_meia_pagina_de_um_ponto_passam(self):
        self.assertIn("OK", self.confere(COMPLETA, rc=0))
        self.assertIn("OK", self.confere(MEIA, rc=0))

    def test_um_ponto_pode_pular_so_as_quatro_que_d2_nao_lista(self):
        self.confere(troca(MEIA, "## 4. Requisitos", "## 3. Requisitos"), rc=1)  # sem mudar o número das outras
        self.confere(troca(MEIA, "**Pontos:** 1", "**Pontos:** 3"), rc=1)  # 3 pontos: as nove são obrigatórias
        self.confere(troca(MEIA, "## 6. Partes e prazo", "## 9. Partes e prazo"), rc=1)

    def test_tres_pontos_exigem_as_nove_secoes_em_ordem(self):
        sem_escopo = re.sub(r"## 3\. Escopo.*?(?=## 4\.)", "", COMPLETA, flags=re.S)
        self.assertNotIn("## 3. Escopo", sem_escopo)
        self.assertIn("ERRO", self.confere(troca(sem_escopo, "**Pontos:** 8", "**Pontos:** 3")))
        self.assertIn("ERRO", self.confere(troca(COMPLETA, "## 4. Requisitos", "## 4. Requisito")))
        self.assertIn("ERRO", self.confere(troca(COMPLETA, "## 4. Requisitos", "## 9. Requisitos")))

    def test_ficha_seguida_de_como_ler_passa(self):
        # a ficha é a primeira lista de "- **"; o texto que vem depois dela, antes da seção 1, é aceito e ignorado
        texto = troca(COMPLETA, "\n## 1. Pedido", "\nComo ler: **P** é palavra de exemplo, **D** é decisão de exemplo.\n\n## 1. Pedido")
        self.assertIn("OK", self.confere(texto, rc=0))

    def test_item_de_lista_que_comeca_por_fora_e_ignorado(self):
        # "- **Fora ...:**" não tem número: não é item F, nem de P, D, A ou R
        texto = troca(COMPLETA, "- A tela da tarefa.", "- A tela da tarefa.\n- **Fora do produto:** um texto de exemplo, sem número.")
        self.assertIn("OK", self.confere(texto, rc=0))

    def test_recusa_cada_falta_com_linha(self):
        casos = {
            "requisito sem DEVE": troca(COMPLETA, "**DEVE** ter a spec", "deve ter a spec"),
            "requisito sem citação": troca(COMPLETA, "[P1, D1] Prova: A-1.", "Prova: A-1."),
            "requisito sem prova": troca(COMPLETA, " Prova: A-1.\n", "\n"),
            "citação que não existe": troca(COMPLETA, "[P1, D1]", "[P1, D9]"),
            "citação de seção errada": troca(COMPLETA, "[P2, F1]", "[P2, P7]"),
            "item sem texto": troca(COMPLETA, "- **D1** · 24/12/2026: a regra vale para toda tarefa nova.", "- **D1** ·"),
            "prova que não existe": troca(COMPLETA, "Prova: A-2.", "Prova: A-9."),
            "critério sem requisito": troca(COMPLETA, "## 6. Partes", "- **A-3.** Algo que ninguém cita.\n\n## 6. Partes"),
            "requisito fora de ordem": troca(COMPLETA, "- **R-2.**", "- **R-3.**"),
            "pedido sem aspas": troca(COMPLETA, '"quero que toda tarefa saia de uma spec"', "quero que toda tarefa saia de uma spec"),
            "título com 71 letras": troca(COMPLETA, "# Spec de exemplo, em português simples", "# " + "a" * 71),
            "ficha fora de ordem": troca(COMPLETA, "- **Versão:** 1\n- **Data:**", "- **Data:**"),
            "pontos fora da escala": troca(COMPLETA, "**Pontos:** 8", "**Pontos:** 4"),
            "risco vazio": troca(COMPLETA, "**Risco:** nenhum", "**Risco:** talvez"),
            "seção com nome trocado": troca(COMPLETA, "## 8. Referências", "## 8. Fontes"),
            "item de decisão na seção errada": troca(COMPLETA, "## 8. Referências", "## 8. Referências\n\n- **D2** · 24/12/2026: solto."),
            "fora da lista P": troca(COMPLETA, "- **P2** ·", "- **P3x** ·"),
        }
        for nome, texto in casos.items():
            with self.subTest(nome):
                saida = self.confere(texto)
                self.assertIn("ERRO", saida)
                self.assertRegex(saida, r"ERRO( linha \d+)?:")

    def test_erro_aponta_a_linha(self):
        saida = self.confere(troca(COMPLETA, "[P1, D1] Prova: A-1.", "[P1, D1] Prova: A-7."))
        numero = next(i for i, l in enumerate(COMPLETA.split("\n"), 1) if "R-1." in l)
        self.assertIn(f"ERRO linha {numero}:", saida)

    def test_bloco_de_codigo_e_anexo_nao_contam(self):
        com_bloco = troca(COMPLETA, "A tela da tarefa.", "A tela da tarefa.\n\n```\n## 2. Objetivo\n## 9. Versões\n```")
        self.assertIn("OK", self.confere(com_bloco, rc=0))
        self.assertIn("OK", self.confere(COMPLETA + "\n## 99. Lixo no anexo\n", rc=0))

    def test_arquivo_ilegivel_ou_grande_recusado(self):
        self.assertIn("ERRO", self.spec("confere", str(self.arquivo("ruim.md", b"\xff\xfe# x")), rc=1).stdout)
        self.assertIn("ERRO", self.spec("confere", str(self.arquivo("grande.md", "a" * (512 * 1024 + 1))), rc=1).stdout)
        self.assertIn("ERRO", self.spec("confere", str(self.raiz / "nao-existe.md"), rc=1).stdout + "")

    def test_as_tres_specs_reais_de_hoje_passam(self):
        achadas = [n for n in ARQUIVOS_REAIS if (REAIS / n).is_file()]
        if not achadas:
            self.skipTest("as specs reais não estão nesta máquina")
        for nome in achadas:
            with self.subTest(nome):
                self.spec("confere", str(REAIS / nome), rc=0)


class Registro(Base):
    def registra(self, texto=COMPLETA, tarefa=999, rc=0, nome="spec.md", extra=()):
        return self.spec("registra", *extra, str(tarefa), str(self.arquivo(nome, texto)), rc=rc)

    def test_primeira_versao_com_modo_privado(self):
        r = self.registra()
        self.assertEqual(self.versoes(), ["v1.md"])
        self.assertIn("v1.md", r.stdout)
        self.assertEqual(stat.S_IMODE((self.specs / "999").stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE((self.specs / "999" / "v1.md").stat().st_mode), 0o600)

    def test_versao_nova_deixa_a_anterior_igual_byte_a_byte(self):
        self.registra()
        antes = (self.specs / "999" / "v1.md").read_bytes()
        inode = (self.specs / "999" / "v1.md").stat().st_ino
        self.registra(troca(COMPLETA, "**Versão:** 1", "**Versão:** 2"), nome="v2.md")
        self.assertEqual(self.versoes(), ["v1.md", "v2.md"])
        self.assertEqual((self.specs / "999" / "v1.md").read_bytes(), antes)
        self.assertEqual((self.specs / "999" / "v1.md").stat().st_ino, inode)

    def test_texto_igual_nao_cria_versao(self):
        self.registra()
        r = self.registra()
        self.assertIn("IGUAL", r.stdout)
        self.assertEqual(self.versoes(), ["v1.md"])

    def test_nunca_sobrescreve_quando_outro_grava_antes(self):
        # outro processo cria v1.md logo antes do link: a versão nova tem de ir para o número seguinte
        log = self.raiz / "links.log"
        codigo = (
            "import os, runpy, sys\n"
            "real, script, log = os.link, sys.argv[1], sys.argv[2]\n"
            "primeira = [True]\n"
            "def link(src, dst, *a, **k):\n"
            "    with open(log, 'a') as f: f.write('link\\n')\n"
            "    if primeira[0]:\n"
            "        primeira[0] = False\n"
            "        with open(dst, 'w') as f: f.write('OUTRO')\n"
            "    return real(src, dst, *a, **k)\n"
            "os.link = link\n"
            "sys.argv = [script, *sys.argv[3:]]\n"
            "runpy.run_path(script, run_name='__main__')\n"
        )
        arq = self.arquivo("spec.md", COMPLETA)
        amb = {"PATH": os.environ.get("PATH", ""), "HOME": str(self.raiz), "FACTORY_SPECS_DIR": str(self.specs),
               "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        r = subprocess.run([sys.executable, "-c", codigo, str(SCRIPT), str(log), "registra", "999", str(arq)],
                           cwd=self.raiz, env=amb, text=True, capture_output=True, timeout=20)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertTrue(log.exists(), "a versão tem de ser criada com os.link")
        self.assertEqual(self.versoes(), ["v1.md", "v2.md"])
        self.assertEqual((self.specs / "999" / "v1.md").read_text(encoding="utf-8"), "OUTRO")
        self.assertEqual((self.specs / "999" / "v2.md").read_text(encoding="utf-8"), COMPLETA)

    def test_recusa_nao_grava_nada(self):
        self.registra(troca(COMPLETA, "**DEVE** ter a spec", "deve ter a spec"), rc=1)
        self.assertEqual(self.versoes(), [])
        self.assertFalse((self.specs / "999").exists() and any((self.specs / "999").iterdir()))

    def test_ficha_de_outra_tarefa_recusada(self):
        self.registra(tarefa=998, rc=1)
        self.assertEqual(self.versoes(998), [])

    def test_tarefa_invalida_recusada(self):
        for t in ("0", "abc", "../999", "-1"):
            with self.subTest(t):
                self.spec("registra", t, str(self.arquivo("spec.md", COMPLETA)), rc=1)
        self.assertFalse(self.specs.exists() and any(self.specs.iterdir()))

    def test_antiga_grava_texto_livre_com_marca(self):
        livre = "Anotações de 2026 escritas antes da regra, sem formato nenhum.\n"
        r = self.spec("registra", "--antiga", "999", str(self.arquivo("velha.md", livre)))
        self.assertIn("v1.md", r.stdout)
        gravado = (self.specs / "999" / "v1.md").read_text(encoding="utf-8")
        self.assertEqual(gravado.split("\n")[0], "<!-- formato: livre -->")
        self.assertIn(livre, gravado)
        self.assertEqual(self.spec("mostra", "999").stdout, gravado)

    def test_mostra_a_ultima_versao(self):
        self.registra()
        self.registra(troca(COMPLETA, "**Versão:** 1", "**Versão:** 2"), nome="v2.md")
        self.assertIn("**Versão:** 2", self.spec("mostra", "999").stdout)
        self.spec("mostra", "998", rc=1)

    def test_arquivo_acima_de_512_kb_nao_registra(self):
        self.spec("registra", "999", str(self.arquivo("grande.md", "a" * (512 * 1024 + 1))), rc=1)
        self.assertEqual(self.versoes(), [])

    def test_so_biblioteca_padrao(self):
        arvore = ast.parse(SCRIPT.read_text(encoding="utf-8"))
        nomes = set()
        for no in ast.walk(arvore):
            if isinstance(no, ast.Import):
                nomes |= {a.name.split(".")[0] for a in no.names}
            elif isinstance(no, ast.ImportFrom) and no.module:
                nomes.add(no.module.split(".")[0])
        externos = sorted(n for n in nomes if n not in sys.stdlib_module_names)
        self.assertEqual(externos, [])


if __name__ == "__main__":
    unittest.main()
