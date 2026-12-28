#!/usr/bin/env python3
"""Regressão: uma admissão recusada não pode prender a fila de caminhos."""
import subprocess
import sys
import unittest
from pathlib import Path

import test_fila_por_arquivos as base


class AdmissaoRecusada(base.FolhasReais):
    def test_ha_invalido_nao_prende_folha_no_worktree_irmão(self):
        self.escreve_specs("alpha", "beta")
        outro = self.worktree("beta")

        alfa = subprocess.run(
            [sys.executable, base.FOLHA, "inicio", self.issue("alpha"), "--ha=ontem"],
            cwd=self.d, env=self.env, text=True, stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT, timeout=base.PRAZO,
        )
        self.assertNotEqual(0, alfa.returncode, alfa.stdout)
        self.assertIn("não é um número inteiro", alfa.stdout)
        self.assertFalse(self.estado(self.d, "alpha").exists())

        log = Path(self.t.name, "beta.inicio.log").open("w")
        beta = subprocess.Popen(
            [sys.executable, base.FOLHA, "inicio", self.issue("beta")],
            cwd=outro, env=self.env, text=True,
            stdout=log,
            stderr=subprocess.STDOUT, start_new_session=True,
        )
        beta._saida_arquivo = log
        self.entradas.append(beta)
        try:
            beta.wait(timeout=base.PRAZO)
        except subprocess.TimeoutExpired:
            self.fail("Beta ficou presa pela reserva de Alpha após a recusa")
        log.close()
        saida = Path(self.t.name, "beta.inicio.log").read_text(errors="replace")
        self.assertEqual(0, beta.returncode, saida)
        self.assertTrue(self.estado(outro, "beta").exists(), saida)


def load_tests(loader, standard_tests, pattern):
    suite = unittest.TestSuite()
    suite.addTest(AdmissaoRecusada("test_ha_invalido_nao_prende_folha_no_worktree_irmão"))
    return suite


if __name__ == "__main__":
    unittest.main()
