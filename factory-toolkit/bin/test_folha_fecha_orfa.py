"""Folha abandonada fecha com prova; folha viva é recusada; o fim da folha aceita se repete pelo recibo, uma vez."""
import hashlib, json, os, subprocess, sys, unittest
from pathlib import Path

from test_folha import Base, BOM, FOLHA  # noqa: E402
import desempenho
import folha
os.environ["FABRICA_FACTORY_ROOTS"] = ""

# processo com nome de harness: roda o que mandam através de um shell (que sai) e continua vivo até fecharem o stdin
AGENTE = """#!/usr/bin/env python3
import subprocess, sys
r = subprocess.run(["sh", "-c", 'timeout 100 "$0" "$@"; exit $?', *sys.argv[1:]], stdin=subprocess.DEVNULL, capture_output=True, text=True)
print(r.returncode, flush=True)
sys.stdin.read()
"""


class Orfa(Base):
    def setUp(self):
        super().setUp()
        self.agentes = []
        self.addCleanup(lambda: [self.matar(p) for p in self.agentes])
        self.commit("spec.md", BOM)

    def estado(self):
        arqs = [p for p in Path(self.d, ".git/folha").glob("*.json")]
        return next((p for p in arqs if "raiz" in json.loads(p.read_text())), None)

    def abre(self, comando="preflight"):
        """Abre a folha por um agente falso que fica vivo; devolve o processo dele."""
        agente = Path(self.fake, "claude")
        agente.write_text(AGENTE)
        agente.chmod(0o755)
        p = subprocess.Popen([str(agente), sys.executable, str(FOLHA), comando, "spec.md"], cwd=self.d, env=self.env,
                             stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.agentes.append(p)
        self.assertEqual(p.stdout.readline().strip(), "0")
        return p

    def matar(self, p):
        if p.poll() is None:
            p.stdin.close()
            p.wait(timeout=10)
        p.stdout.close()

    def ledger(self):
        arq = Path(self.d, "factory/runs.jsonl")
        return [json.loads(x) for x in arq.read_text().splitlines()] if arq.exists() else []

    def fecha(self, *extra, alvo="spec"):
        return self.run_folha("fecha-orfa", alvo if alvo != "spec" else "spec.md", "--motivo", "a equipe parou", *extra)

    def recusa(self, r, trecho):
        antes = self.estado().read_text() if self.estado() else None
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn(trecho, r.stdout + r.stderr)
        self.assertEqual(antes, self.estado().read_text() if self.estado() else None)

    def test_dono_e_o_agente_e_nao_o_shell_que_saiu(self):
        p = self.abre()
        self.assertEqual([d["pid"] for d in json.loads(self.estado().read_text())["donos"]], [p.pid])
        self.recusa(self.fecha(), f"está vivo (pid {p.pid})")
        self.assertEqual(self.ledger(), [])

    def test_progresso_e_fecha_orfa_nao_somam_dono_e_outro_agente_no_preflight_soma(self):
        p = self.abre()
        self.run_folha("progresso", "spec.md")
        self.fecha()
        self.assertEqual(len(json.loads(self.estado().read_text())["donos"]), 1)
        outro = self.abre("inicio")
        self.assertEqual({d["pid"] for d in json.loads(self.estado().read_text())["donos"]}, {p.pid, outro.pid})
        self.matar(p)
        self.recusa(self.fecha(), f"está vivo (pid {outro.pid})")

    def test_fecha_com_dono_morto_e_repete_sem_segunda_linha(self):
        self.matar(self.abre())
        slug = self.estado().stem
        r = self.fecha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIsNone(self.estado())
        [linha] = self.ledger()
        self.assertFalse(linha["accepted"])
        self.assertIn("donos mortos", linha["notes"])
        self.assertIn("pasta presente", linha["notes"])
        self.assertEqual(json.loads(Path(self.d, ".git/folha/caminhos/fila.json").read_text()), [])
        r = self.fecha(alvo=slug)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(len(self.ledger()), 1)

    def test_interrompido_depois_da_linha_so_apaga_o_estado(self):
        self.matar(self.abre())
        arq, texto = self.estado(), self.estado().read_text()
        self.assertEqual(self.fecha().returncode, 0)
        arq.write_text(texto)  # como se o comando tivesse morrido antes de apagar
        r = self.fecha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual((len(self.ledger()), self.estado()), (1, None))

    def test_pasta_sumida_fecha(self):
        self.matar(self.abre())
        arq = self.estado()
        e = json.loads(arq.read_text())
        e["raiz"] = str(Path(self.d, "sumiu"))
        arq.write_text(json.dumps(e))
        r = self.fecha(alvo=arq.stem)
        self.assertNotEqual(r.returncode, 0, r.stdout)  # o spec não está em tasks/: pede o caminho
        r = self.fecha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("pasta sumida", self.ledger()[0]["notes"])

    def test_pid_reutilizado_conta_como_morto_e_rodada_viva_recusa(self):
        self.matar(self.abre())
        arq = self.estado()
        e = json.loads(arq.read_text())
        e["donos"] = [{"pid": os.getpid(), "nascimento": "0"}]
        e["executor_ciclo"] = {"pid": os.getpid(), "nascimento": folha.nascimento_processo(os.getpid())}
        arq.write_text(json.dumps(e))
        self.recusa(self.fecha(), "executor do ciclo")
        del e["executor_ciclo"]
        arq.write_text(json.dumps(e))
        self.assertEqual(self.fecha().returncode, 0)

    def test_sem_dono_sem_motivo_e_slug_inexistente_recusam(self):
        self.matar(self.abre())
        self.recusa(self.run_folha("fecha-orfa", "spec.md", "--motivo", " "), "--motivo vazio")
        self.recusa(self.fecha(alvo="nao-existe"), "não há folha aberta")
        self.recusa(self.fecha(alvo="a/b"), "não é um spec")
        arq = self.estado()
        e = json.loads(arq.read_text())
        e.pop("donos")
        arq.write_text(json.dumps(e))
        self.recusa(self.fecha(), "não tem processo dono")
        self.assertEqual(self.ledger(), [])

    def sem_dono_e_sem_pasta(self, **processos):
        """Folha antiga (sem `donos`) cuja pasta sumiu, com os processos registrados que o teste pedir."""
        self.matar(self.abre())
        arq = self.estado()
        e = json.loads(arq.read_text())
        e.pop("donos")
        e.update(raiz=str(Path(self.d, "sumiu")), **processos)
        arq.write_text(json.dumps(e))
        return e

    def test_sem_dono_e_pasta_sumida_fecha(self):
        self.sem_dono_e_sem_pasta()
        r = self.fecha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("sem dono gravado; pasta sumida", self.ledger()[0]["notes"])
        self.assertIsNone(self.estado())

    def test_pasta_sumida_com_executor_ou_espera_viva_recusa(self):
        vivo = {"pid": os.getpid(), "nascimento": folha.nascimento_processo(os.getpid())}
        e = self.sem_dono_e_sem_pasta(executor_ciclo=vivo)
        self.recusa(self.fecha(), "executor do ciclo")
        e.pop("executor_ciclo")
        e["esperando"] = {"pid": os.getpid(), "desde": e["inicio"]}
        self.estado().write_text(json.dumps(e))
        self.recusa(self.fecha(), "esperando vaga")
        self.assertEqual(self.ledger(), [])

    def test_pasta_sumida_com_rodada_do_fundo_viva_recusa(self):
        e = self.sem_dono_e_sem_pasta()
        rodada = Path(self.d, ".git/folha", "tsc-" + hashlib.sha1(e["raiz"].encode()).hexdigest()[:8])
        rodada.mkdir()
        (rodada / "pid").write_text(str(os.getpid()))
        self.recusa(self.fecha(), "do fundo está viva")
        self.assertEqual(self.ledger(), [])

    def test_com_executor_exige_causa_e_regra(self):
        self.matar(self.abre())
        arq = self.estado()
        e = json.loads(arq.read_text())
        e["executores"] = [{"especialista": "agentspec:python:python-developer", "pasta": "x"}]
        arq.write_text(json.dumps(e))
        self.recusa(self.fecha(), "causa")
        self.recusa(self.fecha("--causa", "codigo"), "FALHA")
        self.assertEqual(self.ledger(), [])


class Repete(Base):
    def setUp(self):
        super().setUp()
        self.commit("spec.md", BOM)
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.base = self.git("rev-parse", "HEAD")
        self.commit("worker.md", "texto\n")

    def aceita(self):
        self.falso("taskspec", '[ "$1" = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "spec.md", "--base", self.base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def fim(self, *extra):
        return self.run_folha("fim", "spec.md", "--aceita", "--sem-worker", "só texto", *extra)

    def ledger(self):
        return Path(self.d, "factory/runs.jsonl").read_text()

    def recibo(self):
        return next(Path(self.d, ".git/folha/recibos").glob("*.json"))

    def recusa(self, trecho):
        antes = self.ledger()
        r = self.fim()
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn(trecho, r.stdout + r.stderr)
        self.assertEqual(antes, self.ledger())

    def test_repete_uma_vez_sem_mudar_a_linha_antiga(self):
        self.aceita()
        self.assertEqual(self.run_folha("fim", "spec.md").returncode, 0)
        antiga = self.ledger()
        r = self.fim()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertTrue(self.ledger().startswith(antiga))
        a, b = [json.loads(x) for x in self.ledger().splitlines()]
        self.assertEqual((b["accepted"], b["corrige"]), (True, a["started_at"]))
        for campo in ("ended_at", "duration_s", "ciclo_s"):
            self.assertEqual(a[campo], b[campo])
        self.assertEqual(desempenho.sem_corrigidas([a, b]), [b])
        self.assertEqual(folha.ciclos_anteriores_s(folha.ledger_de(Path(self.d))[0], b["task"]), b["ciclo_s"])
        self.recusa("duas vezes")

    def test_recusa_sem_aceite(self):
        self.assertEqual(self.run_folha("fim", "spec.md").returncode, 0)
        self.recusa("não teve ACCEPTED=1")

    def test_recusa_recibo_de_outro_inicio(self):
        self.aceita()
        self.assertEqual(self.run_folha("fim", "spec.md").returncode, 0)
        dado = json.loads(self.recibo().read_text())
        dado["estado"]["inicio"] = "2026-01-01T00:00:00-03:00"
        self.recibo().write_text(json.dumps(dado))
        self.recusa("outro inicio")

    def test_recusa_recibo_ilegivel_e_arvore_que_mudou(self):
        self.aceita()
        self.assertEqual(self.run_folha("fim", "spec.md").returncode, 0)
        texto = self.recibo().read_text()
        self.recibo().write_text("{")
        self.recusa("recibo legível")
        self.recibo().write_text(texto)
        self.commit("depois.py", "x = 1\n")
        self.recusa("mudou depois do aceite")


if __name__ == "__main__":
    unittest.main()
