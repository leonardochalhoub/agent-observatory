#!/usr/bin/env python3
"""Ordem do Vigia (T-20261224-vigia-ordem): o SUPERVISOR recebe a ordem pela pasta, em até 2 min (R-2, A-2).

Hermético: HOME, TMPDIR, FABRICA_VIGIA_DIR, FABRICA_VAGAS_DIR, FABRICA_AGORA_DIR, FABRICA_DESEMPENHO_DIR e
CVG_NASCIMENTOS são pastas temporárias; `orca` é sempre um script falso (ORCA_CLI_COMMAND); nenhum modelo é chamado.
Só mata os processos que cria."""
import os, re, shutil, stat, subprocess, sys, tempfile, time, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ORDENS, FOLHA, ESPERA = HERE / "ordens.py", HERE / "folha.py", HERE / "espera.sh"
AGORA = "2026-12-24T12:02:00Z"  # 2 min depois da ordem das 12:00 (R-7, v2)
ISO_Z = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
# orca falso: grava a chamada; falha quando o item pedido em FAKE_ORCA_FALHA for enviado
ORCA_FALSO = ('#!/bin/sh\necho "$*" >> "$FAKE_ORCA_LOG"\n'
              'case "$*" in *"--item $FAKE_ORCA_FALHA "*) exit 1;; esac\nexit 0\n')


class Caso(unittest.TestCase):
    def setUp(self):
        self.t = Path(tempfile.mkdtemp(prefix="vigia-ordem-"))
        self.addCleanup(shutil.rmtree, self.t, True)
        self.procs = []
        self.addCleanup(self.mata)
        for pasta in ("home", "tmp", "bin", "vagas", "agora", "desempenho"):
            (self.t / pasta).mkdir()
        self.orca = self.t / "bin" / "orca"
        self.orca.write_text(ORCA_FALSO)
        self.orca.chmod(0o755)
        self.log = self.t / "orca.log"
        self.vigia = self.t / "vigia"
        self.ordens = self.vigia / "ordens"
        self.repo = self.t / "repo"
        self.repo.mkdir()
        for args in (("init", "-q"), ("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "base")):
            subprocess.run(["git", "-C", str(self.repo), *args], check=True)

    def mata(self):
        for p in self.procs:
            if p.poll() is None:
                p.kill()
                p.wait()

    def ambiente(self, sessao=None, **extra):
        env = {k: v for k, v in os.environ.items()
               if not k.startswith(("CLAUDE_CODE_", "ORCA_", "FABRICA_", "CVG_", "FAKE_", "SEGUNDOS", "MINUTOS", "SEM_"))}
        env |= {"HOME": str(self.t / "home"), "TMPDIR": str(self.t / "tmp"), "FABRICA_VIGIA_DIR": str(self.vigia),
                "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "FABRICA_AGORA_DIR": str(self.t / "agora"),
                "FABRICA_DESEMPENHO_DIR": str(self.t / "desempenho"), "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"),
                "FABRICA_MEM_MIN_GB": "0", "ORCA_CLI_COMMAND": str(self.orca), "FAKE_ORCA_LOG": str(self.log),
                "FAKE_ORCA_FALHA": "", "SEM_CORREIO": "1", "SEM_WORKER": "1"}
        if sessao:
            env["CLAUDE_CODE_SESSION_ID"] = sessao
        return env | extra

    def roda(self, *args, env=None):
        return subprocess.run([sys.executable, *args], env=env or self.ambiente("S"), cwd=self.repo, capture_output=True, text=True, timeout=60)

    def manda(self, sessao="S", tarefa="12", motivo="sem commit ha 2 min", texto="Confira e responda com folha.py ordem.",
              dona="bot:abc", env=None):
        args = [str(ORDENS), "manda", "--sessao", sessao, "--tarefa", tarefa, "--motivo", motivo, "--texto", texto]
        if dona is not None:
            args += ["--dona", dona]
        return self.roda(*args, env=env)

    def cobra(self, agora=AGORA, env=None):
        return self.roda(str(ORDENS), "cobra", "--agora", agora, env=env)

    def ordem_escrita(self, sessao, hora, tarefa="12", dona="bot:abc", motivo="sem commit ha 2 min"):
        """Ordem escrita à mão no formato do contrato: para testar idade, quebra e dona sem depender do `manda`."""
        self.ordens.mkdir(parents=True, exist_ok=True)
        arq = self.ordens / f"{sessao}.md"
        arq.write_text(f"hora: {hora}\ntarefa: {tarefa}\ndona: {dona}\nmotivo: {motivo}\n\ntexto da ordem\n")
        arq.chmod(0o600)
        return arq

    def envios(self):
        return self.log.read_text().splitlines() if self.log.exists() else []


class Manda(Caso):
    def test_grava_cabecalho_e_texto_em_arquivo_600(self):
        r = self.manda(motivo="sem commit ha 2 min", texto="Pare e responda.")
        self.assertEqual(r.returncode, 0, r.stderr)
        arq = self.ordens / "S.md"
        self.assertTrue(arq.exists())
        self.assertEqual(stat.S_IMODE(arq.stat().st_mode), 0o600)
        linhas = arq.read_text().splitlines()
        self.assertRegex(linhas[0], r"^hora: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
        self.assertEqual(linhas[1:4], ["tarefa: 12", "dona: bot:abc", "motivo: sem commit ha 2 min"])
        self.assertEqual(linhas[4], "")
        self.assertIn("Pare e responda.", "\n".join(linhas[5:]))
        self.assertEqual([p.name for p in self.ordens.iterdir() if p.suffix == ".tmp"], [])

    def test_sessao_com_caractere_proibido_e_recusada_sem_gravar(self):
        self.assertEqual(self.manda(sessao="S").returncode, 0)  # a sessão boa grava: prova que o comando existe
        for ruim in ("../fora", "a b", "x/y", ""):
            with self.subTest(sessao=ruim):
                r = self.manda(sessao=ruim)
                self.assertEqual(r.returncode, 2)
        self.assertEqual(sorted(p.name for p in self.ordens.iterdir()), ["S.md"])
        self.assertFalse((self.vigia / "fora.md").exists())

    def test_segunda_ordem_sem_resposta_acrescenta_motivo_e_mantem_a_hora(self):
        self.assertEqual(self.manda(motivo="primeiro sinal").returncode, 0)
        hora1 = (self.ordens / "S.md").read_text().splitlines()[0]
        time.sleep(1.1)
        self.assertEqual(self.manda(motivo="segundo sinal").returncode, 0)
        self.assertEqual(self.manda(motivo="segundo sinal").returncode, 0)  # motivo igual não duplica
        linhas = (self.ordens / "S.md").read_text().splitlines()
        self.assertEqual(sorted(p for p in self.ordens.iterdir()), [self.ordens / "S.md"])
        self.assertEqual(linhas[0], hora1)
        self.assertEqual([l for l in linhas if l.startswith("motivo: ")], ["motivo: primeiro sinal", "motivo: segundo sinal"])

    def test_ordem_respondida_e_substituida_e_apaga_o_lida(self):
        self.assertEqual(self.manda(motivo="antiga").returncode, 0)
        lida = self.ordens / "S.lida"
        lida.write_text("2026-12-24T12:00:00Z\nfeito\n")
        self.assertEqual(self.manda(motivo="nova").returncode, 0)
        self.assertFalse(lida.exists())
        self.assertIn("motivo: nova", (self.ordens / "S.md").read_text())
        self.assertNotIn("motivo: antiga", (self.ordens / "S.md").read_text())

    def test_quebra_de_linha_vira_espaco(self):
        self.assertEqual(self.manda(motivo="sem commit\nha 2 min", tarefa="12\n13").returncode, 0)
        linhas = (self.ordens / "S.md").read_text().splitlines()
        self.assertIn("motivo: sem commit ha 2 min", linhas)
        self.assertEqual([l for l in linhas if l.startswith("tarefa: ")], ["tarefa: 12 13"])


class Cobra(Caso):
    def test_dois_minutos_exatos_cobra_uma_vez(self):
        self.ordem_escrita("S", "2026-12-24T12:00:00Z")  # 2 min exatos antes de AGORA
        r = self.cobra()
        self.assertEqual(r.returncode, 0, r.stderr)
        envios = self.envios()
        self.assertEqual(len(envios), 1)
        self.assertIn("orchestration send --to bot:abc --item 12 --type handoff", envios[0])
        self.assertIn("sem commit ha 2 min", envios[0])
        self.assertTrue((self.ordens / "S.avisada").exists())
        self.assertEqual(self.cobra().returncode, 0)
        self.assertEqual(len(self.envios()), 1, "não repete o aviso")

    def test_um_minuto_e_cinquenta_e_nove_segundos_nao_cobra(self):
        self.ordem_escrita("S", "2026-12-24T12:00:01Z")  # 1 min 59 s: ainda não cobra
        self.assertEqual(self.cobra().returncode, 0)
        self.assertEqual(self.envios(), [])
        self.assertFalse((self.ordens / "S.avisada").exists())

    def test_idade_negativa_conta_zero(self):
        self.ordem_escrita("S", "2026-12-24T12:30:00Z")
        self.assertEqual(self.cobra().returncode, 0)
        self.assertEqual(self.envios(), [])

    def test_ordem_lida_nao_cobra(self):
        self.ordem_escrita("S", "2026-12-24T11:00:00Z")
        (self.ordens / "S.lida").write_text("2026-12-24T11:05:00Z\nfeito\n")
        self.assertEqual(self.cobra().returncode, 0)
        self.assertEqual(self.envios(), [])

    def test_falha_do_envio_avisa_no_stderr_e_nao_marca(self):
        self.ordem_escrita("S", "2026-12-24T11:00:00Z", tarefa="13")
        r = self.cobra(env=self.ambiente("S", FAKE_ORCA_FALHA="13"))
        self.assertEqual(r.returncode, 0)
        self.assertIn("AVISO", r.stderr)
        self.assertFalse((self.ordens / "S.avisada").exists())

    def test_falha_de_uma_ordem_nao_para_as_outras(self):
        self.ordem_escrita("A", "2026-12-24T11:00:00Z", tarefa="13")
        self.ordem_escrita("B", "2026-12-24T11:00:00Z", tarefa="14")
        r = self.cobra(env=self.ambiente("S", FAKE_ORCA_FALHA="13"))
        self.assertEqual(r.returncode, 0)
        self.assertFalse((self.ordens / "A.avisada").exists())
        self.assertTrue((self.ordens / "B.avisada").exists())
        self.assertEqual(len(self.envios()), 2)

    def test_ordem_sem_dona_avisa_e_nao_envia(self):
        self.ordem_escrita("S", "2026-12-24T11:00:00Z", dona="")
        r = self.cobra()
        self.assertEqual(r.returncode, 0)
        self.assertIn("AVISO", r.stderr)
        self.assertEqual(self.envios(), [])
        self.assertFalse((self.ordens / "S.avisada").exists())

    def test_arquivo_sem_hora_legivel_e_pulado_e_contado(self):
        self.ordem_escrita("S", "isso-nao-e-hora")
        self.ordem_escrita("B", "2026-12-24T11:00:00Z", tarefa="14")
        r = self.cobra()
        self.assertEqual(r.returncode, 0)
        self.assertIn("AVISO", r.stderr)
        self.assertEqual(len(self.envios()), 1)
        self.assertNotIn("Traceback", r.stderr)

    def test_ordem_nova_depois_da_respondida_apaga_o_avisada(self):
        self.ordem_escrita("S", "2026-12-24T11:00:00Z")
        self.assertEqual(self.cobra().returncode, 0)
        self.assertTrue((self.ordens / "S.avisada").exists())
        (self.ordens / "S.lida").write_text("2026-12-24T11:05:00Z\nfeito\n")
        self.assertEqual(self.manda(motivo="nova").returncode, 0)
        self.assertFalse((self.ordens / "S.avisada").exists())

    def test_trecho_novo_em_ordem_sem_resposta_nao_avisa_de_novo(self):  # o aviso sai uma vez por ordem
        self.ordem_escrita("S", "2026-12-24T11:00:00Z")
        self.assertEqual(self.cobra().returncode, 0)
        self.assertEqual(len(self.envios()), 1)
        for motivo in ("passou do previsto", "teste repetido"):
            self.assertEqual(self.manda(motivo=motivo, texto="Trecho novo.").returncode, 0)
            self.assertTrue((self.ordens / "S.avisada").exists())
            self.assertEqual(self.cobra().returncode, 0)
        self.assertEqual(len(self.envios()), 1, "a mesma ordem avisou a conversa dona mais de uma vez")

    def test_ordem_que_nasceu_respondida_avisa_uma_vez_quando_ganha_fato_novo(self):
        self.ordem_escrita("S", "2026-12-24T11:00:00Z")
        (self.ordens / "S.avisada").write_text("ja respondida\n")
        self.assertEqual(self.manda(motivo="passou do previsto").returncode, 0)
        self.assertFalse((self.ordens / "S.avisada").exists())

    def test_a_ordem_termina_com_o_comando_de_resposta_uma_vez(self):
        self.assertEqual(self.manda(texto="Primeiro.").returncode, 0)
        self.assertEqual(self.manda(motivo="passou do previsto", texto="Segundo.").returncode, 0)
        linhas = (self.ordens / "S.md").read_text().strip().splitlines()
        comando = [l for l in linhas if l.startswith("Responda com: python3 ~/fabrica/bin/folha.py ordem --efeito ")]
        self.assertEqual(len(comando), 1, linhas)
        self.assertEqual(linhas[-1], comando[0], "o comando fica no fim, depois do trecho novo")
        self.assertIn("--causa", comando[0])
        self.assertIn("Segundo.", linhas)
        bloco = self.roda(str(FOLHA), "fundo", "teste", "--leve", "--de-novo", "--espera", "5", "--", "true").stderr
        self.assertEqual(bloco.count("Responda com:"), 1, bloco)


class Responde(Caso):
    def test_ordem_grava_o_lida_com_hora_e_resposta(self):
        self.assertEqual(self.manda().returncode, 0)
        r = self.roda(str(FOLHA), "ordem", "--efeito", "nada", "fiz o commit", env=self.ambiente("S"))
        self.assertEqual(r.returncode, 0, r.stderr)
        linhas = (self.ordens / "S.lida").read_text().splitlines()
        self.assertRegex(linhas[0], r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
        self.assertIn("fiz o commit", "\n".join(linhas[1:]))

    def test_resposta_so_com_espacos_recusa(self):
        self.assertEqual(self.manda().returncode, 0)
        r = self.roda(str(FOLHA), "ordem", "--efeito", "nada", "   ", env=self.ambiente("S"))
        self.assertEqual(r.returncode, 2)
        self.assertFalse((self.ordens / "S.lida").exists())

    def test_sem_ordem_pendente_sai_1_com_frase(self):
        r = self.roda(str(FOLHA), "ordem", "--efeito", "nada", "fiz", env=self.ambiente("S"))
        self.assertEqual(r.returncode, 1)
        self.assertTrue(r.stderr.strip())


class BlocoDoVigia(Caso):
    def comando(self, *cmd, env=None):
        return self.roda(str(FOLHA), "fundo", "teste", "--leve", "--de-novo", "--espera", "5", "--", *cmd, env=env)

    def test_fundo_mostra_a_ordem_no_stderr_e_o_comando_de_resposta(self):
        base = self.comando("true")
        self.assertEqual(self.manda(motivo="sem commit ha 2 min").returncode, 0)
        r = self.comando("true")
        self.assertIn("ORDEM DO VIGIA", r.stderr)
        self.assertIn("sem commit ha 2 min", r.stderr)
        self.assertIn('ordem --efeito ', r.stderr)
        self.assertIn("folha.py", r.stderr)
        self.assertEqual((r.returncode, r.stdout), (base.returncode, base.stdout))

    def test_no_mesmo_pipe_a_ordem_vem_depois_da_saida_com_motivo_e_arquivo(self):
        self.assertEqual(self.manda(motivo="sem commit ha 2 min").returncode, 0)
        env = self.ambiente("S")
        env.pop("PYTHONUNBUFFERED", None)  # o defeito só aparece com o stdout em buffer
        r = subprocess.run([sys.executable, str(FOLHA), "fundo", "teste", "--leve", "--de-novo", "--espera", "5", "--", "echo", "saida"],
                           env=env, cwd=self.repo, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=60)
        linhas = r.stdout.strip().splitlines()
        self.assertLess(linhas.index("saida"), linhas.index("ORDEM DO VIGIA"), r.stdout)
        self.assertIn("motivo: sem commit ha 2 min", linhas[-1])
        self.assertIn(str(self.ordens / "S.md"), linhas[-1])

    def test_rc_e_saida_iguais_quando_o_comando_falha(self):
        for cmd in (("sh", "-c", "echo saida; exit 3"),):
            with self.subTest(cmd=cmd):
                base = self.comando(*cmd)
                self.assertEqual(self.manda().returncode, 0)
                r = self.comando(*cmd)
                self.assertEqual((r.returncode, r.stdout), (base.returncode, base.stdout))
                self.assertIn("ORDEM DO VIGIA", r.stderr)

    def test_sem_sessao_ou_sem_ordem_nada_muda(self):
        base = self.comando("true", env=self.ambiente())
        self.assertEqual(self.manda(sessao="OUTRA").returncode, 0)
        r = self.comando("true", env=self.ambiente())  # sem CLAUDE_CODE_SESSION_ID: não é a sessão da ordem
        self.assertNotIn("ORDEM DO VIGIA", r.stderr)
        self.assertEqual((r.returncode, r.stdout, r.stderr), (base.returncode, base.stdout, base.stderr))

    def test_ordem_respondida_nao_aparece(self):
        self.assertEqual(self.manda().returncode, 0)
        self.assertEqual(self.roda(str(FOLHA), "ordem", "--efeito", "nada", "feito", env=self.ambiente("S")).returncode, 0)
        self.assertNotIn("ORDEM DO VIGIA", self.comando("true").stderr)

    def test_falha_ao_ler_a_ordem_vira_aviso_sem_mudar_o_rc(self):
        base = self.comando("true")
        (self.ordens / "S.md").mkdir(parents=True)  # ordem ilegível: a leitura falha
        r = self.comando("true")
        self.assertEqual((r.returncode, r.stdout), (base.returncode, base.stdout))
        self.assertIn("AVISO", r.stderr)
        self.assertNotIn("Traceback", r.stderr)

    def test_ordem_nascida_durante_o_comando_sai_no_fim(self):
        p = subprocess.Popen([sys.executable, str(FOLHA), "fundo", "teste", "--leve", "--espera", "10", "--", "sleep", "3"],
                             env=self.ambiente("S"), cwd=self.repo, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        self.procs.append(p)
        time.sleep(0.5)
        self.assertEqual(self.manda(motivo="nasceu no meio").returncode, 0)
        out, err = p.communicate(timeout=60)
        self.assertEqual(p.returncode, 0)
        self.assertIn("ORDEM DO VIGIA", err)
        self.assertIn("nasceu no meio", err)


class Espera(Caso):
    def espera(self, env):
        p = subprocess.Popen(["bash", str(ESPERA)], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        self.procs.append(p)
        return p

    def test_volta_na_hora_com_ordem_que_ja_existe(self):
        self.assertEqual(self.manda().returncode, 0)
        t0 = time.monotonic()
        r = subprocess.run(["bash", str(ESPERA)], env=self.ambiente("S", SEGUNDOS="20"), capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertLess(time.monotonic() - t0, 10)
        self.assertTrue(r.stdout.startswith("ORDEM"), r.stdout)
        self.assertIn("tarefa: 12", r.stdout)

    def test_a2_supervisor_de_teste_recebe_a_ordem_de_outra_conversa(self):
        # A-2: o SUPERVISOR de teste espera em espera.sh; outra conversa (outra sessão) manda a ordem
        p = self.espera(self.ambiente("S", SEGUNDOS="60"))
        time.sleep(1)
        t0 = time.monotonic()
        r = self.manda(sessao="S", env=self.ambiente("OUTRA"))
        self.assertEqual(r.returncode, 0, r.stderr)
        out, err = p.communicate(timeout=30)
        self.assertEqual(p.returncode, 0, err)
        self.assertLess(time.monotonic() - t0, 15)
        self.assertTrue(out.startswith("ORDEM"), out)
        self.assertIn("motivo: sem commit ha 2 min", out)

    def test_ordem_respondida_nao_faz_voltar(self):
        self.assertEqual(self.manda().returncode, 0)
        (self.ordens / "S.lida").write_text("2026-12-24T12:00:00Z\nfeito\n")
        r = subprocess.run(["bash", str(ESPERA)], env=self.ambiente("S", SEGUNDOS="2"), capture_output=True, text=True, timeout=60)
        self.assertFalse(r.stdout.startswith("ORDEM"), r.stdout)

    def test_sem_pares_e_com_limite_em_segundos(self):
        r = subprocess.run(["bash", str(ESPERA)], env=self.ambiente("S", SEGUNDOS="2"), capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, "zero pares de arquivo/padrão é válido e o limite SEGUNDOS vale")
        self.assertNotIn("uso:", r.stdout + r.stderr)

    def test_arquivo_com_padrao_continua_valendo(self):
        arq = self.t / "rodada.log"
        arq.write_text("comeca\n")
        p = subprocess.Popen(["bash", str(ESPERA), str(arq), "^PRONTO"], env=self.ambiente("S", MINUTOS="1"),
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        self.procs.append(p)
        time.sleep(1)
        with arq.open("a") as f:
            f.write("PRONTO\n")
        out, _ = p.communicate(timeout=30)
        self.assertIn("MUDOU", out)


class EsperaDeSempre(Caso):
    """A espera da Factory é a de sempre, com a ordem a mais: nada do que ela fazia pode sumir."""
    def sobe(self, *pares, **extra):
        env = self.ambiente("S", **{"SEGUNDOS": "30"} | extra)
        p = subprocess.Popen(["bash", str(ESPERA), *map(str, pares)], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        self.procs.append(p)
        return p

    def arquivo(self, texto="comeca\n"):
        arq = self.t / "rodada.log"
        arq.write_text(texto)
        return arq

    def test_e_executavel(self):
        self.assertTrue(os.access(ESPERA, os.X_OK))

    def test_linha_de_erro_volta_mesmo_fora_do_padrao(self):
        arq = self.arquivo()
        p = self.sobe(arq, "^PRONTO")
        time.sleep(1)
        with arq.open("a") as f:
            f.write("PAROU: nao deu\n")
        out, _ = p.communicate(timeout=20)
        self.assertIn("MUDOU", out)
        self.assertIn("PAROU: nao deu", out)

    def test_programa_que_ja_acabou_nao_e_esperado(self):
        out, _ = self.sobe(self.arquivo("ACEITE=OK\n"), "^ACEITE").communicate(timeout=20)
        self.assertIn("JÁ TINHA ACABADO", out)

    def test_worker_que_termina_faz_voltar(self):
        pasta = self.t / "home/.claude/projects/x/S/subagents"
        pasta.mkdir(parents=True)
        p = self.sobe(SEM_WORKER="")
        time.sleep(1)
        (pasta / "agent-a.meta.json").write_text('{"description":"Davi: folha","finished":true}')
        out, _ = p.communicate(timeout=20)
        self.assertIn("WORKER TERMINOU", out)

    def test_mensagem_faz_voltar(self):
        self.orca.write_text('#!/bin/sh\necho \'{"subject":"oi"}\'\n')
        out, _ = self.sobe(SEM_CORREIO="").communicate(timeout=20)
        self.assertIn("MENSAGEM", out)

    def test_no_limite_diz_que_nada_mudou(self):
        out, _ = self.sobe(SEGUNDOS="2").communicate(timeout=20)
        self.assertIn("NADA MUDOU", out)

    def test_a_ordem_diz_como_responder(self):
        self.assertEqual(self.manda().returncode, 0)
        out, _ = self.sobe().communicate(timeout=20)
        self.assertIn('folha.py ordem --efeito ', out)


if __name__ == "__main__":
    unittest.main()
