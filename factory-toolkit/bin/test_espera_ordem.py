"""espera.sh com o correio real do Orca e a ORDEM do Vigia pelo bloco do ordens.py (T-20261230-teto-por-tarefa, B-3).

Orca falso só no formato real (`{"ok":true,"result":{"messages":[...]}}`), com mensagem sem assunto quando o serializador
não traz. HOME, Vigia e ORCA_CLI_COMMAND são de teste; SEGUNDOS=1 encurta a espera vazia. O correio é o que se testa,
então SEM_CORREIO fica desligado. ordens.py não é editado nem importado daqui.
Rode na raiz do projeto: python3 bin/test_espera_ordem.py
"""
import json, os, shutil, subprocess, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
ESPERA = BIN / "espera.sh"
SID = "sessao-de-teste-espera"
ORDEM = """hora: 2026-12-30T18:00:00Z
tarefa: T-20261230-teto-por-tarefa
dona: supervisor
motivo: teste da espera

Corte a espera de teste e siga com o resultado."""
VAZIO = {"ok": True, "result": {"messages": []}}


class EsperaCorreioReal(unittest.TestCase):
    """espera.sh sozinho: Orca falso, Vigia de teste, nenhum WORKER e nenhum correio de verdade."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        (self.t / "home").mkdir()
        self.vigia = self.t / "vigia"
        self.env = {**os.environ, "HOME": str(self.t / "home"), "FABRICA_VIGIA_DIR": str(self.vigia),
                    "CLAUDE_CODE_SESSION_ID": SID, "ORCA_CLI_COMMAND": str(self.t / "orca"), "SEGUNDOS": "1", "SEM_WORKER": "1"}
        self.env.pop("SEM_CORREIO", None)
        self.env.pop("ORCA_AGENT_SESSION_ID", None)

    def orca(self, envelope):
        """O Orca falso: devolve o envelope do correio, como o CLI de verdade."""
        arq = self.t / "orca"
        arq.write_text("#!/bin/sh\ncat <<'FIM'\n" + json.dumps(envelope) + "\nFIM\n", encoding="utf-8")
        arq.chmod(0o755)

    def ordem(self):
        (self.vigia / "ordens").mkdir(parents=True, exist_ok=True)
        (self.vigia / "ordens" / f"{SID}.md").write_text(ORDEM, encoding="utf-8")

    def espera(self, script=ESPERA):
        return subprocess.run(["bash", str(script)], cwd=self.t, env=self.env, capture_output=True, text=True, timeout=60)

    def test_mensagem_sem_assunto_acorda_e_avisa(self):
        self.orca({"ok": True, "result": {"messages": [{"id": "m1", "type": "status", "from": "orca-agent", "body": "terminou"}]}})
        r = self.espera()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("MENSAGEM", r.stdout)

    def test_correio_vazio_nao_acorda(self):
        self.orca(VAZIO)
        r = self.espera()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("NADA MUDOU", r.stdout)
        self.assertNotIn("MENSAGEM", r.stdout)

    def test_ordem_do_vigia_sai_pelo_bloco_do_ordens(self):
        self.orca(VAZIO)
        self.ordem()
        r = self.espera()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ORDEM DO VIGIA", r.stdout)
        self.assertIn("  texto:", r.stdout)

    def test_se_o_bloco_falha_sai_a_ordem_crua(self):
        sem_ordens = self.t / "sem-ordens"  # cópia do espera.sh sem ordens.py ao lado: o python do bloco não importa
        sem_ordens.mkdir()
        shutil.copy(ESPERA, sem_ordens / "espera.sh")
        self.orca(VAZIO)
        self.ordem()
        r = self.espera(script=sem_ordens / "espera.sh")
        self.assertTrue(r.stdout.startswith("ORDEM"), r.stdout + r.stderr)
        self.assertIn("Corte a espera de teste", r.stdout)


if __name__ == "__main__":
    unittest.main()
