#!/usr/bin/env python3
"""Fila por chegada nas vagas: quem chegou primeiro entra primeiro, entre os que podem entrar agora.

Hermético: travas, memória, saída e registro das rodadas são arquivos de uma pasta temporária (TMPDIR).
Só mata os processos que esta suíte criou, pelo PID do grupo de cada rodada."""
import fcntl, hashlib, os, shutil, signal, subprocess, sys, tempfile, time, unittest
from pathlib import Path

VAGA = Path(__file__).resolve().parent / "vaga.py"
ESPERA = 5  # s: prazo para algo que deve acontecer; a suíte inteira fica abaixo de 60 s


def espera_solta(t, nome):
    return f"while [ ! -e {t}/{nome}.solta ]; do sleep 0.05; done"


class Fila(unittest.TestCase):
    def setUp(self):
        self.t = Path(tempfile.mkdtemp(prefix="fila-"))
        self.rodadas = {}
        self.addCleanup(shutil.rmtree, self.t, True)
        self.addCleanup(self.encerra_sobras)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(("FABRICA_", "CVG_"))}
        self.env.update(
            TMPDIR=str(self.t),
            FABRICA_VAGAS_DIR=str(self.t / "vagas"),
            FABRICA_AGORA_DIR=str(self.t / "agora"),  # F62: registro do passo em pasta própria
            FABRICA_MEMINFO=str(self.t / "meminfo"),
            FABRICA_VAGAS="2",
            FABRICA_VAGA_ESPERA_S="60",
            CVG_NASCIMENTOS=str(self.t / "nascimentos.jsonl"),
        )
        (self.t / "meminfo").write_text("MemTotal: 16000000 kB\nMemAvailable: 16777216 kB\n")

    def encerra_sobras(self):
        for p in self.rodadas.values():
            if p.poll() is None:
                try:
                    os.killpg(p.pid, signal.SIGKILL)  # grupo próprio de cada rodada desta suíte
                except OSError:
                    pass
                p.wait()

    # projetos: repositórios novos dentro da pasta temporária (cada um é um projeto)

    def repo(self, nome):
        d = self.t / nome
        d.mkdir()
        git = ["git", "-C", str(d), "-c", "user.name=fila", "-c", "user.email=fila@teste"]
        subprocess.run([*git, "init", "-q"], check=True, capture_output=True, env=self.env)
        subprocess.run([*git, "commit", "-q", "--allow-empty", "-m", "a"], check=True, capture_output=True, env=self.env)
        return d

    def arvore(self, de, nome):
        """Worktree do mesmo repositório: o mesmo projeto."""
        d = self.t / nome
        subprocess.run(["git", "-C", str(de), "worktree", "add", "-q", "--detach", str(d)],
                       check=True, capture_output=True, env=self.env)
        return d

    # rodadas

    def sobe(self, nome, cwd, limite=None, trava=None, casca=None):
        """Uma rodada que pede vaga. Ao entrar grava `<nome>.comecou` e espera `<nome>.solta`. Saída em `<nome>.out`."""
        env = dict(self.env)
        if limite is not None:
            env["FABRICA_VAGAS_PROJETO"] = str(limite)
        extra = ["--trava", str(trava)] if trava else []
        if casca is None:
            casca = f": > {self.t}/{nome}.comecou; {espera_solta(self.t, nome)}"
        with open(self.t / f"{nome}.out", "w") as saida:
            p = subprocess.Popen(
                [sys.executable, str(VAGA), "--sem-vaga", str(self.t / f"{nome}.marca"), *extra, "--", "sh", "-c", casca],
                cwd=cwd, env=env, stdout=saida, stderr=subprocess.STDOUT, start_new_session=True)
        self.rodadas[nome] = p
        return p

    def saida(self, nome):
        return (self.t / f"{nome}.out").read_text()

    def ultima_fila(self, nome):
        linhas = [l for l in self.saida(nome).splitlines() if l.startswith("ESPERANDO VAGA")]
        return linhas[-1] if linhas else ""

    def espera(self, cond, limite=ESPERA, passo=0.05):
        fim = time.monotonic() + limite
        while not cond():
            if time.monotonic() >= fim:
                return False
            time.sleep(passo)
        return True

    def entrou(self, nome, limite=ESPERA):
        return self.espera(lambda: (self.t / f"{nome}.comecou").exists(), limite)

    def na_fila(self, nome):
        self.assertTrue(self.espera(lambda: "ESPERANDO VAGA" in self.saida(nome)),
                        f"{nome} não disse que espera:\n{self.saida(nome)}")

    def solta(self, nome):
        (self.t / f"{nome}.solta").touch()

    def encerra(self, *nomes):
        for n in nomes:
            self.solta(n)
        for n in nomes:
            self.rodadas[n].wait(2 * ESPERA)

    def disputa(self, k, h1, h2, a, lim_a, b, lim_b, lim_h):
        """A máquina cheia (2 de 2). A chega antes de B; uma vaga abre: entra A, B continua de fora."""
        self.sobe(f"h1-{k}", h1, lim_h)
        self.sobe(f"h2-{k}", h2, lim_h)
        self.assertTrue(self.entrou(f"h1-{k}") and self.entrou(f"h2-{k}"), "a máquina não encheu")
        self.sobe(f"a-{k}", a, lim_a)
        self.na_fila(f"a-{k}")
        self.sobe(f"b-{k}", b, lim_b)
        self.assertTrue(self.espera(lambda: "ESPERANDO VAGA" in self.saida(f"b-{k}"), passo=0.002),
                        f"b não disse que espera:\n{self.saida(f'b-{k}')}")
        # a versão sem fila tenta a cada 0,2 s, sem ordem: solta quase na hora da próxima tentativa de b,
        # assim a rodada que chegou depois costuma pegar a vaga (a fila tem de manter a ordem de chegada)
        time.sleep(0.19)
        self.solta(f"h1-{k}")
        self.assertTrue(self.entrou(f"a-{k}"), f"a não entrou quando abriu uma vaga:\n{self.saida(f'a-{k}')}")
        self.assertFalse(self.entrou(f"b-{k}", 1.0), "b entrou na frente de quem chegou antes")
        self.encerra(*[f"{n}-{k}" for n in ("h1", "h2", "a", "b")])

    # quem chegou primeiro

    def test_quem_chegou_primeiro_entra_primeiro_com_limites_diferentes(self):
        """Mesmo projeto: A (limite 2) chega antes de B (limite 3). Abre uma vaga do projeto: entra A."""
        for k in range(4):
            with self.subTest(rodada=k):
                p = self.repo(f"p{k}")
                arv = self.arvore(p, f"arv{k}")
                self.disputa(k, p, arv, p, 2, arv, 3, lim_h=2)

    def test_quem_chegou_primeiro_entra_primeiro_entre_projetos(self):
        for k in range(4):
            with self.subTest(rodada=k):
                self.disputa(k, self.repo(f"h1-{k}"), self.repo(f"h2-{k}"), self.repo(f"a{k}"), 1,
                             self.repo(f"b{k}"), 1, lim_h=1)

    # o que a linha diz

    def test_linha_diz_o_lugar_na_fila_e_ha_quanto_espera_o_primeiro(self):
        self.env["FABRICA_VAGAS"] = "1"
        self.sobe("h", self.repo("h"))
        self.assertTrue(self.entrou("h"))
        self.sobe("a", self.repo("a"))
        self.na_fila("a")
        self.sobe("b", self.repo("b"))
        self.na_fila("b")
        self.assertTrue(self.espera(lambda: "lugar 1 de 2" in self.ultima_fila("a")),
                        f"a não viu que entrou alguém atrás:\n{self.saida('a')}")
        self.assertTrue(self.espera(lambda: "lugar 2 de 2" in self.ultima_fila("b")), self.saida("b"))
        self.assertRegex(self.ultima_fila("b"), r"o 1º espera há \d+ s")
        self.encerra("h", "a", "b")

    # quem não pode entrar agora não segura os outros

    def test_quem_espera_a_trava_de_fora_nao_segura_a_fila(self):
        self.env["FABRICA_VAGAS"] = "1"
        self.sobe("h", self.repo("h"))
        self.assertTrue(self.entrou("h"))
        arq = self.t / "telas.lock"
        trava = arq.open("w")
        fcntl.flock(trava, fcntl.LOCK_EX)
        self.addCleanup(trava.close)
        self.sobe("t", self.repo("t"), trava=arq)
        self.na_fila("t")
        self.assertIn(str(arq), self.saida("t"))
        self.sobe("a", self.repo("a"))
        self.na_fila("a")
        self.solta("h")
        self.assertTrue(self.entrou("a"), "a ficou atrás de quem espera a trava de fora")
        trava.close()
        self.encerra("h", "a", "t")

    def test_projeto_cheio_nao_segura_quem_pode_entrar(self):
        self.env["FABRICA_VAGAS"] = "3"
        p = self.repo("p")
        arv = self.arvore(p, "arv")
        self.sobe("h1", p, 2)
        self.sobe("h2", arv, 2)
        self.assertTrue(self.entrou("h1") and self.entrou("h2"))
        self.sobe("a", arv, 2)
        self.na_fila("a")
        self.assertIn("o projeto já tem 2 rodadas", self.ultima_fila("a"))
        self.sobe("b", self.repo("b"), 2)
        self.assertTrue(self.entrou("b"), "o projeto cheio segurou quem pode entrar agora")
        self.encerra("h1", "h2", "a", "b")

    # processo morto sai da fila sozinho

    def test_processo_morto_sai_da_fila(self):
        self.env["FABRICA_VAGAS"] = "1"
        self.sobe("h", self.repo("h"))
        self.assertTrue(self.entrou("h"))
        a = self.sobe("a", self.repo("a"))
        self.na_fila("a")
        self.sobe("b", self.repo("b"))
        self.na_fila("b")
        os.kill(a.pid, signal.SIGKILL)  # só o processo de espera desta suíte
        a.wait(2 * ESPERA)
        self.assertTrue(self.espera(lambda: "lugar 1 de 1" in self.ultima_fila("b")),
                        f"a morta continuou contando na fila:\n{self.saida('b')}")
        self.solta("h")
        self.assertTrue(self.entrou("b"), "a fila travou depois de um processo morto")
        self.encerra("h", "b")

    # compatibilidade

    def test_rodada_da_versao_antiga_conta_no_mesmo_lugar(self):
        """Travas com os nomes de antes (projeto-<sha>, maquina-N) seguram vaga como antes."""
        self.env["FABRICA_VAGAS"] = "1"
        p = self.repo("p")
        vagas = self.t / "vagas"
        vagas.mkdir()
        sha = hashlib.sha1(str((p / ".git").resolve()).encode()).hexdigest()[:16]
        velhas = []
        for nome in (f"projeto-{sha}", "maquina-1"):
            f = (vagas / nome).open("a+")
            fcntl.flock(f, fcntl.LOCK_EX)
            velhas.append(f)
            self.addCleanup(f.close)
        self.sobe("a", p)
        self.na_fila("a")
        self.assertIn("o projeto já tem uma rodada", self.ultima_fila("a"))
        for f in velhas:
            f.close()
        self.assertTrue(self.entrou("a"), "a rodada da versão antiga não soltou o lugar")
        self.assertTrue((vagas / f"projeto-{sha}").exists(), "o nome do arquivo de vaga mudou")
        self.encerra("a")

    def test_rodada_herdada_entra_sem_esperar_a_fila(self):
        self.env["FABRICA_VAGAS"] = "1"
        t = self.t
        dentro = (f": > {t}/h.comecou; {sys.executable} {VAGA} --sem-vaga {t}/dentro.marca "
                  f"-- sh -c 'echo HERDOU > {t}/dentro'; {espera_solta(t, 'h')}")
        self.sobe("h", self.repo("h"), casca=dentro)
        self.assertTrue(self.entrou("h"))
        self.sobe("a", self.repo("a"))
        self.na_fila("a")
        self.assertTrue(self.espera(lambda: (t / "dentro").exists()), "a rodada herdada ficou esperando a fila")
        self.assertEqual((t / "dentro").read_text().strip(), "HERDOU")
        self.encerra("h", "a")


if __name__ == "__main__":
    unittest.main()
