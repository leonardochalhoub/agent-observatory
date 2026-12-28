"""Nome do projeto (um só, o `id` do factories.yaml) e a folga do relógio que volta. Nomes inventados."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "bin"))
import folha  # noqa: E402

LISTA = """- id: principal
  repos: [oficina, factory-exemplo]
- id: padaria
  nome: Factory Padaria
  repos: [padaria-app]
- id: mercado
"""
PEDIDO = "alinhar o nome no cartão"


class Nome(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.dados, self.fab = self.raiz / "dados", self.raiz / "fabrica"
        self.dados.mkdir()
        (self.fab / "bin").mkdir(parents=True)
        (self.fab / "skills/factory").mkdir(parents=True)
        shutil.copy(RAIZ / "bin/desempenho.py", self.fab / "bin")
        shutil.copy(RAIZ / "skills/factory/SKILL.md", self.fab / "skills/factory")
        self.lista = self.fab / "factories.yaml"
        self.lista.write_text(LISTA)
        self.amb = {**os.environ, "ORCA_CLI_COMMAND": "/nao/existe", "HOME": str(self.raiz), "FABRICA_DESEMPENHO_DIR": str(self.dados),
                    "CLAUDE_CODE_SESSION_ID": "s-1", "PYTHONDONTWRITEBYTECODE": "1",
                    "FACTORY_SPECS_DIR": str(self.raiz / "specs")}
        self.amb.pop("ORCA_AGENT_SESSION_ID", None)

    def roda(self, *args, codigo=0):
        r = subprocess.run([sys.executable, str(self.fab / "bin/desempenho.py"), *args], env=self.amb, text=True,
                           capture_output=True, timeout=10)
        self.assertEqual(r.returncode, codigo, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r

    def estima(self, projeto, n=312, extra=(), **kw):
        spec = self.raiz / "specs" / str(n) / "v1.md"  # tarefa nova só é estimada com spec registrada
        spec.parent.mkdir(parents=True, exist_ok=True)
        spec.write_text("# spec de teste\n", encoding="utf-8")
        return self.roda("estima", projeto, str(n), "--pontos", "1", "--razao", "um nome", "--pedido", PEDIDO, *extra, **kw)

    def grava(self, nome, *linhas):
        (self.dados / nome).write_text("".join(json.dumps(x) + "\n" for x in linhas))

    def lidos(self, nome="desempenho.jsonl"):
        arq = self.dados / nome
        return [json.loads(x) for x in arq.read_text().splitlines()] if arq.exists() else []

    def test_repositorio_e_id_dao_as_mesmas_parecidas(self):
        self.grava("tarefas.jsonl", *({"tarefa": n, "projeto": p, "texto": PEDIDO, "pontos": 1, "real_min": 10,
                                       "fim": f"2026-11-0{d}T10:00:00Z"}
                                      for n, p, d in ((1, "padaria-app", 1), (2, "padaria", 2), (3, "padaria-app", 3), (4, "mercado", 9))))
        for nome in ("padaria", "padaria-app"):
            with self.subTest(nome):
                s = self.roda("semelhantes", nome, "--pedido", PEDIDO).stdout
                self.assertEqual(s.strip().splitlines()[-1], "SEMELHANTES=3,2,1")
                self.assertIn(" estima padaria <tarefa> ", s)

    def test_repositorio_e_id_sao_a_mesma_tarefa_e_grava_o_id(self):
        self.estima("padaria-app")
        self.assertEqual([x["projeto"] for x in self.lidos() + self.lidos("tarefas.jsonl")], ["padaria", "padaria"])
        self.assertIn("já tem estimativa", self.estima("padaria", codigo=1).stderr)
        self.estima("padaria-app", extra=("--revisao", "cresceu", "--causa", "escopo"))
        self.assertEqual(self.lidos()[-1]["projeto"], "padaria")

    def test_a_causa_testes_sai_como_na_tela_do_painel(self):
        self.grava("tarefas.jsonl", {"tarefa": 1, "projeto": "padaria", "texto": PEDIDO, "pontos": 1, "real_min": 10,
                                     "causas": {"testes": 4, "juiz": 1}})
        self.grava("desempenho.jsonl", {"fato": "licao", "projeto": "padaria", "tarefa": 1, "hora": "2026-11-01T00:00:00Z",
                                        "causa": "testes", "licao": "rodar menos", "onde": "x"})
        s = self.roda("semelhantes", "padaria", "--pedido", PEDIDO).stdout
        self.assertIn("pesou: Testes demais (4 min)", s)
        self.assertIn("- Testes demais: rodar menos (x)", s)
        self.assertNotIn("longos demais", s.split("Escolha os pontos")[0])

    def test_nome_que_nao_existe_e_recusado(self):
        for nome in ("padaria-ap", "Padaria", "PADARIA-APP", "fulano/padaria-app", "pa daria", "", "Sem-Factory"):
            for erro in (self.estima(nome, codigo=1).stderr, self.roda("semelhantes", nome, "--pedido", PEDIDO, codigo=1).stderr):
                with self.subTest(nome):
                    for trecho in ("FALHA: ", "principal (oficina, factory-exemplo)", "padaria (padaria-app)", "mercado",
                                   "sem-factory", "factories.yaml"):
                        self.assertIn(trecho, erro)
        self.assertEqual(self.lidos() + self.lidos("tarefas.jsonl"), [])

    def test_sem_factory_e_factory_sem_repos(self):
        self.estima("sem-factory", 1)
        self.estima("mercado", 2)
        self.lista.write_text("- id: mercado\n  repos: feira\n")  # `repos` que não é lista não vira uma letra por nome
        self.estima("mercado", 3)
        self.estima("f", 4, codigo=1)
        self.assertEqual([x["projeto"] for x in self.lidos()], ["sem-factory", "mercado", "mercado"])

    def test_linha_antiga_vale_como_o_id_sem_reescrever(self):
        self.grava("desempenho.jsonl", *({"fato": "estimativa", "projeto": p, "tarefa": n, "hora": "2026-11-01T00:00:00Z",
                                          "pontos": 1, "previsto_min": 15, "teto_min": 30, "sessao": "s-1"}
                                         for n, p in ((7, "factory-exemplo"), (8, "padaria-app"))))
        antes = (self.dados / "desempenho.jsonl").read_bytes()
        self.assertIn("já tem estimativa", self.estima("principal", 7, codigo=1).stderr)
        self.assertIn("já tem estimativa", self.estima("padaria", 8, codigo=1).stderr)
        self.assertEqual((self.dados / "desempenho.jsonl").read_bytes(), antes)
        self.assertEqual(self.le(), ["principal", "padaria"])

    def le(self):
        codigo = "import sys, json; sys.path.insert(0, sys.argv[1]); import desempenho as d; print(json.dumps([f['projeto'] for f in d.fatos()]))"
        r = subprocess.run([sys.executable, "-c", codigo, str(self.fab / "bin")], env=self.amb, text=True, capture_output=True, timeout=10)
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout)

    def test_sem_a_lista_nada_e_gravado_e_a_leitura_segue(self):
        antigo = {"fato": "estimativa", "projeto": "padaria-app", "tarefa": 8, "hora": "2026-11-01T00:00:00Z"}
        for rotulo, texto in (("ausente", None), ("quebrada", "- id: [\n"), ("vazia", ""), ("outra forma", "id: padaria\n"),
                              ("sem id", "- nome: x\n"), ("bytes", b"\xff\xfe\x00")):
            with self.subTest(rotulo):
                self.lista.unlink(missing_ok=True)
                if texto is not None:
                    self.lista.write_bytes(texto if isinstance(texto, bytes) else texto.encode())
                self.grava("desempenho.jsonl", antigo)
                self.assertIn("factories.yaml", self.estima("padaria", codigo=1).stderr)
                self.roda("semelhantes", "padaria", "--pedido", PEDIDO, codigo=1)
                self.assertEqual((self.lidos(), self.lidos("tarefas.jsonl")), ([antigo], []))
                self.assertEqual(self.le(), ["padaria-app"])  # a trava da folha continua lendo
        self.estima("sem-factory", 9)


class Relogio(unittest.TestCase):
    """O relógio deste computador volta 1,5 s: o commit de antes do bind pode sair com data mais nova."""

    def confere(self, adiante):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)

        def git(*a, quando=1_700_000_000):
            data = f"@{quando} +0000"
            amb = {**os.environ, "GIT_AUTHOR_DATE": data, "GIT_COMMITTER_DATE": data, "GIT_AUTHOR_NAME": "t",
                   "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
            return subprocess.run(["git", *a], cwd=tmp.name, env=amb, check=True, text=True, capture_output=True).stdout.strip()

        git("init", "-q")
        git("commit", "-q", "--allow-empty", "-m", "antes", quando=1_700_000_000 + adiante)
        git("commit", "-q", "--allow-empty", "-m", "bind")
        folha.historico_reescrito(Path(tmp.name), git("rev-parse", "HEAD"), Path(tmp.name) / "sem-estado.json")

    def test_ate_10_s_passa(self):
        for adiante in (1, 2, 10):
            with self.subTest(adiante):
                self.confere(adiante)

    def test_mais_que_isso_continua_recusado(self):
        for adiante in (11, 60):
            with self.subTest(adiante), self.assertRaises(SystemExit) as e:
                self.confere(adiante)
            self.assertIn("histórico reescrito", str(e.exception))


if __name__ == "__main__":
    unittest.main()
