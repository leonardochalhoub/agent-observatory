#!/usr/bin/env python3
"""Prova do gate de escrita por caminhos com processos e repos temporários.

O gate é executado como processo filho: a suíte observa início, espera, saída e
mensagens reais, sem substituir as rubricas de ``vaga.py`` ou ``folha.py``.
"""
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

RAIZ = Path(__file__).resolve().parent.parent
VAGA = RAIZ / "bin" / "vaga.py"
FOLHA = RAIZ / "bin" / "folha.py"
PRAZO = 8

sys.path.insert(0, str(RAIZ / "bin"))
from test_folha import Base as BaseFolha  # noqa: E402
sys.path.remove(str(RAIZ / "bin"))


sys.path.insert(0, str(RAIZ / "bin"))
import test_fila_por_arquivos as c2  # noqa: E402
sys.path.remove(str(RAIZ / "bin"))


class FolhasReaisD(c2.FolhasReais):
    # Os casos C2 continuam disponíveis na origem, mas não são repetidos aqui.
    test_duas_folhas_em_worktrees_compartilham_caminho_e_retoma_sem_novo_comando = None
    test_pausa_estaciona_executor_vivo_e_retoma_mesmo_processo_apos_ok_e_entrega = None
    test_prioridade_do_dono_ordena_dois_esperantes_sem_preemptar_ativo = None

    def test_beta_cancelado_na_fila_nao_impede_gamma_apos_alpha(self):
        self.escreve_specs("alpha", "beta", "gamma")
        arvore = self.worktree("triade")
        self.inicia(arvore, "alpha")
        self.roda(arvore, "alpha")
        self.assertTrue(self.espera_evento("alpha", "started"))
        estado_beta, beta, log_beta = self.inicia_pendente(arvore, "beta")
        self.assertTrue(self.espera_saida(log_beta, "ESPERANDO"))
        self.assertFalse(estado_beta.exists())
        beta.terminate()
        beta.wait(timeout=PRAZO)
        _, gamma, log_gamma = self.inicia_pendente(arvore, "gamma")
        self.assertTrue(self.espera_saida(log_gamma, "ESPERANDO"))
        self.libera("alpha")
        self.assertTrue(self.espera_evento("alpha", "done"))
        self.assertEqual(0, self.fecha(arvore, "alpha").returncode)
        self.assertEqual(0, gamma.wait(timeout=PRAZO), log_gamma.read_text(errors="replace"))
        self.assertTrue(self.estado(arvore, "gamma").exists())

    def test_fundo_issue_espera_caminho_sem_relogio_e_inicia_apos_entrega(self):
        self.escreve_specs("alpha", "fundo")
        dono = self.worktree("dono")
        fundo = self.worktree("fundo")
        self.inicia(dono, "alpha")
        self.roda(dono, "alpha")
        self.assertTrue(self.espera_evento("alpha", "started"))
        log = Path(self.t.name, "fundo.cli.log")
        saida_fundo = log.open("w")
        p = subprocess.Popen([sys.executable, FOLHA, "fundo", "fila-fundo", "--espera", "0.2",
                              "--de-novo", "--", "cvg", "loop", "--issue", self.issue("fundo"),
                              "--agent", "claude", "--model", "haiku", "--effort", "high"],
                             cwd=fundo, env=self.env, stdout=saida_fundo, stderr=subprocess.STDOUT,
                             text=True, start_new_session=True)
        p._saida_arquivo = saida_fundo
        self.entradas.append(p)
        estado = self.estado(fundo, "fundo")
        self.assertTrue(self.espera(lambda: estado.exists() or p.poll() is not None or
                                    "ESPERANDO" in (log.read_text(errors="replace") if log.exists() else "")))
        # Fundo mantém o pedido na fila sem criar estado/relógio nem invocar cvg.
        self.assertFalse(estado.exists(), "motivo: conflito com src/compartilhado.py; não deve gerar relógio")
        self.assertTrue(self.espera_saida(log, "ESPERANDO"), "motivo do conflito deve estar visível")
        self.assertIn("src/compartilhado.py", log.read_text(errors="replace"))
        self.assertFalse(self.espera_evento("fundo", "started", timeout=0.3), "cvg não pode iniciar na espera")
        self.libera("alpha")
        self.assertTrue(self.espera_evento("alpha", "done"))
        self.assertEqual(0, self.fecha(dono, "alpha").returncode)
        p.wait(timeout=PRAZO)
        saida_fundo.close()
        saida = log.read_text(errors="replace")
        self.assertIn("FUNDO=RODANDO", saida, saida)
        self.assertTrue(estado.exists(), "entrega de alpha deve permitir o relógio")
        self.assertTrue(self.espera_evento("fundo", "started"))
        self.assertEqual(["start"], self.nascimentos("fundo"))
        self.libera("fundo")

if __name__ == "__main__":
    unittest.main(verbosity=2)
