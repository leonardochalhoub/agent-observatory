"""Desempenho: achar tarefas parecidas e estimar antes de começar (dono, 23/12/2026). Todos os dados são inventados."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SCRIPT = RAIZ / "bin/desempenho.py"
ESCALA = (1, 2, 3, 5, 8, 13, 21)
PREVISTO = dict(zip(ESCALA, (10, 20, 40, 70, 160, 300, 1000)))  # outros números que os da SKILL.md: o script tem de ler


def milhar(n):
    return f"{n:,}".replace(",", ".")


def tabela(tempos):
    linhas = "".join(f"| **{p}** | {milhar(m)} min | {milhar(2 * m)} min | testes do ponto {p} | porte {p} |\n" for p, m in tempos.items())
    return ("## Quanto vale e quanto testar (dono, 2026-12-23)\n\n| Pontos | Previsto | Teto | O que testar, no computador | Do porte de |\n"
            "|---|---|---|---|---|\n" + linhas + "\n## Depois\n")


TABELA = tabela(PREVISTO)
ENTREGADOR = "Padaria: nome do entregador alinhado entre os cartões de pedidos"


def tarefa(n, texto, pontos=2, real=20, projeto="padaria", dia=1, **resto):
    return {"tarefa": n, "projeto": projeto, "texto": texto, "fim": f"2026-11-{dia:02d}T10:00:00Z",
            "pontos": pontos, "previsto_min": PREVISTO.get(pontos), "real_min": real, **resto}


class Base(unittest.TestCase):
    def setUp(self):
        self.assertTrue(SCRIPT.is_file(), f"falta o script {SCRIPT}")
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.dados = self.raiz / "dados"
        self.script = self.raiz / "fabrica/bin/desempenho.py"
        self.skill = self.raiz / "fabrica/skills/factory/SKILL.md"
        self.script.parent.mkdir(parents=True)
        self.skill.parent.mkdir(parents=True)
        shutil.copy(SCRIPT, self.script)
        # o comando só aceita projeto da lista da própria Factory: a destes testes é inventada
        (self.raiz / "fabrica/factories.yaml").write_text("- id: padaria\n- id: mercado\n", encoding="utf-8")
        self.skill.write_text("# Factory\n\n" + TABELA, encoding="utf-8")

    def roda(self, *args, sessao="s-1", codigo=0):
        amb = {k: v for k, v in os.environ.items() if k not in ("CLAUDE_CODE_SESSION_ID", "ORCA_AGENT_SESSION_ID")}
        amb.update(HOME=str(self.raiz), FABRICA_DESEMPENHO_DIR=str(self.dados), PYTHONDONTWRITEBYTECODE="1", TZ="America/Sao_Paulo",
                   ORCA_CLI_COMMAND="/nao/existe",  # a estimativa pergunta ao Orca pelas anteriores: nunca o de verdade
                   FACTORY_SPECS_DIR=str(self.raiz / "specs"))  # a spec registrada de verdade nunca é tocada
        if sessao:
            amb["CLAUDE_CODE_SESSION_ID"] = sessao
        r = subprocess.run([sys.executable, str(self.script), *args], cwd=self.raiz, env=amb, text=True, capture_output=True, timeout=10)
        self.assertEqual(r.returncode, codigo, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r

    def semelhantes(self, pedido, projeto="padaria"):
        return self.roda("semelhantes", projeto, "--pedido", pedido).stdout

    def registra(self, n=312):
        pasta = self.raiz / "specs" / str(n)  # só a existência de v1.md importa para o estima
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "v1.md").write_text("# spec de teste\n", encoding="utf-8")

    def estima(self, n=312, pontos=1, pedido=ENTREGADOR, projeto="padaria", extra=(), spec=True, **kw):
        if spec:  # a tarefa nova precisa da spec registrada; quem testa a recusa passa spec=False
            self.registra(n)
        args = ["estima", projeto, str(n), "--pontos", str(pontos), "--razao", "só alinhar um nome", *extra]
        return self.roda(*args, *([] if pedido is None else ["--pedido", pedido]), **kw)

    def indice(self, *linhas):
        self.dados.mkdir(exist_ok=True)
        (self.dados / "tarefas.jsonl").write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in linhas), encoding="utf-8")

    def licao(self, causa, frase, hora="2026-11-01T00:00:00Z"):
        self.dados.mkdir(exist_ok=True)
        with (self.dados / "desempenho.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps({"fato": "licao", "projeto": "padaria", "tarefa": 1, "hora": hora, "causa": causa,
                                "licao": frase, "onde": "skills/factory/SKILL.md"}, ensure_ascii=False) + "\n")

    def lidos(self, nome="desempenho.jsonl"):
        arq = self.dados / nome
        return [json.loads(x) for x in arq.read_text(encoding="utf-8").splitlines() if x.startswith("{") and x.endswith("}")] if arq.exists() else []

    def fim(self, saida):
        return saida.strip().splitlines()[-1]


class Semelhantes(Base):
    def test_o_caso_do_dono(self):
        self.indice(
            tarefa(119, "Padaria: preço alinhado nos cartões de produtos", 1, 14, causas={"testes": 6}),
            tarefa(129, "Padaria: nome do cliente alinhado nos cartões de pedidos", 1, 12, causas={"testes": 4, "vaga": 1}),
            tarefa(170, "Padaria: botão alinhado no cartão de pedidos", 2, 16, causas={"testes": 9}),
            tarefa(200, "Implementar o módulo completo de estoque de farinha", 8, 140, causas={"escopo": 40}),
            tarefa(201, "Pesquisar fornecedores de fermento e decidir", 3, 30, projeto="mercado"))
        self.licao("testes", "frase velha", "2026-10-01T00:00:00Z")
        self.licao("testes", "teste longo não cabe em ajuste de tela", "2026-11-02T00:00:00Z")
        self.licao("juiz", "causa que nenhuma das três tem")
        s = self.semelhantes(ENTREGADOR)
        self.assertIn("pesou: Testes demais (4 min)", s)
        self.assertIn("- Testes demais: teste longo não cabe em ajuste de tela (skills/factory/SKILL.md)", s)
        self.assertNotIn("frase velha", s)
        self.assertNotIn("causa que nenhuma", s)
        self.assertNotIn("Risco:", s)
        self.assertNotIn("Sugestão", s)
        self.assertNotIn("PONTOS=", s)
        self.assertIn(" estima padaria <tarefa> --pontos <n> --razao '<frase>' --pedido ", s)
        self.assertEqual(sorted(self.fim(s).split("=")[1].split(",")), ["119", "129", "170"])
        ordem = [s.index(x) for x in ("Tarefas parecidas:", "Não repita:", "Escolha os pontos pelo porte.", "Para gravar:", "SEMELHANTES=")]
        self.assertEqual(ordem, sorted(ordem))
        r = self.estima().stdout
        self.assertIn("previsto 10 min, teto 20 min", r)
        self.assertIn("Testes (1 ponto): testes do ponto 1", r)
        self.assertNotIn("testes do ponto 2", r)

    def test_nada_parecido_mostra_a_regua(self):
        self.indice(tarefa(1, "alinhar botão"), {"tarefa": 2, "projeto": "padaria", "texto": "xilofone quartzo"})  # sem real_min
        s = self.semelhantes("xilofone quartzo")
        self.assertTrue(s.startswith("Nenhuma tarefa parecida.\nEscolha os pontos pelo porte."), s)
        self.assertIn("- 5 pontos · previsto 70 min, teto 140 min · do porte de: porte 5 · testes: testes do ponto 5", s)
        self.assertIn("- 21 pontos · previsto 1.000 min, teto 2.000 min · do porte de: porte 21", s)
        self.assertIn("Para gravar:", s)
        self.assertEqual(self.fim(s), "SEMELHANTES=")

    def test_nota_tipos_projeto_e_corte(self):
        # sem palavra em comum: 0,5 x (tipos em comum / somados), mais 0,1 do mesmo projeto, corte em 0,25
        self.indice(tarefa(1, "remover rótulo", projeto="mercado"),           # 2 tipos: 0,5 x 1/2 = 0,25, entra
                    tarefa(2, "remover rótulo quebrado", projeto="mercado"),  # 3 tipos: 0,17, fica fora
                    tarefa(3, "remover rótulo quebrado"),                     # 0,17 + 0,1 do projeto, entra na frente
                    tarefa(4, "zumbido"))                                     # só o projeto: não entra
        self.assertEqual(self.fim(self.semelhantes("alinhar gelosia")).split()[0], "SEMELHANTES=3,1")

    def test_empate_fica_a_mais_nova_e_so_tres(self):
        self.indice(*(tarefa(n, "alinhar o cartão", dia=d) for n, d in ((1, 9), (2, 3), (3, 20), (4, 15))))
        self.assertEqual(self.fim(self.semelhantes("alinhar o cartão")).split()[0], "SEMELHANTES=3,4,1")

    def test_chave_curta_casa_com_palavra_curta(self):
        for tarefa_do_tipo, pedidos in (("alinhar gelosia", ("tirar botão", "tirar", "botão", "cores")),
                                        ("implementar xaxim", ("novo", "criar", "abas")), ("corrigir xaxim", ("sumiu",))):
            self.indice(tarefa(1, tarefa_do_tipo, projeto="mercado"))
            for pedido in pedidos:
                with self.subTest(pedido):
                    self.assertEqual(self.fim(self.semelhantes(pedido)), "SEMELHANTES=1")
        self.indice(tarefa(1, "alinhar gelosia", projeto="mercado"))
        self.assertEqual(self.fim(self.semelhantes("corredor")), "SEMELHANTES=")

    def test_risco_sobe_so_os_testes(self):
        for n, (pedido, palavra) in enumerate((("alinhar o campo de senha", "senha"), ("alinhar e apagar os dados do campo", "apagar"),
                                               ("mudar uma coluna do banco", "banco"), ("somar o dinheiro do caixa", "dinheiro"))):
            with self.subTest(palavra):
                self.assertIn(f"Risco: {palavra}. Os testes sobem um degrau: use os do ponto seguinte.", self.semelhantes(pedido))
                r = self.estima(400 + n, pedido=pedido).stdout
                self.assertIn(f"Risco: {palavra}", r)
                self.assertIn("1 ponto, previsto 10 min", r)
                self.assertIn("Testes (2 pontos): testes do ponto 2", r)
        self.assertNotIn("Risco:", self.semelhantes("alinhar o botão Excluir"))

    def test_pedido_em_arquivo_e_vazio(self):
        self.indice(tarefa(1, "alinhar o cartão"))
        arq = self.raiz / "pedido.md"
        arq.write_text("alinhar o cartão\n", encoding="utf-8")
        self.assertEqual(self.fim(self.semelhantes(str(arq))), "SEMELHANTES=1")
        arq.write_text(" \n", encoding="utf-8")
        for vazio in ("", "   ", str(arq)):
            with self.subTest(repr(vazio)):
                self.assertIn("FALHA: ", self.roda("semelhantes", "padaria", "--pedido", vazio, codigo=1).stderr)

    def test_linha_ilegivel_e_linhas_que_se_completam(self):
        self.indice({"tarefa": 1, "projeto": "padaria", "texto": "alinhar o cartão", "pontos": 2}, {"tarefa": 1, "real_min": 20.5})
        with (self.dados / "tarefas.jsonl").open("a") as f:
            f.write('{"tarefa": 2, "tex\n[1]\n')
        r = self.roda("semelhantes", "padaria", "--pedido", "alinhar o cartão")
        self.assertIn("AVISO", r.stderr)
        self.assertIn("real 20,5 min", r.stdout)
        self.assertEqual(self.fim(r.stdout), "SEMELHANTES=1")

    def test_duas_mil_tarefas_em_ate_2_s(self):
        self.indice(*(tarefa(n, f"alinhar cartão {n} da vitrine lote{n % 97} " + "pedido detalhado " * 30) for n in range(1, 2001)))
        antes = time.monotonic()
        self.semelhantes(ENTREGADOR)
        self.assertLess(time.monotonic() - antes, 2.0)

    def test_colunas_pelo_cabecalho_e_milhar(self):
        tempos = {**PREVISTO, 8: 1200}
        linhas = "".join(f"| porte {p} | testar {p} | {milhar(2 * m)} min | {p} | {milhar(m)} min |\n" for p, m in tempos.items())
        self.skill.write_text("## Quanto vale e quanto testar\n\n| Do porte de | O que testar | Teto | Pontos | Previsto |\n|--|--|--|--|--|\n" + linhas)
        self.indice(*(tarefa(n, "alinhar o cartão", 8, 1500) for n in (1, 2, 3)))
        s = self.semelhantes("alinhar o cartão")
        self.assertIn("real 1.500 min", s)
        self.assertIn("- 8 pontos · previsto 1.200 min, teto 2.400 min · do porte de: porte 8 · testes: testar 8", s)

    def test_regua_ausente_ou_incompleta_recusa(self):
        for texto in ("# Factory\n", TABELA.replace("| **8** |", "| oito |"), TABELA.replace("160 min", "logo"), TABELA.replace("Do porte de", "Tamanho")):
            self.skill.write_text(texto, encoding="utf-8")
            r = self.roda("semelhantes", "padaria", "--pedido", "alinhar", codigo=1)
            self.assertIn("Quanto vale e quanto testar", r.stderr)
            self.estima(codigo=1)
        self.assertEqual(self.lidos(), [])


class Estima(Base):
    def test_grava_os_dois_arquivos(self):
        self.indice(tarefa(7, "Padaria: nome do cliente alinhado nos cartões de pedidos", 1, 12))
        r = self.estima()
        self.assertIn("ESTIMATIVA: tarefa 312, 1 ponto, previsto 10 min, teto 20 min", r.stdout)
        self.assertIn("testes do ponto 1", r.stdout)
        [f] = self.lidos()
        self.assertRegex(f.pop("hora"), r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$")
        self.assertEqual(f, {"fato": "estimativa", "projeto": "padaria", "tarefa": 312, "quando": "antes", "pontos": 1,
                             "previsto_min": 10, "teto_min": 20, "parecidas": [{"tarefa": 7, "pontos": 1}],
                             "razao": "só alinhar um nome", "sessao": "s-1"})
        self.assertEqual(self.lidos("tarefas.jsonl")[-1],
                         {"tarefa": 312, "projeto": "padaria", "texto": ENTREGADOR, "pontos": 1, "previsto_min": 10})
        self.assertIn("só alinhar", (self.dados / "desempenho.jsonl").read_text(encoding="utf-8"))
        self.assertNotIn("entregador", (self.dados / "desempenho.jsonl").read_text(encoding="utf-8"))
        for nome in ("desempenho.jsonl", "tarefas.jsonl"):
            self.assertEqual((self.dados / nome).stat().st_mode & 0o777, 0o600)

    def test_sem_parecida_e_sem_quebra_de_linha_no_fim(self):
        self.dados.mkdir()
        (self.dados / "desempenho.jsonl").write_text("lixo sem quebra")
        self.estima(pontos=5)
        [f] = self.lidos()
        self.assertEqual((f["parecidas"], f["previsto_min"], f["teto_min"]), ([], 70, 140))

    def test_13_e_21_sao_projeto_e_nao_gravam(self):
        for pontos in (13, 21):
            erro = self.estima(pontos=pontos, codigo=1).stderr
            self.assertIn(f"FALHA: {pontos} pontos é projeto: quebre em tarefas menores antes de começar, cada uma com os seus pontos", erro)
        self.assertEqual(self.lidos() + self.lidos("tarefas.jsonl"), [])

    def test_previsto_vem_do_tempo_real_das_20_ultimas(self):
        self.skill.write_text(tabela({**PREVISTO, 1: 5, 2: 5}), encoding="utf-8")  # os pontos de baixo não seguram a conta
        casos = (([12] * 5, 10, 20), ([14] * 5, 15, 30), ([12.5] * 5, 15, 30), ([200] * 5, 40, 80), ([1] * 5, 5, 10), ([12] * 4, 40, 80), ([39] * 21 + [11] * 20, 10, 20))
        for i, (reais, previsto, teto) in enumerate(casos):
            with self.subTest(previsto=previsto, tarefas=len(reais)):
                linhas = [tarefa(n + 1, "x", 3, real) for n, real in enumerate(reais)]
                for n, t in enumerate(linhas):
                    t["fim"] = f"2026-11-01T10:{n:02d}:00Z"
                self.indice(*reversed(linhas))  # quem manda é o `fim`, não a ordem do arquivo
                tela = self.semelhantes("xilofone")  # a tela mostra o mesmo que o `estima` grava
                self.assertIn(f"- 3 pontos · previsto {previsto} min, teto {teto} min", tela)
                self.estima(900 + i, 3)
                f = self.lidos()[-1]
                self.assertEqual((f["previsto_min"], f["teto_min"]), (previsto, teto))

    def test_o_previsto_nunca_desce_de_um_ponto_para_o_outro(self):
        self.indice(*(tarefa(n, "x", 2, 14) for n in range(1, 6)), *(tarefa(n, "x", 3, 6) for n in range(11, 16)))
        tela = self.semelhantes("xilofone")
        self.assertIn("- 2 pontos · previsto 15 min, teto 30 min", tela)
        self.assertIn("- 3 pontos · previsto 15 min, teto 30 min", tela)
        self.estima(pontos=3)
        self.assertEqual(self.lidos()[-1]["previsto_min"], 15)

    def test_a_primeira_vale(self):
        self.estima()
        erro = self.estima(pontos=5, codigo=1).stderr
        self.assertIn("FALHA: ", erro)
        self.assertIn("1 ponto, previsto 10 min", erro)
        self.assertEqual(len(self.lidos()), 1)
        outra = self.estima(pontos=5, sessao="s-2").stdout
        self.assertIn("continua", outra)
        self.assertIn("previsto 10 min", outra)
        self.assertEqual([f["fato"] for f in self.lidos()], ["estimativa", "assume"])
        self.estima(sessao="s-2", codigo=1)
        self.estima(sessao=None, codigo=1)  # sem sessão não há troca provada

    def test_revisao(self):
        muda = ["--revisao", "a suíte inteira rodou à toa", "--causa", "testes"]
        self.estima(extra=muda, pedido=None, codigo=1)
        self.estima()
        r = self.estima(pontos=3, pedido=None, extra=muda)
        self.assertIn("previsto 40 min, teto 80 min", r.stdout)
        f = self.lidos()[-1]
        self.assertEqual((f["fato"], f["pontos"], f["previsto_min"], f["teto_min"], f["causa"], f["motivo"], f["razao"]),
                         ("revisao", 3, 40, 80, "testes", "a suíte inteira rodou à toa", "só alinhar um nome"))
        self.assertEqual(len(self.lidos("tarefas.jsonl")), 1)

    def test_recusas_nao_gravam(self):
        self.estima(1)
        self.registra(2)
        antes = [(self.dados / n).read_bytes() for n in ("desempenho.jsonl", "tarefas.jsonl")]
        base = {"projeto": "padaria", "n": "2", "pontos": "1", "razao": "r"}
        ruins = [{"n": "0"}, {"n": "-3"}, {"n": "2.5"}, {"n": "abc"}, {"pontos": "4"}, {"pontos": "x"}, {"razao": " "},
                 {"razao": "r" * 161}, {"projeto": "pa daria"}, {"projeto": "a/b"}, {"n": "1", "projeto": "mercado"}]
        extras = [["--revisao", "x"], ["--causa", "testes"], ["--revisao", "x", "--causa", "sono"],
                  ["--revisao", " ", "--causa", "testes"], ["--revisao", "x" * 161, "--causa", "testes"]]
        for caso, extra in [(c, []) for c in ruins] + [({"n": "1"}, e) for e in extras]:
            with self.subTest(caso=caso, extra=extra):
                v = {**base, **caso}
                r = self.roda("estima", v["projeto"], v["n"], "--pontos", v["pontos"], "--razao", v["razao"],
                              "--pedido", "alinhar", *extra, codigo=1)
                self.assertIn("FALHA: ", r.stderr)
        self.assertEqual([(self.dados / n).read_bytes() for n in ("desempenho.jsonl", "tarefas.jsonl")], antes)


class SemSpec(Base):
    """Recusa só de tarefa NOVA: sem spec v1.md, a primeira estimativa não grava (dono, 24/12/2026)."""

    def test_tarefa_nova_sem_spec_e_recusada(self):
        erro = self.estima(spec=False, codigo=1).stderr
        self.assertIn("FALHA: a tarefa 312 não tem spec registrada. Modelo: ~/fabrica/templates/spec.md. "
                      "Depois: spec.py registra 312 <arquivo>", erro)
        self.assertEqual(self.lidos(), [])
        self.assertEqual(self.lidos("tarefas.jsonl"), [])

    def test_com_spec_registrada_passa(self):
        self.registra()
        self.assertIn("ESTIMATIVA: tarefa 312, 1 ponto", self.estima(spec=False).stdout)
        self.assertEqual(len(self.lidos()), 1)

    def test_spec_de_outra_tarefa_nao_vale(self):
        self.registra(313)
        self.assertIn("não tem spec registrada", self.estima(spec=False, codigo=1).stderr)
        self.assertEqual(self.lidos(), [])

    def test_tarefa_com_estimativa_passa_sem_spec_com_e_sem_revisao(self):
        self.estima()  # a primeira, com spec
        shutil.rmtree(self.raiz / "specs")  # a spec some depois: a tarefa já tem estimativa
        erro = self.estima(spec=False, sessao="s-1", codigo=1).stderr  # mesma sessão, sem --revisao: a regra antiga
        self.assertIn("já tem estimativa", erro)
        self.assertNotIn("não tem spec registrada", erro)
        self.assertIn("ASSUME", self.estima(spec=False, pontos=5, sessao="s-2").stdout)
        muda = ["--revisao", "a suíte inteira rodou à toa", "--causa", "testes"]
        self.estima(spec=False, pedido=None, extra=muda)
        self.assertEqual(self.lidos()[-1]["fato"], "revisao")


class Fabrica(Base):
    def test_funcoes_para_a_folha_seguinte(self):
        self.estima()
        codigo = ("import json,sys; sys.path.insert(0, sys.argv[1]); import desempenho as d; "
                  "print(json.dumps([str(d.pasta()), len(d.fatos()), sorted(d.regua()), list(d.CAUSAS)]))")
        r = subprocess.run([sys.executable, "-B", "-c", codigo, str(self.script.parent)], text=True, capture_output=True,
                           env={**os.environ, "FABRICA_DESEMPENHO_DIR": str(self.dados)}, timeout=10)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(r.stdout), [str(self.dados), 1, list(ESCALA),
                         "vaga github parada outra juiz testes preparo codigo pressa escopo partes ferramenta".split()])

    def test_a_regua_de_verdade(self):
        codigo = "import json,sys; sys.path.insert(0, sys.argv[1]); import desempenho as d; print(json.dumps(d.regua()))"
        r = subprocess.run([sys.executable, "-B", "-c", codigo, str(RAIZ / "bin")], text=True, capture_output=True, timeout=10)
        self.assertEqual(r.returncode, 0, r.stderr)
        regua = {int(k): v for k, v in json.loads(r.stdout).items()}
        self.assertEqual(sorted(regua), list(ESCALA))
        previstos = [regua[p]["previsto"] for p in ESCALA]
        self.assertEqual(previstos, sorted(previstos))  # nunca desce de um ponto para o outro
        for p in ESCALA:
            self.assertEqual(regua[p]["teto"], 2 * regua[p]["previsto"], p)
            self.assertTrue(regua[p]["porte"] and regua[p]["testar"], p)

if __name__ == "__main__":
    unittest.main()
