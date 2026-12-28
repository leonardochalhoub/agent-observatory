#!/usr/bin/env python3
"""Testes da forma do contrato: bin/forma.py (erros, --aceitos) e a ligação no bin/folha.py (preflight e fundo).

Só projetos de mentira, em pasta temporária: HOME, TMPDIR, CVG_NASCIMENTOS, FABRICA_DESEMPENHO_DIR e FABRICA_VAGAS_DIR
apontam para ela, e nenhum teste fala com o GitHub. Roda com `python3 bin/test_forma.py`, em até 2 minutos.
"""
import datetime, json, os, shutil, stat, subprocess, sys, tempfile, time, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
FOLHA = BIN / "folha.py"
FORMA_CLI = BIN / "forma.py"
SPEC_REL = "tasks/T-20261224-forma-de-mentira.md"
ID = "T-20261224-forma-de-mentira"

EVAL_OK = '```bash\neval_1() {\n  grep -c "x" lib/b.py || true\n  python3 -m unittest tests/test_a.py\n}\n```\n'
EVAL_FORA = ('```bash\neval_1() {\n  python3 -m unittest tests/test_a.py\n}\n```\n\n'
             '```bash\neval_2() {\n  python3 -m unittest tests/test_b.py\n}\n```\n')
EVAL_GREP = '```bash\neval_1() {\n  grep -c "x" lib/b.py\n}\n```\n'
GATE_12 = "version: 2\nmax_changed_files: 12\n"


def forma():
    import forma as m  # ModuleNotFoundError enquanto bin/forma.py não existe
    return m


def lista(campo, itens):
    if not itens:
        return f"{campo}: []\n"
    return f"{campo}:\n" + "".join(f"  - {i}\n" for i in itens)


def contrato(touches=("lib/a.py",), creates=("lib/b.py", "tests/test_a.py"), dnt=("- `.agents/`", "- `skills/`"),
             criterios=EVAL_OK, extra=""):
    """Contrato de mentira. dnt são linhas inteiras da seção Do-Not-Touch."""
    return ("---\n" f"id: {ID}\n" 'titulo: "Contrato de mentira para a forma"\n'
            "status: ready\neffort: S\nprofile: standard\n" + extra
            + lista("touches_paths", touches) + lista("creates_paths", creates)
            + "tests:\n  paths:\n    - tests/test_a.py\n---\n\n# Contrato de mentira\n\n"
            "## Do-Not-Touch\n" + "\n".join(dnt) + "\n\n## Success Criteria\n\n" + criterios)


class Projeto:
    """Repositório git de mentira, com o ambiente que isola o folha.py."""

    def __init__(self, tmp, gate=None):
        self.tmp = Path(tmp)
        self.raiz = self.tmp / "projeto"
        self.env = {**os.environ, "HOME": str(self.tmp / "home"), "TMPDIR": str(self.tmp / "tmp"),
                    "CVG_NASCIMENTOS": str(self.tmp / "nascimentos.jsonl"),
                    "FABRICA_DESEMPENHO_DIR": str(self.tmp / "desempenho"),
                    "FABRICA_VAGAS_DIR": str(self.tmp / "vagas"),
                    "CVG_CLAUDE_AGENT": "agentspec:python:python-developer", "PYTHONDONTWRITEBYTECODE": "1",
                    "GIT_AUTHOR_NAME": "mentira", "GIT_AUTHOR_EMAIL": "mentira@exemplo.invalid",
                    "GIT_COMMITTER_NAME": "mentira", "GIT_COMMITTER_EMAIL": "mentira@exemplo.invalid"}
        for pasta in ("home", "tmp", "desempenho", "vagas"):
            Path(self.tmp, pasta).mkdir(parents=True, exist_ok=True)
        self.raiz.mkdir()
        self.git("init", "-q")
        self.escreve("lib/a.py", "x = 1\n")
        if gate is not None:
            self.escreve(".cvg/gate.yaml", gate)
        self.commit("base")

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=self.raiz, env=self.env, check=True,
                              capture_output=True, text=True).stdout

    def escreve(self, rel, texto):
        Path(self.raiz, rel).parent.mkdir(parents=True, exist_ok=True)
        Path(self.raiz, rel).write_text(texto)

    def commit(self, msg):
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", msg)

    def spec(self, texto):
        self.escreve(SPEC_REL, texto)
        self.commit("contrato")

    def folha(self, *args):
        r = subprocess.run([sys.executable, "-B", str(FOLHA), *args], cwd=self.raiz, env=self.env,
                           capture_output=True, text=True, timeout=120)
        return r.stdout + r.stderr, r.returncode


class Recusas(unittest.TestCase):
    """B-1, B-4, B-5 e A-1: cada erro de forma é recusado com a linha e o conserto; o limpo passa."""

    def nova_raiz(self, gate=None):
        raiz = Path(tempfile.mkdtemp(prefix="forma-"), "projeto")
        self.addCleanup(lambda: shutil.rmtree(raiz.parent, ignore_errors=True))
        raiz.mkdir()
        if gate is not None:
            Path(raiz, ".cvg").mkdir()
            Path(raiz, ".cvg/gate.yaml").write_text(gate)
        return raiz

    def test_quatro_erros_cada_um_com_linha_e_conserto(self):
        casos = {
            "Do-Not-Touch cobre o arquivo da parte": (contrato(dnt=("- `lib/`",)), None,
                                                      ["Do-Not-Touch", "lib/a.py", "Linha:"]),
            "eval fora do primeiro bloco": (contrato(criterios=EVAL_FORA), None, ["eval_2", "ponha"]),
            "grep -c sem || true": (contrato(criterios=EVAL_GREP), None, ["grep -c", "Linha:", "|| true"]),
            "passa do limite de 12": (contrato(touches=[f"lib/m{i}.py" for i in range(11)],
                                               creates=("lib/n1.py", "lib/n2.py", "tests/test_a.py")),
                                      GATE_12, ["13", "12", "gate.yaml"]),
        }
        for nome, (texto, gate, trechos) in casos.items():
            with self.subTest(erro=nome):
                raiz = self.nova_raiz(gate)
                t0 = time.monotonic()
                saida = forma().erros(texto, raiz)
                self.assertLess(time.monotonic() - t0, 2, "a recusa passa de 2 s")
                self.assertEqual(len(saida), 1, saida)
                for trecho in trechos:
                    self.assertIn(trecho, saida[0])

    def test_contrato_aceito_nao_e_recusado(self):
        # B-3 (R-3): accepted: true não passa por estas regras, mesmo com dois erros de forma
        texto = contrato(dnt=("- `lib/`",), criterios=EVAL_FORA, extra="accepted: true\n")
        self.assertEqual(forma().erros(texto, self.nova_raiz(GATE_12)), [])

    def test_limpo_passa(self):
        self.assertEqual(forma().erros(contrato(), self.nova_raiz()), [])

    def test_limite_12_passa_e_tests_nao_contam(self):
        texto = contrato(touches=[f"lib/m{i}.py" for i in range(10)],
                         creates=("lib/n1.py", "lib/n2.py", "tests/test_a.py", "tests/test_b.py"))
        self.assertEqual(forma().erros(texto, self.nova_raiz(GATE_12)), [])

    def test_projeto_sem_gate_nao_tem_limite(self):
        texto = contrato(touches=[f"lib/m{i}.py" for i in range(12)], creates=("lib/n1.py", "tests/test_a.py"))
        self.assertEqual(forma().erros(texto, self.nova_raiz()), [])

    def test_arquivo_repetido_conta_uma_vez(self):
        texto = contrato(touches=[f"lib/m{i}.py" for i in range(12)], creates=("lib/m0.py", "tests/test_a.py"))
        self.assertEqual(forma().erros(texto, self.nova_raiz(GATE_12)), [])

    def test_gate_que_nao_se_le_recusa_com_motivo(self):
        raiz = self.nova_raiz()
        Path(raiz, ".cvg/gate.yaml").mkdir(parents=True)  # ler um diretório falha: é I/O, não silêncio
        saida = forma().erros(contrato(), raiz)
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("gate.yaml", saida[0])

    def test_do_not_touch_le_a_linha_inteira(self):
        # B-4: a crase do meio da linha conta; a primeira não cobre lib/a.py
        saida = forma().erros(contrato(dnt=("- `.agents/`, `lib/a.py`",)), self.nova_raiz())
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("lib/a.py", saida[0])


    def test_grep_capturado_em_substituicao_nao_recusa(self):
        # R3 restrita: o grep -c dentro de $(...) vira valor, não saída; o grep solto continua recusado
        criterio = '```bash\neval_1() {\n  [ "$(grep -c "x" lib/b.py)" = 1 ]\n}\n```\n'
        self.assertEqual(forma().erros(contrato(criterios=criterio), self.nova_raiz()), [])
        criterio = '```bash\neval_1() {\n  n="$(cd "$ROOT" && grep -cE "x" lib/b.py)"\n}\n```\n'
        self.assertEqual(forma().erros(contrato(criterios=criterio), self.nova_raiz()), [])

    def test_do_not_touch_com_excecao_listada_nao_recusa_o_que_ela_nomeia(self):
        # R1 restrita: "(exceto ...)" na mesma linha libera o arquivo cujo nome traz uma palavra da exceção (CONTRATO)
        texto = contrato(touches=(".claude/sdd/CONTRATO_X.md",), creates=("tests/test_a.py",),
                         dnt=("- `.claude/` (exceto o CONTRATO listado)",))
        self.assertEqual(forma().erros(texto, self.nova_raiz()), [])
        texto = contrato(touches=(".claude/outro.md",), creates=("tests/test_a.py",),
                         dnt=("- `.claude/` (exceto o CONTRATO listado)",))
        saida = forma().erros(texto, self.nova_raiz())
        self.assertEqual(len(saida), 1, saida)
        self.assertIn(".claude/outro.md", saida[0])

    def test_pasta_e2e_e_teste_e_nao_conta(self):
        # R1 restrita: e2e/ é pasta de teste (a mesma lista de risco.py); arquivo de código sob ela não
        texto = contrato(creates=("e2e/x.e2e.ts", "tests/test_a.py"), dnt=("- `e2e/`",))
        self.assertEqual(forma().erros(texto, self.nova_raiz()), [])


class Bordas(unittest.TestCase):
    """Entrada e legado: nunca levantam exceção, e contrato sem a seção não é recusado por ela."""

    def test_entrada_ruim_nao_quebra(self):
        m = forma()
        raiz = Recusas.nova_raiz(self)
        for texto in ("", "---\nid: [\n---\n", "sem frontmatter\n", contrato(dnt=(), criterios="")):
            with self.subTest(texto=texto[:30]):
                self.assertIsInstance(m.erros(texto, raiz), list)

    def test_caminho_entre_aspas_e_lido(self):
        saida = forma().erros(contrato(touches=('"lib/a.py"',), dnt=("- `lib/`",)), Recusas.nova_raiz(self))
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("lib/a.py", saida[0])

    def test_legado_sem_secoes_novas_passa(self):
        texto = ("---\nid: T-20260101-antigo\ntouches_paths:\n  - lib/a.py\ncreates_paths: []\n---\n\n# Antigo\n")
        self.assertEqual(forma().erros(texto, Recusas.nova_raiz(self)), [])

    def test_mesmo_arquivo_em_touches_e_creates_conta_uma_vez(self):
        texto = contrato(touches=[f"lib/m{i}.py" for i in range(11)], creates=("lib/m0.py", "lib/n1.py", "tests/test_a.py"))
        self.assertEqual(forma().erros(texto, Recusas.nova_raiz(self, GATE_12)), [])


class Laco(unittest.TestCase):
    """B-2 e A-2: teste comitado depois do contrato e fora da lista recusa o laço, com o arquivo."""

    def repo(self, extra):
        p = Projeto(tempfile.mkdtemp(prefix="laco-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.escreve(f"cvg/execution/{ID}/AGENTS.task.md", "contrato\n")
        p.commit("contrato")
        for rel in extra:
            p.escreve(rel, "def test_novo():\n    pass\n")
            p.commit("teste novo")
        return p.raiz

    def test_teste_depois_do_contrato_recusa_no_laco(self):
        raiz = self.repo(["tests/test_novo.py"])
        saida = forma().erros(contrato(), raiz, laco=True)
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("tests/test_novo.py", saida[0])
        self.assertEqual(forma().erros(contrato(), raiz), [], "fora do laço não recusa")

    def test_teste_da_factory_em_bin_tambem_conta(self):
        raiz = self.repo(["bin/test_novo.py"])
        saida = forma().erros(contrato(), raiz, laco=True)
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("bin/test_novo.py", saida[0])

    def test_teste_declarado_nao_recusa(self):
        raiz = self.repo(["tests/test_novo.py"])
        texto = contrato(creates=("lib/b.py", "tests/test_a.py", "tests/test_novo.py"))
        self.assertEqual(forma().erros(texto, raiz, laco=True), [])

    def test_juncao_da_main_nao_recusa_testes_importados(self):
        p = Projeto(tempfile.mkdtemp(prefix="laco-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.escreve(f"cvg/execution/{ID}/AGENTS.task.md", "contrato\n")
        p.commit("contrato")
        p.git("checkout", "-q", "-b", "main")
        p.escreve("tests/test_da_main.py", "def test_main(): pass\n")
        p.commit("teste main")
        p.git("checkout", "-q", "-")
        p.git("merge", "--no-ff", "-q", "main", "-m", "juncao main")
        saida = forma().erros(contrato(), p.raiz, laco=True)
        self.assertEqual(saida, [], saida)

    def test_juncao_da_main_e_teste_proprio_recusa_so_o_proprio(self):
        p = Projeto(tempfile.mkdtemp(prefix="laco-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.escreve(f"cvg/execution/{ID}/AGENTS.task.md", "contrato\n")
        p.commit("contrato")
        p.git("checkout", "-q", "-b", "main")
        p.escreve("tests/test_da_main.py", "def test_main(): pass\n")
        p.commit("teste main")
        p.git("checkout", "-q", "-")
        p.git("merge", "--no-ff", "-q", "main", "-m", "juncao main")
        p.escreve("tests/test_da_folha.py", "def test_folha(): pass\n")
        p.commit("teste folha")
        saida = forma().erros(contrato(), p.raiz, laco=True)
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("tests/test_da_folha.py", saida[0])
        self.assertNotIn("tests/test_da_main.py", saida[0])

    def test_contrato_importado_mantem_recusa_historica(self):
        p = Projeto(tempfile.mkdtemp(prefix="laco-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.git("checkout", "-q", "-b", "main")
        p.escreve(f"cvg/execution/{ID}/AGENTS.task.md", "contrato\n")
        p.commit("contrato main")
        p.git("checkout", "-q", "--orphan", "folha")
        p.git("rm", "-rf", ".")
        p.escreve("base.txt", "base\n")
        p.commit("base folha")
        p.git("merge", "--allow-unrelated-histories", "--no-ff", "-q", "main", "-m", "juncao")
        p.escreve("tests/test_novo.py", "def test_novo(): pass\n")
        p.commit("teste folha")
        saida = forma().erros(contrato(), p.raiz, laco=True)
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("tests/test_novo.py", saida[0])

    def test_teste_da_folha_antes_e_depois_da_juncao_recusa(self):
        p = Projeto(tempfile.mkdtemp(prefix="laco-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.escreve(f"cvg/execution/{ID}/AGENTS.task.md", "contrato\n")
        p.commit("contrato")
        p.git("branch", "main")
        p.escreve("tests/test_antes.py", "def test_antes(): pass\n")
        p.commit("teste antes")
        p.git("checkout", "-q", "main")
        p.escreve("tests/test_main.py", "def test_main(): pass\n")
        p.commit("teste main")
        p.git("checkout", "-q", "-")
        p.git("merge", "--no-ff", "-q", "main", "-m", "juncao")
        p.escreve("tests/test_depois.py", "def test_depois(): pass\n")
        p.commit("teste depois")
        saida = forma().erros(contrato(), p.raiz, laco=True)
        self.assertEqual(len(saida), 1, saida)
        self.assertIn("tests/test_antes.py", saida[0])
        self.assertIn("tests/test_depois.py", saida[0])
        self.assertNotIn("tests/test_main.py", saida[0])

    def test_sem_registro_de_execucao_nao_recusa(self):
        p = Projeto(tempfile.mkdtemp(prefix="laco-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.escreve("tests/test_novo.py", "pass\n")
        p.commit("teste")
        self.assertEqual(forma().erros(contrato(), p.raiz, laco=True), [])


class Aceitos(unittest.TestCase):
    """A-3: contratos aceitos, de formas antigas, passam; o relatório diz quantos foram lidos."""

    ACEITO = "---\nid: {id}\naccepted: true\n{front}---\n\n# Antigo\n\n## Do-Not-Touch\n{dnt}\n\n## Success Criteria\n\n{crit}"

    def pasta(self, arquivos):
        d = Path(tempfile.mkdtemp(prefix="aceitos-"))
        self.addCleanup(lambda: shutil.rmtree(d, ignore_errors=True))
        raiz = d / "projeto"
        raiz.mkdir()
        Path(raiz, ".cvg").mkdir()
        Path(raiz, ".cvg/gate.yaml").write_text(GATE_12)
        pasta = d / "aceitos"
        pasta.mkdir()
        for nome, texto in arquivos.items():
            (pasta / nome).write_text(texto)
        return raiz, pasta

    def roda(self, raiz, pasta):
        r = subprocess.run([sys.executable, "-B", str(FORMA_CLI), "--aceitos", str(pasta)], cwd=raiz,
                           capture_output=True, text=True, timeout=60)
        return r.returncode, r.stdout + r.stderr

    def test_quatro_formas_antigas_passam_e_o_relatorio_conta(self):
        front = "touches_paths:\n  - \"lib/a.py\"\n  - lib/b.py\ncreates_paths: []\n"
        arquivos = {
            "a.md": self.ACEITO.format(id="T-20260101-a", front=front, dnt="- `.agents/`",
                                       crit='```bash\neval_1() {\n  grep -c "x" lib/a.py || true\n}\n```\n'),
            "b.md": self.ACEITO.format(id="T-20260101-b", front=front, dnt="- `skills/`, `.agents/`", crit=""),
            "c.md": self.ACEITO.format(id="T-20260101-c", front="touches_paths:\n  - lib/x.py\ncreates_paths: []\n",
                                       dnt="", crit=EVAL_OK),
            "d.md": self.ACEITO.format(id="T-20260101-d", front=front, dnt="- `tests/`",
                                       crit='```bash\neval_1() {\n  grep -c "x" lib/a.py | wc -l\n}\n```\n'),
        }
        raiz, pasta = self.pasta(arquivos)
        rc, saida = self.roda(raiz, pasta)
        self.assertEqual(rc, 0, saida)
        self.assertIn("LIDOS: 4", saida)
        self.assertIn("RECUSADOS: 0", saida)
        self.assertIn("RECUSARIAM: 0", saida)

    def test_aceito_nao_sai_com_erro_e_o_relatorio_conta_o_que_seria_recusado(self):
        # R-3: aceito não é recusado; RECUSARIAM mostra a regra crua, para o dono decidir se a regra fica
        arquivos = {"e.md": self.ACEITO.format(id="T-20260101-e", front="touches_paths:\n  - lib/a.py\ncreates_paths: []\n",
                                               dnt="- `lib/`", crit="")}
        raiz, pasta = self.pasta(arquivos)
        rc, saida = self.roda(raiz, pasta)
        self.assertEqual(rc, 0, saida)
        self.assertIn("LIDOS: 1", saida)
        self.assertIn("RECUSADOS: 0", saida)
        self.assertIn("RECUSARIAM: 1", saida)


class Ligacao(unittest.TestCase):
    """B-6 e A-2 ponta a ponta: o folha.py mostra a recusa no preflight e não abre o laço no fundo."""

    def test_preflight_mostra_a_linha_da_recusa(self):
        p = Projeto(tempfile.mkdtemp(prefix="pre-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.spec(contrato(dnt=("- `lib/`",)))
        saida, rc = p.folha("preflight", SPEC_REL)
        falhas = [l for l in saida.splitlines() if l.startswith("FALHA:")]
        self.assertEqual(rc, 1, saida)
        self.assertIn("PREFLIGHT=FALHOU", saida)
        self.assertTrue(any("Do-Not-Touch" in l and "lib/a.py" in l for l in falhas), saida)

    def test_preflight_sem_defeito_nao_mostra_a_recusa(self):
        p = Projeto(tempfile.mkdtemp(prefix="pre-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.spec(contrato())
        saida, _ = p.folha("preflight", SPEC_REL)
        self.assertFalse(any("Do-Not-Touch" in l for l in saida.splitlines() if l.startswith("FALHA:")), saida)

    def test_fundo_nao_abre_o_laco_com_teste_depois_do_contrato(self):
        p = Projeto(tempfile.mkdtemp(prefix="fundo-"))
        self.addCleanup(lambda: shutil.rmtree(p.tmp, ignore_errors=True))
        p.spec(contrato())
        p.escreve(f"cvg/execution/{ID}/AGENTS.task.md", "contrato\n")
        p.commit("execucao")
        p.escreve("tests/test_novo.py", "def test_novo():\n    pass\n")
        p.commit("teste novo")
        # relógio da folha, com as chaves que o iniciar grava: o fundo lê inicio e estimate_min
        comum = Path(p.raiz, ".git/folha")
        comum.mkdir(parents=True, exist_ok=True)
        (comum / "forma-de-mentira.json").write_text(json.dumps(
            {"task": "forma-de-mentira", "raiz": str(p.raiz), "size": "S", "estimate_min": 20,
             "inicio": datetime.datetime.now().astimezone().isoformat(), "vereditos": [], "supervisor": None}))
        marca = p.tmp / "abriu"
        cvg = p.tmp / "bin" / "cvg"
        cvg.parent.mkdir()
        cvg.write_text(f'#!/bin/sh\necho abriu > "{marca}"\n')
        cvg.chmod(cvg.stat().st_mode | stat.S_IEXEC)
        env = {**p.env, "PATH": f"{cvg.parent}{os.pathsep}{p.env['PATH']}"}
        r = subprocess.run([sys.executable, "-B", str(FOLHA), "fundo", "forma-de-mentira", "--", "cvg", "loop",
                            "--issue", SPEC_REL], cwd=p.raiz, env=env, capture_output=True, text=True, timeout=120)
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("tests/test_novo.py", r.stdout + r.stderr)
        self.assertFalse(marca.exists(), "o laço abriu o WORKER com teste depois do contrato")


if __name__ == "__main__":
    unittest.main()
