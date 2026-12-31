"""Prova caixa-preta de que uma lição não repõe o teto já consumido da folha."""
import json
import os
import sys
from pathlib import Path
from unittest.mock import patch

from test_folha import Base, BOM

sys.path.insert(0, str(Path(__file__).resolve().parent))
import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class TetoSemSaldoDepoisDaLicao(Base):
    def test_licao_correspondente_nao_repõe_teto_e_nao_inicia_fundo(self):
        self.commit("spec.md", BOM)
        inicio = self.run_folha("inicio", "spec.md", "--ha", "41")
        self.assertEqual(inicio.returncode, 0, inicio.stdout + inicio.stderr)
        estado = json.loads((self.d / ".git" / "folha" / "x.json").read_text())

        licao_cli = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada",
                                   "--regra", "Registre a pausa medida antes de retomar a folha")
        self.assertEqual(licao_cli.returncode, 0, licao_cli.stdout + licao_cli.stderr)
        retry = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada",
                               "--regra", "Registre a pausa medida antes de retomar a folha")
        self.assertEqual(retry.returncode, 0, retry.stdout + retry.stderr)

        preflight = self.run_folha("preflight", "spec.md")
        self.assertEqual(preflight.returncode, 1, preflight.stdout + preflight.stderr)
        self.assertIn("limite duro", preflight.stdout)

        marcador = self.d / "worker-iniciado"
        codigo = "import pathlib; pathlib.Path(%r).write_text('rodou')" % str(marcador)
        fundo = self.run_folha("fundo", "x", "--leve", "--", sys.executable, "-c", codigo)
        self.assertNotEqual(fundo.returncode, 0, fundo.stdout + fundo.stderr)
        self.assertIn("FUNDO=PARADO", fundo.stdout)
        self.assertFalse(marcador.exists())


if __name__ == "__main__":
    import unittest
    unittest.main()
