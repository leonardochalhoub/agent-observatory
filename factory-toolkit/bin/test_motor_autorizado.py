"""Item 137: executor só nasce com especialista da biblioteca e chamado por supervisor registrado, qualquer que seja o caminho.

Hermético: os motores e o laço deste checkout, com uma CLI de mentira que só anota que foi chamada; nenhum modelo roda.
"""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402
import test_executor_testa as laco  # noqa: E402  a fixture do laço: repositório assinado e ligado
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

RAIZ = Path(__file__).resolve().parent.parent
MOTORES = RAIZ / ".agents/skills/task-loop/scripts/engines"
FOLHA = RAIZ / "bin/folha.py"


class Motor(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        (self.d / "p.md").write_text("tarefa")
        cli = self.d / "cli.sh"
        cli.write_text('#!/usr/bin/env bash\necho chamada >> "$CHAMADAS"\necho ok\n')
        cli.chmod(0o755)
        self.reg, self.chamadas = self.d / "n.jsonl", self.d / "chamadas"
        limpo = {k: v for k, v in os.environ.items() if not k.startswith("CVG_") and k not in ("ORCA_AGENT_SESSION_ID", "CLAUDE_CODE_SESSION_ID", "AGENTES_DIR")}
        self.env = com_supervisor({**limpo, "CHAMADAS": str(self.chamadas), "CVG_CLAUDE_CMD": str(cli), "CVG_CODEX_CMD": str(cli), "CVG_KIMI_CMD": str(cli)}, self.reg)

    def roda(self, motor="claude", *args):
        return subprocess.run(["bash", str(MOTORES / f"{motor}.sh"), *(args or ("--prompt-file", str(self.d / "p.md"), "--workdir", str(self.d)))],
                              text=True, capture_output=True, env=self.env)

    def recusa(self, r, trecho):
        """Recusa de verdade: sai 2, diz o motivo no erro padrão, não chama a CLI nem grava nascimento."""
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn("FALHA: ", r.stderr)
        self.assertIn(trecho, r.stderr)
        self.assertFalse(self.chamadas.exists(), "a CLI não pode ser chamada")
        self.assertFalse([l for l in self.reg.read_text().splitlines() if json.loads(l)["papel"] == "executor"], "quem é recusado não nasce")

    def test_com_especialista_e_supervisor_nasce_em_cada_motor(self):
        for n, motor in enumerate(("claude", "codex", "kimi"), 1):
            with self.subTest(motor=motor):
                r = self.roda(motor)
                self.assertEqual(r.returncode, 0, r.stderr)
                self.assertEqual(len(self.chamadas.read_text().splitlines()), n)
                linha = json.loads(self.reg.read_text().splitlines()[-1])
                self.assertEqual((linha["papel"], linha["motor"], linha["especialista"], linha["pai"]), ("executor", motor, "agentspec:python:python-developer", "sessao-de-teste"))

    def test_sem_especialista_recusa_em_cada_motor(self):
        for motor in ("claude", "codex", "kimi"):
            for valor in (None, ""):
                with self.subTest(motor=motor, valor=valor):
                    self.env.pop("CVG_CLAUDE_AGENT", None)
                    if valor is not None:
                        self.env["CVG_CLAUDE_AGENT"] = valor
                    self.recusa(self.roda(motor), "sem especialista")

    def test_especialista_fora_da_biblioteca_recusa_e_diz_como_buscar(self):
        for nome in ("claude", "general-purpose", "agente-inventado"):
            with self.subTest(nome=nome):
                self.env["CVG_CLAUDE_AGENT"] = nome
                r = self.roda()
                self.recusa(r, f"'{nome}' não está na biblioteca")
                self.assertIn("agentes.py buscar", r.stderr)

    def test_sessao_que_nao_e_supervisora_recusa_e_diz_o_comando(self):
        for sessao in ("outra-sessao", None):
            with self.subTest(sessao=sessao):
                self.env.pop("CLAUDE_CODE_SESSION_ID", None)
                if sessao:
                    self.env["CLAUDE_CODE_SESSION_ID"] = sessao
                r = self.roda()
                self.recusa(r, "não está registrada como supervisora")
                self.assertIn("supervisor --especialista", r.stderr)

    def test_executor_registrado_nao_vale_como_supervisor(self):
        self.reg.write_text(json.dumps({"papel": "juiz", "sessao": "sessao-de-teste"}) + "\n" + "linha ilegível\n" + "[]\n")
        r = self.roda()
        self.assertEqual(r.returncode, 2, r.stderr)
        self.assertIn("não está registrada como supervisora", r.stderr)
        self.assertFalse(self.chamadas.exists())

    def test_a_sessao_da_orca_tambem_vale(self):
        self.reg.write_text(json.dumps({"papel": "supervisor", "sessao": "antiga", "orca": "orca-1"}) + "\n")
        self.env.update(CLAUDE_CODE_SESSION_ID="nova", ORCA_AGENT_SESSION_ID="orca-1")
        self.assertEqual(self.roda().returncode, 0)
        self.env["ORCA_AGENT_SESSION_ID"] = ""
        self.assertEqual(self.roda().returncode, 2, "vazio com vazio não casa")

    def test_apelido_da_biblioteca_vale(self):
        com_apelido = next(e for e in map(json.loads, (RAIZ / "agentes/indice.jsonl").read_text().splitlines()) if e["aliases"])
        self.env["CVG_CLAUDE_AGENT"] = com_apelido["aliases"][0]
        self.assertEqual(subprocess.run([sys.executable, str(FOLHA), "autoriza"], env=self.env, capture_output=True).returncode, 0)

    def test_indice_quebrado_recusa_com_o_motivo(self):
        (self.d / "agentes").mkdir()
        (self.d / "agentes/indice.jsonl").write_text("{quebrado\n")
        self.env["AGENTES_DIR"] = str(self.d / "agentes")
        self.recusa(self.roda(), "não foi lido")

    def test_juiz_e_a_sonda_nao_passam_pela_trava(self):
        self.env.pop("CVG_CLAUDE_AGENT")
        self.env.pop("CLAUDE_CODE_SESSION_ID")
        self.assertEqual(self.roda("claude", "--available").returncode, 0)
        self.env["CVG_PAPEL"] = "juiz"
        self.assertEqual(self.roda().returncode, 0)

    def test_supervisor_se_registra_e_passa_a_valer(self):
        self.reg.unlink()
        self.assertEqual(self.roda().returncode, 2)
        r = subprocess.run([sys.executable, str(FOLHA), "supervisor", "--especialista", "agentspec:architect:genai-architect", "--nome", "Lia"], env=self.env, cwd=self.d, text=True, capture_output=True)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.roda().returncode, 0)


class NoLaco(laco.ExecutorTesta):
    """O laço pergunta uma vez, antes da primeira tentativa: a recusa não gasta relógio nem tentativa."""

    def para(self, **sem):
        r = self.laco(acao="", tentativas=2, **sem)
        self.assertEqual(r.returncode, 4, r.stdout + r.stderr)
        self.assertIn("nenhuma tentativa foi gasta", r.stdout + r.stderr)
        self.assertNotIn("attempt 1/", r.stdout)
        self.assertFalse(list(self.out.glob("args-*.json")), "a CLI não pode ser chamada")
        return r.stdout + r.stderr

    def test_laco_sem_especialista_para_antes_da_primeira_tentativa(self):
        self.assertIn("sem especialista", self.para(CVG_CLAUDE_AGENT=""))

    def test_laco_sem_supervisor_para_antes_da_primeira_tentativa(self):
        self.assertIn("não está registrada como supervisora", self.para(CLAUDE_CODE_SESSION_ID="outra-sessao", ORCA_AGENT_SESSION_ID=""))

    def test_laco_com_os_dois_chama_o_motor(self):
        self.laco(acao='open("simples.txt","w").write("ola")')
        self.assertEqual(self.r.returncode, 0, self.r.stdout + self.r.stderr)


# só os casos desta folha: os da fixture já rodam no arquivo deles
for nome in [n for n in dir(NoLaco) if n.startswith("test_") and not n.startswith("test_laco_")]:
    setattr(NoLaco, nome, None)
del laco

if __name__ == "__main__":
    unittest.main()
