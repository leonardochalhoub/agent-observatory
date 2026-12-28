"""T-20261225-base-verde: teste que já falha na base não é assinado (B-1 a B-4, e `folha.py testes` de ponta a ponta)."""

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import base_verde

FOLHA = Path(__file__).resolve().parent / "folha.py"
RUIM = "import unittest\n\nclass T(unittest.TestCase):\n    def test_x(self):\n        self.fail('vermelho')\n"
VERDE = "import unittest\n\nclass T(unittest.TestCase):\n    def test_x(self):\n        pass\n"
VAZIO = "import unittest\n"  # sem teste: unittest devolve código 5
LENTO = "import time, unittest\n\nclass T(unittest.TestCase):\n    def test_x(self):\n        time.sleep(30)\n"


def spec(paths, corpo=""):
    return (f"---\nid: T-20261225-x\ntouches_paths: [tests/]\ntests:\n  paths: [{', '.join(paths)}]\n---\n"
            f"## Pedido do dono\nx\n{corpo}")


class Base(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.raiz = Path(t.name, "repo")
        self.raiz.mkdir()

    def escreve(self, nome, texto):
        Path(self.raiz, nome).parent.mkdir(parents=True, exist_ok=True)
        Path(self.raiz, nome).write_text(texto)

    def conferir(self, texto):
        return base_verde.conferir(texto, self.raiz)


class B1Vermelho(Base):
    def test_vermelho_na_base_recusa_e_nomeia_o_arquivo(self):
        self.escreve("tests/test_ruim.py", RUIM)
        erros, avisos = self.conferir(spec(["tests/test_ruim.py"]))
        self.assertEqual(len(erros), 1, erros)
        self.assertIn("tests/test_ruim.py", erros[0])
        self.assertEqual(avisos, [])

    def test_pasta_declarada_vale_os_testes_dentro(self):
        self.escreve("tests/test_ruim.py", RUIM)
        self.escreve("tests/notas.txt", "não é teste")
        erros, _ = self.conferir(spec(["tests/"]))
        self.assertEqual(len(erros), 1, erros)
        self.assertIn("tests/test_ruim.py", erros[0])

    def test_sh_vermelho_recusa(self):
        self.escreve("tests/falha.sh", "exit 3\n")
        erros, _ = self.conferir(spec(["tests/falha.sh"]))
        self.assertEqual(len(erros), 1, erros)
        self.assertIn("tests/falha.sh", erros[0])


class B2Verde(Base):
    def test_verde_novo_ou_inexistente_passa(self):
        self.escreve("tests/test_verde.py", VERDE)
        self.escreve("tests/ok.sh", "exit 0\n")
        self.assertEqual(self.conferir(spec(["tests/test_verde.py", "tests/ok.sh", "tests/nao_existe.py"])), ([], []))


class B3Citado(Base):
    def test_vermelho_citado_em_vermelho_na_base_nao_recusa(self):
        self.escreve("tests/test_ruim.py", RUIM)
        corpo = "## Vermelho na base\n- tests/test_ruim.py: o defeito que esta folha conserta\n"
        erros, avisos = self.conferir(spec(["tests/test_ruim.py"], corpo))
        self.assertEqual(erros, [])
        self.assertTrue(any("tests/test_ruim.py" in a for a in avisos), avisos)

    def test_citacao_de_outro_nome_nao_vale(self):
        self.escreve("tests/test_ruim.py", RUIM)
        corpo = "## Vermelho na base\n- tests/test_ruim.py.bak\n"
        erros, _ = self.conferir(spec(["tests/test_ruim.py"], corpo))
        self.assertEqual(len(erros), 1, erros)


class B4NaoConferido(Base):
    def test_codigo_5_nenhum_teste_nao_e_falha(self):
        self.escreve("tests/test_vazio.py", VAZIO)
        erros, avisos = self.conferir(spec(["tests/test_vazio.py"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("código 5" in a for a in avisos), avisos)

    def test_tempo_esgotado_vira_aviso(self):
        self.escreve("tests/test_lento.py", LENTO)
        with mock.patch.dict(os.environ, {"FABRICA_BASE_TETO_S": "1"}):
            erros, avisos = self.conferir(spec(["tests/test_lento.py"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("tempo esgotado" in a for a in avisos), avisos)

    def test_programa_ausente_vira_aviso(self):
        self.escreve("tests/t.sh", "exit 1\n")
        with mock.patch.dict(os.environ, {"PATH": ""}):
            erros, avisos = self.conferir(spec(["tests/t.sh"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("não roda" in a for a in avisos), avisos)

    def test_tipo_sem_corredor_vira_aviso(self):
        self.escreve("tests/notas.txt", "x")
        erros, avisos = self.conferir(spec(["tests/notas.txt"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("tipo sem corredor" in a for a in avisos), avisos)

    def test_ts_sem_node_modules_vira_aviso(self):
        self.escreve("tests/x.spec.ts", "x")
        erros, avisos = self.conferir(spec(["tests/x.spec.ts"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("node_modules" in a for a in avisos), avisos)

    def test_build_que_falha_deixa_e2e_como_aviso(self):
        self.escreve("package.json", '{"scripts": {"build": "exit 1"}}')
        Path(self.raiz, "node_modules").mkdir()
        self.escreve("tests/e2e/x.spec.ts", "x")
        erros, avisos = self.conferir(spec(["tests/e2e/x.spec.ts"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("build" in a for a in avisos), avisos)

    def test_tests_na_nao_roda_nada(self):
        self.escreve("tests/test_ruim.py", RUIM)
        self.assertEqual(self.conferir('---\nid: x\ntests:\n  na: "gate de processo"\n---\n'), ([], []))


class ShNaRaiz(Base):
    def test_sh_le_arquivo_da_raiz_e_passa(self):
        self.escreve("marca.txt", "x")  # na raiz; o .sh está em tests/: só passa se rodar da raiz
        self.escreve("tests/ola.sh", "test -f marca.txt\n")
        self.assertEqual(self.conferir(spec(["tests/ola.sh"])), ([], []))


class ImportQuebrado(Base):
    def test_import_quebrado_nao_recusa(self):
        self.escreve("tests/test_sem_modulo.py",
                     "import modulo_que_nao_existe\n\nimport unittest\n\n"
                     "class T(unittest.TestCase):\n    def test_x(self):\n        pass\n")
        erros, avisos = self.conferir(spec(["tests/test_sem_modulo.py"]))
        self.assertEqual(erros, [])
        self.assertTrue(any("não foi conferido" in a for a in avisos), avisos)


class FolhaDePonta(Base):
    """`folha.py testes` numa pasta git de verdade: a FALHA sai no stdout e o código é 1."""

    def folha(self):
        return subprocess.run([sys.executable, str(FOLHA), "testes", "spec.md"], cwd=self.raiz,
                              capture_output=True, text=True, timeout=120)

    def setUp(self):
        super().setUp()
        subprocess.run(["git", "init", "-q"], cwd=self.raiz, check=True)

    def test_vermelho_recusa_com_falha(self):
        self.escreve("tests/test_ruim.py", RUIM)
        self.escreve("spec.md", spec(["tests/test_ruim.py"]))
        r = self.folha()
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("FALHA: tests/test_ruim.py", r.stdout)
        self.assertIn("TESTES=FALHOU", r.stdout)

    def test_verde_passa(self):
        self.escreve("tests/test_verde.py", VERDE)
        self.escreve("spec.md", spec(["tests/test_verde.py"]))
        r = self.folha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("TESTES=OK", r.stdout)


if __name__ == "__main__":
    unittest.main()
