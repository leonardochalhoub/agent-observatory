#!/usr/bin/env python3
"""F66 parte 4: a receita do grupo. Sorteio, prova (Mann-Whitney unilateral a 10%, aproximação normal com correção de empates), freio de 4 recusas nos 10 primeiros, regras de 14 dias, escada de modelos, e o que o preflight imprime e o fim grava. Hermético: dados inventados; FABRICA_DESEMPENHO_DIR, TMPDIR e projetos de mentira próprios; nunca grava em ~/.local/share/factory/."""
import hashlib, json, math, os, random, sys, tempfile, time, unittest
from pathlib import Path
from unittest import mock

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
import test_folha  # noqa: E402 (o módulo, não as classes: os testes dele não rodam aqui)
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

ESCADA = (("haiku-5.5", "high"), ("haiku-5.5", "xhigh"), ("haiku-5.5", "max"), ("sonnet-5.6", "low"), ("sonnet-5.6", "medium"),
          ("sonnet-5.6", "high"))
GRUPOS_DO_ANEXO_D = ("tela-S", "dado-S", "ferramenta-S", "banco-S", "tela-XS", "dado-XS", "ferramenta-XS", "texto-S", "banco-XS")
# Dispersão (log) da simulação do A-4: a cauda do meio da tabela. A de tela S (~1,47) dá potência ~0,6 e o 7 em 10 não se sustenta: ver Open Questions.
SIGMA_CAUDA = 1.0
FAST = [5 + i / 10 for i in range(40)]
SLOW = [10 + i / 10 for i in range(40)]


def rc():
    import receita  # noqa: E402 (dentro da função: sem bin/receita.py, cada teste falha pelo motivo certo)
    return receita


def spec(effort="S", touches=(), creates=(), ident="T-20261224-rc-par"):
    def lista(nome, itens):
        return f"{nome}: []\n" if not itens else f"{nome}:\n" + "".join(f"  - {i}\n" for i in itens)
    return (f'---\nid: {ident}\ntitulo: "Teste da receita"\neffort: {effort}\n'
            + lista("touches_paths", touches) + lista("creates_paths", creates) + "---\n\nCorpo.\n")


def lado_esperado(id_folha):
    """Par do último dígito hexadecimal do sha1 do id = nova; ímpar = atual."""
    digito = hashlib.sha1(id_folha.encode("utf-8")).hexdigest()[-1]
    return "nova" if int(digito, 16) % 2 == 0 else "atual"


def ident_com(lado):
    for k in range(200):
        ident = f"T-20261224-rc-{k}"
        if lado_esperado(ident) == lado:
            return ident
    raise AssertionError(f"nenhum id de teste cai em {lado}")


def lin(grupo, minutos, aceito=True):
    return {"grupo": grupo, "duration_s": round(minutos * 60), "accepted": aceito}


def prazos():
    """tela-S com 2 casos de 10 min; tela-XS com 2 de 30 min. Tipo tela = 20; prazo de tela-S = (2×10 + 8×20)/10 = 18."""
    return [lin("tela-S", 10), lin("tela-S", 10), lin("tela-XS", 30), lin("tela-XS", 30)]


def aceites(minutos):
    return [{"min": m, "aceito": True} for m in minutos]


def laco(r, mediana):
    return {"min": r.lognormvariate(math.log(mediana), SIGMA_CAUDA), "aceito": True}


def prova(semente, mediana_nova, mediana_atual):
    r = random.Random(semente)
    nova = [laco(r, mediana_nova) for _ in range(40)]
    atual = [laco(r, mediana_atual) for _ in range(40)]
    return rc().veredito(nova, atual, dias=0)[0]


def linhas_com(texto, prefixo):
    return [l for l in texto.splitlines() if l.startswith(prefixo)]


def registra_executor(teste):
    """Parte com código tem WORKER no registro (R-6, conta-do-supervisor): a entrada do executor no estado da parte, como o fundo grava."""
    (arq,) = list(Path(teste.d, ".git/folha").glob("*.json"))
    e = json.loads(arq.read_text())
    e["executores"] = [{"pasta": "worker", "branch": "worker-branch", "modelo": "claude-haiku-5-5", "esforco": "high",
                        "especialista": "agentspec:python:python-developer", "sessao": None}]
    arq.write_text(json.dumps(e))


class Isolado(unittest.TestCase):
    """Os testes de função gravam só no registro de mentira; nada toca ~/.local/share/factory/."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        ambiente = mock.patch.dict(os.environ, {"FABRICA_DESEMPENHO_DIR": str(Path(self.t.name, "desempenho")), "TMPDIR": self.t.name,
                                                "CVG_NASCIMENTOS": str(Path(self.t.name, "nascimentos.jsonl")),
                                                "FABRICA_VAGAS_DIR": str(Path(self.t.name, "vagas"))})
        ambiente.start()
        self.addCleanup(ambiente.stop)


class Sorteio(Isolado):
    """B-1: o lado sai da paridade do sha1 do id. Com dois lados possíveis no sorteio, os dois aparecem."""

    def test_sorteio_segue_a_paridade_do_sha1(self):
        ids = [f"T-20261224-sorteio-{k}" for k in range(40)]
        for i in ids:
            self.assertEqual(rc().sorteio(i), lado_esperado(i), i)
        self.assertEqual({lado_esperado(i) for i in ids}, {"nova", "atual"}, "o teste precisa dos dois lados")


class Inicio(Isolado):
    """B-2: os nove grupos do anexo D partem de Haiku 5.5 max (dono, 28/12); grupo sem linha no anexo D não tem receita."""

    def test_nove_grupos_do_anexo_d_partem_em_haiku_max(self):
        for g in GRUPOS_DO_ANEXO_D:
            self.assertEqual(rc().inicio(g), ("haiku-5.5", "max"), g)

    def test_grupo_sem_linha_no_anexo_d_nao_tem_receita(self):
        for g in ("tela-M", "sem-grupo"):
            self.assertIsNone(rc().inicio(g), g)


class Prazo(Isolado):
    """B-3: com menos de 8 casos, (n × mediana do grupo + 8 × mediana do tipo) / (n + 8), inteiro mais próximo; só casos aceitos."""

    def test_dois_casos_usam_a_formula(self):
        self.assertEqual(rc().prazo_min("tela-S", prazos()), 18)

    def test_recusada_nao_conta(self):
        self.assertEqual(rc().prazo_min("tela-S", prazos() + [lin("tela-S", 999, aceito=False)]), 18)

    def test_sem_casos_do_grupo_vale_a_mediana_do_tipo(self):
        self.assertEqual(rc().prazo_min("tela-M", prazos()), 20)

    def test_sem_linha_do_tipo_nao_tem_prazo(self):
        self.assertIsNone(rc().prazo_min("tela-S", []))


class Escada(Isolado):
    """B-4: receita só sai da escada de modelos; fora dela, a recusa vem com motivo escrito."""

    def test_pares_da_escada_passam(self):
        for m, e in ESCADA:
            self.assertEqual(rc().valida(m, e), "", (m, e))

    def test_fora_da_escada_e_recusada_com_motivo(self):
        for m, e in (("haiku-5.5", "low"), ("haiku-5.5", "medium"), ("opus-5", "high"), ("sonnet-5.6", "xhigh"), ("sonnet-5.6", "max")):
            motivo = rc().valida(m, e)
            self.assertIsInstance(motivo, str, (m, e))
            self.assertTrue(motivo.strip(), (m, e))


class Veredito(Isolado):
    """B-5: a prova vem com 40 aceites de cada lado; só fica se for mais rápida (Mann-Whitney a 10%) e não for recusada mais vezes.
    Inconclusivo e não demonstrado nunca viram nao_ajudou."""

    def test_sonnet_low_so_entra_depois_do_haiku_max(self):
        # dono, 28/12: workers começam em Haiku 5.5 max; Sonnet 5.6 entra em low e vai só até high (sem xhigh nem max)
        e = list(rc().ESCADA)
        self.assertEqual([p for p in e if p[0] == "haiku-5.5"], [("haiku-5.5", "high"), ("haiku-5.5", "xhigh"), ("haiku-5.5", "max")])
        self.assertEqual([p for p in e if p[0] == "sonnet-5.6"], [("sonnet-5.6", "low"), ("sonnet-5.6", "medium"), ("sonnet-5.6", "high")])
        self.assertEqual(e.index(("sonnet-5.6", "low")), e.index(("haiku-5.5", "max")) + 1)

    def test_mann_whitney_pequeno_quando_a_nova_e_menor(self):
        self.assertLess(rc().mann_whitney_menor(FAST, SLOW), 0.10)
        self.assertGreater(rc().mann_whitney_menor(SLOW, FAST), 0.9)

    def test_mais_rapida_com_prova_completa_fica(self):
        self.assertEqual(rc().veredito(aceites(FAST), aceites(SLOW), dias=0)[0], "ajudou")

    def test_igual_com_prova_completa_nao_ajudou(self):
        self.assertEqual(rc().veredito(aceites(SLOW), aceites(SLOW), dias=0)[0], "nao_ajudou")

    def test_mais_rapida_mas_recusada_mais_vezes_nao_fica(self):
        nova = aceites(FAST) + [{"min": 20.0, "aceito": False}] * 10  # recusas depois do 10º: o freio não dispara
        self.assertEqual(rc().veredito(nova, aceites(SLOW), dias=0)[0], "nao_ajudou")

    def test_antes_de_14_dias_com_pouco_fica_em_teste(self):
        self.assertEqual(rc().veredito(aceites(FAST[:10]), aceites(SLOW[:10]), dias=3)[0], "em-teste")

    def test_menos_de_20_em_14_dias_e_inconclusivo(self):
        self.assertEqual(rc().veredito(aceites(FAST[:10]), aceites(SLOW[:10]), dias=14)[0], "inconclusivo")

    def test_20_a_39_em_14_dias_sem_ganho_nao_demonstrado(self):
        self.assertEqual(rc().veredito(aceites(SLOW[:30]), aceites(SLOW[:30]), dias=14)[0], "nao_demonstrado")

    def test_20_a_39_em_14_dias_com_ganho_fica(self):
        self.assertEqual(rc().veredito(aceites(FAST[:30]), aceites(SLOW[:30]), dias=14)[0], "ajudou")


class Freio(Isolado):
    """B-7: a quarta recusa entre os 10 primeiros laços da receita nova para na hora; depois do 10º não para."""

    def test_quarta_recusa_nos_dez_primeiros_para_na_hora(self):
        seq = [True, False, True, False, True, True, False, True, False, True]  # recusas nas posições 2, 4, 7 e 9
        paradas = [k for k in range(1, len(seq) + 1) if rc().freio(seq[:k]) is not None]
        self.assertEqual(paradas[:1], [9], "o freio tinha de disparar na 4ª recusa, na posição 9")
        self.assertEqual(rc().freio(seq), 9)

    def test_quarta_recusa_depois_do_decimo_nao_para(self):
        seq = [False, False, False, True, True, True, True, True, True, True, False, True]  # 3 nos 10 primeiros; a 4ª na 11
        self.assertIsNone(rc().freio(seq))

    def test_tres_recusas_nos_dez_primeiros_nao_para(self):
        self.assertIsNone(rc().freio([False, True, False, True, True, False, True, True, True, True]))

    def test_veredito_com_freio_sai(self):
        nova = [{"min": 5.0, "aceito": False}] * 4 + aceites(FAST[:36])
        self.assertEqual(rc().veredito(nova, aceites(SLOW), dias=0)[0], "saiu")


class Simulacao(Isolado):
    """B-6: laços simulados com semente fixa, 40 de cada lado, mediana da tela S (11 min) e dispersão SIGMA_CAUDA."""

    def test_receita_40_por_cento_mais_rapida_fica_em_7_de_10(self):
        t0 = time.monotonic()
        fica = sum(prova(s, 0.6 * 11, 11) == "ajudou" for s in range(10))
        self.assertGreaterEqual(fica, 7, f"{fica} de 10 ficaram")
        self.assertLess(time.monotonic() - t0, 120)

    def test_receita_igual_fica_em_no_maximo_13_de_100(self):
        t0 = time.monotonic()
        fica = sum(prova(s, 11, 11) == "ajudou" for s in range(100))
        self.assertLessEqual(fica, 13, f"{fica} de 100 ficaram")
        self.assertLess(time.monotonic() - t0, 120)


class Registro(Isolado):
    """B-8: a receita vira fato `receita` em licoes.jsonl com os campos do anexo B."""

    def test_registra_o_fato_receita_com_os_campos_do_anexo_b(self):
        rc().registra(grupo="tela-S", versao="v2", campos={"modelo": "haiku-5.5", "esforco": "high", "prazo_min": 18, "tela_min": 20, "partes": 40},
                      era="2026-12-24", licao="teste", estado="em-teste", motivo="")
        dados = [json.loads(l) for l in Path(os.environ["FABRICA_DESEMPENHO_DIR"], "licoes.jsonl").read_text().splitlines()]
        self.assertEqual(len(dados), 1)
        fato = dados[0]
        self.assertEqual(fato.get("fato"), "receita")
        for campo in ("grupo", "versao", "campos", "era", "licao", "estado", "motivo", "hora"):
            self.assertIn(campo, fato)
        self.assertEqual(fato["campos"]["modelo"], "haiku-5.5")
        self.assertEqual(fato["estado"], "em-teste")


class Linha(test_folha.Base):
    """B-9: o preflight imprime RECEITA= depois de GRUPO= e antes de PREFLIGHT=; o fim grava receita {versao, lado}. Nunca recusa por ela."""

    def setUp(self):
        super().setUp()
        t = self.t.name
        self.env.update({"CVG_NASCIMENTOS": str(Path(t, "nascimentos.jsonl")), "TMPDIR": t, "FABRICA_DESEMPENHO_DIR": str(Path(t, "desempenho")),
                         "FABRICA_VAGAS_DIR": str(Path(t, "vagas"))})
        self.commit("factory/runs.jsonl", "".join(json.dumps(l) + "\n" for l in prazos()))

    def registro(self, *fatos):
        Path(self.env["FABRICA_DESEMPENHO_DIR"], "licoes.jsonl").write_text("".join(json.dumps(f) + "\n" for f in fatos))

    def candidata(self):
        return {"fato": "receita", "grupo": "tela-S", "versao": "v2", "campos": {"modelo": "haiku-5.5", "esforco": "xhigh", "prazo_min": 18, "tela_min": 20, "partes": 40},
                "era": "2026-12-24", "licao": "teste", "estado": "em-teste", "motivo": "", "hora": "2026-12-24T03:00:00Z"}

    def pre(self, ident="T-20261224-rc-par", texto=None, effort="S"):
        self.commit("cvg/tasks/s.md", texto or spec(effort, touches=["components/Cartao.tsx"], ident=ident))
        return self.run_folha("preflight", "cvg/tasks/s.md")

    def test_sem_candidata_imprime_a_atual(self):
        r = self.pre(ident_com("atual"))
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), ["RECEITA=v1 atual modelo=haiku-5.5 esforco=max prazo_min=18"], r.stdout + r.stderr)
        saida = r.stdout.splitlines()
        i_grupo = next(i for i, l in enumerate(saida) if l.startswith("GRUPO="))
        i_receita = next(i for i, l in enumerate(saida) if l.startswith("RECEITA="))
        i_pre = next(i for i, l in enumerate(saida) if l.startswith("PREFLIGHT="))
        self.assertLess(i_grupo, i_receita)
        self.assertLess(i_receita, i_pre)

    def test_candidata_entra_pelo_sorteio_par(self):
        self.registro(self.candidata())
        r = self.pre(ident_com("nova"))
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), ["RECEITA=v2 nova modelo=haiku-5.5 esforco=xhigh prazo_min=18"], r.stdout + r.stderr)

    def test_candidata_sorteio_impar_fica_na_atual(self):
        self.registro(self.candidata())
        r = self.pre(ident_com("atual"))
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), ["RECEITA=v1 atual modelo=haiku-5.5 esforco=max prazo_min=18"], r.stdout + r.stderr)

    def test_grupo_fora_da_tabela_imprime_nenhuma(self):
        r = self.pre(ident_com("atual"), effort="M")
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), ["RECEITA=nenhuma"], r.stdout + r.stderr)

    def test_spec_ilegivel_imprime_nenhuma(self):
        r = self.pre(texto="isto não é um task-spec\n")
        self.assertEqual(linhas_com(r.stdout, "GRUPO="), ["GRUPO=sem-grupo"], r.stdout + r.stderr)
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), ["RECEITA=nenhuma"], r.stdout + r.stderr)

    def test_registro_ilegivel_avisa_e_segue(self):
        limpo = self.pre(ident_com("atual"))
        self.registro()
        Path(self.env["FABRICA_DESEMPENHO_DIR"], "licoes.jsonl").write_text("isto não é json\n")
        r = self.pre(ident_com("atual"))
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), linhas_com(limpo.stdout, "RECEITA="), r.stdout + r.stderr)
        self.assertEqual(len(linhas_com(r.stdout, "RECEITA=")), 1, r.stdout + r.stderr)
        self.assertEqual(r.returncode, limpo.returncode, r.stdout + r.stderr)
        self.assertIn("AVISO", r.stdout + r.stderr)
        self.assertFalse([l for l in linhas_com(r.stdout, "FALHA:") if "receita" in l.lower()], r.stdout)

    def test_linha_sem_grupo_ganha_o_do_contrato_no_projeto(self):
        # o registro do painel tinha 514 linhas e nenhuma com o grupo: todo contrato saía "nenhuma" (24/12)
        linhas = [{k: v for k, v in l.items() if k != "grupo"} | {"task_id": f"T-20261201-antiga-{i}"} for i, l in enumerate(prazos())]
        self.commit("factory/runs.jsonl", "".join(json.dumps(l) + "\n" for l in linhas))
        self.assertEqual(linhas_com(self.pre(ident_com("atual")).stdout, "RECEITA="), ["RECEITA=nenhuma"], "sem contrato no projeto, a linha não conta")
        for i, tamanho in enumerate(("S", "S", "XS", "XS")):  # os tamanhos de prazos()
            self.commit(f"cvg/tasks/T-20261201-antiga-{i}.md", spec(tamanho, touches=["components/Cartao.tsx"], ident=f"T-20261201-antiga-{i}"))
        r = self.pre(ident_com("atual"))
        self.assertEqual(linhas_com(r.stdout, "RECEITA="), ["RECEITA=v1 atual modelo=haiku-5.5 esforco=max prazo_min=18"], r.stdout + r.stderr)

    def test_fim_grava_versao_e_lado(self):
        self.registro(self.candidata())
        self.commit("cvg/tasks/s.md", spec("S", touches=["components/Cartao.tsx"], ident=ident_com("nova")))
        self.env.pop("FABRICA_JUIZ", None)
        self.run_folha("inicio", "cvg/tasks/s.md")
        base = self.git("rev-parse", "HEAD")
        self.commit("components/Cartao.tsx", "codigo\n")
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho "accepted: true" >> cvg/tasks/s.md\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        registra_executor(self)
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita", "--notas", "executor haiku")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        ultima = json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])
        self.assertEqual(ultima.get("receita"), {"versao": "v2", "lado": "nova"}, ultima.get("receita"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
