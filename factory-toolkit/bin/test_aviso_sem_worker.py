"""Todo comando do bin/folha.py chamado por um SUPERVISOR registrado há mais de 90 s, sem nenhum WORKER, imprime na
primeira linha do stdout: "SEM WORKER há N s: chame um agora pela ferramenta Agent".

A conta de WORKER é a de primeiro_worker (sem-worker), copiada para cá: o repositório não depende de nada fora dele.

Hermético: registro de nascimentos, HOME (sessões do Claude Code) e TMPDIR são temporários; nada de registro ou vaga real."""
import datetime, json, os, re, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FOLHA = RAIZ / "bin" / "folha.py"
AVISO = re.compile(r"^SEM WORKER há (\d+) s: chame um agora pela ferramenta Agent$")
SUP, OUTRA = "sess-sup", "sess-outra"
ESPECIALISTA = "agentspec:python:python-developer"


def iso(segundos_atras):
    t = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=segundos_atras)
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def supervisor(idade, sessao=SUP):
    return {"pasta": "/w/loja-aurora", "folha": "", "ciclo": None, "papel": "supervisor", "pai": "", "despacho": "",
            "orca": "", "motor": "claude", "modelo": "", "esforco": "", "especialista": ESPECIALISTA, "nome": "Olívia",
            "sessao": sessao, "hora": iso(idade)}


def executor(idade, pai=SUP):
    return {"pasta": "/w/loja-aurora", "folha": "T-x", "ciclo": 1, "papel": "executor", "pai": pai, "despacho": "",
            "orca": "", "motor": "claude", "modelo": "haiku", "esforco": "high", "especialista": ESPECIALISTA,
            "nome": "Lia", "sessao": f"w-{idade}-{pai}", "hora": iso(idade)}


class Base(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.reg = self.t / "nascimentos.jsonl"
        self.home = self.t / "home"
        self.home.mkdir()
        (self.t / "tmp").mkdir()
        self.env = {"PATH": os.environ.get("PATH", ""), "LANG": "C.UTF-8", "PYTHONDONTWRITEBYTECODE": "1",
                    "HOME": str(self.home), "TMPDIR": str(self.t / "tmp"), "CVG_NASCIMENTOS": str(self.reg),
                    "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "CLAUDE_CODE_SESSION_ID": SUP,
                    "CVG_CLAUDE_AGENT": ESPECIALISTA}

    def registro(self, *linhas):
        self.reg.write_text("".join((l if isinstance(l, str) else json.dumps(l)) + "\n" for l in linhas))

    def roda(self, *cmd):
        """Um comando de folha.py (autoriza: não precisa de spec e não grava nada)."""
        return subprocess.run([sys.executable, str(FOLHA), *(cmd or ("autoriza",))], cwd=self.t, env=self.env,
                              capture_output=True, text=True, timeout=60)

    def primeira_linha(self, r):
        linhas = r.stdout.splitlines()
        return linhas[0] if linhas else ""


class AvisoSemWorker(Base):
    def test_supervisor_ha_200s_sem_worker_avisa_na_primeira_linha(self):
        self.registro(supervisor(200))
        r = self.roda()
        self.assertEqual(r.returncode, 0, r.stderr)
        m = AVISO.match(self.primeira_linha(r))
        self.assertIsNotNone(m, r.stdout)
        self.assertTrue(195 <= int(m.group(1)) <= 230, r.stdout)

    def test_supervisor_recente_nao_avisa(self):
        self.registro(supervisor(60))
        self.assertNotIn("SEM WORKER", self.roda().stdout)

    def test_worker_da_propria_sessao_impede_o_aviso(self):
        self.registro(supervisor(200), executor(100, pai=SUP))
        self.assertNotIn("SEM WORKER", self.roda().stdout)

    def test_worker_de_outra_sessao_nao_conta(self):
        self.registro(supervisor(200), executor(100, pai=OUTRA))
        self.assertIsNotNone(AVISO.match(self.primeira_linha(self.roda())))

    def test_worker_antes_do_supervisor_nao_conta(self):
        self.registro(supervisor(200), executor(400, pai=SUP))
        self.assertIsNotNone(AVISO.match(self.primeira_linha(self.roda())))

    def test_worker_pela_ferramenta_agent_conta(self):
        self.registro(supervisor(200))
        sub = self.home / ".claude" / "projects" / "-w-loja-aurora" / SUP / "subagents"
        sub.mkdir(parents=True)
        (sub / "agent-a1.jsonl").write_text(json.dumps({"timestamp": iso(100)}) + "\n")
        self.assertNotIn("SEM WORKER", self.roda().stdout)

    def test_sem_sessao_no_ambiente_nao_avisa(self):
        self.registro(supervisor(200))
        self.env.pop("CLAUDE_CODE_SESSION_ID")
        self.assertNotIn("SEM WORKER", self.roda().stdout)

    def test_sessao_que_nao_e_supervisor_nao_avisa(self):
        self.registro(supervisor(200, sessao=OUTRA))
        self.assertNotIn("SEM WORKER", self.roda().stdout)

    def test_linha_ilegivel_do_registro_e_pulada(self):
        self.registro("{isto não é json", supervisor(200))
        self.assertIsNotNone(AVISO.match(self.primeira_linha(self.roda())))

    def test_codigo_pessoal_do_professor_nao_entra_no_repositorio(self):
        # a conta é copiada: o código público não aponta para o arquivo do Professor
        codigo = FOLHA.read_text()
        self.assertNotIn("professor", codigo.lower())
        self.assertNotIn("sem-worker.py", codigo)


if __name__ == "__main__":
    unittest.main()
