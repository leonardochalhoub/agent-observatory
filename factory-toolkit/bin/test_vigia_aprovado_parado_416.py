#!/usr/bin/env python3
"""A-3/A-4: contrato de registro idempotente e aviso de aprovação parada.

Contrato de saída definido aqui: decisões.jsonl, uma linha JSON por ocorrência,
campos tarefa, folha, etapa, ocorrencia, decisao, evidencia, destino, exibido,
ato e avancou. Os casos controlam tempo/estado em diretórios temporários.
"""
import json
from unittest.mock import patch
import os
import subprocess
import sys
import time
import unittest
from pathlib import Path

import test_vigia as tv

VIGIA = tv.VIGIA

class AprovadoParado(tv.Caso):
    SESSAO = "SUP416"

    def decisao(self, tarefa):
        p = self.vigia / "decisoes.jsonl"
        if not p.exists():
            return []
        return [json.loads(x) for x in p.read_text().splitlines()
                if json.loads(x).get("tarefa") == tarefa]

    def ciclo(self, medidas=None):
        # Import and invocation both run with this case's temporary directories.
        with patch.dict(os.environ, self.ambiente(), clear=True):
            import vigia
            self.liga(True)
            painel = vigia.Painel()
            painel.grava("ligado")
            original = vigia.medicao
            if medidas is not None:
                vigia.medicao = lambda agora, mem: medidas
            try:
                vigia.ciclo(tv.AGORA.timestamp(), painel, lambda: False)
            finally:
                vigia.medicao = original

    def sinais_3(self, tarefa):
        return {"tarefa": tarefa, "sessao": self.SESSAO, "dona": "abc",
                "sinais": ["tempo", "teste-repetido", "mesma-falha"],
                "fatos": {"tempo": 200, "teste-repetido": 2, "mesma-falha": 1},
                "vencidas": [], "fechamento": False, "folhas": [], "comando": None,
                "ciclos": [], "registro": False, "previsto_s": 3600, "gasto_s": 200,
                "papel": "supervisor", "parado_s": 200, "mesma_familia": "falha", "inicio": tv.AGORA.timestamp(),
                "desde": tv.AGORA.timestamp(), "executores": [], "log": None}

    def rodada_verde(self, tarefa, idade):
        log = tv.Caso.rodada(self, "loop-passo", ["[pass] eval_1", "TASK_LOOP=SETTLED"], rc=0,
                             quando=tv.ha(seconds=idade))
        rc = log.parent / "rc"
        os.utime(rc, (tv.ha(seconds=idade).timestamp(),) * 2)

    def spec(self, slug="passo", depends=None):
        tasks = self.repo / "tasks"
        tasks.mkdir(exist_ok=True)
        dep = f"depends_on: [{depends}]\n" if depends else ""
        caminho = tasks / f"T-20261227-{slug}.md"
        caminho.write_text(f"---\ntitle: Passo\neffort: S\n{dep}---\n\n## Do-Not-Touch\nNada.\n")
        return caminho

    def prepara(self, tarefa, idade, spec=True):
        self.estimativa(tarefa, tv.ha(minutes=5))
        self.item(tarefa)
        self.folha(inicio=tv.ha(minutes=3))
        if spec:
            self.spec()
        self.rodada_verde(tarefa, idade)
        self.conversa(tv.ha(seconds=10))
        self.commit(tv.ha(seconds=30))

    def avalia(self, tarefa, idade):
        self.prepara(tarefa, idade)
        self.ciclo()

    def test_a4_335_avisa_entre_120_e_150_segundos(self):
        self.avalia(335, 120)
        self.assertTrue(self.ordem())
        self.assertIn("folha.py aceite tasks/T-20261227-passo.md", self.ordem())
        self.assertNotIn("<spec", self.ordem())
        self.assertIn("Agora:", self.ordem())
        self.assertNotIn("avancou: true", self.ordem())

    def test_loop_generico(self):
        self.estimativa(419, tv.ha(minutes=5)); self.item(419)
        self.folha(inicio=tv.ha(minutes=3)); spec = self.spec()
        log = tv.Caso.rodada(self, "loop", [f"spec: {spec.relative_to(self.repo)}",
                                           "GREEN at iteration 1."], rc=0,
                             quando=tv.ha(seconds=120))
        os.utime(log.parent / "rc", (tv.ha(seconds=120).timestamp(),) * 2)
        self.conversa(tv.ha(seconds=10)); self.commit(tv.ha(seconds=30))
        self.ciclo()
        self.assertIn("folha.py aceite tasks/T-20261227-passo.md", self.ordem() or "")
        self.assertNotIn("<spec", self.ordem() or "")

    def test_reinicia_e_registra_exibicao(self):
        self.prepara(420, 120)
        env = self.ambiente(PYTHONPATH=str(Path(VIGIA).parent))
        script_ciclo = ("import vigia; p=vigia.Painel(); p.grava('ligado'); "
                        "vigia.ciclo(__import__('time').time(), p, lambda: False)")
        for _ in range(1):
            r = subprocess.run([sys.executable, "-c", script_ciclo], env=env,
                               capture_output=True, text=True, timeout=10)
            self.assertEqual(r.returncode, 0, r.stderr)
        bloco = subprocess.run([sys.executable, "-c",
                                "import ordens; print(ordens.bloco('SUP416', 'folha.py') or '')"],
                               env=env, capture_output=True, text=True, timeout=10)
        self.assertEqual(bloco.returncode, 0, bloco.stderr)
        self.assertIn("ORDEM DO VIGIA", bloco.stdout)
        r = subprocess.run([sys.executable, "-c", script_ciclo], env=env,
                           capture_output=True, text=True, timeout=10)
        self.assertEqual(r.returncode, 0, r.stderr)
        rows = [d for d in self.decisao(420) if d.get("etapa") == "aceite"]
        self.assertEqual(len(rows), 1)
        self.assertIs(rows[0].get("exibido"), True)
        self.assertIsNone(rows[0].get("ato"))
        self.assertIs(rows[0].get("avancou"), False)
        self.assertEqual(self.ordem().count("tarefa: 420"), 1)

    def test_sem_spec_silencia_sem_comando_executavel(self):
        self.prepara(418, 120, spec=False)
        self.ciclo()
        self.assertIsNone(self.ordem())
        rows = self.decisao(418)
        self.assertTrue(rows)
        self.assertIn("spec", json.dumps(rows, ensure_ascii=False).lower())

    def test_a3_reexecucao_preserva_uma_ordem(self):
        medida = self.sinais_3(417)
        self.ciclo([medida]); primeira = self.ordem()
        self.ciclo([medida])
        self.assertTrue(primeira)
        self.assertEqual(self.ordem(), primeira)
        self.assertEqual(len(self.decisao(417)), 1)

    def test_a4_nao_avisa_com_119_segundos(self):
        self.avalia(335, 119)
        self.assertIsNone(self.ordem())

    def test_a4_359_dependencia_ativa_registra_silencio_sem_ordem(self):
        self.prepara(359, 120, spec=False)
        self.spec(depends="T-20261227-dependencia")
        (self.repo / "tasks" / "T-20261227-dependencia.md").write_text("---\naccepted: false\n---\n")
        self.ciclo()
        self.assertIsNone(self.ordem())
        rows = self.decisao(359)
        self.assertTrue(rows, "silêncio da dependência deve persistir com motivo")
        self.assertIn("depend", json.dumps(rows, ensure_ascii=False).lower())

    def test_a4_aceite_iniciado_cancela_aviso(self):
        self.prepara(335, 120)
        log = tv.Caso.rodada(self, "aceite-T-20261227-passo", ["[pass] eval_1", "TASK_LOOP=SETTLED"], rc=0,
                             quando=tv.ha(seconds=120))
        os.utime(log.parent / "rc", (tv.ha(seconds=120).timestamp(),) * 2)
        self.ciclo()
        self.assertIsNone(self.ordem())
        rows = self.decisao(335)
        self.assertTrue(rows, "silêncio do aceite deve persistir com motivo")
        self.assertIn("aceit", json.dumps(rows, ensure_ascii=False).lower())

    def test_tres_sinais_uma_ordem_repeticao_reinicio(self):
        medida = self.sinais_3(416)
        self.ciclo([medida]); primeira = self.ordem()
        self.ciclo([medida])
        self.assertTrue(primeira)
        self.assertEqual(self.ordem(), primeira)
        rows = self.decisao(416)
        self.assertEqual(len(rows), 1, "uma decisão efetiva para os três sinais")
        self.assertEqual(len(self.decisao(416)), 1, "repetição não deve duplicar registro persistido")

if __name__ == "__main__":
    unittest.main()
