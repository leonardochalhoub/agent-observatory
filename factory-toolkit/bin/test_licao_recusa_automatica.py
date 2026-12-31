"""Contrato vermelho para aprendizado automático de recusas via F29 existente."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)
import licao_do_especialista as licao  # noqa: E402 (depois do ambiente acima; o registro é lido a cada chamada)

RAIZ = Path(__file__).resolve().parents[1]
FOLHA = RAIZ / "bin" / "folha.py"
REGRAS_CANONICAS = [
    "Feche o contrato antes do preflight: titulo, effort XS ou S, Bordas, Pedido do dono, B-N com pedido e papéis; o preflight diz o que falta",
    "Antes de retomar, grave onde o tempo foi gasto.",
]


class LicaoAutomaticaRecusa(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        # A real, clean git root lets preflight reach its contract/signature gates.
        subprocess.run(["git", "init", "-q"], cwd=self.repo, check=True)
        subprocess.run(["git", "config", "user.email", "tests@example.invalid"], cwd=self.repo, check=True)
        subprocess.run(["git", "config", "user.name", "Factory test"], cwd=self.repo, check=True)
        self.instalar_regras_canonicas()
        self.registro = self.root / "desempenho"
        self.nascimentos = self.root / "nascimentos.jsonl"
        self.env = os.environ | {
            "FABRICA_DESEMPENHO_DIR": str(self.registro),
            "CVG_NASCIMENTOS": str(self.nascimentos),
            "PYTHONPATH": str(RAIZ / "bin"),
        }

    def instalar_regras_canonicas(self):
        skill = self.repo / "skills" / "factory-licoes" / "SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text("# Factory lições\n\n" + "\n".join(f"- {r}" for r in REGRAS_CANONICAS) + "\n", encoding="utf-8")
        subprocess.run(["git", "add", "skills/factory-licoes/SKILL.md"], cwd=self.repo, check=True)
        subprocess.run(["git", "commit", "-qm", "incorporar regras canonicas de recusa"], cwd=self.repo, check=True)

    def run_folha(self, *args, without_specialist=False):
        env = self.env.copy()
        if without_specialist:
            env.pop("CVG_CLAUDE_AGENT", None)
        return subprocess.run([sys.executable, str(FOLHA), *args], cwd=self.repo,
                              env=env, text=True, capture_output=True)

    def spec(self, content):
        path = self.repo / "spec.md"
        path.write_text(content)
        subprocess.run(["git", "add", "spec.md"], cwd=self.repo, check=True)
        subprocess.run(["git", "commit", "-qm", "fixture"], cwd=self.repo, check=True)
        return path

    def licoes(self):
        path = self.registro / "licoes.jsonl"
        if not path.exists():
            return []
        # The preflight may also create the global `revisao` fact.
        return [d for d in (json.loads(line) for line in path.read_text().splitlines())
                if d.get("fato") == "licao_especialista"]

    def test_recusa_contrato_com_assinatura_invalida_grava_causa_e_regra_locais(self):
        # A assinatura/contrato recusado precisa passar pelo fluxo real de preflight.
        spec = self.spec("---\nid: T-20261226-exemplo\nsigned_off: false\naccepted: false\n---\n\nEntrada sintética privada: PRIVATE_TOKEN_7xQ9 e mail fake@example.invalid\n")
        result = self.run_folha("preflight", str(spec))
        self.assertNotEqual(result.returncode, 0)
        licoes = self.licoes()
        self.assertEqual(len(licoes), 1)
        self.assertEqual(licoes[0].get("fato"), "licao_especialista")
        self.assertIn(licoes[0].get("causa"), {"preparo", "codigo", "escopo", "ferramenta"})
        self.assertTrue(licoes[0].get("regra"))
        self.assertTrue(licoes[0].get("inicio"))
        self.assertEqual(licoes[0].get("tarefa"), "T-20261226-exemplo")
        self.assertIn("PREFLIGHT=FALHOU", result.stdout)

    def test_retry_da_mesma_recusa_nao_duplica_licao(self):
        spec = self.spec("---\nid: T-20261226-exemplo\nsigned_off: false\naccepted: false\n---\n")
        self.run_folha("preflight", str(spec))
        self.run_folha("preflight", str(spec))
        self.assertEqual(len(self.licoes()), 1)

    def test_preflight_sem_executor_nao_cria_licao_de_fim(self):
        spec = self.spec("---\nid: T-20261226-sem-executor\nsigned_off: false\naccepted: false\n---\n")
        self.run_folha("inicio", str(spec))
        self.run_folha("fim", str(spec))
        self.assertEqual(self.licoes(), [])

    def test_regra_e_causa_sao_seguras_e_nao_duplicam_com_retry(self):
        spec = self.spec("---\nid: T-20261226-seguro\nsigned_off: false\naccepted: false\n---\n")
        self.run_folha("preflight", str(spec))
        self.run_folha("preflight", str(spec))
        dados = self.licoes()
        self.assertEqual(len(dados), 1)
        serializado = json.dumps(dados[0], ensure_ascii=False)
        for proibido in ("tests@example.invalid", "fake@example.invalid", "PRIVATE_TOKEN_7xQ9", str(self.repo), str(self.root)):
            self.assertNotIn(proibido, serializado)
        self.assertTrue(dados[0].get("causa"))
        self.assertTrue(dados[0].get("regra"))

    def test_fundo_sem_executor_recusa_loop_sem_iniciar_worker(self):
        self.env["CVG_CLAUDE_AGENT"] = "agentspec:python:python-developer"
        result = self.run_folha("fundo", "teste-recusa", "--", "cvg", "loop", "--issue", "spec.md",
                                without_specialist=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("sem CVG_CLAUDE_AGENT", result.stderr + result.stdout)
        self.assertEqual(self.licoes(), [])

    def test_teto_da_folha_no_fundo_recusa_antes_do_filho_e_pede_licao(self):
        spec = self.spec("---\nid: T-20261226-teto-fundo\ntitulo: \"Teto de teste\"\neffort: S\nsigned_off: false\naccepted: false\n---\n")
        # The same persisted estimate/clock pattern used by test_folha.Base.estimada + inicio --ha.
        desempenho = self.registro / "desempenho.jsonl"
        self.registro.mkdir(exist_ok=True)
        desempenho.write_text(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1,
                                          "hora": datetime.now(timezone.utc).isoformat(), "previsto_min": 10000000,
                                          "teto_min": 20000000, "sessao": "sessao-fundo", "orca": ""}) + "\n")
        self.env["CLAUDE_CODE_SESSION_ID"] = "sessao-fundo"
        start = self.run_folha("inicio", str(spec))
        self.assertEqual(start.returncode, 0, start.stdout + start.stderr)
        clock = self.repo / ".git" / "folha" / "teto-fundo.json"
        state = json.loads(clock.read_text())
        state["inicio"] = (datetime.now(timezone.utc) - timedelta(minutes=41)).isoformat()
        clock.write_text(json.dumps(state))
        marker = self.repo.parent / "timeout-iniciado"
        intercept = self.repo.parent / "intercept.py"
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
            "sys.argv = [folha.__file__, 'fundo', 'teto-folha', '--espera', '10', '--leve', '--', 'sh', '-c', 'sleep 5']\n"
            "raise SystemExit(folha.main())\n")
        result = subprocess.run([sys.executable, str(intercept)], cwd=self.repo, env=self.env,
                                text=True, capture_output=True)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("FUNDO=PARADO", result.stdout + result.stderr)
        self.assertFalse(marker.exists(), "o processo do filho foi lançado antes de o fundo parar")
        licoes = self.licoes()
        self.assertEqual(len(licoes), 1)
        self.assertTrue(licoes[0].get("causa"))
        self.assertTrue(licoes[0].get("regra"))


TRECHOS_DE_CUSTO = ("gasto do supervisor passou do teto", "saldo do teto da tarefa")  # o teto de dinheiro, já aposentado


def de_custo(regra):
    return any(trecho in regra.casefold() for trecho in TRECHOS_DE_CUSTO)


def licao_gravada(regra, causa, ordem):
    """Registro como folha.py grava lição de supervisor: papel supervisor, sem especialista."""
    return {"fato": "licao_especialista", "regra": regra, "causa": causa, "papel": "supervisor", "especialista": "",
            "projeto": "projeto-x", "tarefa": f"T-20261230-antiga-{ordem}", "inicio": "2026-12-30T10:00:00Z",
            "hora": f"2026-12-30T10:0{ordem}:00Z", "forma": "regra", "grupo": "*"}


class LicaoDeCustoAposentada(unittest.TestCase):
    def test_regra_de_custo_ja_gravada_nao_sai_e_o_registro_nao_muda(self):
        """Regra de custo já gravada não sai de em_vigor() nem de texto_do_supervisor(); outra lição sai; licoes.jsonl não muda."""
        outra = "Antes de retomar, grave onde o tempo foi gasto."
        gravadas = [
            licao_gravada("- Gasto do SUPERVISOR passou do teto nesta conversa: grave a causa e comece a parte seguinte em conversa nova", "partes", 0),
            licao_gravada("Gasto do SUPERVISOR passou do teto nesta conversa: grave a causa e comece a parte seguinte em conversa nova", "partes", 1),
            licao_gravada("- O saldo do teto da tarefa 444 acabou: grave a causa antes da folha nova", "partes", 2),
            licao_gravada("O saldo do teto da tarefa 445 acabou: grave a causa antes da folha nova", "partes", 3),
            licao_gravada(outra, "parada", 4),
        ]
        with tempfile.TemporaryDirectory() as tmp, mock.patch.dict(os.environ, {"FABRICA_DESEMPENHO_DIR": tmp}):
            arq = Path(tmp) / "licoes.jsonl"
            arq.write_text("".join(json.dumps(d, ensure_ascii=False) + "\n" for d in gravadas), encoding="utf-8")
            antes = (arq.read_bytes(), arq.stat().st_mtime_ns)
            vigor = [d["regra"] for d in licao.em_vigor()]
            texto = licao.texto_do_supervisor("supervisor:sem-skill", "projeto-x")
            depois = (arq.read_bytes(), arq.stat().st_mtime_ns)
        self.assertEqual(depois, antes, "licoes.jsonl não é reescrito")
        self.assertEqual([r for r in vigor if de_custo(r)], [], "a regra de custo gravada não sai em em_vigor()")
        self.assertEqual([l for l in texto.splitlines() if de_custo(l)], [], "nem em texto_do_supervisor()")
        self.assertIn(outra, vigor)
        self.assertIn(outra, texto)


if __name__ == "__main__":
    unittest.main()
