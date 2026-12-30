"""C3 S: cada evento medido da folha requer a própria lição."""
import datetime
import json
import os
import sys
import time
from pathlib import Path
from unittest.mock import patch

from test_folha_retomada_c2 import RetomadaDaFolha
from test_folha import BOM
import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class EventoDaRetomada(RetomadaDaFolha):
    def abre_com_orca(self, eventos, exige_recusa=True):
        agora = int(time.time() * 1000)
        self.estimativa_de_20()
        antigo = f"@{int(time.time()) - 25 * 60} +0000"
        self.env["GIT_AUTHOR_DATE"] = antigo
        self.env["GIT_COMMITTER_DATE"] = antigo
        self.commit("spec.md", BOM)
        payload = Path(self.t.name) / "orca.json"
        payload.write_text(json.dumps({"ok": True, "result": {"events": eventos(agora)}}))
        comando = self.fake / "orca-fixo"
        comando.write_text(f"#!/bin/sh\ncat {payload}\n")
        comando.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(comando)
        inicio = self.run_folha("inicio", "spec.md", "--ha", "25")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)
        recusa = self.run_folha("preflight", "spec.md")
        if exige_recusa:
            self.assertEqual(recusa.returncode, 1, recusa.stdout + recusa.stderr)
            self.assertIn("LIÇÃO PENDENTE causa=parada", recusa.stdout)
        estado = json.loads((self.d / ".git/folha/x.json").read_text())
        return estado["task"], estado["inicio"], agora

    def semeia_alheia(self, tarefa, inicio):
        with patch.dict(os.environ, self.env):
            return licao.grava(tarefa=tarefa, inicio=inicio, projeto="outro-projeto",
                               papel="supervisor", especialista="", causa=self.CAUSA,
                               regra=self.REGRA)

    def oficial(self):
        return self.run_folha_com_regra("licao", "spec.md", "--causa", self.CAUSA, "--regra", self.REGRA)

    def assert_licoes(self, tarefa, inicio, quantidade, projeto="sem-factory"):
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        fatos = [json.loads(x) for x in ledger.read_text().splitlines()]
        vinculadas = [f for f in fatos if f.get("fato") == "licao_especialista"
                      and f.get("projeto") == projeto and f.get("tarefa") == tarefa
                      and f.get("inicio") == inicio and f.get("causa") == self.CAUSA]
        self.assertEqual(len(vinculadas), quantidade, ledger.read_text())
        return vinculadas

    def test_fim_com_atraso_exige_licao_e_cli_libera(self):
        tarefa, inicio = self.abrir_evento_medido()
        ledger = self.d / "factory/runs.jsonl"
        antes = ledger.read_text() if ledger.exists() else ""
        pendente = self.run_folha("fim", "spec.md")
        self.assertNotEqual(pendente.returncode, 0, pendente.stdout + pendente.stderr)
        self.assertIn("LIÇÃO PENDENTE", pendente.stdout + pendente.stderr)
        self.assertTrue((self.d / ".git/folha/x.json").exists(), "fim fechou o relógio antes da lição")
        self.assertEqual(ledger.read_text() if ledger.exists() else "", antes)

        registrada = self.oficial()
        self.assertEqual(registrada.returncode, 0, registrada.stdout + registrada.stderr)
        medida = self.run_folha("preflight", "spec.md")
        self.assertEqual(medida.returncode, 0, medida.stdout + medida.stderr)
        self.assertIn("passou do previsto", medida.stdout)
        fechado = self.run_folha("fim", "spec.md")
        self.assertEqual(fechado.returncode, 0, fechado.stdout + fechado.stderr)
        self.assertFalse((self.d / ".git/folha/x.json").exists())
        self.assertEqual(len(ledger.read_text().splitlines()), len(antes.splitlines()) + 1)

    def test_fim_sem_incidente_fecha_sem_licao(self):
        self.commit("spec.md", BOM)
        inicio = self.run_folha("inicio", "spec.md")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)
        fechado = self.run_folha("fim", "spec.md")
        self.assertEqual(fechado.returncode, 0, fechado.stdout + fechado.stderr)
        self.assertFalse((self.d / ".git/folha/x.json").exists())
        self.assertEqual(len((self.d / "factory/runs.jsonl").read_text().splitlines()), 1)

    def test_pausa_abaixo_da_previsao_consulta_orca_e_exige_licao(self):
        agora = int(time.time() * 1000)
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "desempenho.jsonl"
        hora = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=15)
        with ledger.open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1,
                                "hora": hora.isoformat(), "previsto_min": 20, "teto_min": 40,
                                "sessao": "sessao-de-teste"}) + "\n")
        antigo = f"@{int(time.time()) - 15 * 60} +0000"
        self.env["GIT_AUTHOR_DATE"] = antigo
        self.env["GIT_COMMITTER_DATE"] = antigo
        self.commit("spec.md", BOM)
        eventos = [
            {"kind": "status", "at": agora - 14 * 60_000, "data": {"to": "in_progress"}},
            {"kind": "status", "at": agora - 10 * 60_000, "data": {"to": "waiting"}},
        ]
        payload = Path(self.t.name) / "orca-15m.json"
        payload.write_text(json.dumps({"ok": True, "result": {"events": eventos}}))
        chamado = Path(self.t.name) / "orca-15m-chamado"
        comando = self.fake / "orca-15m"
        comando.write_text(f"#!/bin/sh\nprintf '%s\\n' chamado >> {chamado}\ncat {payload}\n")
        comando.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(comando)
        inicio = self.run_folha("inicio", "spec.md", "--ha", "15")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)

        recusa = self.run_folha("preflight", "spec.md")
        self.assertTrue(chamado.exists(), "preflight não consultou o Orca dentro dos 15 min")
        self.assertEqual(recusa.returncode, 1, recusa.stdout + recusa.stderr)
        self.assertIn("LIÇÃO PENDENTE", recusa.stdout)

    def test_licao_de_outro_projeto_nao_libera_evento(self):
        def pausa(agora):
            return [
                {"kind": "status", "at": agora - 9 * 60_000, "data": {"to": "in_progress"}},
                {"kind": "status", "at": agora - 8 * 60_000, "data": {"to": "waiting"}},
                {"kind": "status", "at": agora - 7 * 60_000, "data": {"to": "in_progress"}},
            ]
        self.git("remote", "add", "origin", "https://example.invalid/factory-exemplo.git")
        tarefa, inicio, _ = self.abre_com_orca(pausa, exige_recusa=False)
        self.assertEqual(self.semeia_alheia(tarefa, inicio), "")
        self.bloqueia_preflight()
        comando = self.oficial()
        self.assertEqual(comando.returncode, 0, comando.stdout + comando.stderr)
        self.assert_licoes(tarefa, inicio, 1, projeto="principal")
        self.assertEqual(self.run_folha("preflight", "spec.md").returncode, 0)
        retry = self.oficial()
        self.assertEqual(retry.returncode, 0, retry.stdout + retry.stderr)
        self.assert_licoes(tarefa, inicio, 1, projeto="principal")

    def test_segunda_pausa_exige_licao_nova_pela_cli(self):
        eventos_primeiros = []
        def uma_pausa(agora):
            return [
                {"kind": "status", "at": agora - 9 * 60_000, "data": {"to": "in_progress"}},
                {"kind": "status", "at": agora - 8 * 60_000, "data": {"to": "waiting"}},
                {"kind": "status", "at": agora - 7 * 60_000, "data": {"to": "in_progress"}},
            ]
        tarefa, inicio, agora = self.abre_com_orca(uma_pausa)
        primeira = self.oficial()
        self.assertEqual(primeira.returncode, 0, primeira.stdout + primeira.stderr)
        primeira_vinculada = self.assert_licoes(tarefa, inicio, 1)[0]
        self.assertEqual(self.run_folha("preflight", "spec.md").returncode, 0)

        payload = Path(self.t.name) / "orca.json"
        eventos_primeiros = uma_pausa(agora)
        eventos_segundos = eventos_primeiros + [
            {"kind": "status", "at": agora - 5 * 60_000, "data": {"to": "waiting"}},
            {"kind": "status", "at": agora - 4 * 60_000, "data": {"to": "in_progress"}},
        ]
        payload.write_text(json.dumps({"ok": True, "result": {"events": eventos_segundos}}))
        # Vermelho funcional esperado: a lição anterior ainda libera este segundo evento.
        self.bloqueia_preflight()
        segunda = self.oficial()
        self.assertEqual(segunda.returncode, 0, segunda.stdout + segunda.stderr)
        duas = self.assert_licoes(tarefa, inicio, 2)
        self.assertEqual(duas[0], primeira_vinculada, "o fato da primeira pausa foi reescrito")
        self.assertEqual(self.run_folha("preflight", "spec.md").returncode, 0)
        self.assertEqual(self.oficial().returncode, 0)
        self.assert_licoes(tarefa, inicio, 2)


if __name__ == "__main__":
    import unittest
    unittest.main()
