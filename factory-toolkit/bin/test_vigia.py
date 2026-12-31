#!/usr/bin/env python3
"""Vigia, parte 2 (T-20261224-vigia-mede): os quatro sinais, a chave liga/desliga e o arquivo de estado (R-1, R-5).

Hermético: HOME, TMPDIR, FABRICA_VIGIA_DIR, FABRICA_DESEMPENHO_DIR, FABRICA_AGORA_DIR, FABRICA_VIGIA_RAIZES e
CVG_NASCIMENTOS são pastas temporárias; `orca` é um script falso (ORCA_CLI_COMMAND) que lê o item em FAKE_ORCA_DIR;
a chamada ao modelo é um script falso (FABRICA_VIGIA_CHAMADA) ou não existe; nenhum modelo. Repositório git de teste,
com datas relativas ao relógio do teste. Só mata os processos que cria."""
import hashlib, json, os, re, shutil, signal, stat, subprocess, sys, tempfile, time, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
VIGIA, ORDENS = HERE / "vigia.py", HERE / "ordens.py"
sys.path.insert(0, str(HERE))
import vigia  # noqa: E402  (só os textos dos motivos)
SINAIS = {"tempo", "teste-repetido", "mesma-falha", "parado"}
ORCA_FALSO = ('#!/bin/sh\n'
              'if [ "$1" = orchestration ]; then echo "$*" >> "$FAKE_ORCA_LOG"; exit 0; fi\n'
              'echo "$4" >> "$FAKE_ORCA_DIR/lidos"\n'
              'sleep "${FAKE_ORCA_LENTO:-0}"\n'
              'arq="$FAKE_ORCA_DIR/$4.json"\n'
              '[ -f "$arq" ] || exit 1\n'
              'cat "$arq"\n')
CHAMADA_TEXTO = ('#!/bin/sh\n'
                 'cat > "$FAKE_STDIN"\n'
                 'echo x >> "$FAKE_CHAMADAS"\n'
                 'echo "Confira o teste que se repete e responda com folha.py ordem."\n')
CHAMADA_FALHA = '#!/bin/sh\necho x >> "$FAKE_CHAMADAS"\necho "saida que nao vale"\nexit 1\n'
CHAMADA_DORME = ('#!/bin/sh\n'
                 'echo x >> "$FAKE_CHAMADAS"\n'
                 'sleep 60 &\n'
                 'echo $! > "$FAKE_SLEEP_PID"\n'
                 'echo $$ > "$FAKE_CHAMADA_PID"\n'
                 'wait\n')
ISO = "%Y-%m-%dT%H:%M:%SZ"
AGORA = datetime.now(timezone.utc).replace(microsecond=0)


def iso(dt):
    return dt.strftime(ISO)


def ha(**kw):
    return AGORA - timedelta(**kw)


def ms(dt):
    return int(dt.timestamp() * 1000)


def nascimento(pid):
    return int(Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[19])


class Cobrado:
    """O que o Vigia cobrou (a ordem e o que foi calado), com a cara de um arquivo, para os testes de quando se cobra."""

    def __init__(self, caso, sessao):
        self.caso, self.sessao = caso, sessao
        self.arqs = (caso.vigia / "ordens" / f"{sessao}.md", caso.vigia / "silencios.jsonl")

    def exists(self):
        return self.caso.ordem(self.sessao) is not None

    def read_text(self):
        return self.caso.ordem(self.sessao) or ""

    def stat(self):
        mtimes = [a.stat().st_mtime_ns for a in self.arqs if a.exists()]
        return type("Stat", (), {"st_mtime_ns": sum(mtimes)})()

    def unlink(self):
        for a in self.arqs:
            a.unlink(missing_ok=True)


class Caso(unittest.TestCase):
    SESSAO = "S"  # a classe que espera "parado" troca por uma só deste processo

    def setUp(self):
        global AGORA  # o relógio é o do começo de cada caso: com o do carregamento, "há 1 min" vira 2 no meio da suíte
        AGORA = datetime.now(timezone.utc).replace(microsecond=0)
        self.t = Path(tempfile.mkdtemp(prefix="vigia-"))
        self.addCleanup(shutil.rmtree, self.t, True)
        self.procs = []
        self.addCleanup(self.mata)
        self.home, self.vigia = self.t / "home", self.t / "vigia"
        self.desemp, self.agora = self.t / "desempenho", self.t / "agora"
        self.orca_dir, self.repo, self.bin = self.t / "orca", self.t / "repo", self.t / "bin"
        for pasta in (self.home, self.t / "tmp", self.desemp, self.agora, self.orca_dir, self.bin):
            pasta.mkdir(parents=True, exist_ok=True)
        self.orca = self.bin / "orca"
        self.orca.write_text(ORCA_FALSO)
        self.orca.chmod(0o755)
        self.log = self.t / "orca.log"
        self.repo.mkdir()
        self.git("init", "-q")
        self.n = 0
        self.commit(ha(hours=1))

    def mata(self):
        for p in self.procs:
            if isinstance(p, int):
                try:
                    os.kill(p, signal.SIGKILL)
                except OSError:
                    pass
            elif p.poll() is None:
                p.kill()
                p.wait()

    def git(self, *args, quando=None):
        env = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
               "GIT_COMMITTER_EMAIL": "t@t"}
        if quando is not None:
            env |= {"GIT_AUTHOR_DATE": iso(quando), "GIT_COMMITTER_DATE": iso(quando)}
        subprocess.run(["git", *args], cwd=self.repo, check=True, capture_output=True, env=env)

    def commit(self, quando):
        self.n += 1
        (self.repo / f"arq{self.n}.txt").write_text(str(self.n))
        self.git("add", "-A")
        self.git("commit", "-q", "-m", f"c{self.n}", quando=quando)

    def ambiente(self, **extra):
        env = {k: v for k, v in os.environ.items()
               if not k.startswith(("CLAUDE_CODE_", "ORCA_", "FABRICA_", "CVG_", "FAKE_"))}
        env |= {"HOME": str(self.home), "TMPDIR": str(self.t / "tmp"), "FABRICA_VIGIA_DIR": str(self.vigia),
                "FABRICA_DESEMPENHO_DIR": str(self.desemp), "FABRICA_AGORA_DIR": str(self.agora),
                "FABRICA_VIGIA_RAIZES": str(self.repo), "FABRICA_VIGIA_CICLO_S": "1",
                "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"), "ORCA_CLI_COMMAND": str(self.orca),
                "FAKE_ORCA_DIR": str(self.orca_dir), "FAKE_ORCA_LOG": str(self.log),
                "FAKE_CHAMADAS": str(self.t / "chamadas.txt"), "FAKE_STDIN": str(self.t / "stdin.json"),
                "FAKE_SLEEP_PID": str(self.t / "sleep.pid"), "FAKE_CHAMADA_PID": str(self.t / "chamada.pid"),
                "FABRICA_VIGIA_SEM_MODELO": "1"}  # vigia_chama.py: os testes antigos seguem sem modelo
        return env | extra

    # --- fixtures, nos formatos que as peças reais gravam ------------------------------------------------
    def estimativa(self, n, quando, previsto=60, sessao=None):
        """desempenho.jsonl: a estimativa da tarefa (fato `estimativa`, tarefa int, sessão do SUPERVISOR)."""
        sessao = sessao or self.SESSAO
        linha = {"fato": "estimativa", "projeto": "loja-aurora", "tarefa": n, "hora": iso(quando),
                 "quando": "antes", "pontos": 3, "previsto_min": previsto, "teto_min": 2 * previsto, "sessao": sessao}
        with (self.desemp / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps(linha) + "\n")

    def item(self, n, eventos=(), status="in_progress", dono="abc"):
        """Item da Orca: `bot item show N --json`, formato real (ok/result/item/events)."""
        ev = [{"kind": "status", "at": ms(ha(hours=3)), "data": {"to": "in_progress"}}]
        ev += [{"kind": "status", "at": ms(q), "data": {"to": e}} for q, e in eventos]
        dados = {"ok": True, "result": {"item": {"id": n, "status": status, "owner": {"botId": dono}}, "events": ev}}
        (self.orca_dir / f"{n}.json").write_text(json.dumps(dados))

    def folha(self, slug="passo", sessao=None, inicio=None, espera_vaga_s=None, esperando=None):
        """.git/folha/<slug>.json: a forma que `folha.py iniciar` grava."""
        sessao = sessao or self.SESSAO
        pasta = self.repo / ".git" / "folha"
        pasta.mkdir(parents=True, exist_ok=True)
        e = {"task": slug, "raiz": str(self.repo), "size": "S", "estimate_min": 60,
             "inicio": iso(inicio or ha(minutes=30)), "vereditos": [],  # 30 min: sem ciclo (T-20261226, fixture)
             "supervisor": {"sessao": sessao, "especialista": "agentspec:python:python-developer"}}
        if espera_vaga_s is not None:
            e["espera_vaga_s"] = espera_vaga_s
        if esperando is not None:
            e["esperando"] = esperando
        (pasta / f"{slug}.json").write_text(json.dumps(e))

    def conversa(self, quando, sessao=None):
        """Conversa do SUPERVISOR: o mtime dela é atividade."""
        sessao = sessao or self.SESSAO
        arq = self.home / ".claude/projects/loja/" / f"{sessao}.jsonl"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text('{"x": 1}\n')
        os.utime(arq, (quando.timestamp(), quando.timestamp()))

    def parado_sem_atividade(self, quando):
        """Tudo que conta como atividade parado em `quando`: conversa, commit e início da folha."""
        self.conversa(quando)
        self.commit(quando)

    def vivo(self):
        p = subprocess.Popen(["sleep", "60"])
        self.procs.append(p)
        return p.pid

    def registro_agora(self, pid, etapa="testando", slug="T-20261224-passo", sessao=None, desde=None):
        sessao = sessao or self.SESSAO
        dados = {"pid": pid, "nasceu": nascimento(pid), "etapa": etapa, "desde": iso(desde or AGORA), "folha": slug,
                 "titulo": "Passo de teste", "projeto": "loja-aurora", "pasta": str(self.repo), "supervisor": sessao,
                 "worker": "Caio", "especialista": "agentspec:python:python-developer"}
        self.agora.mkdir(parents=True, exist_ok=True)
        (self.agora / f"{pid}.json").write_text(json.dumps(dados))

    def etapa_vencida(self, sessao=None, minutos=90, etapa="escrevendo"):
        """Tarefa 314: quem cobra o tempo é a ETAPA. Registro do agora de um processo vivo, começado há `minutos`, na folha `passo`."""
        sessao = sessao or self.SESSAO
        if not (self.repo / ".git" / "folha" / "passo.json").exists():
            self.folha(sessao=sessao, inicio=ha(minutes=30))  # a etapa vem do registro; o início da folha não é o dela
        p = subprocess.Popen(["sleep", "600"], env={"PATH": os.environ["PATH"]})
        self.procs.append(p)
        self.registro_agora(p.pid, etapa, sessao=sessao, desde=ha(minutes=minutos))

    def rodada(self, nome, linhas_fail, rc=1, quando=None):
        """.git/folha/<nome>-<sha1 da raiz>/: log e rc de uma rodada do laço, como o `folha.py fundo` nomeia."""
        pasta = self.repo / ".git" / "folha" / f"{nome}-{hashlib.sha1(str(self.repo.resolve()).encode()).hexdigest()[:8]}"
        pasta.mkdir(parents=True, exist_ok=True)
        log = pasta / "log"
        log.write_text("".join(f"{l}\n" for l in linhas_fail) + "rodada sem mais nada\n")
        (pasta / "rc").write_text(f"{rc}\n")
        if quando is not None:
            os.utime(log, (quando.timestamp(), quando.timestamp()))
        return log

    # --- chamadas ----------------------------------------------------------------------------------
    def mede(self, env=None):
        r = subprocess.run([sys.executable, str(VIGIA), "mede"], env=env or self.ambiente(), capture_output=True,
                           text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout)

    def sinais(self, env=None):
        """{tarefa: [sinais]} das tarefas que têm algum sinal."""
        return {d["tarefa"]: sorted(d["sinais"]) for d in self.mede(env) if d["sinais"]}

    def calados(self, sessao=None):
        """As cobranças que não viraram ordem (silencios.jsonl), cada uma como `motivo:` e o texto não dito."""
        arq = self.vigia / "silencios.jsonl"
        linhas = [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []
        return [f"motivo: {vigia.MOTIVO[l['sinal']]}\ntarefa: {l['tarefa']}\n\n{l['texto']}" for l in linhas
                if l["sessao"] == (sessao or self.SESSAO)]

    def ordem(self, sessao=None):
        """O que o Vigia cobrou desta sessão: a ordem e o que foi calado; None sem cobrança nenhuma. Quem confere se a
        ordem saiu de fato lê o arquivo (test_vigia_concreto.py)."""
        arq = self.vigia / "ordens" / f"{sessao or self.SESSAO}.md"
        partes = ([arq.read_text()] if arq.exists() else []) + self.calados(sessao)
        return "\n\n".join(partes) if partes else None

    def liga(self, ligado=True):
        self.vigia.mkdir(parents=True, exist_ok=True)
        (self.vigia / "ligado.json").write_text(json.dumps({"ligado": ligado, "desde": iso(AGORA)}))

    def sobe(self, **extra):
        env = self.ambiente(**extra)
        err = open(self.t / "roda.err", "w")
        self.addCleanup(err.close)
        p = subprocess.Popen([sys.executable, str(VIGIA), "roda"], env=env, stdout=subprocess.DEVNULL, stderr=err)
        self.procs.append(p)
        return p

    def ciclos(self, segundos=4, **extra):
        """Liga o Vigia por `segundos` (ciclo de 1 s): é o roda, e não o mede, que grava ordem e chama o modelo."""
        self.liga(True)
        p = self.sobe(**({"FABRICA_VIGIA_CICLO_S": "1"} | extra))
        time.sleep(segundos)
        p.terminate()
        p.wait(timeout=10)

    def espera(self, cond, limite=15.0):
        fim = time.monotonic() + limite
        while time.monotonic() < fim:
            if cond():
                return True
            time.sleep(0.05)
        return False

    def suite_rodando(self):
        """Alvo com nome para a etapa `testando`: a sessão roda a suíte inteira do playwright."""
        (self.repo / "tests/e2e").mkdir(parents=True, exist_ok=True)
        (self.repo / "tests/e2e/loja.spec.ts").write_text("test('a', f)\n")
        (self.repo / "playwright.config.ts").write_text("export default { testDir: 'tests/e2e' }\n")
        p = subprocess.Popen(["bash", "-c", 'exec -a "$0" sleep 600', "npx playwright test"], cwd=self.repo,
                             env={"PATH": os.environ["PATH"], "CLAUDE_CODE_SESSION_ID": self.SESSAO})
        self.procs.append(p)

    def sinais_padrao_para_tempo(self, n=7):
        """Tarefa com uma etapa de 90 min numa folha prevista em 60, com atividade recente: só o sinal `tempo`."""
        self.estimativa(n, ha(minutes=90))
        self.item(n)
        self.folha(inicio=ha(minutes=30))  # início recente: a folha não passa do previsto (ciclo é outro sinal)
        self.etapa_vencida(etapa="testando")
        self.suite_rodando()
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))


class Sinais(Caso):
    SESSAO = f"P{os.getpid()}"  # a suíte roda arquivos em paralelo e o Vigia lê /proc

    def test_tarefa_normal_nao_gera_sinal_nem_ordem(self):
        self.estimativa(1, ha(minutes=20))
        self.item(1)
        self.folha(inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.assertEqual(self.sinais(), {})
        self.assertIsNone(self.ordem())

    def test_tempo_acima_do_previsto_gera_sinal(self):
        self.sinais_padrao_para_tempo(7)
        self.assertEqual(self.sinais(), {7: ["tempo"]})

    def test_pausa_do_orca_desconta_do_tempo(self):
        self.estimativa(8, ha(minutes=90))
        self.item(8, eventos=[(ha(minutes=80), "waiting"), (ha(minutes=35), "in_progress")])  # 45 min pausado
        self.folha(inicio=ha(minutes=90))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.assertAlmostEqual(self.mede()[0]["gasto_s"], 45 * 60, delta=120)  # 90 - 45 min de pausa

    def test_espera_de_vaga_desconta_do_tempo(self):
        self.estimativa(9, ha(minutes=90))
        self.item(9)
        self.folha(inicio=ha(minutes=90), espera_vaga_s=45 * 60)
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.assertAlmostEqual(self.mede()[0]["gasto_s"], 45 * 60, delta=120)  # 90 - 45 min de fila

    def test_duracao_negativa_conta_zero(self):
        self.estimativa(10, AGORA + timedelta(minutes=10))  # relógio que voltou: hora no futuro
        self.item(10)
        self.folha(inicio=ha(minutes=1))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.assertEqual(self.mede()[0]["gasto_s"], 0)

    def test_parado_com_2_min_sem_nada_novo(self):
        self.estimativa(11, ha(minutes=30))
        self.item(11)
        self.folha(inicio=ha(minutes=10))
        self.parado_sem_atividade(ha(minutes=10))
        self.assertEqual(self.sinais(), {11: ["parado"]})

    def test_parado_nao_dispara_com_atividade_ha_1_min(self):
        self.estimativa(12, ha(minutes=30))
        self.item(12)
        self.folha(inicio=ha(minutes=10))
        self.conversa(ha(minutes=1))
        self.commit(ha(minutes=10))
        self.assertEqual(self.sinais(), {})

    def test_esperando_com_pid_vivo_nao_e_parado(self):
        self.estimativa(13, ha(minutes=30))
        self.item(13)
        self.folha(inicio=ha(minutes=10), esperando={"desde": iso(ha(minutes=10)), "pid": os.getpid()})
        self.parado_sem_atividade(ha(minutes=10))
        self.assertEqual(self.sinais(), {})

    def test_pausado_no_orca_nao_e_parado(self):
        self.estimativa(14, ha(minutes=30))
        self.item(14, eventos=[(ha(minutes=10), "waiting")])
        self.folha(inicio=ha(minutes=10))
        self.parado_sem_atividade(ha(minutes=10))
        self.assertEqual(self.sinais(), {})

    def test_mesma_falha_duas_rodadas_iguais(self):
        self.estimativa(15, ha(minutes=20))
        self.item(15)
        self.folha(slug="passo", inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.rodada("loop-passo-a", ["FAIL: teste x quebrou", "ERROR: y"], quando=ha(minutes=5))
        self.rodada("loop-passo-b", ["FAIL: teste x quebrou", "ERROR: y"], quando=ha(minutes=4))
        self.assertEqual(self.sinais(), {15: ["mesma-falha"]})

    def test_mesma_falha_na_mesma_pasta_regravada_entre_duas_medicoes(self):
        # o caso real: o `fundo` regrava o log da mesma pasta a cada rodada; só a memória do Vigia tem a anterior
        self.estimativa(24, ha(minutes=20))
        self.item(24)
        self.folha(slug="passo", inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.rodada("loop-passo", ["FAIL: teste x"], quando=ha(minutes=5))
        self.assertEqual(self.sinais(), {})
        self.assertEqual(self.sinais(), {})  # a mesma rodada lida de novo não conta duas vezes
        self.rodada("loop-passo", ["FAIL: teste x"], quando=ha(minutes=1))
        self.assertEqual(self.sinais(), {24: ["mesma-falha"]})

    def test_mesma_falha_nao_conta_conjunto_diferente_ou_vazio(self):
        self.estimativa(16, ha(minutes=20))
        self.item(16)
        self.folha(slug="passo", inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.rodada("loop-passo-a", ["FAIL: teste x"], quando=ha(minutes=5))
        self.rodada("loop-passo-b", ["FAIL: teste outro"], quando=ha(minutes=4))
        self.assertEqual(self.sinais(), {})
        self.rodada("loop-passo-c", ["sem linha de falha"], quando=ha(minutes=3))
        self.rodada("loop-passo-d", ["sem linha de falha"], quando=ha(minutes=2, seconds=30))
        self.assertEqual(self.sinais(), {})

    def test_teste_repetido_tres_pids_sem_commit(self):
        self.estimativa(17, ha(minutes=20))
        self.item(17)
        self.folha(inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(minutes=5))
        for _ in range(3):
            self.registro_agora(self.vivo())
        self.assertEqual(self.sinais(), {17: ["teste-repetido"]})

    def test_teste_repetido_com_2_pids_nao_basta(self):
        self.estimativa(18, ha(minutes=20))
        self.item(18)
        self.folha(inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(minutes=5))
        for _ in range(2):
            self.registro_agora(self.vivo())
        self.assertEqual(self.sinais(), {})

    def test_teste_repetido_guarda_pids_que_ja_sumiram(self):
        self.estimativa(19, ha(minutes=20))
        self.item(19)
        self.folha(inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(minutes=5))
        a, b = self.vivo(), self.vivo()
        self.registro_agora(a)
        self.registro_agora(b)
        self.assertEqual(self.sinais(), {})  # 2 pids: a memória guarda os dois
        for pid in (a, b):
            os.kill(pid, signal.SIGKILL)
            (self.agora / f"{pid}.json").unlink()
        self.registro_agora(self.vivo())  # o terceiro pid, sem os outros dois na pasta
        self.assertEqual(self.sinais(), {19: ["teste-repetido"]})

    def test_teste_repetido_zera_com_commit_novo(self):
        self.estimativa(20, ha(minutes=20))
        self.item(20)
        self.folha(inicio=ha(minutes=5))
        self.conversa(ha(seconds=10))
        self.commit(ha(minutes=5))
        a, b = self.vivo(), self.vivo()
        self.registro_agora(a)
        self.registro_agora(b)
        self.assertEqual(self.sinais(), {})
        self.commit(ha(seconds=20))  # commit novo na raiz: a contagem recomeça
        for pid in (a, b):
            os.kill(pid, signal.SIGKILL)
            (self.agora / f"{pid}.json").unlink()
        self.registro_agora(self.vivo())
        self.assertEqual(self.sinais(), {})

    def test_um_sinal_por_tarefa_com_todos_os_motivos(self):
        self.estimativa(21, ha(minutes=90))
        self.item(21)
        self.folha(inicio=ha(minutes=30))  # início recente: o ciclo (outro sinal) não entra nesta conta
        # tarefa 314: etapa passada E parada. Registro do agora esconde o `parado`, então a etapa é um WORKER da ferramenta Agent
        agente = self.home / f".claude/projects/loja/{self.SESSAO}/subagents/agent-a1.jsonl"
        agente.parent.mkdir(parents=True)
        agente.write_text(json.dumps({"type": "user", "timestamp": iso(ha(minutes=90))}) + "\n")
        os.utime(agente, (ha(minutes=10).timestamp(),) * 2)
        passada = {"tipo": "agente", "etapa": "agente", "s": 60, "desde": iso(ha(hours=3)), "fim": iso(ha(hours=3)),
                   "folha": None, "projeto": "loja-aurora"}
        (self.t / "etapas.jsonl").write_text((json.dumps(passada) + "\n") * 5)
        self.parado_sem_atividade(ha(minutes=10))  # a etapa passou do previsto E nada anda: dois sinais
        self.assertEqual(self.sinais(), {21: ["parado", "tempo"]})
        self.ciclos()
        self.assertEqual(len(list((self.vigia / "ordens").glob("*.md"))), 1)
        self.assertEqual(len(re.findall(r"^motivo: ", self.ordem(), re.M)), 2)

    def test_linha_quebrada_e_pulada(self):
        self.sinais_padrao_para_tempo(22)
        with (self.desemp / "desempenho.jsonl").open("a") as f:
            f.write("{quebrada\n")
        self.assertEqual(self.sinais(), {22: ["tempo"]})

    def test_orca_que_falha_nao_inventa_sinal(self):
        self.estimativa(23, ha(minutes=90))  # sem item na Orca: o comando sai com erro
        self.folha(inicio=ha(minutes=90))
        self.conversa(ha(seconds=10))
        self.assertEqual(self.sinais(), {})
        self.assertIsNone(self.ordem())


class Ordem(Caso):
    def test_uma_ordem_que_nao_repete_enquanto_sem_resposta(self):
        self.sinais_padrao_para_tempo(31)
        self.ciclos()
        primeira = self.ordem()
        self.assertIn("dona: bot:abc", primeira)
        self.assertIn("tarefa: 31", primeira)
        self.ciclos()  # o sinal continua, sem resposta: não manda outra
        self.assertEqual(self.ordem(), primeira)  # mesma hora, mesmo texto, sem motivo repetido

    def test_resposta_recente_nao_volta_e_antiga_volta(self):
        self.sinais_padrao_para_tempo(32)
        self.ciclos()
        primeira = self.ordem()
        (self.vigia / "ordens" / "S.lida").write_text(f"{iso(ha(minutes=1))}\nfiz o commit\n")
        self.ciclos()
        self.assertEqual(self.ordem(), primeira)  # respondida há 1 min: não manda de novo
        (self.vigia / "ordens" / "S.lida").write_text(f"{iso(ha(minutes=3))}\nfiz o commit\n")
        self.ciclos()
        self.assertTrue((self.vigia / "ordens" / "S.lida").exists())  # respondida há 3 min sem fato novo: não volta
        self.assertEqual(self.ordem(), primeira)

    def test_texto_da_ordem_sem_palavras_proibidas(self):
        self.sinais_padrao_para_tempo(33)
        self.ciclos()
        texto = self.ordem().lower()
        for proibida in ("aceitar", "marcar pronto", "apagar"):
            self.assertNotIn(proibida, texto)

    def test_chamada_stdout_vira_texto_da_ordem(self):
        self.sinais_padrao_para_tempo(34)
        chamada = self.bin / "chamada"
        chamada.write_text(CHAMADA_TEXTO)
        chamada.chmod(0o755)
        self.ciclos(4, FABRICA_VIGIA_CHAMADA=str(chamada))
        self.assertIn("Confira o teste que se repete", self.ordem())
        dados = json.loads((self.t / "stdin.json").read_text())
        self.assertEqual(dados["tarefa"], 34)
        self.assertEqual(dados["sinais"], ["tempo"])
        self.assertEqual((self.t / "chamadas.txt").read_text().count("x"), 1)

    def test_chamada_que_falha_usa_texto_fixo_sem_repetir(self):
        self.sinais_padrao_para_tempo(35)
        chamada = self.bin / "chamada"
        chamada.write_text(CHAMADA_FALHA)
        chamada.chmod(0o755)
        self.ciclos(4, FABRICA_VIGIA_CHAMADA=str(chamada))
        self.assertNotIn("saida que nao vale", self.ordem())
        self.assertTrue(self.ordem().split("\n\n", 1)[1].strip())
        self.assertEqual((self.t / "chamadas.txt").read_text().count("x"), 1)


class Liga(Caso):
    def test_nasce_desligado_e_nao_grava_ordem(self):
        self.sinais_padrao_para_tempo(41)
        p = self.sobe()
        time.sleep(3)
        self.assertIsNone(p.poll())  # o serviço segue no ar, desligado
        self.assertIsNone(self.ordem())
        self.assertFalse((self.vigia / "periodos.jsonl").exists())

    def test_ilegivel_ou_false_e_desligado(self):
        self.sinais_padrao_para_tempo(42)
        self.vigia.mkdir(parents=True, exist_ok=True)
        for conteudo in ("{isso nao e json", json.dumps({"ligado": False, "desde": iso(AGORA)})):
            with self.subTest(conteudo=conteudo[:20]):
                (self.vigia / "ligado.json").write_text(conteudo)
                p = self.sobe()
                time.sleep(2)
                p.terminate()
                p.wait(timeout=10)
                self.assertIsNone(self.ordem())

    def test_mede_funciona_desligado_sem_gravar_ordem(self):
        self.sinais_padrao_para_tempo(43)
        self.assertEqual(self.sinais(), {43: ["tempo"]})
        self.assertIsNone(self.ordem())

    def test_ligado_mede_ao_ligar_sem_esperar_o_ciclo(self):
        self.sinais_padrao_para_tempo(44)
        self.liga(True)
        p = self.sobe(FABRICA_VIGIA_CICLO_S="30")
        self.assertTrue(self.espera(lambda: self.ordem() is not None, 10), "a ordem devia sair ao ligar")
        self.assertIn("tarefa: 44", self.ordem())
        p.terminate()
        p.wait(timeout=10)

    def test_desligar_encerra_chamada_em_1s_e_nao_abre_outra(self):  # A-4
        self.sinais_padrao_para_tempo(45)
        self.liga(True)
        chamada = self.bin / "chamada"
        chamada.write_text(CHAMADA_DORME)
        chamada.chmod(0o755)
        p = self.sobe(FABRICA_VIGIA_CHAMADA=str(chamada), FABRICA_VIGIA_CICLO_S="1")
        self.assertTrue(self.espera(lambda: (self.t / "chamada.pid").exists(), 10), "a chamada devia começar")
        pid = int((self.t / "chamada.pid").read_text())
        sleep_pid = int((self.t / "sleep.pid").read_text())
        self.procs += [pid, sleep_pid]
        self.assertTrue(self.espera(lambda: (self.vigia / "estado.json").exists()
                                    and json.loads((self.vigia / "estado.json").read_text())["estado"] == "agindo", 5))
        self.liga(False)
        inicio = time.monotonic()

        def morto(q):
            try:
                return Path(f"/proc/{q}/stat").read_text().rsplit(")", 1)[1].split()[0] == "Z"
            except OSError:
                return True

        self.assertTrue(self.espera(lambda: morto(pid) and morto(sleep_pid), 1.0),
                        "a chamada e o filho devem morrer em até 1 s")
        self.assertLessEqual(time.monotonic() - inicio, 1.0)
        time.sleep(2)
        self.assertEqual((self.t / "chamadas.txt").read_text().count("x"), 1, "nenhuma outra chamada")
        p.terminate()
        p.wait(timeout=10)

    def test_desligar_no_meio_da_medicao_nao_grava_ordem_nem_chama(self):
        self.sinais_padrao_para_tempo(48)
        chamada = self.bin / "chamada"
        chamada.write_text(CHAMADA_TEXTO)
        chamada.chmod(0o755)
        self.liga(True)
        p = self.sobe(FAKE_ORCA_LENTO="3", FABRICA_VIGIA_CHAMADA=str(chamada))
        self.assertTrue(self.espera(lambda: (self.orca_dir / "lidos").exists(), 10), "a medição devia começar")
        self.liga(False)
        time.sleep(6)
        p.terminate()
        p.wait(timeout=10)
        self.assertIsNone(self.ordem())
        self.assertFalse((self.t / "chamadas.txt").exists())

    def test_estado_e_periodo_gravados(self):
        self.sinais_padrao_para_tempo(46)
        self.liga(True)
        p = self.sobe(FABRICA_VIGIA_CICLO_S="1")
        self.assertTrue(self.espera(lambda: (self.vigia / "estado.json").exists(), 10))
        estado = json.loads((self.vigia / "estado.json").read_text())
        for chave in ("estado", "desde", "batida", "ultima_acao", "custo_hoje", "custo_total", "custo_hora"):
            self.assertIn(chave, estado)
        self.assertEqual(estado["estado"], "olhando")
        self.assertEqual((estado["custo_hoje"], estado["custo_total"], estado["custo_hora"]), (0, 0, 0))
        self.liga(False)
        self.assertTrue(self.espera(lambda: (self.vigia / "periodos.jsonl").exists(), 5))
        linhas = [json.loads(l) for l in (self.vigia / "periodos.jsonl").read_text().splitlines()]
        self.assertEqual(len(linhas), 1)
        periodo = linhas[0]
        self.assertEqual(periodo["custo"], 0)
        self.assertEqual(periodo["ordens"], 1)
        self.assertEqual(periodo["destravou"], [])
        self.assertIn("inicio", periodo)
        self.assertIn("fim", periodo)
        p.terminate()
        p.wait(timeout=10)
        self.assertEqual(json.loads((self.vigia / "estado.json").read_text())["estado"], "desligado")

    def test_term_grava_periodo_e_reinicio_fica_desligado(self):
        self.sinais_padrao_para_tempo(47)
        self.liga(True)
        p = self.sobe(FABRICA_VIGIA_CICLO_S="1")
        self.assertTrue(self.espera(lambda: self.ordem() is not None, 10))
        p.send_signal(signal.SIGTERM)
        p.wait(timeout=10)
        self.assertEqual(len((self.vigia / "periodos.jsonl").read_text().splitlines()), 1)
        self.liga(False)  # reinício: o painel deixou desligado
        ordem = self.ordem()
        p2 = self.sobe(FABRICA_VIGIA_CICLO_S="1")
        time.sleep(2)
        p2.terminate()
        p2.wait(timeout=10)
        self.assertEqual(self.ordem(), ordem)


class Real(Caso):
    SESSAO = f"P{os.getpid()}"  # a suíte roda arquivos em paralelo e o Vigia lê /proc

    """O que a medição nos registros de verdade mostrou: raiz por nome, atividade do WORKER e custo da leitura."""

    def test_sem_a_variavel_as_raizes_sao_pastas_do_HOME(self):
        self.repo = self.home / "fabrica"  # o factories.yaml traz o nome do repositório, não o caminho
        self.repo.mkdir()
        self.git("init", "-q")
        self.commit(ha(seconds=30))
        self.estimativa(51, ha(minutes=90))
        self.item(51)
        self.folha(inicio=ha(minutes=90), espera_vaga_s=45 * 60)  # só quem acha a folha desconta a vaga
        self.conversa(ha(seconds=10))
        env = self.ambiente()
        del env["FABRICA_VIGIA_RAIZES"]
        self.assertEqual(self.sinais(env), {})

    def parada_com(self, n):
        self.estimativa(n, ha(minutes=30))
        self.item(n)
        self.folha(inicio=ha(minutes=10))
        self.parado_sem_atividade(ha(minutes=10))
        self.assertEqual(self.sinais(), {n: ["parado"]})

    def test_conversa_de_subagente_e_atividade(self):
        self.parada_com(52)
        arq = self.home / f".claude/projects/loja/{self.SESSAO}/subagents/agent-a.jsonl"
        arq.parent.mkdir(parents=True)
        arq.write_text("{}\n")
        self.assertEqual(self.sinais(), {})

    def test_conversa_do_executor_do_laco_e_atividade(self):
        self.parada_com(53)
        (self.t / "nascimentos.jsonl").write_text(json.dumps(
            {"papel": "executor", "pai": self.SESSAO, "pasta": "/tmp/cvg-wt-AbC", "sessao": None}) + "\n")
        arq = self.home / ".claude/projects/-tmp-cvg-wt-AbC/e1.jsonl"
        arq.parent.mkdir(parents=True)
        arq.write_text("{}\n")
        self.assertEqual(self.sinais(), {})

    def test_uma_leitura_por_ciclo_e_item_fora_de_andamento_nao_e_relido(self):
        self.estimativa(54, ha(minutes=20), sessao="A")
        self.item(54, status="done")
        self.estimativa(55, ha(minutes=20), sessao="B")
        self.item(55)
        self.conversa(ha(seconds=10), sessao="B")
        self.ciclos(4)
        lidos = (self.orca_dir / "lidos").read_text().split()
        self.assertEqual(lidos.count("54"), 1)  # relido só depois de 5 min
        self.assertGreaterEqual(lidos.count("55"), 2)
        self.assertLessEqual(lidos.count("55"), 5)  # uma por ciclo de 1 s: o histórico vem da mesma resposta


class Instala(Caso):
    def test_instala_grava_unidade_sem_ligar_nada(self):
        fake = self.bin / "systemctl"
        marca = self.t / "systemctl.log"
        fake.write_text(f"#!/bin/sh\necho \"$*\" >> {marca}\n")
        fake.chmod(0o755)
        env = self.ambiente(PATH=f"{self.bin}:{os.environ['PATH']}")
        r = subprocess.run([sys.executable, str(VIGIA), "instala"], env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        unidade = self.home / ".config/systemd/user/factory-vigia.service"
        texto = unidade.read_text()
        self.assertIn(f"ExecStart={sys.executable} {VIGIA} roda", texto)  # o python que instalou: o do sistema pode não ler o yaml
        self.assertIn(str(self.bin), texto)  # a pasta onde o `orca` está: sem ela o serviço não o acha
        self.assertIn("Restart=always", texto)
        self.assertIn(str(self.home / ".local/bin"), texto)
        self.assertFalse(marca.exists(), "instala não chama systemctl")
        self.assertFalse((self.vigia / "ligado.json").exists())


if __name__ == "__main__":
    unittest.main()
