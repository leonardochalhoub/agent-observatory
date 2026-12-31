"""Sem teto de dinheiro (T-20261230-teto-por-tarefa, ordem do dono de 30/12): o gasto do SUPERVISOR é medido e mostrado,
e nenhum caminho para, avisa para parar ou pede causa por causa dele. Os outros travões (tempo e contrato) continuam.

Repo descartável, HOME e pasta de desempenho de teste; a conversa do SUPERVISOR é inventada, com o preço de claude-sonnet-5-6
(US$ 10 por milhão de tokens de saída). Rode na raiz do projeto: python3 bin/test_teto_tarefa.py
Rascunho fora do repo: FABRICA_BIN=<repo>/bin python3 -B <este arquivo> (-B: sem bytecode no repo).
"""
import datetime, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(os.environ.get("FABRICA_BIN") or Path(__file__).resolve().parent)
sys.path.insert(0, str(BIN))  # roda também com `python3 -m unittest bin/...`
import desempenho  # noqa: E402
import folha  # noqa: E402
from folha import caminho_limites_projeto  # noqa: E402

FACTORY = BIN.parent
FOLHA = str(BIN / "folha.py")
SPEC = "cvg/tasks/T-20261230-teto-por-tarefa.md"
SID = "sessao-de-teste-sem-teto"
UTC = datetime.timezone.utc


def ha(minutos):
    return datetime.datetime.now(UTC).replace(microsecond=0) - datetime.timedelta(minutes=minutos)


def iso(dt):
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z")


def msg(saida):
    return saida.stdout + saida.stderr


def dinheiro_na_saida(saida):
    """As linhas FALHA ou AVISO que falam de US$, de custo, de causa ou do coordenador: o teto antigo imprimia isso."""
    return [l for l in msg(saida).splitlines()
            if l.startswith(("FALHA", "AVISO")) and any(p in l for p in ("US$", "custo", "causa", "coordenador"))]


def resposta(quando, ident, tokens_saida):
    """Resposta do SUPERVISOR só com tokens de saída: US$ 10 por milhão, então 3 M são US$ 30 e 2 M são US$ 20."""
    uso = {"input_tokens": 0, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 0, "output_tokens": tokens_saida}
    return json.dumps({"type": "assistant", "timestamp": iso(quando), "message": {
        "id": ident, "model": "claude-sonnet-5-6", "content": [{"type": "text", "text": "inventado"}], "usage": uso}})


class SemTeto(unittest.TestCase):
    """preflight, progresso, fundo e fim numa repo descartável, com US$ 50 do SUPERVISOR (30 numa parte fechada e 20 agora)."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name)
        self.repo, self.home, self.desem = self.t / "repo", self.t / "home", self.t / "desempenho"
        for pasta in (self.repo, self.home, self.desem, self.t / "vigia", self.t / "agora"):
            pasta.mkdir(parents=True)
        self.env = {**os.environ, "HOME": str(self.home), "TMPDIR": str(self.t), "CLAUDE_CODE_SESSION_ID": SID,
                    "FABRICA_DESEMPENHO_DIR": str(self.desem), "FABRICA_VIGIA_DIR": str(self.t / "vigia"),
                    "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "FABRICA_AGORA_DIR": str(self.t / "agora"),
                    "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"), "FABRICA_VAGAS": "8", "FABRICA_VAGAS_PROJETO": "8",
                    "FABRICA_MEM_MIN_GB": "0", "FABRICA_USO": str(self.t / "sem-uso"), "ORCA_CLI_COMMAND": "/nao/existe",
                    "PYTHONDONTWRITEBYTECODE": "1", "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
                    "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        self.env.pop("ORCA_AGENT_SESSION_ID", None)
        self.git("init", "-q")
        limites = [l for l in (FACTORY / "skills/factory/references/limites.md").read_text().splitlines() if l.startswith("- MUST")]
        self.escreve(caminho_limites_projeto(), "# Limites\n\nEscopo: o repositório de teste.\n\n" + "\n".join(limites)
                     + "\n\nSó deste projeto:\n\n- MUST rodar sem rede.\n")
        self.escreve(SPEC, (FACTORY / "tasks" / Path(SPEC).name).read_text(encoding="utf-8"))
        estimativa = {"fato": "estimativa", "projeto": "teste", "tarefa": 444, "hora": iso(ha(30)), "sessao": SID,
                      "quando": "antes", "pontos": 3, "previsto_min": 30, "teto_min": 60}
        (self.desem / "desempenho.jsonl").write_text(json.dumps(estimativa) + "\n", encoding="utf-8")
        self.commit_tudo()

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.repo, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def escreve(self, nome, texto):
        (self.repo / nome).parent.mkdir(parents=True, exist_ok=True)
        (self.repo / nome).write_text(texto, encoding="utf-8")

    def commit_tudo(self):
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", "fixture")

    def roda(self, *a):
        return subprocess.run([sys.executable, FOLHA, *a], cwd=self.repo, env=self.env, capture_output=True, text=True, timeout=120)

    def gasta(self, fechada=True):
        """US$ 50 do SUPERVISOR: 30 numa parte fechada (de 20 a 10 min atrás) e 20 numa resposta de 5 min atrás. Sem commit.
        fechada=False deixa só a conversa: a parte que a folha aberta mede é a conversa inteira."""
        if fechada:
            custo = {"usd": 30.0, "tokens": {}, "respostas": 2, "sem_preco": 0, "agentes_usd": 0.0}
            self.escreve("factory/runs.jsonl", json.dumps({
                "task": "teto-por-tarefa", "task_id": "T-20261230-teto-por-tarefa", "supervisor_sessao": {"claude": SID},
                "accepted": True, "started_at": iso(ha(20)), "ended_at": iso(ha(10)), "supervisor_custo": custo}) + "\n")
        conversa = self.home / ".claude/projects/-teste-repo" / f"{SID}.jsonl"  # claude-only: fixture grava conversa inventada onde o Claude Code guarda a transcrição
        conversa.parent.mkdir(parents=True, exist_ok=True)
        conversa.write_text(resposta(ha(10), "r1", 3_000_000) + "\n" + resposta(ha(5), "r2", 2_000_000) + "\n", encoding="utf-8")

    def estado(self):
        """O estado da folha aberta (o relógio dela), ou None: o preflight grava em .git/folha."""
        arq = next((self.repo / ".git/folha").glob("*.json"), None)
        return json.loads(arq.read_text()) if arq else None

    def recua_relogio(self, minutos):
        """Põe o início da folha aberta `minutos` atrás: é esse relógio que o progresso e o fim leem."""
        arq = next((self.repo / ".git/folha").glob("*.json"))
        estado = json.loads(arq.read_text())
        estado["inicio"] = ha(minutos).isoformat()
        arq.write_text(json.dumps(estado))

    def abre_folha(self):
        """Preflight sem gasto: a folha abre e o relógio começa. O gasto chega depois, com a folha já aberta."""
        self.commit_tudo()
        r = self.roda("preflight", SPEC)
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertIsNotNone(self.estado(), "o preflight abre a folha: o relógio começa")

    def test_preflight_com_50_dolares_passa_sem_aviso_de_dinheiro_e_abre_a_folha(self):
        self.gasta()
        self.commit_tudo()
        r = self.roda("preflight", SPEC)
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertEqual(dinheiro_na_saida(r), [], msg(r))
        self.assertIn("PREFLIGHT=OK", msg(r))
        self.assertIn("inicio", self.estado() or {}, "o relógio da folha começa")

    def test_progresso_com_50_dolares_segue_a_folha_aberta(self):
        self.abre_folha()
        self.gasta()
        r = self.roda("progresso", SPEC)
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertEqual(dinheiro_na_saida(r), [], msg(r))

    def test_fundo_com_50_dolares_nao_para_a_rodada(self):
        self.abre_folha()
        self.gasta()
        r = self.roda("fundo", "teste", "--leve", "--de-novo", "--espera", "5", "--", sys.executable, "-c", "pass")
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertNotIn("FUNDO=PARADO", msg(r))
        self.assertEqual(dinheiro_na_saida(r), [], msg(r))

    def test_fim_grava_o_gasto_no_medidor_e_mostra_em_us(self):
        self.abre_folha()
        self.gasta(fechada=False)
        self.recua_relogio(12)  # as duas respostas (10 e 5 min atrás) caem na parte; 12 min abaixo dos 20 min da estimativa
        self.commit_tudo()
        r = self.roda("fim", SPEC)
        self.assertEqual(r.returncode, 0, msg(r))
        self.assertIn("SUPERVISOR: US$ 50,00 em 2 resposta(s)", msg(r))
        ultima = [json.loads(l) for l in (self.repo / "factory/runs.jsonl").read_text().splitlines()][-1]
        self.assertAlmostEqual(ultima["supervisor_custo"]["usd"], 50.0, places=6)

    def test_resumo_do_fim_e_linha_do_desempenho_mostram_o_gasto(self):
        dados = {"usd": 50.0, "respostas": 2, "sem_preco": 0, "modelos_usd": {"claude-sonnet-5-6": 50.0}, "agentes_usd": 0.0}
        self.assertIn("SUPERVISOR: US$ 50,00 em 2 resposta(s)", folha.resumo_do_supervisor(dados, [], 0))
        partes = [("sessao-a", {"supervisor_custo": {"usd": 30.0}}), ("sessao-a", {"supervisor_custo": {"usd": 20.0}})]
        self.assertEqual(desempenho.linha_do_supervisor(partes), "SUPERVISOR: US$ 50,00 em 2 parte(s); 0 sem medida")

    def test_preflight_com_50_dolares_ainda_recusa_spec_sem_pedido_do_dono(self):
        self.gasta()
        self.escreve(SPEC, (FACTORY / "tasks" / Path(SPEC).name).read_text(encoding="utf-8").replace("## Pedido do dono", "## Pedido"))
        self.commit_tudo()
        r = self.roda("preflight", SPEC)
        self.assertEqual(r.returncode, 1, msg(r))
        self.assertIn("PREFLIGHT=FALHOU", msg(r))
        self.assertIn("falta '## Pedido do dono'", msg(r))
        self.assertIsNone(self.estado(), "recusado: a folha não abre")

    def test_progresso_com_50_dolares_ainda_para_no_limite_duro(self):
        self.abre_folha()
        self.gasta()
        self.recua_relogio(600)  # 10 h: passa de 2 x 20 min, o limite duro da folha S
        r = self.roda("progresso", SPEC)
        self.assertEqual(r.returncode, 1, msg(r))
        self.assertIn("PARAR:", msg(r))
        self.assertIn("limite duro", msg(r))


if __name__ == "__main__":
    unittest.main()
