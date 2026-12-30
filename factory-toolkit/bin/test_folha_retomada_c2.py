"""Prova caixa-preta da retomada da própria folha com o ledger local de lições."""
import json
import os
import sys
import time
import datetime
from pathlib import Path
from unittest.mock import patch

from test_folha import Base, BOM

sys.path.insert(0, str(Path(__file__).resolve().parent))
import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class RetomadaDaFolha(Base):
    CAUSA = "parada"
    REGRA = "Registre a causa medida antes de retomar a folha pausada"

    def estimativa_de_20(self):
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "desempenho.jsonl"
        hora = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=25)).isoformat()
        with ledger.open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1,
                                "hora": hora, "previsto_min": 20, "teto_min": 40,
                                "sessao": "sessao-de-teste"}) + "\n")

    def abrir_evento_medido(self):
        """Abre uma folha 25 min atrás: passou da previsão de 20, com 15 min até o teto de 40."""
        self.estimativa_de_20()
        self.commit("spec.md", BOM)
        r = self.run_folha("inicio", "spec.md", "--ha", "25")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        medida = self.run_folha("progresso", "spec.md")
        self.assertEqual(medida.returncode, 0, medida.stdout + medida.stderr)
        self.assertIn("CONFIRA:", medida.stdout)
        self.assertIn("25 min", medida.stdout)
        estado = self.d / ".git" / "folha" / "x.json"
        self.assertTrue(estado.exists(), r.stdout + r.stderr)
        dado = json.loads(estado.read_text())
        return dado["task"], dado["inicio"]

    def bloqueia_preflight(self):
        r = self.run_folha("preflight", "spec.md")
        faltas = []
        if r.returncode != 1:
            faltas.append(f"rc={r.returncode}, esperado 1")
        if "LIÇÃO PENDENTE" not in r.stdout:
            faltas.append("sem mensagem LIÇÃO PENDENTE")
        if f"causa={self.CAUSA}" not in r.stdout:
            faltas.append(f"sem causa={self.CAUSA}")
        self.assertEqual(faltas, [], r.stdout + r.stderr)
        return r

    def licao(self, causa):
        tarefa, inicio = self.abrir_evento_medido()
        with patch.dict(os.environ, self.env):
            falha = licao.grava(tarefa=tarefa, inicio=inicio, projeto="teste", papel="supervisor",
                                especialista="", causa=causa, regra=self.REGRA)
        self.assertEqual(falha, "")
        return tarefa, inicio

    def fundo(self, marcador):
        codigo = "import pathlib,time; time.sleep(.4); pathlib.Path(%r).write_text('rodou')" % str(marcador)
        return self.run_folha("fundo", "x", "--leve", "--", sys.executable, "-c", codigo)

    def test_sem_licao_bloqueia_com_mensagem_da_trava(self):
        self.abrir_evento_medido()
        self.bloqueia_preflight()

    def orca_pausa_encerrada_antes_do_previsto(self):
        """Um Orca local serve dois status: waiting começou e terminou antes do previsto de 20 min."""
        agora = int(time.time() * 1000)
        eventos = [
            {"kind": "status", "at": agora - 20 * 60_000, "data": {"to": "in_progress"}},
            {"kind": "status", "at": agora - 15 * 60_000, "data": {"to": "waiting"}},
            {"kind": "status", "at": agora - 10 * 60_000, "data": {"to": "in_progress"}},
        ]
        payload = Path(self.t.name) / "orca.json"
        payload.write_text(json.dumps({"ok": True, "result": {"events": eventos}}))
        comando = self.fake / "orca"
        comando.write_text(f"#!/bin/sh\nprintf '%s\\n' chamado >> {self.t.name}/orca-chamado\ncat {payload}\n")
        comando.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(comando)

    def test_pausa_orca_encerrada_abaixo_do_previsto_exige_licao(self):
        self.estimativa_de_20()
        antigo = f"@{int(time.time()) - 25 * 60} +0000"
        self.env["GIT_AUTHOR_DATE"] = antigo
        self.env["GIT_COMMITTER_DATE"] = antigo
        self.commit("spec.md", BOM)
        self.orca_pausa_encerrada_antes_do_previsto()
        inicio = self.run_folha("inicio", "spec.md", "--ha", "25")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)

        recusa = self.run_folha("preflight", "spec.md")
        self.assertTrue(Path(self.t.name, "orca-chamado").exists(), "prova não consultou o processo do Orca")
        self.assertEqual(recusa.returncode, 1, recusa.stdout + recusa.stderr)
        self.assertIn("LIÇÃO PENDENTE causa=parada", recusa.stdout)

    def test_comando_oficial_registra_regra_na_recusa_e_libera_com_saldo(self):
        self.commit("spec.md", BOM)
        self.estimativa_de_20()
        inicio = self.run_folha("inicio", "spec.md", "--ha", "25")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)

        recusa = self.run_folha("preflight", "spec.md")
        comando = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada", "--regra", self.REGRA)
        faltas = []
        if recusa.returncode != 1 or "LIÇÃO PENDENTE causa=parada" not in recusa.stdout:
            faltas.append("preflight não recusou com causa parada")
        if comando.returncode != 0:
            faltas.append("comando oficial folha.py licao não registrou a regra")
        registro = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        fatos = [json.loads(l) for l in registro.read_text().splitlines()] if registro.exists() else []
        lições = [f for f in fatos if f.get("fato") == "licao_especialista"]
        if len(lições) != 1:
            faltas.append(f"ledger tem {len(lições)} lições do evento; esperava 1")
        elif (lições[0].get("causa"), lições[0].get("regra")) != ("parada", f"Regra: {self.REGRA}."):
            faltas.append("ledger não vinculou causa parada e a regra registrada")
        liberada = self.run_folha("preflight", "spec.md")
        if liberada.returncode != 0 or "saldo remanescente: 15 min" not in liberada.stdout:
            faltas.append("retomada não liberou com 15 min de saldo")
        if not faltas:
            marcador = self.d / "worker-iniciado"
            corrida = self.fundo(marcador)
            if corrida.returncode != 0 or not marcador.exists():
                faltas.append("fundo não iniciou após a regra registrada com saldo")
        self.assertEqual(faltas, [], recusa.stdout + comando.stdout + comando.stderr + liberada.stdout)

    def test_fundo_nao_inicia_comando_sem_licao(self):
        self.abrir_evento_medido()
        marcador = self.d / "worker-iniciado"
        corrida = self.fundo(marcador)
        faltas = []
        if corrida.returncode != 2:
            faltas.append(f"rc={corrida.returncode}, esperado 2")
        if "LIÇÃO PENDENTE" not in corrida.stdout:
            faltas.append("sem mensagem LIÇÃO PENDENTE")
        if marcador.exists():
            faltas.append("o comando do fundo iniciou durante o bloqueio")
        self.assertEqual(faltas, [], corrida.stdout + corrida.stderr)

    def test_outra_causa_nao_libera(self):
        tarefa, inicio = self.abrir_evento_medido()
        with patch.dict(os.environ, self.env):
            falha = licao.grava(tarefa=tarefa, inicio=inicio, projeto="teste", papel="supervisor",
                                especialista="", causa="vaga", regra=self.REGRA)
        self.assertEqual(falha, "")
        self.bloqueia_preflight()

    def test_causa_e_regra_corretas_liberam_sem_executor_e_retry_nao_duplica(self):
        tarefa, inicio = self.abrir_evento_medido()
        comando = self.run_folha_com_regra("licao", "spec.md", "--causa", self.CAUSA, "--regra", self.REGRA)
        self.assertEqual(comando.returncode, 0, comando.stdout + comando.stderr)
        retry = self.run_folha_com_regra("licao", "spec.md", "--causa", self.CAUSA, "--regra", self.REGRA)
        self.assertEqual(retry.returncode, 0, retry.stdout + retry.stderr)
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        linhas = [json.loads(l) for l in ledger.read_text().splitlines()]
        vinculadas = [l for l in linhas if l.get("fato") == "licao_especialista"
                      and l.get("tarefa") == tarefa and l.get("inicio") == inicio]
        self.assertEqual(len(vinculadas), 1, ledger.read_text())
        self.assertEqual(vinculadas[0]["causa"], self.CAUSA)
        self.assertEqual(vinculadas[0]["regra"], f"Regra: {self.REGRA}.")

        preflight = self.run_folha("preflight", "spec.md")
        self.assertEqual(preflight.returncode, 0, preflight.stdout + preflight.stderr)
        marcador = self.d / "worker-iniciado"
        corrida = self.fundo(marcador)
        self.assertEqual(corrida.returncode, 0, corrida.stdout + corrida.stderr)
        self.assertTrue(marcador.exists())


if __name__ == "__main__":
    import unittest
    unittest.main()
