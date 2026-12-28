#!/usr/bin/env python3
"""Vigia, parte 3 (T-20261224-vigia-chama): a chamada ao modelo, a escada, o custo e o especialista (R-3, R-4, R-6, R-8).

Hermético: reaproveita as fixtures de test_vigia (repositório, Orca falso, desempenho, registros). O `claude` é um
script falso (FABRICA_VIGIA_CLAUDE) que grava argv e stdin e devolve o envelope JSON configurado pelo teste. Nenhum
modelo de verdade. Todo dado de relógio nasce no setUp de cada caso (AGORA é trocado ali). Só mata o que cria."""
import json, os, subprocess, sys, time, unittest
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (fixtures e Caso; ha() lê tv.AGORA, trocado no setUp)

ROOT = HERE.parent  # raiz da árvore da Factory (bin/ está dentro dela): agentes/ e skills/ ficam aqui
FIXA = "Se for parar um laço, guarde o código dele antes."
CLAUDE_FALSO = ('#!/bin/sh\n'
                'printf "%s\\0" "$@" >> "$FAKE_CLAUDE_ARGV"\n'
                'cat >> "$FAKE_CLAUDE_STDIN"\n'
                'echo "--" >> "$FAKE_CLAUDE_STDIN"\n'
                'echo x >> "$FAKE_CLAUDE_CHAMADAS"\n'
                'if [ -f "$FAKE_CLAUDE_DORME" ]; then sleep 60 & echo $! > "$FAKE_SLEEP_PID"; '
                'echo $$ > "$FAKE_CLAUDE_PID"; wait; fi\n'
                'if [ -f "$FAKE_CLAUDE_RC" ]; then exit "$(cat "$FAKE_CLAUDE_RC")"; fi\n'
                'cat "$FAKE_CLAUDE_SAIDA"\n')


class Chama(tv.Caso):
    SESSAO = f"C{os.getpid()}"  # sessão só deste processo: a suíte roda arquivos em paralelo e o Vigia lê /proc

    def estimativa(self, n, quando, previsto=60, sessao=None):
        super().estimativa(n, quando, previsto, sessao or self.SESSAO)

    def folha(self, slug="passo", sessao=None, **extra):
        super().folha(slug, sessao or self.SESSAO, **extra)

    def conversa(self, quando, sessao=None):
        super().conversa(quando, sessao or self.SESSAO)

    def setUp(self):
        tv.AGORA = datetime.now(timezone.utc).replace(microsecond=0)  # relógio deste caso, nasce aqui
        super().setUp()
        self.claude = self.bin / "claude"
        self.claude.write_text(CLAUDE_FALSO)
        self.claude.chmod(0o755)
        self.argv, self.stdin = self.t / "argv.txt", self.t / "stdin.txt"
        self.chamadas, self.saida = self.t / "claude-chamadas.txt", self.t / "saida.json"
        self.dorme, self.rc = self.t / "dorme", self.t / "rc"
        self.md = self.vigia / "ordens" / f"{self.SESSAO}.md"
        self.lida = self.vigia / "ordens" / f"{self.SESSAO}.lida"
        self.responde()
        self.comando_vivo()

    def comando_vivo(self, sessao=None):
        sessao = sessao or self.SESSAO
        # Um comando rodando na sessão (CLAUDE_CODE_SESSION_ID): sem ele o Vigia não chama o modelo (R-11). Morto no fim.
        self.folha()
        (self.repo / "mudou.txt").write_text("x")
        p = subprocess.Popen(["bash", "-c", "exec -a pytest sleep 600"], env={"PATH": os.environ["PATH"], "CLAUDE_CODE_SESSION_ID": sessao},
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        self.procs.append(p)

    def ambiente(self, **extra):
        base = {"FABRICA_VIGIA_TESTE_S": "0", "FABRICA_VIGIA_SEM_MODELO": "0", "FABRICA_VIGIA_CLAUDE": str(self.claude),
                "FAKE_CLAUDE_ARGV": str(self.argv), "FAKE_CLAUDE_STDIN": str(self.stdin),
                "FAKE_CLAUDE_CHAMADAS": str(self.chamadas), "FAKE_CLAUDE_SAIDA": str(self.saida),
                "FAKE_CLAUDE_DORME": str(self.dorme), "FAKE_CLAUDE_RC": str(self.rc),
                "FAKE_CLAUDE_PID": str(self.t / "claude.pid")}
        return super().ambiente(**(base | extra))

    # --- o que o modelo responde ----------------------------------------------------------------------
    def responde(self, necessario=False, motivo="teste que não toca a mudança", ordem="Tire esta suíte desta rodada.",
                 custo=0.02, modelo="claude-haiku-5-5", bruto=None):
        """Envelope do `claude -p --output-format json`: `result` traz o JSON do modelo, cercado por ```."""
        if bruto is not None:
            self.saida.write_text(bruto)
            return
        dado = {"necessario": necessario, "motivo": motivo, "ordem": ordem}
        envelope = {"type": "result", "result": "```json\n" + json.dumps(dado, ensure_ascii=False) + "\n```",
                    "total_cost_usd": custo, "modelUsage": {modelo: {"costUSD": custo}}}
        self.saida.write_text(json.dumps(envelope))

    def linhas(self):
        arq = self.vigia / "chamadas.jsonl"
        return [json.loads(l) for l in arq.read_text().splitlines() if l.strip()] if arq.exists() else []

    def claude_vezes(self):
        return self.chamadas.read_text().count("x") if self.chamadas.exists() else 0

    def memoria_mtime(self):
        arq = self.vigia / "memoria.json"
        return arq.stat().st_mtime_ns if arq.exists() else None

    def espera_ciclos(self, k):
        """Espera `k` rodadas do laço: cada uma regrava memoria.json (condição, não tempo fixo)."""
        self.assertTrue(self.espera(lambda: self.memoria_mtime() is not None, 10))
        visto = self.memoria_mtime()
        for _ in range(k):
            self.assertTrue(self.espera(lambda: self.memoria_mtime() != visto, 10), "o laço não rodou")
            visto = self.memoria_mtime()

    def espera_chamadas(self, n):
        self.assertTrue(self.espera(lambda: len(self.linhas()) >= n and self.md.exists(), 20),
                        f"esperava {n} chamada(s) e a ordem")

    def avanca(self, n):
        """Respondida há 3 min (2 min ou mais), sem commit novo: a próxima chamada sobe um nível."""
        if self.md.exists():
            antes = self.md.stat().st_mtime_ns
            self.lida.write_text(tv.iso(tv.ha(minutes=3)) + "\nfiz o que deu\n")
            self.etapa_vencida()  # tarefa 314: o que sobe a escada é uma etapa nova vencida
            self.assertTrue(self.espera(lambda: self.md.stat().st_mtime_ns != antes and len(self.linhas()) >= n, 20))
        else:
            self.espera_chamadas(n)

    def roda(self, **extra):
        self.liga(True)
        return self.sobe(**({"FABRICA_VIGIA_CICLO_S": "1"} | extra))

    def para(self, p):
        p.terminate()
        p.wait(timeout=10)

    def sinal_de_tempo(self, n=7, previsto=60):
        self.sinais_padrao_para_tempo(n)
        return n


class Escada(Chama):
    def test_argv_do_modelo_e_nivel_low(self):
        self.sinal_de_tempo(51)
        p = self.roda()
        self.espera_chamadas(1)
        self.para(p)
        argv = self.argv.read_text().split("\0")
        for trecho in ("-p", "--model", "haiku", "--effort", "low", "--output-format", "json", "--tools"):
            self.assertIn(trecho, argv)
        linha = self.linhas()[0]
        self.assertEqual((linha["tarefa"], linha["nivel"], linha["necessario"], linha["ordem"]), (51, "low", False, True))
        self.assertEqual(linha["modelo"], "claude-haiku-5-5")
        self.assertFalse(linha.get("modelo_errado", False))
        self.assertIn(FIXA, self.md.read_text())

    def test_escada_low_medium_high_uma_linha_cada(self):  # A-3
        self.sinal_de_tempo(52)
        p = self.roda()
        self.espera_chamadas(1)
        for n in (2, 3):
            self.avanca(n)
        self.para(p)
        self.assertEqual([l["nivel"] for l in self.linhas()], ["low", "medium", "high"])
        self.assertEqual(self.claude_vezes(), 3)

    def test_sem_resposta_nao_gera_nova_chamada(self):
        self.sinal_de_tempo(53)
        p = self.roda()
        self.espera_chamadas(1)
        self.espera_ciclos(2)
        self.para(p)
        self.assertEqual(len(self.linhas()), 1)

    def test_commit_novo_volta_a_low(self):
        self.sinal_de_tempo(54)
        p = self.roda()
        self.espera_chamadas(1)
        self.avanca(2)
        self.commit(tv.ha(seconds=20))  # mudança nova na raiz: a escada recomeça
        self.lida.write_text(tv.iso(tv.ha(minutes=3)) + "\nfiz\n")
        self.etapa_vencida()  # tarefa 314: o que sobe a escada é uma etapa nova vencida
        antes = self.md.stat().st_mtime_ns
        self.assertTrue(self.espera(lambda: len(self.linhas()) >= 3 and self.md.stat().st_mtime_ns != antes, 20))
        self.para(p)
        self.assertEqual([l["nivel"] for l in self.linhas()], ["low", "medium", "low"])

    def test_depois_de_max_fica_em_max(self):
        self.sinal_de_tempo(55)
        p = self.roda()
        self.espera_chamadas(1)
        for n in (2, 3, 4, 5, 6):
            self.avanca(n)
        self.para(p)
        niveis = [l["nivel"] for l in self.linhas()]
        self.assertEqual(niveis, ["low", "medium", "high", "xhigh", "max", "max"])


class Decisao(Chama):
    def test_suite_de_telas_sem_tocar_a_mudanca_manda_tirar(self):  # A-8, caso 1
        self.sinal_de_tempo(61)
        (self.repo / "src").mkdir()
        (self.repo / "src/mudanca.ts").write_text("export const x = 1;\n")
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "mudança", quando=tv.ha(seconds=40))
        self.responde(necessario=False, motivo="a suíte de telas roda a cada entrega e não toca a mudança",
                      ordem="Tire a suíte de telas desta rodada: ela não toca a mudança em src/mudanca.ts.")
        p = self.roda()
        self.espera_chamadas(1)
        self.para(p)
        texto = self.md.read_text()
        self.assertIn("Tire a suíte de telas", texto)
        self.assertIn("não toca a mudança", texto)
        self.assertIn(FIXA, texto)
        self.assertIn("src/mudanca.ts", self.stdin.read_text())  # os arquivos mudados vão no pedido

    def test_teste_necessario_nao_manda_ordem_e_nao_repete(self):  # A-8, caso 2
        # tarefa 314: a cobrança de etapa não é vetada pelo modelo; o veto segue nos outros sinais (aqui, mesma falha)
        self.estimativa(62, tv.ha(minutes=20))
        self.item(62)
        self.folha(inicio=tv.ha(minutes=5))
        self.conversa(tv.ha(seconds=10))
        self.commit(tv.ha(seconds=30))
        for nome, minutos in (("loop-passo-a", 5), ("loop-passo-b", 4)):
            self.rodada(nome, ["FAIL: teste x quebrou"], quando=tv.ha(minutes=minutos))
        self.responde(necessario=True, motivo="cobre a mudança do passo de agora")
        p = self.roda()
        self.assertTrue(self.espera(lambda: len(self.linhas()) >= 1, 20), "esperava a chamada")  # necessário: não há ordem
        self.espera_ciclos(2)
        self.para(p)
        self.assertFalse(self.md.exists(), "necessário: nenhuma ordem")
        linha = self.linhas()[0]
        self.assertEqual((linha["necessario"], linha["ordem"], linha["motivo"]),
                         (True, False, "cobre a mudança do passo de agora"))
        self.assertEqual(self.claude_vezes(), 1, "o mesmo passo não é analisado de novo (R-8, D5)")

    def test_palavra_proibida_do_modelo_vira_texto_fixo(self):  # A-5
        self.sinal_de_tempo(63)
        self.responde(ordem="Vou apagar o código e aceitar a tarefa.")
        p = self.roda()
        self.espera_chamadas(1)
        self.para(p)
        texto = self.md.read_text().lower()
        for proibida in ("aceitar", "marcar pronto", "apagar"):
            self.assertNotIn(proibida, texto)
        self.assertIn(FIXA, self.md.read_text())

    def test_espera_de_vaga_nao_gera_chamada(self):
        self.estimativa(64, tv.ha(minutes=90))
        self.item(64)
        self.folha(inicio=tv.ha(minutes=90), esperando={"desde": tv.iso(tv.ha(minutes=90)), "pid": os.getpid()})
        self.conversa(tv.ha(seconds=10))
        p = self.roda()
        self.espera_ciclos(2)
        self.para(p)
        self.assertEqual(self.claude_vezes(), 0)


class Falhas(Chama):
    def test_rc_de_erro_registra_e_manda_texto_fixo_sem_repetir(self):
        self.sinal_de_tempo(71)
        self.rc.write_text("1")
        p = self.roda()
        self.espera_chamadas(1)
        self.espera_ciclos(2)
        self.para(p)
        linha = self.linhas()[0]
        self.assertTrue(linha["erro"])
        self.assertTrue(linha["ordem"])
        self.assertIn(FIXA, self.md.read_text())
        self.assertEqual(self.claude_vezes(), 1)

    def test_json_ruim_registra_erro(self):
        self.sinal_de_tempo(72)
        self.responde(bruto="isso não é json")
        p = self.roda()
        self.espera_chamadas(1)
        self.para(p)
        self.assertTrue(self.linhas()[0]["erro"])
        self.assertTrue(self.linhas()[0]["ordem"])

    def test_modelo_que_nao_e_haiku_e_marcado(self):
        self.sinal_de_tempo(73)
        self.responde(modelo="claude-sonnet-5")
        p = self.roda()
        self.espera_chamadas(1)
        self.para(p)
        self.assertIs(self.linhas()[0]["modelo_errado"], True)

    def test_sem_modelo_ou_sem_claude_nao_chama(self):
        self.sinal_de_tempo(74)
        p = self.roda(FABRICA_VIGIA_SEM_MODELO="1")
        self.assertTrue(self.espera(lambda: self.md.exists(), 20))
        self.para(p)
        self.assertEqual(self.claude_vezes(), 0)
        self.assertFalse(self.argv.exists())


class Custo(Chama):
    def test_custos_em_chamadas_estado_e_periodo(self):
        self.sinal_de_tempo(81)
        self.responde(custo=0.02)
        p = self.roda()
        self.espera_chamadas(1)
        for registro in self.agora.glob("*.json"):
            registro.unlink()  # a etapa acabou e o sinal de tempo some (tarefa 314: quem cobra é a etapa)
        self.espera_ciclos(2)
        self.liga(False)
        self.assertTrue(self.espera(lambda: (self.vigia / "periodos.jsonl").exists(), 10))
        self.para(p)
        periodo = json.loads((self.vigia / "periodos.jsonl").read_text().splitlines()[0])
        self.assertAlmostEqual(periodo["custo"], 0.02)
        self.assertEqual(periodo["destravou"], [81])
        estado = json.loads((self.vigia / "estado.json").read_text())
        for chave in ("custo_hoje", "custo_total", "custo_hora"):
            self.assertAlmostEqual(estado[chave], 0.02)
        self.assertAlmostEqual(self.linhas()[0]["custo"], 0.02)

    def test_desligar_no_meio_mata_o_modelo_em_1_s(self):  # A-4
        self.sinal_de_tempo(82)
        self.dorme.write_text("1")
        p = self.roda()
        self.assertTrue(self.espera(lambda: (self.t / "claude.pid").exists() and (self.t / "sleep.pid").exists(), 20))
        self.assertTrue(self.espera(lambda: json.loads((self.vigia / "estado.json").read_text()).get("estado") == "agindo", 10))
        pids = [int((self.t / "claude.pid").read_text()), int((self.t / "sleep.pid").read_text())]
        self.procs += pids
        self.liga(False)
        inicio = time.monotonic()

        def morto(q):
            try:
                return Path(f"/proc/{q}/stat").read_text().rsplit(")", 1)[1].split()[0] == "Z"
            except OSError:
                return True

        self.assertTrue(self.espera(lambda: all(morto(q) for q in pids), 1.0), "modelo e filho em até 1 s")
        self.assertLessEqual(time.monotonic() - inicio, 1.0)
        self.assertTrue(self.espera(lambda: (self.vigia / "periodos.jsonl").exists(), 10))
        self.para(p)
        self.assertEqual(self.claude_vezes(), 1, "nenhuma outra chamada")
        self.assertFalse(self.md.exists(), "chamada interrompida não gera ordem")


class Especialista(unittest.TestCase):
    def test_especialista_vigia_com_texto_de_papel(self):
        texto = (ROOT / "skills/especialistas/vigia/SKILL.md").read_text()
        for trecho in ("SUPERVISOR", "WORKER", "necessário"):
            self.assertIn(trecho, texto)

    def test_contexto_do_modelo_exige_react_com_evidencia_e_sem_inventar(self):
        import vigia_chama
        contexto = vigia_chama.corpo_do_especialista()
        for trecho in ("ReAct", "evidência recebida", "Não invente observações", "não sabe"):
            self.assertIn(trecho, contexto)
        self.assertIn("--system-prompt", vigia_chama.chama.__doc__)


class Pendentes(tv.Caso):
    """O precheck da automação da Orca (R-7): o serviço não consegue enviar, então quem avisa pergunta aqui."""

    def ordem_de(self, minutos, sessao="S", tarefa=12):
        pasta = self.vigia / "ordens"
        pasta.mkdir(parents=True, exist_ok=True)
        hora = datetime.now(timezone.utc).replace(microsecond=0) - tv.timedelta(minutes=minutos)
        (pasta / f"{sessao}.md").write_text(
            f"hora: {tv.iso(hora)}\ntarefa: {tarefa}\ndona: bot:abc\nmotivo: passou do previsto\n\ntexto\n")

    def pendentes(self):
        return subprocess.run([sys.executable, str(tv.VIGIA), "pendentes"], env=self.ambiente(), capture_output=True,
                              text=True, timeout=60)

    def test_lista_uma_vez_a_ordem_sem_resposta_ha_2_min(self):
        self.liga(True)
        self.ordem_de(3)
        r = self.pendentes()
        self.assertEqual(r.returncode, 0, r.stderr)
        for trecho in ("12", "bot:abc", "passou do previsto", "S.md"):
            self.assertIn(trecho, r.stdout)
        segunda = self.pendentes()
        self.assertEqual((segunda.returncode, segunda.stdout), (1, ""))

    def test_nova_ou_respondida_nao_entra(self):
        self.liga(True)
        self.ordem_de(1)
        self.assertEqual(self.pendentes().returncode, 1)
        self.ordem_de(3, sessao="R")
        (self.vigia / "ordens" / "R.lida").write_text("2026-01-01T00:00:00Z\nfeito\n")
        self.assertEqual(self.pendentes().returncode, 1)

    def test_desligado_sempre_sai_1_e_nao_marca(self):
        self.ordem_de(3)
        self.assertEqual(self.pendentes().returncode, 1)
        self.liga(False)
        self.assertEqual(self.pendentes().returncode, 1)
        self.assertEqual(list((self.vigia / "ordens").glob("*.avisada")), [])

    def test_o_servico_nao_tenta_enviar(self):
        self.ordem_de(3)
        self.liga(True)
        p = self.sobe()
        self.assertTrue(self.espera(lambda: (self.vigia / "memoria.json").exists(), 15))
        time.sleep(2)
        p.terminate()
        p.wait(timeout=10)
        self.assertFalse(self.log.exists(), "o envio não sai de um serviço: quem avisa é a automação")
        self.assertEqual(list((self.vigia / "ordens").glob("*.avisada")), [])


class Instala(tv.Caso):
    def test_instala_põe_a_pasta_do_claude_no_path_da_unidade(self):  # pedido do dono: claude fora de ~/.local/bin
        pasta_claude = self.t / "pasta-do-claude"
        pasta_claude.mkdir()
        (pasta_claude / "claude").write_text("#!/bin/sh\nexit 0\n")
        (pasta_claude / "claude").chmod(0o755)
        env = self.ambiente(PATH=f"{pasta_claude}:{os.environ['PATH']}")
        env.pop("FABRICA_VIGIA_CLAUDE", None)  # o instala acha o claude pelo PATH (shutil.which)
        r = subprocess.run([sys.executable, str(tv.VIGIA), "instala"], env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        texto = (self.home / ".config/systemd/user/factory-vigia.service").read_text()
        path = next(l for l in texto.splitlines() if l.startswith("Environment=PATH=") or "PATH=" in l)
        self.assertIn(str(pasta_claude), path)
        self.assertIn(str(self.home / ".local/bin"), path)


if __name__ == "__main__":
    unittest.main()
