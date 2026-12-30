#!/usr/bin/env python3
"""Vigia (T-20261224-vigia-mede, -chama): acha os sinais das tarefas em andamento e manda ordem ao SUPERVISOR.

mede      uma medição: JSON em stdout (tarefa, sessão, papel, motor, sinais, parado_s). Motor não lido, supervisor
          sem destino seguro ou item em andamento no Orca sem caso aparece como `não lido` (A-2); listagem do Orca que
          falha é avisada no stderr. Sem modelo, sem gravar ordem (R-1).
replay    relatório somente leitura das observações do dia, `replay --dia AAAA-MM-DD [--json]` (B-4).
roda      laço do serviço. Nasce desligado: só mede e manda ordem com ligado.json ligado (R-5, A-4).
          Cada decisão, inclusive o silêncio, fica uma vez em decisoes.jsonl; laço verde há 2 min sem aceite nem
          impedimento vira um aviso ao supervisor atual (T-20261227-vigia-aprovado-parado).
          O modelo (vigia_chama.py, `claude -p --model haiku`) decide se o passo é necessário (R-3, R-8).
pendentes ordens sem resposta há 2 min ou mais: uma linha por ordem, marca .avisada (R-7, B-13); e cada tipo
          parado, uma vez (B-5).
instala   grava ~/.config/systemd/user/factory-vigia.service e não liga nada.
Pasta: FABRICA_VIGIA_DIR (padrão ~/.local/state/fabrica/vigia). Raízes: FABRICA_VIGIA_RAIZES (separadas por ':').
Sem modelo: FABRICA_VIGIA_SEM_MODELO=1 ou `claude` não achado: texto fixo, nada em chamadas.jsonl.
Chamada opcional (parte 2): FABRICA_VIGIA_CHAMADA (o JSON do sinal vai no stdin; o stdout vira o texto da ordem)."""
import argparse, hashlib, json, math, os, re, shlex, shutil, signal, statistics, subprocess, sys, time
from collections import deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import agora as registros  # registros de agora: pasta e pid vivo (mesmo critério do passo de agora)
import desempenho
import forma
import ordens
import tipos
from vigia_chama import NIVEIS, Desligou, caminho_claude, chama, executa

ISO = "%Y-%m-%dT%H:%M:%SZ"
SESSAO = re.compile(r"[A-Za-z0-9_-]+")
FALHA_LINHA = re.compile(r"^\s*(?:\[fail\]|FAIL\b|ERROR\b)")  # `[fail] eval_N` (Converge), FAIL e ERROR (unittest, pytest)
DURACAO = re.compile(r"\s*\(\d+(?:\.\d+)?s\)$")  # B-1: `[fail] eval_2 (98s)`: a duração não entra na igualdade da falha
FAMILIA = re.compile(r"(?:-c\d+|-[de])+$")  # B-1: `x-c2`, `x-c3`, `x-d` e `x-e` são a família `x`
SINAIS = ("tempo", "teste-repetido", "mesma-falha", "parado", "ciclo")
MOTIVO = {  # texto fixo: o mesmo motivo não vira outra ordem a cada rodada
    "tempo": "passou do previsto",
    "teste-repetido": "o mesmo teste roda em 3 processos sem commit novo",
    "mesma-falha": "duas rodadas seguidas com a mesma falha",
    "parado": "2 min ou mais sem nada novo",
    "ciclo": "o ciclo passou do previsto",
    "aprovado": "teste aprovado sem aceite",  # fora de SINAIS: não sai da medição, sai de avalia_aceite
}
APROVADO_S = 2 * 60  # R-4: laço verde sem aceite e sem impedimento há isto vira um aviso
VERDE = re.compile(r"(?m)^(?:TASK_LOOP=SETTLED\b|GREEN at iteration \d+\.)")  # o fim verde do `cvg loop`
ITERACAO = re.compile(r"iteration (\d+)")  # a tentativa do laço, como o log a diz
DEPENDENCIA = re.compile(r"T-\d{8}-[A-Za-z0-9_-]+")
SEM_SPEC = "spec da folha ausente ou inválida"
ETAPAS_EM_CURSO = ("escrevendo", "testando", "conferindo", "entregando")
SEM_DESTINO = []  # (tarefa, motivo) sem destino seguro na última medição: o ciclo registra o silêncio
FECHO = "Conclua com o que está pronto, corte o que sobra ou peça à conversa dona para mudar a situação, com o motivo."
PROIBIDAS = ("aceitar", "marcar pronto", "apagar", "interromper", "encerrar", "estacionar", "sem mergear",
             "não mergear", "ciclo novo", "parar o passo", "parar este passo", "começar de novo", "recomeçar")  # A-5, A-11
COMANDO_MAX = 200  # R-11 (anexo D): o comando mostrado tem até 200 letras
ARQUIVO = re.compile(  # B-9: palavra com extensão conhecida; barra não basta, `:` e `@` (endereço) não passam
    r"[A-Za-z0-9_][A-Za-z0-9_./-]*\.(?:py|pyi|ts|tsx|js|jsx|mjs|cjs|sh|md|json|ya?ml|toml|txt|ini|cfg|sql|go|rs|rb"
    r"|java|kt|swift|c|h|cpp|css|html)")
PROGRAMA = re.compile(r"[A-Za-z0-9_.-]+")  # o programa se mostra só se tem cara de programa
ATRIB = re.compile(r"[A-Za-z_][A-Za-z0-9_]*=")  # NOME=valor: sai do que é mostrado (B-7, B-9)
NUMERO = re.compile(r"\d+(?:\.\d+)?[smhd]?")  # duração do `timeout N`
NAO_ALFANUM = re.compile(r"[^A-Za-z0-9]")  # nome da pasta de projeto em ~/.claude/projects
INVOLUCROS = ("env", "timeout", "nohup", "nice", "exec")  # B-9: não são o comando
PREPARO = ("cd", "source", ".", "export")  # B-9: segmento de preparo não é o comando
SUBCOMANDOS = ("run", "test", "e2e", "vitest", "playwright", "pytest", "unittest", "loop", "tasks", "commit", "push",
               "build", "lint", "typecheck", "check", "discover")  # B-9: subcomando só desta lista fixa
TESTES = ("vitest", "playwright", "pytest", "unittest")  # R-14: o modelo julga só teste
AGENTES = ("claude", "codex", "kimi", "agy")  # B-5 (T-20261225): programa de agente cita teste, não roda teste
MOTORES_LIDOS = ("claude", "codex")  # B-1, B-2 (T-20261226): motores cuja conversa o Vigia lê; outro motor fica `não lido`
NOME_DA_FALHA = re.compile(r"^\s*(?:\[fail\]|FAIL:?|ERROR:?)\s+([A-Za-z0-9_][\w./:\[\]-]{0,79})")  # o teste que falhou
SEM_ALVO = {  # T-20261230 (B-4): por que a cobrança não virou ordem; vai ao silencios.jsonl
    "tempo": "passou do previsto sem alvo com nome: nada parado nem a cortar",
    "teste-repetido": "testes diferentes ou comando ilegível: sem o nome do teste repetido",
    "mesma-falha": "a falha repetida não diz o nome do teste",
    "parado": "2 min sem nada novo, sem WORKER parado para nomear",
    "ciclo": "a folha passou do previsto, sem comando, teste, arquivo ou WORKER parado a nomear",
    "necessario": "o modelo julgou o passo necessário",
}
CAMPOS_MEDE = ("tarefa", "sessao", "dona", "sinais", "previsto_s", "gasto_s", "papel", "motor", "parado_s", "executores")
LEITURA = ("grep", "rg", "cat", "sed", "awk", "head", "tail", "less", "vim", "nano", "git", "ls", "find", "wc",
           "cp", "mv", "rm", "diff", "cmp", "mkdir", "ln", "chmod", "touch", "tar", "rsync")  # B-5; B-4 (25/12): mexe em arquivo
TESTE_ARQ = re.compile(r"test_[^/]*\.py")
TESTE_S = 2 * 60  # B-4: teste rodando há mais disto (ou FABRICA_VIGIA_TESTE_S) é julgado pelo modelo
ARQUIVOS_MAX = 50  # arquivos no pedido e na ordem (B-1, B-13)
PARADO_S = 2 * 60  # B-5
RESPOSTA_S = 2 * 60  # B-6: ordem respondida há menos disto não volta
JANELA_FATO_S = 48 * 3600  # tarefa: o fato estimativa/assume mais novo da tarefa com menos de 48 h
PARES_TESTE = 3  # B-3
ETAPAS_TESTE = ("testando", "conferindo")
BATIDA_S = 15  # Anexo A: batida do estado a cada 15 s
CHAMADA_MAX_S = 120  # chamada opcional (parte 2) que passa disto usa texto fixo
FIXA = "Se for parar um laço, guarde o código dele antes."  # B-6: toda ordem termina com ela
ORDENS_TIPO = 20  # R-5 (D2): o tipo para com 20 ordens respondidas no historico ...
AJUDA_MIN = 5  # ... e menos de 1 `ajudou` em 5 (3 em 20 para; 4 em 20 segue). T-20261225: o tipo parado segue cobrando
ETAPA_FATOR = 1.25  # B-2: etapa acima de 1,25 vez a referência é cutucada, uma vez por etapa
ETAPA_MIN_CASOS = 5  # B-2: a mediana do tipo vale com 5 casos ou mais, senão o menor previsto (tipo, folha)
# B-1: etapa terminada com menos disto não é caso do tipo. A passagem entre duas etapas leva de 2 a 19 s (medido em
# 25/12) e uma etapa de verdade leva 52 s ou mais; sem o piso, esses pedaços baixavam a mediana. Muda com
# FABRICA_VIGIA_ETAPA_MIN_S (inteiro de segundos; 0 conta tudo).
ETAPA_MIN_S = 30
# B-1 (T-20261225-vigia-curto): nenhuma etapa é cutucada antes de 2 min, por menor que seja o previsto. Abaixo disso o
# tempo é ruído (passagens de 2 a 19 s, medidas em 25/12) e a cutucada dizia "0 min; previsto 0 min". Muda com
# FABRICA_VIGIA_ETAPA_COBRA_S (inteiro de segundos; 0 conta tudo). Também é o corte do formato `N s` / `N min` (B-2).
ETAPA_COBRA_S = 120
ETAPA_P10 = 10  # B-3: com 10 casos ou mais a conta mostra p90 e p99; com menos, a mediana, o maior e os casos
# T-20261225-vigia-regua: tipo com 3 respostas ou mais e nenhuma `ajudou` (B-1, B-3) é cobrado só acima do maior entre
# 1,25 x a referência e o p90 (com ETAPA_P10 casos ou mais) ou ETAPA_DURA_S (B-2). Tradeoff: o tipo volta à régua de
# hoje assim que sai uma `ajudou`; tipo que nunca ajuda pode ter cobrança mais tardia, mas nunca é desligado.
SEM_AJUDA_MIN = 3
ETAPA_DURA_S = 300
ETAPAS_GUARDADAS = 50  # etapas cobradas guardadas por tarefa na memória (B-1)
LICOES = Path(__file__).resolve().parent.parent / "skills/factory-licoes/licoes"  # B-4: sugestão só se o NNN-*.md existe
SUGESTAO = {  # B-4: o que fazer, por lição; quem decide é o SUPERVISOR
    "094": "leia a primeira falha e diga se é do código, do contrato ou do teste; só a do código sobe de modelo",
    "101": "não repita a rodada para conferir o que já passou com o mesmo código; espere a que está rodando",
    "092": "rode só os casos que medem a mudança, não a suíte inteira de tela",
}
MESMA_FALHA_TEXTO = "a mesma falha voltou; corrija o contrato ou o teste antes de abrir outro ciclo"  # B-1
# T-20261226-vigia-tipo (B-2): a rodada de telas de tarefa curta é cortada na primeira medição, sem piso de 2 min nem
# previsto. O motivo é o `passou do previsto` de sempre; o texto só diz o corte e aponta a skill do caminho curto.
SKILL_CURTO = "caminho-curto"
CORTE_CURTO = (f"Corte: a suíte de telas não roda inteira nesta tarefa, que é do caminho curto (skill {SKILL_CURTO}). "
               "Rode só os casos que medem a mudança.")
AGENTE_PARADO_S = 30 * 60  # WORKER da ferramenta Agent sem escrita há isto deixa de ser etapa viva (B-5)
CASO_TESTE = re.compile(r"(?m)^\s*(?:test|it)\s*\(|^\s*def test_")  # B-4: um caso por linha desse formato
GERENCIADORES = ("npm", "pnpm", "yarn")  # B-1: rodam o script do package.json
GERADAS = ("node_modules", "dist", "build", "coverage", "out", "playwright-report", "test-results", "__pycache__",
           "target", "htmlcov")  # B-1: pastas geradas; as escondidas (`.git`, `.venv`…) ficam fora também
JS_TESTE = re.compile(r"\.(?:spec|test)\.[cm]?[jt]sx?$")  # B-1: arquivo de teste de vitest e playwright
PY_TESTE = re.compile(r"^(?:test_.*|.*_test)\.py$")  # B-1: arquivo de teste de pytest e unittest
PLAYWRIGHT_DIR = re.compile(r"testDir\s*:\s*[\"'`]([^\"'`]+)[\"'`]")  # B-1: testDir da config do playwright
FILTRO_VALOR = ("-g", "--grep", "--grep-invert", "--testNamePattern", "-k", "-t", "-m", "--shard", "--ignore",
                "--exclude", "--deselect")  # B-3: opção de filtro que leva valor (`-g d`, `-m lento`)
FILTRO_SEM_VALOR = ("--lf", "--last-failed", "--only-changed", "--changed")  # B-3: filtro sem valor
OPCAO_VALOR = ("-c", "--config", "--reporter", "--output", "--outputFile", "--workers", "-j", "--project", "-r",
               "--timeout")  # B-2: opção que leva valor (`-c playwright.config.ts`): o valor não é teste nem filtro
# Limite de arquivos varridos por suíte (contrato): passou do limite, a suíte não tem contagem, nunca uma parte dela.
# Tradeoff: repositório maior que isso fica sem contagem; sobe-se o número quando a conta precisar.
SUITE_ARQUIVOS_MAX = 5000


def base():
    return Path(os.environ.get("FABRICA_VIGIA_DIR") or Path.home() / ".local/state/fabrica/vigia")


def aviso(msg):
    print(f"AVISO: {msg}", file=sys.stderr)


def quando(texto):
    """Hora ISO em segundos desde 1970, ou None se não der para ler."""
    return desempenho.segundos(texto) if isinstance(texto, str) else None


def iso_s(segundos):
    return datetime.fromtimestamp(segundos, timezone.utc).strftime(ISO)


def le_json(arq):
    try:
        return json.loads(arq.read_text(errors="replace"))
    except (OSError, ValueError):
        return None


def vivo_pid(pid):
    """Processo existe e não é zumbi (pid sem hora de início: só o pid, como o `folha.py` confere)."""
    if type(pid) is not int:
        return False
    try:
        os.kill(pid, 0)
    except PermissionError:
        pass
    except OSError:
        return False
    try:
        return Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[0] != "Z"
    except (OSError, IndexError):
        return True


def git(raiz, *args):
    try:
        r = subprocess.run(["git", "-C", str(raiz), *args], capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout.strip() if r.returncode == 0 else None


def raizes():
    env = os.environ.get("FABRICA_VIGIA_RAIZES")
    if env:
        return [r for r in env.split(":") if r]
    # o factories.yaml traz o nome do repositório: a pasta é ~/<nome> (B-13)
    fabricas = desempenho.factories() or {}
    pastas = {Path.home() / r for repos in fabricas.values() for r in repos if r}
    return sorted(str(p) for p in pastas if p.is_dir())


def pasta_folha(raiz):
    comum = git(raiz, "rev-parse", "--path-format=absolute", "--git-common-dir")
    return Path(comum, "folha") if comum else None


def folhas_da_sessao(sessao):
    """[(raiz, slug, folha)] das folhas desta sessão de SUPERVISOR em todas as raízes. A raiz é a worktree do campo
    `raiz` do JSON, onde o WORKER roda (B-1); sem ele válido (ausente, não texto ou pasta sumida), a do repositório (B-2)."""
    achadas = []
    for raiz in raizes():
        pasta = pasta_folha(raiz)
        if pasta is None or not pasta.is_dir():
            continue
        for arq in sorted(pasta.glob("*.json")):
            e = le_json(arq)
            if not isinstance(e, dict):
                aviso(f"folha {arq} ilegível; pulada")
                continue
            sup = e.get("supervisor")
            if isinstance(sup, dict) and sup.get("sessao") == sessao:
                worktree = e.get("raiz")
                achadas.append((worktree if isinstance(worktree, str) and os.path.isdir(worktree) else raiz,
                                arq.stem, e))
    return achadas


def registros_vivos():
    pasta = registros.pasta()
    achados = []
    if not pasta.is_dir():
        return achados
    for arq in sorted(pasta.glob("*.json")):
        d = le_json(arq)
        if not isinstance(d, dict):
            aviso(f"registro {arq} ilegível; pulado")
            continue
        if registros.vivo(d):
            achados.append(d)
    return achados


def commit_s(raiz):
    return quando(git(raiz, "log", "-1", "--format=%cI"))


def nascimentos_lidos():
    """Registros de nascimentos.jsonl como dicionários; a quebrada é pulada (B-12). [] se o arquivo não se lê."""
    arq = Path(os.environ.get("CVG_NASCIMENTOS") or Path.home() / ".local/state/fabrica/nascimentos.jsonl")
    try:
        linhas = arq.read_text(errors="replace").splitlines()
    except OSError:
        return []
    registros_lidos = []
    for linha in linhas:
        try:
            d = json.loads(linha)
        except (ValueError, RecursionError):  # linha quebrada: pulada (B-12)
            continue
        if isinstance(d, dict):
            registros_lidos.append(d)
    return registros_lidos


def executores_da_sessao(sessao):
    """Pastas dos executores que o laço abriu para esta sessão, como estão em nascimentos.jsonl (B-14, B-10)."""
    return [d["pasta"] for d in nascimentos_lidos()
            if d.get("papel") == "executor" and d.get("pai") == sessao and isinstance(d.get("pasta"), str)]


def orca_resultado(args):
    """O `result` de um comando JSON do Orca, ou None se a leitura falhar."""
    comando = shlex.split(os.environ.get("ORCA_CLI_COMMAND") or "orca")
    try:
        r = subprocess.run([*comando, *args], capture_output=True, text=True, timeout=15)
        d = json.loads(r.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return None
    return d.get("result") if r.returncode == 0 and isinstance(d, dict) and d.get("ok") else None


def itens_do_bot(bot, parar):
    """(números dos itens em andamento da equipe, falha ou None), página por página até o fim (B-1, B-5)."""
    numeros, falha, cursor, vistos = [], None, None, set()
    while True:
        if parar():
            raise Desligou()
        args = ["bot", "item", "list", "--bot", bot, "--status", "in-progress", "--limit", str(PAGINA_ITENS)]
        res = orca_resultado([*args, *(["--cursor", cursor] if cursor else []), "--json"])
        itens = res.get("items") if isinstance(res, dict) else None
        if not isinstance(itens, list):
            return numeros, f"falhou a listagem de itens da equipe {bot}, página {len(vistos) + 1}"
        for item in itens:
            n = item.get("number", item.get("id")) if isinstance(item, dict) else None
            if type(n) is not int:
                falha = f"item sem número na equipe {bot}"
            elif item.get("status") in (None, "in_progress", "in-progress"):
                numeros.append(n)
        pagina = res["page"] if isinstance(res.get("page"), dict) else res
        proximo = pagina.get("nextCursor")
        if not proximo:
            sem_fim_dito = "nextCursor" not in pagina and "hasMore" not in pagina and len(itens) >= PAGINA_ITENS
            if pagina.get("hasMore") or sem_fim_dito:
                falha = f"a equipe {bot} pode ter mais itens e o Orca não deu o cursor"
            return numeros, falha
        cursor = str(proximo)
        if cursor in vistos:
            return numeros, f"cursor repetido na listagem da equipe {bot}"
        vistos.add(cursor)


def inventario_orca(parar):
    """({número do item: dona}, falhas) dos itens em andamento de todas as equipes (B-1). A falha de uma equipe não
    interrompe as outras: o que foi lido fica, e a cobertura não se diz completa (B-5).
    Tradeoff: uma leitura por equipe e página a cada ciclo; se pesar, guardar o resultado por alguns ciclos."""
    if parar():
        raise Desligou()
    res = orca_resultado(["bot", "list", "--json"])
    bots = res.get("bots") if isinstance(res, dict) else None
    if not isinstance(bots, list):
        return {}, ["falhou a listagem de equipes (bot list)"]
    itens, falhas = {}, []
    for bot in bots:
        nome = (bot.get("name") or bot.get("id")) if isinstance(bot, dict) else None
        if not (isinstance(nome, str) and nome):
            falhas.append("equipe sem nome na listagem")
            continue
        numeros, falha = itens_do_bot(nome, parar)
        for n in numeros:
            itens.setdefault(n, f"bot:{bot.get('id') or nome}")
        if falha:
            falhas.append(falha)
    return itens, falhas


def executores_codex(nascidos, sessao):
    """Executores Codex ativos ligados ao dispatch exato do supervisor, verificados no Orca."""
    sup = next((d for d in nascidos if d.get("papel") == "supervisor" and d.get("motor") == "codex"
                and d.get("sessao") == sessao and d.get("orca")), None)
    if not sup:
        return []
    def local_ativo(birth):
        pasta = birth.get("pasta")
        if not isinstance(pasta, str) or not os.path.isdir(pasta):
            return False
        worktree = os.path.realpath(pasta)
        for proc in Path("/proc").glob("[0-9]*"):
            try:
                if (proc / "stat").read_text().rsplit(")", 1)[1].split()[0] == "Z":
                    continue
                cwd = os.path.realpath(os.readlink(proc / "cwd"))
            except (OSError, IndexError):
                continue
            if cwd == worktree:
                return True
        return False
    if not sup.get("despacho"):
        saida = []
        for birth in nascidos:
            if (birth.get("papel") != "executor" or birth.get("motor") != "codex"
                    or birth.get("pai") != sup.get("orca") or birth.get("despacho")):
                continue
            if local_ativo(birth):
                inicio = quando(birth.get("hora"))
                saida.append({"folha": birth.get("folha"), "papel": "executor", "motor": "codex",
                              "orca": birth.get("orca"),
                              "duracao_s": max(0, int(time.time() - inicio)) if inicio is not None else None})
        return saida
    le = orca_resultado
    pai = le(["orchestration", "worker-show", "--dispatch", sup["despacho"], "--full", "--json"])
    pd = (pai or {}).get("dispatch") or {}
    if pd.get("id") != sup["despacho"] or pd.get("runId") is None or pd.get("taskId") is None:
        return []
    lista = le(["orchestration", "worker-list", "--run", pd["runId"], "--terminal-state", "active", "--full", "--json"])
    workers = (lista or {}).get("workers") or []
    saida = []
    for birth in nascidos:
        if (birth.get("papel") != "executor" or birth.get("motor") != "codex"
                or birth.get("pai") != sup.get("orca")):
            continue
        if not birth.get("despacho"):
            if not local_ativo(birth):
                continue
            inicio = quando(birth.get("hora"))
            saida.append({"folha": birth.get("folha"), "papel": "executor", "motor": "codex",
                          "orca": birth.get("orca"),
                          "duracao_s": max(0, int(time.time() - inicio)) if inicio is not None else None})
            continue
        ativo = next((w for w in workers if w.get("dispatchId") == birth["despacho"]
                      and w.get("runId") == pd["runId"]
                      and (w.get("projection") or {}).get("parent", {}).get("taskId") == pd["taskId"]), None)
        if not ativo:
            continue
        detalhe = le(["orchestration", "worker-show", "--dispatch", birth["despacho"], "--full", "--json"])
        d = (detalhe or {}).get("dispatch") or {}
        effects = ((detalhe or {}).get("worker") or {}).get("effects") or []
        orca_session = next((e.get("sessionId") for e in effects if e.get("sessionId")), None)
        if (d.get("id") != birth["despacho"] or d.get("creatorDispatchId") != sup["despacho"]
                or d.get("runId") != pd["runId"] or d.get("status") not in ("dispatched", "working")
                or d.get("taskId") != birth.get("folha")
                or ((detalhe or {}).get("projection") or {}).get("parent", {}).get("taskId") != pd["taskId"]):
            continue
        inicio = quando(d.get("createdAt"))
        saida.append({"tarefa": d.get("taskId"), "papel": "executor", "motor": "codex",
                      "despacho": d.get("id"), "orca": orca_session or birth.get("orca"),
                      "duracao_s": max(0, int(time.time() - inicio)) if inicio is not None else None})
    return saida


def conversa_s(sessao):
    """Mtime mais novo da atividade do SUPERVISOR (B-5, B-14): a conversa, as dos subagentes e as dos executores.
    Sessão Codex (rollout em ~/.codex/sessions/AAAA/MM/DD) é medida como a do Claude (B-1)."""
    projetos = Path.home() / ".claude/projects"
    padroes = [(projetos, f"*/{sessao}.jsonl"), (projetos, f"*/{sessao}/subagents/*.jsonl"),
               (Path.home() / ".codex/sessions", f"*/*/*/*{sessao}.jsonl"),
               *((projetos, f"{NAO_ALFANUM.sub('-', p)}/*.jsonl") for p in executores_da_sessao(sessao))]
    mtimes = []
    for pasta_base, padrao in padroes:
        for arq in pasta_base.glob(padrao):
            try:
                mtimes.append(arq.stat().st_mtime)
            except OSError:  # sumiu entre a busca e a leitura: não conta
                pass
    return max(mtimes, default=None)


def rodadas(raiz, slug):
    """Rodadas do laço da folha, em ordem de tempo: pastas loop-<slug>[-x]-<sha1 da raiz[:8]> com log e rc (B-4)."""
    pasta = pasta_folha(raiz)
    if pasta is None or not pasta.is_dir():
        return []
    sufixo = hashlib.sha1(str(Path(raiz).resolve()).encode()).hexdigest()[:8]
    achadas = []
    for d in pasta.iterdir():
        if not d.name.endswith("-" + sufixo):
            continue
        nome = d.name[: -len(sufixo) - 1]
        if not (nome == f"loop-{slug}" or nome.startswith(f"loop-{slug}-")):
            continue
        try:
            mtime = (d / "log").stat().st_mtime
            linhas = sorted({DURACAO.sub("", l.strip()) for l in (d / "log").read_text(errors="replace").splitlines()
                             if FALHA_LINHA.match(l)})
            rc = int((d / "rc").read_text().strip())
        except (OSError, ValueError):
            continue
        # "log" é str: a rodada entra na memória, e memoria.json é JSON (que não leva Path)
        achadas.append({"mtime": mtime, "linhas": linhas, "rc": rc, "log": str(d / "log")})
    return sorted(achadas, key=lambda r: r["mtime"])


ITENS = {}  # tarefa: (quando lido, item). Só a leitura com sucesso entra (B-15)
PAGINA_ITENS = 60  # --limit da listagem de itens; página cheia sem cursor nem fim dito não é cobertura completa
ITEM_FORA_S = 5 * 60  # item que não está em andamento só é relido depois disto (B-15)


def historico_da_resposta(n, res):
    """Enche o cache de pausas com o histórico desta mesma resposta (B-15). Com paginação, pausas lê tudo de novo."""
    desempenho._orca.pop(n, None)
    if res.get("nextCursor") or not isinstance(res.get("events"), list):
        return
    try:
        mudancas = sorted(((e["at"] / 1000, e["data"]["to"]) for e in res["events"] if e.get("kind") == "status"),
                          key=lambda m: m[0])
    except (AttributeError, KeyError, TypeError):  # formato estranho: pausas lê e trata
        return
    desempenho._orca[n] = (time.monotonic(), mudancas)


def item_da_orca(n):
    """O item (dict) da Orca, ou None se a leitura falhar: sem item, sem tarefa e sem sinal (B-12).
    Uma leitura por ciclo; item fora de andamento vem do cache por até 5 min (B-15)."""
    lido = ITENS.get(n)
    if lido and lido[1].get("status") != "in_progress" and time.monotonic() - lido[0] < ITEM_FORA_S:
        return lido[1]
    comando = os.environ.get("ORCA_CLI_COMMAND") or "orca"
    try:
        r = subprocess.run([comando, "bot", "item", "show", str(n), "--json"], capture_output=True, text=True,
                           timeout=30)
        dados = json.loads(r.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        aviso(f"Orca não leu o item {n}: sem sinal dele")
        return None
    res = dados.get("result") if isinstance(dados, dict) else None
    item = res.get("item") if isinstance(res, dict) else None
    if r.returncode != 0 or not isinstance(item, dict):
        aviso(f"Orca não leu o item {n}: sem sinal dele")
        return None
    ITENS[n] = (time.monotonic(), item)
    historico_da_resposta(n, res)
    return item


def sessao_valida(sessao):
    """A sessão vira nome de arquivo e padrão de busca: só o que casa com SESSAO entra."""
    return isinstance(sessao, str) and SESSAO.fullmatch(sessao) is not None


def destino_do_fato(n, fato, anteriores, nascidos):
    """(sessão do supervisor atual, None, None), ou (None, motivo, motor) quando não dá para ler. `fato` é o
    estimativa/assume mais novo da tarefa; `anteriores`, as sessões dos fatos dela: sem `sessao` no fato mais novo, todas
    são de supervisor já trocado. Com `sessao`, ela vale; sem ela, vale o nascimento de supervisor com o mesmo `orca`."""
    sessao = fato.get("sessao")
    pelo_orca = not sessao_valida(sessao)
    if pelo_orca:
        orca = fato.get("orca")
        if not (isinstance(orca, str) and orca):
            return None, "fato sem sessão nem vínculo Orca", None
        vinculos = [d for d in nascidos if d.get("papel") == "supervisor" and d.get("orca") == orca
                    and sessao_valida(d.get("sessao")) and d["sessao"] not in anteriores]
        if not vinculos:
            return None, "vínculo Orca ausente: sem nascimento do supervisor atual", None
        candidatos = [d for d in vinculos if d.get("tarefa") in (None, n, str(n))]
        if not candidatos:
            return None, "conflito de tarefa: o vínculo Orca é de outra tarefa", None
        if len({d["sessao"] for d in candidatos}) > 1:  # desempate só pela hora do nascimento, em todos eles
            horas = [quando(d.get("hora")) for d in candidatos]
            if None not in horas:
                candidatos = [d for d, h in zip(candidatos, horas) if h == max(horas)]
            if len({d["sessao"] for d in candidatos}) > 1:
                return None, "ambiguidade: mais de um vínculo Orca sem desempate pela hora do nascimento", None
        sessao = candidatos[0]["sessao"]
    da_sessao = [d for d in nascidos if d.get("sessao") == sessao]
    if any(d.get("papel") == "executor" for d in da_sessao):
        return None, "conflito de pai: a sessão também está registrada como executor", None
    supervisores = [d for d in da_sessao if d.get("papel") == "supervisor"]
    if len({(str(d.get("motor")), str(d.get("pai") or "")) for d in supervisores}) > 1:
        return None, "conflito de pai ou motor entre os nascimentos da sessão", None
    motor = supervisores[0].get("motor") if supervisores else None
    # legado: sessão gravada no fato, sem nascimento ou sem motor, segue lida; pelo Orca o motor tem de estar dito
    if motor not in MOTORES_LIDOS and (pelo_orca or motor is not None):
        return None, f"motor não reconhecido: {motor or '(não informado)'}", motor
    return sessao, None, None


def quem_e_previsto():
    """(quem, previsto): de cada tarefa, o destino (destino_do_fato) e a hora do fato estimativa/assume mais novo; e a
    última estimativa válida (hora, previsto em min). Sem janela: o fato mais novo pode ser de qualquer dia."""
    ultimo, previsto, sessoes = {}, {}, {}
    for i, f in enumerate(desempenho.fatos()):
        n, hora = f.get("tarefa"), quando(f.get("hora"))
        if f.get("fato") not in ("estimativa", "assume") or hora is None:
            continue
        valido = desempenho.numero_valido(f.get("previsto_min")) and f["previsto_min"] > 0
        if f["fato"] == "estimativa" and valido and (n not in previsto or hora >= previsto[n][0]):
            previsto[n] = (hora, f["previsto_min"])
        if sessao_valida(f.get("sessao")):
            sessoes.setdefault(n, set()).add(f["sessao"])
        elif type(n) is not int or f.get("quando") == "depois":  # sem sessão, o histórico retroativo não é cobrado
            continue
        if n not in ultimo or (hora, i) >= ultimo[n][0]:  # i: a ordem do fato no arquivo (empate)
            ultimo[n] = ((hora, i), f)
    nascidos = nascimentos_lidos()
    quem = {}
    for n, (chave, f) in ultimo.items():
        sessao, motivo, motor = destino_do_fato(n, f, sessoes.get(n, set()), nascidos)
        quem[n] = {"sessao": sessao, "motivo": motivo, "motor": motor, "hora": chave[0], "chave": chave,
                   "assumida": f["fato"] == "assume"}
    return quem, previsto


def tarefa_por_sessao(agora, quem):
    """{sessão: tarefa} da tarefa que cada sessão tem no fato mais novo, só com fato de até 48 h (R-15, B-6).
    A janela vale só para o fato mais novo, porque a tarefa é que está em andamento."""
    da_sessao = {}
    for n, d in quem.items():
        if d["sessao"] is None or agora - d["hora"] > JANELA_FATO_S:
            continue
        atual = da_sessao.get(d["sessao"])
        if atual is None or d["chave"] > quem[atual]["chave"]:
            da_sessao[d["sessao"]] = n
    return da_sessao


def em_andamento(agora):
    """Uma linha por tarefa em andamento (R-9, B-1, B-2): sessão e hora do fato estimativa/assume mais novo.
    Sem destino seguro, a linha vem com `sessao` None e o motivo: ela só é listada, nunca cobrada.
    O previsto é o da última estimativa válida da tarefa, de qualquer sessão e de qualquer dia (sem janela).
    A janela de 48 h vale só para o fato mais novo, porque a tarefa é que está em andamento.
    Uma tarefa por sessão: a do fato mais novo dela; a que a sessão deixou não é cobrada (R-15, B-6)."""
    quem, previsto = quem_e_previsto()
    da_sessao = tarefa_por_sessao(agora, quem)
    tarefas = []
    for n, d in quem.items():
        if d["sessao"] is None:
            if agora - d["hora"] > JANELA_FATO_S:
                continue
        elif da_sessao.get(d["sessao"]) != n:
            continue
        item = item_da_orca(n)
        if item is None or item.get("status") != "in_progress":
            continue
        dono = item.get("owner")
        bot = dono.get("botId") if isinstance(dono, dict) else None
        tarefas.append({"tarefa": n, "sessao": d["sessao"], "hora": d["hora"], "motivo": d["motivo"],
                        "motor": d["motor"],
                        "previsto_s": previsto[n][1] * 60 if n in previsto else None,  # None: sem tempo (B-3)
                        "dona": f"bot:{bot}" if bot else ""})
    return tarefas


def gasto_da_tarefa(t, trechos, folhas, agora):
    """Tempo gasto em segundos (menos pausas do Orca e esperas de vaga da sessão) (B-2)."""
    pausa = sum(max(0.0, min(b, agora) - max(a, t["hora"])) for a, b in trechos)
    espera = 0.0
    for _, _, e in folhas:
        if desempenho.numero_valido(e.get("espera_vaga_s")):
            espera += e["espera_vaga_s"]
        vaga = e.get("esperando")
        desde = quando(vaga.get("desde")) if isinstance(vaga, dict) else None
        if desde is not None and vivo_pid(vaga.get("pid")):
            espera += max(0.0, agora - max(desde, t["hora"]))
    return max(0.0, agora - t["hora"] - pausa - espera)  # relógio que volta: duração negativa conta zero


def memoria_le():
    m = le_json(base() / "memoria.json")
    return m if isinstance(m, dict) else {}


def memoria_grava(m):
    ordens.escreve(base() / "memoria.json", json.dumps(m) + "\n")


def pai_de(pid):
    """Pid do pai, lido do /proc/<pid>/stat; None se o processo já não está lá."""
    try:
        return int(Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[1])
    except (OSError, IndexError, ValueError):
        return None


def ancestrais(pid):
    """Pids de todos os ancestrais vivos do processo (B-1)."""
    achados, atual = set(), pai_de(pid)
    while atual and atual not in achados:  # 0: sem pai; repetido: não gira
        achados.add(atual)
        atual = pai_de(atual)
    return achados


def head_do_passo(pasta):
    """Commit do passo (B-3): refs/heads/task/<slug> do git comum de <git comum>/folha/<slug>; sem o branch, o HEAD
    desse git comum. Pasta fora desse formato: o HEAD dela, como antes."""
    p = Path(pasta)
    if p.parent.name != "folha":
        return git(p, "rev-parse", "HEAD") or ""
    comum = p.parent.parent
    return (git(comum, "rev-parse", "--verify", "-q", f"refs/heads/task/{p.name}")
            or git(comum, "rev-parse", "HEAD") or "")


def teste_repetido(mem, sessao, regs):
    """Três árvores vivas em teste (etapa testando/conferindo) ao mesmo tempo, seja qual for a prova (B-3); ou a mesma
    prova em 3 árvores sem commit novo (B-2). A memória guarda por passo `provas` (prova -> pids raiz): provas que rodam
    uma depois da outra não somam (B-1). A prova são os argumentos depois do primeiro `--` da linha de comando; sem
    `--`, a linha inteira; linha que não se lê é prova própria do processo. A chave antiga `pids` é ignorada.
    Devolve a contagem, que é o fato `teste-repetido` (R-13): cobrado uma vez por contagem nova."""
    def prova(pid):
        try:
            partes = Path(f"/proc/{pid}/cmdline").read_bytes().split(b"\0")
        except OSError:
            return f"pid {pid}"
        if partes and partes[-1] == b"":  # cada argumento termina em \0: o último vazio não é argumento
            partes.pop()
        argv = [a.decode(errors="replace") for a in partes]
        if "--" in argv:
            argv = argv[argv.index("--") + 1:]
        return json.dumps(argv, ensure_ascii=False) if argv else f"pid {pid}"  # JSON nunca começa com "pid "

    grupos = {}
    for d in regs:
        if d.get("supervisor") == sessao and d.get("etapa") in ETAPAS_TESTE:
            grupos.setdefault((str(d.get("folha")), str(d.get("pasta"))), set()).add(d["pid"])
    testes = mem.setdefault("testes", {})
    vivas = {f"{sessao}|{folha}|{pasta}" for folha, pasta in grupos}
    for chave in [c for c in testes if c.startswith(f"{sessao}|") and c not in vivas]:
        velho = testes[chave] if isinstance(testes[chave], dict) else {}
        provas_velhas = velho.get("provas") if isinstance(velho.get("provas"), dict) else {}
        if max((len(v) for v in provas_velhas.values() if isinstance(v, list)), default=0) >= PARES_TESTE:
            testes.pop(chave)  # a onda que chegou a 3 acabou: a volta conta de novo do zero (B-1)
    contagem = 0  # a maior contagem entre as pastas da sessão: o sinal sai a partir de PARES_TESTE (B-3)
    for (folha, pasta), pids in grupos.items():
        chave = f"{sessao}|{folha}|{pasta}"
        head = head_do_passo(pasta)
        velho = testes.get(chave) if isinstance(testes.get(chave), dict) else {}
        guardadas = velho.get("provas") if velho.get("head") == head and isinstance(velho.get("provas"), dict) else {}
        provas = {k: {p for p in v if type(p) is int} for k, v in guardadas.items() if isinstance(v, list)}
        lembradas = set().union(*provas.values())
        raizes = {p for p in pids if not ancestrais(p) & (pids | lembradas)}  # árvore conta uma vez (B-1)
        for p in raizes:
            provas.setdefault(prova(p), set()).add(p)
        testes[chave] = {"head": head, "provas": {k: sorted(v) for k, v in provas.items()}}  # commit novo: a head muda
        contagem = max(contagem, len(raizes), *(len(v) for v in provas.values()))
    return contagem


def e_fechamento(argv):
    """O comando (depois do primeiro `--`, como o `vaga.py` o roda) é `folha.py fim`, `folha.py aceite` ou `entrega.py`
    (B-2). O `conferindo` comum, que é o teste da conferência, não é fechamento: segue cobrado (R-2)."""
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    toks = _tokens(_comando_inteiro(argv))
    for i, t in enumerate(toks):
        nome = os.path.basename(t)
        if nome == "entrega.py" or (nome == "folha.py" and toks[i + 1:i + 2] in (["fim"], ["aceite"])):
            return True
    return False


def fechamento_da_sessao(sessao, regs):
    """Fechamento ou entrega rodando na sessão (B-2): processo vivo de registro da sessão com comando de fechamento, ou
    registro em etapa `entregando`. Lido de /proc, como a prova do teste repetido."""
    for d in regs:
        if d.get("supervisor") != sessao:
            continue
        if d.get("etapa") == "entregando":
            return True
        pid = d.get("pid")
        if type(pid) is not int:
            continue
        try:
            partes = Path(f"/proc/{pid}/cmdline").read_bytes().split(b"\0")
        except OSError:  # sumiu entre a leitura do registro e a do /proc: não é fechamento
            continue
        if e_fechamento([a.decode(errors="replace") for a in partes if a]):
            return True
    return False


def mesma_falha(mem, chave, rodadas_da_folha):
    """Duas rodadas seguidas, diferentes, com o mesmo conjunto não vazio de FAIL/ERROR e rc != 0 (B-4).
    Devolve a hora (mtime) da rodada mais nova do par, que é o fato `mesma-falha` (R-13); None se não há par.
    A memória guarda as duas últimas: a pasta do laço é regravada a cada rodada."""
    rod = mem.setdefault("rodadas", {})
    vistas = rod.get(chave) if isinstance(rod.get(chave), list) else []
    ultimo = vistas[-1]["mtime"] if vistas else None
    for r in rodadas_da_folha:
        if ultimo is None or r["mtime"] > ultimo:
            vistas = (vistas + [r])[-2:]
            ultimo = r["mtime"]
    rod[chave] = vistas
    if len(vistas) < 2:
        return None
    a, b = vistas
    if a["rc"] != 0 and b["rc"] != 0 and bool(a["linhas"]) and a["linhas"] == b["linhas"]:
        return b["mtime"]
    return None


def familia(slug):
    """Família da folha: o slug sem os sufixos `-cN`, `-d` e `-e` (B-1)."""
    return FAMILIA.sub("", slug or "")


def mesma_da_sessao(mem, sessao, folhas, rod_por_folha):
    """[(hora, família)] das famílias com a mesma falha (B-1). As rodadas das folhas de uma família entram juntas, por
    mtime, sem repetir o log. A memória é por sessão e família."""
    familias = {}
    for (raiz, slug, _), rod in zip(folhas, rod_por_folha):
        familias.setdefault(familia(slug), []).append(rod)
    achadas = []
    for fam, rods in familias.items():
        vistas = {r["log"]: r for rod in rods for r in rod}
        m = mesma_falha(mem, f"{sessao}|{fam}", sorted(vistas.values(), key=lambda r: r["mtime"]))
        if m is not None:
            achadas.append((m, fam))
    return achadas


def gasto_da_folha(e, trechos, agora):
    """Segundos desde o `inicio` da folha, menos as pausas do Orca e a `espera_vaga_s`; None sem `inicio` legível (B-2)."""
    ini = quando(e.get("inicio"))
    if ini is None:
        return None
    pausa = sum(max(0.0, min(b, agora) - max(a, ini)) for a, b in trechos)
    espera = e["espera_vaga_s"] if desempenho.numero_valido(e.get("espera_vaga_s")) else 0
    return max(0.0, agora - ini - pausa - espera)  # relógio que volta: duração negativa conta zero


def ciclos_da_tarefa(folhas, trechos, agora):
    """Folhas da sessão que passaram do previsto (B-2): nível 1 a 1x o `estimate_min`, nível 2 a 2x. Sem `inicio` ou
    `estimate_min` válido e positivo, não cobra (nunca zero)."""
    achados = []
    for raiz, slug, e in folhas:
        est, gasto = e.get("estimate_min"), gasto_da_folha(e, trechos, agora)
        if gasto is None or not desempenho.numero_valido(est) or est <= 0:
            continue
        nivel = 2 if gasto >= 2 * est * 60 else 1 if gasto >= est * 60 else 0
        if nivel:
            achados.append({"chave": f"{raiz}|{slug}|{e.get('inicio')}", "nivel": nivel, "folha": slug,
                            "gasto_s": gasto, "previsto_s": est * 60})
    return achados


def tem_filho(pid):
    """Algum processo tem `pid` como pai? Lido de /proc/<pid>/stat (o campo depois do ')' que fecha o nome)."""
    for stat in Path("/proc").glob("[0-9]*/stat"):
        try:
            ppid = int(stat.read_text().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):  # sumiu no meio da leitura: não é filho de ninguém aqui (B-5)
            continue
        if ppid == pid:
            return True
    return False


def na_pasta_de_executor(pasta, pastas):
    """O processo roda numa pasta de executor desta sessão: cwd igual a ela ou dentro dela (B-10)."""
    if not pastas:
        return False
    try:
        cwd = os.path.realpath(os.readlink(pasta / "cwd"))
    except OSError:  # sumiu, ou é de outro usuário: não conta
        return False
    return any(cwd == p or cwd.startswith(p + os.sep) for p in pastas)


def processos_da_sessao(sessao):
    """[(pid, argv)] dos processos com CLAUDE_CODE_SESSION_ID desta sessão e dos que rodam numa pasta de executor dela:
    uma só leitura de /proc (R-10, R-11, B-10). Processo ilegível (sumiu, outro usuário) é pulado (B-5)."""
    alvo = f"CLAUDE_CODE_SESSION_ID={sessao}".encode()
    pastas = [os.path.realpath(p) for p in executores_da_sessao(sessao)]
    achados = []
    for pasta in Path("/proc").glob("[0-9]*"):
        try:
            de_sessao = alvo in (pasta / "environ").read_bytes().split(b"\0")  # cada entrada é CHAVE=valor, inteira
        except OSError:
            de_sessao = False
        if not de_sessao and not na_pasta_de_executor(pasta, pastas):
            continue
        try:
            argv = (pasta / "cmdline").read_bytes().split(b"\0")
        except OSError:
            continue
        achados.append((int(pasta.name), argv))
    return achados


def fila_da_sessao(sessao):
    """Processo da SUPERVISORA (CLAUDE_CODE_SESSION_ID) que espera a vez: `flock` ou `vaga.py` ainda sem filho (R-10, B-4)."""
    for pid, argv in processos_da_sessao(sessao):
        nomes = [os.path.basename(a.decode(errors="replace")) for a in argv[:2]] + ["", ""]
        fila = nomes[0] in ("flock", "vaga.py") or (nomes[0].startswith("python") and nomes[1] == "vaga.py")
        if fila and not tem_filho(pid):  # flock com filho pegou a trava: não está na fila
            return True
    return False


def pais_deste_processo():
    """Pids deste processo e dos pais dele até o init. O SUPERVISOR não é o comando que roda (B-7)."""
    pids, pid = set(), os.getpid()
    while pid > 1 and pid not in pids:
        pids.add(pid)
        try:
            pid = int(Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):
            break
    return pids


def idade_do_processo(pid):
    """Segundos desde o início do processo (starttime de /proc/<pid>/stat, em ticks); None se não der."""
    try:
        inicio = int(Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[19])
        agora = float(Path("/proc/uptime").read_text().split()[0])
    except (OSError, ValueError, IndexError):
        return None
    return max(0.0, agora - inicio / os.sysconf("SC_CLK_TCK"))  # relógio que volta: idade negativa conta zero


def _tokens(texto):
    """Palavras do comando; aspas que não fecham viram separação por espaço."""
    try:
        return shlex.split(texto)
    except ValueError:
        return texto.split()


def _um_involucro(argv):
    """O comando dentro de um invólucro, ou None se argv não tem invólucro. Cada passo encurta argv."""
    if len(argv) >= 5 and os.path.basename(argv[0]) in ("sh", "bash") and argv[1] == "-c" and argv[3] == "sh" \
            and '"$@"' in argv[2]:
        return argv[5:]  # a casca do vaga.py e do folha.py fundo: `sh -c '…"$@"…' sh <rc> <cmd>`
    prog = [os.path.basename(a) for a in argv[:3]]
    if "--" in argv and ("vaga.py" in prog or ("folha.py" in prog and "fundo" in argv[:3])):
        return argv[argv.index("--") + 1:]  # `vaga.py … -- <cmd>` e `folha.py fundo … -- <cmd>`
    if argv and os.path.basename(argv[0]) == "timeout":
        i = 1
        while i < len(argv) and argv[i].startswith("-"):
            i += 2 if argv[i] in ("-k", "-s") else 1  # -k N e -s S levam valor
        return argv[i + 1:]  # `timeout [opções] N <cmd>`: sai a duração N também
    return None


def desembrulha(argv):
    """O comando que o invólucro roda (B-14, T-20261225 detalhe 6). Repete até não mudar; cada passo encurta argv."""
    argv = list(argv)
    dentro = _um_involucro(argv)
    while dentro is not None:
        argv = dentro
        dentro = _um_involucro(argv)
    return argv


def _comando_inteiro(argv):
    """O comando como foi escrito: o texto do `bash -c` sem o invólucro (B-14), ou os argumentos juntos."""
    if len(argv) >= 3 and os.path.basename(argv[0]) in ("bash", "sh") and argv[1] == "-c":
        achado = re.search(r"eval '(.*)'(?: < /dev/null)? && pwd -P", argv[2], re.S)  # com e sem `< /dev/null` (B-14)
        if not achado:
            return argv[2]
        texto = achado.group(1).replace("'\"'\"'", "'")
        toks = _tokens(texto)
        des = desembrulha(toks)  # o `folha.py fundo` ou o `vaga.py` dentro do eval sai também
        return " ".join(des) if len(des) < len(toks) else texto
    return " ".join(argv)


def _segmentos(cmd):
    """Os trechos que podem ser o comando (B-7): `$(...)` e crase saem (são valor), `<` e `>` cortam o resto (heredoc
    e redirecionamento) e `;`, `|`, `&`, `&&` e `||` separam os segmentos."""
    cmd = re.sub(r"\$\((?:[^()]|\([^()]*\))*\)|`[^`]*`", " ", cmd)
    cmd = re.split(r"\s*\d*[<>]", cmd, maxsplit=1)[0]  # o número do descritor (`2>&1`) sai com o redirecionamento
    return re.split(r"\|\||&&|[|;&]", cmd)


def _comandos(segmentos):
    """Tokens (a partir do programa) de cada segmento que é comando: sem invólucro, atribuição, opção nem duração do
    `timeout` antes dele (B-9). Segmento de preparo (cd, source, export) não conta."""
    for seg in segmentos:
        toks, i = _tokens(seg), 0
        while i < len(toks) and (os.path.basename(toks[i]) in INVOLUCROS or ATRIB.match(toks[i])
                                 or toks[i].startswith("-")
                                 or (i and os.path.basename(toks[i - 1]) == "timeout" and NUMERO.fullmatch(toks[i]))):
            i += 1  # invólucro, atribuição NOME=valor, opção e duração do timeout antes do comando (B-9)
        if i >= len(toks) or os.path.basename(toks[i]) in PREPARO:  # preparo (cd, source, export): outro segmento
            continue
        yield toks[i:]


def _primeiro_comando(segmentos):
    """Tokens do primeiro segmento que é comando (B-9); None se nenhum segmento é comando."""
    return next(_comandos(segmentos), None)


def _mostra(segmentos):
    """Programa, subcomando da lista e arquivos do primeiro segmento que é comando (B-7, B-9). A opção sai com o seu
    valor (B-7). O que não é programa, subcomando ou arquivo não sai: a lista é do que fica, não do que some."""
    toks = _primeiro_comando(segmentos)
    if toks is None:
        return ""
    if len(toks) > 1 and os.path.basename(toks[0]).startswith("python") and os.path.basename(toks[1]) in TESTES:
        toks = toks[1:]  # `python .../bin/pytest` é o pytest: "python" não diz o que cortar (T-20261230)
    prog = os.path.basename(toks[0])
    if not PROGRAMA.fullmatch(prog):
        return "(comando)"  # o que não tem cara de programa não se mostra (B-7)
    saida, args, j = [prog], toks[1:], 0
    while j < len(args):
        a = args[j]
        if a.startswith("-"):
            prox = args[j + 1] if j + 1 < len(args) else None
            # o valor sai com a opção, salvo subcomando ou arquivo (`-m pytest`, `-q tests/a.py`): tradeoff da B-7
            if "=" not in a and prox is not None and not prox.startswith("-") \
                    and prox not in SUBCOMANDOS and not ARQUIVO.fullmatch(prox):
                j += 1
        elif a in SUBCOMANDOS or ARQUIVO.fullmatch(a):
            saida.append(a)
        j += 1
    return " ".join(saida)


def texto_do_comando(argv):
    """O comando como aparece na ordem: programa, subcomando da lista e nomes de arquivo. Sem valor de opção, endereço,
    senha, atribuição, nem o que vem depois de `<`, `>`, `|`, `;`, `&` (R-16, B-7, B-9). Até 200 letras (R-11)."""
    return _mostra(_segmentos(_comando_inteiro(desembrulha(argv))))[:COMANDO_MAX]


def eh_teste(argv):
    """O comando inteiro roda teste (R-14): vitest, playwright, pytest, unittest ou um test_*.py. Programa de agente ou
    de leitura não é teste, mesmo que cite um (B-5)."""
    prog = texto_do_comando(argv).split(" ", 1)[0]
    if prog in AGENTES + LEITURA:
        return False
    return any(os.path.basename(p) in TESTES or TESTE_ARQ.fullmatch(os.path.basename(p))
               for p in _tokens(_comando_inteiro(desembrulha(argv))))


def inteiro_do_ambiente(nome, padrao):
    """Inteiro de segundos na variável `nome`; vazia ou ausente é o padrão; o que não é inteiro avisa e usa o padrão."""
    try:
        return int(os.environ.get(nome) or padrao)
    except ValueError:
        aviso(f"{nome} não é inteiro: usando {padrao} s")
        return padrao


def teste_s():
    """FABRICA_VIGIA_TESTE_S: segundos, inteiro, a partir dos quais um teste é julgado; padrão 120 (B-4)."""
    return inteiro_do_ambiente("FABRICA_VIGIA_TESTE_S", TESTE_S)


def comando_da_sessao(sessao):
    """(comando, idade em s, é teste, pid, cru) do que roda agora na sessão, ou None sem comando (R-11, B-7, R-14).
    `cru` é o comando como foi escrito, de onde a contagem de testes lê o trecho que roda (B-1..B-3).
    Com teste rodando, o teste mais antigo (T-20261225, detalhe 4); senão, o comando mais antigo."""
    fora = pais_deste_processo()
    achados = []
    for pid, argv in processos_da_sessao(sessao):
        if pid in fora or not vivo_pid(pid):
            continue
        partes = [a.decode(errors="replace") for a in argv if a]
        cmd, idade = texto_do_comando(partes), idade_do_processo(pid)
        if cmd and idade is not None:
            achados.append((idade, cmd, eh_teste(partes), pid, _comando_inteiro(desembrulha(partes))))
    if not achados:
        return None
    testes = [a for a in achados if a[2]]
    idade, cmd, teste, pid, cru = max(testes or achados, key=lambda a: a[0])
    return cmd, idade, teste, pid, cru


def le_linha(texto):
    """Uma linha de transcript como dict; {} se não se lê (linha pela metade é de quem ainda escreve)."""
    try:
        d = json.loads(texto)
    except ValueError:
        return {}
    return d if isinstance(d, dict) else {}


HANDBACK = "SubagentHandback"  # ferramenta que devolve o WORKER ao SUPERVISOR: o resultado dela fecha a etapa (B-5)
FECHO_STOP = ("end_turn", "stop_sequence")  # stop_reason de quem terminou o turno


def textos_do_conteudo(conteudo):
    """Os textos de um `content` de transcript: string, ou lista de blocos com `text`."""
    if isinstance(conteudo, str):
        return [conteudo]
    if isinstance(conteudo, list):
        return [b["text"] for b in conteudo if isinstance(b, dict) and isinstance(b.get("text"), str)]
    return []


def viva_e_inicio(linhas):
    """Forma real de transcript de subagente, medida em 462 transcripts (B-5, item 8 da spec): só contam as linhas com
    `message.role` user ou assistant. Fecha quando a linha que conta é assistant com stop_reason end_turn ou
    stop_sequence, user com tool_result da ferramenta SubagentHandback, ou user com texto "[Request interrupted".
    Devolve (viva, linha de início): a etapa começa na primeira linha depois do último fechamento (retomada conta a
    partir do retomar); sem fechamento, na primeira linha. Viva = a última linha que conta não fecha."""
    conta = []
    for d in (le_linha(l) for l in linhas):
        msg = d.get("message")
        if isinstance(msg, dict) and msg.get("role") in ("user", "assistant"):
            conta.append((d, msg))
    if not conta:  # nenhuma linha conta, então nada fechou: começa na primeira linha do arquivo (sem fechamento antes)
        return True, (le_linha(linhas[0]) if linhas else {})
    devolucoes = set()  # ids (texto) dos tool_use SubagentHandback já vistos
    fecha = []
    for _, msg in conta:
        blocos = [b for b in msg["content"] if isinstance(b, dict)] if isinstance(msg.get("content"), list) else []
        if msg["role"] == "assistant":
            devolucoes |= {b["id"] for b in blocos if b.get("type") == "tool_use" and b.get("name") == HANDBACK
                           and isinstance(b.get("id"), str)}
            fecha.append(msg.get("stop_reason") in FECHO_STOP)
        else:
            devolvido = any(b.get("type") == "tool_result" and isinstance(b.get("tool_use_id"), str)
                            and b["tool_use_id"] in devolucoes for b in blocos)
            interrompido = any(t.startswith("[Request interrupted") for t in textos_do_conteudo(msg.get("content")))
            fecha.append(devolvido or interrompido)
    ultimo = max((i for i, f in enumerate(fecha) if f), default=None)
    inicio = 0 if ultimo is None else ultimo + 1
    return not fecha[-1], (conta[inicio][0] if inicio < len(conta) else None)


def agentes_rodando(sessao, agora):
    """[(caminho, agentType, desde em s)] dos WORKERS da ferramenta Agent que ainda rodam (B-5): a etapa viva não
    fechou (viva_e_inicio) e o arquivo teve escrita há menos de 30 min. Parado há 30 min nem se abre; sem leitura,
    não entra."""
    achados = []
    for arq in sorted(Path.home().glob(f".claude/projects/*/{sessao}/subagents/agent-*.jsonl")):
        try:
            if agora - arq.stat().st_mtime >= AGENTE_PARADO_S:  # centenas de MB: o mtime vem antes da leitura
                continue
            linhas = [l for l in arq.read_text(errors="replace").splitlines() if l.strip()]
        except OSError:
            continue
        viva, inicio = viva_e_inicio(linhas)
        if not viva:
            continue
        hora = ordens.hora_transcript(inicio.get("timestamp"))
        if hora is None:
            continue
        meta = le_json(arq.parent / (arq.name[: -len(".jsonl")] + ".meta.json")) or {}
        tipo = meta.get("agentType") if isinstance(meta, dict) else None
        achados.append((str(arq), tipo if isinstance(tipo, str) else "(sem tipo)", hora.timestamp()))
    return achados


def nome_do_tipo(tipo):
    """O nome em português do tipo na tabela; sem ele (ou sem tabela), o próprio id (B-3)."""
    try:
        for t in tipos.carregar()["tipos"]:
            if t.get("id") == tipo and isinstance(t.get("nome"), dict) and t["nome"].get("pt"):
                return t["nome"]["pt"]
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return tipo


def previsto_da_folha(folhas, folha):
    """Minutos da estimativa da folha da etapa. O registro traz T-AAAAMMDD-slug; o estado da folha traz o slug (B-2)."""
    slug = re.sub(r"^T-\d{8}-", "", folha or "")
    for _, nome, e in folhas:  # o estado da folha pode levar o slug ou o nome com a data (T-AAAAMMDD-slug), como o registro
        valor = e.get("estimate_min")
        if nome in (slug, folha) and desempenho.numero_valido(valor) and valor > 0:
            return valor
    return None


def distribuicao(tipo):
    """Segundos das etapas já terminadas deste tipo, de etapas.jsonl, a partir do piso ETAPA_MIN_S (B-1, B-2). Linha
    quebrada, de outro tipo, com `s` que não é número finito ≥ 0, ou abaixo do piso, não entra (B-5). A linha fica no
    arquivo: só a leitura a ignora."""
    piso = inteiro_do_ambiente("FABRICA_VIGIA_ETAPA_MIN_S", ETAPA_MIN_S)
    try:
        linhas = registros.historico().read_text(errors="replace").splitlines()
    except OSError:
        return []
    valores = []
    for linha in linhas:
        try:
            d = json.loads(linha)
        except (ValueError, RecursionError):  # linha quebrada: pulada
            continue
        if not isinstance(d, dict) or d.get("tipo") != tipo:
            continue
        s = d.get("s")
        if type(s) in (int, float) and math.isfinite(s) and s >= 0 and s >= piso:
            valores.append(s)
    return valores


def previsto_do_tipo(tipo):
    """(minutos, pontos) do previsto do tipo: os pontos dele na tabela e o previsto da régua da /factory para eles (B-2).
    None se o tipo não está na tabela, ou se a tabela ou a régua não se leem (B-3)."""
    try:
        achados = [t for t in tipos.carregar()["tipos"] if isinstance(t, dict) and t.get("id") == tipo]
        pontos = achados[0].get("pontos") if achados else None
        if type(pontos) is not int:  # bool e outros tipos não são pontos
            return None
        return desempenho.regua()[pontos]["previsto"], pontos
    except (OSError, ValueError, KeyError, TypeError, desempenho.Falha):
        return None


def tipo_do_worker(especialista):
    """O tipo da tabela para o WORKER da ferramenta Agent, pelo especialista; `agente` se a tabela não o identifica ou
    não se lê (B-1)."""
    try:
        return tipos.classifica(tipos.carregar(), "etapa", ["worker"], especialista, []) or "agente"
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return "agente"


def referencia(tipo, previsto_min):
    """(referência em s, de onde veio, distribuição): a mediana do tipo com 5 casos ou mais (B-2). Senão, o menor entre o
    previsto do tipo na tabela e o da folha, com a origem dele; empate fica com a folha. Sem os dois, None: não cobra (B-3)."""
    dist = distribuicao(tipo)
    if len(dist) >= ETAPA_MIN_CASOS:
        return statistics.median(dist), f"mediana de {len(dist)} casos", dist
    do_tipo = previsto_do_tipo(tipo)
    if previsto_min is not None and (do_tipo is None or previsto_min <= do_tipo[0]):
        return previsto_min * 60, "estimativa da folha", dist
    if do_tipo is not None:
        minutos, pontos = do_tipo
        return minutos * 60, f"tabela de tipos, {pontos} {'ponto' if pontos == 1 else 'pontos'}", dist
    return None, None, dist


def tipos_sem_ajuda():
    """Tipos com SEM_AJUDA_MIN respostas ou mais em casos.jsonl e nenhuma `ajudou` (B-1, B-3). Lido uma vez por chamada de
    etapas_vivas. Resposta cujo caso não existe, ou caso sem tipo de texto, não conta; linha quebrada é pulada por linhas_casos."""
    linhas = ordens.linhas_casos()
    tipo_do_caso = {str(l["id"]): l["tipo"] for l in linhas
                    if "resposta_de" not in l and l.get("id") is not None and isinstance(l.get("tipo"), str)}
    efeitos = {}
    for l in linhas:
        if l.get("resposta_de") is not None and str(l["resposta_de"]) in tipo_do_caso:
            efeitos.setdefault(tipo_do_caso[str(l["resposta_de"])], []).append(l.get("efeito"))
    return {t for t, e in efeitos.items() if len(e) >= SEM_AJUDA_MIN and "ajudou" not in e}


def limite_da_etapa(v, sem_ajuda):
    """Segundos a partir dos quais a etapa é cobrada (B-1, B-2): 1,25 x a referência. Tipo sem ajuda: o maior entre isso e
    o p90 (com ETAPA_P10 casos ou mais) ou entre isso e ETAPA_DURA_S. Só é chamada com referência."""
    limite = ETAPA_FATOR * v["ref"]
    if not sem_ajuda:
        return limite
    if len(v["dist"]) >= ETAPA_P10:
        return max(limite, quantis(v["dist"])[0])
    return max(limite, ETAPA_DURA_S)


def etapas_vivas(sessao, regs, comando, folhas, agora):
    """As etapas vivas da sessão (B-5): registros de agora (sem fila), o teste solto e o WORKER da ferramenta Agent.
    Cada uma com o tipo, quem roda, o tempo gasto `s`, a referência `ref` e se passou dela (`vencida`, B-2)."""
    vivas = []
    for d in regs:
        etapa, desde = d.get("etapa"), quando(d.get("desde"))
        if d.get("supervisor") != sessao or etapa in (None, "fila") or desde is None:
            continue
        quem = "SUPERVISOR" if etapa in ("conferindo", "entregando") else f"WORKER {d.get('worker') or '(sem worker)'}"
        vivas.append({"chave": f"{d.get('pid')}|{etapa}|{d.get('desde')}", "origem": "registro", "etapa": etapa,
                      "tipo": registros.tipo_de(d), "quem": quem, "folha": d.get("folha"), "desde": desde,
                      "previsto": previsto_da_folha(folhas, d.get("folha"))})
    if comando is not None and comando[2] and not any(
            d.get("supervisor") == sessao and d.get("etapa") in ETAPAS_TESTE for d in regs):
        cmd, idade, _, pid, _ = comando  # teste solto: sem registro de testando ou conferindo (B-5)
        vivas.append({"chave": f"solto|{pid}", "origem": "solto", "etapa": "testando",
                      "tipo": "rodada-testes-tela" if "playwright" in cmd else "rodada-testes-unidade",
                      "quem": "SUPERVISOR", "folha": None, "desde": agora - idade, "previsto": None})
    for caminho, especialista, desde in agentes_rodando(sessao, agora):
        vivas.append({"chave": caminho, "origem": "agente", "etapa": "agente", "tipo": tipo_do_worker(especialista),
                      "quem": f"WORKER {especialista}", "folha": None, "desde": desde, "previsto": None})
    cobra = inteiro_do_ambiente("FABRICA_VIGIA_ETAPA_COBRA_S", ETAPA_COBRA_S)
    sem_ajuda = tipos_sem_ajuda()  # B-1, B-3: lido uma vez por chamada
    for v in vivas:
        v["s"] = max(0.0, agora - v["desde"])  # relógio que volta: `desde` no futuro conta zero
        v["ref"], v["origem_ref"], v["dist"] = referencia(v["tipo"], v["previsto"])
        v["nome"] = nome_do_tipo(v["tipo"])
        v["vencida"] = v["ref"] is not None and v["s"] > limite_da_etapa(v, v["tipo"] in sem_ajuda) \
            and v["s"] >= cobra  # B-1, B-2
    return vivas


def anota_vistas(mem, sessao, vivas, agora):
    """Teste solto e WORKER da ferramenta Agent que sumiram entram em etapas.jsonl com a duração vista (B-5). Vale só
    para a sessão medida nesta volta: fonte que falha não é sinal que sumiu. O registro de agora grava a si mesmo."""
    vistas = mem.setdefault("vistas", {})
    atuais = {v["chave"]: v for v in vivas if v["origem"] != "registro"}
    for chave in [c for c, d in vistas.items() if isinstance(d, dict) and d.get("sessao") == sessao]:
        if chave not in atuais:
            d = vistas.pop(chave)
            registros.anota({"tipo": d.get("tipo"), "etapa": d.get("etapa"), "s": d.get("s"), "desde": d.get("desde"),
                             "fim": iso_s(agora), "folha": None, "projeto": None})
    for chave, v in atuais.items():
        vistas[chave] = {"sessao": sessao, "tipo": v["tipo"], "etapa": v["etapa"], "s": int(v["s"]),
                         "desde": iso_s(v["desde"])}


def quantis(dist):
    """(p90, p99) da distribuição, com o método inclusive do statistics (B-3)."""
    q = statistics.quantiles(dist, n=100, method="inclusive")
    return q[89], q[98]


def classe_da_etapa(v):
    """'Passou do p99', 'Passou do p90' ou 'Acima da mediana' (B-3); None sem referência de mediana (folha)."""
    if not str(v["origem_ref"]).startswith("mediana"):
        return None
    if len(v["dist"]) >= ETAPA_P10:
        p90, p99 = quantis(v["dist"])
        if v["s"] > p99:
            return "Passou do p99"
        if v["s"] > p90:
            return "Passou do p90"
    return "Acima da mediana"


def tempo_da_etapa(segundos):
    """Tempo de etapa: `N s` abaixo de 2 min, `N min` dali para cima (B-2)."""
    return f"{int(segundos)} s" if segundos < ETAPA_COBRA_S else f"{int(segundos // 60)} min"


def do_tipo(dist):
    """A linha `Do tipo:` da etapa: p90 e p99 com 10 casos ou mais; mediana, maior e casos com menos (B-3).
    Se algum valor é menor que 2 min, todos saem em segundos; senão, em minutos (B-2)."""
    if len(dist) >= ETAPA_P10:
        p90, p99 = quantis(dist)
        pares = [("mediana", statistics.median(dist)), ("p90", p90), ("p99", p99)]
    else:
        pares = [("mediana", statistics.median(dist)), ("maior", max(dist))]
    if any(v < ETAPA_COBRA_S for _, v in pares):
        partes = [f"{nome} {int(v)} s" for nome, v in pares]
    else:
        partes = [f"{nome} {int(v // 60)}" for nome, v in pares]
    return f"Do tipo: {', '.join(partes)}, {len(dist)} casos."


def _le_arquivo(rel, pastas):
    """Texto do arquivo `rel` na primeira pasta onde se lê (B-4: a do comando, senão a da folha); None se em nenhuma."""
    for pasta in pastas:
        try:
            return (Path(pasta) / rel).read_text(errors="replace")
        except OSError:
            continue
    return None


def _json_do_projeto(pastas):
    """package.json do projeto (B-1: o script que `npm`, `pnpm` ou `yarn` roda); None se não se lê."""
    texto = _le_arquivo("package.json", pastas)
    try:
        return json.loads(texto) if texto is not None else None
    except ValueError:
        return None


def _roteiro_do_gerenciador(toks, pacote):
    """Tokens do script do package.json que `npm run X`, `npm X`, `pnpm` ou `yarn` rodam, com o que vem depois do nome;
    None se o script não existe."""
    resto = toks[2:] if toks[1:2] == ["run"] else toks[1:]
    scripts = pacote.get("scripts") if isinstance(pacote, dict) else None
    if not resto or not isinstance(scripts, dict) or not isinstance(scripts.get(resto[0]), str):
        return None
    return _tokens(scripts[resto[0]]) + [a for a in resto[1:] if a != "--"]


def _plano_do_teste(toks, pastas):
    """(ferramenta, argumentos) do trecho que roda o teste (B-1). Ferramenta None: o comando não é uma das de teste, e os
    argumentos são os dele. (None, None): comando de agente ou de leitura, ou gerenciador sem script: sem contagem (B-5)."""
    if not toks:
        return None, []
    if os.path.basename(toks[0]) in GERENCIADORES:
        toks = _roteiro_do_gerenciador(toks, _json_do_projeto(pastas)) or []
        if not toks or os.path.basename(toks[0]) in GERENCIADORES:  # script que chama outro gerenciador: não se segue
            return None, None
    if os.path.basename(toks[0]) in AGENTES + LEITURA:
        return None, None
    for i, t in enumerate(toks):  # `npx playwright test`, `flock <arq> npx playwright test`: a ferramenta acha-se em qualquer posição
        if os.path.basename(t) in TESTES:
            return os.path.basename(t), toks[i + 1:]
    return None, toks[1:]


def _caminho(a, pastas):
    """Caminho nomeado (B-2): tem extensão de arquivo de código, ou é pasta que existe. `tests/e2e/lo` é pedaço, não caminho."""
    return bool(ARQUIVO.fullmatch(a)) or any(os.path.isdir(os.path.join(p, a)) for p in pastas)


def _nao_e_teste(a, pastas, padrao):
    """Arquivo que existe e não tem nome de teste (config, helper): não é teste nem filtro (B-2)."""
    return any(os.path.isfile(os.path.join(p, a)) for p in pastas) and not padrao.search(os.path.basename(a))


def _caminhos_e_filtro(args, pastas, ferramenta):
    """(caminhos, filtro) dos argumentos do comando de teste (B-2, B-3). Filtro: opção de filtro (`-g d` leva o valor) ou
    argumento solto que não é caminho nem subcomando. Opção comum leva o valor só se ele não é caminho; opção de
    OPCAO_VALOR sempre leva o valor."""
    caminhos, filtro, j, padrao = [], False, 0, _padrao(ferramenta)
    while j < len(args):
        a = args[j]
        prox = args[j + 1] if j + 1 < len(args) else None
        nome = a.split("=", 1)[0]
        if nome in FILTRO_VALOR or nome in FILTRO_SEM_VALOR:
            filtro = True
            if nome in FILTRO_VALOR and "=" not in a and prox is not None:
                j += 1
        elif a.startswith("-"):
            if nome in OPCAO_VALOR:  # `-c playwright.config.ts`: o valor não vira teste (B-2)
                if "=" not in a and prox is not None:
                    j += 1
            elif "=" not in a and prox is not None and not prox.startswith("-") and prox not in SUBCOMANDOS \
                    and not _caminho(prox, pastas):
                j += 1  # valor da opção comum (`--workers 1`), tradeoff da B-7
        elif a in SUBCOMANDOS or NUMERO.fullmatch(a):  # número solto é duração (`sleep 600`), não filtro: tradeoff da B-3
            pass
        elif _caminho(a, pastas):
            if not _nao_e_teste(a, pastas, padrao):
                caminhos.append(a)
        else:
            filtro = True  # argumento solto: o comando roda parte (B-3)
        j += 1
    return caminhos, filtro


def _padrao(ferramenta):
    """Nome de arquivo de teste da ferramenta; sem ferramenta conhecida, os dois padrões (B-2)."""
    if ferramenta in ("playwright", "vitest"):
        return JS_TESTE
    if ferramenta in ("pytest", "unittest"):
        return PY_TESTE
    return re.compile(f"{JS_TESTE.pattern}|{PY_TESTE.pattern}")


def _nomeia_teste(args, pastas):
    """Algum argumento é arquivo de teste pelo nome (B-1, composto): `set -o pipefail` e `echo inicio` não nomeiam."""
    padrao = _padrao(None)
    return any(_caminho(a, pastas) and padrao.search(os.path.basename(a)) for a in args)


def _arquivos_da_pasta(pasta, padrao, sem_e2e=False):
    """Caminhos completos dos arquivos de `pasta` que casam o padrão, sem pastas geradas nem escondidas (B-1). Caminho
    completo (não relativo) para a deduplicação por arquivo real. `sem_e2e`: a pasta `e2e` fica fora (vitest). None se
    passa do limite SUITE_ARQUIVOS_MAX: sem contagem, não parcial."""
    achados, vistos = [], 0
    for atual, pastas, nomes in os.walk(pasta):
        pastas[:] = [p for p in pastas if not (p.startswith(".") or p in GERADAS or (sem_e2e and p == "e2e"))]
        for nome in nomes:
            vistos += 1
            if vistos > SUITE_ARQUIVOS_MAX:
                return None
            if padrao.search(nome):
                achados.append(os.path.join(atual, nome))
    return sorted(achados)


def _pasta_de_testes_playwright(pastas):
    """testDir da config do playwright (B-1); sem ela, tests/e2e."""
    for nome in ("playwright.config.ts", "playwright.config.js", "playwright.config.mjs", "playwright.config.cjs"):
        texto = _le_arquivo(nome, pastas)
        if texto is not None:
            achado = PLAYWRIGHT_DIR.search(texto)
            return os.path.normpath(achado.group(1)) if achado else "tests/e2e"
    return "tests/e2e"


def _suite(ferramenta, pastas):
    """Arquivos da suíte inteira da ferramenta, a partir da pasta do comando (B-1). None se passa do limite."""
    base = pastas[0]
    if ferramenta == "playwright":
        return _arquivos_da_pasta(os.path.join(base, _pasta_de_testes_playwright(pastas)), JS_TESTE)
    if ferramenta == "vitest":
        return _arquivos_da_pasta(base, JS_TESTE, sem_e2e=True)
    return _arquivos_da_pasta(base, PY_TESTE)  # pytest e unittest


def _nomeados(caminho, ferramenta, pastas):
    """Arquivos de um caminho nomeado: o próprio arquivo, ou os de teste da pasta (B-2). Nem arquivo nem pasta: nenhum.
    None se a pasta passa do limite."""
    for p in pastas:
        alvo = os.path.join(p, caminho)
        if os.path.isdir(alvo):
            return _arquivos_da_pasta(alvo, _padrao(ferramenta))
        if os.path.isfile(alvo):
            return [alvo]
    return []


def _do_spec(t, v):
    """Os `tests.paths` do Task-Spec da folha (B-2; legado, teste A-3). O spec fica na pasta da folha."""
    raiz = t["folhas"][0][0] if t["folhas"] else None
    if raiz is None or not v["folha"]:
        return []
    spec = next((Path(raiz) / pasta / f"{v['folha']}.md" for pasta in ("cvg/tasks", "tasks")
                 if (Path(raiz) / pasta / f"{v['folha']}.md").is_file()), None)
    if spec is None:
        return []
    try:
        dados, erro = forma.frontmatter_de(spec.read_text(errors="replace"))
    except Exception:  # spec com YAML ruim não derruba a cutucada: conta só o que o comando roda
        dados, erro = None, "yaml"
    testes = dados.get("tests") if isinstance(dados, dict) and not erro else None
    paths = testes.get("paths") if isinstance(testes, dict) else None
    return [p for p in paths if isinstance(p, str)] if isinstance(paths, list) else []


def _checkout(pasta):
    """Pasta com `.git` (repositório ou arquivo de worktree), de `pasta` para cima; `pasta` se nenhuma tem (B-2)."""
    for atual in [Path(pasta), *Path(pasta).parents]:
        if (atual / ".git").exists():
            return str(atual)
    return pasta


def _do_spec_achado(rel, pastas):
    """Caminho do arquivo do Task-Spec: o primeiro das `pastas` onde ele existe, senão o da última (B-2)."""
    return next((os.path.join(p, rel) for p in pastas if os.path.isfile(os.path.join(p, rel))),
                os.path.join(pastas[-1], rel))


def testes_da_etapa(t, v):
    """(casos, arquivos, escopo) da rodada de teste. Escopo: `suite` (o comando roda a suíte inteira), `filtro` (roda
    parte: o número é teto) ou `nomeados` (só o que o comando nomeia). Arquivos do Task-Spec da folha entram sempre (B-2).
    Lê da pasta do comando (/proc/<pid>/cwd), senão da pasta da folha (B-4). Caso é `test(`, `it(` ou `def test_`.
    Sem arquivo lido: (None, None, None), nunca zero (B-6)."""
    comando = t["comando"]
    raiz = t["folhas"][0][0] if t["folhas"] else None
    cwd = _pasta_do_processo(comando[3]) if comando else None
    pastas = [p for p in dict.fromkeys([cwd, raiz]) if p and os.path.isdir(p)]
    if not pastas:
        return None, None, None
    # B-1 (composto): conta o primeiro trecho que roda teste; sem nenhum, o primeiro que nomeia arquivo de teste (o
    # `set -o pipefail` e o `echo` antes dele não contam); sem nem isso, o primeiro que é comando
    planos = [_plano_do_teste(toks, pastas) for toks in _comandos(_segmentos(comando[4]))] if comando else [(None, [])]
    ferramenta, args = (next((p for p in planos if p[0]), None)
                        or next((p for p in planos if p[1] is not None and _nomeia_teste(p[1], pastas)), None)
                        or next((p for p in planos if p[1] is not None), (None, None)))
    if args is None:  # não é teste: não há o que contar
        return None, None, None
    caminhos, filtro = _caminhos_e_filtro(args, pastas, ferramenta)
    arquivos = []
    if caminhos:
        for c in caminhos:
            achados = _nomeados(c, ferramenta, pastas)
            if achados is None:
                return None, None, None
            arquivos += achados
        escopo = "nomeados"
    elif ferramenta:
        arquivos = _suite(ferramenta, pastas)
        if arquivos is None:
            return None, None, None
        escopo = "suite"
    else:
        escopo = "nomeados"
    # o Task-Spec da folha lista caminhos da raiz do projeto: lido no checkout onde o comando roda, senão na pasta da
    # folha (B-2); o mesmo arquivo em duas formas conta uma vez (realpath)
    pastas_spec = [p for p in dict.fromkeys([_checkout(cwd) if cwd else None, raiz]) if p]
    especificados = [_do_spec_achado(rel, pastas_spec) for rel in _do_spec(t, v)]
    arquivos = list(dict.fromkeys(os.path.realpath(a) for a in arquivos + especificados))
    casos = lidos = 0
    for arq in arquivos:
        texto = _le_arquivo(arq, pastas)
        if texto is None:  # sumiu ou não se lê: não conta
            continue
        lidos += 1
        casos += len(CASO_TESTE.findall(texto))
    if not lidos:
        return None, None, None
    return casos, lidos, "filtro" if filtro else escopo


def frase_testes(casos, lidos, escopo):
    """O trecho `Testes:` da cutucada e a contagem da ordem (B-1, B-2, B-3): a suíte inteira, o que o comando nomeia, ou
    `até N` quando o comando roda parte (sem `a suíte inteira`)."""
    if escopo == "filtro":
        return f"até {casos} casos em {lidos} arquivos (o comando filtra)"
    if escopo == "suite":
        return f"a suíte inteira, {casos} casos em {lidos} arquivos"
    return f"{casos} casos em {lidos} arquivos"


def _pasta_do_processo(pid):
    """Pasta onde o processo roda (`/proc/<pid>/cwd`); None se não se lê (B-4: cai na pasta da folha)."""
    try:
        return os.readlink(f"/proc/{pid}/cwd")
    except (OSError, TypeError):
        return None


def agora_da_etapa(t):
    """O `Agora:` da cutucada: o comando da sessão, ou que nenhum roda (B-2)."""
    return agora_da_tarefa(t) if t["comando"] is not None else "Agora: nenhum comando rodando."


def texto_da_etapa(t, v):
    """A cutucada de uma etapa (B-3): quem, quanto, previsto e de onde; o tipo com mediana, p90 e p99 (ou maior, com
    menos de 10 casos); o que roda agora; em rodada de teste, casos e arquivos. Sem palavra proibida (A-5)."""
    linhas = [f"Etapa {v['etapa']} ({v['nome']}) da folha {v['folha'] or '(sem folha)'}, {v['quem']}: "
              f"{tempo_da_etapa(v['s'])}; previsto {tempo_da_etapa(v['ref'])} ({v['origem_ref']})."]
    if v["dist"]:
        classe = classe_da_etapa(v)
        linha = do_tipo(v["dist"])
        linhas.append(f"{linha} {classe}." if classe else linha)
    linhas.append(agora_da_etapa(t))
    if str(v["tipo"]).startswith("rodada-testes"):
        casos, lidos, escopo = testes_da_etapa(t, v)
        mudados = len(arquivos_da_tarefa(t))
        if lidos:
            linhas.append(f"Testes: {frase_testes(casos, lidos, escopo)}; {mudados} arquivos mudados.")
        else:  # B-6: sem arquivo de teste lido não há contagem; zero casos em zero arquivos seria inventar
            linhas.append(f"Testes: sem contagem (nenhum arquivo de teste lido); {mudados} arquivos mudados.")
    linhas.append("O que está rodando termina sozinho.")  # a cutucada não para nem mata nada (B-7)
    return "\n".join(linhas)


def textos_das_etapas(t, etapas, modelo, corte=False):
    """O texto das etapas cutucadas: os números primeiro, o corte do caminho curto (B-2) se for o caso, o texto do modelo
    depois (se limpo), a FIXA no fim (B-3, A-5)."""
    partes = [texto_da_etapa(t, v) for v in etapas]
    if corte:
        partes.append(CORTE_CURTO)
    modelo = (modelo or "").strip()
    if modelo and not any(p in modelo.lower() for p in PROIBIDAS):
        partes.append(modelo)
    partes.append(FIXA)
    return "\n\n".join(partes)


def ultima_atividade(t, regs, folhas, rod_por_folha):
    """Hora mais nova que conta como atividade da tarefa: assumiu, conversa, registros, folha, commit, vereditos, rodadas (B-5)."""
    marcos = [t["hora"], conversa_s(t["sessao"])]
    marcos += [quando(d.get("desde")) for d in regs if d.get("supervisor") == t["sessao"]]
    for (raiz, _, e), rod in zip(folhas, rod_por_folha):
        marcos += [quando(e.get("inicio")), quando(e.get("espera_fim")), commit_s(raiz)]
        marcos += [quando(v.get("t")) for v in (e.get("vereditos") or []) if isinstance(v, dict)]
        marcos += [r["mtime"] for r in rod]
    return max(m for m in marcos if m is not None)


def parado(t, trechos, folhas, regs, ultima, comando, agora):
    """2 min ou mais sem nada novo; pausado no Orca, esperando vaga com pid vivo ou em fila não conta (B-5, R-10).
    Registro vivo da conversa em etapa escrevendo, testando, conferindo ou entregando: laço em curso, não parado (B-4).
    Comando vivo na sessão ou nos executores dela não é parado (R-14, B-3, B-10)."""
    if trechos and trechos[-1][1] == agora:  # a última pausa segue até agora
        return False
    if comando is not None:  # `comando_da_sessao`: a mesma leitura de /proc, sem varredura nova
        return False
    if any(isinstance(e.get("esperando"), dict) and vivo_pid(e["esperando"].get("pid")) for _, _, e in folhas):
        return False
    if fila_da_sessao(t["sessao"]):
        return False
    etapas_em_curso = ("escrevendo", "testando", "conferindo", "entregando")  # regs já vem só com os vivos (B-4)
    if any(d.get("supervisor") == t["sessao"] and d.get("etapa") in etapas_em_curso for d in regs):
        return False
    return agora - ultima >= PARADO_S  # relógio que volta: idade negativa conta zero


def nao_lida(n, dona, motivo, previsto_s=None, motor=None):
    """A linha do `mede` de uma tarefa que não se lê: sem destino, sem sinal e sem ordem."""
    return {"tarefa": n, "sessao": None, "dona": dona, "sinais": [], "previsto_s": previsto_s, "gasto_s": None,
            "papel": "supervisor", "motor": motor, "parado_s": None, "estado": "não lido", "motivo": motivo}


def fora_da_medicao(agora, vistas, parar=lambda: False):
    """Linhas `não lido` dos itens em andamento no Orca que a medição não trouxe (B-2). O item que já está em `vistas`
    (mesmo número) não se repete (B-4). Listagem que falha vai ao diagnóstico: a cobertura não é completa (B-5)."""
    itens, falhas = inventario_orca(parar)
    for falha in falhas:
        aviso(f"inventário do Orca incompleto: {falha}; a medição segue pelos fatos Factory em "
              f"{desempenho.pasta() / 'desempenho.jsonl'}")
    vistas = {str(n) for n in vistas}
    faltam = [n for n in itens if str(n) not in vistas]
    if not faltam:
        return []
    quem, _ = quem_e_previsto()
    da_sessao = tarefa_por_sessao(agora, quem)
    quem = {str(n): d for n, d in quem.items()}
    linhas = []
    for n in faltam:
        d = quem.get(str(n))
        if d is None:
            motivo = "sem fato estimativa/assume da Factory para o item"
        elif agora - d["hora"] > JANELA_FATO_S:
            motivo = "sem fato elegível: o estimativa/assume mais novo tem mais de 48 h"
        elif d["sessao"] is not None and str(da_sessao.get(d["sessao"])) != str(n):
            motivo = "sem vínculo elegível: o supervisor do fato já está em outra tarefa"
        else:
            motivo = "sem leitura do item no Orca: histórico insuficiente para validar identidade e destino"
        linhas.append(nao_lida(n, itens[n], motivo))
    return linhas


def curto_da_tarefa(n):
    """A tarefa tem caminho.json de caminho curto (caminho_curto.py decide)? Sem registro, não é curta (B-2, legado)."""
    dados = desempenho.registro_do_caminho(desempenho.pasta_das_specs() / str(n))
    return isinstance(dados, dict) and dados.get("caminho") == "curto"


def medicao(agora, mem, nao_lidas=None):
    """[{tarefa, sessao, dona, sinais, fatos}] das tarefas em andamento. Sem modelo e sem ordem.
    Tarefa sem destino seguro fica fora dessa lista e entra em `nao_lidas`, se dada, com o motivo.
    `fatos` diz o número ou a hora de cada sinal (R-13): é o que a memória compara para ver se o fato mudou para mais."""
    regs = registros_vivos()
    nascidos = nascimentos_lidos()  # papel e motor de cada sessão (B-1): o registro do próprio SUPERVISOR
    saida = []
    for t in em_andamento(agora):
        n, sessao = t["tarefa"], t["sessao"]
        if sessao is None:
            SEM_DESTINO.append((n, t["motivo"]))
            if nao_lidas is not None:
                nao_lidas.append(nao_lida(n, t["dona"], t["motivo"], t["previsto_s"], t["motor"]))
            continue
        nascido = next((d for d in nascidos if d.get("sessao") == sessao and isinstance(d.get("papel"), str)), {})
        executores = executores_codex(nascidos, sessao)
        trechos = desempenho.pausas(n, agora)
        if trechos is None:  # Orca não deu o histórico: sem sinal (B-12)
            aviso(f"Orca não deu o histórico da tarefa {n}: sem sinal dela")
            motivo = "histórico Orca insuficiente para validar identidade e destino"  # B-3: aparece como não lido
            SEM_DESTINO.append((n, motivo))
            if nao_lidas is not None:
                nao_lidas.append(nao_lida(n, t["dona"], motivo, t["previsto_s"], t["motor"]))
            continue
        folhas = folhas_da_sessao(sessao)
        rod_por_folha = [rodadas(raiz, slug) for raiz, slug, _ in folhas]
        mesma = mesma_da_sessao(mem, sessao, folhas, rod_por_folha)  # [(hora, família)] com a mesma falha (B-1)
        repetido = teste_repetido(mem, sessao, regs)
        gasto = gasto_da_tarefa(t, trechos, folhas, agora)
        ultima = ultima_atividade(t, regs, folhas, rod_por_folha)
        comando = comando_da_sessao(sessao)  # (texto, idade em s, é teste, pid) ou None: o que roda agora (R-11, R-14)
        vivas = etapas_vivas(sessao, regs, comando, folhas, agora)
        anota_vistas(mem, sessao, vivas, agora)  # teste solto e WORKER que sumiram vão ao histórico (B-5)
        curto = curto_da_tarefa(n)  # B-2: no curto, a rodada de telas entra já na primeira medição (sem piso nem previsto)
        vencidas = [v for v in vivas if v["vencida"] or (curto and v["tipo"] == "rodada-testes-tela")]
        fatos = {}  # sinal -> fato: tempo é a etapa vencida (B-2), teste-repetido a contagem, mesma-falha a rodada
        if vencidas:  # o tempo cobra a etapa, nunca a tarefa inteira (B-1)
            fatos["tempo"] = max(int(v["s"]) for v in vencidas)
        if repetido >= PARES_TESTE:
            fatos["teste-repetido"] = repetido
        ciclos = ciclos_da_tarefa(folhas, trechos, agora)  # B-2: folha que passou do previsto (1x) ou do dobro (2x)
        if ciclos:
            fatos["ciclo"] = max(int(c["gasto_s"]) for c in ciclos)
        if mesma:
            fatos["mesma-falha"] = max(m for m, _ in mesma)
        if not executores and parado(t, trechos, folhas, regs, ultima, comando, agora):
            fatos["parado"] = ultima
        todas = [r for rods in rod_por_folha for r in rods]
        saida.append({"tarefa": n, "sessao": sessao, "dona": t["dona"], "sinais": [s for s in SINAIS if s in fatos],
                      "fatos": fatos, "inicio": t["hora"], "previsto_s": t["previsto_s"], "gasto_s": gasto,
                      "papel": nascido.get("papel"), "motor": nascido.get("motor"),
                      "parado_s": max(0, int(agora - ultima)),  # B-1: há quanto tempo nada novo na sessão (conversa, commit)
                      "vencidas": vencidas, "ciclos": ciclos,
                      "mesma_familia": max(mesma)[1] if mesma else None,
                      "repetido": comando_repetido(mem, sessao) if "teste-repetido" in fatos else None,
                      "falhas": nomes_da_falha(mem, sessao, max(mesma)[1]) if mesma else [],
                      "ociosos": workers_ociosos(vivas, agora),
                      "folhas": [(raiz, slug) for raiz, slug, _ in folhas], "comando": comando,
                      "desde": ultima,  # HH:MM do texto sem comando (B-2)
                      "executores": executores,
                      "registro": any(d.get("supervisor") == sessao for d in regs),  # B-12
                      "fechamento": fechamento_da_sessao(sessao, regs),  # B-2: nenhuma ordem enquanto ele roda
                      "log": max(todas, key=lambda r: r["mtime"])["log"] if todas else None})
    return saida


def chamada(cmd, entrada, parar):
    """stdout da chamada opcional (parte 2); None se ela falhar. Desligou se o painel desligou."""
    try:
        argv = shlex.split(cmd)
    except ValueError as e:
        aviso(f"chamada {cmd!r} não rodou ({e}): texto fixo")
        return None
    saida, erro = executa(argv, entrada, parar, CHAMADA_MAX_S)
    if erro:
        aviso(f"chamada {cmd!r}: {erro}: texto fixo")
        return None
    return saida


def agora_da_tarefa(t):
    """'Agora: <comando> há <z> min.' ou 'Agora: ninguém está trabalhando nela desde <hora>.' (R-11, B-2)."""
    if t["comando"] is not None:
        cmd, idade = t["comando"][:2]
        return f"Agora: {cmd} há {int(idade // 60)} min."
    desde = datetime.fromtimestamp(t["desde"], fuso()).strftime("%H:%M")  # HH:MM de São Paulo (B-2)
    return f"Agora: ninguém está trabalhando nela desde {desde}."


def texto_fixo(t):
    """A ordem sem o modelo: tarefa, tempo usado (e previsto, se houver), o que roda agora e o fecho (R-11, B-1, B-3)."""
    previsto = f" dos {int(t['previsto_s'] // 60)} previstos" if t["previsto_s"] is not None else ""
    return f"A tarefa {t['tarefa']} usou {int(t['gasto_s'] // 60)} min{previsto}. {agora_da_tarefa(t)} {FECHO}"


def ordem_da_tarefa(t, modelo):
    """Texto da ordem: o do modelo com o 'Agora:' na frente (B-5), ou o texto fixo se veio vazio ou com palavra proibida (A-5, B-4)."""
    modelo = (modelo or "").strip()
    if not modelo or any(p in modelo.lower() for p in PROIBIDAS):
        return texto_fixo(t)
    return f"{agora_da_tarefa(t)}\n\n{modelo}"


def registra(linha):
    """Uma linha por chamada ao modelo em chamadas.jsonl (B-3)."""
    base().mkdir(parents=True, exist_ok=True)
    with (base() / "chamadas.jsonl").open("a") as f:
        f.write(json.dumps(linha, ensure_ascii=False) + "\n")


def head_das_raizes(folhas):
    """HEAD de cada raiz da sessão: commit novo muda o passo (R-8) e recomeça a escada (B-2)."""
    return "|".join(f"{raiz}@{git(raiz, 'rev-parse', 'HEAD') or ''}" for raiz in dict.fromkeys(r for r, _ in folhas))


def proximo_nivel(anterior, head, respondida):
    """low; ou um nível acima do último se a ordem anterior foi respondida e o commit não mudou (B-2)."""
    if anterior is None or not respondida or anterior.get("head") != head or anterior.get("nivel") not in NIVEIS:
        return NIVEIS[0]
    return NIVEIS[min(NIVEIS.index(anterior["nivel"]) + 1, len(NIVEIS) - 1)]


def arquivos_mudados(t):
    """Arquivos mudados nas raízes desde o início da tarefa, até 50 (B-1)."""
    nomes = []
    for raiz in dict.fromkeys(r for r, _ in t["folhas"]):
        mostra = False
        for linha in (git(raiz, "log", "-n", "50", "--format=@@%ct", "--name-only") or "").splitlines():
            if linha.startswith("@@"):
                mostra = linha[2:].isdigit() and int(linha[2:]) >= t["inicio"]
            elif linha.strip() and mostra and linha not in nomes:
                nomes.append(linha)
    return nomes[:50]


def arquivos_sem_commit(t):
    """Arquivos ainda sem commit nas raízes da folha (`git status --porcelain`), na ordem do git (B-13)."""
    nomes = []
    for raiz in dict.fromkeys(r for r, _ in t["folhas"]):
        for linha in (git(raiz, "status", "--porcelain") or "").splitlines():
            partes = linha.split(maxsplit=1)  # "XY caminho"; git() tira o espaço de " M x", split() não se importa
            if len(partes) == 2 and partes[1] not in nomes:
                nomes.append(partes[1])
    return nomes


def arquivos_da_tarefa(t):
    """Os sem commit primeiro, depois os mudados desde o início da tarefa; sem repetir, até 50 (B-1, B-13)."""
    return list(dict.fromkeys(arquivos_sem_commit(t) + arquivos_mudados(t)))[:ARQUIVOS_MAX]


def cauda_do_log(log):
    """Últimas 30 linhas do registro mais novo da folha (B-1)."""
    if log is None:
        return ""
    try:
        with open(log, errors="replace") as f:
            return "".join(deque(f, maxlen=30))
    except OSError:
        return ""


def pedido_do(t, arquivos, cauda):
    """Pedido curto ao especialista vigia: sinais, previsto, gasto, arquivos e fim do registro (B-1, Anexo B)."""
    fim = cauda.rstrip("\n") or "(sem registro)"
    previsto = f"{int(t['previsto_s'] // 60)} min" if t["previsto_s"] is not None else "sem previsto"
    return ("Especialista: vigia. Você avalia um passo demorado e responde só com JSON.\n"
            f"Tarefa {t['tarefa']} (sessão {t['sessao']}). Sinais: {', '.join(t['sinais'])}.\n"
            f"{agora_da_tarefa(t)}\n"
            f"Previsto: {previsto}. Gasto: {int(t['gasto_s'] // 60)} min.\n"
            f"Arquivos mudados ou sem commit: {', '.join(arquivos) or 'nenhum'}.\n"
            f"Fim do registro:\n{fim}\n"
            'Responda só com {"necessario": true ou false, "motivo": "...", "ordem": "..."}. '
            "necessario=true se o passo é necessário para o que mudou; senão, a ordem diz o que seguir ou tirar.\n")


def chama_modelo(t, arquivos):
    """Só teste rodando há mais de FABRICA_VIGIA_TESTE_S, com arquivos mudados, chama o modelo (R-14, B-4)."""
    c = t["comando"]
    return c is not None and c[2] and c[1] > teste_s() and bool(arquivos)


def decide(t, agora, painel, parar, nivel):
    """(necessario, texto do modelo) do passo. `necessario` é None sem resposta do modelo (sem chamada ou falha); texto
    None: sai o texto fixo (B-7).

    Sem modelo: texto fixo e nada registrado (B-1). Sem comando, sem folha e sem registro: nada para analisar, sem
    chamada (R-11, B-12). Com modelo, só teste rodando há mais de FABRICA_VIGIA_TESTE_S com arquivos mudados (R-14, B-4).
    A chamada opcional da parte 2 segue igual, sem registro."""
    n = t["tarefa"]
    legado = os.environ.get("FABRICA_VIGIA_CHAMADA")
    claude = None if legado else caminho_claude()
    if not legado:
        if claude is None or (t["comando"] is None and not t["folhas"] and not t["registro"]):
            return None, None
        arquivos = arquivos_da_tarefa(t)
        if not chama_modelo(t, arquivos):
            return None, None
    if parar():
        raise Desligou()  # desligado não começa chamada (B-9)
    painel.grava("agindo", f"chamada da tarefa {n}")
    if legado:
        entrada = json.dumps({"tarefa": n, "sessao": t["sessao"], "dona": t["dona"], "sinais": t["sinais"]},
                             ensure_ascii=False)
        return None, chamada(legado, entrada, parar)
    r = chama(claude, nivel, pedido_do(t, arquivos, cauda_do_log(t["log"])), parar)
    necessario = None if r["erro"] else r["necessario"]
    if r["erro"]:
        aviso(f"chamada do modelo da tarefa {n} falhou ({r['erro']}): texto fixo")
    painel.custo_periodo += r["custo"]
    linha = {"hora": iso_s(agora), "tarefa": n, "nivel": nivel, "custo": r["custo"], "modelo": r["modelo"],
             "necessario": necessario, "motivo": r["motivo"], "ordem": necessario is not True, "erro": r["erro"]}
    if r["modelo_errado"]:
        linha["modelo_errado"] = True
    registra(linha)
    return necessario, r["ordem"]


def cobrados_de(mem, n):
    """Fatos já cobrados da tarefa n, na memória: um dict por tarefa (B-1). O que não for dict começa vazio."""
    todos = mem.get("fatos")
    if not isinstance(todos, dict):
        todos = mem["fatos"] = {}
    atual = todos.get(n)
    if not isinstance(atual, dict):
        atual = todos[n] = {}
    return atual


def ja_cobrado(cobrados, sinal, valor):
    """O fato `valor` do sinal já foi cobrado e não mudou para mais: não sai ordem por ele (R-13, B-1, B-2)."""
    antigo = cobrados.get(sinal)
    return isinstance(antigo, (int, float)) and valor <= antigo


def caso_da_etapa(t, v):
    """Os dados do caso de uma etapa cobrada (B-1, detalhe 5): o tempo da etapa, a referência, a distribuição do tipo,
    testes, arquivos mudados e o comando. Sem dado fica nulo, nunca zero (B-6)."""
    dist = v["dist"]
    testes = None
    if str(v["tipo"]).startswith("rodada-testes"):
        testes, _, _ = testes_da_etapa(t, v)  # sem arquivo lido, a contagem é None (não existe, B-6)
    p90, p99 = quantis(dist) if len(dist) >= ETAPA_P10 else (None, None)
    return {"sessao": t["sessao"], "tarefa": t["tarefa"], "etapa": v["etapa"], "tipo": v["tipo"], "folha": v["folha"],
            "gasto_s": int(v["s"]), "previsto_s": int(v["ref"]),
            "mediana_s": int(statistics.median(dist)) if dist else None,
            "p90_s": int(p90) if p90 is not None else None, "p99_s": int(p99) if p99 is not None else None,
            "casos": len(dist), "testes": testes, "arquivos": len(arquivos_da_tarefa(t)),
            "comando": t["comando"][0] if t["comando"] else None}


def guarda(d):
    """Só as últimas ETAPAS_GUARDADAS chaves (ordem de inserção) ficam na memória (B-1)."""
    while len(d) > ETAPAS_GUARDADAS:
        d.pop(next(iter(d)))


def junta(*partes):
    """Parágrafos não vazios, separados por linha em branco."""
    return "\n\n".join(p for p in partes if p)


def etapa_cobra(v, feitas):
    """Etapa vencida que sai (B-2, B-3): a primeira vez; depois, de novo quando o s chega a 2 x o s da última cobrança,
    ou a p99 do tipo (com ETAPA_P10 casos ou mais) quando ela passa desse s. O que vier primeiro."""
    s0 = feitas.get(v["chave"])
    if not isinstance(s0, (int, float)):
        return True
    if v["s"] >= 2 * s0:
        return True
    if len(v["dist"]) >= ETAPA_P10:
        p99 = quantis(v["dist"])[1]
        return p99 > s0 and v["s"] >= p99
    return False


def sugestao(licao, fam, cobrados):
    """(lição, chave do caso, texto) da sugestão, ou None (B-4): sem lição, sem o arquivo NNN-*.md em LICOES, ou se o caso
    (tarefa + lição + família da folha) já teve sugestão. A marca do caso entra depois da ordem (`marca_sugestao`)."""
    chave = f"{licao}|{fam}"
    usadas = cobrados.get("sugestoes") if isinstance(cobrados.get("sugestoes"), dict) else {}
    if licao is None or chave in usadas or not any(LICOES.glob(f"{licao}-*.md")):
        return None
    return licao, chave, f"Sugestão (lição {licao}): {SUGESTAO[licao]}. Quem decide é o SUPERVISOR."


def marca_sugestao(cobrados, chave):
    usadas = cobrados.setdefault("sugestoes", {})
    usadas[chave] = True
    guarda(usadas)


def sugestao_da_etapa(t, etapas, cobrados):
    """Sugestão da primeira etapa vencida que tem uma: a de teste de tela que roda a suíte inteira (B-4, lição 092)."""
    for v in etapas:
        licao = "092" if v["tipo"] == "rodada-testes-tela" and testes_da_etapa(t, v)[2] == "suite" else None
        achado = sugestao(licao, familia(v["folha"]), cobrados)
        if achado:
            return achado
    return None


def trecho_do_sinal(s, t, cobrados):
    """(texto, sugestão) que o sinal põe na ordem (B-1, B-4): mesma-falha diz o que fazer e sugere a 094; teste-repetido
    sugere a 101. Os outros sinais saem com o texto de sempre."""
    if s == "mesma-falha":
        return MESMA_FALHA_TEXTO, sugestao("094", t["mesma_familia"], cobrados)
    if s == "teste-repetido":
        return None, sugestao("101", familia(t["folhas"][0][1]) if t["folhas"] else "", cobrados)
    return None, None


def silencio(t, sinal, fato, motivo, texto, **onde):
    """Uma linha em silencios.jsonl por cobrança que não virou ordem (B-4). Quem chama grava uma vez por fato, no mesmo
    ponto em que o fato entra na memória de cobrado. Falha só avisa: o registro não derruba a medição."""
    linha = {"hora": iso_s(time.time()), "tarefa": t["tarefa"], "sessao": t["sessao"], "sinal": sinal, "fato": fato,
             "motivo": motivo, "texto": texto, **onde}  # o que deixou de ser dito, para quem audita o silêncio
    try:
        base().mkdir(parents=True, exist_ok=True)
        with (base() / "silencios.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")
    except OSError as e:
        aviso(f"silencios.jsonl não gravado (tarefa {t['tarefa']}): {e}")


def comando_repetido(mem, sessao):
    """(comando, processos) da mesma prova em PARES_TESTE processos ou mais, ou None. Prova sem linha de comando legível
    não tem nome; três provas diferentes não são o mesmo teste (B-2)."""
    melhor = None
    for chave, v in (mem.get("testes") or {}).items():
        if not (chave.startswith(f"{sessao}|") and isinstance(v, dict) and isinstance(v.get("provas"), dict)):
            continue
        for prova, pids in v["provas"].items():
            if len(pids) >= PARES_TESTE and prova.startswith("[") and (melhor is None or len(pids) > melhor[1]):
                nome = texto_do_comando(json.loads(prova))
                if nome:
                    melhor = nome, len(pids)
    return melhor


def nomes_da_falha(mem, sessao, fam):
    """Os testes (ou evals) que as linhas da falha repetida nomeiam, até 3 (B-3)."""
    rod = (mem.get("rodadas") or {}).get(f"{sessao}|{fam}") or []
    achados = [NOME_DA_FALHA.match(l) for l in (rod[-1]["linhas"] if rod else [])]
    return list(dict.fromkeys(a[1] for a in achados if a))[:3]


def workers_ociosos(vivas, agora):
    """[(quem, segundos)] dos WORKERS da ferramenta Agent abertos e sem escrita há PARADO_S ou mais (B-3)."""
    achados = []
    for v in vivas:
        if v["origem"] != "agente":
            continue
        try:
            sem_escrita = agora - os.stat(v["chave"]).st_mtime
        except OSError:
            continue
        if sem_escrita >= PARADO_S:
            achados.append((v["quem"], sem_escrita))
    return achados


def alvo_parado(quem, segundos):
    return (f"O {quem} está parado há {int(segundos // 60)} min, sem escrever nada: confira o que ele espera e mande o "
            "próximo passo.")


def alvo_desnecessario(t):
    """O teste em curso que o modelo julgou desnecessário, pelo nome, ou None."""
    c = t["comando"]
    if c is None or not c[2]:
        return None
    return f"Corte: `{c[0]}` (há {int(c[1] // 60)} min) não é necessário para o que mudou: tire-o da próxima rodada."


def alvo_do_sinal(s, t, desnecessario):
    """O parágrafo que diz, com nome, o que está parado ou a cortar e o que fazer; None cala o sinal (B-1, B-3)."""
    if s == "teste-repetido" and t.get("repetido"):
        nome, n = t["repetido"]
        return (f"O mesmo comando `{nome}` está em {n} processos sem commit novo: não abra outra rodada dele; espere a "
                "que roda, corrija e só então repita.")
    if s == "mesma-falha" and t.get("falhas"):
        return (f"Falhou de novo na folha {t['mesma_familia']}: {', '.join(t['falhas'])}. Corrija esse teste ou o "
                "contrato antes de outra rodada.")
    if s == "parado" and t["comando"] is None and t.get("ociosos"):
        return "\n\n".join(alvo_parado(q, seg) for q, seg in t["ociosos"])
    return alvo_desnecessario(t) if desnecessario else None


def alvo_da_etapa(t, v, desnecessario, curto):
    """O mesmo para a etapa vencida: passar do previsto, sozinho, não é alvo (B-1)."""
    c = t["comando"]
    if c is not None and str(v["tipo"]).startswith("rodada-testes"):
        if curto and v["tipo"] == "rodada-testes-tela":
            return f"Alvo do corte: `{c[0]}`."
        casos, lidos, escopo = testes_da_etapa(t, v)
        if c[2] and escopo == "suite":
            return (f"`{c[0]}` roda {frase_testes(casos, lidos, escopo)}: na próxima rodada, rode só os testes que medem "
                    "o que mudou.")
    if c is None and v["origem"] == "agente":
        ocioso = workers_ociosos([v], time.time())
        if ocioso:
            return alvo_parado(*ocioso[0])
    return alvo_desnecessario(t) if desnecessario else None


def texto_do_ciclo(c):
    """Nível 1 pergunta por commit ou veredito; nível 2 manda estacionar a folha (B-2 do ciclo). Só vai ao registro."""
    gasto, previsto = int(c["gasto_s"] // 60), int(c["previsto_s"] // 60)
    if c["nivel"] == 1:
        return f"A folha {c['folha']} está em {gasto} min de {previsto} previstos: há commit ou veredito?\n\n{FIXA}"
    return (f"A folha {c['folha']} está em {gasto} min, o dobro dos {previsto} previstos: estacione a folha, "
            f"com o motivo.\n\n{FIXA}")


def manda_ciclos(t, cobrados):
    """O ciclo que passou do previsto não tem comando, teste, arquivo nem WORKER parado a nomear: não vira ordem (B-1).
    O fato segue cobrado, um por nível e folha, e o silêncio é registrado (B-4)."""
    nivel = cobrados.setdefault("ciclos", {})
    for c in t.get("ciclos") or []:
        if nivel.get(c["chave"], 0) >= c["nivel"]:
            continue
        silencio(t, "ciclo", c["nivel"], SEM_ALVO["ciclo"], texto_do_ciclo(c), folha=c["folha"])
        nivel[c["chave"]] = c["nivel"]
    guarda(nivel)


def manda(t, agora, painel, parar, mem):
    """Grava a ordem da tarefa com os sinais de fato novo. Uma ordem por tarefa (B-6).

    Fato já cobrado não volta (R-13, B-1, B-2): sai ordem só com fato mais novo, ou com a escada de um teste julgado
    desnecessário que segue rodando (B-11). Ordem nova: o modelo decide se o passo é necessário (sem ordem, passo
    guardado: não analisa de novo, R-8, D5) ou manda a ordem no nível da escada (B-2)."""
    sessao, n = t["sessao"], str(t["tarefa"])
    d = ordens.pasta()
    md, lida = d / f"{sessao}.md", d / f"{sessao}.lida"
    cobrados = cobrados_de(mem, n)
    feitas = cobrados.setdefault("etapas_s", {})  # chave da etapa -> s da última cobrança, as últimas 50 (B-1, B-3)
    etapas = [v for v in t["vencidas"] if etapa_cobra(v, feitas)]  # vencida e nunca cobrada, ou de novo (B-2, B-3)
    corte = curto_da_tarefa(n) and any(v["tipo"] == "rodada-testes-tela" for v in etapas)  # B-2: corte só na tarefa curta
    # fechamento ou entrega não barram a cutucada de etapa (B-7), mas nenhum outro sinal sai durante eles (B-2).
    # O ciclo fica fora: sai com fechamento e sem modelo (B-2), em manda_ciclos
    outros_sinais = [] if t.get("fechamento") else [s for s in t["sinais"] if s not in ("tempo", "ciclo")]
    novos = [s for s in outros_sinais if not ja_cobrado(cobrados, s, t["fatos"][s])]
    passo = mem.get("passos", {}).get(n, {})
    escada = bool(outros_sinais) and passo.get("desnecessario") is True  # B-11: teste desnecessário sobe a escada
    if lida.exists():
        primeira = (lida.read_text(errors="replace").splitlines() or [""])[0]
        hora = quando(primeira)
        if hora is not None and max(0.0, agora - hora) < RESPOSTA_S:
            return "ordem respondida há menos de 2 min"  # não volta (B-6), a etapa também espera
        nova = True  # respondida há 2 min ou mais: volta só com fato novo, com a escada ou com etapa nova
    else:
        nova = not md.exists()
    if not etapas and not novos and not escada:
        manda_ciclos(t, cobrados)
        # nada de novo: cada fato e cada etapa é cobrado uma vez (R-13, B-2)
        return "fechamento ou entrega em curso" if t.get("fechamento") else "nada novo para cobrar"
    modelo = None
    desnecessario = passo.get("desnecessario") is True
    necessarios = False  # o modelo julgou o passo necessário: os outros sinais não saem
    if nova:
        head = head_das_raizes(t["folhas"])
        # um passo, uma análise: o comando que roda, não os sinais, identifica o passo (B-8, R-8)
        rodando = t["comando"][0] if t["comando"] else ""
        chave = "|".join([n, rodando, ",".join(s for _, s in t["folhas"]), head])
        analisado = not lida.exists() and passo.get("chave") == chave  # passo já analisado e sem resposta (R-8, D5)
        sem_outros = analisado and passo.get("necessario") is True  # julgado necessário: os outros não saem (R-8, D5)
        if not analisado:
            escada_da_tarefa = mem.setdefault("escada", {})
            nivel = proximo_nivel(escada_da_tarefa.get(n), head, lida.exists())
            necessario, modelo = decide(t, agora, painel, parar, nivel)
            desnecessario = necessario is False
            mem.setdefault("passos", {})[n] = {"chave": chave, "desnecessario": desnecessario,
                                               "necessario": necessario is True}  # analisado (B-7)
            sem_outros = necessario is True  # passo necessário: sem ordem dos outros (R-8, D5); a etapa segue (A-2)
            if not sem_outros:
                escada_da_tarefa[n] = {"nivel": nivel, "head": head}
        necessarios = sem_outros
        envia = [] if sem_outros or not (novos or escada) else outros_sinais  # ordem nova leva os sinais de agora
        ja = []
    else:
        envia = novos  # ordem ainda sem resposta: só o que é novo entra nela
        cab, _ = ordens.le_ordem(md.read_text(errors="replace"))
        ja = ordens.motivos(cab)
    curto = curto_da_tarefa(n)
    alvos_etapa = [(v, alvo_da_etapa(t, v, desnecessario, curto)) for v in etapas]  # B-1: sem alvo, a etapa cala
    falam = [v for v, a in alvos_etapa if a]
    alvos = {s: alvo_do_sinal(s, t, desnecessario) for s in envia}
    texto = ""
    if falam:  # o texto da etapa entra também na ordem pendente (B-6)
        texto = junta(*dict.fromkeys(a for _, a in alvos_etapa if a), textos_das_etapas(t, falam, modelo, corte))
    elif nova and any(alvos.values()):
        texto = f"{ordem_da_tarefa(t, modelo)}\n\n{FIXA}"
    # o texto do modelo que sai na ordem, como textos_das_etapas e ordem_da_tarefa o deixam passar (A-5); a observação o guarda
    entregue = (modelo or "").strip()
    entregue = entregue if entregue and not any(p in entregue.lower() for p in PROIBIDAS) else None
    if falam:  # a etapa vencida sai uma vez; a conta do motivo `tempo` é por etapa, não por ordem (B-2, B-6)
        sug = sugestao_da_etapa(t, falam, cobrados)  # (lição, chave, texto) ou None (B-4)
        ordens.manda(sessao, n, MOTIVO["tempo"], junta(texto, sug[2] if sug else None), t["dona"], fato_novo=True,
                     sugestao=sug[0] if sug else None, modelo=entregue)
        if sug:
            marca_sugestao(cobrados, sug[1])  # gravada depois da ordem: se a gravação falhar, a sugestão segue por dar
        painel.ordens_periodo += 1
        painel.acao = f"ordem tarefa {n}"
    calou = None
    for s in envia:
        if alvos[s] and MOTIVO[s] not in ja:  # sinal já mandado e sem resposta não volta a ser mandado (B-6)
            extra, sug = trecho_do_sinal(s, t, cobrados)  # B-1, B-4: o que fazer e a sugestão de lição
            ordens.manda(sessao, n, MOTIVO[s], junta(alvos[s], texto, extra, sug[2] if sug else None), t["dona"],
                         sugestao=sug[0] if sug else None, modelo=entregue)
            if sug:
                marca_sugestao(cobrados, sug[1])
            painel.ordens_periodo += 1
            painel.acao = f"ordem tarefa {n}"
        if s in novos:  # cobrado depois de gravado: se a gravação falhar, o fato segue novo
            cobrados[s] = t["fatos"][s]
            if not alvos[s]:
                calou = SEM_ALVO[s]
                silencio(t, s, t["fatos"][s], calou, junta(ordem_da_tarefa(t, modelo), FIXA))
    if necessarios:
        for s in novos:
            cobrados[s] = t["fatos"][s]
            silencio(t, s, t["fatos"][s], SEM_ALVO["necessario"], junta(ordem_da_tarefa(t, modelo), FIXA))
    for v, alvo in alvos_etapa:  # cobrada depois de gravada: se a gravação falhar, a etapa segue por cobrar
        ordens.caso({**caso_da_etapa(t, v), "silencio": not alvo})  # B-1: um caso por etapa cobrada, com ou sem ordem
        feitas[v["chave"]] = v["s"]  # s da cobrança: a volta conta a partir dele (B-3)
        if not alvo:
            calou = SEM_ALVO["tempo"]
            silencio(t, "tempo", int(v["s"]), calou, textos_das_etapas(t, [v], modelo, corte), folha=v["folha"],
                     etapa=v["etapa"])
    guarda(feitas)
    manda_ciclos(t, cobrados)
    if calou:
        return calou
    return "passo necessário ou já analisado"  # só vale como motivo se nenhuma ordem saiu


def versao():
    try:
        return (Path(__file__).resolve().parent.parent / "VERSION").read_text().strip()
    except OSError:
        return None


def despacho_do_supervisor(sessao, nascidos):
    """O nascimento de supervisor mais novo da sessão que informa despacho, ou None."""
    return next((d for d in reversed(nascidos) if d.get("papel") == "supervisor" and d.get("sessao") == sessao
                 and isinstance(d.get("despacho"), str) and d["despacho"]), None)


def tentativa_do_log(texto):
    return max((int(i) for i in ITERACAO.findall(texto)), default=1)


def anota_sinais(decisoes, t, mem, decisao, motivo, custo, head):
    """A decisão do ciclo sobre os sinais da tarefa. A ocorrência vem dos fatos que não andam sozinhos (chave da etapa,
    hora, contagem): os segundos gastos ficam fora, senão cada ciclo seria uma ocorrência nova."""
    marcos = {}
    for s in t["sinais"]:
        if s == "tempo":
            marcos[s] = sorted(str(v["chave"]) for v in t.get("vencidas") or [])
        elif s == "ciclo":
            marcos[s] = sorted([str(c["chave"]), c["nivel"]] for c in t.get("ciclos") or [])
        else:
            marcos[s] = t["fatos"][s]
    ocorrencia = hashlib.sha1(json.dumps(marcos, sort_keys=True).encode()).hexdigest()[:12] if marcos else "sem-sinal"
    vencidas = t.get("vencidas") or []
    folhas = {str(v["folha"]) for v in vencidas if v["folha"]} or {slug for _, slug in t.get("folhas") or []}
    nascido = despacho_do_supervisor(t["sessao"], nascimentos_lidos())
    ordem = ordens.pendente(t["sessao"]) if decisao == "ordem" else None
    ident = {"tarefa": t["tarefa"], "despacho": nascido and nascido["despacho"], "folha": ",".join(sorted(folhas)),
             "tentativa": tentativa_do_log(cauda_do_log(t.get("log"))),
             "etapa": ",".join(sorted({str(v["etapa"]) for v in vencidas})) or "sinais", "ocorrencia": ocorrencia}
    decisoes.anota(ident, decisao, motivo, destino=t["sessao"], hora_ordem=ordem and ordem["hora"],
                   trecho=ordem and ordens.paragrafos(ordem["texto"]),
                   evidencia={"sinais": t["sinais"], "fatos": {s: t["fatos"][s] for s in t["sinais"]}, "head": head},
                   versao=versao(), custo=custo)


def marca_avanco(decisoes, t, head):
    """Ordem de sinal seguida de commit novo nas mesmas folhas: avançou. A do aceite avança com o aceite."""
    folhas = {slug for _, slug in t.get("folhas") or []}
    for d in list(decisoes.registros.values()):
        ev = d.get("evidencia") or {}
        if (d.get("tarefa") == t["tarefa"] and d.get("decisao") == "ordem" and d.get("etapa") != "aceite"
                and folhas and set(str(d.get("folha")).split(",")) <= folhas and ev.get("head") not in (None, head)):
            decisoes.atualiza(d, avancou=True)


def sessoes_anteriores(n, atual):
    """Supervisores trocados que só cuidaram desta tarefa: a folha que deixaram aberta é dela. Sessão que já teve outra
    tarefa fica fora, para não avisar sobre folha alheia."""
    tarefas = {}
    for f in desempenho.fatos():
        if f.get("fato") in ("estimativa", "assume") and sessao_valida(f.get("sessao")):
            tarefas.setdefault(f["sessao"], set()).add(f.get("tarefa"))
    return [s for s, dela in tarefas.items() if s != atual and dela == {n}]


def pastas_de_rodada(raiz, casa):
    """[(hora, pasta, rc)] das rodadas do fundo desta worktree cujo nome `casa`. Sem rc (rodando ou morta): rc None e a
    hora do log; com rc, a hora em que o resultado saiu."""
    pasta = pasta_folha(raiz)
    if pasta is None or not pasta.is_dir():
        return []
    sufixo = "-" + hashlib.sha1(str(Path(raiz).resolve()).encode()).hexdigest()[:8]
    achadas = []
    for d in pasta.iterdir():
        if not d.name.endswith(sufixo) or not casa(d.name[: -len(sufixo)]):
            continue
        try:
            rc = int((d / "rc").read_text().strip())
            achadas.append(((d / "rc").stat().st_mtime, d, rc))
        except (OSError, ValueError):
            try:
                achadas.append(((d / "log").stat().st_mtime, d, None))
            except OSError:
                continue
    return achadas


def log_da_spec(raiz, pasta, spec):
    """O fundo genérico `loop-<hash>` serve a qualquer spec: só vale se o cabeçalho do laço (a primeira linha `spec:`
    do log) disser exatamente a spec válida atual."""
    if spec is None:
        return False
    try:
        texto = (pasta / "log").read_text(errors="replace")
    except OSError:
        return False
    achado = re.search(r"(?m)^spec:[ \t]+(.+?)[ \t]*$", texto)
    return achado is not None and achado[1] in (spec.relative_to(raiz).as_posix(), str(spec))


def verde_da_folha(raiz, slug, e, spec):
    """(hora, tentativa, None) se a rodada mais nova do laço desta folha fechou verde; senão (None, None, motivo).
    Do laço é o fundo `loop-<slug>` ou o genérico `loop` cujo log diz a spec (log_da_spec)."""
    nome = f"loop-{slug}"
    loops = [r for r in pastas_de_rodada(raiz, lambda n: n in ("loop", nome) or familia(n) == nome)
             if r[1].name.rsplit("-", 1)[0] != "loop" or log_da_spec(raiz, r[1], spec)]
    if not loops:
        return None, None, "sem teste aprovado" if spec else SEM_SPEC
    hora, pasta, rc = max(loops, key=lambda r: r[0])
    inicio = quando(e.get("inicio"))
    if rc is None:
        return None, None, "rodada em curso ou sem resultado"
    try:
        texto = (pasta / "log").read_text(errors="replace")
    except OSError:
        return None, None, "resultado não lido"
    if rc != 0 or not VERDE.search(texto) or (inicio is not None and hora < inicio):
        return None, None, "sem teste aprovado"
    return hora, tentativa_do_log(texto), None


def aceite_rodado(raiz, slug, desde):
    """Aceite desta folha rodando, ou rodado depois do verde."""
    padrao = re.compile(rf"aceite-(?:T-\d{{8}}-)?{re.escape(slug)}(?:-juiz)?")
    for hora, pasta, rc in pastas_de_rodada(raiz, padrao.fullmatch):
        try:
            rodando = rc is None and vivo_pid(int((pasta / "pid").read_text()))
        except (OSError, ValueError):
            rodando = False
        if rodando or hora >= desde:
            return True
    return False


def fechamento_em_curso(sessao, regs):
    """`folha.py aceite`, `fim` ou entrega.py vivo na sessão, mesmo antes de a pasta da rodada existir."""
    return fechamento_da_sessao(sessao, regs) or any(
        e_fechamento([a.decode(errors="replace") for a in argv if a]) for _, argv in processos_da_sessao(sessao))


def cabecalho_da_spec(arq):
    partes = arq.read_text(errors="replace").split("---", 2)
    return partes[1] if len(partes) == 3 and not partes[0].strip() else ""


def spec_valida(raiz, slug):
    """A spec atual da folha: a mais nova de tasks/ fora de parked/, com cabeçalho legível e status que não a tira de
    uso. None se não há: sem ela não sai comando."""
    achadas = sorted(a for a in Path(raiz, "tasks").rglob(f"T-????????-{slug}.md")
                     if "parked" not in a.relative_to(raiz).parts)
    if not achadas:
        return None
    try:
        cab = cabecalho_da_spec(achadas[-1])
    except OSError:
        return None
    if not cab or re.search(r"(?m)^status:[ \t]*(?:parked|superseded|cancelled)\b", cab):
        return None
    return achadas[-1]


def pre_requisito_pendente(raiz, spec):
    """Bloqueio ou dependência sem aceite declarados no spec da folha; None se nada segura. Dependência que não se acha
    ou não se lê segura (na dúvida, não avisa)."""
    try:
        cab = cabecalho_da_spec(spec)
    except OSError:
        return "pré-requisito não lido: spec da folha"
    bloqueio = re.search(r"(?m)^blocked_reason:[ \t]*(.*)$", cab)
    if bloqueio and bloqueio[1].strip() not in ("", "(none)", "null", "~"):
        return "pré-requisito: spec bloqueada"
    deps = re.search(r"(?ms)^depends_on:(.*?)(?=^[A-Za-z_]|\Z)", cab)
    for dep in DEPENDENCIA.findall(deps[1] if deps else ""):
        try:
            feita = any(re.search(r"(?m)^(?:accepted:\s*true|status:\s*done)\b", cabecalho_da_spec(a))
                        for a in Path(raiz, "tasks").rglob(f"{dep}.md"))
        except OSError:
            feita = False
        if not feita:
            return f"dependência ativa: {dep}"
    return None


def impedimento_do_aceite(t, raiz, slug, spec, verde_em, agora):
    """O que justifica esperar, lido agora (R-4), ou None. Serve à decisão e à revalidação antes do envio."""
    sessao, pasta = t["sessao"], pasta_folha(raiz)
    e = le_json(pasta / f"{slug}.json") if pasta else None
    if not isinstance(e, dict):
        return "folha fechada ou ilegível"
    regs = registros_vivos()
    if e.get("aceito"):
        return "aceite já concluído"
    if aceite_rodado(raiz, slug, verde_em) or fechamento_em_curso(sessao, regs):
        return "aceite já iniciado ou entrega em curso"
    trechos = desempenho.pausas(t["tarefa"], agora)
    if trechos is None:
        return "pausas não lidas no Orca"
    if trechos and trechos[-1][1] == agora:
        return "tarefa pausada"
    vaga = e.get("esperando")
    if (isinstance(vaga, dict) and vivo_pid(vaga.get("pid"))) or fila_da_sessao(sessao):
        return "na fila por vaga"
    if t.get("executores") or any(
            d.get("supervisor") == sessao and d.get("etapa") in ETAPAS_EM_CURSO
            and (re.sub(r"^T-\d{8}-", "", str(d.get("folha"))) == slug or d.get("pasta") == raiz) for d in regs):
        return "trabalho em curso na folha"
    if spec is None or spec_valida(raiz, slug) != spec:
        return SEM_SPEC
    return pre_requisito_pendente(raiz, spec)


def destino_em_duvida(n, sessao):
    """Revalida o destino no instante do envio (R-5): o supervisor é o mesmo e, se o nascimento diz o despacho, o Orca o
    confirma ativo. None quando pode enviar."""
    quem, _ = quem_e_previsto()
    if (quem.get(n) or {}).get("sessao") != sessao:
        return "o supervisor mudou"
    nascido = despacho_do_supervisor(sessao, nascimentos_lidos())
    if nascido is None:
        return None
    res = orca_resultado(["orchestration", "worker-show", "--dispatch", nascido["despacho"], "--full", "--json"]) or {}
    d = res.get("dispatch") or {}
    sessoes = {x.get("sessionId") for x in (res.get("worker") or {}).get("effects") or [] if x.get("sessionId")}
    if (d.get("id") != nascido["despacho"] or d.get("status") not in ("dispatched", "working")
            or (nascido.get("orca") and sessoes and nascido["orca"] not in sessoes)):
        return "destino em dúvida: o Orca não confirmou o despacho do supervisor"
    return None


def texto_do_aceite(t, raiz, slug, spec, verde_em):
    """O aviso: folha, resultado, o que roda agora e o próximo comando seguro. O primeiro parágrafo não muda com o tempo:
    é por ele que se sabe que o aviso desta ocorrência já saiu."""
    alvo = shlex.quote(str(spec.relative_to(raiz)))
    marca = f"A folha {slug} da tarefa {t['tarefa']} tem teste aprovado (laço verde em {iso_s(verde_em)}) e não tem aceite."
    return marca, junta(marca, agora_da_tarefa(t),
                        f"Próximo comando, na pasta {shlex.quote(str(raiz))}: python3 ~/fabrica/bin/folha.py aceite {alvo}",
                        FIXA)


def avalia_aceite(t, agora, painel, decisoes):
    """Teste aprovado parado (R-4, R-5): cada folha aberta da tarefa é avaliada; verde há APROVADO_S sem impedimento vira
    uma ordem ao supervisor atual, uma vez por verde."""
    n, sessao = t["tarefa"], t["sessao"]
    folhas = {}
    for s in [sessao, *sessoes_anteriores(n, sessao)]:
        for raiz, slug, e in folhas_da_sessao(s):
            folhas.setdefault((raiz, slug), e)
    if not folhas:
        return
    nascido = despacho_do_supervisor(sessao, nascimentos_lidos())
    for (raiz, slug), e in folhas.items():
        spec = spec_valida(raiz, slug)
        verde_em, tentativa, motivo = verde_da_folha(raiz, slug, e, spec)
        ident = {"tarefa": n, "despacho": nascido and nascido["despacho"], "folha": slug, "tentativa": tentativa,
                 "etapa": "aceite", "ocorrencia": "sem-verde" if verde_em is None else f"verde:{iso_s(verde_em)}"}
        campos = {"destino": sessao, "versao": versao(), "custo": 0,
                  "evidencia": {} if verde_em is None else {"resultado": "laço verde (rc 0)",
                                                            "verde_em": iso_s(verde_em)}}
        if verde_em is None:
            decisoes.anota(ident, "silencio", motivo, **campos)
            continue
        avisada = decisoes.ordem_de(ident, sessao)
        if avisada:  # este supervisor já foi avisado deste verde: só o avanço
            if e.get("aceito") or aceite_rodado(raiz, slug, verde_em):
                decisoes.atualiza(avisada, avancou=True)
            continue
        if agora - verde_em < APROVADO_S:
            motivo = f"verde há menos de {APROVADO_S} s"
        else:  # a segunda leitura é a revalidação, no instante do envio
            motivo = (impedimento_do_aceite(t, raiz, slug, spec, verde_em, agora) or destino_em_duvida(n, sessao)
                      or impedimento_do_aceite(t, raiz, slug, spec, verde_em, agora))
        if motivo:
            decisoes.anota(ident, "silencio", motivo, **campos)
            continue
        marca, texto = texto_do_aceite(t, raiz, slug, spec, verde_em)
        arq = ordens.pasta() / f"{sessao}.md"
        if not (arq.exists() and marca in arq.read_text(errors="replace")):  # a ordem é o recibo: caiu antes de anotar
            ordens.manda(sessao, str(n), MOTIVO["aprovado"], texto, t["dona"], fato_novo=True)
            painel.ordens_periodo += 1
            painel.acao = f"ordem tarefa {n}"
        cab, _ = ordens.le_ordem(arq.read_text(errors="replace"))
        decisoes.anota(ident, "ordem", MOTIVO["aprovado"], hora_ordem=ordens.campo(cab, "hora"),
                       trecho=ordens.paragrafos(marca), **campos)


def sumiram(mem, com_sinal, painel):
    """Sinais que sumiram: a escada e o passo guardado saem da memória; quem tinha ordem entra em `destravou` (B-8).
    O cobrado não sai com o sinal (B-1): fica na memória, e só a troca de sessão o tira (em `ciclo`)."""
    for n in [n for n in mem.get("escada", {}) if n not in com_sinal]:
        mem["escada"].pop(n)  # sinal sumido volta a low (B-2)
        if n.isdigit() and int(n) not in painel.destravou:
            painel.destravou.append(int(n))
    for n in [n for n in mem.get("passos", {}) if n not in com_sinal]:
        mem["passos"].pop(n)


def parados_lidos():
    """Linhas de parados.jsonl; a quebrada é pulada (B-5)."""
    try:
        linhas = (base() / "parados.jsonl").read_text(errors="replace").splitlines()
    except OSError:
        return []
    lidas = []
    for l in linhas:
        try:
            d = json.loads(l)
        except ValueError:
            continue
        if isinstance(d, dict):
            lidas.append(d)
    return lidas


def tipos_parados(agora):
    """Tipos de sinal que param (R-5, B-4): nas 20 últimas ordens respondidas do tipo no historico, menos de 1 `ajudou`
    em 5. Menos de 20 ordens: não para. Cada tipo que para grava uma linha em parados.jsonl e avisa no stderr, uma vez
    só (B-5). Devolve os tipos parados agora; os outros tipos seguem (colisão)."""
    try:
        lidas = ordens.historico_lido()  # leitor tolerante da parte 1: a linha quebrada é pulada com aviso
    except OSError as e:
        aviso(f"historico ilegível ({e}): nenhum tipo parado nesta volta")
        return set()
    por_tipo = {}
    for r in lidas:
        if r["efeito"] is None:  # fechada sem resposta não é ordem respondida (B-3)
            continue
        for tipo in {t for t in r["tipos"] if t in SINAIS}:
            por_tipo.setdefault(tipo, []).append(r["efeito"])
    parados = {}
    for tipo, efeitos in por_tipo.items():
        if len(efeitos) < ORDENS_TIPO:
            continue
        ajudas = efeitos[-ORDENS_TIPO:].count("ajudou")
        if ajudas * AJUDA_MIN < ORDENS_TIPO:  # menos de 1 em 5
            parados[tipo] = ajudas
    gravados = {linha.get("tipo") for linha in parados_lidos()}
    for tipo in sorted(p for p in parados if p not in gravados):
        linha = {"tipo": tipo, "ajudas": parados[tipo], "de": ORDENS_TIPO, "hora": iso_s(agora)}
        try:
            base().mkdir(parents=True, exist_ok=True)
            with (base() / "parados.jsonl").open("a") as f:
                f.write(json.dumps(linha) + "\n")
        except OSError as e:
            aviso(f"parados.jsonl não gravado ({tipo}): {e}")
            continue
        aviso(f"tipo {tipo} erra muito: {parados[tipo]} de {ORDENS_TIPO} ordens ajudaram; "
              "corrija pela lição, a cobrança continua")
    return set(parados)


FECHA_ORDEM_S = 30 * 60  # B-3: ordem sem resposta com esta idade fecha se a conversa dona terminou


def conversa_terminou(sessao, agora):
    """B-3: conversa que terminou não tem processo vivo e não escreveu no transcript (nem no dos subagentes) há
    AGENTE_PARADO_S. A atividade é a de conversa_s, que também conta os executores dela: mais conservador."""
    if processos_da_sessao(sessao):
        return False
    ultima = conversa_s(sessao)
    return ultima is None or agora - ultima >= AGENTE_PARADO_S


def fecha_ordens(agora):
    """Começo do ciclo (B-3, B-4): fecha a ordem sem resposta que (a) a tarefa deixou (o fato mais novo dela é de outra
    conversa, e a da ordem não tem outra tarefa; a mesma regra do em_andamento, sem o orca) ou (b) tem 30 min ou mais e
    a conversa terminou. Falha ao fechar só avisa; o ciclo segue."""
    d = ordens.pasta()
    pendentes = []
    for md in (sorted(d.glob("*.md")) if d.is_dir() else []):
        if (d / f"{md.stem}.lida").exists():
            continue
        try:
            cab, _ = ordens.le_ordem(md.read_text(errors="replace"))
        except OSError as e:
            aviso(f"ordem {md.stem} ilegível ({e}); não fechada")
            continue
        pendentes.append((md.stem, cab))
    if not pendentes:
        return
    quem, _ = quem_e_previsto()
    da_sessao = tarefa_por_sessao(agora, quem)
    for sessao, cab in pendentes:
        tarefa = ordens.campo(cab, "tarefa")
        n = int(tarefa) if tarefa.isdigit() else None
        hora = ordens.hora_de(ordens.campo(cab, "hora"))
        # destino não lido só fecha se alguém assumiu: nascimento ilegível numa volta não é troca de supervisor
        deixada = (n in quem and quem[n]["sessao"] != sessao and sessao not in da_sessao
                   and (quem[n]["sessao"] is not None or quem[n]["assumida"]))
        velha = hora is not None and agora - hora.timestamp() >= FECHA_ORDEM_S and conversa_terminou(sessao, agora)
        if not (deixada or velha):
            continue
        porque = "a tarefa passou para outra conversa" if deixada else "a conversa terminou"
        try:
            ordens.fecha(sessao, datetime.fromtimestamp(agora, timezone.utc), porque)
        except OSError as e:
            aviso(f"ordem {sessao} (tarefa {tarefa}) não fechada: {e}")


def anota_nao_lida(decisoes, n, motivo):
    """O silêncio de uma tarefa não lida, uma vez por motivo."""
    ident = {"tarefa": n, "etapa": "destino", "ocorrencia": hashlib.sha1(str(motivo).encode()).hexdigest()[:12]}
    decisoes.anota(ident, "silencio", str(motivo)[:200], destino=None, evidencia={}, versao=versao(), custo=0)


def ciclo(agora, painel, parar):
    """Uma rodada ligada: mede e manda as ordens. O envio ao SUPERVISOR não sai daqui: quem avisa é o `pendentes` (B-14).
    Desligou se o painel desligou no meio. O fato cobrado fica na memória (B-1); só sai se a tarefa mudou de sessão."""
    mem = memoria_le()
    decisoes = ordens.Decisoes()
    try:
        com_sinal = set()
        fecha_ordens(agora)  # B-3, B-4: ordem de conversa que acabou ou que a tarefa deixou não fica aberta
        tipos_parados(agora)  # R-5 (B-4): avisa o tipo que erra muito; ele segue cobrando (R-6, B-6)
        decisoes.recibos()
        SEM_DESTINO.clear()
        medidas = medicao(agora, mem)
        for t in medidas:
            n = str(t["tarefa"])
            sessoes = mem.setdefault("sessoes", {})
            if sessoes.get(n) not in (None, t["sessao"]) and isinstance(mem.get("fatos"), dict):
                mem["fatos"].pop(n, None)  # a tarefa mudou de sessão: o cobrado da outra não vale (B-1)
            sessoes[n] = t["sessao"]
            heads = mem.setdefault("heads", {})
            head = head_das_raizes(t["folhas"])
            if heads.get(n) not in (None, head):  # commit novo: a contagem de teste recomeça, e o fato também (B-1)
                cobrados_de(mem, n).pop("teste-repetido", None)
            heads[n] = head
            head_curto = hashlib.sha1(head.encode()).hexdigest()[:12]  # o registro não guarda caminho local
            marca_avanco(decisoes, t, head_curto)
            motivo, antes, custo_antes = "sem sinal", painel.ordens_periodo, getattr(painel, "custo_periodo", 0.0)
            if t["sinais"]:
                com_sinal.add(n)
                try:
                    motivo = manda(t, agora, painel, parar, mem)
                except OSError as e:
                    aviso(f"ordem da tarefa {t['tarefa']} não gravada: {e}")
                    motivo = "ordem não gravada"
            try:  # o registro e o aviso de aceite não derrubam as cobranças das outras tarefas
                enviou = painel.ordens_periodo > antes
                anota_sinais(decisoes, t, mem, "ordem" if enviou else "silencio",
                             "sinal cobrado" if enviou else motivo,
                             round(getattr(painel, "custo_periodo", 0.0) - custo_antes, 6), head_curto)
                avalia_aceite(t, agora, painel, decisoes)  # depois dos sinais: a ordem deles sai como antes
            except OSError as e:
                aviso(f"decisão da tarefa {t['tarefa']} não concluída: {e}")
        for n, motivo in SEM_DESTINO:
            anota_nao_lida(decisoes, n, motivo)
        sumiram(mem, com_sinal, painel)
        # inventário depois das cobranças: a falha ou a demora dele não segura ordem (B-5, B-6)
        vistas = [t["tarefa"] for t in medidas] + [n for n, _ in SEM_DESTINO]
        for linha in fora_da_medicao(agora, vistas, parar):
            anota_nao_lida(decisoes, linha["tarefa"], linha["motivo"])
    except Desligou:
        pass
    finally:
        memoria_grava(mem)
        try:
            decisoes.grava()
        except OSError as e:
            aviso(f"decisoes.jsonl não gravado: {e}")


def ligado():
    dados = le_json(base() / "ligado.json")  # ausente, ilegível ou ligado: false é desligado (B-9)
    return isinstance(dados, dict) and dados.get("ligado") is True


def fuso():
    try:
        return ZoneInfo("America/Sao_Paulo")
    except (KeyError, OSError, ValueError):  # sem tzdata: o horário do Brasil é UTC-3 desde 2019
        return timezone(timedelta(hours=-3))


def custos(agora):
    """Custos de chamadas.jsonl (B-8): total, de hoje (dia de São Paulo) e da última hora."""
    total = hoje = hora = 0.0
    zona = fuso()
    dia = datetime.fromtimestamp(agora, zona).date()
    try:
        linhas = (base() / "chamadas.jsonl").read_text(errors="replace").splitlines()
    except OSError:
        linhas = []
    for l in linhas:
        try:
            d = json.loads(l)
        except ValueError:  # linha quebrada: pulada
            continue
        c = d.get("custo") if isinstance(d, dict) else None
        if type(c) not in (int, float):
            continue
        total += c
        t = quando(d.get("hora"))
        if t is None:
            continue
        if agora - t < 3600:
            hora += c
        if datetime.fromtimestamp(t, zona).date() == dia:
            hoje += c
    return {"custo_hoje": hoje, "custo_total": total, "custo_hora": hora}


class Painel:
    """estado.json (escrita atômica) e periodos.jsonl (uma linha por período ligado)."""

    def __init__(self):
        self.estado, self.desde, self.acao = None, time.time(), ""
        self.inicio, self.ordens_periodo, self.ultima_gravacao = None, 0, 0.0
        self.custo_periodo, self.destravou = 0.0, []

    def grava(self, estado, acao=None):
        if estado != self.estado:
            self.estado, self.desde = estado, time.time()
        if acao is not None:
            self.acao = acao
        dados = {"estado": self.estado, "desde": iso_s(self.desde), "batida": iso_s(time.time()),
                 "ultima_acao": self.acao, **custos(time.time())}
        ordens.escreve(base() / "estado.json", json.dumps(dados) + "\n")
        self.ultima_gravacao = time.monotonic()

    def abre(self):
        self.inicio, self.ordens_periodo = iso_s(time.time()), 0
        self.custo_periodo, self.destravou = 0.0, []

    def fecha(self):
        if self.inicio is None:
            return
        linha = {"inicio": self.inicio, "fim": iso_s(time.time()), "custo": round(self.custo_periodo, 6),
                 "ordens": self.ordens_periodo, "destravou": self.destravou}
        base().mkdir(parents=True, exist_ok=True)
        with (base() / "periodos.jsonl").open("a") as f:
            f.write(json.dumps(linha) + "\n")
        self.inicio = None


def motores_nao_lidos(medidas):
    """Executores de tarefas medidas cujo motor o Vigia não lê: ficam listados com estado `não lido` e a identificação
    (A-2, B-2). Não têm sinal nem ordem; só o `mede` os mostra. Sem pai medido, não entram (não são trabalho em andamento)."""
    tarefa_de = {m["sessao"]: m["tarefa"] for m in medidas}
    saida = []
    for d in nascimentos_lidos():
        pai = d.get("pai")
        if d.get("papel") != "executor" or pai not in tarefa_de or d.get("motor") in MOTORES_LIDOS:
            continue
        saida.append({"tarefa": tarefa_de[pai], "sessao": d.get("sessao"), "dona": "", "sinais": [],
                      "previsto_s": None, "gasto_s": None, "papel": "executor", "motor": d.get("motor"),
                      "parado_s": None, "estado": "não lido", "pai": pai, "despacho": d.get("despacho"),
                      "nome": d.get("nome"), "especialista": d.get("especialista")})
    return saida


def cmd_mede():
    mem = memoria_le()
    nao_lidas = []
    agora = time.time()
    try:
        medidas = medicao(agora, mem, nao_lidas)
    finally:
        memoria_grava(mem)
    saida = [{k: d[k] for k in CAMPOS_MEDE} for d in medidas] + nao_lidas + motores_nao_lidos(medidas)
    saida += fora_da_medicao(agora, [d["tarefa"] for d in medidas + nao_lidas])
    print(json.dumps(saida, ensure_ascii=False))
    return 0


def cmd_replay(dia, como_json):
    """Relatório somente leitura (B-4): agrega observações e respostas de um dia de São Paulo. Não escreve nada."""
    dia = dia or datetime.fromtimestamp(time.time(), fuso()).date().isoformat()
    try:
        datetime.fromisoformat(dia)
    except ValueError:
        print(f"FALHA: dia {dia!r} não é AAAA-MM-DD", file=sys.stderr)
        return 2
    r = ordens.relatorio(dia)
    if como_json:
        print(json.dumps(r, ensure_ascii=False))
    else:
        print(f"{r['dia']}: {r['total']} respostas; {r['ordens_emitidas']} ordens observadas; "
              f"{r['casos_casados']} casadas com desfecho; {r['filtraveis']} seriam filtradas; "
              f"{r['ajudou_perdidas']} com ajuda perdida")
    return 0


def cmd_pendentes():
    """Ordens sem resposta há 2 min ou mais, com o Vigia ligado: uma linha por ordem, marcada `.avisada`.

    Quem avisa a conversa dona é a automação que roda este comando (R-7, B-13). Sai 1 sem nada."""
    if not ligado():
        return 1
    d = ordens.pasta()
    agora = datetime.now(timezone.utc)
    achadas = 0
    for md in (sorted(d.glob("*.md")) if d.is_dir() else []):
        sessao = md.stem
        if (d / f"{sessao}.lida").exists() or (d / f"{sessao}.avisada").exists():
            continue
        try:
            cab, _ = ordens.le_ordem(md.read_text(errors="replace"))
        except OSError as e:
            aviso(f"ordem {sessao} ilegível ({e}); pulada")
            continue
        hora = ordens.hora_de(ordens.campo(cab, "hora"))
        if hora is None:
            aviso(f"ordem {sessao} sem hora legível; pulada")
            continue
        if (agora - hora).total_seconds() < ordens.LIMITE_S:  # relógio que volta: idade negativa não cobra
            continue
        print(f"tarefa {ordens.campo(cab, 'tarefa')} | dona {ordens.campo(cab, 'dona') or '(sem dona)'} | "
              f"motivos: {'; '.join(ordens.motivos(cab))} | arquivo: {md}")
        ordens.escreve(d / f"{sessao}.avisada", ordens.iso(agora) + "\n")
        achadas += 1
    for linha in parados_lidos():  # tipo parado: a linha sai uma vez só, marcada pelo arquivo do tipo (B-5)
        tipo = linha.get("tipo")
        if tipo not in SINAIS or (base() / f"parado-{tipo}.avisado").exists():
            continue
        print(f"tipo parado: {tipo} | ajudas {linha.get('ajudas')} de {linha.get('de')} | "
              f"desde {linha.get('hora') or '(sem hora)'} | erra muito: corrija pela lição; a cobrança continua")
        ordens.escreve(base() / f"parado-{tipo}.avisado", ordens.iso(agora) + "\n")
        achadas += 1
    return 0 if achadas else 1


def cmd_roda():
    try:
        ciclo_s = float(os.environ.get("FABRICA_VIGIA_CICLO_S") or 30)
    except ValueError:
        aviso("FABRICA_VIGIA_CICLO_S não é número: usando 30 s")
        ciclo_s = 30.0
    parar_pedido = []

    def pede_parada(*_):
        parar_pedido.append(True)

    signal.signal(signal.SIGTERM, pede_parada)
    signal.signal(signal.SIGINT, pede_parada)
    parou = lambda: bool(parar_pedido)  # noqa: E731
    painel = Painel()
    ligado_antes, ultimo_ciclo = False, None
    while not parou():
        on = ligado()
        if on and not ligado_antes:  # ligado mede já (sem esperar o ciclo)
            painel.abre()
            ligado_antes, ultimo_ciclo = True, None
        elif not on and ligado_antes:
            painel.fecha()
            painel.grava("desligado")
            ligado_antes = False
        elif not on and painel.estado != "desligado":
            painel.grava("desligado")
        if on and (ultimo_ciclo is None or time.monotonic() - ultimo_ciclo >= ciclo_s):
            ultimo_ciclo = time.monotonic()
            ciclo(time.time(), painel, lambda: parou() or not ligado())
            painel.grava("olhando", painel.acao)
        elif on and time.monotonic() - painel.ultima_gravacao >= BATIDA_S:
            painel.grava("olhando")
        time.sleep(0.2)
    if ligado_antes:
        painel.fecha()
    painel.grava("desligado")
    return 0


def pasta_do_orca():
    """Pasta do `orca` achada pelo PATH (ou pelo caminho de ORCA_CLI_COMMAND); None se não achar (B-16)."""
    try:
        achado = shutil.which(shlex.split(os.environ.get("ORCA_CLI_COMMAND") or "orca")[0])
    except (ValueError, IndexError):
        return None
    return str(Path(achado).parent) if achado else None


def pasta_do_claude():
    """Pasta do `claude` achada pelo PATH (ou pelo caminho de FABRICA_VIGIA_CLAUDE); None se não achar (B-12)."""
    achado = shutil.which(os.environ.get("FABRICA_VIGIA_CLAUDE") or "claude")
    return str(Path(achado).parent) if achado else None


def cmd_instala():
    arq = Path.home() / ".config/systemd/user/factory-vigia.service"
    pastas = [str(Path.home() / ".local/bin"), pasta_do_orca(), pasta_do_claude(), "/usr/local/bin", "/usr/bin", "/bin"]
    path = ":".join(p for p in pastas if p)
    # o python que instalou (o do sistema pode não ler o yaml) e a pasta do orca (B-16)
    script = Path(__file__).resolve()
    modelo = (script.parent.parent / "templates/factory-vigia.service").read_text(encoding="utf-8")
    ordens.escreve(arq, modelo.format(python=sys.executable, script=script, path=f"PATH={path}"))
    print(f"unidade gravada em {arq}; nada foi ligado (systemctl --user enable --now factory-vigia)")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="acao", required=True)
    for nome in ("mede", "roda", "instala", "pendentes"):
        sub.add_parser(nome)
    rp = sub.add_parser("replay")  # B-4: relatório somente leitura
    rp.add_argument("--dia", help="AAAA-MM-DD, de São Paulo; sem ele, hoje")
    rp.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    try:
        if a.acao == "replay":
            return cmd_replay(a.dia, a.json)
        return {"mede": cmd_mede, "roda": cmd_roda, "instala": cmd_instala, "pendentes": cmd_pendentes}[a.acao]()
    except OSError as e:
        print(f"FALHA: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
