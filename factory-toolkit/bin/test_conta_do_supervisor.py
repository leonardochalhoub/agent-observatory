"""Conta do SUPERVISOR numa parte (spec F89, conta-do-supervisor): custo, agentes soltos, teto e aviso.

Conversas INVENTADAS, escritas no teste. HOME, TMPDIR, pasta de desempenho, vagas e registro de nascimento são
de teste: nada lê a conta real nem o GitHub. Rode na raiz do projeto: python3 bin/test_conta_do_supervisor.py
"""
import datetime, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))  # também com `python3 -m unittest bin/...`
from folha import caminho_limites_projeto

BIN = Path(__file__).resolve().parent
FACTORY = BIN.parent
FOLHA = str(BIN / "folha.py")
SID = "sessao-de-teste-conta"
UTC = datetime.timezone.utc
AGORA = datetime.datetime.now(UTC).replace(microsecond=0)
INICIO = AGORA - datetime.timedelta(hours=2)
REGRA_ATRASO = "Confira o atraso medido antes de encerrar a folha"
SPEC = """---
id: T-20261224-fixture-conta
titulo: "Fixture da conta do supervisor"
effort: S
tests:
  na: "fixture sem código de teste"
---
## Pedido do dono
Fixture da conta do supervisor.

## Behavior
- **B-1** — conta a parte [pedido: "Fixture da conta do supervisor"]

## Bordas
- entrada: vazio (eval_1)
- legado: n/a — sem banco
- colisao: n/a — sem pasta compartilhada
- tempo: n/a — sem datas
- falha: eval_1
- real: n/a — conversa inventada

## Papéis
- supervisor: Marisa | agentspec:architect:genai-architect
- worker: Rui | agentspec:python:python-developer
- juiz: Vera | agentspec:python:code-reviewer
"""


def iso(dt):
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z")


def em(minutos):
    """Momento da conversa, em minutos depois do início da parte."""
    return iso(INICIO + datetime.timedelta(minutes=minutos))


def resposta(ts, ident, modelo, entrada=0, escrita=0, leitura=0, saida=0, escrita_1h=0):
    uso = {"input_tokens": entrada, "cache_creation_input_tokens": escrita,
           "cache_read_input_tokens": leitura, "output_tokens": saida}
    if escrita_1h:
        uso["cache_creation"] = {"ephemeral_5m_input_tokens": escrita - escrita_1h, "ephemeral_1h_input_tokens": escrita_1h}
    return json.dumps({"type": "assistant", "timestamp": ts,
                       "message": {"id": ident, "model": modelo, "content": [{"type": "text", "text": "inventado"}], "usage": uso}})


def comando(ts, texto):
    return json.dumps({"type": "assistant", "timestamp": ts,
                       "message": {"content": [{"type": "tool_use", "name": "Bash", "input": {"command": texto}}]}})


def msg(saida):
    return saida.stdout + saida.stderr


def sonnet_tres(ts0):
    """Três respostas de Sonnet 5.6 com conta conhecida (0,0344 USD), mais a primeira repetida (conta uma vez)."""
    r1 = resposta(ts0, "r1", "claude-sonnet-5-6", entrada=1000, escrita=2000, leitura=4000, saida=500)
    return [r1, resposta(ts0, "r2", "claude-sonnet-5-6", saida=2000),
            resposta(ts0, "r3", "claude-sonnet-5-6", entrada=500, saida=100), r1]


class Sessao(unittest.TestCase):
    """sessao.py sozinho, com conversas inventadas (nenhuma folha, nenhum registro)."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.dir = Path(self.t.name)

    def arq(self, linhas, nome="conversa.jsonl"):
        p = self.dir / nome
        p.write_text("\n".join(linhas) + "\n", encoding="utf-8")
        return p

    def sessao(self):
        import sessao as modulo  # só aqui: sem sessao.py, cada teste falha com o seu motivo
        return modulo

    def test_custo_bate_com_a_conta_a_mao(self):
        s = self.sessao()
        dados, avisos = s.custo(self.arq(sonnet_tres(em(10))), INICIO - datetime.timedelta(minutes=1), AGORA)
        self.assertEqual(round(dados["usd"], 4), 0.0344, dados)
        self.assertEqual(dados["respostas"], 3, "a resposta r1 repetida conta uma vez")
        self.assertEqual(dados["tokens"], {"entrada": 1500, "escrita_cache": 2000, "leitura_cache": 4000, "saida": 2600})
        self.assertEqual((dados["sem_preco"], dados["agentes_usd"]), (0, 0.0), avisos)

    def test_faixa_do_haiku_pelo_tamanho_da_entrada(self):
        s = self.sessao()
        ate = AGORA
        pequena = self.arq([resposta(em(10), "h1", "claude-haiku-5-5", entrada=100000)])
        grande = self.arq([resposta(em(10), "h2", "claude-haiku-5-5", entrada=100001)], "grande.jsonl")
        self.assertAlmostEqual(s.custo(pequena, INICIO, ate)[0]["usd"], 0.01, places=7)  # 100.000 tokens: faixa de 0,10
        self.assertAlmostEqual(s.custo(grande, INICIO, ate)[0]["usd"], 0.0500005, places=6)  # 100.001: faixa de 0,50

    def test_modelo_sem_preco_nao_conta_como_zero(self):
        s = self.sessao()
        linhas = [resposta(em(10), "a", "claude-sonnet-5-6", entrada=1000),
                  resposta(em(11), "b", "claude-modelo-fora-da-tabela", entrada=1000, saida=1000)]
        dados, _ = s.custo(self.arq(linhas), INICIO, AGORA)
        self.assertEqual(round(dados["usd"], 6), 0.002, "só a resposta com preço entra no custo")
        self.assertEqual(dados["sem_preco"], 1)
        self.assertEqual(dados["sem_preco_modelos"], {"claude-modelo-fora-da-tabela": 1})
        self.assertEqual((dados["respostas"], dados["tokens"]["entrada"]), (2, 2000), "os tokens da sem preço contam")

    def test_janela_e_fronteira_da_meia_noite(self):
        s = self.sessao()
        desde = datetime.datetime(2026, 12, 24, 23, 59, tzinfo=UTC)
        ate = datetime.datetime(2026, 12, 25, 0, 1, tzinfo=UTC)
        linhas = [resposta(f"2026-12-24T23:59:00Z", "antes", "claude-sonnet-5-6", entrada=1),     # igual a desde: fora
                  resposta("2026-12-24T23:59:30Z", "dentro1", "claude-sonnet-5-6", entrada=1),
                  resposta("2026-12-25T00:00:30Z", "dentro2", "claude-sonnet-5-6", entrada=1),
                  resposta("2026-12-25T00:01:00Z", "fim", "claude-sonnet-5-6", entrada=1),     # igual a ate: dentro
                  resposta("2026-12-25T00:01:01Z", "depois", "claude-sonnet-5-6", entrada=1)]  # depois: fora
        dados, _ = s.custo(self.arq(linhas), desde, ate)
        self.assertEqual(dados["respostas"], 3, "cada resposta cai numa só parte: desde < momento <= ate")

    def test_relogio_para_tras_nao_mede(self):
        s = self.sessao()
        dados, avisos = s.custo(self.arq(sonnet_tres(em(10))), AGORA, INICIO)
        self.assertIsNone(dados)
        self.assertIn("relógio", " ".join(avisos))

    def test_conversa_apagada_nao_mede(self):
        s = self.sessao()
        dados, avisos = s.custo(None, INICIO, AGORA)
        self.assertIsNone(dados)
        self.assertIn("não medido", " ".join(avisos))
        self.assertIsNone(s.custo(self.dir / "apagada.jsonl", INICIO, AGORA)[0])
        self.assertIsNone(s.agentes_soltos(None, INICIO, AGORA))

    def test_conversa_pela_metade_avisa_e_mede_o_resto(self):
        s = self.sessao()
        linhas = [resposta(em(10), "a", "claude-sonnet-5-6", entrada=1000), '{"type": "assistant", "timestamp": "' + em(11) + '", "message": {"usage": {"input_t']
        dados, avisos = s.custo(self.arq(linhas), INICIO, AGORA)
        self.assertEqual(round(dados["usd"], 6), 0.002)
        self.assertTrue(any("pela metade" in a for a in avisos), avisos)

    def test_subagentes_entram_em_campo_proprio(self):
        s = self.sessao()
        principal = self.arq([resposta(em(10), "p", "claude-sonnet-5-6", entrada=1000)], "sessao.jsonl")
        (self.dir / "sessao" / "subagents").mkdir(parents=True)
        (self.dir / "sessao" / "subagents" / "agente.jsonl").write_text(
            resposta(em(12), "s", "claude-sonnet-5-6", entrada=1000) + "\n", encoding="utf-8")
        dados, _ = s.custo(principal, INICIO, AGORA)
        self.assertEqual((round(dados["usd"], 6), round(dados["agentes_usd"], 6)), (0.002, 0.002))

    def test_agentes_soltos_conta_so_o_que_sai_sem_especialista(self):
        s = self.sessao()
        linhas = [
            comando(em(10), 'claude -p "resuma o texto"'),                                    # 1: sem --agent
            comando(em(11), "claude -p --agent ana 'resuma'"),                                # 0: com especialista
            comando(em(12), 'echo "claude -p oi"'),                                           # 0: dentro de aspas
            comando(em(13), "cat > notas.md <<'FIM'\nclaude -p nao conta\nFIM"),              # 0: texto de arquivo
            comando(em(14), 'codex exec "faça"'),                                             # 1: codex sem especialista
            comando(em(15), 'orca orchestration worker-start --pedido "faça x"'),            # 1: sem linha Papel:
            comando(em(16), 'orca orchestration worker-start --pedido "Papel: Rui\nfaça x"'), # 0: com Papel:
            comando(em(200), 'claude -p "fora da janela"'),                                   # 0: depois da parte
        ]
        self.assertEqual(s.agentes_soltos(self.arq(linhas), INICIO, AGORA), 3)


class Parte(unittest.TestCase):
    """folha.py fim e preflight numa repo descartável, com conversa inventada e estado da parte escrito à mão."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        raiz = Path(self.t.name)
        self.repo, self.home, self.desem = raiz / "repo", raiz / "home", raiz / "desempenho"
        self.repo.mkdir(), self.home.mkdir()
        self.env = {**os.environ, "HOME": str(self.home), "TMPDIR": str(raiz / "tmp"),
                    "CVG_NASCIMENTOS": str(raiz / "nascimentos.jsonl"), "FABRICA_VAGAS_DIR": str(raiz / "vagas"),
                    "FABRICA_AGORA_DIR": str(raiz / "agora"), "FABRICA_VAGAS": "8", "FABRICA_VAGAS_PROJETO": "8",
                    "FABRICA_MEM_MIN_GB": "0", "FABRICA_USO": str(raiz / "sem-uso"),
                    "FABRICA_DESEMPENHO_DIR": str(self.desem), "CLAUDE_CODE_SESSION_ID": SID, "ORCA_CLI_COMMAND": "/nao/existe",
                    "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        self.env.pop("ORCA_AGENT_SESSION_ID", None)
        (raiz / "tmp").mkdir(), self.desem.mkdir()
        (self.desem / "desempenho.jsonl").write_text(json.dumps(
            {"fato": "estimativa", "projeto": "teste", "tarefa": 1, "hora": "2026-01-01T00:00:00Z", "previsto_min": 10**7,
             "teto_min": 2 * 10**7, "sessao": SID, "orca": ""}) + "\n")
        self.git("init", "-q")
        limites = [l for l in (FACTORY / "skills/factory/references/limites.md").read_text().splitlines() if l.startswith("- MUST")]
        self.commit(caminho_limites_projeto(), "# Limites\n\nEscopo: o repositório de teste.\n\n" + "\n".join(limites)
                    + "\n\nSó deste projeto:\n\n- MUST rodar sem rede.\n")
        self.commit("spec.md", SPEC)

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.repo, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self, nome, texto):
        (self.repo / nome).parent.mkdir(parents=True, exist_ok=True)
        (self.repo / nome).write_text(texto, encoding="utf-8")
        self.git("add", nome)
        self.git("commit", "-q", "--allow-empty", "-m", nome)

    def folha(self, *a):
        return subprocess.run([sys.executable, FOLHA, *a], cwd=self.repo, env=self.env, capture_output=True, text=True, timeout=60)

    def conversa(self, linhas):
        pasta = self.home / ".claude/projects/-teste-repo"  # claude-only: fixture testa a descoberta do transcript do supervisor Claude
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / f"{SID}.jsonl").write_text("\n".join(linhas) + "\n", encoding="utf-8")

    def parte(self, mudancas, aceita=True):
        """Estado da parte como o inicio deixa, e o aceite quando aceita=True (aceito = HEAD, sem rodar o aceite).
        mudancas: {caminho: texto} que a parte escreveu depois do commit base."""
        self.commit("skills/teste/SKILL.md", f"# Skill fixture\n\n{REGRA_ATRASO}\n")
        base = self.git("rev-parse", "HEAD")
        for nome, texto in mudancas.items():
            self.commit(nome, texto)
        estado = {"task": "fixture-conta", "raiz": str(self.repo), "size": "S", "estimate_min": 20, "inicio": iso(INICIO),
                  "vereditos": [], "supervisor": None, "receita": None, "juiz": False, "base": base}
        if aceita:
            estado |= {"aceito": self.git("rev-parse", "HEAD"), "aceito_em": iso(AGORA - datetime.timedelta(minutes=1))}
        pasta = self.repo / ".git" / "folha"
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "fixture-conta.json").write_text(json.dumps(estado))
        licao = self.folha("licao", "spec.md", "--causa", "parada", "--regra", REGRA_ATRASO,
                           "--onde", "skills/teste/SKILL.md")
        self.assertEqual(licao.returncode, 0, msg(licao))
        self.assertIn("LIÇÃO: evento atraso", msg(licao))

    def ledger(self):
        arq = self.repo / "factory/runs.jsonl"
        return [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []

    def test_codigo_sem_worker_recusa_e_nada_grava(self):
        self.parte({"src/codigo.py": "print('x')\n"})
        r = self.folha("fim", "spec.md", "--aceita", "--sem-worker", "motivo qualquer")
        self.assertEqual(r.returncode, 1, msg(r))
        self.assertIn("sem WORKER", msg(r))
        self.assertEqual(self.ledger(), [])

    def test_so_texto_passa_com_motivo_e_grava_em_notes(self):
        self.parte({"docs/nota.md": "uma decisão\n", "docs/outra.md": "outra\n"})
        r = self.folha("fim", "spec.md", "--aceita", "--sem-worker", "decisão de texto")
        self.assertEqual(r.returncode, 0, msg(r))
        linha = self.ledger()[-1]
        self.assertTrue(linha["accepted"])
        self.assertIn("sem worker: decisão de texto", linha["notes"])

    def test_so_texto_sem_motivo_recusa(self):
        self.parte({"docs/nota.md": "uma decisão\n"})
        r = self.folha("fim", "spec.md", "--aceita")
        self.assertEqual(r.returncode, 1, msg(r))
        self.assertIn("--sem-worker", msg(r))

    def test_agente_solto_pede_motivo_e_grava_o_numero(self):
        self.conversa([comando(em(10), 'claude -p "resuma"')])
        self.parte({"docs/nota.md": "texto\n"})
        r = self.folha("fim", "spec.md", "--aceita", "--sem-worker", "decisão")
        self.assertEqual(r.returncode, 1, msg(r))
        self.assertIn("--agente-solto", msg(r))
        self.assertEqual(self.ledger(), [])
        r = self.folha("fim", "spec.md", "--aceita", "--sem-worker", "decisão", "--agente-solto", "conta de teste")
        self.assertEqual(r.returncode, 0, msg(r))
        linha = self.ledger()[-1]
        self.assertEqual(linha["agentes_soltos"], 1)
        self.assertIn("agente solto: conta de teste", linha["notes"])

    def test_registro_grava_o_custo_da_parte(self):
        self.conversa(sonnet_tres(em(10)))
        self.parte({"docs/nota.md": "texto\n"})
        r = self.folha("fim", "spec.md", "--aceita", "--sem-worker", "decisão")
        self.assertEqual(r.returncode, 0, msg(r))
        custo = self.ledger()[-1]["supervisor_custo"]
        self.assertEqual(set(custo), {"usd", "tokens", "respostas", "sem_preco", "agentes_usd"})
        self.assertEqual((round(custo["usd"], 4), custo["respostas"], custo["sem_preco"]), (0.0344, 3, 0))

    def test_aviso_acima_de_1_15_com_o_que_mais_pesou(self):
        self.conversa([resposta(em(10), "grande", "claude-sonnet-5-6", entrada=600000)])  # 600 mil tokens a US$ 2 o milhão
        self.parte({"docs/nota.md": "texto\n"}, aceita=False)
        r = self.folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertIn("AVISO", msg(r))
        self.assertIn("1,20", msg(r))
        self.assertIn("claude-sonnet-5-6", msg(r))

    def test_modelo_sem_preco_aparece_como_sem_preco(self):
        self.conversa([resposta(em(10), "x", "claude-modelo-fora-da-tabela", entrada=1000)])
        self.parte({"docs/nota.md": "texto\n"}, aceita=False)
        r = self.folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertIn("sem preço: 1 resposta", msg(r))
        self.assertEqual(self.ledger()[-1]["supervisor_custo"]["usd"], 0.0)

    def test_conversa_apagada_nao_para_a_parte(self):
        self.parte({"docs/nota.md": "texto\n"})  # sem conversa no HOME
        r = self.folha("fim", "spec.md", "--aceita", "--sem-worker", "decisão")
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertIn("não medido", msg(r))
        linha = self.ledger()[-1]
        self.assertIsNone(linha["supervisor_custo"])
        self.assertIsNone(linha["agentes_soltos"])

    def test_legado_sem_campos_novos_nao_quebra(self):
        arq = self.repo / "factory/runs.jsonl"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(json.dumps({"task": "outra", "started_at": "2026-01-01T00:00:00+00:00", "ended_at": "2026-01-01T01:00:00+00:00",
                                   "size": "S", "accepted": True}) + "\n")
        self.conversa([resposta(em(10), "a", "claude-sonnet-5-6", entrada=1000)])
        self.parte({"docs/nota.md": "texto\n"}, aceita=False)
        r = self.folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertEqual(round(self.ledger()[-1]["supervisor_custo"]["usd"], 6), 0.002)

    def test_parte_seguinte_comeca_no_fim_da_anterior(self):
        fim_da_anterior = INICIO + datetime.timedelta(minutes=30)
        self.conversa([resposta(em(10), "antes", "claude-sonnet-5-6", entrada=1000),   # na parte anterior: não conta aqui
                       resposta(em(60), "agora", "claude-sonnet-5-6", entrada=1000)])
        arq = self.repo / "factory/runs.jsonl"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(json.dumps({"task": "anterior", "supervisor_sessao": {"claude": SID},
                                   "ended_at": iso(fim_da_anterior), "supervisor_custo": {"usd": 0.001}}) + "\n")
        self.parte({"docs/nota.md": "texto\n"}, aceita=False)
        r = self.folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertEqual(round(self.ledger()[-1]["supervisor_custo"]["usd"], 6), 0.002)

    def medidor(self, *partes):
        """Partes fechadas da tarefa 1 (sessão SID): uma por (US$ do SUPERVISOR, fim). O preflight soma as da tarefa (30/12)."""
        arq = self.repo / "factory/runs.jsonl"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text("".join(json.dumps({"task": "anterior", "supervisor_sessao": {"claude": SID}, "ended_at": iso(fim),
                                           "supervisor_custo": {"usd": usd, "tokens": {}, "respostas": 9, "sem_preco": 0,
                                                                "agentes_usd": 0.0}}) + "\n" for usd, fim in partes))
        self.git("add", "factory/runs.jsonl"), self.git("commit", "-q", "-m", "medidor")

    def test_parte_de_3_dolares_nao_recusa_a_folha(self):
        self.medidor((3.0, AGORA - datetime.timedelta(hours=1)))
        r = self.folha("preflight", "spec.md")
        self.assertNotIn("--revisao", msg(r))  # US$ 3 da tarefa: abaixo de US$ 5, o teto não recusa

    def test_tarefa_acima_de_5_sem_causa_e_recusada_e_com_causa_passa(self):
        self.medidor((3.0, AGORA - datetime.timedelta(hours=2)), (2.40, AGORA - datetime.timedelta(hours=1)))  # a tarefa: US$ 5,40
        r = self.folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 1, msg(r))
        self.assertIn("--revisao", msg(r))
        with (self.desem / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps({"fato": "revisao", "projeto": "teste", "tarefa": 1, "hora": iso(AGORA), "causa": "escopo",
                                "motivo": "x", "previsto_min": 10**7, "teto_min": 2 * 10**7}) + "\n")
        r = self.folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 0, msg(r))


def custo(usd):
    return {"usd": usd, "tokens": {"entrada": 1, "escrita_cache": 0, "leitura_cache": 0, "saida": 1},
            "respostas": 1, "sem_preco": 0, "agentes_usd": 0.0}


class Fecha(unittest.TestCase):
    """desempenho.py fecha soma o custo do SUPERVISOR das partes da tarefa (R-8). Fábrica, Orca e conversa de mentira."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.dados, self.projeto = self.t / "dados", self.t / "padaria"
        for d in (self.dados, self.projeto / "factory", self.t / "tmp", self.t / "home"):
            d.mkdir(parents=True)
        orca = self.t / "orca"
        orca.write_text('#!/bin/sh\necho \'{"ok": true, "result": {"events": []}}\'\n', encoding="utf-8")
        orca.chmod(0o755)
        fabrica = self.t / "fabrica"  # o desempenho.py numa Factory de mentira: a lista de projetos é inventada
        (fabrica / "bin").mkdir(parents=True), (fabrica / "skills/da-fabrica").mkdir(parents=True)
        shutil.copy(BIN / "desempenho.py", fabrica / "bin")
        (fabrica / "factories.yaml").write_text("- id: padaria\n  repos: [forno]\n", encoding="utf-8")
        (fabrica / "skills/da-fabrica/SKILL.md").write_text("# x\n", encoding="utf-8")
        self.script = str(fabrica / "bin/desempenho.py")
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.t / "home"), "TMPDIR": str(self.t / "tmp"),
                    "FABRICA_DESEMPENHO_DIR": str(self.dados), "ORCA_CLI_COMMAND": str(orca), "PYTHONIOENCODING": "utf-8"}
        with (self.dados / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "padaria", "tarefa": 312, "hora": iso(INICIO), "sessao": SID,
                                "quando": "antes", "pontos": 1, "previsto_min": 15, "teto_min": 30}) + "\n")

    def parte(self, supervisor_custo, sessao=SID):
        linha = {"task_id": "T-x", "supervisor_sessao": {"claude": sessao}, "started_at": iso(INICIO),
                 "ended_at": iso(AGORA), "accepted": True, "verify": "SKIPPED", "espera_vaga_s": 0,
                 "supervisor_custo": supervisor_custo}
        with (self.projeto / "factory/runs.jsonl").open("a") as f:
            f.write(json.dumps(linha) + "\n")

    def fecha(self):
        r = subprocess.run([sys.executable, self.script, "fecha", "padaria", "312"], cwd=self.projeto, env=self.env,
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r.stdout + r.stderr

    def test_duas_partes_da_tarefa_somam(self):
        self.parte(custo(0.50))
        self.parte(custo(0.70))
        self.parte(None)                                  # parte sem custo no medidor: sem medida, nunca zero
        self.parte(custo(9.00), sessao="outra-conversa")  # outra conversa: não é desta tarefa
        self.assertIn("SUPERVISOR: US$ 1,20 em 3 parte(s); 1 sem medida", self.fecha())

    def test_tarefa_sem_custo_medido_diz_nao_medido(self):
        self.parte(None)
        self.assertIn("SUPERVISOR: custo não medido em 1 parte(s)", self.fecha())


if __name__ == "__main__":
    unittest.main()
