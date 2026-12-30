#!/usr/bin/env python3
"""Vigia, parte 3 (T-20261224-vigia-texto): o texto da ordem (R-11) e a chamada com o especialista (R-12, A-12).

Hermético: as fixtures vêm de test_vigia (tv: repositório, Orca falso, desempenho, registros) e o `claude` falso vem de
test_vigia_chama (tc: grava argv separado por NUL e stdin). Nenhum modelo de verdade. Cada caso usa uma sessão própria
(CLAUDE_CODE_SESSION_ID) para o comando que está rodando: um `sleep` de teste, morto no fim do caso."""
import json, os, re, secrets, signal, subprocess, sys, time, unittest
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (fixtures e Caso)
import test_vigia_chama as tc  # noqa: E402  (Chama: claude falso, roda, linhas, claude_vezes)

ROOT = HERE.parent  # raiz da árvore da Factory: skills/ fica aqui
SKILL = ROOT / "skills/especialistas/vigia/SKILL.md"
FIXA = "Se for parar um laço, guarde o código dele antes."
FECHO = "Conclua com o que está pronto, corte o que sobra ou peça à conversa dona para mudar a situação, com o motivo."
PALAVRAS_NOVAS = ("interromper", "encerrar", "estacionar", "sem mergear", "não mergear", "ciclo novo",
                  "parar o passo", "parar este passo", "começar de novo", "recomeçar")  # R-11, A-11


def mata_grupo(pid):
    try:
        os.killpg(pid, signal.SIGKILL)  # só o grupo que este caso criou (start_new_session)
    except OSError:
        pass


class Texto(tc.Chama):
    def setUp(self):
        super().setUp()  # tc.Chama: claude falso, ambiente com a chamada ligada e um `sleep` da sessão S (morto no fim)
        self.sessao = "TX" + secrets.token_hex(4)  # sessão única por caso
        self.md = tv.Cobrado(self, self.sessao)
        self.lida = self.vigia / "ordens" / f"{self.sessao}.lida"
        self.snap = self.t / "snap.sh"
        self.snap.write_text(":\n")  # o `source` do invólucro do Bash precisa existir

    def vivo_com(self, argv):
        """Um comando rodando na sessão deste caso (é ele que o Vigia mostra). Morto no fim pelo Caso.mata."""
        if argv == ["sleep", "600"]:
            argv = ["bash", "-c", "exec -a pytest sleep 600"]  # um teste, para o modelo entrar
        elif argv[0] == "sleep":
            argv = ["bash", "-c", f"exec -a sleep{argv[1]} sleep {argv[1]}"]
        p = subprocess.Popen(argv, env={"PATH": os.environ["PATH"], "CLAUDE_CODE_SESSION_ID": self.sessao},
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        self.procs.append(p)
        self.addCleanup(mata_grupo, p.pid)  # o `sleep` filho do invólucro do Bash sai junto com o bash
        return p

    def tempo(self, n, previsto=60):
        """Um sinal na sessão deste caso, com 2 h de gasto contra `previsto` min. Desde a tarefa 314 o tempo da tarefa não cobra
        sozinho: quem dispara é a mesma falha em duas rodadas."""
        self.estimativa(n, tv.ha(hours=2), previsto=previsto, sessao=self.sessao)
        self.item(n)
        self.folha(slug="passo", sessao=self.sessao)
        (self.repo / "mudou.txt").write_text("x")
        for nome, minutos in (("loop-passo-a", 5), ("loop-passo-b", 4)):
            self.rodada(nome, ["FAIL: teste x quebrou"], quando=tv.ha(minutes=minutos))

    def estimativa_sem_previsto(self, n, quando):
        """Estimativa sem previsto, na forma que o desempenho grava. Escrita direto: o `estimativa` do test_vigia faz 2 * previsto."""
        linha = {"fato": "estimativa", "projeto": "loja-aurora", "tarefa": n, "hora": tv.iso(quando),
                 "quando": "antes", "pontos": None, "previsto_min": None, "teto_min": None, "sessao": self.sessao}
        with (self.desemp / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps(linha) + "\n")

    def espera_ordem(self):
        self.assertTrue(self.espera(lambda: self.md.exists(), 20), "esperava a ordem")

    def ler(self):
        return self.md.read_text()

    # --- R-11: o texto fixo, o que está rodando e a idade -----------------------------------------------------
    def test_texto_fixo_mostra_tarefa_tempo_previsto_e_comando(self):
        self.tempo(7)
        self.vivo_com(["sleep", "600"])
        p = self.roda(FABRICA_VIGIA_SEM_MODELO="1")
        self.espera_ordem()
        self.para(p)
        texto = self.ler()
        self.assertRegex(texto, r"A tarefa 7 usou 120 min dos 60 previstos\. Agora: pytest há \d+ min\. "
                                + re.escape(FECHO))
        self.assertIn(FIXA, texto)

    def test_sem_comando_diz_quem_nao_trabalha_e_nao_chama_modelo(self):
        self.tempo(8)
        p = self.roda()  # modelo ligado: não pode ser chamado, porque nada está rodando
        self.espera_ordem()
        self.para(p)
        self.assertRegex(self.ler(), r"A tarefa 8 usou 120 min dos 60 previstos\. "
                                     r"Agora: ninguém está trabalhando nela desde \d{2}:\d{2}\. " + re.escape(FECHO))
        self.assertEqual(self.claude_vezes(), 0, "sem comando rodando, sem chamada (R-11)")

    def test_previsto_ausente_nao_escreve_none_nem_zero(self):
        # depende de vigia-alvo: a tarefa sem previsto entra na medição (o sinal aqui é `parado`)
        self.estimativa_sem_previsto(9, tv.ha(hours=1))
        self.item(9)
        self.folha(slug="passo", sessao=self.sessao, inicio=tv.ha(hours=1))
        p = self.roda(FABRICA_VIGIA_SEM_MODELO="1")
        self.espera_ordem()
        self.para(p)
        texto = self.ler()
        self.assertNotIn("None", texto)
        self.assertNotRegex(texto, r"\bdos 0 previstos|\b0 previstos\b")
        self.assertRegex(texto, r"A tarefa 9 usou \d+ min")

    def test_pytest_rodado_pelo_python_tem_o_nome_pytest(self):
        import vigia  # o processo filho de `pytest` é `python .../bin/pytest`; sem isto a ordem dizia só "python"
        self.assertEqual(vigia.texto_do_comando(["/e/bin/python", "/e/bin/pytest"]), "pytest")

    def test_bash_mostra_o_comando_e_nao_o_invólucro(self):
        self.tempo(13)
        self.vivo_com(["/bin/bash", "-c", f"source {self.snap} && eval 'CHAVE_X=abc123 pytest' < /dev/null && pwd -P >| {self.t}/cwd"])
        p = self.roda(FABRICA_VIGIA_SEM_MODELO="1")
        self.espera_ordem()
        self.para(p)
        texto = self.ler()
        self.assertRegex(texto, r"Agora: pytest há \d+ min\.")
        for invólucro in ("source", "eval", str(self.snap), "/bin/bash", "abc123", "pwd -P", "/dev/null"):
            self.assertNotIn(invólucro, texto)

    def test_vence_o_comando_mais_antigo_vivo(self):
        self.tempo(14)
        self.vivo_com(["sleep", "601"])
        time.sleep(0.1)  # a hora de início do processo tem resolução de centésimo de segundo
        self.vivo_com(["sleep", "602"])
        p = self.roda(FABRICA_VIGIA_SEM_MODELO="1")
        self.espera_ordem()
        self.para(p)
        texto = self.ler()
        self.assertIn("Agora: sleep601 há", texto)
        self.assertNotIn("sleep602", texto)

    def test_texto_do_modelo_limpo_traz_o_comando(self):
        self.tempo(12)
        self.responde(ordem="Tire a suíte de telas desta rodada.")
        self.vivo_com(["sleep", "600"])
        p = self.roda()
        self.espera_ordem()
        self.para(p)
        texto = self.ler()
        self.assertIn("Tire a suíte de telas desta rodada.", texto)
        self.assertRegex(texto, r"Agora: pytest há \d+ min\.", "a ordem do modelo também traz o que está rodando")

    def test_pedido_leva_comando_e_arquivos_sem_commit(self):
        self.tempo(18)
        self.folha(slug="passo", sessao=self.sessao, inicio=tv.ha(hours=1))
        (self.repo / "ainda-sem-commit.txt").write_text("x")
        self.vivo_com(["sleep", "600"])
        p = self.roda()
        self.assertTrue(self.espera(lambda: len(self.linhas()) >= 1, 20), "esperava a chamada")
        self.para(p)
        pedido = self.stdin.read_text()
        self.assertIn("pytest", pedido)
        self.assertIn("ainda-sem-commit.txt", pedido)

    # --- R-11 / A-11: palavras proibidas do modelo viram o texto fixo -----------------------------------------
    def test_modelo_com_palavra_nova_vira_texto_fixo(self):
        for i, palavra in enumerate(PALAVRAS_NOVAS):
            with self.subTest(palavra=palavra):
                self.tempo(20 + i)
                self.responde(ordem=f"Vou {palavra} esta tarefa agora.")
                self.vivo_com(["sleep", "600"])
                p = self.roda()
                self.espera_ordem()
                self.para(p)
                texto = self.ler()
                self.assertNotIn(palavra, texto.lower())
                self.assertRegex(texto, rf"A tarefa {20 + i} usou 120 min dos 60 previstos\. Agora: pytest há")
                self.md.unlink()
                self.lida.unlink(missing_ok=True)

    # --- R-8: um passo, uma análise ----------------------------------------------------------------------------
    def test_um_passo_uma_analise_sinal_que_aparece_ou_some(self):
        self.tempo(15)
        self.conversa(tv.ha(seconds=10), sessao=self.sessao)  # atividade recente: `parado` não dispara
        self.responde(necessario=True, motivo="cobre a mudança do passo de agora")
        self.vivo_com(["sleep", "600"])
        p = self.roda()
        self.assertTrue(self.espera(lambda: len(self.linhas()) >= 1, 20), "esperava a chamada")
        self.conversa(tv.ha(minutes=5), sessao=self.sessao)  # `parado` aparece
        self.espera_ciclos(2)
        self.conversa(tv.ha(seconds=10), sessao=self.sessao)  # `parado` some
        self.espera_ciclos(2)
        self.para(p)
        self.assertEqual(self.claude_vezes(), 1, "o mesmo comando é analisado uma vez, com o sinal aparecendo ou sumindo")

    # --- R-11: mesma-falha continua gerando ordem, com texto fixo ----------------------------------------------
    def test_mesma_falha_sai_com_texto_fixo(self):
        self.estimativa(16, tv.ha(minutes=20), previsto=60, sessao=self.sessao)
        self.item(16)
        self.folha(slug="passo", sessao=self.sessao, inicio=tv.ha(minutes=5))
        self.conversa(tv.ha(seconds=10), sessao=self.sessao)
        self.commit(tv.ha(seconds=30))
        self.rodada("loop-passo-a", ["FAIL: teste x quebrou", "ERROR: y"], quando=tv.ha(minutes=5))
        self.rodada("loop-passo-b", ["FAIL: teste x quebrou", "ERROR: y"], quando=tv.ha(minutes=4))
        p = self.roda(FABRICA_VIGIA_SEM_MODELO="1")
        self.espera_ordem()
        self.para(p)
        texto = self.ler()
        self.assertIn("duas rodadas seguidas com a mesma falha", texto)
        self.assertRegex(texto, r"A tarefa 16 usou \d+ min dos 60 previstos\. Agora: ninguém")

    # --- R-12 / A-12: a chamada carrega o especialista e nenhuma regra geral ------------------------------------
    def test_chamada_carrega_o_especialista_e_nao_as_regras_gerais(self):
        (self.home / ".claude").mkdir(parents=True, exist_ok=True)
        (self.home / ".claude/CLAUDE.md").write_text("REGRA-GERAL-DO-DONO\n")  # a regra geral que não pode viajar
        self.tempo(17)
        self.vivo_com(["sleep", "600"])
        p = self.roda()
        self.assertTrue(self.espera(lambda: len(self.linhas()) >= 1, 20), "esperava a chamada")
        self.para(p)
        argv = self.argv.read_text().split("\0")
        self.assertIn("--safe-mode", argv)
        self.assertNotIn("--append-system-prompt", argv)
        self.assertEqual(argv[argv.index("--model") + 1], "haiku")
        self.assertEqual(argv[argv.index("--effort") + 1], "low")
        self.assertEqual(argv[argv.index("--output-format") + 1], "json")
        corpo = SKILL.read_text().split("\n---\n", 1)[1].strip()  # SKILL.md sem o cabeçalho ---
        self.assertEqual(argv[argv.index("--system-prompt") + 1].strip(), corpo)
        self.assertNotIn("REGRA-GERAL-DO-DONO", "\0".join(argv))


class Comando(unittest.TestCase):
    """As formas reais do invólucro do Bash (lidas de /proc em 25/12): com e sem `< /dev/null`."""

    def involucro(self, cmd, redireciona=True):
        corpo = cmd.replace("'", "'\"'\"'")
        meio = " < /dev/null" if redireciona else ""
        sh = f"source /x/snap.sh 2>/dev/null || true && {{ :; }} && eval '{corpo}'{meio} && pwd -P >| /tmp/claude-ab-cwd"
        return tv.VIGIA.parent, ["/bin/bash", "-c", sh]

    def mostra(self, cmd, redireciona=True):
        pasta, argv = self.involucro(cmd, redireciona)
        sys.path.insert(0, str(pasta))
        import vigia
        return vigia.texto_do_comando(argv)

    def test_com_e_sem_redirecionamento(self):
        for redireciona in (True, False):
            with self.subTest(redireciona=redireciona):
                self.assertEqual(self.mostra("cat <<'E'\noi\nE", redireciona), "cat")

    def test_nenhum_valor_de_variavel_aparece(self):
        for cmd in ('CHAVE="ab segredo" make x.py', "export CHAVE='ab segredo'; make x.py",
                    "cd /a && CHAVE=segredo make x.py", "CHAVE=$(cat segredo) make x.py"):
            with self.subTest(cmd=cmd):
                visto = self.mostra(cmd)
                self.assertNotIn("segredo", visto)
                self.assertIn("make x.py", visto)

    def test_opcao_com_igual_fica(self):
        self.assertEqual(self.mostra("claude --model=haiku -p"), "claude")


if __name__ == "__main__":
    unittest.main()
