#!/usr/bin/env python3
"""Trava da estimativa: sem estimativa a folha não começa; no previsto avisa, no teto para; pausa e vaga não contam.

Hermético: fatos em FABRICA_DESEMPENHO_DIR, `orca` de mentira em ORCA_CLI_COMMAND, dados inventados."""
import datetime, json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_folha as tf  # noqa: E402 (o módulo, não as classes: os testes delas não rodam de novo aqui)
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

SPEC = "cvg/tasks/T-20261213-x.md"


class Trava(tf.Base):
    def setUp(self):
        super().setUp()
        t = Path(self.t.name)
        self.agora = datetime.datetime.now(datetime.timezone.utc)
        self.falso("systemd-run", "exit 1\n")
        self.falso("orca", f'echo "$@" >> {t}/orca-chamadas\ncase "$*" in *"--after c1"*) cat {t}/p2.json;; *) cat {t}/p1.json;; esac\n')
        self.env |= {"CLAUDE_CODE_SESSION_ID": "s-1", "ORCA_AGENT_SESSION_ID": "o-1", "FABRICA_DESEMPENHO_DIR": f"{t}/desempenho",
                     "ORCA_CLI_COMMAND": str(self.fake / "orca")}
        self.commit(SPEC, tf.BOM)
        self.orca()

    # ---- dados inventados
    def ha(self, minutos):
        # 20 s de folga: o minuto exato virava o anterior quando o relógio da máquina recuava
        return self.agora - datetime.timedelta(minutes=minutos, seconds=20)

    def orca(self, *mudancas, paginas=None):
        """mudancas: (há quantos minutos, estado novo)."""
        paginas = paginas or [mudancas]
        for n, pagina in enumerate(paginas, 1):
            eventos = [{"kind": "status", "at": int(self.ha(m).timestamp() * 1000), "data": {"from": "x", "to": para}} for m, para in pagina]
            r = {"events": eventos, **({"nextCursor": f"c{n}"} if n < len(paginas) else {})}
            Path(self.t.name, f"p{n}.json").write_text(json.dumps({"ok": True, "result": r}))

    def fato(self, fato="estimativa", minutos=1, tarefa=312, sessao="s-1", orca="o-1", **mais):
        d = Path(self.t.name, "desempenho")
        d.mkdir(exist_ok=True)
        x = {"fato": fato, "projeto": "padaria", "tarefa": tarefa, "hora": self.ha(minutos).strftime("%Y-%m-%dT%H:%M:%SZ"),
             "sessao": sessao, "orca": orca}
        if fato != "assume":
            x |= {"pontos": 1, "previsto_min": 15, "teto_min": 30}
        if fato == "estimativa":
            x["quando"] = "antes"
        with (d / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps({**x, **mais}) + "\n")

    def folha(self, minutos=0, **mais):
        """Folha S (estimativa 20, limite 40) que começou há `minutos`."""
        r = self.run_folha("inicio", SPEC)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        arq = self.d / ".git/folha/x.json"
        e = json.loads(arq.read_text())
        e["inicio"] = self.ha(minutos).isoformat()
        e.update(mais)
        arq.write_text(json.dumps(e))

    # ---- comandos
    def roda(self, *a, rc=0):
        r = self.run_folha(*a)
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r.stdout

    def pre(self, rc=0):
        return self.roda("preflight", SPEC, rc=rc)

    def progresso(self, rc=0):
        return self.roda("progresso", SPEC, rc=rc)

    def fundo(self, *extra, rc=0, nome="n"):
        return self.roda("fundo", nome, "--espera", "20", *extra, "--", "sh", "-c", "echo x >> ../rodou", rc=rc)

    def rodou(self):
        return Path(self.t.name, "rodou").exists()

    def chamadas(self):
        arq = Path(self.t.name, "orca-chamadas")
        return arq.read_text().splitlines() if arq.exists() else []

    # ---- sem estimativa
    def test_sem_estimativa_a_folha_nao_comeca(self):
        out = self.pre(rc=1)
        script = str(Path(tf.FOLHA).resolve().with_name("desempenho.py"))
        self.assertIn(f"{script} semelhantes <projeto> --pedido", out)
        self.assertIn(f"{script} estima <projeto> <tarefa> --pontos N --razao '…' --pedido", out)
        self.assertFalse((self.d / ".git/folha/x.json").exists(), "o relógio ligou")

    def test_estimativa_de_outra_sessao_ou_feita_depois_nao_vale(self):
        self.fato(sessao="s-9", orca="o-9")
        self.fato(quando="depois")
        self.assertIn("não tem estimativa", self.pre(rc=1))

    def test_assume_ou_so_o_id_do_orca_bastam(self):
        self.fato(sessao="s-9", orca="o-9")
        self.fato("assume")
        self.pre()
        self.env["CLAUDE_CODE_SESSION_ID"] = "s-nova"  # a mesma sessão do Orca
        self.pre()

    def test_sem_variavel_de_sessao_so_avisa(self):
        del self.env["CLAUDE_CODE_SESSION_ID"], self.env["ORCA_AGENT_SESSION_ID"]
        self.assertIn("AVISO: sem CLAUDE_CODE_SESSION_ID nem ORCA_AGENT_SESSION_ID", self.pre())

    # ---- previsto e teto
    def test_dentro_do_previsto_nao_avisa_nem_le_o_orca(self):
        self.fato(minutos=10)
        self.assertNotIn("a tarefa 312", self.pre() + self.progresso() + self.fundo())
        self.assertEqual(self.chamadas(), [])

    def test_no_previsto_avisa_nos_tres_comandos(self):
        self.fato(minutos=18)
        aviso = "AVISO: a tarefa 312 passou do previsto: 18 min de 15. No teto (30 min) nada novo começa"
        for out in (self.pre(), self.progresso(), self.fundo()):
            self.assertIn(aviso, out)
        self.assertTrue(self.rodou())

    def test_no_teto_nada_novo_comeca_e_a_rodada_leve_passa(self):
        self.fato(minutos=31)
        self.folha()
        falha = "FALHA: a tarefa 312 chegou ao teto: 31 min de 30, já sem pausa e sem espera por vaga."
        for out in (self.pre(rc=1), self.progresso(rc=1), self.fundo(rc=2)):
            self.assertIn(falha, out)
            self.assertIn("estima padaria 312 --pontos N --razao '…' --revisao '<o que houve>' --causa <causa>", out)
        self.assertFalse(self.rodou())
        self.fundo("--leve", nome="leve")
        self.assertTrue(self.rodou())
        self.roda("fim", SPEC)  # terminar custa menos que parar

    def test_no_teto_o_aceite_passa(self):
        self.fato(minutos=31)
        *_, r = tf.Aceite.prepara(self, "UPHELD")  # já roda o aceite
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACEITE=OK", r.stdout)
        self.assertIn("chegou ao teto", r.stdout)

    def test_no_teto_nao_mata_o_que_ja_roda(self):
        self.fato(minutos=10)
        args = ("fundo", "l", "--espera", "0.2", "--", "sh", "-c", "sleep 1.5; echo x >> ../rodou")
        self.roda(*args, rc=75)
        self.fato("revisao", minutos=31)
        self.roda("fundo", "l", "--espera", "20", *args[4:])
        self.assertTrue(self.rodou())

    def test_revisao_recomeca_o_relogio(self):
        self.fato(minutos=200)
        self.fato("revisao", minutos=40, previsto_min=60, teto_min=120)
        self.assertNotIn("a tarefa 312", self.pre())

    def test_vale_a_ultima_tarefa_da_sessao(self):
        self.fato(minutos=90, tarefa=300)
        self.fato(minutos=5)
        self.assertNotIn("a tarefa 300", self.pre())

    # ---- pausa e vaga
    def test_o_caso_real_a_pausa_nao_conta(self):
        self.fato(minutos=100)
        self.orca(paginas=[[(95, "waiting"), (60, "waiting")], [(45, "in_progress"), (40, "needs_you"), (1, "in_progress")]])
        self.assertNotIn("a tarefa 312", self.pre())  # 100 min de relógio, 89 parados
        self.assertEqual([c.split()[-3:] for c in self.chamadas()], [["show", "312", "--json"], ["--after", "c1", "--json"]])

    def test_pausa_que_ainda_corre_nao_conta(self):
        self.fato(minutos=100)
        self.orca((92, "waiting"))
        self.assertNotIn("a tarefa 312", self.pre())

    def test_espera_por_vaga_nao_conta_e_o_mesmo_minuto_sai_uma_vez_so(self):
        self.fato(minutos=100)
        linha = {"task": "o", "supervisor_sessao": {"claude": "s-1"}, "espera_vaga_s": 2400,
                 "started_at": self.ha(90).isoformat(), "ended_at": self.ha(20).isoformat(), "espera_fim": self.ha(30).isoformat()}
        outra = {**linha, "supervisor_sessao": {"claude": "s-9"}}
        self.commit("factory/runs.jsonl", json.dumps(linha) + "\n" + json.dumps(outra) + "\n")
        self.orca((60, "waiting"), (20, "in_progress"))  # vaga de 70 a 30 min atrás, pausa de 60 a 20: 50 min fora
        self.assertIn("chegou ao teto: 50 min de 30", self.pre(rc=1))

    def test_espera_de_folha_aberta_nao_conta(self):
        self.fato(minutos=100)
        self.folha(95, espera_vaga_s=5400, espera_fim=self.ha(1).isoformat())
        self.assertNotIn("a tarefa 312", self.progresso())

    def test_orca_que_nao_responde_so_avisa(self):
        self.fato(minutos=100)
        for resposta in ("sem conexão", '{"ok": false, "error": {"message": "x"}}'):
            Path(self.t.name, "p1.json").write_text(resposta)
            self.assertIn("AVISO: não li o item 312 no Orca", self.pre())
        self.env["ORCA_CLI_COMMAND"] = "/nao/existe"
        self.fundo()
        self.assertTrue(self.rodou())

    def test_o_orca_e_lido_uma_vez_por_processo(self):
        self.fato(minutos=20)
        self.folha(30)
        self.roda("fundo", "l", "--espera", "20", "--", "sleep", "1")
        self.assertEqual(len(self.chamadas()), 1, self.chamadas())

    # ---- relógio da folha
    def test_pausa_sai_do_relogio_da_folha_e_do_tempo_do_fundo(self):
        self.fato(minutos=70)
        self.orca((65, "waiting"), (5, "in_progress"))
        self.folha(70)
        self.assertNotIn("PARAR", self.progresso())
        self.roda("fundo", "n", "--espera", "20", "--", "sh", "-c", "sleep 1; echo x >> ../rodou")
        self.assertTrue(self.rodou())

    def test_pausa_dentro_da_espera_por_vaga_nao_sai_duas_vezes_da_folha(self):
        self.fato(minutos=70)
        self.orca((50, "waiting"), (20, "in_progress"))
        self.folha(70, espera_vaga_s=1800, espera_fim=self.ha(20).isoformat())
        self.assertIn("PARAR: 40 min", self.progresso(rc=1))

    def test_fim_grava_o_ciclo_sem_a_pausa(self):
        self.fato(minutos=100)
        self.orca((90, "waiting"), (10, "in_progress"))
        self.folha(95)
        regra = "Regra: Registrar a pausa medida antes de retomar."
        skill = self.d / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text(f"# Skill de fixture\n\n{regra}\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-q", "-m", "skill de pausa medida")
        licao = self.run_folha("licao", SPEC, "--causa", "parada", "--regra", regra, "--onde", "teste")
        self.assertEqual(licao.returncode, 0, licao.stdout + licao.stderr)
        self.roda("fim", SPEC)
        linha = json.loads((self.d / "factory/runs.jsonl").read_text())
        self.assertAlmostEqual(linha.get("pausa_s", 0), 80 * 60, delta=30)
        self.assertAlmostEqual(linha["ciclo_s"], 15 * 60, delta=30)
        self.assertEqual(linha["espera_vaga_s"], 0)

    def test_fim_da_pausa_e_marco_dos_10_min(self):
        velho = self.ha(30).isoformat()
        self.env["GIT_COMMITTER_DATE"] = velho
        self.git("commit", "-q", "--amend", "--no-edit")
        self.fato(minutos=18)
        self.orca((17, "waiting"), (2, "in_progress"))
        self.folha(18)
        self.assertNotIn("PARADO", self.progresso())
        self.orca((17, "waiting"), (12, "in_progress"))
        self.assertIn("PARADO: 12 min", self.progresso(rc=1))


if __name__ == "__main__":
    unittest.main()
