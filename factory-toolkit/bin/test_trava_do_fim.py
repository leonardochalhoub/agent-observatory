#!/usr/bin/env python3
"""A estimativa nova cobra o fim das anteriores: fecha sozinho o que dá e recusa o muito acima sem causa e lição.

Hermético: dados inventados; HOME e FABRICA_DESEMPENHO_DIR próprios; `orca` de mentira, um arquivo por item."""
import datetime, json, os, shutil, subprocess, sys, tempfile, time, unittest
from pathlib import Path

from test_desempenho import TABELA

SCRIPT = Path(__file__).resolve().with_name("desempenho.py")
ZERO = datetime.datetime(2027, 1, 10, 10, tzinfo=datetime.timezone.utc)  # depois do corte
REGRA = "Regra sintética: medir a causa antes de fechar."
REGRA_TESTES = "Teste só o que mede a mudança; não repita rodada larga para conferir de novo o que já passou com o mesmo código."
REGRA_PARADA = "Para liberar pausa, interrupção ou atraso, associe a lição à ocorrência medida no projeto, na sessão e no início da folha."


def hora(m):
    return (ZERO + datetime.timedelta(minutes=m)).strftime("%Y-%m-%dT%H:%M:%SZ")


class TravaDoFim(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.t = Path(tmp.name).resolve()
        self.dados, casa = self.t / "dados", self.t / "home/.claude/projects/p"
        for d in (self.dados, casa, self.t / "fabrica/bin", self.t / "fabrica/skills/factory"):
            d.mkdir(parents=True)
        (self.t / "skills/factory").mkdir(parents=True)
        self.script = self.t / "fabrica/bin/desempenho.py"
        shutil.copy(SCRIPT, self.script)
        (self.t / "fabrica/factories.yaml").write_text("- id: padaria\n- id: acougue\n")
        (self.t / "skills/factory/SKILL.md").write_text(
            "# Factory\n\n" + TABELA + "\n" + REGRA + "\n" + REGRA_TESTES + "\n" + REGRA_PARADA + "\n",
            encoding="utf-8")
        subprocess.run(["git", "init", "-q"], cwd=self.t, check=True, capture_output=True)
        subprocess.run(["git", "config", "user.name", "fixture"], cwd=self.t, check=True)
        subprocess.run(["git", "config", "user.email", "fixture@example.invalid"], cwd=self.t, check=True)
        subprocess.run(["git", "add", "skills/factory/SKILL.md"], cwd=self.t, check=True)
        subprocess.run(["git", "commit", "-qm", "add synthetic lesson rule"], cwd=self.t, check=True)
        (self.t / "fabrica/skills/factory/SKILL.md").write_text("# Factory\n\n" + TABELA, encoding="utf-8")
        orca = self.t / "orca"
        orca.write_text(f"#!/bin/sh\necho $4 >> {self.t}/chamadas\ncat {self.t}/orca-$4.json\n")
        orca.chmod(0o755)
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.t / "home"), "FABRICA_DESEMPENHO_DIR": str(self.dados),
                    "ORCA_CLI_COMMAND": str(orca), "PYTHONIOENCODING": "utf-8", "CLAUDE_CODE_SESSION_ID": "s-nova",
                    "FACTORY_SPECS_DIR": str(self.t / "specs")}

    # ---- dados inventados
    def acrescenta(self, arq, *linhas):
        with arq.open("a") as f:
            f.write("".join(json.dumps(x) + "\n" for x in linhas))

    def fato(self, fato, tarefa, **mais):
        self.acrescenta(self.dados / "desempenho.jsonl", {"fato": fato, "projeto": "padaria", "tarefa": tarefa, "hora": hora(0), **mais})

    def estado(self, tarefa, para="done", quando=None):
        at = quando or ZERO + datetime.timedelta(minutes=600)
        (self.t / f"orca-{tarefa}.json").write_text(json.dumps({"ok": True, "result": {"events": [
            {"kind": "status", "at": int(at.timestamp() * 1000), "data": {"to": para}}]}}))

    def tarefa(self, n, real=60, previsto=15, projeto="padaria", quando="antes", minutos=None, m=0):
        """Estimada no minuto m, com registro até m + real (de 5 em 5: nada medido como parada), done no Orca."""
        self.fato("estimativa", n, projeto=projeto, quando=quando, pontos=1, previsto_min=previsto, teto_min=2 * previsto,
                  sessao=f"s-{n}", hora=hora(m))
        if real is not None:
            self.acrescenta(self.t / f"home/.claude/projects/p/s-{n}.jsonl",
                            *({"timestamp": hora(m + x)} for x in (minutos or range(0, real + 1, 5))))
        self.estado(n)

    # ---- comandos
    def estima(self, n=400, projeto="padaria", rc=0, mais=()):
        spec = self.t / "specs" / str(n) / "v1.md"  # tarefa nova só é estimada com spec registrada
        spec.parent.mkdir(parents=True, exist_ok=True)
        spec.write_text("# spec de teste\n", encoding="utf-8")
        r = subprocess.run([sys.executable, str(self.script), "estima", projeto, str(n), "--pontos", "1", "--razao", "r",
                            "--pedido", "pedido inventado", *mais], cwd=self.t, env=self.env, capture_output=True, text=True, timeout=30)
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r.stdout + r.stderr

    def ler(self, nome):
        arq = self.dados / nome
        return [json.loads(x) for x in arq.read_text().splitlines()] if arq.exists() else []

    def fechadas(self):
        return {x["tarefa"]: x["real_min"] for x in self.ler("tarefas.jsonl") if "real_min" in x}

    def chamadas(self):
        arq = self.t / "chamadas"
        return arq.read_text().split() if arq.exists() else []

    # ---- as regras
    def test_abaixo_dentro_e_passou_fecham_sozinhos(self):
        self.tarefa(1, real=20, previsto=60)
        self.tarefa(2, real=20)
        self.tarefa(3, real=30)
        self.fato("causa", 3, causa="testes", minutos=15, nota="teste além do previsto")
        self.fato("licao", 3, licao=REGRA_TESTES, onde="skills/factory/SKILL.md", causa="testes")
        out = self.estima()
        for linha in ("Fechei a tarefa 1: previsto 60 min, real 20 min, abaixo", "Fechei a tarefa 2: previsto 15 min, real 20 min, dentro",
                      "Fechei a tarefa 3: previsto 15 min, real 30 min, passou", "ESTIMATIVA: tarefa 400"):
            self.assertIn(linha, out)
        self.assertEqual(self.fechadas(), {1: 20, 2: 20, 3: 30})
        self.assertNotIn("FECHADA", out)

    def test_muito_acima_sem_causa_ou_licao_recusa_e_lista_todas(self):
        self.tarefa(1)
        self.tarefa(2)
        self.fato("causa", 2, causa="escopo", minutos=10, nota="n")
        self.tarefa(3)
        self.fato("licao", 3, licao="l", onde="skills/factory/SKILL.md")  # lição sem causa nenhuma
        out = self.estima(rc=1)
        for n in (1, 2, 3):
            self.assertIn(f"A tarefa {n} teve atraso ou evento medido sem causa e lição; anote antes de começar outra", out)
            self.assertIn(f"{self.script} compara padaria {n}\n", out)
            self.assertIn(f"{self.script} fecha padaria {n} --causa ", out)
        for comando in [x.strip() for x in out.splitlines() if x.startswith("  python3 ")]:  # colado como está, o shell aceita
            r = subprocess.run(comando, shell=True, cwd=self.t, env=self.env, capture_output=True, text=True, timeout=30)
            self.assertEqual(r.returncode, 0 if " compara " in comando else 1, comando + r.stderr)
            self.assertNotIn("yntax", r.stderr)
        self.assertEqual(self.fechadas(), {})
        self.assertNotIn(400, [x["tarefa"] for x in self.ler("desempenho.jsonl") + self.ler("tarefas.jsonl")])

    def test_muito_acima_com_causa_e_licao_fecha_sozinho(self):
        self.tarefa(1)
        self.fato("causa", 1, causa="escopo", minutos=45, nota="n")
        self.fato("licao", 1, licao="l", onde="skills/factory/SKILL.md", causa="escopo")
        self.tarefa(2, minutos=(0, 5, 55, 60))  # pausa medida, causa parada
        self.fato("causa", 2, causa="parada", minutos=50, nota="pausa medida")
        self.fato("licao", 2, licao=REGRA_PARADA, onde="skills/factory/SKILL.md", causa="parada")
        out = self.estima()
        for n in (1, 2):
            self.assertIn(f"Fechei a tarefa {n}: previsto 15 min, real 60 min, muito acima", out)
        self.assertEqual(self.fechadas(), {1: 60, 2: 60})

    def test_a_pendencia_de_um_projeto_nao_barra_o_outro(self):
        self.tarefa(1, projeto="acougue")
        self.assertIn("ESTIMATIVA: tarefa 400", self.estima())
        self.assertEqual(self.chamadas(), [])
        out = self.estima(500, projeto="acougue", rc=1)
        self.assertIn("A tarefa 1 teve atraso ou evento medido sem causa e lição; anote antes de começar outra", out)
        self.assertNotIn("A tarefa 400 ", out)

    def test_so_a_primeira_estimativa_olha(self):
        self.tarefa(1)
        self.assertIn("ASSUME: tarefa 1", self.estima(1))
        self.assertIn("já tem estimativa", self.estima(1, rc=1))
        self.assertIn("REVISAO: tarefa 1", self.estima(1, mais=("--revisao", "m", "--causa", "escopo")))
        self.assertEqual(self.chamadas(), [])

    def test_o_que_nao_entra(self):
        self.tarefa(1)
        self.estado(1, "in_progress")
        self.tarefa(2)
        self.estado(2, "canceled")
        self.tarefa(3)
        self.estado(3, quando=datetime.datetime(2026, 12, 24, 3, tzinfo=datetime.timezone.utc))  # no corte, não depois
        self.tarefa(4, quando="depois")
        self.tarefa(5)
        self.acrescenta(self.dados / "tarefas.jsonl", {"tarefa": 5, "projeto": "padaria", "real_min": 60})
        out = self.estima()
        self.assertIn("ESTIMATIVA: tarefa 400", out)
        self.assertNotIn("Fechei", out)
        self.assertNotIn("AVISO: não li", out)
        self.assertEqual(sorted(self.chamadas()), ["1", "2", "3"])

    def test_orca_ilegivel_avisa_numa_linha_e_para_de_perguntar(self):
        for n in (1, 2, 3):
            self.tarefa(n, m=n)
        (self.t / "orca-3.json").unlink()
        out = self.estima()
        self.assertIn("AVISO: não li no Orca ou no registro as tarefas 3, 2, 1: seguem sem fechar\n", out)
        self.assertIn("ESTIMATIVA: tarefa 400", out)
        self.assertEqual(self.chamadas(), ["3"])

    def test_orca_pendurado_avisa_em_menos_de_dez_segundos(self):
        self.tarefa(1)
        (self.t / "orca").write_text("#!/bin/sh\nexec sleep 60\n")
        antes = time.monotonic()
        out = self.estima()
        self.assertLess(time.monotonic() - antes, 10)
        self.assertIn("as tarefas 1: seguem sem fechar", out)
        self.assertIn("ESTIMATIVA: tarefa 400", out)

    def test_registro_ilegivel_avisa_e_olha_as_outras(self):
        self.tarefa(1, real=20, m=1)
        self.tarefa(2, real=None, m=2)
        out = self.estima()
        self.assertIn("as tarefas 2: seguem sem fechar", out)
        self.assertIn("Fechei a tarefa 1:", out)
        self.assertEqual(self.fechadas(), {1: 20})

    def test_tarefa_antiga_que_nao_da_para_analisar_so_avisa(self):
        self.tarefa(1, real=20, m=1)  # o índice traz outro projeto para ela
        self.acrescenta(self.dados / "tarefas.jsonl", {"tarefa": 1, "projeto": "acougue"})
        self.tarefa(2, real=None, m=2)  # o registro dela não abre
        (self.t / "home/.claude/projects/p/s-2.jsonl").mkdir()
        self.tarefa(3, real=20, m=3)
        out = self.estima()
        self.assertIn("as tarefas 2, 1: seguem sem fechar", out)
        self.assertIn("Fechei a tarefa 3:", out)
        self.assertIn("ESTIMATIVA: tarefa 400", out)
        self.assertEqual(self.fechadas(), {3: 20})

    def test_no_maximo_as_dez_mais_novas(self):
        for n in range(1, 13):
            self.tarefa(n, real=20, m=n)
        self.estima()
        self.assertEqual(sorted(self.fechadas()), list(range(3, 13)))
        self.assertEqual(len(self.chamadas()), 10)


if __name__ == "__main__":
    unittest.main()
