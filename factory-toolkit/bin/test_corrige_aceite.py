"""Corrigir e desfazer no medidor por linha nova. Todos os dados são inventados."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SCRIPT = RAIZ / "bin/corrige_aceite.py"
sys.path.insert(0, str(RAIZ / "bin"))
import desempenho  # noqa: E402

INICIO = "2026-12-30T01:00:00-03:00"
ORIGINAL = {"task": "a", "task_id": "T-20261230-a", "started_at": INICIO, "duration_s": 60, "ciclo_s": 30,
            "espera_vaga_s": 5, "pausa_s": 2, "supervisor_custo": {"usd": 1.5}, "accepted": False,
            "state": "BLOCKED", "parada": True, "notes": "n"}


class CorrigeAceite(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.d = Path(tmp.name).resolve()
        amb = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        git = ["git", "-C", str(self.d), "-c", "user.name=t", "-c", "user.email=t@t"]
        for args in (["init", "-q"], ["commit", "-q", "--allow-empty", "-m", "x"]):
            subprocess.run([*git, *args], env=amb, check=True)
        sha = subprocess.check_output([*git, "rev-parse", "HEAD"], env=amb, text=True).strip()
        self.log = self.d / ".git/folha/aceite-T-20261230-a-0000/log"
        self.log.parent.mkdir(parents=True)
        self.log.write_text("x\nACCEPTED=1\n")
        self.med = self.medidor("runs.jsonl")
        self.entrada = {"task": "a", "task_id": "T-20261230-a", "started_at": INICIO, "log": str(self.log),
                        "commit": sha, "data_prova": "2026-12-30T01:10:00-03:00", "motivo": "m",
                        "medidores": [str(self.med)]}
        self.pastas = 0

    def medidor(self, nome):
        """Com uma linha que não é JSON e sem quebra de linha no fim."""
        caminho = self.d / nome
        caminho.write_text("isto não é JSON\n" + json.dumps(ORIGINAL))
        return caminho

    def roda(self, *args, entradas=None, codigo=0, texto=None):
        lista = self.d / "lista.json"
        lista.write_text(texto if texto is not None else json.dumps(entradas or [self.entrada]))
        r = subprocess.run([sys.executable, str(SCRIPT), str(lista), *args], capture_output=True, text=True)
        self.assertEqual(r.returncode, codigo, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r

    def grava(self, *args, **kw):
        self.pastas += 1
        return self.roda("--grava", "--copia", str(self.d / f"c{self.pastas}"), *args, **kw)

    def lidas(self, caminho=None):
        return [json.loads(x) for x in (caminho or self.med).read_text().splitlines() if x.startswith("{")]

    def test_ensaio_grava_e_desfaz(self):
        antes = self.med.read_bytes()
        self.assertIn("ENSAIO", self.roda().stdout)
        self.assertEqual(self.med.read_bytes(), antes)
        saida = self.grava().stdout
        self.assertIn("ANTES: duration_s=60 ciclo_s=30 espera_vaga_s=5 pausa_s=2 supervisor_usd=1.5 aceitas=0", saida)
        self.assertIn("DEPOIS: duration_s=60 ciclo_s=30 espera_vaga_s=5 pausa_s=2 supervisor_usd=1.5 aceitas=1", saida)
        self.assertTrue(self.med.read_bytes().startswith(antes + b"\n"))
        self.assertEqual((self.d / "c1/1-runs.jsonl").read_bytes(), antes)
        nova = self.lidas()[-1]
        self.assertEqual((nova["accepted"], nova["state"], nova["parada"], nova["corrige"]),
                         (True, "SETTLED", False, INICIO))
        self.assertEqual(nova["correcao"]["registro"], "folha/aceite-T-20261230-a-0000/log")
        self.assertNotIn(str(self.d), json.dumps(nova))
        self.assertTrue(nova["notes"].startswith("n; "))
        self.grava(codigo=1)
        self.grava("--desfaz")
        volta = self.lidas()[-1]
        self.assertEqual(volta, {**ORIGINAL, "corrige": INICIO, "desfaz": True})
        self.assertEqual(desempenho.sem_corrigidas(self.lidas()), [volta])
        self.grava("--desfaz", codigo=1)
        self.grava()
        self.assertEqual([x["accepted"] for x in desempenho.sem_corrigidas(self.lidas())], [True])

    def test_lista_ilegivel_ou_sem_campo(self):
        self.roda(texto="{", codigo=1)
        self.roda(texto="{}", codigo=1)
        for campo in self.entrada:
            sem = {k: v for k, v in self.entrada.items() if k != campo}
            self.assertIn(campo, self.roda(entradas=[sem], codigo=1).stderr)

    def test_recusas_nao_gravam_nada(self):
        antes = self.med.read_bytes()
        outro_log = self.d / ".git/folha/aceite-T-20261230-a-b-0000/log"
        outro_log.parent.mkdir()
        outro_log.write_text("ACCEPTED=1\n")
        casos = {"log": str(outro_log), "commit": "0" * 40, "motivo": " ", "data_prova": "ontem",
                 "medidores": [str(self.d / "nao-ha.jsonl")], "started_at": "2026-12-31T00:00:00Z",
                 "task_id": "T-20261230-outra"}
        for campo, valor in casos.items():
            with self.subTest(campo):
                self.grava(entradas=[{**self.entrada, campo: valor}], codigo=1)
                self.assertEqual(self.med.read_bytes(), antes)
        self.grava(entradas=[self.entrada, self.entrada], codigo=1)
        self.log.write_text("esperado ACCEPTED=1\n")
        self.grava(codigo=1)
        self.assertEqual(self.med.read_bytes(), antes)

    def test_copia_com_arquivo_recusa(self):
        antes = self.med.read_bytes()
        self.roda("--grava", codigo=1)
        self.roda("--grava", "--copia", str(self.d), codigo=1)
        self.assertEqual(self.med.read_bytes(), antes)

    def test_completa_so_o_medidor_que_falta(self):
        outro = self.medidor("outro.jsonl")
        self.grava()
        self.entrada["medidores"].append(str(outro))
        self.grava()
        self.assertEqual((len(self.lidas()), len(self.lidas(outro))), (2, 2))

    def test_soma_diferente_recusa(self):
        # correção de outra origem, sem o custo: acrescentar a original mudaria a soma
        with self.med.open("a") as f:
            f.write("\n" + json.dumps({**ORIGINAL, "corrige": INICIO, "supervisor_custo": None}))
        antes = self.med.read_bytes()
        self.assertIn("somas", self.grava(codigo=1).stderr)
        self.assertEqual(self.med.read_bytes(), antes)


if __name__ == "__main__":
    unittest.main()
