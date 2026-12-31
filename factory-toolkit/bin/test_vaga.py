#!/usr/bin/env python3
"""Vagas da máquina: no máximo 8 rodadas pesadas, 8 por projeto, e nenhuma nova com pouca memória.

Hermético: travas e memória são arquivos da pasta temporária (FABRICA_VAGAS_DIR, FABRICA_MEMINFO)."""
import datetime, fcntl, json, os, shutil, signal, subprocess, sys, time, unittest
from pathlib import Path
import hashlib
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_folha  # noqa: E402 (o módulo, não as classes: importadas, os testes delas rodariam aqui de novo)
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

SEM_VAGA = 69


class Vagas(test_folha.Base):
    def setUp(self):
        super().setUp()
        self.commit("a", "1")
        self.falso("systemd-run", "exit 1\n")  # sem o grupo de memória: aqui só as vagas
        self.memoria(16)
        self.env["FABRICA_MEMINFO"] = f"{self.t.name}/meminfo"
        del self.env["FABRICA_MEM_MIN_GB"]  # aqui o mínimo de verdade (4 GB) vale, sobre o meminfo falso
        self.projetos = [self.d]
        self.addCleanup(self.encerra)
        self.env.pop("FABRICA_VAGAS_PROJETO", None)  # o número de quem roda a suíte não entra nos testes
        self.env.pop("FABRICA_VAGAS", None)
        self.env["FABRICA_AGORA_DIR"] = f"{self.t.name}/agora"  # F62: registro do passo em pasta própria

    def memoria(self, gb):
        Path(self.t.name, "meminfo").write_text(f"MemTotal: 16000000 kB\nMemAvailable: {int(gb * 1048576)} kB\n")

    def projeto(self, n):
        """Outro repositório: outra vaga de projeto."""
        d = Path(self.t.name, f"projeto{n}")
        subprocess.run(["git", "clone", "-q", str(self.d), str(d)], env=self.env, check=True, capture_output=True)
        self.projetos.append(d)
        return d

    def fundo(self, nome, casca, cwd=None, espera="0.2", extra=()):
        return subprocess.run([sys.executable, test_folha.FOLHA, "fundo", nome, "--espera", espera, *extra, "--", "sh", "-c", casca],
                              cwd=cwd or self.d, env=self.env, capture_output=True, text=True, timeout=60)

    def segura(self, nome, cwd=None):
        """Comando que avisa que começou e espera ser solto."""
        t = self.t.name
        return f": > {t}/{nome}.comecou; while [ ! -e {t}/{nome}.solta ]; do sleep 0.05; done", nome, cwd

    def inicia(self, nome, cwd=None, extra=()):
        casca = self.segura(nome)[0]
        r = self.fundo(nome, casca, cwd, extra=extra)
        self.assertEqual(r.returncode, 75, r.stdout + r.stderr)
        return casca

    def comecou(self, nome, limite=10):
        fim = time.monotonic() + limite
        while time.monotonic() < fim:
            if Path(self.t.name, f"{nome}.comecou").exists():
                return True
            time.sleep(0.05)
        return False

    def solta(self, nome):
        Path(self.t.name, f"{nome}.solta").touch()

    def pid_de(self, nome, cwd=None):
        pasta, = Path(cwd or self.d, ".git/folha").glob(f"{nome}-*")
        return int((pasta / "pid").read_text())

    def encerra(self):
        for projeto in self.projetos:
            for arq in projeto.glob(".git/folha/*/pid"):
                if not (arq.parent / "rc").exists():
                    try:
                        os.killpg(int(arq.read_text()), signal.SIGKILL)
                    except (OSError, ValueError):
                        pass

    def tres_ocupadas(self):
        self.env["FABRICA_VAGAS"] = "3"
        for n in (1, 2, 3):
            self.inicia(f"r{n}", self.projeto(n))
            self.assertTrue(self.comecou(f"r{n}"), f"r{n} não começou")

    def test_a_quarta_espera_e_entra_quando_uma_sai(self):
        self.tres_ocupadas()
        casca = self.inicia("r4")
        self.assertFalse(self.comecou("r4", 1.5), "a 4ª rodada entrou sem vaga")
        r = self.fundo("r4", casca)
        linha = [l for l in r.stdout.splitlines() if l.startswith("ESPERANDO VAGA")]
        self.assertTrue(linha, r.stdout)
        self.assertIn("3 de 3 rodando", linha[-1])
        for p in self.projetos[1:]:
            self.assertIn(str(p.resolve()), linha[-1])
        self.solta("r1")
        self.assertTrue(self.comecou("r4"), "não entrou depois de uma sair")

    def test_processo_morto_libera_a_vaga(self):
        self.tres_ocupadas()
        self.inicia("r4")
        os.killpg(self.pid_de("r1", self.projetos[1]), signal.SIGKILL)
        self.assertTrue(self.comecou("r4"), "o processo morto não soltou a vaga")

    def test_um_por_projeto(self):
        self.env["FABRICA_VAGAS_PROJETO"] = "1"
        self.inicia("tsc")
        self.assertTrue(self.comecou("tsc"))
        outra = Path(self.t.name, "arvore")  # worktree do mesmo repositório é o mesmo projeto
        self.git("worktree", "add", "-q", "--detach", str(outra))
        self.inicia("build", outra)
        self.assertFalse(self.comecou("build", 1.5), "duas rodadas pesadas no mesmo projeto")
        r = self.fundo("build", self.segura("build")[0], outra)
        self.assertIn("projeto", r.stdout)
        self.assertIn(str(self.d.resolve()), r.stdout)
        self.solta("tsc")
        self.assertTrue(self.comecou("build"))

    def test_rodada_dentro_de_outra_herda_a_vaga(self):
        self.env["FABRICA_VAGAS"] = "1"
        dentro = f'"{sys.executable}" "{test_folha.FOLHA}" fundo dentro --espera 10 -- sh -c "echo HERDOU"'
        r = self.fundo("fora", dentro, espera="20")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("HERDOU", r.stdout)
        self.assertNotIn("ESPERANDO VAGA", r.stdout)

    def test_marca_de_vaga_que_nao_e_de_um_ancestral_nao_vale(self):
        self.env["FABRICA_VAGAS"] = "1"
        self.inicia("r1", self.projeto(1))
        self.assertTrue(self.comecou("r1"))
        self.env["FABRICA_VAGA"] = str(self.pid_de("r1", self.projetos[1]))  # viva, mas não é mãe desta rodada
        self.inicia("r2")
        self.assertFalse(self.comecou("r2", 1.5), "uma marca solta no ambiente pulou a fila")

    def test_pouca_memoria_espera(self):
        self.memoria(1)
        casca = self.inicia("r1")
        self.assertFalse(self.comecou("r1", 1.5), "começou com 1 GB disponível")
        r = self.fundo("r1", casca)
        self.assertRegex(r.stdout, r"ESPERANDO VAGA.*mem[óo]ria")
        self.memoria(8)
        self.assertTrue(self.comecou("r1"))

    def test_espera_longa_sai_sem_vaga_e_pode_ser_repetida(self):
        self.env["FABRICA_VAGAS"] = "1"
        self.inicia("r1", self.projeto(1))
        self.assertTrue(self.comecou("r1"))
        self.env["FABRICA_VAGA_ESPERA_S"] = "1"
        r = self.fundo("r2", "echo RODOU; exit 3", espera="20")
        self.assertEqual(r.returncode, SEM_VAGA, r.stdout + r.stderr)
        self.assertIn("SEM_VAGA", r.stdout)
        self.assertNotIn("RODOU", r.stdout)
        self.solta("r1")
        del self.env["FABRICA_VAGA_ESPERA_S"]
        r = self.fundo("r2", "echo RODOU; exit 3", espera="20")  # sem --de-novo: sem vaga não é resultado
        self.assertEqual(r.returncode, 3, r.stdout + r.stderr)
        self.assertIn("RODOU", r.stdout)
        self.assertNotIn("SEM_VAGA", r.stdout)

    def test_rodada_leve_nao_ocupa_nem_espera_vaga(self):
        self.tres_ocupadas()
        r = self.fundo("leve", "echo OK", espera="20", extra=("--leve",))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.inicia("l2", extra=("--leve",))
        self.assertTrue(self.comecou("l2"))
        self.solta("r1")
        self.inicia("r4", self.projeto(4))
        self.assertTrue(self.comecou("r4"), "a rodada leve ocupou vaga")

    def trava_externa(self):
        arq = Path(self.t.name, "telas.lock")
        f = arq.open("w")
        fcntl.flock(f, fcntl.LOCK_EX)
        self.addCleanup(f.close)
        return arq, f

    def test_esperar_trava_externa_nao_segura_vaga(self):
        self.env["FABRICA_VAGAS"] = "1"
        arq, f = self.trava_externa()
        casca = self.inicia("telas", extra=("--trava", str(arq)))
        self.assertFalse(self.comecou("telas", 1.0))
        r = self.fundo("telas", casca, extra=("--trava", str(arq)))
        self.assertIn("ESPERANDO VAGA: trava", r.stdout)
        self.assertIn(str(arq), r.stdout)
        self.inicia("outra", self.projeto(1))
        self.assertTrue(self.comecou("outra"), "a espera pela trava externa segurou a única vaga")
        self.solta("outra")
        f.close()
        self.assertTrue(self.comecou("telas"), "não entrou depois de a trava soltar")

    def test_a_trava_externa_fica_presa_enquanto_o_comando_roda(self):
        arq = Path(self.t.name, "telas.lock")
        self.inicia("telas", extra=("--trava", str(arq)))
        self.assertTrue(self.comecou("telas"))
        with arq.open("a") as f:
            self.assertRaises(BlockingIOError, fcntl.flock, f, fcntl.LOCK_EX | fcntl.LOCK_NB)

    def test_rodada_herdada_tambem_pega_a_trava_externa(self):
        arq, f = self.trava_externa()
        self.env["FABRICA_VAGA_ESPERA_S"] = "1"
        dentro = f'"{sys.executable}" "{test_folha.FOLHA}" fundo dentro --espera 10 --trava "{arq}" -- sh -c "echo FURROU"'
        r = self.fundo("fora", dentro, espera="20")
        self.assertEqual(r.returncode, SEM_VAGA, r.stdout + r.stderr)
        self.assertNotIn("FURROU", r.stdout.replace('echo FURROU', ''))

    def test_leve_e_trava_nao_andam_juntos(self):
        r = self.fundo("x", "true", extra=("--leve", "--trava", f"{self.t.name}/l"))
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)

    def folha(self, minutos, **mais):
        """Folha S deste worktree (estimativa 20, limite duro 40) que começou há `minutos`."""
        self.commit("cvg/tasks/T-20261213-x.md", test_folha.BOM)
        r = self.run_folha("inicio", "cvg/tasks/T-20261213-x.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        arq = self.d / ".git/folha/x.json"
        e = json.loads(arq.read_text())
        e["inicio"] = (datetime.datetime.fromisoformat(e["inicio"]) - datetime.timedelta(minutes=minutos)).isoformat()
        e.update(mais)
        arq.write_text(json.dumps(e))
        return arq

    def progresso(self):
        return self.run_folha("progresso", "cvg/tasks/T-20261213-x.md")

    def test_tempo_de_espera_nao_conta_no_teto(self):
        self.folha(70, espera_vaga_s=3600)
        r = self.progresso()
        self.assertEqual(r.returncode, 0, r.stdout)
        self.assertNotIn("PARAR", r.stdout)

    def test_espera_em_curso_nao_conta_e_a_de_processo_morto_nao_vale(self):
        desde = (datetime.datetime.now().astimezone() - datetime.timedelta(minutes=60)).isoformat()
        arq = self.folha(70, esperando={"desde": desde, "pid": os.getpid()})
        self.assertNotIn("PARAR", self.progresso().stdout)
        morto = subprocess.Popen(["true"])
        morto.wait()
        e = json.loads(arq.read_text())
        e["esperando"]["pid"] = morto.pid
        arq.write_text(json.dumps(e))
        self.assertIn("PARAR", self.progresso().stdout)

    def test_esperar_nao_gasta_o_limite_do_comando_e_vai_para_o_medidor(self):
        self.env["FABRICA_VAGAS"] = "1"
        self.inicia("r1", self.projeto(1))
        self.assertTrue(self.comecou("r1"))
        regra = "Registre o atraso medido antes de encerrar a folha."
        self.commit("skills/teste/SKILL.md", f"# Skill fixture\n\n{regra}\n")
        arq = self.folha(40 - 8 / 60)  # faltam 8 s para o limite duro
        casca = f"sleep 2; echo OK > {self.t.name}/ok"
        self.assertEqual(self.fundo("r2", casca).returncode, 75)
        time.sleep(10)  # mais que o que faltava
        licao = self.run_folha("licao", "cvg/tasks/T-20261213-x.md", "--causa", "parada",
                               "--regra", regra, "--onde", "teste")
        self.assertEqual(licao.returncode, 0, licao.stdout + licao.stderr)
        self.assertIn("LIÇÃO: evento atraso", licao.stdout)
        r = self.fundo("r2", casca)
        self.assertEqual(r.returncode, 75, r.stdout + r.stderr)
        self.solta("r1")
        r = self.fundo("r2", casca, espera="20")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertTrue(Path(self.t.name, "ok").exists())
        espera = json.loads(arq.read_text())["espera_vaga_s"]
        self.assertGreaterEqual(espera, 9)
        r = self.run_folha("fim", "cvg/tasks/T-20261213-x.md", "--notas", "t")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        linha = json.loads((self.d / "factory/runs.jsonl").read_text().splitlines()[-1])
        self.assertGreaterEqual(linha["espera_vaga_s"], 9)
        self.assertLess(linha["ciclo_s"], 40 * 60 + 5)

    # FABRICA_VAGAS_PROJETO: quantas rodadas pesadas do mesmo projeto correm juntas

    def arvore(self, n):
        """Outro worktree do mesmo repositório: o mesmo projeto. No fim, mata o que sobrou em qualquer pasta."""
        d = Path(self.t.name, f"arvore{n}")
        self.git("worktree", "add", "-q", "--detach", str(d))
        self.addCleanup(self.mata_tudo)
        return d

    def mata_tudo(self):
        for arq in Path(self.t.name).rglob("pid"):
            if not (arq.parent / "rc").exists():
                try:
                    os.killpg(int(arq.read_text()), signal.SIGKILL)
                except (OSError, ValueError):
                    pass

    def entra(self, nome, cwd=None):
        casca = self.inicia(nome, cwd)
        self.assertTrue(self.comecou(nome), f"{nome} não entrou")
        return casca

    def fica_de_fora(self, nome, cwd=None):
        """Começa uma rodada que tem de esperar; devolve a última linha de espera."""
        casca = self.inicia(nome, cwd)
        self.assertFalse(self.comecou(nome, 1.5), f"{nome} entrou sem lugar")
        linhas = [l for l in self.fundo(nome, casca, cwd).stdout.splitlines() if l.startswith("ESPERANDO VAGA")]
        self.assertTrue(linhas, "esperou sem dizer")
        return linhas[-1]

    def lugares_presos(self):
        """Quantos lugares deste projeto estão travados agora."""
        nome = "projeto-" + hashlib.sha1(str((self.d / ".git").resolve()).encode()).hexdigest()[:16]
        presos = 0
        for arq in Path(self.env["FABRICA_VAGAS_DIR"]).glob(nome + "*"):
            with arq.open("a") as f:
                try:
                    fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                except BlockingIOError:
                    presos += 1
        return presos

    def direto(self, valor, total="3"):
        """vaga.vagas() no próprio processo: pede lugar até ser recusado. Devolve (quantas entraram, motivo, pastas)."""
        import vaga
        travas = Path(self.t.name, "direto")
        travas.mkdir(exist_ok=True)
        amb = {"FABRICA_MEMINFO": self.env["FABRICA_MEMINFO"], "FABRICA_MEM_MIN_GB": "4"}
        if total is not None:
            amb["FABRICA_VAGAS"] = total
        if valor is not None:
            amb["FABRICA_VAGAS_PROJETO"] = valor
        presas = []
        with mock.patch.dict(os.environ, amb):
            if valor is None:
                os.environ.pop("FABRICA_VAGAS_PROJETO", None)
            if total is None:
                os.environ.pop("FABRICA_VAGAS", None)
            try:
                for n in range(9):
                    pegas, porque = vaga.vagas(travas, "p", f"/pasta{n}")
                    if not pegas:
                        return n, porque[0], porque[1]
                    presas += pegas
                self.fail("nunca recusou")
            finally:
                for f in presas:
                    f.close()

    def test_com_dois_a_segunda_entra_e_a_terceira_espera(self):
        self.env["FABRICA_VAGAS_PROJETO"] = "2"
        a, b = self.arvore(1), self.arvore(2)
        self.entra("r1")
        self.entra("r2", a)
        linha = self.fica_de_fora("r3", b)
        self.assertIn("o projeto já tem 2 rodadas", linha)
        self.assertIn(str(self.d.resolve()), linha)
        self.assertIn(str(a.resolve()), linha)
        self.solta("r1")
        self.assertTrue(self.comecou("r3"), "não entrou depois de uma sair")

    def test_sem_variaveis_a_oitava_entra_e_a_nona_espera(self):
        n, motivo, pastas = self.direto(None, total=None)
        self.assertEqual(n, 8, "as vagas padrão não são 8")
        self.assertEqual(motivo, "o projeto já tem 8 rodadas")
        self.assertEqual(len(pastas), 8)

    def test_vazio_e_sem_numero_valem_oito_limitado_pela_maquina(self):
        for valor in (None, ""):
            for total, esperado in (("8", 8), ("3", 3)):
                with self.subTest(valor=valor, total=total):
                    n, motivo, _ = self.direto(valor, total=total)
                    self.assertEqual((n, motivo), (esperado, f"o projeto já tem {esperado} rodadas"))

    def test_numero_ruim_vale_um(self):
        for valor in ("0", "-1", "dois", "1.5"):
            with self.subTest(valor=valor):
                self.assertEqual(self.direto(valor), (1, "o projeto já tem uma rodada", ["/pasta0"]))

    def test_acima_das_vagas_da_maquina_vale_o_da_maquina(self):
        self.assertEqual(self.direto("5", total="2"), (2, "o projeto já tem 2 rodadas", ["/pasta0", "/pasta1"]))

    def test_maquina_cheia_nao_segura_lugar_do_projeto(self):
        self.env["FABRICA_VAGAS_PROJETO"] = "2"
        a = self.arvore(1)
        self.tres_ocupadas()
        self.assertIn("3 de 3 rodando", self.fica_de_fora("r4"))
        self.assertIn("3 de 3 rodando", self.fica_de_fora("r5", a))
        fim = time.monotonic() + 3
        while self.lugares_presos() and time.monotonic() < fim:  # quem espera só encosta na trava por um instante
            time.sleep(0.05)
        self.assertEqual(self.lugares_presos(), 0, "quem espera a máquina segurou lugar do projeto")
        self.solta("r1")
        self.solta("r2")
        self.assertTrue(self.comecou("r4") and self.comecou("r5"), "as duas do projeto não entraram")

    def test_sem_a_variavel_espera_quem_ocupa_so_o_segundo_lugar(self):
        a, b = self.arvore(1), self.arvore(2)
        self.env["FABRICA_VAGAS_PROJETO"] = "2"
        casca = self.entra("r1")
        self.entra("r2", a)
        self.solta("r1")
        self.assertEqual(self.fundo("r1", casca, espera="20").returncode, 0)
        self.env["FABRICA_VAGAS_PROJETO"] = "1"
        linha = self.fica_de_fora("r3", b)
        self.assertIn("o projeto já tem uma rodada", linha)
        self.assertIn(str(a.resolve()), linha)
        self.solta("r2")
        self.assertTrue(self.comecou("r3"))

    def test_com_dois_pouca_memoria_espera_a_memoria(self):
        self.env["FABRICA_VAGAS_PROJETO"] = "2"
        a = self.arvore(1)
        self.entra("r1")
        self.memoria(1)
        self.assertRegex(self.fica_de_fora("r2", a), "mem[óo]ria")
        self.memoria(8)
        self.assertTrue(self.comecou("r2"))

    def test_quem_ja_roda_neste_worktree_nao_conta_como_espera(self):
        self.env["FABRICA_VAGAS_PROJETO"] = "2"
        folha = self.folha(0)
        a = self.arvore(1)
        self.entra("r1")
        self.entra("r2", a)
        self.assertIn("o projeto já tem 2 rodadas", self.fica_de_fora("r3"))
        estado = json.loads(folha.read_text())
        self.assertNotIn("esperando", estado, "a folha que está rodando foi marcada como esperando")
        self.assertNotIn("espera_vaga_s", estado)


if __name__ == "__main__":
    unittest.main()
