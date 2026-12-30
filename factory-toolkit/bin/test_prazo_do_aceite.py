"""Prazo do aceite (folha.py fundo) e espera por vaga de quem morre (vaga.py).

Rode a partir da raiz da Factory: python3 bin/test_prazo_do_aceite.py (menos de 1 min).
Tudo em pasta temporária própria, com vagas, nascimentos e TMPDIR próprios; sem a
variável FABRICA_VAGAS nem FABRICA_VAGAS_PROJETO do ambiente de quem chama.
"""
import datetime, fcntl, json, os, signal, subprocess, sys, tempfile, time, unittest
from pathlib import Path
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

FOLHA = str(Path(__file__).with_name("folha.py"))
VAGA = str(Path(__file__).with_name("vaga.py"))
TASK = "T-20261223-s"
SPEC = f"""---
id: {TASK}
titulo: "Aceite com prazo próprio"
effort: S
tests:
  na: "fixture sem código de teste"
---
## Pedido do dono
Aceite com prazo próprio.

## Behavior
- **B-1** — o aceite tem prazo próprio [pedido: "o aceite tem prazo próprio"]

## Bordas
- entrada: vazio (eval_1)
- legado: n/a — sem banco
- colisao: n/a — um arquivo por tarefa
- tempo: n/a — sem datas
- falha: eval_1
- real: n/a — sem laço real no teste

## Papéis
- supervisor: Ada | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Vera | agentspec:python:code-reviewer
"""


class Base(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.root = Path(self.t.name)
        self.d = self.root / "repo"
        self.fake = self.root / "bin"
        self.d.mkdir()
        self.fake.mkdir()
        self.env = {k: v for k, v in os.environ.items()
                    if k not in ("FABRICA_VAGAS", "FABRICA_VAGAS_PROJETO", "FABRICA_VAGA", "FABRICA_JUIZ", "ORCA_AGENT_SESSION_ID")}
        self.env |= {
            "PATH": f"{self.fake}{os.pathsep}{os.environ['PATH']}",
            "TMPDIR": str(self.root),
            "CHAMADAS": str(self.root / "chamadas"),
            "FABRICA_USO": str(self.root / "sem-uso"),
            "CVG_NASCIMENTOS": str(self.root / "nascimentos.jsonl"),
            "FABRICA_VAGAS_DIR": str(self.root / "vagas"),
            "FABRICA_MEM_MIN_GB": "0",
            "FABRICA_DESEMPENHO_DIR": str(self.root / "desempenho"),
            "CLAUDE_CODE_SESSION_ID": "sessao-de-teste",
            "ORCA_CLI_COMMAND": "/nao/existe",
            "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
            "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t",
        }
        self.estimada()
        self.git("init", "-q")

    def estimada(self):
        """Sem estimativa de sessão o fundo não começa; a desta sessão de teste nunca chega ao previsto."""
        d = Path(self.env["FABRICA_DESEMPENHO_DIR"])
        d.mkdir(parents=True, exist_ok=True)
        with (d / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1, "hora": "2026-01-01T00:00:00Z",
                                "previsto_min": 10**7, "teto_min": 2 * 10**7,
                                "sessao": "sessao-de-teste", "orca": ""}) + "\n")

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.d, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self, nome, texto):
        Path(self.d, nome).parent.mkdir(parents=True, exist_ok=True)
        Path(self.d, nome).write_text(texto)
        self.git("add", nome)
        self.git("commit", "-q", "--allow-empty", "-m", nome)

    def folha(self, *a):
        return subprocess.run([sys.executable, FOLHA, *a], cwd=self.d, env=self.env,
                              capture_output=True, text=True, timeout=90)

    def falso(self, nome, corpo):
        p = Path(self.fake, nome)
        p.write_text("#!/bin/sh\n" + corpo)
        p.chmod(0o755)

    def estado(self):
        return Path(self.d, ".git/folha", "s.json")  # o slug de TASK

    def relogio(self, arq, sobra_s):
        """Teto que ainda sobra: a folha S (teto de 40 min) começou o que falta para gastar sobra_s."""
        e = json.loads(arq.read_text())
        e["inicio"] = (datetime.datetime.now().astimezone() - datetime.timedelta(seconds=2 * 20 * 60 - sobra_s)).isoformat()
        arq.write_text(json.dumps(e))

    def arquivo_que_sumiu(self):
        """Um *.json que o glob lista e a leitura não acha: o fim de outra folha o apagou no meio."""
        Path(self.d, ".git/folha").mkdir(parents=True, exist_ok=True)
        os.symlink("nada.json", Path(self.d, ".git/folha/rodape.json"))

    def espera_ate(self, chave, segundos=15):
        fim = time.monotonic() + segundos
        while chave not in json.loads(self.estado().read_text()):
            self.assertLess(time.monotonic(), fim, f"'{chave}' nunca apareceu no estado da folha")
            time.sleep(0.2)


class Aceite(Base):
    def prepara(self, sobra_s, aceite_s, logs=(), outra_s=None):
        """Folha S com sobra_s de teto; o taskspec accept leva aceite_s e fica verde.
        logs: duração (s) do Exit Check de cada registro do laço (cvg/loop/<tarefa>/attempts/NNN.log).
        outra_s: teto que ainda sobra de outra folha desta mesma pasta."""
        self.commit(".gitignore", "cvg/loop/\n")  # o registro do laço é local, como no projeto: não suja a árvore
        self.commit(f"cvg/tasks/{TASK}.md", SPEC)
        r = self.folha("inicio", f"cvg/tasks/{TASK}.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.relogio(self.estado(), sobra_s)
        regra_atraso = "Registre a duração medida antes de retomar o aceite"
        self.commit("skills/prazo/SKILL.md", f"# Prazo fixture\n\n{regra_atraso}\n")
        licao = self.folha("licao", f"cvg/tasks/{TASK}.md", "--causa", "parada",
                          "--regra", regra_atraso, "--onde", "skills/prazo/SKILL.md")
        self.assertEqual(licao.returncode, 0, licao.stdout + licao.stderr)
        for n, s in enumerate(logs, 1):
            log = self.d / "cvg/loop" / TASK / "attempts" / f"{n:03d}.log"
            log.parent.mkdir(parents=True, exist_ok=True)
            log.write_text(f"[pass] eval_1 ({s}s)\nExit Check: pass ({s}s)\n")
        if outra_s is not None:
            outra = self.d / ".git/folha/outra.json"
            outra.write_text(json.dumps({"task": "outra", "raiz": str(self.d.resolve()), "size": "S",
                                         "inicio": datetime.datetime.now().astimezone().isoformat(),
                                         "vereditos": []}))
            self.relogio(outra, outra_s)
        self.commit("cvg/tasks/_state.yaml", "fila\n")
        base = self.git("rev-parse", "HEAD")
        self.commit("code.txt", "codigo\n")
        self.falso("taskspec", 'echo "$1 $*" >> $CHAMADAS\n'
                   '[ "$1" = handoff ] && { echo h > "$6"; exit 0; }\n'
                   'sleep "$ACEITE_S"\necho ACCEPTED=1\n')
        self.env["ACEITE_S"] = str(aceite_s)
        return base

    def aceita(self, base):
        return self.folha("aceite", f"cvg/tasks/{TASK}.md", "--base", base, "--espera", "60")

    def test_verde_depois_do_teto_da_folha_passa_no_prazo(self):
        base = self.prepara(sobra_s=3, aceite_s=5, logs=[4])
        r = self.aceita(base)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACEITE=OK", r.stdout)

    def test_sem_registro_do_teste_usa_o_piso(self):
        base = self.prepara(sobra_s=3, aceite_s=5)
        r = self.aceita(base)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACEITE=OK", r.stdout)

    def test_vale_o_maior_registro_do_teste(self):
        base = self.prepara(sobra_s=3, aceite_s=5, logs=[1, 4])
        r = self.aceita(base)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACEITE=OK", r.stdout)

    def test_outra_folha_nao_corta_o_aceite(self):
        base = self.prepara(sobra_s=600, aceite_s=5, outra_s=3)
        r = self.aceita(base)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACEITE=OK", r.stdout)

    def test_passou_do_prazo_morre(self):
        base = self.prepara(sobra_s=3, aceite_s=30, logs=[1])  # prazo: max(3 s, 3 x 1 s) = 3 s
        inicio = time.monotonic()
        r = self.aceita(base)
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("ACEITE=OK", r.stdout)
        self.assertLess(time.monotonic() - inicio, 25)


class Vaga(Base):
    def test_morte_na_fila_conta_a_espera(self):
        self.commit(f"cvg/tasks/{TASK}.md", SPEC)
        r = self.folha("inicio", f"cvg/tasks/{TASK}.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.commit("code.txt", "x\n")
        self.env["FABRICA_VAGAS"] = "1"
        travas = Path(self.env["FABRICA_VAGAS_DIR"])
        travas.mkdir(parents=True, exist_ok=True)
        with open(travas / "maquina-1", "a+") as ocupada:
            fcntl.flock(ocupada, fcntl.LOCK_EX)  # a única vaga da máquina está com outro processo
            r = self.folha("fundo", "fila", "--espera", "1", "--", "sleep", "3")
            self.assertEqual(r.returncode, 75, r.stdout + r.stderr)
            self.espera_ate("esperando")
            time.sleep(6)
            os.kill(json.loads(self.estado().read_text())["esperando"]["pid"], signal.SIGKILL)
            time.sleep(0.5)
            r = self.folha("fim", f"cvg/tasks/{TASK}.md")
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        linha = json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])
        self.assertGreaterEqual(linha["espera_vaga_s"], 4, linha)


class Sumico(Aceite):
    """Terceiro defeito: arquivo que some no meio da leitura é folha que terminou, e tem de ser pulado."""
    test_verde_depois_do_teto_da_folha_passa_no_prazo = test_sem_registro_do_teste_usa_o_piso = None
    test_vale_o_maior_registro_do_teste = test_outra_folha_nao_corta_o_aceite = test_passou_do_prazo_morre = None

    def test_aceite_pula_o_arquivo_que_sumiu(self):
        base = self.prepara(sobra_s=600, aceite_s=5)
        self.arquivo_que_sumiu()
        r = self.aceita(base)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACEITE=OK", r.stdout)
        self.assertNotIn("Traceback", r.stdout + r.stderr)

    def test_fundo_pula_o_arquivo_que_sumiu(self):
        self.commit(f"cvg/tasks/{TASK}.md", SPEC)
        r = self.folha("inicio", f"cvg/tasks/{TASK}.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.arquivo_que_sumiu()
        self.commit("code.txt", "x\n")
        r = self.folha("fundo", "fila", "--espera", "20", "--", "true")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stdout + r.stderr)

    def test_vaga_pula_o_arquivo_que_sumiu(self):
        self.commit("code.txt", "x\n")
        self.arquivo_que_sumiu()
        self.env["FABRICA_VAGAS"] = "1"
        travas = Path(self.env["FABRICA_VAGAS_DIR"])
        travas.mkdir(parents=True, exist_ok=True)
        ocupada = open(travas / "maquina-1", "a+")
        fcntl.flock(ocupada, fcntl.LOCK_EX)  # a única vaga está com outro processo: o vaga.py espera e lê as folhas
        try:
            p = subprocess.Popen([sys.executable, VAGA, "--sem-vaga", str(self.root / "sem-vaga"), "--", "true"],
                                 cwd=self.d, env=self.env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            time.sleep(1.5)
            ocupada.close()  # solta a vaga
            saida, _ = p.communicate(timeout=30)
        finally:
            ocupada.close()
        self.assertEqual(p.returncode, 0, saida)
        self.assertNotIn("Traceback", saida)


if __name__ == "__main__":
    unittest.main()
