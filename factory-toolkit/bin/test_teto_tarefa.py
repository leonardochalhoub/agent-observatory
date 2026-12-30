"""Teto de US$ 5 por tarefa (T-20261230-teto-por-tarefa, B-1 e B-4): faixas, bloqueio, soma, causa, textos e o portão.

Classe Teto: a API pura (sessao.py e desempenho.py), sem repo. Classe Portao: folha.py preflight e folha.py fundo de
verdade, numa repo descartável; estimativa, partes e causa são escritas à mão. HOME, Vigia e desempenho são de teste.
Rode na raiz do projeto: python3 -m unittest bin/test_teto_tarefa.py
"""
import datetime, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest import mock

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))  # roda também com `python3 -m unittest bin/...`
import desempenho  # noqa: E402
import folha  # noqa: E402
import sessao  # noqa: E402
from folha import caminho_limites_projeto  # noqa: E402

FACTORY = BIN.parent
FOLHA = str(BIN / "folha.py")
SPEC = "cvg/tasks/T-20261230-teto-por-tarefa.md"
SID = "sessao-de-teste-teto"
UTC = datetime.timezone.utc


def iso(dt):
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z")


def msg(saida):
    return saida.stdout + saida.stderr


def falhas_com_dinheiro(saida):
    """As linhas FALHA que falam de US$: a recusa do teto (uma linha por recusa)."""
    return [linha for linha in msg(saida).splitlines() if "FALHA" in linha and "US$" in linha]


class Teto(unittest.TestCase):
    """As funções puras: faixas, bloqueio, textos, soma, fim da parte que levou a US$ 5 e causa. Sem CLI."""

    def test_limite_de_5_dolares_por_tarefa(self):
        self.assertEqual(sessao.TETO_TAREFA_USD, 5.0)

    def test_faixas_e_nao_medido_nunca_vira_zero(self):
        self.assertEqual(sessao.faixa_da_tarefa(None), "nao_medido")
        self.assertEqual(sessao.faixa_da_tarefa(0.0), "ok")
        self.assertEqual(sessao.faixa_da_tarefa(4.99), "ok")
        self.assertEqual(sessao.faixa_da_tarefa(5.0), "passou")
        self.assertEqual(sessao.faixa_da_tarefa(9.99), "passou")
        self.assertEqual(sessao.faixa_da_tarefa(10.0), "dobro")
        self.assertEqual(sessao.faixa_da_tarefa(12.5), "dobro")
        self.assertEqual(sessao.faixa_da_tarefa(4.9999999999), "passou", "soma de centavos em float não erra a faixa")

    def test_bloqueio_da_folha_nova(self):
        self.assertTrue(sessao.bloqueia_folha_nova("passou", False))
        self.assertFalse(sessao.bloqueia_folha_nova("passou", True))
        self.assertTrue(sessao.bloqueia_folha_nova("dobro", True), "em dobro, nem com causa")
        self.assertTrue(sessao.bloqueia_folha_nova("dobro", False))
        self.assertFalse(sessao.bloqueia_folha_nova("ok", False))
        self.assertFalse(sessao.bloqueia_folha_nova("nao_medido", False), "custo não medido nunca bloqueia")

    def test_textos_minimos_das_faixas(self):
        passou = sessao.texto_da_faixa("passou", 6.2, 0)
        self.assertIn("AVISO", passou)
        self.assertIn("US$ 6,20", passou)
        self.assertIn("US$ 5", passou)
        dobro = sessao.texto_da_faixa("dobro", 11.0, 0)
        self.assertIn("FALHA", dobro)
        self.assertIn("parar", dobro)
        self.assertIn("coordenador", dobro)
        self.assertIn("custo não medido", sessao.texto_da_faixa("nao_medido", None, 2))
        self.assertEqual(sessao.texto_da_faixa("ok", 1.0, 0), "")

    def test_soma_nao_mede_parte_sem_custo_como_zero(self):
        partes = [{"supervisor_custo": {"usd": 2.0}}, {"supervisor_custo": None}, {}]
        self.assertEqual(desempenho.gasto_da_tarefa(partes, 1.0), (3.0, 2), "sem medida fica fora da soma e conta em faltam")
        self.assertEqual(desempenho.gasto_da_tarefa([{"supervisor_custo": None}], None), (None, 2), "nada medido é None")
        self.assertEqual(desempenho.gasto_da_tarefa([], 0.0), (0.0, 0))

    def test_partes_so_das_sessoes_da_tarefa_depois_da_estimativa(self):
        fatos = [{"fato": "estimativa", "tarefa": 444, "hora": "2026-12-30T09:00:00Z", "sessao": "eu"}]
        medidor = [{"supervisor_sessao": {"claude": "eu"}, "ended_at": "2026-12-30T10:00:00Z"},
                   {"supervisor_sessao": {"claude": "outra"}, "ended_at": "2026-12-30T10:00:00Z"},
                   {"supervisor_sessao": {"claude": "eu"}, "ended_at": "2026-12-30T08:00:00Z"}]
        self.assertEqual(desempenho.partes_da_tarefa(444, medidor, fatos), [medidor[0]])

    def test_fim_da_parte_que_levou_a_5_e_causa_so_depois_dele(self):
        t1, t2 = "2026-12-30T10:00:00Z", "2026-12-30T11:00:00Z"
        partes = [{"ended_at": t2, "supervisor_custo": {"usd": 2.4}}, {"ended_at": t1, "supervisor_custo": {"usd": 3.0}}]
        self.assertEqual(desempenho.fim_da_parte_que_levou(partes, 5.0), t2, "3,0 em t1 e 2,4 em t2: quem levou a 5 é t2")
        self.assertIsNone(desempenho.fim_da_parte_que_levou(partes[:1], 5.0))
        fatos = [{"fato": "revisao", "tarefa": 444, "hora": "2026-12-30T10:30:00Z", "causa": "escopo"},
                 {"fato": "revisao", "tarefa": 444, "hora": "2026-12-30T11:30:00Z", "causa": ""}]
        self.assertFalse(desempenho.causa_gravada_depois(fatos, 444, t2), "antes do fim de t2, e causa vazia: não vale")
        fatos.append({"fato": "revisao", "tarefa": 444, "hora": "2026-12-30T11:45:00Z", "causa": "escopo"})
        self.assertTrue(desempenho.causa_gravada_depois(fatos, 444, t2))
        self.assertFalse(desempenho.causa_gravada_depois(fatos, 445, t2), "outra tarefa não conta")
        self.assertFalse(desempenho.causa_gravada_depois(fatos, 444, None), "sem fim, não há depois")


AGORA = datetime.datetime(2026, 12, 30, 12, 0, tzinfo=UTC)


def resposta(hora, usd=0.0, agentes=0.0, sem=0):
    """Uma resposta da conversa: (instante, usd, agentes_usd, sem_preco)."""
    return (datetime.datetime.fromisoformat(hora.replace("Z", "+00:00")), usd, agentes, sem)


def fato(tipo, tarefa, hora, sessao_):
    return {"fato": tipo, "tarefa": tarefa, "hora": hora, "sessao": sessao_}


def parte(sessao_, inicio, fim, usd=0.0, agentes=0.0, executores=()):
    return {"supervisor_sessao": {"claude": sessao_}, "started_at": inicio, "ended_at": fim,
            "supervisor_custo": {"usd": usd, "agentes_usd": agentes, "sem_preco": 0}, "executores": list(executores)}


class Conversas:
    """Fake de sessao.conversa e sessao.custo: cada sessão tem respostas, e a conta soma as do intervalo [desde, ate]."""

    def __init__(self, conversas):
        self.conversas = conversas

    def conversa(self, sessao_):
        return sessao_ if sessao_ in self.conversas else None

    def custo(self, arq, desde, ate):
        if arq is None:
            return None, ["conversa do SUPERVISOR não achada: custo não medido"]
        do_intervalo = [r for r in self.conversas[arq] if desde <= r[0] <= ate]
        return {"usd": sum(r[1] for r in do_intervalo), "agentes_usd": sum(r[2] for r in do_intervalo),
                "sem_preco": sum(r[3] for r in do_intervalo)}, []


class TetoDaSessao(unittest.TestCase):
    """folha.teto_da_tarefa (B-1 a B-4, 30/12) com as leituras trocadas por fakes: fatos, medidor, conversas e estados abertos."""

    def teto(self, fatos, medidor=(), conversas=None, estados=()):
        fake = Conversas(conversas or {})
        with mock.patch.object(desempenho, "fatos", return_value=fatos), \
                mock.patch.object(desempenho, "quem_sou", return_value={"sessao": "eu"}), \
                mock.patch.object(folha, "ledger_de", return_value=(list(medidor), 0)), \
                mock.patch.object(folha, "raiz_e_pasta", return_value=(Path("/repo"), Path("/repo/.git/folha"))), \
                mock.patch.object(folha, "estados_abertos", return_value=[(None, e) for e in estados]), \
                mock.patch.object(folha, "agora", return_value=AGORA), \
                mock.patch.object(sessao, "conversa", side_effect=fake.conversa), \
                mock.patch.object(sessao, "custo", side_effect=fake.custo):
            return folha.teto_da_tarefa("/repo")

    def test_conversa_desta_sessao_vale_da_estimativa_ate_agora(self):
        """B-1: o gasto de antes do preflight (fora de qualquer parte) entra, e o que fechou não some."""
        fatos = [fato("estimativa", 444, "2026-12-30T09:00:00Z", "eu")]
        medidor = [parte("eu", "2026-12-30T10:00:00Z", "2026-12-30T10:30:00Z", usd=0.1)]
        conversas = {"eu": [resposta("2026-12-30T09:30:00Z", 2.5), resposta("2026-12-30T10:10:00Z", 0.1),
                            resposta("2026-12-30T11:00:00Z", 0.4)]}
        t = self.teto(fatos, medidor, conversas)
        self.assertEqual((round(t["usd"], 6), t["faltam"]), (3.0, 0), "3,0 = 2,5 antes do preflight + 0,1 fechado + 0,4 em curso")

    def test_janela_de_outra_tarefa_na_mesma_conversa_fica_de_fora(self):
        """B-1: a parte da tarefa 445 na conversa desta sessão não conta na 444; a 444 volta depois dela."""
        fatos = [fato("estimativa", 444, "2026-12-30T09:00:00Z", "eu"),
                 fato("estimativa", 445, "2026-12-30T10:00:00Z", "eu"),
                 fato("revisao", 444, "2026-12-30T11:00:00Z", "eu")]
        medidor = [parte("eu", "2026-12-30T10:00:00Z", "2026-12-30T10:30:00Z", usd=0.5)]
        conversas = {"eu": [resposta("2026-12-30T09:30:00Z", 1.0), resposta("2026-12-30T10:10:00Z", 0.5),
                            resposta("2026-12-30T11:20:00Z", 0.5)]}
        t = self.teto(fatos, medidor, conversas)
        self.assertEqual((round(t["usd"], 6), t["faltam"]), (1.5, 0), "2,0 da conversa menos 0,5 da tarefa 445")

    def test_parte_de_outra_sessao_vale_usd_mais_agentes(self):
        """B-2: parte gravada de outra sessão conta o usd e o agentes_usd."""
        fatos = [fato("estimativa", 444, "2026-12-30T09:00:00Z", "eu"),
                 fato("assume", 444, "2026-12-30T09:00:00Z", "outra")]
        medidor = [parte("outra", "2026-12-30T09:50:00Z", "2026-12-30T10:00:00Z", usd=1.0, agentes=0.5)]
        t = self.teto(fatos, medidor, {"eu": []})
        self.assertEqual((round(t["usd"], 6), t["faltam"]), (1.5, 0))

    def test_executores_do_cvg_loop_entram_uma_vez_por_sessao_e_o_orca_nao(self):
        """B-3: a conversa de cada executor do cvg loop (fechado ou em curso) entra uma vez; worker Orca fica de fora."""
        fatos = [fato("estimativa", 444, "2026-12-30T09:00:00Z", "eu"),
                 fato("assume", 444, "2026-12-30T09:00:00Z", "outra")]
        medidor = [
            parte("eu", "2026-12-30T09:30:00Z", "2026-12-30T10:00:00Z", executores=[
                {"pasta": "/w/1", "sessao": "exec-1", "motor": None},
                {"pasta": "/w/o", "sessao": "orca-w", "motor": "orca"}]),
            parte("outra", "2026-12-30T10:00:00Z", "2026-12-30T10:20:00Z", executores=[
                {"pasta": "/w/1", "sessao": "exec-1", "motor": None},
                {"pasta": "/w/2", "sessao": "exec-2", "motor": None}])]
        estados = [{"raiz": "/repo", "executores": [{"pasta": "/w/2", "sessao": "exec-2", "motor": None},
                                                    {"pasta": "/w/3", "sessao": "exec-3", "motor": None}]}]
        conversas = {"eu": [resposta("2026-12-30T09:45:00Z", 0.5)], "outra": [],
                     "exec-1": [resposta("2026-12-30T09:40:00Z", 2.0)], "exec-2": [resposta("2026-12-30T10:05:00Z", 1.0)],
                     "exec-3": [resposta("2026-12-30T10:30:00Z", 0.25)], "orca-w": [resposta("2026-12-30T09:35:00Z", 9.0)]}
        t = self.teto(fatos, medidor, conversas, estados)
        self.assertEqual((round(t["usd"], 6), t["faltam"]), (3.75, 0), "0,5 eu + 2,0 exec-1 + 1,0 exec-2 + 0,25 exec-3")

    def test_conversa_nao_achada_ou_sem_preco_conta_em_faltam_nunca_zero(self):
        """B-4: executor sem conversa e conversa sem preço ficam em faltam; a parte fechada sem conversa vale o gravado."""
        fatos = [fato("estimativa", 444, "2026-12-30T09:00:00Z", "eu")]
        com_exec_sem_conversa = [{"raiz": "/repo", "executores": [{"pasta": "/w/x", "sessao": "exec-x", "motor": None}]}]
        t = self.teto(fatos, [], {"eu": [resposta("2026-12-30T09:30:00Z", 1.0)]}, com_exec_sem_conversa)
        self.assertEqual((round(t["usd"], 6), t["faltam"]), (1.0, 1), "o executor sem conversa não vira zero, conta em faltam")
        t = self.teto(fatos, [], {"eu": [resposta("2026-12-30T09:30:00Z", 1.0, sem=1)]})
        self.assertEqual((t["usd"], t["faltam"], t["faixa"]), (None, 1, "nao_medido"), "conversa sem preço não é 1,0 nem zero")
        t = self.teto(fatos, [parte("eu", "2026-12-30T10:00:00Z", "2026-12-30T10:30:00Z", usd=0.8)], {})
        self.assertEqual((round(t["usd"], 6), t["faltam"]), (0.8, 1), "conversa não achada: vale a parte fechada, e a em curso conta em faltam")

    def test_custo_da_parte_inclui_agentes_e_gasto_aceita_conversas(self):
        """B-2 e B-3: custo da parte é usd + agentes_usd (registro antigo sem agentes conta só o usd); conversas entram em gasto."""
        self.assertEqual(desempenho.custo_usd_da_parte({"supervisor_custo": {"usd": 1.0, "agentes_usd": 0.5}}), 1.5)
        self.assertEqual(desempenho.custo_usd_da_parte({"supervisor_custo": {"usd": 1.0}}), 1.0, "registro antigo, sem agentes_usd")
        self.assertIsNone(desempenho.custo_usd_da_parte({"supervisor_custo": {"usd": 1.0, "agentes_usd": None}}))
        self.assertEqual(desempenho.gasto_da_tarefa([], 1.0, [2.0, None]), (3.0, 1), "conversa sem medida conta em faltam")


class Portao(unittest.TestCase):
    """folha.py preflight e folha.py fundo de verdade. A spec entra sem commit: a árvore suja faz o preflight parar antes
    de iniciar a folha, e o que importa é a linha FALHA com US$ que o teto imprime."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.repo, self.home, self.desem = self.t / "repo", self.t / "home", self.t / "desempenho"
        for pasta in (self.repo, self.home, self.desem, self.t / "vigia"):
            pasta.mkdir(parents=True)
        self.env = {**os.environ, "HOME": str(self.home), "TMPDIR": str(self.t), "CLAUDE_CODE_SESSION_ID": SID,
                    "FABRICA_DESEMPENHO_DIR": str(self.desem), "FABRICA_VIGIA_DIR": str(self.t / "vigia"),
                    "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "FABRICA_AGORA_DIR": str(self.t / "agora"),
                    "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"), "FABRICA_VAGAS": "8", "FABRICA_VAGAS_PROJETO": "8",
                    "FABRICA_MEM_MIN_GB": "0", "FABRICA_USO": str(self.t / "sem-uso"), "ORCA_CLI_COMMAND": "/nao/existe",
                    "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        self.env.pop("ORCA_AGENT_SESSION_ID", None)
        self.git("init", "-q")
        limites = [l for l in (FACTORY / "skills/factory/references/limites.md").read_text().splitlines() if l.startswith("- MUST")]
        self.commit(caminho_limites_projeto(), "# Limites\n\nEscopo: o repositório de teste.\n\n" + "\n".join(limites)
                    + "\n\nSó deste projeto:\n\n- MUST rodar sem rede.\n")
        (self.repo / SPEC).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(FACTORY / "tasks" / Path(SPEC).name, self.repo / SPEC)  # origem versionada em tasks/ (cvg/ é estado local do bind); sem commit de propósito: a árvore suja para o preflight antes da folha

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.repo, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self, nome, texto):
        (self.repo / nome).parent.mkdir(parents=True, exist_ok=True)
        (self.repo / nome).write_text(texto, encoding="utf-8")
        self.git("add", nome)
        self.git("commit", "-q", "--allow-empty", "-m", nome)

    def escreve(self, usd, causa=False):
        """Uma parte fechada há 10 min (usd None = sem medida) e, com causa=True, a revisão com causa há 5 min.
        A tarefa é a 444, com estimativa há 30 min nesta sessão (previsto 30, teto 60)."""
        agora = datetime.datetime.now(UTC).replace(microsecond=0)
        custo = None if usd is None else {"usd": usd, "tokens": {}, "respostas": 1, "sem_preco": 0, "agentes_usd": 0.0}
        ledger = self.repo / "factory/runs.jsonl"
        ledger.parent.mkdir(parents=True, exist_ok=True)
        ledger.write_text(json.dumps({"task": "teto-por-tarefa", "task_id": "T-20261230-teto-por-tarefa",
                                      "supervisor_sessao": {"claude": SID}, "accepted": True,
                                      "started_at": iso(agora - datetime.timedelta(minutes=20)),
                                      "ended_at": iso(agora - datetime.timedelta(minutes=10)), "supervisor_custo": custo}) + "\n")
        fatos = [{"fato": "estimativa", "projeto": "teste", "tarefa": 444, "hora": iso(agora - datetime.timedelta(minutes=30)),
                  "sessao": SID, "quando": "antes", "pontos": 3, "previsto_min": 30, "teto_min": 60}]
        if causa:
            fatos.append({"fato": "revisao", "projeto": "teste", "tarefa": 444, "hora": iso(agora - datetime.timedelta(minutes=5)),
                          "causa": "escopo", "motivo": "o escopo cresceu", "pontos": 3, "previsto_min": 30, "teto_min": 60,
                          "sessao": SID})
        (self.desem / "desempenho.jsonl").write_text("".join(json.dumps(f) + "\n" for f in fatos))

    def preflight(self):
        return subprocess.run([sys.executable, FOLHA, "preflight", SPEC], cwd=self.repo, env=self.env,
                              capture_output=True, text=True, timeout=120)

    def fundo(self):
        cmd = [sys.executable, "-c", "pass"]
        return subprocess.run([sys.executable, FOLHA, "fundo", "teste", "--leve", "--de-novo", "--espera", "5", "--", *cmd],
                              cwd=self.repo, env=self.env, capture_output=True, text=True, timeout=120)

    def test_a_tarefa_de_3_dolares_sem_causa_nao_recusa(self):
        self.escreve(3.0)
        self.assertEqual(falhas_com_dinheiro(self.preflight()), [])

    def test_a_tarefa_de_5_dolares_sem_causa_recusa_e_cita_a_causa(self):
        self.escreve(5.0)
        r = self.preflight()
        self.assertTrue(any("causa" in l for l in falhas_com_dinheiro(r)), msg(r))

    def test_a_tarefa_de_5_dolares_com_causa_nao_recusa(self):
        self.escreve(5.0, causa=True)
        self.assertEqual(falhas_com_dinheiro(self.preflight()), [])

    def test_a_tarefa_de_10_dolares_com_causa_recusa_e_cita_o_coordenador(self):
        self.escreve(10.0, causa=True)
        r = self.preflight()
        self.assertTrue(any("coordenador" in l for l in falhas_com_dinheiro(r)), msg(r))

    def test_fundo_em_10_dolares_com_causa_sai_2_e_cita_o_coordenador(self):
        self.escreve(10.0, causa=True)
        r = self.fundo()
        self.assertEqual(r.returncode, 2, msg(r))
        self.assertIn("FALHA", msg(r))
        self.assertIn("coordenador", msg(r))

    def test_fundo_em_5_dolares_sem_causa_sai_0(self):
        self.escreve(5.0)
        r = self.fundo()
        self.assertEqual(r.returncode, 0, msg(r))

    def test_parte_sem_medida_nunca_recusa(self):
        self.escreve(None)
        self.assertEqual(falhas_com_dinheiro(self.preflight()), [])


if __name__ == "__main__":
    unittest.main()
