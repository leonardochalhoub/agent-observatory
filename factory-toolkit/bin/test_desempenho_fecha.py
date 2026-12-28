#!/usr/bin/env python3
"""compara e fecha: previsto x real, para onde foi o tempo, e a tarefa concluída no índice das parecidas.

Hermético: dados inventados; HOME, TMPDIR e FABRICA_DESEMPENHO_DIR próprios; `orca` de mentira."""
import datetime, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

SCRIPT = str(Path(__file__).resolve().with_name("desempenho.py"))
ZERO = datetime.datetime(2026, 1, 10, 10, tzinfo=datetime.timezone.utc)


def hora(m):
    return (ZERO + datetime.timedelta(minutes=m)).strftime("%Y-%m-%dT%H:%M:%SZ")


class Caso(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.dados, self.projeto = self.t / "dados", self.t / "padaria"
        for d in (self.dados, self.projeto / "factory", self.projeto / "skills/testes", self.t / "tmp", self.t / "home/.claude/projects/p"):
            d.mkdir(parents=True)
        skill = self.projeto / "skills/testes/SKILL.md"
        skill.write_text("# Skill de testes\n")
        self.git_skill(skill.parent, "skill inicial do projeto")
        skill.write_text("# Skill de testes\n\nRegistre a causa medida antes de fechar.\nNão deixe o item sem ninguém.\nRegistre a pausa medida antes de fechar.\n")
        self.git_commit(skill.parent, "regra comprovada pelo fechamento")
        orca = self.t / "orca"
        orca.write_text(f"#!/bin/sh\ncat {self.t}/orca.json\n")
        orca.chmod(0o755)
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.t / "home"), "TMPDIR": str(self.t / "tmp"),
                    "FABRICA_DESEMPENHO_DIR": str(self.dados), "ORCA_CLI_COMMAND": str(orca), "PYTHONIOENCODING": "utf-8"}
        fabrica = self.t / "fabrica"  # o script numa Factory de mentira: a lista de projetos é inventada
        for d in ("bin", "skills/da-fabrica"):
            (fabrica / d).mkdir(parents=True)
        shutil.copy(SCRIPT, fabrica / "bin")
        (fabrica / "factories.yaml").write_text("- id: padaria\n  repos: [forno]\n- id: acougue\n")
        skill_fabrica = fabrica / "skills/da-fabrica/SKILL.md"
        skill_fabrica.write_text("# Skill da Factory\n")
        self.git_skill(skill_fabrica.parent, "skill inicial da Factory")
        skill_fabrica.write_text("# Skill da Factory\n\nQuando a Factory fechar uma tarefa acima do previsto, registre a lição na skill da Factory.\n")
        self.git_commit(skill_fabrica.parent, "regra comprovada pela Factory")
        self.script = str(fabrica / "bin/desempenho.py")
        self.orca()

    @staticmethod
    def git_commit(root, message):
        subprocess.run(["git", "-C", str(root), "add", "SKILL.md"], check=True, capture_output=True)
        subprocess.run(["git", "-C", str(root), "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                        "commit", "-m", message], check=True, capture_output=True)

    @classmethod
    def git_skill(cls, root, message):
        subprocess.run(["git", "init", "-q", str(root)], check=True, capture_output=True)
        cls.git_commit(root, message)

    # ---- dados inventados
    def orca(self, *mudancas):
        ev = [{"kind": "status", "at": int((ZERO.timestamp() + m * 60) * 1000), "data": {"to": para}} for m, para in mudancas]
        (self.t / "orca.json").write_text(json.dumps({"ok": True, "result": {"events": ev}}))

    def acrescenta(self, arq, *linhas):
        with arq.open("a") as f:
            f.write("".join(json.dumps(x) + "\n" for x in linhas))

    def fato(self, fato="estimativa", m=0, tarefa=312, sessao="s-1", **mais):
        x = {"fato": fato, "projeto": "padaria", "tarefa": tarefa, "hora": hora(m), "sessao": sessao}
        if fato == "estimativa":
            x |= {"quando": "antes", "pontos": 1, "previsto_min": 15, "teto_min": 30}
        self.acrescenta(self.dados / "desempenho.jsonl", {**x, **mais})

    def registro(self, *minutos, sessao="s-1"):
        self.acrescenta(self.t / f"home/.claude/projects/p/{sessao}.jsonl", *({"timestamp": hora(m)} for m in minutos))

    def medidor(self, de, ate, vaga=0, accepted=True, verify="SKIPPED"):
        self.acrescenta(self.projeto / "factory/runs.jsonl", {
            "task_id": "T-x", "supervisor_sessao": {"claude": "s-1"}, "started_at": hora(de), "ended_at": hora(ate),
            "espera_vaga_s": vaga * 60, "accepted": accepted, "verify": verify})

    def caso(self):
        """150 min de relógio e de real: 10 de vaga, 110 parada (90 em pausa no item), 5 de rodada recusada. Previsto 15."""
        self.fato()
        self.registro(0, 5, 10, 15, 20, 40, 45, 50, 140, 145, 150)
        self.orca((50, "waiting"), (140, "in_progress"))
        self.medidor(10, 20, vaga=10)
        self.medidor(40, 45, accepted=False)

    # ---- comandos
    def roda(self, *a, rc=0):
        r = subprocess.run([sys.executable, self.script, *a], cwd=self.projeto, env=self.env, capture_output=True, text=True, timeout=30)
        self.assertEqual(r.returncode, rc, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r.stdout + r.stderr

    def compara(self, **k):
        return self.roda("compara", "padaria", "312", **k)

    def fecha(self, *a, **k):
        return self.roda("fecha", "padaria", "312", *a, **k)

    def fecha_com_licao(self, *a, **k):
        return self.fecha(*a, "--licao", "Registre a causa medida antes de fechar", "--onde", "testes", **k)

    def linhas(self, nome="desempenho.jsonl"):
        arq = self.dados / nome
        return [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []

    def arquivos(self):
        return [self.linhas(), self.linhas("tarefas.jsonl")]

    def fechada(self):
        r = {}
        for x in self.linhas("tarefas.jsonl"):
            r.update(x)
        return r


class Compara(Caso):
    def test_mostra_previsto_real_tempo_causas_e_o_que_falta(self):
        self.caso()
        antes = self.arquivos()
        out = self.compara()
        for trecho in ("1 ponto · previsto 15 min · real 150 min · muito acima", "relógio 150 min; trabalhando 25 min",
                       "esperando o dono 0 min", "em pausa no item 90 min", "esperando vaga 10 min", "parada 110 min", "refeita por preparo 5 min",
                       "Esperou vaga ou memória: 10 min", "Ficou parada: 110 min", "Refeita por preparo: 5 min",
                       "sem explicação: 10 min", "a causa de 10 min", "obrigatório para fechar", "fecha padaria 312"):
            self.assertIn(trecho, out)
        self.assertEqual(self.arquivos(), antes, "compara não grava")

    def test_regra_do_resultado(self):
        for previsto, real, palavra in ((240, 225, "dentro"), (5, 120, "muito acima"), (100, 40, "abaixo"), (40, 80, "passou"), (5, 19, "dentro")):
            with self.subTest(previsto=previsto, real=real):
                (self.dados / "desempenho.jsonl").unlink(missing_ok=True)
                (self.t / "home/.claude/projects/p/s-1.jsonl").unlink(missing_ok=True)
                self.fato(previsto_min=previsto)
                self.registro(*range(0, real, 5), real)
                self.assertIn(f"real {real} min · {palavra}\n", self.compara())

    def test_comando_longo_nao_e_tarefa_parada(self):
        self.fato()
        arq = self.t / "home/.claude/projects/p/s-1.jsonl"
        usa = lambda i: {"type": "tool_use", "id": i, "input": "segredo inventado"}
        self.acrescenta(arq, {"timestamp": hora(0), "message": {"content": [usa("a1")]}},
                        {"timestamp": hora(40), "message": {"content": [{"type": "tool_result", "tool_use_id": "a1"}]}},
                        {"timestamp": hora(40), "message": {"content": [usa("a2")]}},
                        {"timestamp": hora(80), "message": {"content": "aviso <tool-use-id>a2</tool-use-id>"}})
        out = self.compara()
        self.assertIn("parada 0 min", out)
        self.assertNotIn("segredo", out)

    def test_sessao_que_pegou_outra_tarefa_e_quem_assumiu(self):
        self.fato()
        self.registro(0, 5, 10)
        self.fato(m=12, tarefa=400)
        self.registro(12, 20, 28, 36)
        self.fato("assume", m=15, sessao="s-2")
        self.registro(15, 20, 25, sessao="s-2")
        self.assertIn("real 25 min", self.compara())

    def test_item_concluido_encerra_o_relogio(self):
        self.fato()
        self.registro(0, 5, 10, 15, 20, 25, 30)
        for estado in ("done", "canceled"):
            self.orca((20, estado))
            self.assertIn("real 20 min", self.compara())

    def test_sem_registro_ou_sem_orca_diz_que_nao_tem_e_nunca_zero(self):
        self.fato()
        out = self.compara()
        self.assertIn("real não registrado", out)
        self.assertNotIn(" 0 min", out)
        self.registro(0, 5)
        (self.t / "orca.json").write_text("sem conexão")
        out = self.compara()
        self.assertIn("real não registrado", out)
        self.assertIn("não li o item no Orca", out)

    def test_recusa_sem_estimativa_ou_de_outro_projeto(self):
        self.assertIn("FALHA: a tarefa 312 não tem estimativa", self.compara(rc=1))
        self.fato()
        self.assertIn("FALHA: a tarefa 312 está gravada no projeto padaria", self.roda("compara", "acougue", "312", rc=1))
        self.assertIn("não existe", self.roda("compara", "padaira", "312", rc=1))
        self.assertIn("previsto 15 min", self.roda("compara", "forno", "312"))  # repositório vale pelo id


    def test_de_varios_fatos_da_mesma_causa_vale_o_ultimo(self):
        self.caso()
        self.fato("causa", causa="escopo", minutos=10, nota="a")
        self.fato("causa", causa="escopo", minutos=3, nota="b")
        out = self.compara()
        self.assertIn("Escopo cresceu: 3 min", out)
        self.assertIn("sem explicação: 7 min", out)
        self.fecha_com_licao()
        self.assertEqual(self.fechada()["causas"]["escopo"], 3)

    def test_medidor_indicado_rodada_refutada_e_sem_medidor(self):
        self.fato()
        self.registro(0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60)
        self.assertIn("esperando vaga não registrado", self.compara())
        base = {"supervisor_sessao": {"claude": "s-1"}, "accepted": False}
        self.acrescenta(self.t / "outro.jsonl",
                        {**base, "task_id": "a", "started_at": hora(0), "ended_at": hora(20), "verify": "REFUTED"},
                        {**base, "task_id": "b", "started_at": hora(20), "ended_at": hora(30), "state": "EXHAUSTED"},
                        {**base, "task_id": "c", "started_at": hora(30), "ended_at": hora(40), "accepted": True,
                         "espera_vaga_s": 300, "espera_fim": hora(35)})
        out = self.roda("compara", "padaria", "312", "--medidor", str(self.t / "outro.jsonl"))
        for trecho in ("refeita por código 30 min", "refeita por preparo 0 min", "esperando vaga 5 min"):
            self.assertIn(trecho, out)

    def test_dentro_do_previsto_nao_tem_causa(self):
        self.fato(previsto_min=60)
        self.registro(0, 30, 60)
        out = self.compara()
        self.assertIn("parada 60 min", out)
        self.assertNotIn("Acima do previsto", out)


    def test_so_a_espera_pelo_dono_sai_do_real(self):
        self.caso()
        self.orca((50, "needs_you"), (140, "in_progress"))
        out = self.compara()
        for trecho in ("real 60 min", "esperando o dono 90 min", "em pausa no item 0 min", "parada 20 min"):
            self.assertIn(trecho, out)
        self.assertNotIn("Pausa de", out)

    def test_pausa_no_item_conta_como_parada_mesmo_com_registro(self):
        self.fato()
        self.registro(*range(0, 61, 5))
        self.orca((10, "waiting"), (40, "in_progress"))
        out = self.compara()
        for trecho in ("real 60 min", "em pausa no item 30 min", "Ficou parada: 30 min"):
            self.assertIn(trecho, out)

    def test_pergunta_pela_pausa_de_dez_minutos_ou_mais(self):
        self.caso()
        out = self.compara()
        self.assertIn("Pausa de 90 min: foi por vaga, por outra tarefa ou ficou parada?", out)
        for comando in ("--causa vaga --minutos 10", "--causa outra --minutos 90", "--causa parada --minutos 110"):
            self.assertIn(comando, out)
        self.assertNotIn("--causa vaga --minutos 100", out)
        self.fato("causa", causa="parada", minutos=110, nota="ficou parada")
        self.assertNotIn("Pausa de", self.compara())
        (self.dados / "desempenho.jsonl").unlink()
        self.fato()
        self.orca((50, "waiting"), (59, "in_progress"))
        self.assertNotIn("Pausa de", self.compara())


    def test_o_papel_sai_em_maiusculas_como_na_aba(self):
        self.caso()
        self.fato("causa", causa="juiz", minutos=4, nota="n")
        self.assertIn("JUIZ desnecessário: 4 min", self.compara())


class Fecha(Caso):
    def causas(self, causa, minutos):
        self.fecha_com_licao("--causa", causa, "--minutos", str(minutos), "--nota", "n")
        return self.fechada()["causas"]

    def test_vaga_fica_limitada_a_espera_medida_e_pausa_nao_vira_vaga(self):
        self.caso()
        erro = self.fecha_com_licao("--causa", "vaga", "--minutos", "100", "--nota", "pausa medida", rc=1)
        self.assertIn("só há 10 min", erro)
        self.assertEqual(self.fechada(), {})
        self.assertEqual(self.causas("vaga", 10), {"vaga": 10, "parada": 110, "preparo": 5})
        self.assertEqual([(x["causa"], x["minutos"]) for x in self.linhas() if x["fato"] == "causa"], [("vaga", 10)])
        antes = self.arquivos()
        self.assertEqual(self.causas("vaga", 10), {"vaga": 10, "parada": 110, "preparo": 5})
        self.assertEqual(self.arquivos(), antes)
        self.assertIn("Pausa de 90 min", self.compara())

    def test_outra_tarefa_e_o_limite_do_que_cabe(self):
        self.caso()
        self.assertIn("só há 130 min", self.fecha_com_licao("--causa", "vaga", "--minutos", "131", "--nota", "n", rc=1))
        self.assertEqual(self.causas("outra", 90), {"vaga": 10, "parada": 20, "outra": 90, "preparo": 5})

    def test_o_que_passa_do_sem_explicacao_sai_de_parada_ate_zerar(self):
        self.caso()
        # Outra causa pode nomear a pausa/parada e os 10 min sem explicação; vaga só tem 10 medidos.
        self.assertEqual(self.causas("outra", 120), {"vaga": 10, "outra": 120, "preparo": 5})
        self.assertIn(("parada", 0), [(x["causa"], x["minutos"]) for x in self.linhas() if x["fato"] == "causa"])

    def test_recusa_numero_frase_e_minutos_fora_do_formato(self):
        self.caso()
        antes = self.arquivos()
        for tarefa in ("x", "0"):
            self.assertIn("número inteiro", self.roda("fecha", "padaria", tarefa, rc=1))
        self.assertIn("1 a 160", self.fecha("--sem-licao", "x" * 161, rc=1))
        for ruim in ("1.5", "x", "-1"):
            self.assertIn("FALHA:", self.fecha("--causa", "escopo", f"--minutos={ruim}", "--nota", "n", "--sem-licao", "x", rc=1))
        self.assertIn("andam juntos", self.fecha("--causa", "escopo", rc=1))
        self.assertIn("ou há lição", self.fecha("--sem-licao", "x", "--licao", "l", "--onde", "testes", rc=1))
        self.assertEqual(self.arquivos(), antes)

    def test_muito_acima_pede_licao_e_grava_a_tarefa_concluida(self):
        self.caso()
        self.acrescenta(self.dados / "tarefas.jsonl", {"tarefa": 312, "projeto": "padaria", "texto": "pão inventado", "pontos": 1})
        antes = self.arquivos()
        self.assertIn("evento medido exige lição", self.fecha(rc=1).lower())
        self.assertEqual(self.arquivos(), antes)
        erro = self.fecha("--sem-licao", "foi um caso único", rc=1)
        self.assertIn("evento medido exige lição", erro.lower())
        self.assertEqual(self.arquivos(), antes)
        out = self.fecha_com_licao()
        self.assertIn("FECHADA: tarefa 312", out)
        self.assertNotIn("pão inventado", out)
        t = self.fechada()
        self.assertEqual((t["real_min"], t["fim"], t["texto"], t["causas"]),
                         (150, hora(150), "pão inventado", {"vaga": 10, "parada": 110, "preparo": 5}))

    def test_rodar_de_novo_nao_duplica_nem_muda_o_real(self):
        self.caso()
        args = ("--causa", "escopo", "--minutos", "10", "--nota", "cresceu")
        self.fecha_com_licao(*args)
        antes = self.arquivos()
        self.registro(300, 400)  # a sessão continuou depois de fechar
        self.fecha_com_licao(*args)
        self.fecha()
        self.assertEqual(self.arquivos(), antes)
        self.fecha_com_licao("--causa", "escopo", "--minutos", "4", "--nota", "cresceu menos")
        self.assertEqual(self.fechada()["causas"]["escopo"], 4)

    def test_muito_acima_sem_causa_medida_recusa(self):
        self.fato()
        self.registro(*range(0, 61, 5))
        self.assertIn("nenhuma causa medida", self.fecha("--sem-licao", "x", rc=1))
        self.assertEqual(self.linhas("tarefas.jsonl"), [])
        self.fecha_com_licao("--causa", "escopo", "--minutos", "45", "--nota", "cresceu")
        self.assertEqual(self.fechada()["causas"], {"escopo": 45})

    def test_causa_anotada_nao_passa_do_que_sobra(self):
        self.caso()
        self.assertIn("só há 10 min sem explicação", self.fecha_com_licao("--causa", "escopo", "--minutos", "11", "--nota", "n", rc=1))
        self.assertIn("só há 10 min", self.fecha_com_licao("--causa", "codigo", "--minutos", "15", "--nota", "n", rc=1))

    def test_anotacao_substitui_so_a_medida_da_propria_causa(self):
        self.caso()  # medidas: vaga 10, parada 20, preparo 5
        self.fato("causa", causa="codigo", minutos=10, nota="n")
        self.fato("causa", causa="parada", minutos=8, nota="n")
        self.fecha_com_licao()
        self.assertEqual(self.fechada()["causas"], {"vaga": 10, "parada": 8, "preparo": 5, "codigo": 10})

    def test_zero_zera_a_causa_no_fecha(self):
        self.caso()
        self.fecha_com_licao("--causa", "preparo", "--minutos", "0", "--nota", "era erro do worker")
        self.fecha_com_licao("--causa", "codigo", "--minutos", "15", "--nota", "n")
        self.assertEqual(self.fechada()["causas"], {"vaga": 10, "parada": 110, "codigo": 15})

    def test_licao_vai_na_causa_que_mais_pesou_e_precisa_estar_escrita(self):
        self.caso()
        self.assertIn("não é uma skill nem um arquivo", self.fecha("--licao", "l", "--onde", "nao-existe", rc=1))
        self.assertIn("andam juntos", self.fecha("--licao", "l", rc=1))
        self.fecha("--licao", "não deixe o item sem ninguém", "--onde", "testes")
        licao, = [x for x in self.linhas() if x["fato"] == "licao"]
        self.assertEqual((licao["causa"], licao["onde"], licao["tarefa"]), ("parada", "skills/testes/SKILL.md", 312))

    def test_o_corte_das_anotadas_segue_a_ordem_da_lista_e_nao_a_do_arquivo(self):
        self.caso()  # sobram 10 min sem explicação
        self.fato("causa", causa="ferramenta", minutos=10, nota="primeira no arquivo, última na lista")
        self.fato("causa", causa="escopo", minutos=10, nota="n")
        out = self.compara()
        self.assertIn("Escopo cresceu: 10 min", out)
        self.assertNotIn("Ferramenta quebrada", out)
        self.fecha_com_licao()
        self.assertEqual(self.fechada()["causas"], {"vaga": 10, "parada": 110, "preparo": 5, "escopo": 10})

    def test_fato_de_causa_invalido_e_ignorado(self):
        self.caso()
        self.fato("causa", causa="escopo", minutos=4, nota="n")
        for causa, minutos in (("escopo", "dez"), ("escopo", -5), ("inventada", 5)):
            self.fato("causa", causa=causa, minutos=minutos, nota="n")
        out = self.compara()
        self.assertIn("Escopo cresceu: 4 min", out)
        self.assertIn("sem explicação: 6 min", out)

    def test_linha_repetida_no_medidor_nao_soma_duas_vezes(self):
        self.caso()
        antes = self.compara()
        self.medidor(10, 20, vaga=10)
        self.medidor(40, 45, accepted=False)
        self.assertIn("esperando vaga 10 min", antes)
        self.assertEqual(self.compara(), antes)

    def test_licao_pode_estar_escrita_na_factory_do_script(self):
        (self.t / "fora.md").write_text("fora das duas\n")
        self.caso()
        self.assertIn("não é uma skill nem um arquivo", self.fecha("--licao", "l", "--onde", "../fora.md", rc=1))
        self.fecha("--licao", "l", "--onde", "da-fabrica")
        licao, = [x for x in self.linhas() if x["fato"] == "licao"]
        self.assertEqual(licao["onde"], "skills/da-fabrica/SKILL.md")

    def test_dentro_do_previsto_fecha_sem_nada(self):
        self.fato()
        self.registro(0, 5, 10, 12)
        self.fecha()
        self.assertEqual((self.fechada()["real_min"], self.fechada()["causas"]), (12, {}))

    def test_sem_real_nao_entra_no_indice_como_zero_e_sem_orca_nada_grava(self):
        self.fato()
        self.assertIn("sem o real", self.fecha())
        self.assertNotIn("real_min", self.fechada())
        (self.t / "orca.json").write_text("sem conexão")
        antes = self.arquivos()
        self.assertIn("Nada gravado", self.fecha("--sem-licao", "x", rc=1))
        self.assertEqual(self.arquivos(), antes)


if __name__ == "__main__":
    unittest.main()
