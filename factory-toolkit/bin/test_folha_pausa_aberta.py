"""Regressões da lição oficial para uma pausa Orca ainda aberta."""
import json
import time
from pathlib import Path

from test_folha_retomada_evento import EventoDaRetomada as _EventoDaRetomada
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class PausaAberta(_EventoDaRetomada):
    test_fim_com_atraso_exige_licao_e_cli_libera = None
    test_fim_sem_incidente_fecha_sem_licao = None
    test_pausa_abaixo_da_previsao_consulta_orca_e_exige_licao = None
    test_licao_de_outro_projeto_nao_libera_evento = None
    test_segunda_pausa_exige_licao_nova_pela_cli = None

    def prepara_pausa_aberta(self):
        agora = int(time.time() * 1000)
        eventos = [
            {"kind": "status", "at": agora - 10 * 60_000, "data": {"to": "in_progress"}},
            {"kind": "status", "at": agora - 8 * 60_000, "data": {"to": "waiting"}},
        ]
        tarefa, inicio, _ = self.abre_com_orca(lambda _: eventos)
        registro = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        return agora, eventos, tarefa, inicio, registro

    def test_causa_codigo_nao_registra_evento_de_pausa(self):
        agora, eventos, tarefa, inicio, registro = self.prepara_pausa_aberta()
        codigo = self.run_folha_com_regra("licao", "spec.md", "--causa", "codigo",
                                "--regra", "Revisar a alteração antes de retomar")
        self.assertNotEqual(codigo.returncode, 0, codigo.stdout + codigo.stderr)
        fatos = [json.loads(linha) for linha in registro.read_text().splitlines()
                 if json.loads(linha).get("fato") == "licao_especialista"]
        self.assertEqual(fatos, [])

        parada = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada",
                                "--regra", "Registrar a pausa medida antes de retomar")
        self.assertEqual(parada.returncode, 0, parada.stdout + parada.stderr)
        fatos = self.assert_licoes(tarefa, inicio, 1)
        payload = Path(self.t.name) / "orca.json"
        payload.write_text(json.dumps({"ok": True, "result": {"events": eventos + [
            {"kind": "status", "at": agora - 3 * 60_000, "data": {"to": "in_progress"}},
        ]}}))
        liberado = self.run_folha("preflight", "spec.md")
        self.assertEqual(liberado.returncode, 0, liberado.stdout + liberado.stderr)
        finais = [json.loads(linha) for linha in registro.read_text().splitlines()
                  if json.loads(linha).get("fato") == "licao_especialista"]
        self.assertEqual(finais, fatos)

    def test_retry_enquanto_waiting_preserva_unica_regra(self):
        _, _, tarefa, inicio, registro = self.prepara_pausa_aberta()
        for _ in range(2):
            recusa = self.run_folha("preflight", "spec.md")
            self.assertEqual(recusa.returncode, 1, recusa.stdout + recusa.stderr)
            self.assertIn("LIÇÃO PENDENTE causa=parada", recusa.stdout)
            oficial = self.oficial()
            self.assertEqual(oficial.returncode, 0, oficial.stdout + oficial.stderr)
        fatos = self.assert_licoes(tarefa, inicio, 1)
        linha_unica = [linha for linha in registro.read_text().splitlines()
                       if json.loads(linha).get("fato") == "licao_especialista"]
        self.assertEqual(len(linha_unica), 1)
        self.assertEqual(json.loads(linha_unica[0]), fatos[0])

    def test_retomada_libera_sem_outra_regra_e_retry_preserva_linha(self):
        agora, eventos, tarefa, inicio, registro = self.prepara_pausa_aberta()
        oficial = self.oficial()
        self.assertEqual(oficial.returncode, 0, oficial.stdout + oficial.stderr)
        fatos = self.assert_licoes(tarefa, inicio, 1)
        linha_unica = [linha for linha in registro.read_text().splitlines()
                       if json.loads(linha).get("fato") == "licao_especialista"]
        self.assertEqual(len(linha_unica), 1)
        linha_original = linha_unica[0]

        payload = Path(self.t.name) / "orca.json"
        payload.write_text(json.dumps({"ok": True, "result": {"events": eventos + [
            {"kind": "status", "at": agora - 3 * 60_000, "data": {"to": "in_progress"}},
        ]}}))
        liberado = self.run_folha("preflight", "spec.md")
        self.assertEqual(liberado.returncode, 0, liberado.stdout + liberado.stderr)
        retry = self.oficial()
        self.assertEqual(retry.returncode, 0, retry.stdout + retry.stderr)
        finais = [linha for linha in registro.read_text().splitlines()
                  if json.loads(linha).get("fato") == "licao_especialista"]
        self.assertEqual(finais, [linha_original])
        self.assertEqual(self.assert_licoes(tarefa, inicio, 1), fatos)


if __name__ == "__main__":
    import unittest
    unittest.main()
