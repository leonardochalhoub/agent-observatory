"""Regressões para atraso puro e vínculo legado de lição à folha."""
import datetime
import json
import os
import time
from pathlib import Path
from unittest.mock import patch

from test_folha import Base, BOM
import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class LicaoDeAtrasoIsolada(Base):
    CAUSA = "parada"
    REGRA = "Registre a causa medida antes de retomar a folha pausada"

    def abrir_evento_medido(self):
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "desempenho.jsonl"
        hora = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=25)
        with ledger.open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1,
                                "hora": hora.isoformat(), "previsto_min": 20, "teto_min": 40,
                                "sessao": "sessao-de-teste"}) + "\n")
        antigo = f"@{int(time.time()) - 25 * 60} +0000"
        self.env["GIT_AUTHOR_DATE"] = antigo
        self.env["GIT_COMMITTER_DATE"] = antigo
        self.commit("spec.md", BOM)
        inicio = self.run_folha("inicio", "spec.md", "--ha", "25")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)
        estado = json.loads((self.d / ".git/folha/x.json").read_text())
        return estado["task"], estado["inicio"]

    def grava(self, tarefa, inicio, projeto):
        with patch.dict(os.environ, self.env):
            return licao.grava(tarefa=tarefa, inicio=inicio, projeto=projeto,
                               papel="supervisor", especialista="", causa=self.CAUSA,
                               regra=self.REGRA)

    def preflight_pendente(self):
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("LIÇÃO PENDENTE", r.stdout)
        self.assertIn("causa=parada", r.stdout)

    def test_licao_f29_de_outro_projeto_nao_libera_atraso(self):
        tarefa, inicio = self.abrir_evento_medido()
        self.assertEqual(self.grava(tarefa, inicio, "projeto-alheio"), "")
        self.preflight_pendente()

        oficial = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada", "--regra", self.REGRA)
        self.assertEqual(oficial.returncode, 0, oficial.stdout + oficial.stderr)
        liberado = self.run_folha("preflight", "spec.md")
        self.assertEqual(liberado.returncode, 0, liberado.stdout + liberado.stderr)

    def test_licao_medida_com_sessao_divergente_nao_libera(self):
        tarefa, inicio = self.abrir_evento_medido()
        ledger = Path(self.env["FABRICA_DESEMPENHO_DIR"]) / "licoes.jsonl"
        ledger.parent.mkdir(parents=True, exist_ok=True)
        incidente = {"projeto": "sem-factory", "folha": tarefa,
                     "inicio": inicio, "tipo": "atraso_medido", "sessao": "sessao-diferente"}
        fato = {"fato": "licao_especialista", "papel": "supervisor", "especialista": "",
                "regra": self.REGRA, "causa": self.CAUSA, "tarefa": tarefa,
                "projeto": "sem-factory", "inicio": inicio, "hora": "2026-12-27T00:00:00Z",
                "id": "atraso-medido", "forma": "regra", "grupo": "*",
                "evento": licao.EVENTO_RECUSA, "tipo_recusa": "atraso_medido",
                "incidente": incidente, "sessao": "sessao-diferente"}
        ledger.write_text(json.dumps(fato) + "\n")
        self.preflight_pendente()

        oficial = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada", "--regra", self.REGRA)
        self.assertEqual(oficial.returncode, 0, oficial.stdout + oficial.stderr)
        liberado = self.run_folha("preflight", "spec.md")
        self.assertEqual(liberado.returncode, 0, liberado.stdout + liberado.stderr)



if __name__ == "__main__":
    import unittest
    unittest.main()
