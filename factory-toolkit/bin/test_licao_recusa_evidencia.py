"""A recusa por teto só vira lição com prova de regra incorporada em skill."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import licao_do_especialista as licao
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

RAIZ = Path(__file__).resolve().parents[1]
FOLHA = RAIZ / "bin" / "folha.py"
REGRAS_CANONICAS = [
    "Feche o contrato antes do preflight: titulo, effort XS ou S, Bordas, Pedido do dono, B-N com pedido e papéis; o preflight diz o que falta",
    "Gasto do SUPERVISOR passou do teto nesta conversa: grave a causa e comece a parte seguinte em conversa nova",
    "Antes de retomar, grave onde o tempo foi gasto.",
]


class RecusaComEvidencia(unittest.TestCase):
    """Fixture Git pequena para observar a recusa real e sua lição persistida."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        subprocess.run(["git", "init", "-q"], cwd=self.repo, check=True)
        subprocess.run(["git", "config", "user.email", "tests@example.invalid"], cwd=self.repo, check=True)
        subprocess.run(["git", "config", "user.name", "Factory test"], cwd=self.repo, check=True)
        self.registro = self.root / "desempenho"
        self.env = os.environ | {
            "FABRICA_DESEMPENHO_DIR": str(self.registro),
            "CVG_NASCIMENTOS": str(self.root / "nascimentos.jsonl"),
            "PYTHONPATH": str(RAIZ / "bin"),
            "CLAUDE_CODE_SESSION_ID": "sessao-fundo",
        }

    def run_folha(self, *args):
        return subprocess.run([sys.executable, str(FOLHA), *args], cwd=self.repo,
                              env=self.env, text=True, capture_output=True)

    def spec(self, content):
        path = self.repo / "spec.md"
        path.write_text(content, encoding="utf-8")
        subprocess.run(["git", "add", "spec.md"], cwd=self.repo, check=True)
        subprocess.run(["git", "commit", "-qm", "fixture"], cwd=self.repo, check=True)
        return path

    def licoes(self):
        path = self.registro / "licoes.jsonl"
        if not path.exists():
            return []
        return [d for d in (json.loads(line) for line in path.read_text().splitlines())
                if d.get("fato") == "licao_especialista"]

    def preparar_evidencia_contrato(self, spec):
        skill = self.repo / "skills" / "factory-licoes" / "SKILL.md"
        skill.parent.mkdir(parents=True)
        regra = "\n".join(REGRAS_CANONICAS)
        skill.write_text("# Factory lições\n\n" + "\n".join(f"- {r}" for r in REGRAS_CANONICAS) + "\n", encoding="utf-8")
        subprocess.run(["git", "add", "skills/factory-licoes/SKILL.md"], cwd=self.repo, check=True)
        subprocess.run(["git", "commit", "-qm", "incorporar regra canônica de recusa"], cwd=self.repo, check=True)
        revision = subprocess.run(["git", "rev-parse", "HEAD"], cwd=self.repo, check=True,
                                  text=True, capture_output=True).stdout.strip()
        return REGRAS_CANONICAS, revision

    def test_recusa_contrato_exige_regra_commitada_e_retry_preserva_evidencia(self):
        spec = self.spec("---\nid: T-20261227-evidencia\nsigned_off: false\naccepted: false\n---\n")
        regras, revision = self.preparar_evidencia_contrato(spec)
        results = [self.run_folha("preflight", str(spec)) for _ in range(2)]
        for result in results:
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("PREFLIGHT=FALHOU", result.stdout)
        lessons = self.licoes()
        self.assertEqual(len(lessons), 1)
        self.assertEqual(lessons[0].get("skill"), "factory-licoes")
        self.assertIn(lessons[0].get("regra"), regras)
        self.assertEqual(lessons[0].get("regra_skill"), REGRAS_CANONICAS[0])
        self.assertEqual(lessons[0].get("revisao_skill"), revision)

    def test_b4_indisponibilidade_da_evidencia_preserva_recusa_sem_licao(self):
        spec = self.spec("---\nid: T-20261227-evidencia-indisponivel\nsigned_off: false\naccepted: false\n---\n")
        regras, revision = self.preparar_evidencia_contrato(spec)
        self.assertIn(REGRAS_CANONICAS[2], regras)
        self.assertEqual(len(revision), 40)

        intercept = self.root / "intercept_evidencia.py"
        intercept.write_text(
            "import desempenho, folha, sys\n"
            "def evidencia_indisponivel(*args, **kwargs):\n"
            "    raise desempenho.Falha('evidencia temporariamente indisponivel')\n"
            "desempenho.evidencia_da_skill = evidencia_indisponivel\n"
            "sys.argv = [folha.__file__, 'preflight', sys.argv[1]]\n"
            "raise SystemExit(folha.main())\n", encoding="utf-8")
        result = subprocess.run([sys.executable, str(intercept), str(spec)], cwd=self.repo,
                                env=self.env, text=True, capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("PREFLIGHT=FALHOU", result.stdout + result.stderr)
        self.assertIn("titulo ausente", result.stdout + result.stderr)
        self.assertEqual(self.licoes(), [])

    def test_teto_de_41_min_recusa_antes_do_filho_e_grava_evidencia_com_regra(self):
        spec = self.spec("---\nid: T-20261227-teto-fundo\ntitulo: \"Teto de teste\"\neffort: S\nsigned_off: false\naccepted: false\n---\n")
        regras, revision = self.preparar_evidencia_contrato(spec)
        registro = self.registro / "desempenho.jsonl"
        self.registro.mkdir(exist_ok=True)
        registro.write_text(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1,
            "hora": datetime.now(timezone.utc).isoformat(), "previsto_min": 40, "teto_min": 40,
            "sessao": "sessao-fundo", "orca": ""}) + "\n", encoding="utf-8")
        self.assertEqual(self.run_folha("inicio", str(spec)).returncode, 0)
        clock = self.repo / ".git" / "folha" / "teto-fundo.json"
        state = json.loads(clock.read_text())
        state["inicio"] = (datetime.now(timezone.utc) - timedelta(minutes=41)).isoformat()
        clock.write_text(json.dumps(state), encoding="utf-8")

        marker = self.root / "timeout-iniciado"
        intercept = self.root / "intercept.py"
        intercept.write_text(
            "import folha, pathlib, sys\nfrom subprocess import Popen as real_popen\n"
            f"marker = pathlib.Path({str(marker)!r})\n"
            "def intercept_popen(*args, **kwargs):\n"
            "    argv = args[0]\n"
            "    if isinstance(argv, (list, tuple)) and any('sleep 5' in str(part) for part in argv): marker.touch()\n"
            "    return real_popen(*args, **kwargs)\n"
            "folha.subprocess.Popen = intercept_popen\n"
            "sys.argv = [folha.__file__, 'fundo', 'teto-folha', '--espera', '10', '--leve', '--', 'sh', '-c', 'sleep 5']\n"
            "raise SystemExit(folha.main())\n", encoding="utf-8")
        result = subprocess.run([sys.executable, str(intercept)], cwd=self.repo, env=self.env,
                                text=True, capture_output=True)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("FUNDO=PARADO", result.stdout + result.stderr)
        self.assertFalse(marker.exists(), "o processo do filho foi lançado antes de o fundo parar")
        lessons = self.licoes()
        self.assertEqual(len(lessons), 1)
        lesson = lessons[0]
        self.assertEqual(lesson.get("fato"), "licao_especialista")
        self.assertEqual(lesson.get("causa"), licao.CAUSA_TETO)
        self.assertIn("41", lesson.get("regra", ""))
        self.assertIn("40", lesson.get("regra", ""))
        self.assertEqual(lesson.get("skill"), "factory-licoes")
        self.assertEqual(lesson.get("regra_skill"), REGRAS_CANONICAS[2])
        self.assertIn(lesson.get("regra_skill"), regras)
        skill = self.repo / "skills" / "factory-licoes" / "SKILL.md"
        self.assertIn(lesson["regra_skill"], skill.read_text(encoding="utf-8"))
        revision = subprocess.run(["git", "rev-parse", "HEAD"], cwd=self.repo, check=True,
                                  text=True, capture_output=True).stdout.strip()
        self.assertEqual(lesson.get("revisao_skill"), revision)


if __name__ == "__main__":
    unittest.main()
