#!/usr/bin/env python3
"""Regressão: fundo respeita a decisão real do preflight sobre estimativa."""
import json
import subprocess
import sys
from pathlib import Path

import test_fila_por_arquivos as base


class FundoPreflight(base.FolhasReais):
    def _executa(self, slug, estimativa, rodar_preflight=True):
        self.escreve_specs(slug)
        issue = self.issue(slug)
        arvore = self.worktree(f'preflight-{slug}')
        env = dict(self.env)
        if not estimativa:
            env['CLAUDE_CODE_SESSION_ID'] = 'sessao-sintetica-sem-estimativa'
            (Path(env['FABRICA_DESEMPENHO_DIR']) / 'desempenho.jsonl').unlink(missing_ok=True)
        pre = None
        if rodar_preflight:
            pre = subprocess.run([sys.executable, base.FOLHA, 'preflight', issue], cwd=arvore,
                                 env=env, text=True, stdout=subprocess.PIPE,
                                 stderr=subprocess.STDOUT, timeout=base.PRAZO)
        fundo = subprocess.run([sys.executable, base.FOLHA, 'fundo', f'fila-{slug}',
                                '--espera', '0.25', '--de-novo', '--', 'cvg', 'loop',
                                '--issue', issue, '--agent', 'claude', '--model', 'haiku',
                                '--effort', 'high'], cwd=arvore, env=env, text=True,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                               timeout=base.PRAZO)
        return arvore, pre, fundo

    def test_estimativa_permite_preflight_e_fundo_inicia_filho(self):
        self.escreve_specs('controle-preflight')
        issue = self.issue('controle-preflight')
        wt = self.worktree('controle-preflight')
        pre = subprocess.run([sys.executable, base.FOLHA, 'preflight', issue], cwd=wt,
                             env=self.env, text=True, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, timeout=base.PRAZO)
        self.assertEqual(0, pre.returncode, pre.stdout)
        self.assertIn('ESTIMATIVA=', pre.stdout)
        fecha = subprocess.run([sys.executable, base.FOLHA, 'fim', issue], cwd=wt,
                               env=self.env, text=True, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, timeout=base.PRAZO)
        self.assertEqual(0, fecha.returncode, fecha.stdout)
        # Outro slug e fixture: fundo testa sua própria admissão sem relógio prévio.
        arvore, _, fundo = self._executa('controle', True, rodar_preflight=False)
        self.assertIn(fundo.returncode, (0, 75), fundo.stdout)
        self.assertIn('FUNDO=RODANDO', fundo.stdout)
        self.assertTrue(self.espera_evento('controle', 'started'))
        self.assertTrue(self.estado(arvore, 'controle').exists())
        self.assertEqual(['start'], self.nascimentos('controle'))
        self.libera('controle')

    def test_sem_estimativa_preflight_e_fundo_recusam_sem_relogio_ou_filho(self):
        arvore, pre, fundo = self._executa('sem-estimativa', False)
        self.assertEqual(1, pre.returncode, pre.stdout)
        self.assertIn('esta sessão não tem estimativa', pre.stdout)
        # A única causa da recusa é ausência da estimativa; demais rubricas passaram.
        self.assertEqual(1, sum(l.startswith('FALHA:') for l in pre.stdout.splitlines()))
        self.assertEqual(1, pre.stdout.count('FALHA: esta sessão não tem estimativa'))
        for trecho in ('não é um número inteiro', '## Bordas sem', '## Papéis sem'):
            self.assertNotIn(trecho, pre.stdout)
        self.assertNotEqual(0, fundo.returncode, fundo.stdout)
        self.assertIn('esta sessão não tem estimativa', fundo.stdout)
        self.assertEqual(1, sum(l.startswith('FALHA:') for l in fundo.stdout.splitlines()))
        self.assertEqual(1, fundo.stdout.count('FALHA: esta sessão não tem estimativa'))
        self.assertIn('PREFLIGHT=FALHOU', fundo.stdout)
        pasta_fila = Path(arvore, subprocess.run(
            ['git', 'rev-parse', '--git-common-dir'], cwd=arvore, text=True,
            stdout=subprocess.PIPE, check=True).stdout.strip()).resolve() / 'folha' / 'caminhos'
        arquivo_fila = pasta_fila / 'fila.json'
        pedidos = json.loads(arquivo_fila.read_text()) if arquivo_fila.exists() else []
        self.assertEqual([], pedidos, 'recusa não pode deixar reserva de caminho')
        self.assertFalse(self.estado(arvore, 'sem-estimativa').exists())
        self.assertFalse(self.espera_evento('sem-estimativa', 'started', timeout=0.35))
        self.assertEqual([], self.nascimentos('sem-estimativa'))


def load_tests(loader, standard_tests, pattern):
    import unittest
    return unittest.TestSuite([
        FundoPreflight('test_estimativa_permite_preflight_e_fundo_inicia_filho'),
        FundoPreflight('test_sem_estimativa_preflight_e_fundo_recusam_sem_relogio_ou_filho'),
    ])


if __name__ == '__main__':
    import unittest
    unittest.main(verbosity=2)
