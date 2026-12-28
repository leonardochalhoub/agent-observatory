"""GitHub na estimativa (SPEC_F89 R-11 a R-13, A-11 a A-13, anexo F). Dados inventados; um `gh` de mentira no PATH; nenhum GitHub de verdade."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SCRIPT = RAIZ / "bin/desempenho.py"
ESCALA = (1, 2, 3, 5, 8, 13, 21)
PREVISTO = dict(zip(ESCALA, (10, 20, 40, 70, 160, 300, 1000)))  # a régua de teste: o script tem de ler a tabela
COMANDO = "run list -R {repo} -L 30 --json workflowName,event,createdAt,updatedAt,conclusion"
PEDIDO = "Alinhar o nome do entregador nos cartões de pedidos"
RAZAO = "Troca de texto numa tela só"
DIA0 = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)

# gh de mentira: anota a chamada, responde pelo modo e pelo repositório do -R
GH_DE_MENTIRA = """#!/bin/sh
echo "$*" >> "$GH_LOG"
case "$GH_MODO" in
  sem_login) echo "To use GitHub CLI, please run: gh auth login" >&2; exit 1 ;;
  demora) exec sleep 60 ;;
  lixo) echo "nao e json"; exit 0 ;;
esac
repo=""; antes=""
for a in "$@"; do
  if [ "$antes" = "-R" ]; then repo="$a"; fi
  antes="$a"
done
if [ -f "$GH_DADOS/$repo.json" ]; then cat "$GH_DADOS/$repo.json"; exit 0; fi
echo "repositório sem dados de mentira: $repo" >&2
exit 1
"""


ORCA_DE_MENTIRA = """#!/bin/sh
# orca de mentira: `bot item show <item> --json` devolve o JSON guardado para o item
arq="$ORCA_DADOS/$4.json"
if [ -f "$arq" ]; then cat "$arq"; else echo '{"ok": false}'; fi
"""


def ms(texto):
    """Hora ISO Z em milissegundos desde 1970, como o Orca guarda."""
    return int(datetime.strptime(texto, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp() * 1000)


def tabela():
    linhas = "".join(
        f"| **{p}** | {m} min | {2 * m} min | testes do ponto {p} | porte {p} |\n"
        for p, m in PREVISTO.items()
    )
    return (
        "## Quanto vale e quanto testar (dono, 2026-12-23)\n\n"
        "| Pontos | Previsto | Teto | O que testar, no computador | Do porte de |\n"
        "|---|---|---|---|---|\n" + linhas + "\n## Depois\n"
    )


def corridas(*itens):
    """[(workflow, evento, conclusão, minutos)] do mais novo para o mais velho, como o gh devolve."""
    saida = []
    for i, (workflow, evento, conclusao, minutos) in enumerate(itens):
        criada = DIA0 - timedelta(hours=3 * i)
        saida.append({
            "workflowName": workflow,
            "event": evento,
            "conclusion": conclusao,
            "createdAt": criada.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "updatedAt": (criada + timedelta(minutes=minutos)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        })
    return saida


# CI: as dez últimas de pull_request com sucesso dão mediana 29 (as doze dariam 27).
# Deploy: mediana 4. Soma-se só o mais demorado: 20 da régua + 29 = 49 (somar os dois daria 53).
CI_E_DEPLOY = corridas(
    ("CI", "push", "success", 500),           # não é pull_request: fica de fora
    ("CI", "pull_request", "failure", 300),   # terminou com falha: fica de fora
    ("CI", "pull_request", "", 400),          # ainda rodando: fica de fora
    *[("CI", "pull_request", "success", m) for m in (20, 22, 24, 26, 28, 30, 32, 34, 36, 38)],
    ("CI", "pull_request", "success", 1),     # mais velhas que as dez
    ("CI", "pull_request", "success", 1),
    ("Deploy", "push", "success", 90),
    *[("Deploy", "pull_request", "success", 4) for _ in range(10)],
)


def linha_com(saida, padrao):
    return [linha for linha in saida.splitlines() if re.search(padrao, linha)]


class GitHubNaEstimativa(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.dados = self.raiz / "dados"
        self.gh_dados = self.raiz / "gh"
        self.fakebin = self.raiz / "fakebin"
        self.log = self.raiz / "gh.log"
        self.script = self.raiz / "fabrica/bin/desempenho.py"
        self.script.parent.mkdir(parents=True)
        (self.raiz / "fabrica/skills/factory").mkdir(parents=True)
        self.gh_dados.mkdir()
        self.dados.mkdir()
        self.fakebin.mkdir()
        shutil.copy(SCRIPT, self.script)
        (self.raiz / "fabrica/skills/factory/SKILL.md").write_text("# Factory\n\n" + tabela(), encoding="utf-8")
        (self.raiz / "fabrica/factories.yaml").write_text(
            "- id: padaria\n  repos: [padaria-app]\n"
            "- id: oficina\n  repos: [oficina-app]\n"
            "- id: mercado\n  repos: [mercado-app]\n",
            encoding="utf-8",
        )
        gh = self.fakebin / "gh"
        gh.write_text(GH_DE_MENTIRA, encoding="utf-8")
        gh.chmod(0o755)
        orca = self.fakebin / "orca"
        orca.write_text(ORCA_DE_MENTIRA, encoding="utf-8")
        orca.chmod(0o755)
        self.orca_dados = self.raiz / "orca"
        self.orca_dados.mkdir()
        self.dar("padaria-app", CI_E_DEPLOY)
        self.dar("mercado-app", CI_E_DEPLOY)
        self.dar("oficina-app", [])  # repositório que não roda nada

    def dar(self, repo, corridas_):
        (self.gh_dados / f"{repo}.json").write_text(json.dumps(corridas_), encoding="utf-8")

    def ambiente(self, modo="ok"):
        amb = {k: v for k, v in os.environ.items() if k not in ("CLAUDE_CODE_SESSION_ID", "ORCA_AGENT_SESSION_ID")}
        amb.update(
            HOME=str(self.raiz),
            TMPDIR=str(self.raiz),
            PATH=os.pathsep.join([str(self.fakebin), "/usr/bin", "/bin"]),  # o gh de mentira vem primeiro
            FABRICA_DESEMPENHO_DIR=str(self.dados),
            FACTORY_SPECS_DIR=str(self.raiz / "specs"),
            CVG_NASCIMENTOS=str(self.raiz / "nascimentos"),
            FABRICA_VAGAS_DIR=str(self.raiz / "vagas"),
            ORCA_CLI_COMMAND=str(self.fakebin / "orca"),  # o de mentira; o de verdade nunca roda
            ORCA_DADOS=str(self.orca_dados),
            TZ="America/Sao_Paulo",
            PYTHONDONTWRITEBYTECODE="1",
            GH_LOG=str(self.log),
            GH_DADOS=str(self.gh_dados),
            GH_MODO=modo,
            CLAUDE_CODE_SESSION_ID="s-1",
        )
        return amb

    def roda(self, *args, modo="ok", codigo=0, tempo=90):
        amb = self.ambiente(modo)
        inicio = time.monotonic()
        r = subprocess.run(
            [sys.executable, str(self.script), *args],
            cwd=self.raiz, env=amb, text=True, capture_output=True, timeout=tempo,
        )
        self.segundos = time.monotonic() - inicio
        self.assertEqual(r.returncode, codigo, r.stdout + r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        return r.stdout

    def registra(self, n):
        pasta = self.raiz / "specs" / str(n)  # só a existência de v1.md importa para o estima
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "v1.md").write_text("# spec de teste\n", encoding="utf-8")

    def estima(self, n, projeto="padaria", modo="ok", codigo=0):
        self.registra(n)
        return self.roda(
            "estima", projeto, str(n), "--pontos", "2", "--razao", RAZAO, "--pedido", PEDIDO,
            modo=modo, codigo=codigo,
        )

    def chamadas(self):
        return self.log.read_text(encoding="utf-8").splitlines() if self.log.exists() else []

    def gravado(self, n):
        for linha in (self.dados / "desempenho.jsonl").read_text(encoding="utf-8").splitlines():
            fato = json.loads(linha)
            if fato.get("fato") == "estimativa" and fato.get("tarefa") == n:
                return fato.get("previsto_min")
        return None

    # R-11, A-11: o nome, a mediana das dez últimas e a hora prevista com o GitHub
    def test_b1_nomes_mediana_e_so_o_mais_demorado_na_previsao(self):
        saida = self.estima(7)
        self.assertTrue(linha_com(saida, r"\bCI\b.*\b29 min\b"), saida)
        self.assertTrue(linha_com(saida, r"\bDeploy\b.*\b4 min\b"), saida)
        self.assertIn("previsto 49 min", saida, saida)
        self.assertEqual(self.gravado(7), 49)

    # R-11 e A-11: projeto em que o GitHub não roda nada diz isso, com zero minuto
    def test_b2_sem_execucao_diz_zero_minuto(self):
        saida = self.estima(8, projeto="oficina")
        self.assertIn("o GitHub não roda nada aqui: 0 min", saida, saida)
        self.assertIn("previsto 20 min", saida, saida)
        self.assertEqual(self.gravado(8), 20)

    # anexo F: uma chamada com o comando exato; só o que terminou com sucesso de pull_request, as dez últimas
    def test_b3_consulta_com_o_comando_e_os_filtros(self):
        saida = self.estima(9)
        self.assertEqual(self.chamadas(), [COMANDO.format(repo="padaria-app")])
        self.assertTrue(linha_com(saida, r"\bCI\b.*\b29 min\b"), saida)
        self.assertNotIn("27 min", saida, saida)  # a mediana das doze, com as duas mais velhas

    # R-12: a espera pelo GitHub tem nome próprio; aceita como causa na revisão
    def test_b4_causa_github_e_aceita_na_revisao(self):
        self.estima(10)
        self.roda(
            "estima", "padaria", "10", "--pontos", "2", "--razao", RAZAO,
            "--revisao", "Esperou o CI do pull request", "--causa", "github",
        )
        revisoes = [
            json.loads(linha)
            for linha in (self.dados / "desempenho.jsonl").read_text(encoding="utf-8").splitlines()
        ]
        self.assertIn("github", [f.get("causa") for f in revisoes if f.get("fato") == "revisao"])

    # R-12: o nome que aparece no padrões é "Esperou o GitHub", não "Ficou parada"
    def test_b4_padroes_mostra_o_nome_da_espera(self):
        (self.dados / "tarefas.jsonl").write_text(
            json.dumps({"tarefa": 1, "projeto": "padaria", "texto": "Tarefa inventada", "causas": {"github": 60}}) + "\n",
            encoding="utf-8",
        )
        saida = self.roda("padroes")
        self.assertIn("Esperou o GitHub", saida, saida)
        self.assertNotIn("Ficou parada", saida, saida)

    # A-13 (parte do GitHub) e R-13: sem resposta, sem login ou sem JSON, a estimativa sai sem o tempo, diz que faltou e não para
    def test_b5_sem_resposta_sai_sem_o_tempo_e_nao_vira_zero(self):
        for n, modo in ((11, "sem_login"), (12, "lixo"), (13, "demora")):
            saida = self.estima(n, modo=modo)
            self.assertTrue(linha_com(saida, r"GitHub.*faltou|faltou.*GitHub"), f"{modo}: {saida}")
            self.assertIn("previsto 20 min", saida, f"{modo}: {saida}")
            self.assertNotIn("não roda nada aqui", saida, f"{modo}: {saida}")
            self.assertEqual(self.gravado(n), 20, modo)
            self.assertLess(self.segundos, 30, f"{modo}: o limite de 10 s não valeu")
        saida = self.estima(14)  # o gh voltou: a falha não ficou guardada como zero
        self.assertTrue(linha_com(saida, r"\bCI\b.*\b29 min\b"), saida)
        self.assertIn("previsto 49 min", saida, saida)

    # anexo F: uma consulta por projeto em 24 horas; a segunda estimativa usa o que já foi lido
    def test_b6_uma_consulta_por_projeto_no_dia(self):
        self.estima(21, projeto="mercado")
        saida = self.estima(22, projeto="mercado")
        self.assertEqual(self.chamadas(), [COMANDO.format(repo="mercado-app")])
        self.assertTrue(linha_com(saida, r"\bCI\b.*\b29 min\b"), saida)

    # A-12 e R-12: a espera pelo GitHub sai da parada e entra em "Esperou o GitHub", na mesma conta
    def test_b7_a12_espera_do_github_sai_da_parada(self):
        (self.orca_dados / "30.json").write_text(json.dumps({"ok": True, "result": {"events": [
            {"kind": "status", "at": ms("2026-12-24T10:00:00Z"), "data": {"to": "in_progress"}},
            {"kind": "status", "at": ms("2026-12-24T10:25:00Z"), "data": {"to": "waiting"}},
            {"kind": "status", "at": ms("2026-12-24T10:45:00Z"), "data": {"to": "done"}},
        ], "nextCursor": None}}), encoding="utf-8")
        self.dar("padaria-app", [{"workflowName": "CI", "event": "pull_request", "conclusion": "success",  # CI rodou dentro do pedido e do merge
                                  "createdAt": "2026-12-24T10:25:00Z", "updatedAt": "2026-12-24T10:45:00Z"}])
        fatos = [
            {"fato": "estimativa", "projeto": "padaria", "tarefa": 30, "sessao": "s-1", "hora": "2026-12-24T10:00:00Z", "quando": "antes", "pontos": 2, "previsto_min": 20, "teto_min": 40},
            {"fato": "entrega", "sessao": "s-1", "pedido": "2026-12-24T10:25:00Z", "merge": "2026-12-24T10:45:00Z"},
        ]
        (self.dados / "desempenho.jsonl").write_text("".join(json.dumps(f) + "\n" for f in fatos), encoding="utf-8")
        (self.dados / "tarefas.jsonl").write_text(json.dumps({"tarefa": 30, "projeto": "padaria", "texto": "Tarefa de mentira", "pontos": 2, "previsto_min": 20, "fim": "2026-12-24T10:45:00Z"}) + "\n", encoding="utf-8")
        saida = self.roda("compara", "padaria", "30")
        self.assertTrue(linha_com(saida, r"Esperou o GitHub.*\b20 min\b"), saida)
        self.assertEqual(linha_com(saida, r"Ficou parada"), [], saida)

    # A-12 (fonte): a entrega grava o fato entrega com a sessão, o pedido e o merge
    def test_b8_entrega_grava_o_fato_com_pedido_e_merge(self):
        codigo = "import sys; sys.path.insert(0, sys.argv[1]); import entrega; entrega.grava_entrega(sys.argv[2], sys.argv[3])"
        r = subprocess.run(
            [sys.executable, "-c", codigo, str(RAIZ / "bin"), "2026-12-24T10:25:00Z", "2026-12-24T10:45:00Z"],
            cwd=self.raiz, env=self.ambiente(), text=True, capture_output=True, timeout=60,
        )
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        fatos = [json.loads(linha) for linha in (self.dados / "desempenho.jsonl").read_text(encoding="utf-8").splitlines()]
        entregas = [f for f in fatos if f.get("fato") == "entrega"]
        self.assertEqual(len(entregas), 1, fatos)
        self.assertEqual(entregas[0].get("sessao"), "s-1")
        self.assertEqual(entregas[0].get("pedido"), "2026-12-24T10:25:00Z")
        self.assertEqual(entregas[0].get("merge"), "2026-12-24T10:45:00Z")


if __name__ == "__main__":
    unittest.main(verbosity=2)
