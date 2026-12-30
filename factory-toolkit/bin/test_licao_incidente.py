"""Contrato para distinguir retries de recusas e fechamento F29 no mesmo ciclo."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

FOLHA = Path(__file__).with_name("folha.py")


class LicaoIncidente(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        os.environ["FABRICA_DESEMPENHO_DIR"] = self.tmp.name
        self.inicio = "2026-12-26T20:00:00+00:00"
        self.base = dict(tarefa="T-20261226-c3", inicio=self.inicio, projeto="fixture-projeto",
                         papel="supervisor", especialista="", causa="preparo",
                         regra="Grave a causa medida antes de retomar.")

    def grava(self, **extra):
        return licao.grava(**(self.base | extra))

    def registros(self):
        path = Path(self.tmp.name) / "licoes.jsonl"
        return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []

    def test_incidente_deduplica_retry_mas_preserva_outra_recusa_e_fim_f29(self):
        self.grava(evento="recusa", tipo_recusa="teto_fundo")
        self.grava(evento="recusa", tipo_recusa="teto_fundo")
        self.grava(evento="recusa", tipo_recusa="assinatura_preflight")
        self.grava(evento="fim", tipo_recusa=None)
        dados = self.registros()
        self.assertEqual([d["evento"] for d in dados], ["recusa", "recusa", "fim"])
        self.assertEqual([d["tipo_recusa"] for d in dados], ["teto_fundo", "assinatura_preflight", None])
        self.assertEqual({d["incidente"]["projeto"] for d in dados}, {"fixture-projeto"})
        self.assertEqual({d["incidente"]["folha"] for d in dados}, {"T-20261226-c3"})
        self.assertEqual({d["incidente"]["inicio"] for d in dados}, {self.inicio})

    def test_chave_separa_projeto_folha_inicio_e_tipo(self):
        self.grava(evento="recusa", tipo_recusa="teto_fundo")
        self.grava(evento="recusa", tipo_recusa="teto_fundo", projeto="outro-projeto")
        self.grava(evento="recusa", tipo_recusa="teto_fundo", tarefa="T-20261226-outra")
        self.grava(evento="recusa", tipo_recusa="teto_fundo", inicio="2026-12-26T20:01:00+00:00")
        dados = self.registros()
        self.assertEqual(len(dados), 4)
        self.assertEqual(len({json.dumps(d["incidente"], sort_keys=True) for d in dados}), 4)

    def test_teto_fundo_e_incidente_deduplicam_sem_lancar_o_filho(self):
        repo = Path(self.tmp.name) / "repo"
        repo.mkdir()
        env = os.environ | {
            "FABRICA_DESEMPENHO_DIR": str(Path(self.tmp.name) / "desempenho"),
            "CVG_NASCIMENTOS": str(Path(self.tmp.name) / "nascimentos.jsonl"),
            "PYTHONPATH": str(Path(__file__).resolve().parent),
            "CLAUDE_CODE_SESSION_ID": "sessao-incidente-teto",
        }
        env.pop("CVG_CLAUDE_AGENT", None)
        subprocess.run(["git", "init", "-q"], cwd=repo, env=env, check=True)
        subprocess.run(["git", "config", "user.email", "fixture@example.invalid"], cwd=repo, env=env, check=True)
        subprocess.run(["git", "config", "user.name", "Fixture"], cwd=repo, env=env, check=True)
        spec = repo / "spec.md"
        spec.write_text('---\nid: T-20261226-incidente\ntitulo: "Relógio de teste"\neffort: S\n---\n')
        skill_dir = repo / "skills" / "teste"
        skill_dir.mkdir(parents=True)
        regra = "Regra: Registrar a pausa medida antes de retomar."
        (skill_dir / "SKILL.md").write_text(f"# Skill de fixture\n\n{regra}\n")
        subprocess.run(["git", "add", "spec.md", "skills/teste/SKILL.md"], cwd=repo, env=env, check=True)
        subprocess.run(["git", "commit", "-qm", "fixture"], cwd=repo, env=env, check=True)
        data = Path(env["FABRICA_DESEMPENHO_DIR"])
        data.mkdir()
        (data / "desempenho.jsonl").write_text(json.dumps({
            "fato": "estimativa", "projeto": "teste", "tarefa": 1,
            "hora": datetime.now(timezone.utc).isoformat(), "previsto_min": 10000000,
            "teto_min": 20000000, "sessao": env["CLAUDE_CODE_SESSION_ID"], "orca": "",
        }) + "\n")
        start = subprocess.run([sys.executable, str(FOLHA), "inicio", str(spec)],
                               cwd=repo, env=env, text=True, capture_output=True)
        self.assertEqual(start.returncode, 0, start.stdout + start.stderr)
        clock = repo / ".git" / "folha" / "incidente.json"
        state = json.loads(clock.read_text())
        state["inicio"] = (datetime.now(timezone.utc) - timedelta(minutes=41)).isoformat()
        clock.write_text(json.dumps(state))

        licao_medida = subprocess.run(
            [sys.executable, str(FOLHA), "licao", str(spec), "--causa", "parada",
             "--regra", regra, "--onde", "teste"],
            cwd=repo, env=env, text=True, capture_output=True)
        self.assertEqual(licao_medida.returncode, 0, licao_medida.stdout + licao_medida.stderr)

        marker = Path(self.tmp.name) / "fundo-popen"
        intercept = Path(self.tmp.name) / "intercept.py"
        intercept.write_text(
            "import folha, pathlib, sys\n"
            "from subprocess import Popen as real_popen\n"
            f"marker = pathlib.Path({str(marker)!r})\n"
            "def intercept_popen(*args, **kwargs):\n"
            "    argv = args[0]\n"
            "    if isinstance(argv, (list, tuple)) and any('sleep 5' in str(part) for part in argv):\n"
            "        marker.touch()\n"
            "    return real_popen(*args, **kwargs)\n"
            "folha.subprocess.Popen = intercept_popen\n"
            "sys.argv = [folha.__file__, 'fundo', 'incidente', '--espera', '10', '--leve', '--', 'sh', '-c', 'sleep 5']\n"
            "raise SystemExit(folha.main())\n")
        result = subprocess.run([sys.executable, str(intercept)], cwd=repo, env=env,
                                text=True, capture_output=True)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("FUNDO=PARADO", result.stdout + result.stderr)
        self.assertFalse(marker.exists(), "o processo do filho foi lançado antes de o fundo parar")
        licoes_path = data / "licoes.jsonl"
        licoes = [json.loads(line) for line in licoes_path.read_text().splitlines()] if licoes_path.exists() else []
        licoes_fundo = [d for d in licoes if d.get("tipo_recusa") == "teto_fundo"]
        self.assertEqual(len(licoes_fundo), 1)


if __name__ == "__main__":
    unittest.main()
