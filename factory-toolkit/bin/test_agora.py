#!/usr/bin/env python3
"""Passo de agora (F62): a Factory grava em que passo cada folha está, um arquivo por processo.

Dono do registro: o vaga.py, da fila ao fim do comando. O laço troca escrevendo -> testando pelo agora.py, chamado
pelo kernel (FABRICA_AGORA_ARQUIVO). Só `cvg loop` e o aceite gravam passo. Hermético: HOME, FABRICA_AGORA_DIR,
FABRICA_VAGAS_DIR e a estimativa são pastas temporárias; o teardown prova que nenhum processo criado aqui tem
registro na pasta de verdade. Só mata os processos que cria."""
import json, os, re, shutil, signal, stat, subprocess, sys, tempfile, time, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
VAGA, ENTREGA, FOLHA, AGORA = (str(HERE / n) for n in ("vaga.py", "entrega.py", "folha.py", "agora.py"))
KERNEL = HERE.parent / ".agents/skills/task-loop/scripts/loop-kernel.sh"
sys.path.insert(0, str(HERE))
import test_folha  # noqa: E402  (o Base dela: repositório, estimativa e fundo; ver Integracao)

ESPERA = 8  # s: teto de cada espera. O vaga.py confere a vaga a cada 0,2 s: 8 s são 40 voltas
CAMPOS_ENTRADA = {"pid", "nasceu", "etapa", "desde", "folha", "titulo", "projeto", "pasta", "supervisor", "worker",
                  "especialista"}
CAMPOS_FILA = CAMPOS_ENTRADA | {"na_frente"}  # na_frente só existe enquanto a rodada espera
CABECALHO = {"folha": "T-20261224-passo-de-agora", "titulo": "Passo de agora: a Factory grava em que passo cada folha está",
             "projeto": "loja-aurora", "pasta": "/tmp/loja-aurora/folha/passo", "supervisor": "sessao-de-teste",
             "worker": "Elza", "especialista": "agentspec:python:python-developer", "etapa": "escrevendo"}
TITULO = "Passo de agora: a Factory grava em que passo cada folha está"
ISSUE = "cvg/tasks/T-20261224-passo-de-agora.md"
SPEC = f"""---
id: T-20261224-passo-de-agora
titulo: "{TITULO}"
effort: S
tests:
  na: "fixture sem código de teste"
---
Papel: worker Elza | agentspec:python:python-developer.

## Pedido do dono
"A Factory **DEVE** gravar em que passo cada folha está e desde quando" (SPEC_F62, R-1).

## Behavior
- **B-1** — grava o passo [pedido: "A Factory **DEVE** gravar em que passo cada folha está e desde quando"]

## Bordas
- entrada: vazio (eval_1)
- legado: n/a — fixture sem folha antiga
- colisao: n/a — um só passo por teste
- tempo: n/a — sem datas na fixture
- falha: eval_2
- real: eval_3

## Papéis
- supervisor: Alice | agentspec:architect:genai-architect
- worker: Elza | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
"""
HOLDER = ("import fcntl, sys, time\n"  # ocupa a única vaga (maquina-1) até ser morto
          "f = open(sys.argv[1], 'a')\n"
          "fcntl.flock(f, fcntl.LOCK_EX)\n"
          "print('ok', flush=True)\n"
          "time.sleep(600)\n")
VE = ("import json, os, pathlib, sys, time\n"  # o comando lê o próprio registro (o pai é o vaga.py) e sai com o código pedido
      "arq = pathlib.Path(sys.argv[1]) / f'{os.getppid()}.json'\n"
      "dados = json.loads(arq.read_text()) if arq.exists() else None\n"
      "pathlib.Path(sys.argv[2]).write_text(json.dumps(dados))\n"
      "if sys.argv[3] == 'dormir':\n"
      "    time.sleep(30)\n"
      "sys.exit(int(sys.argv[3]))\n")
NOSSOS_PIDS = []  # todo processo que este módulo cria
REAL = Path.home() / ".local/state/fabrica/agora"  # lido ao importar, antes de qualquer HOME de teste


def starttime(pid):
    """Campo 22 de /proc/<pid>/stat: a hora de início do processo, que o registro guarda em nasceu."""
    return int(Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[19])


def le_json(arq):
    try:
        return json.loads(arq.read_text()) if arq.exists() and arq.read_text().strip() else None
    except (OSError, ValueError):
        return None


class Passo(unittest.TestCase):
    """vaga.py com cabeçalho injetado à mão: prova a fila, a entrada, o fim e as falhas do próprio vaga.py."""

    def setUp(self):
        self.t = Path(tempfile.mkdtemp(prefix="agora-"))
        self.addCleanup(shutil.rmtree, self.t, True)
        self.processos = []
        self.addCleanup(self.encerra)
        self.repo = self.t / "repo"
        self.repo.mkdir()
        self.agora = self.t / "agora"
        self.visto = self.t / "visto.json"
        self.holder = None
        falso = self.t / "falso"
        falso.mkdir()
        (falso / "systemd-run").write_text("#!/bin/sh\nexit 1\n")  # sem o systemd do usuário: a rodada segue sem grupo
        (falso / "systemd-run").chmod(0o755)
        self.env = {k: v for k, v in os.environ.items()
                    if not k.startswith(("FABRICA_", "CVG_")) and k not in ("CLAUDE_CODE_SESSION_ID", "ORCA_AGENT_SESSION_ID")}
        self.env |= {"HOME": str(self.t / "home"), "PATH": f"{falso}{os.pathsep}{os.environ['PATH']}",
                     "FABRICA_AGORA_DIR": str(self.agora), "FABRICA_AGORA_CABECALHO": json.dumps(CABECALHO),
                     "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "FABRICA_VAGAS": "1",
                     "FABRICA_VAGA_ESPERA_S": str(ESPERA), "FABRICA_MEM_MIN_GB": "0",
                     "FABRICA_DESEMPENHO_DIR": str(self.t / "desempenho"),
                     "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"), "CLAUDE_CODE_SESSION_ID": "sessao-de-teste",
                     "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        (self.t / "desempenho").mkdir()
        with (self.t / "desempenho" / "desempenho.jsonl").open("w") as f:  # estimativa: o fundo não barra por falta dela
            f.write(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1, "hora": "2026-01-01T00:00:00Z",
                                "previsto_min": 10**7, "teto_min": 2 * 10**7, "sessao": "sessao-de-teste", "orca": ""}) + "\n")
        subprocess.run(["git", "init", "-q"], cwd=self.repo, env=self.env, check=True)
        subprocess.run(["git", "commit", "-q", "--allow-empty", "-m", "base"], cwd=self.repo, env=self.env, check=True)
        (self.t / "meminfo").write_text("MemTotal: 16000000 kB\nMemAvailable: 16777216 kB\n")

    # ---- ajudantes ----
    def encerra(self):
        for p in self.processos:
            if p.poll() is None:
                p.kill()
                p.wait()

    def inicia(self, cmd, env=None, **kw):
        p = subprocess.Popen(cmd, env=env or self.env, **kw)
        self.processos.append(p)
        NOSSOS_PIDS.append(p.pid)
        return p

    def ocupa(self):
        """Segura a única vaga da máquina até libera(): quem chamar o vaga.py espera."""
        self.libera()  # um ocupante de um subteste que falhou não pode segurar o próximo
        (self.t / "vagas").mkdir(exist_ok=True)
        self.holder = self.inicia([sys.executable, "-c", HOLDER, str(self.t / "vagas" / "maquina-1")],
                                  stdout=subprocess.PIPE, text=True)
        self.assertEqual(self.holder.stdout.readline().strip(), "ok")

    def libera(self):
        if self.holder and self.holder.poll() is None:
            self.holder.kill()
            self.holder.wait()

    def vaga(self, cmd, env=None, **kw):
        return self.inicia([sys.executable, VAGA, "--sem-vaga", str(self.t / "sem-vaga"), "--", *cmd],
                           cwd=self.repo, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, **kw)

    def roda(self, cmd, env=None, preexec=None):
        p = self.vaga(cmd, env=env, preexec_fn=preexec)
        _, err = p.communicate(timeout=ESPERA)
        return p.returncode, err

    def ambiente(self, **mudancas):
        return {**self.env, **mudancas}

    def sem(self, *chaves):
        return {k: v for k, v in self.env.items() if k not in chaves}

    def com_cabecalho(self, **campos):
        return self.ambiente(FABRICA_AGORA_CABECALHO=json.dumps({**CABECALHO, **campos}))

    def registros(self):
        out = {}
        for arq in self.agora.glob("*.json"):
            try:
                out[arq.name] = json.loads(arq.read_text())
            except (OSError, ValueError):
                pass  # trocado no meio da leitura: a próxima volta pega
        return out

    def etapas(self):
        return sorted(d.get("etapa") for d in self.registros().values())

    def espera(self, pronto):
        fim = time.monotonic() + ESPERA
        while time.monotonic() < fim:
            if pronto():
                return True
            time.sleep(0.05)
        return False

    def escreve(self, arq, **campos):
        """Registro com a forma completa que o vaga.py grava (CAMPOS_FILA sem na_frente); só pid e nasceu variam."""
        self.agora.mkdir(exist_ok=True)
        base = {"etapa": "testando", "desde": "2026-12-24T12:00:00.000000Z", "folha": "T-20261224-passo-de-agora",
                "titulo": TITULO, "projeto": "loja-aurora", "pasta": "/tmp/loja-aurora/folha/passo",
                "supervisor": "sessao-de-teste", "worker": "Elza", "especialista": "agentspec:python:python-developer"}
        arq.write_text(json.dumps({**base, **campos}))

    # ---- fila (vaga.py) ----
    def test_fila_grava_o_passo_com_os_campos(self):
        self.ocupa()
        vaga = self.vaga(["true"])
        self.assertTrue(self.espera(lambda: self.etapas() == ["fila"]), "a espera por vaga não gravou o passo 'fila'")
        ((nome, dados),) = self.registros().items()
        self.assertEqual(nome, f"{vaga.pid}.json")  # um arquivo por processo
        self.assertEqual(set(dados), CAMPOS_FILA)
        self.assertEqual((dados["pid"], dados["nasceu"]), (vaga.pid, starttime(vaga.pid)))
        self.assertEqual((dados["folha"], dados["supervisor"], dados["worker"], dados["especialista"]),
                         ("T-20261224-passo-de-agora", "sessao-de-teste", "Elza", "agentspec:python:python-developer"))
        self.assertEqual(dados["na_frente"], 0)  # 0: ninguém chegou antes
        self.assertRegex(dados["desde"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$")  # ISO com Z (UTC)
        self.assertEqual(stat.S_IMODE((self.agora / nome).stat().st_mode), 0o600)  # modo 600
        self.assertEqual([p.name for p in self.agora.iterdir()], [nome])  # sem .tmp sobrando da troca atômica
        self.libera()
        self.assertEqual(vaga.wait(ESPERA), 0)

    def test_quem_chega_depois_ve_quantos_estao_na_frente(self):
        self.ocupa()
        primeira = self.vaga(["true"])
        self.assertTrue(self.espera(lambda: self.etapas() == ["fila"]))
        segunda = self.vaga(["true"])
        self.assertTrue(self.espera(lambda: len(self.registros()) == 2), "a segunda rodada não entrou na fila")
        por_pid = {d["pid"]: d for d in self.registros().values()}
        self.assertEqual(por_pid[primeira.pid]["na_frente"], 0)  # chegou primeiro: 0 na frente
        self.assertEqual(por_pid[segunda.pid]["na_frente"], 1)  # 1 na frente: a primeira
        self.assertLessEqual(por_pid[primeira.pid]["desde"], por_pid[segunda.pid]["desde"])  # mesmo formato ISO Z
        self.libera()
        self.assertEqual([p.wait(ESPERA) for p in (primeira, segunda)], [0, 0])

    def test_quando_entra_o_comando_ve_a_etapa_e_o_registro_some_ao_fim(self):
        for etapa in ("escrevendo", "conferindo"):  # laço e aceite
            with self.subTest(etapa=etapa):
                self.ocupa()
                cmd = [sys.executable, "-c", VE, str(self.agora), str(self.visto), "0"]
                vaga = self.vaga(cmd, env=self.com_cabecalho(etapa=etapa))
                self.assertTrue(self.espera(lambda: self.etapas() == ["fila"]))
                self.libera()
                self.assertEqual(vaga.wait(ESPERA), 0)
                dados = le_json(self.visto)
                self.assertIsNotNone(dados, "o comando não achou o próprio registro enquanto rodava")
                self.assertEqual((dados["pid"], dados["etapa"]), (vaga.pid, etapa))
                self.assertEqual(set(dados), CAMPOS_ENTRADA)  # na_frente só existe na fila
                self.assertEqual(self.registros(), {})  # e some ao fim
                self.visto.unlink()

    def test_comando_recebe_o_caminho_do_registro_em_FABRICA_AGORA_ARQUIVO(self):
        """O kernel grava as trocas de etapa pelo agora.py, com este caminho exportado pelo vaga.py."""
        cmd = [sys.executable, "-c", "import os, pathlib; pathlib.Path(os.environ['VISTO']).write_text(os.environ.get('FABRICA_AGORA_ARQUIVO', ''))"]
        vaga = self.vaga(cmd, env=self.ambiente(VISTO=str(self.visto)))
        self.assertEqual(vaga.wait(ESPERA), 0)
        self.assertEqual(self.visto.read_text(), str(self.agora / f"{vaga.pid}.json"))

    # ---- fim com erro e com TERM ----
    def test_registro_some_quando_o_comando_sai_com_erro(self):
        vaga = self.vaga([sys.executable, "-c", VE, str(self.agora), str(self.visto), "3"])
        self.assertEqual(vaga.wait(ESPERA), 3)  # o código do comando passa intacto
        dados = le_json(self.visto)
        self.assertIsNotNone(dados, "o comando não achou o próprio registro enquanto rodava")
        self.assertEqual(dados["etapa"], "escrevendo")
        self.assertEqual(self.registros(), {}, "o registro sobrou depois de o comando sair com erro")

    def test_TERM_tira_o_registro_na_fila_e_no_comando(self):
        self.ocupa()
        na_fila = self.vaga(["true"])
        self.assertTrue(self.espera(lambda: self.etapas() == ["fila"]))
        na_fila.send_signal(signal.SIGTERM)
        self.assertEqual(na_fila.wait(ESPERA), 143)  # 143 = 128 + 15 (TERM), como o vaga.py já devolve
        self.assertEqual(self.registros(), {}, "TERM na fila deixou registro")
        self.libera()
        no_comando = self.vaga([sys.executable, "-c", VE, str(self.agora), str(self.visto), "dormir"])
        self.assertTrue(self.espera(self.visto.exists), "o comando não começou")
        no_comando.send_signal(signal.SIGTERM)
        self.assertEqual(no_comando.wait(ESPERA), 143)  # o TERM chega ao comando, que morre por 15
        self.assertEqual(self.registros(), {}, "TERM no comando deixou registro")

    # ---- falha ao gravar nunca para o trabalho ----
    def test_sem_permissao_termina_igual_com_aviso(self):
        self.agora.mkdir()
        self.agora.chmod(0o500)  # sem escrita: criar o arquivo do passo falha
        self.addCleanup(self.agora.chmod, 0o700)
        marca = self.t / "rodou"
        rc, err = self.roda([sys.executable, "-c", f"open({str(marca)!r}, 'w').write('ok')"])
        self.assertEqual(rc, 0, err)
        self.assertEqual(marca.read_text(), "ok")  # o comando rodou inteiro
        self.assertRegex(err, r"(?m)^AVISO")  # um aviso, e segue
        self.assertNotIn("Traceback", err)

    def test_disco_cheio_nao_para_o_comando(self):
        """Disco cheio simulado com RLIMIT_FSIZE de 300 bytes: escrever mais que isso falha com EFBIG.
        Conta medida (json.dumps, como o código grava): registro de passo com titulo de 120 letras = 452 bytes
        (424 com nasceu menor); fila da vaga = 165 bytes; maquina-N e projeto-* = 53 bytes. 300 separa os dois."""
        import resource

        def limite():
            signal.signal(signal.SIGXFSZ, signal.SIG_IGN)  # sem isto o processo morre ao estourar o limite
            resource.setrlimit(resource.RLIMIT_FSIZE, (300, 300))
        marca = self.t / "rodou"
        rc, err = self.roda([sys.executable, "-c", f"open({str(marca)!r}, 'w').write('ok')"],
                            env=self.com_cabecalho(titulo="T" * 120), preexec=limite)
        self.assertEqual(rc, 0, err)
        self.assertEqual(marca.read_text(), "ok")
        self.assertRegex(err, r"(?m)^AVISO")

    def test_cabecalho_ruim_avisa_e_o_comando_segue(self):
        marca = self.t / "rodou"
        rc, err = self.roda([sys.executable, "-c", f"open({str(marca)!r}, 'w').write('ok')"],
                            env=self.ambiente(FABRICA_AGORA_CABECALHO="{não é json"))
        self.assertEqual(rc, 0, err)
        self.assertEqual(marca.read_text(), "ok")
        self.assertRegex(err, r"(?m)^AVISO")
        self.assertNotIn("Traceback", err)

    # ---- morto no meio: fica para trás, e o próximo fundo apaga ----
    def test_morto_no_meio_some_e_o_proximo_fundo_apaga(self):
        self.ocupa()
        vaga = self.vaga(["true"])
        self.assertTrue(self.espera(lambda: self.etapas() == ["fila"]))
        vaga.kill()  # SIGKILL: sem finally, o arquivo fica
        vaga.wait()
        morto = self.agora / f"{vaga.pid}.json"
        self.assertTrue(morto.exists(), "o registro do processo morto sumiu sem o próximo fundo")
        reaproveitado = self.agora / f"{os.getpid()}.json"
        self.escreve(reaproveitado, pid=os.getpid(), nasceu=starttime(os.getpid()) + 1)  # pid de agora, hora de outro
        vivo = self.inicia(["sleep", "60"])
        self.escreve(self.agora / f"{vivo.pid}.json", pid=vivo.pid, nasceu=starttime(vivo.pid))  # de verdade: fica
        self.libera()
        r = subprocess.run([sys.executable, FOLHA, "fundo", "passo", "--espera", "5", "--", "sh", "-c", "true"],
                           cwd=self.repo, env=self.sem("FABRICA_AGORA_CABECALHO"), capture_output=True, text=True,
                           timeout=ESPERA * 3)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertFalse(morto.exists(), "o próximo fundo não apagou o registro do processo morto")
        self.assertFalse(reaproveitado.exists(), "pid reaproveitado (hora de início diferente) conta como vivo")
        self.assertTrue((self.agora / f"{vivo.pid}.json").exists(), "a varredura apagou um processo vivo")

    # ---- legado e pasta padrão ----
    def test_sem_cabecalho_nao_grava_nada(self):
        """Folha aberta por Factory antiga não manda cabeçalho: não grava passo, a página fica como é hoje."""
        self.ocupa()
        vaga = self.vaga(["true"], env=self.sem("FABRICA_AGORA_CABECALHO"))
        self.assertTrue(self.espera(lambda: any((self.t / "vagas").glob("fila-*"))), "a rodada não entrou na fila")
        self.assertEqual(self.registros(), {})
        self.libera()
        _, err = vaga.communicate(timeout=ESPERA)
        self.assertEqual(vaga.returncode, 0)
        self.assertNotIn("AVISO", err)

    def test_pasta_padrao_fica_na_casa_do_usuario(self):
        padrao = self.t / "home" / ".local" / "state" / "fabrica" / "agora"
        self.ocupa()
        vaga = self.vaga(["true"], env=self.sem("FABRICA_AGORA_DIR"))
        self.assertTrue(self.espera(lambda: any(padrao.glob("*.json"))),
                        "sem FABRICA_AGORA_DIR o registro não foi para ~/.local/state/fabrica/agora")
        self.libera()
        self.assertEqual(vaga.wait(ESPERA), 0)


class Etapa(unittest.TestCase):
    """O comando `agora.py etapa <nome>` e o kernel que o chama: a troca escrevendo -> testando, sem rodar laço."""

    def setUp(self):
        self.t = Path(tempfile.mkdtemp(prefix="etapa-"))
        self.addCleanup(shutil.rmtree, self.t, True)
        self.arq = self.t / "1234.json"
        self.arq.write_text(json.dumps({"pid": 1234, "nasceu": 99, "etapa": "escrevendo",
                                        "desde": "2026-12-24T12:00:00.000000Z", "folha": "T-20261224-passo-de-agora",
                                        "titulo": TITULO, "projeto": "loja-aurora", "pasta": "/tmp/loja-aurora/folha/passo",
                                        "supervisor": "sessao-de-teste", "worker": "Elza",
                                        "especialista": "agentspec:python:python-developer"}))
        self.env = {k: v for k, v in os.environ.items() if not k.startswith("FABRICA_")}
        self.env["FABRICA_AGORA_ARQUIVO"] = str(self.arq)

    def agora(self, *args, env=None):
        return subprocess.run([sys.executable, AGORA, *args], env=env or self.env, capture_output=True, text=True,
                              timeout=ESPERA)

    def test_etapa_troca_so_a_etapa_e_o_desde(self):
        r = self.agora("etapa", "testando")
        self.assertEqual(r.returncode, 0, r.stderr)
        dados = json.loads(self.arq.read_text())
        self.assertEqual(dados["etapa"], "testando")
        self.assertEqual((dados["pid"], dados["nasceu"], dados["folha"], dados["titulo"], dados["supervisor"]),
                         (1234, 99, "T-20261224-passo-de-agora", TITULO, "sessao-de-teste"))
        self.assertGreaterEqual(dados["desde"], "2026-12-24T12:00:00.000000Z")  # ISO com Z: compara como texto
        self.assertRegex(dados["desde"], r"Z$")

    def test_sem_arquivo_no_ambiente_ou_sem_registro_sai_zero_e_calado(self):
        env = {k: v for k, v in self.env.items() if k != "FABRICA_AGORA_ARQUIVO"}
        r = self.agora("etapa", "testando", env=env)
        self.assertEqual((r.returncode, r.stdout, r.stderr), (0, "", ""))
        self.arq.unlink()
        r = self.agora("etapa", "testando")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertFalse(self.arq.exists(), "o etapa criou registro que o vaga.py não tinha escrito")

    def test_falha_de_gravacao_sai_zero_com_aviso(self):
        self.arq.chmod(0o400)  # o arquivo existe, mas a troca (arquivo novo + os.replace) falha na pasta
        self.t.chmod(0o500)
        self.addCleanup(self.t.chmod, 0o700)
        r = self.agora("etapa", "testando")
        self.assertEqual(r.returncode, 0, "o comando do kernel não pode mudar o rc do laço")
        self.assertRegex(r.stderr, r"(?m)^AVISO")
        self.assertNotIn("Traceback", r.stderr)

    def test_kernel_chama_o_etapa_antes_e_depois_do_verify(self):
        """Sem rodar laço: o kernel tem a linha `agora.py etapa escrevendo` logo depois de `── attempt` e
        `agora.py etapa testando` logo antes de `OUT="$(verify)"`, as duas com `|| true`."""
        linhas = KERNEL.read_text().splitlines()
        att = [i for i, l in enumerate(linhas) if "── attempt" in l]
        ver = [i for i, l in enumerate(linhas) if l.strip().startswith('OUT="$(verify)"')]
        self.assertEqual((len(att), len(ver)), (1, 1), "marca de tentativa ou de verify mudou de forma")
        esc = [i for i, l in enumerate(linhas) if "agora.py" in l and "etapa escrevendo" in l]
        tes = [i for i, l in enumerate(linhas) if "agora.py" in l and "etapa testando" in l]
        self.assertEqual((len(esc), len(tes)), (1, 1), "o kernel precisa chamar as duas etapas, uma vez cada")
        self.assertTrue(0 < esc[0] - att[0] <= 3, "escrevendo tem de vir logo depois de ── attempt")
        self.assertTrue(0 < ver[0] - tes[0] <= 3, "testando tem de vir logo antes do verify da tentativa")
        for i in (esc[0], tes[0]):
            self.assertIn("|| true", linhas[i], "a chamada não pode mudar o rc nem parar o laço")
            self.assertIn("$SCRIPT_DIR/../../../../bin/agora.py", linhas[i])


class Integracao(test_folha.Base):
    """folha.py de verdade (fundo, aceite, entrega) com cvg e taskspec falsos: o cabeçalho sai da Factory, não do teste."""
    test_ok = None  # herdado do Base de test_folha: não é teste deste módulo

    def setUp(self):
        super().setUp()
        self.visto = Path(self.t.name, "visto.json")
        self.agora = Path(self.t.name, "agora")
        self.env |= {"FABRICA_AGORA_DIR": str(self.agora), "VISTO": str(self.visto),
                     "CVG_CLAUDE_AGENT": "agentspec:python:python-developer", "CLAUDE_CODE_SESSION_ID": "sessao-de-teste"}
        self.env.pop("FABRICA_AGORA_CABECALHO", None)  # nada de cabeçalho à mão: quem monta é a Factory
        self.env["HOME"] = str(Path(self.t.name, "home"))
        self.commit(ISSUE, SPEC)
        self.nascimento("sessao-de-teste")

    def nascimento(self, sessao):
        arq = Path(self.env["CVG_NASCIMENTOS"])
        arq.write_text(json.dumps({"papel": "supervisor", "sessao": sessao, "pasta": str(self.d), "folha": "",
                                   "nome": "Alice", "especialista": "agentspec:architect:genai-architect",
                                   "hora": "2026-12-24T12:00:00Z", "ciclo": None, "despacho": "", "esforco": "",
                                   "modelo": "", "motor": "claude", "orca": "", "pai": ""}) + "\n")

    def visto_json(self):
        return le_json(self.visto)

    def espera_cabecalho_do_laco(self, dados):
        self.assertIsNotNone(dados, "o laço não viu registro nenhum enquanto rodava")
        self.assertEqual(dados["etapa"], "escrevendo")
        self.assertEqual(dados["supervisor"], "sessao-de-teste")  # a sessão do SUPERVISOR, a mesma do nascimento
        self.assertEqual(dados["folha"], "T-20261224-passo-de-agora")
        self.assertEqual(dados["titulo"], TITULO)
        self.assertEqual(dados["projeto"], Path(self.d).name)
        self.assertEqual((dados["worker"], dados["especialista"]), ("Elza", "agentspec:python:python-developer"))
        self.assertTrue(Path(dados["pasta"]).is_relative_to(Path(self.d, ".git", "folha")))

    def test_fundo_do_laco_grava_o_cabecalho_real(self):
        self.falso("cvg", 'cat "$FABRICA_AGORA_DIR"/*.json > "$VISTO" 2>/dev/null\nexit 0\n')
        self.assertIn("PREFLIGHT=OK", self.run_folha("preflight", ISSUE).stdout)
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", ISSUE, "--agent", "claude")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.espera_cabecalho_do_laco(self.visto_json())
        self.assertEqual(list(self.agora.glob("*.json")), [], "o registro sobrou depois do laço")

    def test_aceite_grava_conferindo_com_o_cabecalho_real(self):
        self.run_folha("inicio", ISSUE)
        self.commit("cvg/tasks/_state.yaml", "fila\n")
        base = self.git("rev-parse", "HEAD")
        self.commit("code.txt", "codigo\n")
        self.falso("taskspec", 'cat "$FABRICA_AGORA_DIR"/*.json > "$VISTO" 2>/dev/null\n'
                   'echo sujo >> cvg/tasks/_state.yaml\n'
                   '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\n'
                   f'test -f "$4" || exit 9\necho recibo >> {ISSUE}\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        self.run_folha("aceite", ISSUE, "--base", base, "--espera", "30")
        dados = self.visto_json()
        self.assertIsNotNone(dados, "o aceite não viu registro nenhum enquanto conferia")
        self.assertEqual(dados["etapa"], "conferindo")
        self.assertEqual((dados["supervisor"], dados["folha"]), ("sessao-de-teste", "T-20261224-passo-de-agora"))

    def test_estimate_preflight_e_fundo_comum_nao_gravam(self):
        self.falso("cvg", 'cat "$FABRICA_AGORA_DIR"/*.json > "$VISTO" 2>/dev/null\nexit 0\n')
        self.run_folha("preflight", ISSUE)
        self.assertFalse(self.agora.exists() and any(self.agora.iterdir()), "o preflight gravou passo")
        self.run_folha("fundo", "e", "--espera", "20", "--", "cvg", "loop", "--issue", ISSUE, "--estimate")
        self.assertIsNone(self.visto_json(), "o laço com --estimate gravou passo (não é laço de verdade)")
        self.run_folha("fundo", "n", "--espera", "20", "--", "sh", "-c", "true")
        self.assertFalse(self.agora.exists() and any(self.agora.iterdir()), "fundo comum gravou passo")

    def prepara_entrega(self, aceito):
        """Ordem real: a folha abriu (estado em .git/folha), o `fim` apagou o estado, e a entrega roda do branch de
        trabalho. O spec T-... entra no branch com `accepted: <aceito>`; a base é `main`, sem o spec."""
        self.git("branch", "-M", "main")
        self.git("checkout", "-q", "-b", "task/passo-de-agora")
        self.commit("tasks/T-20261224-passo-de-agora.md", SPEC.replace("effort: S\n", f"effort: S\naccepted: {aceito}\n", 1))
        estado = Path(self.d, ".git", "folha", "passo-de-agora.json")
        estado.parent.mkdir(parents=True)
        estado.write_text(json.dumps({"task": "passo-de-agora", "raiz": str(self.d), "size": "S", "estimate_min": 10,
                                      "supervisor": {"sessao": "sessao-de-teste",
                                                     "especialista": "agentspec:architect:genai-architect"}}))
        self.nascimento("sessao-reserva")  # reserva: o env da sessão tem de vencer
        estado.unlink()  # o `fim` apaga o estado: é disso que a entrega precisa se virar sem ele
        self.assertEqual(list(Path(self.d, ".git", "folha").glob("*.json")), [], "o estado sobrou depois do fim")
        shim = Path(self.t.name, "shim")
        shim.mkdir()
        real = shutil.which("git", path=self.env["PATH"])
        (shim / "git").write_text(  # grava o registro que existe no `git status` (primeiro passo da entrega)
            "#!/bin/sh\n"
            "if [ \"$1\" = status ]; then cat \"$FABRICA_AGORA_DIR\"/*.json > \"$VISTO\" 2>/dev/null; fi\n"
            f"exec {real} \"$@\"\n")
        (shim / "git").chmod(0o755)
        env = {**self.env, "PATH": f"{shim}{os.pathsep}{self.env['PATH']}"}
        return subprocess.run([sys.executable, ENTREGA, "--bump", "patch"], cwd=self.d, env=env, capture_output=True,
                              text=True, timeout=ESPERA * 3)

    def test_entrega_depois_do_fim_deriva_o_cabecalho_do_spec_aceito(self):
        r = self.prepara_entrega("true")
        self.assertNotEqual(r.returncode, 0)  # sem origin: para antes de publicar
        dados = self.visto_json()
        self.assertIsNotNone(dados, "a entrega depois do fim não gravou o passo 'entregando'")
        self.assertEqual(dados["etapa"], "entregando")
        self.assertEqual(dados["supervisor"], "sessao-de-teste")  # o env da sessão do SUPERVISOR, não o nascimento
        self.assertEqual(dados["folha"], "T-20261224-passo-de-agora")
        self.assertEqual(dados["titulo"], TITULO)
        self.assertEqual((dados["worker"], dados["especialista"]), ("Elza", "agentspec:python:python-developer"))
        self.assertEqual(dados["projeto"], Path(self.d).name)
        self.assertTrue(Path(dados["pasta"]).is_relative_to(Path(self.d, ".git", "folha")))
        self.assertEqual(list(self.agora.glob("*.json")), [], "o registro da entrega sobrou depois de sair")

    def test_sem_spec_aceito_nao_grava_e_a_entrega_segue(self):
        r = self.prepara_entrega("false")
        self.assertNotEqual(r.returncode, 0)  # a entrega continua parando como parava
        self.assertIsNone(self.visto_json(), "gravou passo sem spec aceito no branch")
        self.assertNotIn("entregando", r.stdout + r.stderr)  # nem aviso de passo: o comportamento de hoje

def tearDownModule():
    """A pasta de verdade não recebeu nada destes testes: nenhum processo criado aqui tem registro lá."""
    achados = [p for p in NOSSOS_PIDS if (REAL / f"{p}.json").exists()]
    if achados:
        raise AssertionError(f"registro de processo de teste na pasta de verdade: {REAL} {achados}")


if __name__ == "__main__":
    unittest.main()
