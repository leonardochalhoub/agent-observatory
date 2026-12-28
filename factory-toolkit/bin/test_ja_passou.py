"""bin/ja_passou.py e bin/registrador: a conferência reaproveita só o que já passou no mesmo código, deps e build.

Hermético: repositório git temporário; stubs de npx, npm e node no PATH (nenhum comando real da Factory roda).
O registro segue o caminho real: o registrador junta os comandos que passaram em $FABRICA_JA_PASSOU e o passo
do aceite grava <git-common-dir>/folha/ja-passou/<commit>.json (aqui, grava_registro, com a mesma forma).
"""
import json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CLI = RAIZ / "bin/ja_passou.py"
REGISTRADOR = RAIZ / "bin/registrador"

STUB_CMD = '#!/bin/sh\nexit "${STUB_RC:-0}"\n'
NODE_STUB = '#!/bin/sh\necho "${STUB_NODE:-v20.11.0}"\n'

ARQUIVOS = {
    "src/lib/b.ts": "export const b = 1;\n",
    "src/a.ts": 'import { b } from "@/lib/b";\nexport const a = b;\n',
    "src/nao.ts": "export const nao = 1;\n",
    "tests/unit/a.spec.ts": 'import { a } from "../../src/a";\n',
    "tests/unit/n.spec.ts": 'import { nao } from "@/nao";\n',
    "tests/e2e/tela.spec.ts": 'test("tela", () => {});\n',
    "package.json": "{}\n",
    "package-lock.json": "{}\n",
    "factory/runs.jsonl": "[]\n",
    "cvg/nota.md": "nota\n",
}
A, N, T = "tests/unit/a.spec.ts", "tests/unit/n.spec.ts", "tests/e2e/tela.spec.ts"
TODOS = [
    ["npm", "run", "typecheck"],
    ["npx", "vitest", "run", A],
    ["npx", "vitest", "run", N],
    ["npx", "playwright", "test", T],
]


def ambiente_limpo():
    return {k: v for k, v in os.environ.items() if not k.startswith("GIT_") and k != "FABRICA_JA_PASSOU"}


def git(cwd, *args):
    r = subprocess.run(["git", "-c", "user.name=teste", "-c", "user.email=teste@example.invalid", *args],
                       cwd=cwd, capture_output=True, text=True, timeout=20, env=ambiente_limpo())
    r.check_returncode()
    return r.stdout.strip()


class Ambiente:
    def __init__(self, tmp):
        self.tmp = Path(tmp)
        self.repo, self.stubs = self.tmp / "repo", self.tmp / "stubs"
        self.stubs.mkdir()
        for nome, corpo in (("npx", STUB_CMD), ("npm", STUB_CMD), ("node", NODE_STUB)):
            (self.stubs / nome).write_text(corpo)
            (self.stubs / nome).chmod(0o755)
        self.versao_node = "v20.11.0"
        self.repo.mkdir()
        git(self.repo, "init", "-q", "-b", "main")
        self.escreve(ARQUIVOS)
        self.commit("base")

    def env(self, rc=0, registro=None):
        env = ambiente_limpo()
        env["PATH"] = f"{self.stubs}{os.pathsep}{os.environ['PATH']}"
        env["STUB_NODE"], env["STUB_RC"] = self.versao_node, str(rc)
        if registro:
            env["FABRICA_JA_PASSOU"] = str(registro)
        return env

    def escreve(self, arquivos):
        for nome, texto in arquivos.items():
            p = self.repo / nome
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(texto)

    def commit(self, msg):
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", msg)

    def pasta_registro(self):
        return self.repo / git(self.repo, "rev-parse", "--git-common-dir") / "folha" / "ja-passou"

    def roda(self, cmd, rc=0, registro=True):
        """Roda pelo registrador: no passo do aceite ele fica na frente do PATH."""
        env = self.env(rc=rc, registro=self.tmp / "rodou.jsonl" if registro else None)
        env["PATH"] = f"{REGISTRADOR}{os.pathsep}{env['PATH']}"
        return subprocess.run([str(REGISTRADOR / cmd[0]), *cmd[1:]], cwd=self.repo, env=env,
                              capture_output=True, text=True, timeout=20)

    def grava_registro(self):
        """O que o aceite grava só depois do taskspec accept passar: commit, node e os comandos que passaram."""
        arq = self.tmp / "rodou.jsonl"
        rodou = [json.loads(l)["argv"] for l in arq.read_text().splitlines()] if arq.exists() else []
        arq.unlink(missing_ok=True)
        node = subprocess.run(["node", "-v"], cwd=self.repo, env=self.env(), capture_output=True,
                              text=True, timeout=20).stdout.strip()
        head = git(self.repo, "rev-parse", "HEAD")
        self.pasta_registro().mkdir(parents=True, exist_ok=True)
        (self.pasta_registro() / f"{head}.json").write_text(
            json.dumps({"commit": head, "node": node, "rodou": rodou}))

    def aceita(self, cmds=TODOS):
        for cmd in cmds:
            self.roda(cmd)
        self.grava_registro()

    def sobra(self, *args):
        return subprocess.run([sys.executable, str(CLI), *args], cwd=self.repo, env=self.env(),
                              capture_output=True, text=True, timeout=30)


class TestJaPassou(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="jp-")
        self.addCleanup(shutil.rmtree, self.tmp, True)

    def novo(self, passa=True):
        amb = Ambiente(tempfile.mkdtemp(prefix="repo-", dir=self.tmp))
        if passa:
            amb.aceita()
        return amb

    def tokens(self, amb, *args):
        r = amb.sobra(*args)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.split()

    def test_reaproveita_com_o_mesmo_codigo(self):
        amb = self.novo()
        self.assertEqual(self.tokens(amb, "unidade", A, N), [])
        self.assertEqual(self.tokens(amb, "tipos"), ["passou"])
        self.assertEqual(self.tokens(amb, "telas", T), [])

    def test_runs_e_cvg_nao_contam_como_mudanca(self):
        amb = self.novo()
        amb.escreve({"factory/runs.jsonl": "[1]\n", "cvg/nota.md": "outra\n"})
        amb.commit("medidor e cvg")
        self.assertEqual(self.tokens(amb, "unidade", A, N), [])
        self.assertEqual(self.tokens(amb, "tipos"), ["passou"])

    def test_src_importado_muda_roda_o_teste_que_o_importa(self):
        amb = self.novo()
        amb.escreve({"src/lib/b.ts": "export const b = 2;\n"})
        amb.commit("b muda")
        # a.spec chega a lib/b pelo @/ de src/a.ts; n.spec não importa lib/b
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A])
        self.assertEqual(self.tokens(amb, "tipos"), ["roda"])
        self.assertEqual(self.tokens(amb, "telas", T), [T])

    def test_package_lock_muda_roda(self):
        amb = self.novo()
        amb.escreve({"package-lock.json": '{"lockfileVersion": 3}\n'})
        amb.commit("lock")
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A, N])
        self.assertEqual(self.tokens(amb, "tipos"), ["roda"])
        self.assertEqual(self.tokens(amb, "telas", T), [T])

    def test_node_diferente_roda(self):
        amb = self.novo()
        amb.versao_node = "v22.1.0"
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A, N])
        self.assertEqual(self.tokens(amb, "tipos"), ["roda"])
        self.assertEqual(self.tokens(amb, "telas", T), [T])

    def test_registro_ausente_roda(self):
        amb = self.novo()
        shutil.rmtree(amb.pasta_registro())
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A, N])
        self.assertEqual(self.tokens(amb, "tipos"), ["roda"])
        self.assertEqual(self.tokens(amb, "telas", T), [T])

    def test_arvore_suja_roda(self):
        amb = self.novo()
        amb.escreve({N: 'import { nao } from "@/nao";\n// rascunho sem commit\n'})
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A, N])
        self.assertEqual(self.tokens(amb, "tipos"), ["roda"])
        self.assertEqual(self.tokens(amb, "telas", T), [T])

    def test_base_andou_em_src_nao_relacionado_mantem_unidade_e_derruba_telas(self):
        amb = self.novo()
        amb.escreve({"src/nao.ts": "export const nao = 2;\n"})
        amb.commit("nao muda")
        self.assertEqual(self.tokens(amb, "unidade", A, N), [N])  # a não cita nem importa nao.ts; n importa
        self.assertEqual(self.tokens(amb, "tipos"), ["roda"])
        self.assertEqual(self.tokens(amb, "telas", T), [T])

    def test_mudanca_fora_de_ts_roda_toda_a_unidade(self):
        amb = self.novo()
        amb.escreve({"config/precos.json": "{}\n"})
        amb.commit("config")
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A, N])

    def test_os_que_varrem_o_repositorio_so_saem_sem_mudanca(self):
        amb = self.novo(passa=False)
        fixo = "tests/unit/static.spec.ts"
        amb.escreve({fixo: "// varre\n"})
        amb.commit("fixo")
        amb.aceita([["npx", "vitest", "run", fixo, A]])
        self.assertEqual(self.tokens(amb, "unidade", fixo, A), [])
        amb.escreve({"src/nao.ts": "export const nao = 3;\n"})
        amb.commit("outro")
        self.assertEqual(self.tokens(amb, "unidade", fixo, A), [fixo])

    def test_comando_que_falhou_nao_e_registrado(self):
        amb = self.novo(passa=False)
        self.assertEqual(amb.roda(["npx", "vitest", "run", A], rc=1).returncode, 1)
        self.assertEqual(amb.roda(["npx", "vitest", "run", N]).returncode, 0)
        amb.grava_registro()
        self.assertEqual(self.tokens(amb, "unidade", A, N), [A])

    def test_g_diferente_roda(self):
        amb = self.novo(passa=False)
        amb.aceita([["npx", "playwright", "test", T, "-g", "Cartão"]])
        self.assertEqual(self.tokens(amb, "telas", T, "-g", "Cartão"), [])
        out = self.tokens(amb, "telas", T, "-g", "Graph")
        self.assertIn(T, out)
        self.assertIn("Graph", out)
        self.assertEqual(self.tokens(amb, "telas", T), [T])  # registro com -g não cobre o arquivo inteiro

    def test_telas_completas_cobrem_qualquer_g(self):
        amb = self.novo(passa=False)
        amb.aceita([["npx", "playwright", "test", T]])
        self.assertEqual(self.tokens(amb, "telas", T, "-g", "Graph"), [])

    def test_opcoes_que_nao_mudam_o_teste_nao_impedem(self):
        amb = self.novo(passa=False)
        amb.aceita([["npx", "playwright", "test", T, "--fully-parallel", "--workers=2", "--reporter=line", "-x"]])
        self.assertEqual(self.tokens(amb, "telas", T), [])
        outro = self.novo(passa=False)
        outro.aceita([["npx", "playwright", "test", T, "--grep-invert", "x"]])
        self.assertEqual(self.tokens(outro, "telas", T), [T])

    def test_registrador_devolve_rc_e_so_registra_sucesso(self):
        amb = self.novo(passa=False)
        self.assertEqual(amb.roda(["npx", "vitest", "run", A], rc=7).returncode, 7)
        self.assertFalse((amb.tmp / "rodou.jsonl").exists())
        self.assertEqual(amb.roda(["npm", "run", "typecheck"]).returncode, 0)
        linha = json.loads((amb.tmp / "rodou.jsonl").read_text().splitlines()[0])
        self.assertEqual(linha["argv"], ["npm", "run", "typecheck"])
        amb2 = self.novo(passa=False)
        self.assertEqual(amb2.roda(["npm", "run", "typecheck"], registro=False).returncode, 0)
        self.assertFalse((amb2.tmp / "rodou.jsonl").exists())

    def test_erro_devolve_tudo_com_saida_zero(self):
        fora = tempfile.mkdtemp(prefix="fora-", dir=self.tmp)  # não é repositório git
        for args, esperado in ((("unidade", A), [A]), (("tipos",), ["roda"])):
            r = subprocess.run([sys.executable, str(CLI), *args], cwd=fora, env=ambiente_limpo(),
                               capture_output=True, text=True, timeout=30)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(r.stdout.split(), esperado)


if __name__ == "__main__":
    unittest.main()
