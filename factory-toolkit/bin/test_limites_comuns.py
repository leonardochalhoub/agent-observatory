"""Contrato dos limites do projeto e do gate real de escopo de motores."""
import ast
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "bin"))
import check_motor_scope
import folha


def caminho_da_prova(fonte_sintetica):
    return ast.parse(fonte_sintetica).body[0].value.value


class LimitesComuns(unittest.TestCase):
    def test_config_tem_caminho_unico_e_comentario_de_heranca(self):
        config = ROOT / "config/limites-projeto.conf"
        self.assertTrue(config.is_file(), "config versionada deve acompanhar checkout completo")

        fonte_sintetica = 'p = ".claude/rules/limites.md"\n'
        esperado = caminho_da_prova(fonte_sintetica)
        linhas = config.read_text(encoding="utf-8").splitlines()
        caminhos = [linha.strip() for linha in linhas
                    if linha.strip() and not linha.lstrip().startswith("#")]
        comentarios = [linha.lstrip()[1:].strip() for linha in linhas
                       if linha.lstrip().startswith("#")]
        self.assertEqual(caminhos, [esperado])
        comentario = " ".join(comentarios).lower()
        self.assertIn("contrato", comentario)
        self.assertIn("motores", comentario)
        self.assertIn("heran", comentario)

    def test_leitor_falha_fechado_e_retorna_caminho_relativo(self):
        with tempfile.TemporaryDirectory() as tmp:
            raiz = Path(tmp)
            with patch.object(folha, "PRINCIPAL", raiz):
                with self.assertRaises(FileNotFoundError):
                    folha.caminho_limites_projeto()

                config = raiz / "config/limites-projeto.conf"
                config.parent.mkdir(parents=True)
                config.write_text("\n # comentario\n", encoding="utf-8")
                with self.assertRaises(ValueError):
                    folha.caminho_limites_projeto()

                fonte_sintetica = 'p = ".claude/rules/limites.md"\n'
                esperado = caminho_da_prova(fonte_sintetica)
                config.write_text(esperado + "\n", encoding="utf-8")
                self.assertEqual(folha.caminho_limites_projeto(), esperado)

    def test_checkout_inteiro_instala_config_nos_dois_clones_documentados(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("git -C ~/fabrica fetch", readme)
        self.assertIn("git -C ~/fabrica-uso fetch", readme)

    def test_gate_real_reprova_literal_sintetico_novo(self):
        fonte_sintetica = 'p = ".claude/projects"\n'
        self.assertTrue(check_motor_scope.reprovas("novo.py", fonte_sintetica))

    def test_gate_real_exige_anotacao_nas_tres_linhas_reais(self):
        folha = (ROOT / "bin/folha.py").read_text(encoding="utf-8").splitlines()
        conta = (ROOT / "bin/test_conta_do_supervisor.py").read_text(encoding="utf-8").splitlines()
        registro = (ROOT / "bin/test_registro_liga.py").read_text(encoding="utf-8").splitlines()
        fontes = (
            textwrap.dedent(folha[next(i for i, linha in enumerate(folha)
                                      if "# claude-only:" in linha)]),
            textwrap.dedent("\n".join(conta[next(i for i, linha in enumerate(conta)
                                                  if "# claude-only:" in linha):
                                         next(i for i, linha in enumerate(conta)
                                              if "# claude-only:" in linha) + 2])),
            textwrap.dedent(registro[next(i for i, linha in enumerate(registro)
                                          if "# claude-only:" in linha)]),
        )
        nomes = ("bin/folha.py", "bin/test_conta_do_supervisor.py", "bin/test_registro_liga.py")
        for nome, fonte in zip(nomes, fontes):
            with self.subTest(nome=nome):
                self.assertFalse(check_motor_scope.reprovas(nome, fonte), fonte)
                sem_anotacao = "\n".join(linha.split("# claude-only:", 1)[0].rstrip()
                                          for linha in fonte.splitlines())
                self.assertTrue(check_motor_scope.reprovas(nome, sem_anotacao), sem_anotacao)


if __name__ == "__main__":
    unittest.main()
