"""E: teto de folha com causa medida e falha ao aprender sem mensagem falsa."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(os.environ.get("LICAO_PATCH_ROOT", Path(__file__).resolve().parents[1]))
FOLHA = RAIZ / "bin" / "folha.py"
sys.path.insert(0, str(RAIZ / "bin"))
import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class LicaoIncidenteE(unittest.TestCase):
    def test_f29_preserva_conjunto_de_chaves_legado(self):
        with tempfile.TemporaryDirectory() as tmp:
            previous = os.environ.get("FABRICA_DESEMPENHO_DIR")
            self.addCleanup(lambda: os.environ.pop("FABRICA_DESEMPENHO_DIR", None)
                            if previous is None else os.environ.__setitem__("FABRICA_DESEMPENHO_DIR", previous))
            os.environ["FABRICA_DESEMPENHO_DIR"] = tmp
            licao.grava(tarefa="T-20261226-legado", inicio="2026-12-26T20:00:00+00:00",
                        projeto="fixture", papel="executor", especialista="agentspec:python:python-developer",
                        causa="codigo", regra="A lição F29 mantém o formato legado.", evento="fim", tipo_recusa=None)
            row = json.loads((Path(tmp) / "licoes.jsonl").read_text().splitlines()[0])
            self.assertEqual(set(row), {
                "fato", "papel", "especialista", "regra", "causa", "tarefa", "projeto",
                "inicio", "hora", "id", "forma", "grupo",
            })

    def prepara(self, registro_como_diretorio=False):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        repo = root / "repo"
        repo.mkdir()
        env = os.environ | {
            "FABRICA_DESEMPENHO_DIR": str(root / "dados"),
            "CVG_NASCIMENTOS": str(root / "nascimentos.jsonl"),
            "PYTHONPATH": str(RAIZ / "bin"),
            "CLAUDE_CODE_SESSION_ID": "sessao-e-sintetica",
        }
        for k in ("CVG_CLAUDE_AGENT", "ORCA_AGENT_SESSION_ID"):
            env.pop(k, None)
        subprocess.run(["git", "init", "-q"], cwd=repo, env=env, check=True)
        subprocess.run(["git", "config", "user.email", "e@example.invalid"], cwd=repo, env=env, check=True)
        subprocess.run(["git", "config", "user.name", "E fixture"], cwd=repo, env=env, check=True)
        spec = repo / "spec.md"
        spec.write_text('---\nid: T-20261226-incidente-e\ntitulo: "Teto medido"\neffort: S\n---\n')
        subprocess.run(["git", "add", "spec.md"], cwd=repo, env=env, check=True)
        subprocess.run(["git", "commit", "-qm", "fixture"], cwd=repo, env=env, check=True)
        data = Path(env["FABRICA_DESEMPENHO_DIR"])
        data.mkdir()
        (data / "desempenho.jsonl").write_text(json.dumps({
            "fato": "estimativa", "projeto": "teste", "tarefa": 1,
            "hora": datetime.now(timezone.utc).isoformat(), "previsto_min": 10000000,
            "teto_min": 20000000, "sessao": env["CLAUDE_CODE_SESSION_ID"], "orca": "",
        }) + "\n")
        started = subprocess.run([sys.executable, str(FOLHA), "inicio", str(spec)], cwd=repo,
                                 env=env, text=True, capture_output=True)
        self.assertEqual(started.returncode, 0, started.stdout + started.stderr)
        clock = repo / ".git" / "folha" / "incidente-e.json"
        state = json.loads(clock.read_text())
        state["inicio"] = (datetime.now(timezone.utc) - timedelta(minutes=41)).isoformat()
        clock.write_text(json.dumps(state))
        if registro_como_diretorio:
            (data / "licoes.jsonl").mkdir()
        return root, repo, data, env

    def roda_fundo(self, repo, env):
        return subprocess.run([sys.executable, str(FOLHA), "fundo", "e", "--espera", "10", "--leve",
                               "--", "sh", "-c", "sleep 5"], cwd=repo, env=env,
                              text=True, capture_output=True)

    def test_teto_registra_gasto_e_limite_sem_inventar_escopo(self):
        _, repo, data, env = self.prepara()
        result = self.roda_fundo(repo, env)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("FUNDO=PARADO", result.stdout + result.stderr)
        rows = [json.loads(x) for x in (data / "licoes.jsonl").read_text().splitlines()]
        recusa = next(x for x in rows if x.get("tipo_recusa") == "teto_fundo")
        self.assertEqual(recusa["causa"], "parada")
        self.assertIn("41 min", recusa["regra"])
        self.assertIn("40 min", recusa["regra"])
        self.assertNotIn("escopo", recusa["regra"].lower())

    def test_gravacao_falha_nao_anuncia_licao_salva(self):
        _, repo, _, env = self.prepara(registro_como_diretorio=True)
        result = self.roda_fundo(repo, env)
        saida = result.stdout + result.stderr
        self.assertEqual(result.returncode, 1, saida)
        self.assertIn("FUNDO=PARADO", saida)
        self.assertIn("AVISO:", saida)
        self.assertNotIn("recusa ficou como lição", saida.lower())
        self.assertNotIn("lição registrada", saida.lower())


if __name__ == "__main__":
    unittest.main()
