#!/usr/bin/env python3
"""F25: o risco sai dos arquivos mudados, e o medidor o guarda; risco alto sem juiz exige o motivo."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_folha  # noqa: E402 (o módulo, não as classes: importadas, os testes delas rodariam aqui de novo)
from test_folha import BOM  # noqa: E402
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

RISCO = Path(__file__).resolve().parent / "risco.py"
CODIGO = [f"components/tela{n}.tsx" for n in range(6)]


def registra_executor(teste):
    """Parte com código tem WORKER no registro (R-6, conta-do-supervisor): a entrada do executor no estado da parte, como o fundo grava."""
    (arq,) = list(Path(teste.d, ".git/folha").glob("*.json"))
    e = json.loads(arq.read_text())
    e["executores"] = [{"pasta": "worker", "branch": "worker-branch", "modelo": "claude-haiku-5-5", "esforco": "high",
                        "especialista": "agentspec:python:python-developer", "sessao": None}]
    arq.write_text(json.dumps(e))


class Repo(unittest.TestCase):
    """Um repositório de verdade: `muda` faz um commit no branch e devolve o que o risco.py diz dele."""

    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.d = Path(t.name)
        self.env = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        self.git("init", "-q", "-b", "main")
        self.escreve({"README.md": "a\n"}); self.git("tag", "base")

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.d, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def escreve(self, arquivos):
        for nome, texto in arquivos.items():
            p = self.d / nome; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(texto)
        self.git("add", "-A"); self.git("commit", "-qm", "feat: login e preço da session")  # a palavra do título não conta

    def risco(self, *a):
        r = subprocess.run([sys.executable, RISCO, *a], cwd=self.d, env=self.env, capture_output=True, text=True, timeout=30)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return json.loads(r.stdout)

    def muda(self, *nomes, texto="x\n"):
        self.git("checkout", "-q", "--detach", "base")
        self.escreve({n: texto for n in nomes})
        r = self.risco("--diff", "base")
        return r["nivel"], r["chama_dono"], [m["motivo"] for m in r["motivos"]]


class Arquivos(Repo):
    def test_motivos_de_risco_alto_chamam_o_dono(self):
        for motivo, nomes in {
            "banco": ["supabase/migrations/0050_x.sql", "db/schema.sql", "db/migrations/0004.ts", "src/server/db.ts", "prisma/schema.prisma"],
            "login e permissão": ["lib/auth.ts", "middleware.ts", "app/login/page.tsx", "lib/useAuth.ts", "lib/authorize.ts", "server/permissoes.py"],
            "dinheiro e preço": ["config/prices.json", "lib/pagamento/pix.ts", "app/checkout/page.tsx"],
            "credencial": [".env.example", "lib/secrets.ts", ".gitleaksignore"],
        }.items():
            for nome in nomes:
                with self.subTest(nome=nome):
                    self.assertEqual(self.muda(nome), ("alto", True, [motivo]))

    def test_nome_parecido_nao_e_risco(self):
        for nome in ("components/sessao.tsx", "components/AuthorCard.tsx", "lib/authors.ts", "lib/sprint.ts", "lib/aprecosada.ts",
                     "lib/dbFormat.ts", "lib/db/cliente.ts", "components/SchemaCard.tsx"):
            with self.subTest(nome=nome):
                self.assertEqual(self.muda(nome), ("baixo", False, []))

    def test_teste_texto_imagem_e_registro_nao_contam(self):
        fora = ["tests/auth.spec.ts", "lib/login.test.ts", "bin/test_login.py", "e2e/checkout.ts", "docs/pagamento.html", "README.md",
                "public/preco.png", "factory/runs.jsonl", "cvg/tasks/T-0.md", "tests/fixtures/banco.sql"]
        self.assertEqual(self.muda(*fora), ("baixo", False, []))
        self.assertEqual(self.risco("--diff", "base")["codigo"], 0)

    def test_mais_de_cinco_arquivos_de_codigo_e_medio(self):
        self.assertEqual(self.muda(*CODIGO[:5], "tests/a.spec.ts", "README.md")[0], "baixo")
        self.assertEqual(self.muda(*CODIGO), ("médio", False, []))
        self.assertEqual(self.risco("--diff", "base")["codigo"], 6)

    def test_o_motivo_traz_os_arquivos(self):
        self.muda("lib/auth.ts", "db/a.sql", "lib/x.ts")
        self.assertEqual(self.risco("--diff", "base")["motivos"],
                         [{"motivo": "banco", "arquivos": ["db/a.sql"]}, {"motivo": "login e permissão", "arquivos": ["lib/auth.ts"]}])


class ApagaDado(Repo):
    def test_linha_nova_que_apaga_dado(self):
        for linha in ('db.exec("DELETE FROM usage WHERE run_id = ?")', "drop table contas;", "alter table x drop  column y", "TRUNCATE TABLE x"):
            with self.subTest(linha=linha):
                self.assertEqual(self.muda("lib/limpa.ts", texto=linha + "\n"), ("alto", True, ["apaga dado"]))
        self.assertEqual(self.muda("db/z.sql", texto="truncate contas;\n"), ("alto", True, ["banco", "apaga dado"]))

    def test_o_que_nao_e_linha_nova_de_codigo_nao_conta(self):
        self.assertEqual(self.muda("components/nome.tsx", texto='<p className="truncate">\n'), ("baixo", False, []))
        self.assertEqual(self.muda("tests/limpa.spec.ts", texto="delete from usage\n"), ("baixo", False, []))
        self.git("checkout", "-q", "--detach", "base")
        self.escreve({"lib/a.ts": "a\ndelete from usage\nb\n"}); self.git("tag", "-f", "velho")
        self.escreve({"lib/a.ts": "a\ndelete from usage\nb2\n"})
        self.assertEqual(self.risco("--diff", "velho")["nivel"], "baixo")  # a linha já existia
        self.escreve({"lib/a.ts": "a\nb2\n"})
        self.assertEqual(self.risco("--diff", "velho")["nivel"], "baixo")  # a linha saiu


class Origem(Repo):
    def test_o_que_a_base_andou_depois_nao_conta(self):
        self.git("checkout", "-q", "-b", "tarefa", "base"); self.escreve({"lib/x.ts": "x\n"})
        self.git("checkout", "-q", "main"); self.escreve({"db/novo.sql": "create table x();\n"})
        self.git("checkout", "-q", "tarefa")
        r = self.risco("--diff", "main")
        self.assertEqual((r["nivel"], r["codigo"]), ("baixo", 1))
        self.assertEqual(self.risco("--diff", "base", "--ate", "main")["nivel"], "alto")

    def test_motor_da_factory_e_alto_e_nao_chama_o_dono(self):
        self.assertEqual(self.muda("bin/entrega.py"), ("baixo", False, []))  # num projeto, bin/ é código comum
        self.git("checkout", "-q", "--detach", "base"); self.escreve({"bin/folha.py": "#\n"}); self.git("tag", "-f", "base")
        for nome in ("bin/entrega.py", ".agents/cvg", "ferramentas/x.sh", "evaluator/run.py"):
            with self.subTest(nome=nome):
                self.assertEqual(self.muda(nome), ("alto", False, ["motor da Factory"]))
        self.assertEqual(self.muda("bin/test_x.py", "skills/a/SKILL.md"), ("baixo", False, []))
        self.assertEqual(self.muda("bin/x.py", ".env"), ("alto", True, ["credencial", "motor da Factory"]))

    def test_pela_spec_antes_do_codigo(self):
        self.escreve({"cvg/tasks/a.md": "---\nid: T-0\ntouches_paths:\n  - lib/x.ts\ncreates_paths:\n  - supabase/migrations/0050_x.sql\n---\n# login\n",
                      "cvg/tasks/b.md": "---\nid: T-0\ntouches_paths:\n  - lib/x.ts\ncreates_paths: []\n---\n# preço e login\n"})
        r = self.risco("--spec", "cvg/tasks/a.md")
        self.assertEqual((r["nivel"], r["chama_dono"], r["codigo"]), ("alto", True, 2))
        self.assertEqual(self.risco("--spec", "cvg/tasks/b.md")["nivel"], "baixo")

    def test_base_que_nao_existe_diz_a_causa(self):
        r = subprocess.run([sys.executable, RISCO, "--diff", "nada"], cwd=self.d, capture_output=True, text=True)
        self.assertNotEqual(r.returncode, 0)
        self.assertTrue(r.stderr.startswith("FALHA: "), r.stderr)


class Medidor(test_folha.Aceite):
    """O `fim` grava o risco do que foi aceito e, com risco alto e sem juiz, exige o motivo."""
    test_ordem_e_recibos = test_reprovado_nao_aceita = None

    def aceita(self, arquivo, *flags):
        if not flags:
            self.env.pop("FABRICA_JUIZ")
        self.commit("cvg/tasks/s.md", BOM)
        self.run_folha("inicio", "cvg/tasks/s.md")
        base = self.git("rev-parse", "HEAD")
        self.commit(arquivo, "codigo\n")
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho "accepted: true" >> cvg/tasks/s.md\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30", *flags)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def linha(self):
        return json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])

    def test_risco_alto_sem_juiz_pede_o_motivo(self):
        self.aceita("lib/auth.ts")
        registra_executor(self)
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita", "--notas", "executor haiku")
        self.assertNotEqual(r.returncode, 0)
        for trecho in ("login e permissão", "lib/auth.ts", "--sem-juiz"):
            self.assertIn(trecho, r.stderr)
        self.assertFalse(Path(self.d, "factory/runs.jsonl").exists())  # nada gravado, e a folha segue aberta
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita", "--notas", "executor haiku", "--sem-juiz", "o eval cobre os três papéis")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual((self.linha()["risco"], self.linha()["risco_motivos"]), ("alto", ["login e permissão"]))
        self.assertEqual(self.linha()["notes"], "juiz desligado pelo dono; executor haiku; sem juiz: o eval cobre os três papéis")

    def test_com_juiz_o_motivo_nao_e_pedido(self):
        self.aceita("lib/auth.ts", "--juiz", "codex")
        registra_executor(self)
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual((self.linha()["risco"], self.linha()["verify"]), ("alto", "UPHELD"))

    def test_risco_baixo_segue_como_antes(self):
        self.aceita("lib/x.ts")
        registra_executor(self)
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual((self.linha()["risco"], self.linha()["risco_motivos"]), ("baixo", []))
        self.assertEqual(self.linha()["notes"], "juiz desligado pelo dono")

    def test_ciclo_parado_usa_o_que_a_spec_promete_e_nunca_trava(self):
        self.commit("spec.md", BOM.replace("---\n", "---\ntouches_paths:\n  - lib/auth.ts\n", 1))
        self.run_folha("inicio", "spec.md")
        r = self.run_folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual((self.linha()["risco"], self.linha()["accepted"]), ("alto", False))
        self.commit("velho.md", BOM.replace("effort: S\n", "effort: S\neffort: S\n"))  # frontmatter que não se lê
        self.assertEqual(self.run_folha("inicio", "velho.md").returncode, 0)
        r = self.run_folha("fim", "velho.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.linha()["risco"], "baixo")


if __name__ == "__main__":
    unittest.main()
