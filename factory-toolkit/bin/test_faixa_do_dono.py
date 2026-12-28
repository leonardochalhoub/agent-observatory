#!/usr/bin/env python3
"""O fecha comenta no item por que a tarefa passou da faixa do ponto do dono (painel.jsonl).

Hermético: dados inventados (loja-aurora, tarefa 312); HOME, TMPDIR e FABRICA_DESEMPENHO_DIR
próprios; orca de mentira que anota o comentário em vez de postar. Nenhum item real é comentado."""
import datetime, importlib.util, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

SCRIPT = str(Path(__file__).resolve().with_name("desempenho.py"))
ZERO = datetime.datetime(2026, 1, 10, 10, tzinfo=datetime.timezone.utc)
RULE = "Regra sintética: medir a causa antes de fechar."


def hora(m):
    return (ZERO + datetime.timedelta(minutes=m)).strftime("%Y-%m-%dT%H:%M:%SZ")


def ponto(valor, escala="cinco", tarefa=312):
    linha = {"v": 1, "tipo": "pontos", "tarefa": tarefa, "valor": valor, "em": hora(0)}
    if escala is not None:  # sem escala: linha legada
        linha["escala"] = escala
    return linha


def corpo(chamada):
    """O texto do comentário numa chamada anotada pelo orca de mentira."""
    return chamada[chamada.index("--text") + 1]


class Caso(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.dados, self.projeto = self.t / "dados", self.t / "loja"
        for d in (self.dados, self.projeto / "factory", self.projeto / "skills/teste",
                  self.t / "tmp", self.t / "home/.claude/projects/p"):
            d.mkdir(parents=True)
        orca = self.t / "orca"  # anota o comentário; o resto (item show) vem de orca.json
        orca.write_text(
            f"#!{sys.executable}\n"
            "import json, sys\n"
            f"T = {str(self.t)!r}\n"
            "if sys.argv[3:4] == ['comment']:\n"
            "    if sys.argv[5:6] != ['--text'] or sys.argv[7:] != ['--json']: sys.exit(2)  # como o orca real\n"
            "    open(T + '/comentou.jsonl', 'a').write(json.dumps(sys.argv[1:]) + '\\n')\n"
            "    print(open(T + '/comentario.json').read())\n"
            "else:\n"
            "    print(open(T + '/orca.json').read())\n"
        )
        orca.chmod(0o755)
        self.env = {
            "PATH": os.environ["PATH"], "HOME": str(self.t / "home"), "TMPDIR": str(self.t / "tmp"),
            "FABRICA_DESEMPENHO_DIR": str(self.dados), "ORCA_CLI_COMMAND": str(orca),
            "PYTHONIOENCODING": "utf-8",
        }
        fabrica = self.t / "fabrica"  # o script numa Factory de mentira: a lista de projetos é inventada
        (fabrica / "bin").mkdir(parents=True)
        shutil.copy(SCRIPT, fabrica / "bin")
        (fabrica / "factories.yaml").write_text("- id: loja-aurora\n  repos: [loja]\n")
        self.script = str(fabrica / "bin/desempenho.py")
        (self.projeto / "skills/teste/SKILL.md").write_text("# regra de fixture\n\n" + RULE + "\n")
        subprocess.run(["git", "init", "-q"], cwd=self.projeto, check=True, capture_output=True)
        subprocess.run(["git", "config", "user.name", "fixture"], cwd=self.projeto, check=True)
        subprocess.run(["git", "config", "user.email", "fixture@example.invalid"], cwd=self.projeto, check=True)
        subprocess.run(["git", "add", "skills/teste/SKILL.md"], cwd=self.projeto, check=True)
        subprocess.run(["git", "commit", "-qm", "add synthetic lesson rule"], cwd=self.projeto, check=True)
        self.orca()
        self.comentario()

    # ---- dados inventados
    def orca(self, *mudancas):
        ev = [{"kind": "status", "at": int((ZERO.timestamp() + m * 60) * 1000), "data": {"to": para}}
              for m, para in mudancas]
        (self.t / "orca.json").write_text(json.dumps({"ok": True, "result": {"events": ev}}))

    def comentario(self, aceito=True):
        (self.t / "comentario.json").write_text(json.dumps({"ok": aceito}))

    def comentados(self):
        arq = self.t / "comentou.jsonl"
        return [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []

    def acrescenta(self, arq, *linhas):
        arq.parent.mkdir(parents=True, exist_ok=True)
        with arq.open("a") as f:
            f.write("".join((x if isinstance(x, str) else json.dumps(x)) + "\n" for x in linhas))

    def painel(self, *linhas, arq=None):
        self.acrescenta(arq or self.dados / "agile/painel.jsonl", *linhas)

    def fato(self, m=0, previsto=15, tarefa=312, sessao="s-1"):
        self.acrescenta(self.dados / "desempenho.jsonl", {
            "fato": "estimativa", "projeto": "loja-aurora", "tarefa": tarefa, "hora": hora(m),
            "sessao": sessao, "quando": "antes", "pontos": 4, "previsto_min": previsto, "teto_min": 30})

    def registro(self, *minutos):
        self.acrescenta(self.t / "home/.claude/projects/p/s-1.jsonl",
                        *({"timestamp": hora(m)} for m in minutos))

    def medidor(self, de, ate, vaga=0, aceito=True):
        self.acrescenta(self.projeto / "factory/runs.jsonl", {
            "task_id": "T-x", "supervisor_sessao": {"claude": "s-1"}, "started_at": hora(de),
            "ended_at": hora(ate), "espera_vaga_s": vaga * 60, "accepted": aceito, "verify": "SKIPPED"})
        self.commita("factory/runs.jsonl")

    def commita(self, arquivo):  # o fecha recusa arquivo solto na pasta
        subprocess.run(["git", "add", arquivo], cwd=self.projeto, check=True, capture_output=True)
        subprocess.run(["git", "commit", "-qm", "fixture"], cwd=self.projeto, check=True, capture_output=True)

    def caso(self):
        """150 min de relógio: fila 90, parada sem registro 20, máquina cheia 10, rodadas 5, trabalho 25."""
        self.fato()
        self.registro(0, 5, 10, 15, 20, 40, 45, 50, 140, 145, 150)
        self.orca((50, "waiting"), (140, "in_progress"))
        self.medidor(10, 20, vaga=10)
        self.medidor(40, 45, aceito=False)

    # ---- comandos
    def fecha(self, *extra, rc=0):
        """O fecha com lição dispensada: 150 min com previsto de 15 passa muito do previsto."""
        r = subprocess.run(
            [sys.executable, self.script, "fecha", "loja-aurora", "312", "--licao", RULE,
             "--onde", "skills/teste/SKILL.md", *extra],
            cwd=self.projeto, env=self.env, capture_output=True, text=True, timeout=30)
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r

    def faixas(self):
        arq = self.dados / "desempenho.jsonl"
        if not arq.exists():
            return []
        dados = [json.loads(l) for l in arq.read_text().splitlines()]
        return [d for d in dados if d["fato"] == "faixa"]


class Faixa(Caso):
    def test_comenta_e_grava_a_faixa_sem_ninguem_pedir(self):  # B-1
        self.caso()
        self.painel(ponto(1))
        self.fecha()
        self.assertEqual(len(self.comentados()), 1)
        chamada = self.comentados()[0]
        self.assertEqual(chamada[:4], ["bot", "item", "comment", "312"])
        self.assertIn("seu ponto 1 (faixa de 30 min). Real: 150 min, 120 min acima da faixa.",
                      corpo(chamada))
        self.assertEqual(len(self.faixas()), 1)
        f = self.faixas()[0]
        self.assertEqual((f["tarefa"], f["pontos"], f["faixa_min"], f["real_min"]), (312, 1, 30, 150))

    def test_partes_mais_o_nao_medido_somam_o_relogio(self):  # B-2
        self.caso()
        self.painel(ponto(1))
        self.fecha()
        f = self.faixas()[0]
        self.assertEqual(f["partes"], {
            "espera por você": 0, "fila (em pausa no item)": 90, "parada sem registro": 20,
            "máquina cheia": 10, "rodadas recusadas": 5, "trabalho": 25})
        self.assertEqual((f["relogio_min"], f["nao_medido_min"]), (150, 0))
        self.assertEqual(sum(f["partes"].values()) + f["nao_medido_min"], f["relogio_min"])
        self.assertNotIn("testes", f["partes"], "testes só aparece se anotado")

    def test_testes_anotados_saem_do_trabalho(self):  # B-2, com a borda dos testes
        self.caso()
        self.painel(ponto(1))
        self.fecha("--causa", "testes", "--minutos", "5", "--nota", "rodou a suíte")
        f = self.faixas()[0]
        self.assertEqual((f["partes"]["testes"], f["partes"]["trabalho"]), (5, 20))
        self.assertIn("- testes: 5 min", corpo(self.comentados()[0]))

    def test_maior_causa_nao_conta_a_espera_por_voce(self):  # B-3
        self.fato()
        self.registro(0, 5, 10, 15, 20, 40, 45, 50, 140, 145, 150)
        self.orca((20, "needs_you"), (120, "in_progress"))  # 100 min esperando você
        self.medidor(10, 20, vaga=10)
        self.medidor(40, 45, aceito=False)
        self.painel(ponto(1))
        self.fecha()
        texto = corpo(self.comentados()[0])
        self.assertIn("Maior causa medida: parada sem registro, 20 min.", texto)
        self.assertNotIn("Maior causa medida: espera por você", texto)
        self.assertEqual(self.faixas()[0]["partes"]["espera por você"], 100)

    def test_fora_da_escala_ou_sem_faixa_nao_comenta(self):  # B-4
        casos = {
            "valor 7": ponto(7),
            "valor 0": ponto(0),
            "valor 1.0 (float)": ponto(1.0),
            "valor true (bool)": ponto(True),
            "valor texto": ponto("1"),
            "NaN": '{"v":1,"tipo":"pontos","tarefa":312,"valor":NaN,"escala":"cinco"}',
            "escala fib": ponto(1, escala="fib"),
            "sem escala (legado)": ponto(1, escala=None),
            "valor nulo (cancelado)": ponto(None),
            "outra tarefa": ponto(1, tarefa=999),
        }
        for nome, linha in casos.items():
            with self.subTest(nome):
                self.setUp()
                self.caso()
                self.painel(linha)
                self.fecha()
                self.assertEqual(self.comentados(), [])
                self.assertEqual(self.faixas(), [])

    def test_dentro_da_faixa_nao_comenta(self):  # B-4
        self.fato()
        self.registro(0, 5, 10, 15, 20)  # 20 min, abaixo dos 30 da faixa
        self.orca()
        self.painel(ponto(1))
        self.fecha()
        self.assertEqual(self.comentados(), [])
        self.assertEqual(self.faixas(), [])

    def test_orca_recusa_nao_grava_e_o_proximo_fecha_comenta_uma_vez(self):  # B-5, B-6
        self.caso()
        self.painel(ponto(1))
        self.comentario(aceito=False)
        r = self.fecha()
        self.assertIn("AVISO", r.stderr)
        self.assertEqual(self.faixas(), [], "sem aceite do Orca, nenhum fato")
        self.assertTrue((self.dados / "tarefas.jsonl").exists(), "o fecha segue")
        self.comentario()
        self.fecha()
        self.assertEqual(len(self.comentados()), 2)
        self.assertEqual(len(self.faixas()), 1)
        self.fecha()  # de novo: nem comentário nem fato
        self.assertEqual(len(self.comentados()), 2)
        self.assertEqual(len(self.faixas()), 1)

    def test_painel_sai_da_pasta_do_registro_e_nunca_de_casa(self):  # B-7
        self.caso()
        self.painel(ponto(1), arq=self.t / "home/agile/painel.jsonl")  # a pasta pessoal
        self.fecha()
        self.assertEqual(self.comentados(), [], "o painel de casa não vale")

        self.setUp()
        self.caso()
        self.env["OBS_AGILE"] = str(self.t / "outra")
        self.painel(ponto(1), arq=self.t / "outra/painel.jsonl")
        self.painel(ponto(5))  # o da pasta do registro, ignorado com OBS_AGILE
        self.fecha()
        self.assertEqual(self.faixas()[0]["pontos"], 1)

    def test_ultima_linha_decide_e_legado_e_estragada_nao_decidem(self):
        with self.subTest("legado e linha estragada não decidem: vale o ponto 1"):
            self.setUp()
            self.caso()
            self.painel('{"tipo": "pontos", "tarefa": 312, "valor": 1, "escala": "cinco"', ponto(1),
                        ponto(3, escala=None))
            self.fecha()
            self.assertEqual(len(self.comentados()), 1)
            self.assertEqual(self.faixas()[0]["pontos"], 1)
        with self.subTest("a última é o ponto 2: faixa de 4 h, 150 min cabem"):
            self.setUp()
            self.caso()
            self.painel(ponto(1), ponto(2))
            self.fecha()
            self.assertEqual(self.comentados(), [])
        with self.subTest("a última é nula: cancelado"):
            self.setUp()
            self.caso()
            self.painel(ponto(1), ponto(None))
            self.fecha()
            self.assertEqual(self.comentados(), [])


class Partes(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location("desempenho", SCRIPT)
        self.d = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.d)

    def tempos(self, **mais):
        base = {"relógio": 600, "trabalhando": 600, "esperando o dono": 0, "em pausa no item": 0,
                "parada": 0, "esperando vaga": None, "refeita por preparo": None,
                "refeita por código": None}
        return {**base, **mais}

    def test_sem_medidor_o_trabalho_nao_e_medido(self):
        partes, relogio, nao = self.d.partes_do_relogio(self.tempos(), None)
        self.assertEqual(
            (partes, relogio, nao),
            ({"espera por você": 0, "fila (em pausa no item)": 0, "parada sem registro": 0}, 10, 10))

    def test_testes_nao_passam_do_trabalho(self):
        t = self.tempos(**{"relógio": 3000, "esperando vaga": 0, "refeita por preparo": 0,
                           "refeita por código": 0})
        partes, relogio, nao = self.d.partes_do_relogio(t, 30)  # 30 min anotados, 10 de trabalho
        self.assertEqual((partes["testes"], partes["trabalho"], relogio, nao), (10, 0, 50, 40))
        self.assertEqual(sum(partes.values()) + nao, relogio)


if __name__ == "__main__":
    unittest.main()
