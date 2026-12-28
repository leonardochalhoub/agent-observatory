#!/usr/bin/env python3
"""padroes: a causa que volta em 3 tarefas ou custa 60 min vira proposta. Dados inventados, pasta própria."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

SCRIPT = str(Path(__file__).resolve().with_name("desempenho.py"))


class Padroes(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.env = {"PATH": os.environ["PATH"], "HOME": t.name, "TMPDIR": t.name, "FABRICA_DESEMPENHO_DIR": t.name, "PYTHONIOENCODING": "utf-8"}

    def acrescenta(self, nome, *linhas):
        with (self.t / nome).open("a") as f:
            f.write("".join(json.dumps(x) + "\n" for x in linhas))

    def tarefa(self, n, causas, dia=1, quando="antes"):
        self.acrescenta("desempenho.jsonl", {"fato": "estimativa", "projeto": "padaria", "tarefa": n, "hora": f"2026-01-{dia:02}T10:00:00Z", "quando": quando})
        self.acrescenta("tarefas.jsonl", {"tarefa": n, "projeto": "padaria", "texto": "segredo inventado", "causas": causas})

    def licao(self, causa, dia):
        self.acrescenta("desempenho.jsonl", {"fato": "licao", "projeto": "padaria", "tarefa": 1, "hora": f"2026-01-{dia:02}T12:00:00Z",
                                             "causa": causa, "licao": "uma frase", "onde": "skills/testes/SKILL.md"})

    def roda(self):
        r = subprocess.run([sys.executable, SCRIPT, "padroes"], cwd=self.t, env=self.env, capture_output=True, text=True, timeout=30)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("segredo", r.stdout + r.stderr)
        return r.stdout

    def test_sem_tarefa_fechada(self):
        self.assertIn("Tarefas fechadas: 0", self.roda())

    def test_tres_tarefas_ou_sessenta_minutos_viram_proposta(self):
        for n in (1, 2, 3):
            self.tarefa(n, {"testes": 5, **({"parada": 30} if n < 3 else {}), **({"pressa": 29} if n < 3 else {})})
        self.tarefa(4, {"vaga": 59})
        out = self.roda()
        self.assertIn("Tarefas fechadas: 4", out)
        self.assertIn("Testes demais: 3 tarefa(s), 15 min. PROPOSTA: não há lição", out)
        self.assertIn("Ficou parada: 2 tarefa(s), 60 min", out)
        self.assertNotIn("Pressa", out)  # 2 tarefas e 58 min
        self.assertNotIn("Esperou vaga", out)
        self.assertLess(out.index("Ficou parada"), out.index("Testes demais"), "a mais cara vem primeiro")

    def test_diz_se_ja_ha_licao_e_se_ela_nao_bastou(self):
        self.tarefa(1, {"testes": 70})
        self.licao("testes", 5)
        self.assertIn("já há lição em skills/testes/SKILL.md, e nenhuma tarefa depois dela", self.roda())
        self.tarefa(2, {"testes": 10}, dia=9)
        self.assertIn("a lição em skills/testes/SKILL.md não bastou (1 tarefa(s) depois dela): transforme em trava", self.roda())

    def test_estimada_depois_nao_diz_quando_a_tarefa_comecou(self):
        self.licao("testes", 5)
        self.tarefa(1, {"testes": 70}, dia=9, quando="depois")  # antiga, estimada às cegas depois da lição
        self.tarefa(2, {"testes": 10}, dia=2, quando="depois")
        self.acrescenta("desempenho.jsonl", {"fato": "estimativa", "tarefa": 2, "hora": "2026-01-09T10:00:00Z", "quando": "antes"})  # só a primeira vale
        self.assertIn("já há lição em skills/testes/SKILL.md, e nenhuma tarefa depois dela", self.roda())
        self.tarefa(3, {"testes": 10}, dia=9)
        self.assertIn("(1 tarefa(s) depois dela): transforme em trava", self.roda())

    def test_ultima_linha_da_tarefa_vale(self):
        self.tarefa(1, {"testes": 90})
        self.acrescenta("tarefas.jsonl", {"tarefa": 1, "causas": {}})
        self.assertNotIn("PROPOSTA", self.roda())


if __name__ == "__main__":
    unittest.main()
