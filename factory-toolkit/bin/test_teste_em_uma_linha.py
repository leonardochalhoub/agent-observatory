"""O worker recebe o teste também quando o eval_1 está em uma linha só, e o registro do laço diz quando ele fica sem.

Hermético: teste-do-executor.sh e loop-kernel.sh deste checkout, num repositório temporário, com uma CLI de mentira
(CVG_CLAUDE_CMD); nenhum modelo é chamado.
"""
import json, os, re, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
AJUDA = RAIZ / ".agents/skills/task-loop/scripts/teste-do-executor.sh"
sys.path.insert(0, str(RAIZ / "bin"))
import test_executor_testa as antigo  # a mesma fixture: repositório assinado e ligado, e a CLI de mentira

PERFIL = {"authority": {"grants": [{"capability": "proc.exec", "granted": True}]}}
NEGADO = {"authority": {"grants": [{"capability": "proc.exec", "granted": False}]}}
UMA = "eval_1() { grep -qs ola a.txt || return 1; }"


def spec(*linhas):
    return "# Prova\n\n## Success Criteria\n\n```bash\n# eval_1: o resultado\n" + "\n".join(linhas) + "\n```\n\n## Validation Card\n"


class UmaLinha(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.d = Path(self.tmp.name, "projeto")
        self.pasta = Path(self.tmp.name, "pasta")
        self.d.mkdir(); self.pasta.mkdir()

    def ajuda(self, texto, perfil=PERFIL):
        arq = self.d / "T-20261223-x.md"
        if texto is not None:
            arq.write_text(texto)
        if perfil is not None:
            alvo = self.d / "cvg/execution/T-20261223-x"
            alvo.mkdir(parents=True, exist_ok=True)
            (alvo / "execution-profile.yaml").write_text(json.dumps(perfil))
        r = subprocess.run(["bash", str(AJUDA), str(arq), str(self.d), str(self.pasta)], text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r

    def funcao(self):
        return (self.pasta / "eval_1.sh").read_text()

    def test_funcao_de_uma_linha_sozinha_no_bloco_vira_o_teste(self):
        r = self.ajuda(spec(UMA))
        self.assertEqual(r.stdout.strip(), f"bash {self.pasta}/teste.sh", "o worker ficou sem o teste")
        self.assertEqual(self.funcao(), UMA + "\neval_1\n")
        antes = subprocess.run(["bash", str(self.pasta / "teste.sh")], text=True, capture_output=True)
        (self.d / "a.txt").write_text("ola\n")
        depois = subprocess.run(["bash", str(self.pasta / "teste.sh")], text=True, capture_output=True)
        self.assertEqual((antes.returncode, antes.stdout.strip().splitlines()[-1]), (1, "TESTE=VERMELHO (código 1)"))
        self.assertEqual((depois.returncode, depois.stdout.strip().splitlines()[-1]), (0, "TESTE=VERDE"))

    def test_a_copia_leva_so_o_eval_1_com_qualquer_coisa_na_linha_seguinte(self):
        for nome, linha in (("outra função", "eval_2() { true; }"), ("comentário", "# eval_2: o caro"), ("chamada solta", "eval_1 && eval_2")):
            with self.subTest(nome):
                self.ajuda(spec(UMA, linha))
                self.assertEqual(self.funcao(), UMA + "\neval_1\n")

    def test_chave_dentro_de_texto_nao_confunde(self):
        for linha in ("eval_1() { grep -qs '}' a.txt; }", "eval_1() { echo \"{\" | grep -qs '{'; }"):
            with self.subTest(linha):
                self.ajuda(spec(linha))
                self.assertEqual(self.funcao(), linha + "\neval_1\n")

    def test_funcao_de_varias_linhas_segue_igual(self):
        varias = "eval_1() {\n  for i in 1 2; do echo \"}\"; done\n  grep -qs ola a.txt || return 3\n}"
        self.ajuda(spec(varias, "eval_2() { true; }"))
        self.assertEqual(self.funcao(), varias + "\neval_1\n")

    def test_sem_comando_o_motivo_sai_em_uma_linha_no_erro_padrao(self):
        casos = (
            ("negado", spec(UMA), NEGADO, "o contrato não concede proc.exec"),
            ("sem contrato", spec(UMA), None, "o contrato não concede proc.exec"),
            ("sem spec", None, PERFIL, "a spec não foi encontrada"),
            ("sem eval_1", spec("eval_2() { true; }"), PERFIL, "a spec não tem eval_1"),
            ("função sem fim", spec("eval_1() {", "  true"), PERFIL, "a função eval_1 não fecha"),
        )
        for nome, texto, perfil, motivo in casos:
            with self.subTest(nome):
                self.setUp()
                r = self.ajuda(texto, perfil)
                self.assertEqual(r.stdout, "")
                self.assertEqual(r.stderr.strip(), f"teste do worker: sem comando ({motivo})")
                self.assertEqual(list(self.pasta.iterdir()), [])

    def test_com_comando_o_erro_padrao_fica_vazio(self):
        self.assertEqual(self.ajuda(spec(UMA)).stderr, "")


class NoLaco(antigo.ExecutorTesta):
    """O registro do laço, com a fixture do teste antigo (os casos dele não rodam de novo aqui)."""

    def linhas(self):
        return [x for x in (self.r.stdout + self.r.stderr).splitlines() if x.startswith("teste do worker:")]

    def test_o_registro_diz_uma_vez_que_o_teste_foi_liberado(self):
        self.laco(tentativas=2)
        self.assertEqual(self.linhas(), ["teste do worker: liberado"])
        self.assertLess(self.r.stdout.index("teste do worker: liberado"), self.r.stdout.index("── attempt 1/"), "antes da primeira tentativa")

    def test_motor_que_nao_libera_comando_tambem_diz(self):
        self.laco(motor="codex")
        self.assertEqual(self.linhas(), ["teste do worker: sem comando (o motor codex não sabe liberar um comando)"])


for nome in [n for n in dir(antigo.ExecutorTesta) if n.startswith("test_")]:  # só os dois casos daqui
    setattr(NoLaco, nome, None)


def load_tests(loader, _tests, _pattern):
    s = unittest.TestSuite()
    s.addTests(loader.loadTestsFromTestCase(UmaLinha))
    for n in ("test_o_registro_diz_uma_vez_que_o_teste_foi_liberado", "test_motor_que_nao_libera_comando_tambem_diz"):
        s.addTest(NoLaco(n))
    return s


if __name__ == "__main__":
    unittest.main()
