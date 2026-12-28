#!/usr/bin/env python3
"""F66 impressao-dos-testes: com `tests: na`, a impressão do laço soma os arquivos citados em Success Criteria
e a árvore `tests/` do commit; caminho ruim não quebra, e o laço igual de verdade continua barrado.

Hermético: FABRICA_DESEMPENHO_DIR, CVG_NASCIMENTOS, FABRICA_VAGAS_DIR, HOME e TMPDIR próprios (da Base de
test_folha.py); nada grava em ~/.local/share/factory/. Nenhum modelo é chamado; nada usa a rede.
Reusa a LacoIgual por import, chamando só o `um_vermelho` dela: os testes dela não rodam aqui.
"""
import sys, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
import test_erro_que_volta as erro  # noqa: E402  (a classe Laco e a LacoIgual; nenhuma delas é coletada aqui)
import test_licao_no_laco as base  # noqa: E402  (só o spec() e o SPEC)

def spec_com(*citados):
    """A spec da Base (tests: na) com Success Criteria que cita os caminhos; o eval só os confere em comentário."""
    linhas = "".join(f"  # confere {c}\n" for c in citados)
    return base.spec() + "\n## Success Criteria\n\n```bash\neval_1() {\n" + linhas + "  true\n}\n```\n"


class ImpressaoDosTestes(erro.Laco):
    """B-1 e B-2: o arquivo citado e o importado em tests/ liberam; B-3: caminho ruim não quebra; B-4: o igual barra."""

    fim_para_reabrir = erro.LacoIgual.fim_para_reabrir

    def setUp(self):
        super().setUp()
        # A geração de lições/medição cria factory/ durante a execução.
        self.commit(".gitignore", "factory/*\n!factory/runs.jsonl\n")
        Path(self.t.name, "tmp").mkdir()
        self.env["TMPDIR"] = str(Path(self.t.name, "tmp"))
        self.commit("bin/test_y.py", "print('y')\n")

    def contrato(self, *citados):
        self.commit(base.SPEC, spec_com(*citados))

    def test_b1_arquivo_citado_muda_e_libera(self):
        self.contrato("bin/test_y.py")
        erro.LacoIgual.um_vermelho(self)
        self.commit("bin/test_y.py", "print('novo')\n")
        r = self.roda(0)
        self.assertEqual(r.returncode, 0, "trocar só o arquivo citado não liberou o laço: " + r.stdout + r.stderr)

    def test_b2_arquivo_importado_em_tests_muda_e_libera(self):
        self.commit("tests/e2e/x.spec.ts", "import { ajuda } from '../helpers';\n")
        self.commit("tests/helpers.ts", "export const ajuda = 1;\n")
        self.contrato("tests/e2e/x.spec.ts")
        erro.LacoIgual.um_vermelho(self)
        self.commit("tests/helpers.ts", "export const ajuda = 2;\n")  # não citado: só a árvore tests/ muda
        r = self.roda(0)
        self.assertEqual(r.returncode, 0, "trocar o arquivo importado em tests/ não liberou: " + r.stdout + r.stderr)

    def test_b3_caminho_ruim_nao_quebra(self):
        self.assertFalse(Path(self.d, "tests").exists())  # sem pasta tests/ no commit
        self.contrato("/nao/existe/fora.ts", "../fora.ts", "tests/nao-existe.ts")
        erro.LacoIgual.um_vermelho(self)
        r = self.roda(1)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("LICAO=", r.stdout)
        self.assertNotIn("AVISO", r.stdout + r.stderr, "a trava laco-igual quebrou com caminho ruim")

    def test_b4_igual_de_verdade_continua_barrado(self):
        self.contrato("bin/test_y.py")
        erro.LacoIgual.um_vermelho(self)
        n = self.chamou()
        r = self.roda(1)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("LICAO=", r.stdout)
        self.assertEqual(self.chamou(), n, "o cvg foi chamado com o laço igual")


if __name__ == "__main__":
    unittest.main()
