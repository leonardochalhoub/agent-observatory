"""Contrato E2: chave de recusa inclui projeto e fechamento F29 segue legado."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import licao_do_especialista as licao
from test_licao_recusa_automatica import LicaoAutomaticaRecusa
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class LicaoIncidenteE2(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        os.environ["FABRICA_DESEMPENHO_DIR"] = self.tmp.name
        self.base = dict(tarefa="T-20261227-mesma-tarefa", inicio="2026-12-27T01:00:00+00:00",
                         papel="supervisor", especialista="", causa="assinatura",
                         regra="Corrija a assinatura antes de iniciar.", recusa=True,
                         evento=licao.EVENTO_RECUSA, tipo_recusa="assinatura_preflight")

    def rows(self):
        p = Path(self.tmp.name) / "licoes.jsonl"
        return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []

    def test_f29_sem_recusa_preserva_chaves_apos_fim(self):
        licao.grava(**(self.base | {"projeto": "alfa", "evento": None, "tipo_recusa": None, "recusa": False}))
        row = self.rows()[0]
        self.assertEqual(set(row), {"fato", "papel", "especialista", "regra", "causa", "tarefa", "projeto", "inicio", "hora", "id", "forma", "grupo"})

    def test_f29_fim_apos_recusa_preserva_conjunto_de_chaves_legacy(self):
        base = self.base | {"tarefa": "T-20261226-legado", "projeto": "fixture"}
        base.pop("evento")
        base.pop("tipo_recusa")
        base.pop("recusa")
        licao.grava(**base, evento="recusa", tipo_recusa="assinatura_preflight")
        licao.grava(**base)
        row = self.rows()[1]
        self.assertEqual(set(row), {
            "fato", "papel", "especialista", "regra", "causa", "tarefa", "projeto",
            "inicio", "hora", "id", "forma", "grupo",
        })

    def test_preflights_mesma_tarefa_em_dois_projetos_gravam_e_retry_nao_duplica(self):
        content = "---\nid: T-20261227-mesma-tarefa\nsigned_off: false\naccepted: false\n---\n"
        fixture = LicaoAutomaticaRecusa()
        fixture.env = os.environ | {
            "FABRICA_DESEMPENHO_DIR": self.tmp.name,
            "CVG_NASCIMENTOS": str(Path(self.tmp.name) / "nascimentos.jsonl"),
            "PYTHONPATH": str(Path(__file__).resolve().parent),
        }
        repos = {}
        projetos = {"alfa": "loja-aurora-app", "beta": "escola-aurora"}
        for apelido, origem in projetos.items():
            repo = Path(self.tmp.name) / apelido
            repo.mkdir()
            subprocess.run(["git", "init", "-q"], cwd=repo, check=True)
            subprocess.run(["git", "config", "user.email", "tests@example.invalid"], cwd=repo, check=True)
            subprocess.run(["git", "config", "user.name", "Factory test"], cwd=repo, check=True)
            subprocess.run(["git", "remote", "add", "origin", str(Path(self.tmp.name) / f"{origem}.git")],
                           cwd=repo, check=True)
            fixture.repo = repo
            LicaoAutomaticaRecusa.instalar_regras_canonicas(fixture)
            spec = LicaoAutomaticaRecusa.spec(fixture, content)
            repos[apelido] = (repo, spec)

        for projeto in ("alfa", "beta", "alfa"):
            fixture.repo, spec = repos[projeto]
            fixture.run_folha("preflight", str(spec))

        rows = [r for r in self.rows() if r.get("evento") == licao.EVENTO_RECUSA]
        self.assertEqual([r["projeto"] for r in rows], ["loja-aurora", "escola-aurora"])
        self.assertEqual([r["incidente"]["projeto"] for r in rows], ["loja-aurora", "escola-aurora"])


if __name__ == "__main__":
    unittest.main()
