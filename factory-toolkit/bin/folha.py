#!/usr/bin/env python3
"""Portões determinísticos de uma folha da Fábrica. Cada um falha sozinho (exit != 0).

  inicio <spec> [--ha MINUTOS]        estima a folha e liga o relógio (--ha: há quantos minutos a folha começou)
  preflight <spec>                   antes do bind/loop (chama o inicio)
  juiz <spec> [--base <sha>] [--juiz codex]   cvg verify com teto de 3 min e memória dos achados;
                                     desligado por padrão (dono, 14/12): só com --juiz codex ou FABRICA_JUIZ=codex
  progresso <spec>                   estouro do teto dinâmico e falta de avanço
  (preflight exige estimativa da sessão, desempenho.py estima; no teto da tarefa, preflight, progresso e rodada nova
  do fundo param; pausa no Orca e espera por vaga não contam)
  fim <spec> [--aceita] [--sem-juiz "<por que>"] [--conferencia M] [--liquidacao M] [--causa <código> --regra "<texto>"]   grava size, estimate_min, duration_s, supervisor_sessao, executores e risco no runs.jsonl; --voltou <id> diz que a lição voltou (dispensa --regra), --voltou nenhuma grava lição nova; risco alto aceito sem juiz exige --sem-juiz; folha com executor sem --aceita exige --causa e --regra (a lição, F29)
  fundo <nome> -- <cmd...>           comando longo solto; rode de novo para continuar esperando
                                     (cvg loop: exige CVG_CLAUDE_AGENT e grava o executor na folha)
                                     só começa com vaga da máquina (vaga.py); a espera não conta no teto e, sem vaga,
                                     sai 69 (repetir o comando tenta de novo); --leve (e cvg loop --estimate) não espera
                                     --trava <arquivo>: espera também o flock desse arquivo (ex.: tela de teste) sem segurar
                                     vaga enquanto espera (vaga.py --trava); não junta com --leve
  aceite <spec> [--base <sha>] [--juiz codex]   handoff, checkout limpo no commit da folha, deps do projeto e
                                     accept --handoff (roda o eval do spec), em segundo plano; o verify do codex
                                     só entra com --juiz codex ou FABRICA_JUIZ=codex
  testes <spec>                      checa o campo tests: do frontmatter e roda os declarados: vermelho na base recusa (sem relógio; rode antes do gate --stamp)
  teste-corrigido <spec> --motivo "<frase>"   o teste estava errado e o código do WORKER ficou guardado (CODIGO_GUARDADO
                                     do laço): prova o código com o teste trocado, sem abrir WORKER; verde aceita e registra
  supervisor --especialista <nome> [--nome <Teo>]   primeiro comando do supervisor: registra o nascimento (Claude Code ou Codex pela Orca)
  autoriza                           sai 0 só se um executor pode nascer aqui: especialista da biblioteca e supervisor registrado (os motores e o laço perguntam)
  previa --unit U --url URL --contem TXT   prévia vista do WSL e do Windows, com dado real
  (todo comando menos _aceite e autoriza avisa no stderr "FACTORY ATUALIZADA" quando skills da Factory mudaram desde a última vez deste worktree)
"""
import argparse, datetime, difflib, fcntl, functools, hashlib, json, math, os, re, shlex, shutil, signal, statistics, subprocess, sys, tempfile, time, urllib.request, uuid
from pathlib import Path

import risco  # o risco da entrega pelos arquivos que muda (ver risco.py)
import ok_do_dono  # a resposta do dono lida no Orca: o portão de risco (ver falta_do_dono)
import desempenho  # a estimativa da sessão, o relógio da tarefa e a pausa lida no Orca
import aviso_sem_worker  # SUPERVISOR há mais de 90 s sem WORKER: primeira linha do stdout (ver main)
import ordens  # T-20261224-vigia-ordem: a ORDEM do Vigia, lida pela pasta e respondida com 'folha.py ordem'
import licao_do_especialista as licao  # F29: a falha de uma folha vira lição do especialista (ver fim e supervisor)
import grupo  # F66: o grupo tipo-tamanho da folha, no preflight e no fim (ver grupo.py; nunca recusa)
import receita  # F66 parte 4: a receita do grupo, no preflight e no inicio (ver receita.py; nunca recusa)
import agora as passo_agora  # F62: o passo de agora de cada rodada do laço e do aceite (ver agora.py)
import passagens  # SPEC 442: a passagem de cada etapa da folha (ver passagens.py)
import spec as registro_spec  # SPEC 442: a tarefa sem spec registrada entra em spec (ver passagem_do_supervisor)
import ja_passou  # T-20261224-conferir-uma-vez: o registro que a conferência reaproveita (ver aceite_interno)
import forma  # T-20261224-forma-do-contrato: recusa de forma antes da assinatura e do laço (ver forma.py)
import tipos  # T-315: o tipo da etapa, gravado no fim (ver tipos.py; falha da tabela dá sem tipo, nunca derruba o fim)
import sessao as conta  # F89 conta-do-supervisor: custo e agentes soltos do SUPERVISOR na parte (ver fim e preflight)
from forma import caminho_relativo, coberto_por, frontmatter_de, secao  # movidos para forma.py: risco.py e evidencia.py os importam daqui
import base_verde  # T-20261225-base-verde: teste vermelho na base não é assinado (ver testes)
import orca_worker  # WORKER Orca: autoria conferida na fonte oficial antes do aceite

BORDAS = {"entrada": "vazio, ausente, malformado, inexistente, outro tipo, parâmetro de URL",
          "legado": "banco/arquivo antigo relido, backfill",
          "colisao": "nomes vazios, repetidos, iguais após normalizar; caminho",
          "tempo": "virada de ano, fuso, janela, ordem",
          "falha": "I/O, gravação, compensação",
          "real": "conferido com dado real, não só fixture"}
EM_ANDAMENTO = 75
PISO_E2E = 45   # minutos: folha com `playwright test` no eval leva preflight RED + tentativa + settlement sob carga (F11: 47 min medidos)
PARTIDA = {"XS": 10, "S": 20}   # minutos: piso da estimativa; a mediana medida só sobe
PARADO_MIN = 10
TELA_TETO_S = float(os.environ.get("FABRICA_TELA_TETO_S") or 180)  # B-2 (30/12): comando de tela sem --tela-longa morre aqui
TELA = re.compile(r"(?:^|[\s/\"'=])(?:playwright|e2e)(?=$|[\s/\"'])")  # nome do comando ou de pasta, nunca parte de um arquivo
PISO_ACEITE_S = 600  # segundos: prazo mínimo do aceite quando o laço não gravou o teste da tarefa (sem registro)
JUIZ_S = 180
DESLIGADO = "juiz desligado pelo dono"  # decisão do dono, 14/12: juiz só com pedido explícito
# checkout limpo do aceite: dependências do jeito do projeto, pela trava que ele commita
INSTALAR = (("package-lock.json", ["npm", "ci", "--no-audit", "--no-fund"]),
            ("pnpm-lock.yaml", ["pnpm", "install", "--frozen-lockfile"]),
            ("uv.lock", ["uv", "sync", "--frozen"]))
PAPEIS = ("supervisor", "worker", "juiz")
NOMES_GENERICOS = {*PAPEIS, "agente", "agent", "subagente", "executor", "judge", "general-purpose",
                   # motores e modelos; o catálogo do projeto não os declara (`engines:` é recusado em problemas_da_base)
                   "claude", "codex", "gemini", "grok", "kimi", "deepseek", "copilot", "gpt", "sonnet", "opus", "haiku", "fable"}
PRINCIPAL = Path(__file__).resolve().parent.parent  # a Factory deste folha.py: a base de todo projeto (regra do dono, 22/12)
ESPECIALISTAS = PRINCIPAL / "skills/fabrica/references/especialistas.md"


def caminho_limites_projeto() -> str:
    """Caminho (relativo à raiz) do limites.md, lido de config/limites-projeto.conf da principal: contrato comum a todos os motores por herança sob .claude. Falha fechada com diagnóstico se ausente ou sem exatamente um caminho."""
    config = PRINCIPAL / "config/limites-projeto.conf"
    if not config.is_file():
        raise FileNotFoundError(f"{config} ausente: a Factory principal precisa trazer a configuração dos limites comuns (restaure o arquivo do git)")
    caminhos = [l.strip() for l in config.read_text(encoding="utf-8").splitlines() if l.strip() and not l.lstrip().startswith("#")]
    if not caminhos:
        raise ValueError(f"{config} vazio: deixe nele só o caminho .claude/rules/limites.md")
    if len(caminhos) != 1:
        raise ValueError(f"{config} tem {len(caminhos)} caminhos; a configuração aceita exatamente um")
    return caminhos[0]

DOM_CMD = os.environ.get("FOLHA_DOM", "").split() or [sys.executable, str(Path(__file__).with_name("dom.py"))]
CURL_WIN = os.environ.get("FOLHA_CURL_WIN", "/mnt/c/Windows/System32/curl.exe")
REGISTRADOR = Path(__file__).resolve().parent / "registrador"  # npx e npm que anotam o que passou (ver aceite_interno)


def git(cwd, *args):
    return subprocess.run(["git", *args], cwd=cwd, check=True, text=True, capture_output=True).stdout.strip()


def normal(s):
    return " ".join(s.split()).lower()


TITULO_MAX = 70
# F10: o título é o que o dono lê no painel; id de Task-Spec, nome de arquivo e jargão de processo são linguagem de máquina
TITULO_MAQUINA = re.compile(r"\bT-\d{8}\b|\b[\w-]+\.(?:tsx?|jsx?|py|sh|md|jsonl?|ya?ml)\b|\b(?:task|exit check|fix|c2)\b", re.I)


def problemas_do_titulo(texto):
    dados, erro = frontmatter_de(texto)
    if erro:
        return []  # frontmatter ilegível já é recusado em problemas_de_teste
    titulo = dados.get("titulo")
    if not isinstance(titulo, str) or not titulo.strip():
        return ["titulo ausente, vazio ou não é texto no frontmatter: escreva uma frase curta em português simples"]
    limpo = " ".join(titulo.split())
    if len(limpo) > TITULO_MAX:
        return [f"titulo com {len(limpo)} caracteres (máximo {TITULO_MAX}): diga em uma frase o que a tarefa faz"]
    if TITULO_MAQUINA.search(limpo):
        return [f"titulo de máquina ('{limpo}'): sem id de Task-Spec, nome de arquivo nem jargão (task, exit check, fix, c2)"]
    return []


def problemas_do_spec(texto):
    erros = problemas_do_titulo(texto)
    esforco = re.search(r"^effort:\s*(\S+)", texto, re.M)
    if not esforco or esforco.group(1) not in ("XS", "S"):
        erros.append("effort precisa ser XS ou S: quebre a folha (skill task-spec)")
    bordas = secao(texto, "Bordas")
    for chave, o_que in BORDAS.items():
        linha = re.search(rf"^- {chave}:(.*)$", bordas, re.M)
        if not linha or not re.search(r"n/a\s*[—:-]\s*\S|eval_\d|(test|spec)s?[/._]", linha.group(1)):
            erros.append(f"## Bordas sem '- {chave}: <caso> (eval_N ou arquivo de teste)' ou 'n/a — motivo' [{o_que}]")
    pedido = normal(secao(texto, "Pedido do dono"))
    itens = re.findall(r"^- \*\*(B-\d+)\*\*(.*?)(?=^- \*\*B-|^## |^---|\Z)", texto, re.M | re.S)
    if not pedido:
        erros.append("falta '## Pedido do dono' com as palavras dele")
    if not itens:
        erros.append("nenhum comportamento '- **B-N**'")
    for nome, corpo in itens:
        cita = re.search(r'\[pedido:\s*"([^"]+)"\]', corpo)
        if not cita or normal(cita.group(1)) not in pedido:
            erros.append(f'{nome} sem [pedido: "trecho literal de ## Pedido do dono"]: regra não pedida sai do spec')
        # lembrete textual: só olha mínimo e máximo com número, fora da citação do dono
        regra = normal(re.sub(r'\[pedido:\s*"[^"]*"\]', "", corpo))
        limites = all(re.search(rf"\b{m}im[oa]( de)? [-+−]?\d", regra) for m in ("m[íi]n", "m[áa]x"))
        if limites and not re.search(r"\b(vale|vence|cede|prevalece)\b", regra):
            erros.append(f"{nome} tem mínimo e máximo sem dizer qual vence quando se cruzam ('... vence', '... cede')")
    return erros


TESTE_FORMATO = ("tests: precisa ser 'paths: [caminho, ...]' ou 'na: \"motivo\"', uma chave só "
                 "(ex.: 'tests:' seguido de '  paths:' e a lista de arquivos ou pastas de teste)")


def problemas_de_teste(texto):
    """Campo `tests:` do frontmatter contra touches_paths e creates_paths. Só a estrutura conta; o corpo do spec não é lido."""
    dados, erro = frontmatter_de(texto)
    if erro:
        return [f"teste: {erro}"]
    erros, escrita = [], []
    for chave in ("touches_paths", "creates_paths"):
        valor = [] if dados.get(chave) is None else dados[chave]
        if not isinstance(valor, list) or not all(isinstance(x, str) for x in valor):
            erros.append(f"teste: {chave} precisa ser lista de caminhos")
        else:
            escrita += [c for c in map(caminho_relativo, valor) if c]
    testes = dados.get("tests")
    if not isinstance(testes, dict) or len(testes) != 1 or next(iter(testes)) not in ("paths", "na"):
        return erros + [f"teste: {TESTE_FORMATO}"]
    if "na" in testes:
        if not isinstance(testes["na"], str) or not testes["na"].strip():
            erros.append("teste: tests.na precisa de motivo em texto")
        return erros
    paths = testes["paths"]
    if not isinstance(paths, list) or not paths:
        return erros + ["teste: tests.paths precisa ser lista com ao menos um caminho"]
    for p in paths:
        c = caminho_relativo(p)
        if c is None:
            erros.append(f"teste: caminho inválido {p!r}: forma canônica do repositório, sem '.', '//', '..' nem barra inicial")
        elif not coberto_por(*c, escrita):
            erros.append(f"teste: {p} não está em touches_paths nem creates_paths: declare o arquivo, ou a pasta com '/' no fim, no spec "
                         "antes de assinar (o aceite recusa escrita fora do declarado, BLAST_RADIUS)")
    return erros


def papeis_de(texto):
    """Linhas '- <papel>: <nome> | <especialista>' de ## Papéis: é o que vai para o medidor."""
    linhas = re.findall(rf"^- ({'|'.join(PAPEIS)}): ([^|\n]*) \| ([^|\n]*)$", secao(texto, "Papéis"), re.M)
    par = lambda e: e[1:-1] if len(e) > 1 and e[0] == e[-1] == "`" else e  # crase solta fica e reprova
    return [{"papel": p, "nome": n.strip(), "especialista": par(e.strip())} for p, n, e in linhas]


def agentes_do_yaml(no, vistos=None):
    """Todo valor texto de chave `agent` no YAML já lido."""
    vistos = set() if vistos is None else vistos
    if not isinstance(no, (dict, list)) or id(no) in vistos:  # âncora pode apontar para si mesma
        return set()
    vistos.add(id(no))
    achados = {no["agent"]} if isinstance(no, dict) and isinstance(no.get("agent"), str) and no["agent"].strip() else set()
    for filho in no.values() if isinstance(no, dict) else no:
        achados |= agentes_do_yaml(filho, vistos)
    return achados


def agentes_da_biblioteca():
    """Nomes e aliases de `agentes/indice.jsonl`; sem arquivo, vazio."""
    base = Path(os.environ.get("AGENTES_DIR") or Path(__file__).resolve().parent.parent / "agentes")
    indice = base / "indice.jsonl"
    if not indice.exists():
        return set()
    entradas = [json.loads(l) for l in indice.read_text().split("\n") if l.strip()]
    return {n for e in entradas for n in (e["nome"], *e["aliases"])}


def especialistas_conhecidos(raiz):
    """(ids do catálogo global e dos `agent` do projeto, erro de leitura). Motor e modelo não saem daqui: vêm da principal."""
    tabelas = "\n".join(l for l in ESPECIALISTAS.read_text().splitlines() if l.startswith("|"))
    ids = set(re.findall(r"`([\w:-]+)`", tabelas))
    try:
        ids |= agentes_da_biblioteca()
    except (OSError, ValueError, KeyError, TypeError) as e:  # índice quebrado: falha fechada, com o motivo
        return ids, f"agentes/indice.jsonl não foi lido: {type(e).__name__}: {e}"
    projeto = raiz / "factory/catalog.yaml"
    if not projeto.exists():
        return ids, None
    try:
        import yaml  # só quem tem catálogo próprio precisa (Python da Factory, FABRICA_PY)
        return ids | agentes_do_yaml(yaml.safe_load(projeto.read_text())), None
    except Exception as e:  # sem PyYAML ou arquivo inválido: falha fechada, com o motivo
        return ids, f"factory/catalog.yaml não foi lido: {type(e).__name__}: {e}"


SECOES_DEFINICAO = ("Papel", "Escopo", "Entradas", "Saídas", "Não faz")


def entradas_do_yaml(no, agente, vistos=None):
    """Entradas do catálogo (dicts) cujo `agent` é o especialista."""
    vistos = set() if vistos is None else vistos
    if not isinstance(no, (dict, list)) or id(no) in vistos:
        return []
    vistos.add(id(no))
    achados = [no] if isinstance(no, dict) and no.get("agent") == agente else []
    for filho in no.values() if isinstance(no, dict) else no:
        achados += entradas_do_yaml(filho, agente, vistos)
    return achados


def problemas_da_definicao(raiz, agente):
    """Worker sem especialidade não age: especialista `origin: projeto` precisa de `definicao:` (arquivo do repo) com as 5 seções."""
    try:
        import yaml
        entradas = entradas_do_yaml(yaml.safe_load((raiz / "factory/catalog.yaml").read_text()), agente)
    except Exception:
        return []  # catálogo ilegível já foi acusado por especialistas_conhecidos
    erros = []
    for e in (e for e in entradas if e.get("origin") == "projeto"):
        d = e.get("definicao")
        try:
            if d is None and agente in agentes_da_biblioteca():
                continue  # a definição é a da biblioteca
        except (OSError, ValueError, KeyError, TypeError):
            pass  # índice quebrado já foi acusado por especialistas_conhecidos
        arq = (raiz / d).resolve() if isinstance(d, str) and d.strip() else None
        if arq is None or raiz.resolve() not in arq.parents or not arq.is_file():
            erros.append(f"especialista de projeto '{agente}' sem definição: o catálogo precisa de `definicao: <arquivo do repo>` existente (papel, escopo, entradas, saídas, não faz)")
            continue
        titulos = set(re.findall(r"^## +(.+?) *$", arq.read_text(), re.M))
        erros += [f"definição de '{agente}' ({d}) sem a seção '## {x}'" for x in SECOES_DEFINICAO if x not in titulos]
    return erros


def caminho_curto_da_spec(texto):
    """A spec tem um caminho.json curto registrado com o id dela? Então não exige SUPERVISOR (caminho_curto.py)."""
    dados, _ = frontmatter_de(texto)
    return isinstance(dados, dict) and desempenho.caminho_curto_do_id(dados.get("id"))


def problemas_dos_papeis(texto, raiz):
    papeis = papeis_de(texto)
    escritas = [l for l in secao(texto, "Papéis").splitlines() if l.strip()]  # qualquer outra linha seria perdida no registro
    erros = ["## Papéis com linha fora do formato '- supervisor|worker|juiz: <nome> | <especialista>'"] * (len(escritas) != len(papeis))
    curto = caminho_curto_da_spec(texto)
    erros += [f"## Papéis sem '- {p}: <nome> | <especialista>' (skill fabrica, references/especialistas.md)"
              for p in PAPEIS if p not in {x["papel"] for x in papeis} and not (curto and p == "supervisor")]
    if len(re.findall(r"^## Papéis[ \t]*$", texto, re.M)) > 1:
        erros.append("o título '## Papéis' aparece mais de uma vez: ele vale uma vez só no spec, nem em exemplo ou comentário")
    if texto.count("## Do-Not-Touch") > 1:  # o taskspec lê a seção pelo primeiro achado: citar o título no pedido dá HANDOFF_STALE na liquidação
        erros.append("o título '## Do-Not-Touch' aparece mais de uma vez no spec: escreva só 'Do-Not-Touch' (sem ##) fora da seção")
    (conhecidos, ilegivel), nomes = especialistas_conhecidos(raiz), set()
    erros += [ilegivel] * bool(ilegivel)
    for x in papeis:
        nome = normal(x["nome"])
        if not nome or nome in NOMES_GENERICOS or "<" in nome:
            erros.append(f"{x['papel']} sem nome próprio: '{x['nome']}'")
        elif nome in nomes:
            erros.append(f"nome repetido em ## Papéis: '{x['nome']}'")
        nomes.add(nome)
        if x["especialista"] not in conhecidos:
            erros.append(f"{x['papel']}: especialista '{x['especialista']}' não está no catálogo (especialistas.md ou factory/catalog.yaml)")
        else:
            erros += problemas_da_definicao(raiz, x["especialista"])
    return erros


def problemas_do_eval(texto, raiz):
    """Checkout limpo não tem build: `npm run build` vem antes de teste. Lembrete textual, não interpreta shell."""
    pacote = raiz / "package.json"
    try:
        tem_build = "build" in json.loads(pacote.read_text()).get("scripts", {})
    except (OSError, ValueError, AttributeError, TypeError):
        return []
    # cerca Markdown: até 3 espaços, ``` ou ~~~, de qualquer tamanho
    blocos = re.findall(r"^ {0,3}(`{3,}|~{3,})[ \t]*(?:bash|sh|shell)\b[^\n]*\n(.*?)^ {0,3}\1",
                        secao(texto, "Success Criteria"), re.M | re.S)
    comandos = re.sub(r"(^|\s)#.*", "", "\n".join(corpo for _, corpo in blocos))
    fim = r"(?=$|[\s;&|()<>{}'\"`])"  # o nome do script acaba aqui: build.dev e test:lint são outros
    teste = re.search(rf"\bnpm[ \t]+(run[ \t]+)?(test|e2e){fim}|\bplaywright[ \t]+test{fim}", comandos, re.M)
    build = re.search(rf"\bnpm[ \t]+run[ \t]+build{fim}", comandos, re.M)
    # playwright sem webServer no config não sobe o app: não precisa de build (lição f2, 2026-12-20)
    configs = list(raiz.glob("playwright.config.*"))
    so_playwright = bool(teste) and "playwright" in teste.group(0) and bool(configs) and not any(
        "webServer" in c.read_text(errors="ignore") for c in configs)
    if tem_build and teste and not so_playwright and not (build and build.start() < teste.start()):
        return ["eval testa sem build: ponha 'npm run build' antes de npm test/e2e em ## Success Criteria"]
    return []


def problemas_do_ciclo(texto, raiz):
    ident = re.search(r"^id:\s*T-\d{8}-(\S+)", texto, re.M)
    if not ident:
        return ["spec sem 'id: T-AAAAMMDD-slug'"]
    slug = ident.group(1)
    ciclo = re.search(r"-c(\d+)$", slug)
    ciclo = int(ciclo.group(1)) if ciclo else 1
    erros = []
    if ciclo >= 3:
        erros.append("ESTACIONAR: o ciclo novo já falhou. Sem merge; siga para a próxima folha e informe o dono")
    anterior = secao(texto, "Ciclo anterior")
    if ciclo == 2:
        erros += [f"## Ciclo anterior sem '- {c}: ...'" for c in ("causa", "correcao", "skill")
                  if not re.search(rf"^- {c}:\s*\S", anterior, re.M)]
    linhas, ruins = ledger_de(raiz)
    erros += ["factory/runs.jsonl com linha que não é JSON"] * bool(ruins)
    minhas = [r for r in linhas if r.get("task") == slug]
    reprovas = [r for r in minhas if r.get("verify") == "REFUTED"]
    motivo = achado_repetido(reprovas) or ("folha parada" if any(r.get("parada") for r in minhas) else None)
    if motivo and not any(r.get("accepted") for r in minhas):
        erros.append(f"teto: '{slug}' parou ({motivo}). " + (
            "ESTACIONAR: sem merge, siga para a próxima folha e informe o dono" if ciclo >= 2
            else f"Corrija a causa na skill e abra '{slug}-c2'"))
    return erros


def achado_repetido(reprovas):
    """Mesmo achado (sem número de linha) em duas rodadas, ou a linha do ledger marcada "repetido"."""
    if any(r.get("repetido") for r in reprovas):
        return "achado marcado como repetido"
    antes = []
    for r in reprovas:
        agora = [normal(re.sub(r":[\d,\-]+", "", f)) for f in r.get("findings") or [] if not f.lower().startswith("obs")]
        for f in agora:
            if any(difflib.SequenceMatcher(None, f, g, autojunk=False).ratio() >= 0.85 for g in antes):
                return "o mesmo achado voltou depois de corrigido: " + f[:100]
        antes += agora
    return None


def agora():
    return datetime.datetime.now().astimezone()


def ledger_de(raiz):
    """Linhas do medidor e quantas não são JSON."""
    ledger = raiz / "factory/runs.jsonl"
    linhas, ruins = [], 0
    for l in ledger.read_text().splitlines() if ledger.exists() else []:
        try:
            linhas.append(json.loads(l))
        except ValueError:
            ruins += 1
    return desempenho.sem_corrigidas(linhas), ruins


def com_piso_e2e(texto, estimate):
    """Eval com e2e (playwright) não cabe na estimativa de folha unitária: piso fixo, calculado do texto do spec."""
    return max(estimate, PISO_E2E) if "playwright test" in texto else estimate


def estimativa(linhas, size):
    medidas = [r["duration_s"] / 60 for r in linhas
               if r.get("size") == size and r.get("estimate_min") is not None and r.get("duration_s") is not None and r.get("accepted")]
    # piso da conferência: a estimativa nunca fica abaixo da conferência medida (maior das 5 últimas do tamanho)
    conf = [r["conferencia_s"] / 60 for r in linhas if r.get("size") == size and isinstance(r.get("conferencia_s"), (int, float))]
    # F9a: nem abaixo do maior ciclo medido das 5 últimas do tamanho (inclui os parados no limite): folha com eval e2e
    # leva bind + tentativa + settlement (cerca de 45 min) e a mediana das aceitas de eval unitário não cobre isso
    ciclos = [r["ciclo_s"] / 60 for r in linhas if r.get("size") == size and isinstance(r.get("ciclo_s"), (int, float))]
    piso = max(PARTIDA[size], round(max(conf[-5:]), 1) if conf else 0, round(max(ciclos[-5:]), 1) if ciclos else 0)
    piso = int(piso) if piso == int(piso) else piso
    if medidas:  # a duração medida já inclui a liquidação do loop
        return max(piso, round(statistics.median(medidas[-5:]), 1))
    # sem folha medida, o piso não conta a liquidação (cerca de 20 min): soma a mediana medida (F6h)
    liq = [r["liquidacao_s"] / 60 for r in linhas if r.get("size") == size and isinstance(r.get("liquidacao_s"), (int, float))]
    return round(piso + statistics.median(liq[-5:]), 1) if liq else piso


def raiz_e_pasta():
    raiz = Path(git(".", "rev-parse", "--show-toplevel"))
    return raiz, (raiz / git(raiz, "rev-parse", "--git-common-dir")).resolve() / "folha"


def campo(texto, nome, padrao):
    m = re.search(rf"^{nome}:\s*{padrao}", texto, re.M)
    return m.group(1) if m else None


def ler_estado(arq):
    """Estado da folha. estimate_min é sempre recalculado do medidor: editar o arquivo à mão não muda o teto."""
    e = json.loads(arq.read_text())
    e["estimate_min"] = estimativa(ledger_de(Path(e["raiz"]))[0], e["size"])
    # o piso do e2e vem do texto do spec, também aqui: o estado é recalculado a cada leitura
    spec = next(Path(e["raiz"], "cvg/tasks").glob(f"T-*-{e['task']}.md"), None)
    if spec is not None:
        e["estimate_min"] = com_piso_e2e(spec.read_text(), e["estimate_min"])
    return e


def gravar_json(arq, dado):
    """Grava o JSON em temporário exclusivo na mesma pasta e publica com os.replace: leitor nunca vê arquivo pela metade."""
    temporario = arq.with_name(f"{arq.name}.{uuid.uuid4().hex}.tmp")
    try:
        with temporario.open("x") as f:
            f.write(json.dumps(dado))
        os.replace(temporario, arq)
    except BaseException:
        try:
            temporario.unlink()
        except OSError:
            pass
        raise


def estados_abertos(pasta):
    """(arquivo, estado) das folhas abertas na pasta. Arquivo que some no meio da leitura é folha que terminou: pula."""
    lidos = []
    for arq in pasta.glob("*.json"):
        if arq.name.endswith(".teste-corrigido.json"):  # contador do teste-corrigido, não é estado de folha
            continue
        try:
            if not e_estado_de_folha(arq):  # o contador do teste-corrigido e outros JSON da pasta não têm 'raiz'
                continue
            lidos.append((arq, ler_estado(arq)))
        except FileNotFoundError:
            continue
    return lidos


def e_estado_de_folha(arq):
    e = json.loads(arq.read_text())
    return isinstance(e, dict) and "raiz" in e


def arquivo_estado(spec):
    slug = campo(Path(spec).read_text(), "id", r"T-\d{8}-(\S+)") or Path(spec).stem
    return raiz_e_pasta()[1] / f"{slug}.json", slug


def caminhos_da_spec(texto):
    dados = frontmatter_de(texto)[0] or {}
    caminhos = []
    for chave in ("touches_paths", "creates_paths"):
        lista = dados.get(chave) if isinstance(dados.get(chave), list) else []
        for declarado in lista:
            relativo = caminho_relativo(declarado)
            if relativo:
                caminho, pasta = relativo
                caminhos.append(caminho + ("/" if pasta else ""))
    return sorted(set(caminhos))


def caminhos_sobrepoem(a, b):
    for x in a or []:
        for y in b or []:
            if x == y or (x.endswith("/") and y.startswith(x)) or (y.endswith("/") and x.startswith(y)):
                return True
    return False


def ocupantes_de_caminho(pasta, raiz, caminhos, exceto=None):
    achados = []
    for arq, e in estados_abertos(pasta):
        if arq == exceto or e.get("raiz") == raiz and e.get("task") == (exceto.stem if exceto else None):
            continue
        if e.get("paths_active") and not e.get("paths_paused") and caminhos_sobrepoem(caminhos, e.get("paths")):
            achados.append((arq, e))
    return achados


def pasta_fila_caminhos(raiz):
    """Registro compartilhado pelas árvores ligadas ao mesmo repositório."""
    comum = Path(raiz, git(raiz, "rev-parse", "--git-common-dir")).resolve()
    pasta = comum / "folha" / "caminhos"
    pasta.mkdir(parents=True, exist_ok=True)
    return pasta


def nascimento_processo(pid):
    """Identidade que não se repete quando o sistema reutiliza um PID."""
    try:
        campos = Path(f"/proc/{int(pid)}/stat").read_text().rsplit(")", 1)[1].split()
    except (OSError, ValueError, IndexError):
        return None
    if len(campos) <= 19 or campos[0] in ("Z", "X"):
        return None
    return campos[19]


def estado_processo(pid):
    try:
        campos = Path(f"/proc/{int(pid)}/stat").read_text().rsplit(")", 1)[1].split()
    except (OSError, ValueError, IndexError):
        return ""
    return campos[0] if campos else ""


def arvore_de_processo(pid, nascimento):
    """Processos descendentes da execução registrada, cada um com seu próprio nascimento."""
    if nascimento_processo(pid) != str(nascimento):
        return None

    def visita(atual, esperado):
        if nascimento_processo(atual) != esperado:
            return []
        try:
            filhos = [int(x) for x in Path(f"/proc/{atual}/task/{atual}/children").read_text().split()]
        except (OSError, ValueError):
            filhos = []
        saida = [(atual, esperado)]
        for filho in filhos:
            identidade = nascimento_processo(filho)
            if identidade is not None:
                saida.extend(visita(filho, identidade))
        return saida

    return visita(int(pid), str(nascimento))


HARNESS = {"claude", "codex", "kimi", "grok"}


def processo_do_agente():
    """(pid, nascimento) do processo do agente entre os ancestrais: ele vive a sessão toda; o shell, o python e o
    timeout de um comando não. Sem agente identificado, None: a folha fica sem dono e não se fecha como órfã."""
    pid = os.getpid()
    while pid > 1:
        try:
            stat = Path(f"/proc/{pid}/stat").read_text()
            comm = stat[stat.index("(") + 1:stat.rindex(")")]
            pai = int(stat.rsplit(")", 1)[1].split()[1])
            argv = [os.path.basename(x.decode("utf-8", "replace"))
                    for x in Path(f"/proc/{pid}/cmdline").read_bytes().split(b"\0")[:2]]
        except (OSError, ValueError, IndexError):
            return None
        interpretado = argv[1:2] if argv and argv[0].startswith(("node", "python")) else []
        if HARNESS & {comm, *argv[:1], *interpretado}:
            nascimento = nascimento_processo(pid)
            return (pid, nascimento) if nascimento else None
        pid = pai
    return None


def donos_com_o_atual(donos):
    agente = processo_do_agente()
    novo = {"pid": agente[0], "nascimento": agente[1]} if agente else None
    return [*donos, novo] if novo and novo not in donos else donos


def anota_donos(a):
    """Só o comando que trabalha a folha soma dono (preflight, inicio, fundo, aceite, juiz): quem socorre não vira dono."""
    try:
        if a.acao == "fundo":
            raiz, pasta = raiz_e_pasta()
            arqs = [arq for arq, e in estados_abertos(pasta) if e.get("raiz") == str(raiz)]
        else:
            arqs = [arquivo_estado(a.spec)[0]]
        for arq in arqs:
            if arq.exists():
                anotar(arq, lambda e: e.update(donos=donos_com_o_atual(e.get("donos") or [])))
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as erro:  # sem dono gravado, nada afrouxa
        print(f"AVISO: dono da folha não gravado: {type(erro).__name__}: {erro}", file=sys.stderr)


def caminho_recibo(slug):
    return raiz_e_pasta()[1] / "recibos" / f"{slug}.json"


def guarda_recibo(slug, comando, estado):
    """O estado inteiro, no git comum, antes de qualquer linha no medidor: o fim se repete a partir dele."""
    arq = caminho_recibo(slug)
    arq.parent.mkdir(parents=True, exist_ok=True)
    gravar_json(arq, {"comando": comando, "estado": estado})


def ler_recibo(slug):
    try:
        recibo = json.loads(caminho_recibo(slug).read_text())
        return recibo if isinstance(recibo["estado"]["inicio"], str) and isinstance(recibo["estado"]["task"], str) else None
    except (OSError, ValueError, KeyError, TypeError):
        return None


def estado_para_repetir(slug):
    """(estado do recibo, linha original) da folha com ACCEPTED=1 fechada como não aceita; senão sai sem gravar."""
    recibo = ler_recibo(slug)
    if not recibo:
        sys.exit("FALHA: folha sem relógio e sem recibo legível; nada a gravar")
    e = recibo["estado"]
    if not e.get("aceito"):
        sys.exit("FALHA: a folha do recibo não teve ACCEPTED=1: o fim não se repete; nada gravado")
    da = da_folha(ledger_de(Path(e["raiz"]))[0], e["task"])
    ultima = da[-1] if da else {}
    if ultima.get("accepted") or ultima.get("corrige"):
        sys.exit("FALHA: a linha da folha já é aceita ou já é correção: o fim não se repete duas vezes; nada gravado")
    if (ultima.get("task"), ultima.get("started_at")) != (e["task"], e["inicio"]):
        sys.exit("FALHA: o recibo é de outro inicio, não o da última linha da folha no medidor; nada gravado")
    return e, ultima


def spec_da_folha(pedido):
    """`fecha-orfa <spec ou slug>`: o caminho do spec que existe, ou o do slug na árvore atual."""
    if Path(pedido).is_file():
        return pedido
    if not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", pedido):
        sys.exit(f"FALHA: '{pedido}' não é um spec que existe nem o slug de uma folha; nada gravado")
    slug = re.sub(r"^T-\d{8}-", "", pedido)
    raiz, pasta = raiz_e_pasta()
    arq = pasta / f"{slug}.json"
    dono = Path(json.loads(arq.read_text())["raiz"]) if arq.exists() else raiz
    for base in (dono, raiz):
        for sub_pasta in ("cvg/tasks", "tasks"):
            achado = next(Path(base, sub_pasta).glob(f"T-*-{slug}.md"), None)
            if achado:
                return str(achado)
    sys.exit(f"FALHA: não achei a folha nem o spec de '{slug}': passe o caminho do spec; nada gravado")


def prova_de_abandono(e):
    """A prova de que ninguém trabalha a folha; com processo vivo, ou sem dono gravado e a pasta presente, sai sem gravar."""
    donos, presente = e.get("donos") or [], Path(e["raiz"]).is_dir()
    if not donos and presente:
        sys.exit("FALHA: a folha não tem processo dono gravado e a pasta existe: sem prova de abandono, nada gravado")
    registrados = [("dono", d) for d in donos] + [("executor do ciclo", e.get("executor_ciclo"))]
    for papel, p in registrados:
        if p and nascimento_processo(p["pid"]) == str(p["nascimento"]):
            sys.exit(f"FALHA: o processo {papel} da folha está vivo (pid {p['pid']}); nada gravado")
    if (e.get("esperando") or {}).get("pid") and vivo(e["esperando"]["pid"]):
        sys.exit(f"FALHA: há rodada da folha esperando vaga (pid {e['esperando']['pid']}); nada gravado")
    arvore = hashlib.sha1(e["raiz"].encode()).hexdigest()[:8]
    for arq in raiz_e_pasta()[1].glob(f"*-{arvore}/pid"):
        if not (arq.parent / "rc").exists() and vivo(int(arq.read_text())):
            sys.exit(f"FALHA: a rodada '{arq.parent.name}' do fundo está viva; nada gravado")
    mortos = ", ".join(f"pid {d['pid']} nascido em {d['nascimento']}" for d in donos)
    quem = f"donos mortos ({mortos})" if donos else "sem dono gravado"
    return f"{quem}; pasta {'presente' if presente else 'sumida'}"


def fecha_orfa(a):
    """Fecha a folha abandonada pelo mesmo caminho do `fim` sem --aceita (mesmas travas e lição), com a prova nas notas."""
    if not a.motivo.strip():
        sys.exit("FALHA: --motivo vazio; nada gravado")
    slug = None
    if not Path(a.spec).is_file() and re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", a.spec):
        slug = re.sub(r"^T-\d{8}-", "", a.spec)
    else:
        a.spec = spec_da_folha(a.spec)
        slug = arquivo_estado(a.spec)[1]
    recibo = ler_recibo(slug)
    if not (raiz_e_pasta()[1] / f"{slug}.json").exists() and recibo and recibo.get("comando") == "fecha-orfa":
        liberar_caminhos(recibo["estado"]["raiz"], recibo["estado"]["task"], raiz_e_pasta()[0])
        print(f"FECHA_ORFA: a folha {slug} já estava fechada (recibo)")
        return 0
    if not (raiz_e_pasta()[1] / f"{slug}.json").exists():
        sys.exit(f"FALHA: não há folha aberta nem recibo de '{slug}'; nada gravado")
    a.spec = spec_da_folha(a.spec)
    a.orfa = True
    return fim(a)


def pedido_vivo(pedido):
    try:
        pid = int(pedido["pid"])
        nascimento = str(pedido["nascimento"])
    except (KeyError, TypeError, ValueError):
        return False
    return nascimento_processo(pid) == nascimento


def reserva_tem_relogio(pasta, pedido):
    """Só preserva uma reserva ativa de processo morto quando há relógio aberto para ela."""
    task, raiz = pedido.get("task"), pedido.get("raiz")
    if not isinstance(task, str) or not task or not isinstance(raiz, str) or not raiz:
        return True
    arq = pasta.parent / f"{task}.json"
    if not arq.exists():
        return False
    try:
        estado = json.loads(arq.read_text())
    except (OSError, ValueError):
        return True  # ambíguo: mantém a reserva até que o estado possa ser conferido
    return (isinstance(estado, dict) and estado.get("task") == task and
            estado.get("raiz") == raiz)


def editar_fila_caminhos(raiz, altera):
    pasta = pasta_fila_caminhos(raiz)
    with (pasta / "trava").open("a+") as trava:
        fcntl.flock(trava, fcntl.LOCK_EX)
        arq = pasta / "fila.json"
        if arq.exists():
            try:
                fila = json.loads(arq.read_text())
            except (OSError, ValueError) as e:
                sys.exit(f"FALHA: fila de caminhos ilegível; reserva mantida: {e}")
            if not isinstance(fila, list):
                sys.exit("FALHA: fila de caminhos inválida; reserva mantida")
            if any(not isinstance(x, dict) for x in fila):
                sys.exit("FALHA: fila de caminhos inválida; reserva mantida")
        else:
            fila = []
        fila = [x for x in fila if not (
            x.get("estado") == "espera" and not pedido_vivo(x) or
            x.get("estado") == "ativo" and not pedido_vivo(x) and not reserva_tem_relogio(pasta, x)
        )]
        fila = altera(fila)
        temporario = arq.with_suffix(f".tmp.{os.getpid()}")
        temporario.write_text(json.dumps(fila))
        os.replace(temporario, arq)
        return fila


def esperar_caminhos(spec, prioridade=False, retomada=None):
    """Espera a reserva serializada antes de abrir o relógio; a fila não é estado de folha."""
    raiz = Path(git(".", "rev-parse", "--show-toplevel"))
    texto = Path(spec).read_text()
    _, slug = arquivo_estado(spec)
    caminhos = caminhos_da_spec(texto)
    if not caminhos:
        return
    chave = f"{slug}:{raiz}"
    pid = os.getpid()
    nascimento = nascimento_processo(pid)
    if nascimento is None:
        sys.exit("FALHA: identidade do processo de admissão indisponível")
    def pode_retomar():
        if retomada is None:
            return False
        estado, _ = arquivo_estado(spec)
        if not estado.exists():
            return False
        e = ler_estado(estado)
        pausa = e.get("paths_pause") or {}
        return (e.get("paths_paused") and pausa.get("autorizado") and
                pausa.get("token") == retomada)

    avisado = None
    admitido = False
    handler_antigo = signal.getsignal(signal.SIGTERM)

    def cancelar(_sinal, _quadro):
        raise SystemExit(128 + signal.SIGTERM)

    signal.signal(signal.SIGTERM, cancelar)
    try:
        while True:
            resultado = {}

            def decidir(fila):
                minha = next((x for x in fila if x.get("chave") == chave), None)
                if minha and minha.get("estado") == "ativo":
                    resultado["admitido"] = True
                    if minha.get("pid") == pid and str(minha.get("nascimento")) == nascimento:
                        resultado["reserva"] = (pid, nascimento)
                    return fila
                if minha and minha.get("estado") == "pausa" and not pode_retomar():
                    resultado["pausada"] = True
                    return fila
                if retomada is not None and not pode_retomar():
                    resultado["recusada"] = True
                    return fila
                if minha and minha.get("estado") == "espera" and (minha.get("pid") != pid or
                                                                     str(minha.get("nascimento")) != nascimento):
                    resultado["bloqueio"] = minha
                    return fila
                if minha is None:
                    minha = {"chave": chave, "task": slug, "raiz": str(raiz), "paths": caminhos,
                             "prioridade": bool(prioridade), "estado": "espera", "desde": time.time(),
                             "pid": pid, "nascimento": nascimento}
                    fila.append(minha)
                elif minha.get("estado") == "pausa":
                    minha.update(estado="espera", desde=time.time(), pid=pid, nascimento=nascimento,
                                 prioridade=bool(prioridade), retomada=retomada)
                ativos = [x for x in fila if x.get("estado") == "ativo" and x.get("chave") != chave]
                anteriores = [x for x in fila if x.get("estado") == "espera" and x.get("chave") != chave
                              and ((x.get("prioridade") and not minha.get("prioridade")) or
                                   (x.get("prioridade") == minha.get("prioridade") and
                                    x.get("desde", 0) < minha.get("desde", 0)))]
                bloqueio = next((x for x in ativos + anteriores
                                 if caminhos_sobrepoem(caminhos, x.get("paths"))), None)
                if bloqueio is None:
                    minha.update(estado="ativo", paths=caminhos)
                    resultado["admitido"] = True
                    resultado["reserva"] = (pid, nascimento)
                else:
                    resultado["bloqueio"] = bloqueio
                return fila

            editar_fila_caminhos(raiz, decidir)
            if resultado.get("admitido"):
                admitido = True
                return resultado.get("reserva")
            if resultado.get("pausada"):
                sys.exit(f"FALHA: folha {slug} está pausada; use folha.py retoma com --ok-do-dono")
            if resultado.get("recusada"):
                sys.exit(f"FALHA: retomada interna não autorizada para {slug}")
            bloqueio = resultado.get("bloqueio") or {"task": slug, "paths": caminhos}
            atual = (bloqueio.get("task"), next((p for p in caminhos if any(
                caminhos_sobrepoem([p], [q]) for q in bloqueio.get("paths", []))), ""))
            if atual != avisado:
                print(f"ESPERANDO CAMINHO {atual[1]} ocupado por {atual[0]}", flush=True)
                avisado = atual
            time.sleep(.1)
    finally:
        signal.signal(signal.SIGTERM, handler_antigo)
        if not admitido:
            editar_fila_caminhos(raiz, lambda xs: [x for x in xs if not (
                x.get("chave") == chave and x.get("estado") == "espera" and
                x.get("pid") == pid and str(x.get("nascimento")) == nascimento)])


def liberar_caminhos(raiz, slug, base=None):
    chave = f"{slug}:{Path(raiz)}"  # `base`: árvore de onde rodar o git quando a da folha sumiu
    editar_fila_caminhos(base or raiz, lambda fila: [x for x in fila if x.get("chave") != chave])


def liberar_admissao_recusada(raiz, slug, reserva):
    if not reserva:
        return
    pid, nascimento = reserva
    chave = f"{slug}:{Path(raiz)}"
    editar_fila_caminhos(raiz, lambda fila: [x for x in fila if not (
        x.get("chave") == chave and x.get("estado") == "ativo" and
        x.get("pid") == pid and str(x.get("nascimento")) == str(nascimento)
    )])


def estado_caminho(raiz, slug, estado=None, prioridade=None):
    chave = f"{slug}:{Path(raiz)}"
    def muda(fila):
        for x in fila:
            if x.get("chave") == chave:
                if estado is not None:
                    x["estado"] = estado
                if prioridade is not None and x.get("estado") == "espera":
                    x["prioridade"] = prioridade
        return fila
    return editar_fila_caminhos(raiz, muda)


def executor_ciclo(e):
    registro = e.get("executor_ciclo") or {}
    try:
        pid = int(registro["pid"])
        nascimento = str(registro["nascimento"])
    except (KeyError, TypeError, ValueError):
        return None
    return (pid, nascimento) if nascimento_processo(pid) == nascimento else None


def operacao_caminho(a):
    arq, slug = arquivo_estado(a.spec)
    if a.acao == "prioriza":
        if not a.dono:
            print("FALHA: prioriza exige --dono")
            return 2
        raiz = Path(git(".", "rev-parse", "--show-toplevel"))
        fila = estado_caminho(raiz, slug, prioridade=True)
        if not any(x.get("chave") == f"{slug}:{raiz}" and x.get("estado") == "espera" for x in fila):
            print(f"FALHA: folha {slug} não está esperando caminho")
            return 2
        print(f"PRIORIDADE: {slug}")
        return 0
    if not arq.exists():
        print("FALHA: folha sem relógio")
        return 2
    e = ler_estado(arq)
    raiz = Path(e["raiz"])
    registro_executor = executor_ciclo(e)
    if not registro_executor:
        print("FALHA: executor do ciclo não está vivo com a identidade registrada")
        return 2
    pid, nascimento = registro_executor
    if a.acao == "pausa":
        if not a.aguarda_ok:
            return 2
        if e.get("paths_paused"):
            print(f"PAUSADA: {slug}")
            return 0
        processos = arvore_de_processo(pid, nascimento)
        if processos is None:
            print("FALHA: executor do ciclo mudou antes da pausa")
            return 2
        try:
            os.killpg(pid, signal.SIGSTOP)
        except ProcessLookupError:
            pass
        for alvo, identidade in processos:
            try:
                if nascimento_processo(alvo) == identidade:
                    os.kill(alvo, signal.SIGSTOP)
            except ProcessLookupError:
                pass
        limite = time.monotonic() + 2
        while True:
            if nascimento_processo(pid) != nascimento:
                print("FALHA: executor do ciclo saiu durante a pausa; caminhos mantidos")
                return 2
            atuais = arvore_de_processo(pid, nascimento) or []
            parados = all(estado_processo(alvo) in ("T", "t") for alvo, identidade in atuais
                          if nascimento_processo(alvo) == identidade)
            if parados and estado_processo(pid) in ("T", "t"):
                break
            if time.monotonic() >= limite:
                for alvo, identidade in atuais:
                    try:
                        if nascimento_processo(alvo) == identidade:
                            os.kill(alvo, signal.SIGCONT)
                    except ProcessLookupError:
                        pass
                print("FALHA: não foi possível confirmar o estacionamento; caminhos mantidos")
                return 2
            time.sleep(.01)
        anotar(arq, lambda x: x.update(paths_paused=True,
                                       paths_pause={"pid": pid, "nascimento": nascimento, "autorizado": False}))
        estado_caminho(raiz, slug, estado="pausa")
        print(f"PAUSADA: {slug}")
        return 0
    if not a.ok_do_dono:
        return 2
    pausa = e.get("paths_pause") or {}
    if not e.get("paths_paused") or (pausa.get("pid"), str(pausa.get("nascimento"))) != (pid, nascimento):
        print(f"FALHA: folha {slug} não tem pausa autorizada deste executor")
        return 2
    if pausa.get("autorizado"):
        print(f"RETOMADA: {slug}")
        return 0
    token = f"{pid}:{nascimento}:{time.monotonic_ns()}"
    anotar(arq, lambda x: x["paths_pause"].update(autorizado=True, token=token))
    try:
        subprocess.Popen([sys.executable, str(Path(__file__).resolve()), "_retoma-caminho", a.spec,
                          str(pid), nascimento, token], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL, start_new_session=True)
    except OSError as erro:
        anotar(arq, lambda x: x["paths_pause"].update(autorizado=False, token=None))
        print(f"FALHA: não foi possível enfileirar a retomada: {erro}")
        return 2
    print(f"RETOMADA: {slug}")
    return 0


def retoma_caminho(spec, pid, nascimento, token):
    arq, slug = arquivo_estado(spec)
    if not arq.exists():
        return 2
    e = ler_estado(arq)
    pausa = e.get("paths_pause") or {}
    if (not e.get("paths_paused") or not pausa.get("autorizado") or pausa.get("token") != token or
            (pausa.get("pid"), str(pausa.get("nascimento"))) != (pid, str(nascimento)) or
            nascimento_processo(pid) != str(nascimento)):
        return 2
    inicio_espera = agora()
    esperar_caminhos(spec, retomada=token)
    e = ler_estado(arq)
    pausa = e.get("paths_pause") or {}
    if (not e.get("paths_paused") or not pausa.get("autorizado") or pausa.get("token") != token or
            (pausa.get("pid"), str(pausa.get("nascimento"))) != (pid, str(nascimento)) or
            nascimento_processo(pid) != str(nascimento)):
        return 2
    processos = arvore_de_processo(pid, nascimento)
    if processos is None:
        return 2
    try:
        if nascimento_processo(pid) == str(nascimento):
            os.killpg(pid, signal.SIGCONT)
    except ProcessLookupError:
        pass
    for alvo, identidade in reversed(processos):
        try:
            if nascimento_processo(alvo) == identidade:
                os.kill(alvo, signal.SIGCONT)
        except ProcessLookupError:
            pass
    fim_espera = agora()

    def concluir(x):
        atual = x.get("paths_pause") or {}
        if (x.get("paths_paused") and atual.get("token") == token and atual.get("autorizado") and
                (atual.get("pid"), str(atual.get("nascimento"))) == (pid, str(nascimento))):
            x["espera_vaga_s"] = x.get("espera_vaga_s", 0) + max((fim_espera - inicio_espera).total_seconds(), 0)
            x["espera_fim"] = fim_espera.isoformat()
            x["paths_paused"] = False
            x.pop("paths_pause", None)

    anotar(arq, concluir)
    return 0


def folha_de(nome):
    """Folha de um ciclo ou retomada: 'x', 'x-c2', 'x-d' e 'T-20261213-x' são a mesma."""
    return re.sub(r"(-c\d+|-d)+$", "", re.sub(r"^T-\d{8}-", "", str(nome or "")))


def da_folha(linhas, slug):
    return [r for r in linhas if folha_de(r.get("task") or r.get("task_id")) == folha_de(slug)]


def ciclos_anteriores_s(linhas, slug):
    """Segundos já gastos na folha. Cada linha soma o próprio ciclo (linha antiga: duration_s)."""
    total = 0
    for r in da_folha(linhas, slug):
        s = r.get("ciclo_s", r.get("duration_s"))
        total += s if isinstance(s, (int, float)) else 0
    return total


def minutos_atras(texto):
    """Quando a folha começou, em minutos antes de agora: sem data, fuso nem calendário para errar."""
    if not re.fullmatch(r"[0-9]{1,4}", texto):
        sys.exit(f"FALHA: --ha '{texto}' não é um número inteiro de minutos (0 a 9999)")
    return agora() - datetime.timedelta(minutes=int(texto))


def com_trava(f):
    """Um inicio/fim por vez no repositório (todos os worktrees): conferir e gravar não se intercalam."""
    @functools.wraps(f)
    def travado(*a):
        pasta = raiz_e_pasta()[1]
        pasta.mkdir(parents=True, exist_ok=True)
        # Never truncate the shared lock file: its inode is the lock identity.
        with open(pasta / "trava", "a+") as trava:
            desde = time.monotonic()
            avisou = False
            metadado = pasta / "trava.meta"
            while True:
                try:
                    fcntl.flock(trava, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    espera = time.monotonic() - desde
                    if espera > 30 and not avisou:
                        dono, segurando = "processo desconhecido", espera
                        meta = None
                        try:
                            meta = json.loads(metadado.read_text())
                        except (OSError, ValueError, KeyError, TypeError):
                            pass
                        if not isinstance(meta, dict):
                            meta = None
                        stat = os.fstat(trava.fileno())
                        inode = stat.st_ino
                        try:
                            for linha in Path("/proc/locks").read_text().splitlines():
                                campos = linha.split()
                                if len(campos) < 6 or campos[1] != "FLOCK":
                                    continue
                                try:
                                    partes_lock = campos[5].split(":")
                                    major, minor, lock_inode = int(partes_lock[0], 16), int(partes_lock[1], 16), int(partes_lock[2])
                                except (ValueError, TypeError, IndexError):
                                    continue
                                if (major, minor, lock_inode) == (os.major(stat.st_dev), os.minor(stat.st_dev), inode):
                                    dono = f"PID {campos[4]}"
                                    if meta and str(meta.get("pid")) == campos[4]:
                                        try:
                                            segurando = max(0, time.time() - float(meta["since"]))
                                        except (ValueError, TypeError, KeyError):
                                            pass
                                    else:
                                        meta = None
                                    break
                        except (OSError, ValueError, TypeError):
                            pass
                        print(f"AVISO: trava comum ocupada por {dono} há {segurando:.0f} s; continuo aguardando", file=sys.stderr)
                        avisou = True
                    time.sleep(0.1)
            temporario = metadado.with_name(f"{metadado.name}.{os.getpid()}.tmp")
            try:
                temporario.write_text(json.dumps({"pid": os.getpid(), "since": time.time()}))
                os.replace(temporario, metadado)
            except OSError:
                try:
                    temporario.unlink()
                except OSError:
                    pass
            try:
                return f(*a)
            finally:
                try:
                    metadado.unlink()
                except OSError:
                    pass
    return travado


@com_trava
def _iniciar_reservado(spec, ha=None, reserva=None):
    arq, slug = arquivo_estado(spec)
    raiz = raiz_e_pasta()[0]
    try:
        return _abrir_reservado(spec, ha)
    except BaseException:
        if reserva and not arq.exists():
            liberar_admissao_recusada(raiz, slug, reserva)
        raise


def _abrir_reservado(spec, ha=None):
    desde = minutos_atras(ha) if ha is not None else None
    arq, slug = arquivo_estado(spec)
    if desde and da_folha(ledger_de(raiz_e_pasta()[0])[0], slug):
        sys.exit("FALHA: --ha só vale no primeiro ciclo: os já gravados são somados pelo fim")
    if not arq.exists():
        raiz = raiz_e_pasta()[0]
        size = campo(Path(spec).read_text(), "effort", r"(XS|S)\b")
        if not size:
            sys.exit("FALHA: effort precisa ser XS ou S para estimar a folha")
        arq.parent.mkdir(parents=True, exist_ok=True)
        # ciclos de uma folha são em série: com um relógio só, nada se sobrepõe nem é somado duas vezes
        abertos = [f.stem for f in arq.parent.glob("*.json") if folha_de(f.stem) == folha_de(slug)]
        if abertos:
            sys.exit(f"FALHA: a folha já tem relógio aberto em '{abertos[0]}': feche com folha.py fim antes")
        r = receita.da_folha(Path(spec).read_text(), ledger_de(raiz)[0], raiz=raiz)  # o laço começa com esta receita (B-9)
        abertura = agora()  # B-3: a tarefa que a sessão aponta nesta hora é a da folha; --ha só recua o início, não a abertura
        gravar_json(arq, {"task": slug, "raiz": str(raiz), "size": size,
                          "estimate_min": estimativa(ledger_de(raiz)[0], size),
                          "inicio": abertura.isoformat(), "aberta_em": abertura.isoformat(), "vereditos": [],
                          "sessao_evento": desempenho.quem_sou(),
                          "supervisor": supervisor_da_sessao(Path(spec).read_text()),
                          "donos": donos_com_o_atual([]),
                          "receita": {"versao": r["versao"], "lado": r["lado"]} if r else None})
    e = ler_estado(arq)
    # o tamanho segue o effort do spec: reclassificar XS→S depois de ligar o relógio não deixa o teto preso no XS
    # (loja-aurora automate-prints-saida, 2026-12-16: spec virou S, o relógio ficou em 10/20 min e cortou o aceite)
    size = campo(Path(spec).read_text(), "effort", r"(XS|S)\b")
    if size and size != e["size"]:
        e["size"] = size
        gravar_json(arq, e)
        e = ler_estado(arq)
    if desde and desde < datetime.datetime.fromisoformat(e["inicio"]):  # só recua
        e["inicio"] = desde.isoformat()
        gravar_json(arq, e)
    piso = com_piso_e2e(Path(spec).read_text(), e["estimate_min"])
    if piso != e["estimate_min"]:
        e["estimate_min"] = piso
        gravar_json(arq, e)
    print(f"ESTIMATIVA={e['estimate_min']} min ({e['size']}), limite duro {2 * e['estimate_min']} min, início {e['inicio']}")
    return arq, e


def iniciar(spec, ha=None):
    reserva = esperar_caminhos(spec)
    return _iniciar_reservado(spec, ha, reserva)


def trecho_de_espera(atual, t):
    """(início, fim) em segundos da espera por vaga em curso, ou None. Quem morreu na fila sem fechar a espera
    (SIGKILL) conta até `visto`, a última vez que vaga.py o viu esperando."""
    if not atual:
        return None
    inicio = datetime.datetime.fromisoformat(atual["desde"]).timestamp()
    if vivo(atual["pid"]):
        return inicio, t.timestamp()
    return inicio, datetime.datetime.fromisoformat(atual.get("visto", atual["desde"])).timestamp()


def espera_s(e, t):
    """Segundos de espera por vaga: os acumulados e a espera em curso (ou a de quem morreu na fila)."""
    trecho = trecho_de_espera(e.get("esperando"), t)
    return e.get("espera_vaga_s", 0) + (max(trecho[1] - trecho[0], 0) if trecho else 0)


def trechos_de_espera(e, t):
    """A espera por vaga da folha como trechos em segundos: o bloco acumulado e a que ainda corre (ou correu)."""
    trecho = trecho_de_espera(e.get("esperando"), t)
    return desempenho.bloco_de_espera(e) + ([trecho] if trecho else [])


def sobra_da_folha(e, t):
    """Segundos que sobram do teto (2 x estimativa) da folha. A espera por vaga e a pausa do Orca não entram no gasto."""
    gasto = (t - datetime.datetime.fromisoformat(e["inicio"])).total_seconds()
    return teto_da_folha(e)[0] * 60 - gasto + espera_s(e, t) + pausa_da_folha(e, t)[0]


def sessao_da_folha(e):
    """Identidade da sessão que abriu o relógio, mesmo se a sessão atual mudou de tarefa."""
    sessao = e.get("sessao_evento")
    if isinstance(sessao, dict) and sessao:
        return {campo: sessao[campo] for campo, _, _ in desempenho.SESSAO if sessao.get(campo)}
    supervisao = e.get("supervisor") or {}
    return {"sessao": supervisao["sessao"]} if supervisao.get("sessao") else desempenho.quem_sou()


def pausa_da_folha(e, t, ia_parar=False):
    """(segundos, fim da última) da pausa na folha. O Orca só é lido com o relógio cru no previsto ou se ia sair PARADO."""
    inicio = datetime.datetime.fromisoformat(e["inicio"])
    if not ia_parar and (t - inicio).total_seconds() - espera_s(e, t) < e["estimate_min"] * 60:
        return 0, None
    sessao, atuais = sessao_da_folha(e), desempenho.quem_sou()
    valores = {var: os.environ.get(var) for _, _, var in desempenho.SESSAO}
    try:
        for campo, _, var in desempenho.SESSAO:
            if sessao.get(campo):
                os.environ[var] = sessao[campo]
            else:
                os.environ.pop(var, None)
        return desempenho.pausa_da_sessao(inicio.timestamp(), t.timestamp(), trechos_de_espera(e, t))
    finally:
        for _, _, var in desempenho.SESSAO:
            if valores[var] is None:
                os.environ.pop(var, None)
            else:
                os.environ[var] = valores[var]


def incidente_medido(e, t):
    """Identidade causal da última pausa Orca ou do atraso medido desta folha."""
    pausa, fim_pausa = pausa_da_folha(e, t, ia_parar=True)
    comum = {"projeto": projeto_de(Path(e["raiz"])), "folha": e["task"], "inicio": e["inicio"],
             "sessao": sessao_da_folha(e)}
    if pausa > 0 and fim_pausa is not None:
        sessao = sessao_da_folha(e)
        valores = {var: os.environ.get(var) for _, _, var in desempenho.SESSAO}
        try:
            for campo, _, var in desempenho.SESSAO:
                if sessao.get(campo):
                    os.environ[var] = sessao[campo]
                else:
                    os.environ.pop(var, None)
            minha = desempenho.da_sessao(desempenho.quem_sou())
            trechos = desempenho.pausas(minha[0], t.timestamp()) if minha else None
            if not trechos:
                return None
            inicios = [a for a, _ in trechos if a < t.timestamp()]
            if not inicios:
                return None
            inicio_pausa = max(inicios)
            return {**comum, "tipo": "pausa", "pausa_inicio_ms": int(round(inicio_pausa * 1000))}
        finally:
            for _, _, var in desempenho.SESSAO:
                if valores[var] is None:
                    os.environ.pop(var, None)
                else:
                    os.environ[var] = valores[var]
    gasto = (t - datetime.datetime.fromisoformat(e["inicio"])).total_seconds() - espera_s(e, t) - pausa
    if gasto > e["estimate_min"] * 60:
        return {**comum, "tipo": "atraso", "pausa_fim_ms": None}
    return None


def incidente_pendente(e, t):
    """Identidade do evento sem regra oficial correspondente, ou None."""
    incidente = incidente_medido(e, t)
    if not incidente:
        return None
    if incidente["tipo"] == "pausa":
        _, fim_pausa = pausa_da_folha(e, t, ia_parar=True)
        if fim_pausa == t.timestamp():
            return incidente  # o Orca ainda marca a pausa como aberta; a retomada não aconteceu
    return None if licao.incidente_liberado(incidente, licao.CAUSA_TETO) else incidente


def mensagem_licao_pendente(incidente, spec="<spec>"):
    """Mensagem estável para os gates de retomada, fechamento e início do fundo."""
    marca = (f" pausa_inicio_ms={incidente['pausa_inicio_ms']}" if incidente["tipo"] == "pausa" else "")
    return (f"LIÇÃO PENDENTE causa={licao.CAUSA_TETO} evento={incidente['tipo']}{marca}. "
            f"Rode: python3 bin/folha.py licao {spec} --causa {licao.CAUSA_TETO} "
            "--regra \"<regra medida>\" --onde <skill>")


def relogio_da_tarefa(raiz):
    """(no_teto, texto) do relógio da tarefa desta sessão, ou None; espera das folhas abertas deste worktree não conta."""
    t = agora()
    pasta = Path(git(raiz, "rev-parse", "--path-format=absolute", "--git-common-dir"), "folha")
    abertas = [e for _, e in estados_abertos(pasta)]
    esperas = [x for e in abertas if e.get("raiz") == str(raiz) for x in trechos_de_espera(e, t)]
    return desempenho.relogio_da_tarefa(ledger_de(Path(raiz))[0], esperas, t.timestamp())


def sem_teto(e):
    """A folha como o aceite a vê: o corte é o prazo do fundo, não o teto da folha (B-2, B-3). Só em memória."""
    return {**e, "sem_teto": True}


def recusas_e_revisoes():
    """Os fatos 'recusa' e 'revisao' do desempenho.jsonl, na ordem do arquivo (ordem de append, B-2). O desempenho.py não
    lê a recusa (não está em FATOS): quem lê é a folha. O projeto sai com o nome que o desempenho.py dá (apelido vira id)."""
    arq = desempenho.pasta() / "desempenho.jsonl"
    texto = arq.read_bytes().decode("utf-8", "replace") if arq.exists() else ""
    ids = desempenho.apelidos(desempenho.factories() or {})
    lidos = []
    for linha in texto.split("\n"):  # split("\n"): splitlines quebraria no U+2028 que o JSON guarda sem escape
        try:
            dado = json.loads(linha)
        except (ValueError, RecursionError):
            continue
        if isinstance(dado, dict) and dado.get("fato") in ("recusa", "revisao"):
            if isinstance(dado.get("projeto"), str):
                dado["projeto"] = ids.get(dado["projeto"], dado["projeto"])
            lidos.append(dado)
    return lidos


def segundo(hora):
    """A hora como segundo inteiro desde 1970, ou None. Hora gravada ao segundo e hora com microssegundo se comparam no segundo."""
    s = desempenho.segundos(hora)
    return None if s is None else math.floor(s)


def mesma_folha(fato, e):
    """O fato é desta folha: mesma folha, raiz e início (cada ciclo tem o seu início)."""
    return fato.get("folha") == folha_de(e["task"]) and fato.get("raiz") == e["raiz"] and fato.get("inicio") == e["inicio"]


def recusa_da_folha(e):
    """A recusa real deste ciclo, ou None. Um ciclo tem uma recusa só: repetir a conferência não copia."""
    return next((f for f in recusas_e_revisoes() if f["fato"] == "recusa" and mesma_folha(f, e)), None)


def tarefa_da_folha(e):
    """(tarefa, fato que dá o projeto) que a sessão apontava quando a folha abriu, ou None (B-3). Trocar de tarefa depois não
    muda a folha: só contam os fatos gravados até `aberta_em` (folha antiga, sem ele: até o início)."""
    ate = desempenho.segundos(e.get("aberta_em", e["inicio"]))
    if ate is None:
        return None
    quem = desempenho.quem_sou()
    antes = [f for f in desempenho.fatos()
             if f.get("quando") != "depois" and (h := desempenho.segundos(f.get("hora"))) is not None and h <= ate]
    meus = [f for f in antes if f.get("fato") in ("estimativa", "assume", "revisao")
            and any(f.get(campo) == valor for campo, valor in quem.items())]
    if not meus:
        return None
    n = meus[-1]["tarefa"]
    com_relogio = [f for f in antes if f.get("tarefa") == n and desempenho.numero_valido(f.get("previsto_min"))
                   and desempenho.numero_valido(f.get("teto_min"))]
    base = next((f for tipo in ("revisao", "estimativa") for f in reversed(com_relogio) if f.get("fato") == tipo), None)
    return n, base


def comando_de_revisao(projeto="<projeto>", tarefa="<tarefa>"):
    eu = f"python3 {shlex.quote(str(Path(__file__).resolve().with_name('desempenho.py')))}"
    return f"{eu} estima {projeto} {tarefa} --pontos N --razao '…' --revisao '<o que houve>' --causa <código>"


def registra_recusa(e, gasto, limite):
    """Grava a recusa real no primeiro PARAR do limite (B-1): folha, tarefa, projeto, sessão e hora. Sem sessão com estimativa, não grava."""
    antes = recusa_da_folha(e)
    if antes:
        return antes
    quem = desempenho.quem_sou()
    minha = tarefa_da_folha(e)  # a tarefa da sessão na hora em que a folha abriu (B-3), não a de agora
    if not minha or not minha[1] or not minha[1].get("projeto"):
        return None
    fato = {"fato": "recusa", "folha": folha_de(e["task"]), "raiz": e["raiz"], "inicio": e["inicio"],
            "projeto": minha[1]["projeto"], "tarefa": minha[0], **quem,
            "hora": agora().isoformat(), "gasto_min": round(gasto, 1), "limite_min": limite}
    desempenho.acrescenta("desempenho.jsonl", fato)
    return fato


def texto_da_recusa(e, gasto, limite):
    """A recusa com a identidade completa e o comando oficial de revisão (B-1). Sem identidade, o comando sai com as lacunas."""
    fato = registra_recusa(e, gasto, limite)
    if not fato:
        return "revisão oficial: " + comando_de_revisao()
    sessao = ", ".join(f"{campo}={fato[campo]}" for campo, _, _ in desempenho.SESSAO if campo in fato)
    return (f"recusa real: folha {fato['folha']}, tarefa {fato['tarefa']}, projeto {fato['projeto']}, sessão {sessao}, "
            f"às {fato['hora']}; revisão oficial: " + comando_de_revisao(fato["projeto"], fato["tarefa"]))


def revisao_valida(f):
    """Revisão com tarefa inteira, previsto não negativo e hora legível: a que pode atender uma recusa."""
    return (type(f.get("tarefa")) is int and desempenho.numero_valido(f.get("previsto_min")) and f["previsto_min"] >= 0
            and segundo(f.get("hora")) is not None)


def recusa_completa(f):
    """Recusa com a identidade da folha (folha, raiz, início), tarefa, projeto e hora. Recusa sem folha (legado) não consome revisão."""
    return all(campo in f for campo in ("folha", "raiz", "inicio", "tarefa", "projeto")) and segundo(f.get("hora")) is not None


def mesma_tarefa_projeto_sessao(recusa, revisao):
    """A revisão é da tarefa, do projeto e da sessão da recusa (B-3)."""
    quem = {campo: recusa[campo] for campo, _, _ in desempenho.SESSAO if campo in recusa}
    return (revisao.get("tarefa") == recusa["tarefa"] and revisao.get("projeto") == recusa["projeto"]
            and all(revisao.get(campo) == valor for campo, valor in quem.items()))


def consumo_das_revisoes(lidos):
    """{posição da recusa: revisão que a atende}, no ledger inteiro, na ordem de append (B-1, B-2). Cada revisão atende a
    recusa mais antiga ainda sem revisão, da mesma tarefa, projeto e sessão, gravada no mesmo segundo ou depois. No mesmo
    segundo vale a ordem do arquivo: a revisão que veio antes da recusa não conta. Cada recusa consome no máximo uma.
    Tradeoff: recusa de folha abandonada, sem revisão, absorve a próxima revisão da mesma tarefa (regra da spec: a mais
    antiga elegível). Se o dono quiser só folha ainda aberta, a elegibilidade muda aqui."""
    atende, pendentes = {}, []
    for i, f in enumerate(lidos):
        if f["fato"] == "recusa":
            if recusa_completa(f):
                pendentes.append(i)
        elif revisao_valida(f):
            for j in pendentes:
                if mesma_tarefa_projeto_sessao(lidos[j], f) and segundo(f["hora"]) >= segundo(lidos[j]["hora"]):
                    atende[j] = f
                    pendentes.remove(j)
                    break
    return atende


def saldo_da_revisao(e):
    """(saldo em min, fato da revisão) que a revisão oficial dá à folha, ou None: só a revisão que consumo_das_revisoes
    atribui à recusa desta folha (B-1, B-3). Estimativa antes da recusa, outra tarefa, projeto, sessão ou folha não dão saldo.
    O saldo é o previsto_min dela; o teto_min fica no ledger. O teto anterior e o gasto não mudam."""
    lidos = recusas_e_revisoes()
    pos = next((i for i, f in enumerate(lidos) if f["fato"] == "recusa" and mesma_folha(f, e)), None)
    revisao = consumo_das_revisoes(lidos).get(pos) if pos is not None else None
    return (revisao["previsto_min"], revisao) if revisao else None


def teto_da_folha(e):
    """(limite duro em min, saldo ou None): 2 x estimativa, mais o saldo da revisão oficial (ver saldo_da_revisao)."""
    if e.get("sem_teto"):
        return 2 * e["estimate_min"], None
    saldo = saldo_da_revisao(e)
    return 2 * e["estimate_min"] + (saldo[0] if saldo else 0), saldo


def gasto_da_folha(e, t):
    """Minutos que a folha gastou até t: o relógio menos a espera por vaga e a pausa do Orca (o que o teto conta)."""
    return (t - datetime.datetime.fromisoformat(e["inicio"])).total_seconds() / 60 - (espera_s(e, t) + pausa_da_folha(e, t)[0]) / 60


def checar(e):
    """(PARAR|PARADO|CONFIRA|AVISO, motivo) da folha aberta. Com sem_teto(e), o estouro do teto não para."""
    t = agora()
    inicio = datetime.datetime.fromisoformat(e["inicio"])
    minutos = lambda desde: (t - desde).total_seconds() / 60
    gasto, previsto = gasto_da_folha(e, t), e["estimate_min"]
    limite, saldo = teto_da_folha(e)
    avisos = []
    refutados = [{"findings": v["achados"]} for v in e["vereditos"] if v["veredito"] == "REFUTED"]
    repetido = achado_repetido(refutados)
    if repetido:
        avisos.append(("PARAR", repetido))
    if not e.get("sem_teto") and gasto >= limite:
        avisos.append(("PARAR", f"{gasto:.0f} min, limite duro é {limite}; {texto_da_recusa(e, gasto, limite)}"))
    elif gasto >= previsto:
        avisos.append(("CONFIRA", f"{gasto:.0f} min, estimativa era {previsto}: confira o progresso"))
    if saldo:  # B-2: o gasto anterior fica como está; o teto anterior, como histórico
        avisos.append(("AVISO", f"saldo adicional: {saldo[0]:g} min (revisão oficial da tarefa {saldo[1]['tarefa']}, "
                                f"de {saldo[1]['hora']}); histórico: {gasto:.0f} min gastos, teto anterior {2 * previsto} min; "
                                f"saldo remanescente: {max(limite - gasto, 0):.0f} min"))
    marcos = [inicio, *(datetime.datetime.fromisoformat(v["t"]) for v in e["vereditos"])]
    commit = subprocess.run(["git", "log", "-1", "--format=%cI"], cwd=e["raiz"], text=True, capture_output=True).stdout.strip()
    if commit:
        marcos.append(datetime.datetime.fromisoformat(commit))
    # o fim da última espera é um marco, e quem está esperando vaga não está parado
    if e.get("espera_fim"):
        marcos.append(datetime.datetime.fromisoformat(e["espera_fim"]))
    esperando = e.get("esperando") and vivo(e["esperando"]["pid"])
    parado = 0 if esperando else minutos(max(marcos))
    if parado >= PARADO_MIN:  # o fim da última pausa também é um marco
        fim_pausa = pausa_da_folha(e, t, ia_parar=True)[1]
        if fim_pausa:
            parado = min(parado, minutos(datetime.datetime.fromtimestamp(fim_pausa, datetime.timezone.utc)))
    if parado >= PARADO_MIN:
        avisos.append(("PARADO", f"{parado:.0f} min sem commit nem veredito: veja o log e o processo agora"))
    return avisos


def parar(avisos):
    return any(n == "PARAR" for n, _ in avisos)


def mostrar(avisos):
    for nivel, motivo in avisos:
        print(f"{nivel}: {motivo}")
    if parar(avisos):
        print("Sem merge. Ache a causa, corrija com gate/spec, grave na skill e abra o ciclo -c2 (no -c2, estacione e informe).")


def progresso(a):
    arq, _ = arquivo_estado(a.spec)
    if not arq.exists():
        sys.exit("FALHA: folha sem relógio; rode folha.py preflight")
    e = ler_estado(arq)
    avisos = checar(e)
    mostrar(avisos)
    tarefa = relogio_da_tarefa(e["raiz"])
    if tarefa:
        print(("FALHA: " if tarefa[0] else "AVISO: ") + tarefa[1])
    teto = teto_da_tarefa(e["raiz"])  # B-4 (30/12): passou avisa; dobro manda parar e avisar o coordenador
    texto_teto = conta.texto_da_faixa(teto["faixa"], teto["usd"], teto["faltam"]) if teto else ""
    if texto_teto:
        print(texto_teto)
    falhou = (any(n in ("PARAR", "PARADO") for n, _ in avisos) or bool(tarefa and tarefa[0])
              or bool(teto and teto["faixa"] == "dobro"))
    print("PROGRESSO=" + ("FALHOU" if falhou else "OK"))
    return 1 if falhou else 0


def base_certa(raiz, spec, base):
    """Base do juiz: um commit de bind (cvg/execution/<id>). Sem --base, deriva; base errada é recusada.

    Uma regra só: a base contém um bind e, entre qualquer bind e ela, não há commit com código (senão ele escapa do juiz).
    """
    ident = campo((Path(raiz) / spec).read_text(), "id", r"""["']?(T-\d{8}-[^\s"']+)""")
    pasta = f"cvg/execution/{ident}"
    if base:  # SHA fixo já aqui: o aceite roda depois, e HEAD ou um ramo podem ter andado
        base = subprocess.run(["git", "rev-parse", "--verify", "-q", f"{base}^{{commit}}"], cwd=raiz,
                              text=True, capture_output=True).stdout.strip() or base
    binds = git(raiz, "log", "--full-history", "--topo-order", "--format=%H", "--", pasta).split() if ident else []
    if not binds:
        if base:
            return base
        sys.exit(f"FALHA: sem commit de bind em {pasta if ident else 'cvg/execution (spec sem id)'}: passe --base")

    def contem(commit, em):
        return not subprocess.run(["git", "merge-base", "--is-ancestor", commit, em], cwd=raiz).returncode

    def serve(c):  # commit a commit, inclusive merges: código revertido ou desfeito num merge também conta
        # sem filtro de caminho no git: a simplificação de histórico dele pode omitir um merge que muda código
        return any(contem(b, c) for b in binds) and all(
            n.lstrip("\n").startswith(("cvg/", "factory/")) for b in binds
            for n in git(raiz, "log", "--diff-merges=separate", "--no-renames", "--format=", "--name-only", "-z",
                         f"{b}..{c}").split("\0") if n.strip("\n"))

    certa = next((b for b in binds if serve(b)), None)  # o bind mais novo que serve
    if base is not None and serve(base):
        return base
    if not certa:
        sys.exit(f"FALHA: binds em ramos com código, nenhum serve de base (refazer o bind não resolve): numa branch nova, faça o bind em {pasta} antes do código e reaplique os commits")
    if base is not None:
        sys.exit(f"FALHA: --base {base} é anterior ao bind ou já contém código da folha; use --base {certa} (ou omita)")
    print("base do juiz (bind):", certa)
    return certa


FOLGA_RELOGIO_S = 10  # o relógio desta máquina volta 1,5 s a cada 32


def historico_reescrito(raiz, base, estado):
    """Depois de um veredito, commit só se acrescenta: teste nascido de achado não entra antes do bind."""
    vereditos = ler_estado(estado)["vereditos"] if estado.exists() else []
    if any("heads" not in v for v in vereditos):  # ERROR antigo também: podia ser um veredito tardio  # falha fechada: sem o commit não há como provar que ele continua lá
        sys.exit("FALHA: veredito gravado sem o commit julgado (folha.py antigo): feche com folha.py fim e abra o ciclo -c2")
    atual = git(raiz, "rev-parse", "HEAD")  # um só: as conferências não misturam dois HEADs
    for head in (h for v in vereditos for h in v.get("heads") or []):
        if subprocess.run(["git", "merge-base", "--is-ancestor", head, atual], cwd=raiz, capture_output=True).returncode:
            sys.exit(f"FALHA: histórico reescrito: o commit julgado {head[:9]} não está mais no HEAD. "
                     f"Volte a ele (git reset --keep {head[:9]}) e acrescente commits por cima; "
                     "se o HEAD foi reescrito durante o juiz, feche com folha.py fim e abra o ciclo -c2")
    if subprocess.run(["git", "merge-base", "--is-ancestor", base, atual], cwd=raiz, capture_output=True).returncode:
        sys.exit(f"FALHA: histórico reescrito: a base {base[:9]} (bind) saiu do HEAD")
    # sem veredito gravado: rebase conserva a data de autor, então commit local "do futuro" antes do bind foi movido
    quando = int(git(raiz, "log", "-1", "--no-show-signature", "--format=%at", base))
    movidos = [l.split()[0] for l in git(raiz, "log", "--no-show-signature", "--no-merges", "--format=%h %at", base, "--not", "--remotes").splitlines()
               # ponytail: commit movido com menos de 10 s de diferença passa
               if int(l.split()[1]) > quando + FOLGA_RELOGIO_S]
    if movidos:
        sys.exit(f"FALHA: histórico reescrito: commit(s) {movidos} são mais novos que o bind e estão antes dele")


def juiz_pedido(a):
    """Juiz desligado por padrão (dono, 14/12): só roda com --juiz codex ou FABRICA_JUIZ=codex."""
    pedido = getattr(a, "juiz", None) or os.environ.get("FABRICA_JUIZ", "").strip() or None
    if pedido not in (None, "codex"):
        sys.exit(f"FALHA: juiz {pedido!r} não existe; peça com --juiz codex ou FABRICA_JUIZ=codex")
    return pedido


def julgar(spec, base, cwd, env, estado):
    """Roda o juiz, grava o veredito no estado da folha e devolve (veredito, saída)."""
    cmd = ["cvg", "verify", "--task", str(spec), "--judge", "codex", "--base", base, "--timeout", str(JUIZ_S)]
    print("+", " ".join(cmd), flush=True)
    head = git(cwd, "rev-parse", "HEAD")  # antes: o HEAD pode andar enquanto o juiz roda
    antes = time.monotonic()
    r = subprocess.run(cmd, cwd=cwd, env=env, text=True, errors="replace", stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    segundos = time.monotonic() - antes
    avisos = []  # nada se imprime antes de gravar: saída fechada (| head) não pode perder a rodada
    m = re.search(r"^CHECK_VERIFY=(\w+)", r.stdout, re.M)
    veredito = m.group(1) if m and (r.returncode == 0) == (m.group(1) != "REFUTED" and m.group(1) != "ERROR") else "ERROR"
    heads = [head]  # toda rodada protege o commit, até ERROR: nenhuma falha do juiz abre brecha para reescrever
    if segundos > JUIZ_S:
        veredito = "ERROR"  # veredito tardio não libera nada
        avisos.append(f"PARADO: juiz levou {segundos:.0f}s (máximo {JUIZ_S}): diff grande demais, base errada ou juiz preso")
    depois = git(cwd, "rev-parse", "HEAD")
    if depois != head:  # não se sabe qual dos dois o juiz viu: não vale, e nenhum dos dois pode sumir
        veredito, heads = "ERROR", [head, depois]  # o juiz pode ter visto qualquer um: os dois ficam protegidos
        avisos.append(f"PARADO: o HEAD mudou durante o juiz ({head[:9]} -> {depois[:9]}): julgue de novo")
    anotar(estado, lambda e: e["vereditos"].append({"t": agora().isoformat(), "veredito": veredito, "segundos": round(segundos), "heads": heads,
                    "achados": re.findall(r"^  - (.+)$", r.stdout, re.M)}))
    saida = re.sub(r"^CHECK_VERIFY=\w+", f"CHECK_VERIFY={veredito}", r.stdout, flags=re.M)  # invalidado não sai UPHELD
    print("\n".join([saida, *avisos]), flush=True)
    return veredito


@com_trava
def anotar(estado, muda):
    """Ler, mudar e gravar sob a trava: juiz e aceite ao mesmo tempo não perdem veredito."""
    if not estado.exists():  # fechada no meio: veredito sem onde ficar não libera nada
        sys.exit("FALHA: folha sem relógio; o veredito não foi gravado e não vale")
    e = ler_estado(estado)
    muda(e)
    gravar_json(estado, e)


def juiz(a):
    if not juiz_pedido(a):  # nada roda: nem relógio, nem codex
        print(f"JUIZ=DESLIGADO {DESLIGADO} (14/12); só com --juiz codex ou FABRICA_JUIZ=codex")
        return 0
    arq, e = iniciar(a.spec)
    if parar(checar(e)):
        mostrar(checar(e))
        return 1
    env = {**os.environ}
    env.setdefault("CVG_HOME", str(Path(__file__).resolve().parent.parent / ".agents"))
    raiz = raiz_e_pasta()[0]
    base = base_certa(raiz, Path(a.spec).resolve(), a.base)
    historico_reescrito(raiz, base, arq)
    recibo_comitado(raiz, Path(a.spec).resolve())
    veredito = julgar(a.spec, base, raiz, env, arq)
    historico_reescrito(raiz, base, arq)  # de novo: o HEAD pode ter sido reescrito durante o juiz
    avisos = checar(ler_estado(arq))
    mostrar(avisos)
    return 0 if veredito == "UPHELD" and not parar(avisos) else 1


def supervisor_da_sessao(texto):
    """F29: quem abriu a folha (sessão do Claude Code e o especialista do ## Papéis). A lição de causa fora do código vai a ele."""
    sup = next((x for x in papeis_de(texto) if x["papel"] == "supervisor"), None)
    return {"sessao": os.environ.get("CLAUDE_CODE_SESSION_ID", ""), "especialista": sup["especialista"] if sup else ""}


def especialista_do_supervisor(e):
    """F29: o especialista de quem abriu a folha, se o fim roda na mesma sessão do Claude Code; senão '' (sem registro).
    Vale o do registro de nascimentos da sessão; só na falta dele, o do ## Papéis (F66, B-7)."""
    sup = e.get("supervisor") or {}
    sessao = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    if not sessao or sessao != sup.get("sessao"):
        return ""
    try:
        nascimentos = linhas_de_nascimento(registro())
    except OSError as erro:
        print(f"AVISO: registro de nascimentos não foi lido ({erro}); vale o ## Papéis", file=sys.stderr)
        nascimentos = []
    nascido = next((l.get("especialista") for l in nascimentos if isinstance(l, dict)
                    and l.get("papel") == "supervisor" and l.get("sessao") == sessao), "")
    return nascido or sup.get("especialista", "")


def recusas_da_parte(e, a, agentes):
    """B-1 e B-2: o aceite recusa código sem WORKER, texto sem motivo e agente solto sem motivo.
    Devolve (falha, notas): falha vazia passa; notas vão para o medidor. Nada é gravado aqui."""
    notas = []
    if e.get("base") and not e.get("executores"):  # sem base no estado (folha antiga), não há o que comparar
        mudados = mudancas_desde(Path(e["raiz"]), e["base"])
        codigo = [n for n in mudados if not n.endswith(".md")]
        if codigo:
            return (f"FALHA: a parte mudou código ({', '.join(codigo[:5])}) sem WORKER no registro: "
                    "rode o especialista de código antes do aceite. Nada gravado", notas)
        if mudados:
            if not a.sem_worker.strip():
                return ('FALHA: a parte só mudou texto e não tem WORKER: diga por que com --sem-worker "<motivo>". '
                        "Nada gravado", notas)
            notas.append(f"sem worker: {a.sem_worker.strip()}")
    if agentes:
        if not (a.agente_solto or "").strip():
            return (f"FALHA: a conversa do SUPERVISOR abriu {agentes} agente(s) sem especialista (claude -p, codex exec "
                    'ou worker-start sem Papel:): diga por que com --agente-solto "<motivo>". Nada gravado', notas)
        notas.append(f"agente solto: {a.agente_solto.strip()}")
    return "", notas


def resumo_do_supervisor(dados, avisos, agentes):
    """As linhas do fim sobre o SUPERVISOR: custo, sem preço, aviso acima de US$ 1,15 e agentes soltos (F89)."""
    if dados is None:
        return ["SUPERVISOR: não medido (" + "; ".join(avisos) + ")"]
    linhas = [f"SUPERVISOR: US$ {conta.dinheiro(dados['usd'])} em {dados['respostas']} resposta(s)"]
    if dados["sem_preco"]:
        modelos = ", ".join(f"{m} ({n})" for m, n in dados["sem_preco_modelos"].items())
        linhas.append(f"sem preço: {dados['sem_preco']} resposta(s) de {modelos}; fora do custo, com os tokens")
    if dados["usd"] > conta.AVISO_USD:
        mais = max(dados["modelos_usd"], key=dados["modelos_usd"].get, default="?")
        linhas.append(f"AVISO: o SUPERVISOR gastou US$ {conta.dinheiro(dados['usd'])} nesta parte, acima de "
                      f"US${conta.dinheiro(conta.AVISO_USD)}; o modelo que mais pesou foi {mais}")
    if agentes:
        linhas.append(f"agentes sem especialista nesta parte: {agentes}")
    return linhas + [f"AVISO: {a}" for a in avisos]


def gasto_da_conversa(sessao_, desde, ate):
    """US$ do SUPERVISOR (ou de um executor) e dos subagentes dele entre `desde` e `ate`. None quando não se mede: sem sessão ou
    sem início, conversa não achada, ou modelo sem preço. O valor parcial não sai (B-4)."""
    if not sessao_ or desde is None:
        return None
    dados, _ = conta.custo(conta.conversa(sessao_), desde, ate)
    if dados is None or dados["sem_preco"]:
        return None
    return dados["usd"] + dados["agentes_usd"]


def sessoes_dos_executores(partes, raiz):
    """A sessão de cada executor do cvg loop da tarefa, uma vez (B-3): os das partes fechadas e os da parte em curso, que o fundo grava
    no estado da folha desta raiz. Worker Orca (motor "orca") fica de fora. Executor sem sessão vira None: conta em faltam."""
    linhas = [e for p in partes for e in (p.get("executores") or [])]
    for _, estado in estados_abertos(raiz_e_pasta()[1]):
        if estado.get("raiz") == str(raiz):
            linhas += estado.get("executores") or []
    unicos = {}
    for e in linhas:
        if isinstance(e, dict) and e.get("motor") != "orca":
            sessao_ = e.get("sessao") if isinstance(e.get("sessao"), str) else None
            unicos.setdefault(sessao_ or e.get("pasta"), sessao_)
    return list(unicos.values())


def teto_da_tarefa(raiz):
    """B-1..B-4 (30/12): a tarefa desta sessão frente ao teto de US$ 5 e de US$ 10. O gasto é a conversa desta sessão da estimativa
    até agora (sem a janela de outra tarefa nela), as partes fechadas das outras sessões (usd + agentes_usd) e os executores do cvg
    loop, uma vez por sessão. O que não se mede conta em `faltam`, nunca como zero. None sem estimativa da sessão."""
    quem = desempenho.quem_sou()
    minha = desempenho.da_sessao(quem) if quem else None
    if not minha:
        return None
    n, base = minha
    fatos_, medidor = desempenho.fatos(), ledger_de(Path(raiz))[0]
    partes = desempenho.partes_da_tarefa(n, medidor, fatos_)
    eu, inicio = quem.get("sessao"), desempenho.inicio_da_tarefa(n, fatos_)
    agora_ = agora()
    desde = datetime.datetime.fromtimestamp(inicio, datetime.timezone.utc) if inicio is not None else None
    conversa = gasto_da_conversa(eu, desde, agora_)
    if conversa is not None:  # a janela de outra tarefa sai pelo gravado dela; sem gravado, a conversa não se separa (B-4)
        janelas = desempenho.partes_de_outra_tarefa_na_conversa(n, eu, medidor, fatos_, inicio, agora_.timestamp())
        gravados = [desempenho.custo_usd_da_parte(p) for p in janelas]
        conversa = None if None in gravados else conversa - sum(gravados)
    # as partes desta sessão já estão na conversa; sem conversa medida, o gravado delas é que vale
    somadas = [p for p in partes if conversa is None or desempenho.sessao_da_parte(p) != eu]
    executores = [gasto_da_conversa(s, desde, agora_) for s in sessoes_dos_executores(partes, raiz)]
    usd, faltam = desempenho.gasto_da_tarefa(somadas, conversa, executores)
    causa = desempenho.causa_gravada_depois(fatos_, n, desempenho.fim_da_parte_que_levou(partes, conta.TETO_TAREFA_USD))
    return {"n": n, "projeto": (base or {}).get("projeto") or "<projeto>", "usd": usd, "faltam": faltam,
            "faixa": conta.faixa_da_tarefa(usd), "causa": causa}


def recusa_do_teto(t):
    """A FALHA do preflight: dobro recusa sempre; passou recusa sem causa gravada depois da parte que levou a US$ 5 (B-1)."""
    if not conta.bloqueia_folha_nova(t["faixa"], t["causa"]):
        return ""
    if t["faixa"] == "dobro":
        return conta.texto_da_faixa("dobro", t["usd"], t["faltam"])
    eu = f"python3 {shlex.quote(str(Path(desempenho.__file__).resolve()))}"
    return (f"FALHA: a tarefa {t['n']} gastou US$ {conta.dinheiro(t['usd'])} do SUPERVISOR, acima de US$ {conta.TETO_TAREFA_USD:g}, "
            f"e não tem causa gravada depois do fim da parte que levou a US$ {conta.TETO_TAREFA_USD:g}; grave com "
            f"`{eu} estima {t['projeto']} {t['n']} --pontos N --razao '…' --revisao '<o que houve>' --causa <causa>`")


def licao_evento(a):
    """Registra a regra para o evento medido que bloqueia esta folha, inclusive sem executor."""
    arq, _ = arquivo_estado(a.spec)
    if not arq.exists():
        sys.exit("FALHA: folha sem relógio; não há evento medido para registrar")
    e, texto = ler_estado(arq), Path(a.spec).read_text()
    incidente = incidente_medido(e, agora())
    if not incidente:
        sys.exit("FALHA: não há pausa medida nem atraso acima do previsto nesta folha")
    if a.causa != licao.CAUSA_TETO:
        sys.exit(f"FALHA: causa divergente; este evento exige --causa {licao.CAUSA_TETO}")
    grupo_ = licao.grupo_padrao(texto)
    falha = licao.falha_da_licao(a.causa, a.regra.strip(), a.spec, "regra", grupo_)
    if falha:
        sys.exit(falha)
    existentes = licao.licoes_do_incidente(incidente)
    if existentes:
        if licao.incidente_liberado(incidente, a.causa):
            print(f"LIÇÃO: evento {incidente['tipo']} já está registrado para a folha {e['task']}")
            return 0
        sys.exit("FALHA: este evento já tem lição; não foi reescrito")
    falha = licao.grava(tarefa=e["task"], inicio=e["inicio"], projeto=incidente["projeto"],
                        papel="supervisor", especialista=licao.canonico(especialista_do_supervisor(e)),
                        causa=a.causa, regra=a.regra.strip(), forma="regra", grupo_=grupo_,
                        evento=licao.EVENTO_MEDIDO, incidente=incidente, onde=a.onde)
    if falha:
        sys.exit(falha)
    print(f"LIÇÃO: evento {incidente['tipo']} da folha {e['task']} registrado")
    return 0


def fim(a):
    # A prova potencialmente cara é calculada antes da trava e entregue ao trecho
    # travado para que conferência e escrita usem exatamente o mesmo resultado.
    a._prova_skill = None
    a._provas_f29 = {}
    a._snapshot_provas_registro = None
    a._ciclo_preparado = None
    try:
        arq, _ = arquivo_estado(a.spec)
        if arq.exists() and a.causa and not a.aceita:
            e = ler_estado(arq)
            if getattr(a, "orfa", False) and not Path(e["raiz"]).is_dir():
                e["raiz"] = str(raiz_e_pasta()[0])
            if e.get("executores"):
                texto = Path(a.spec).read_text()
                tipo = grupo.grupo_da_spec(texto)
                tarefa = campo(texto, "id", r"(T-\d{8}-\S+)") or e["task"]
                erro, selecionada = licao.volta_do_fim(causa=a.causa, regra=a.regra.strip(), voltou=a.voltou,
                                                       tipo=tipo, inicio=e["inicio"], tarefa=tarefa)
                if not erro:
                    a._volta_preparada = selecionada
                    a._ciclo_preparado = (e.get("inicio"), e.get("task"))
                    if selecionada is None and a.regra and a.onde:
                        a._prova_skill = desempenho.evidencia_da_skill(a.onde, a.regra.strip())
                    if selecionada is None:
                        regra_f29 = a.regra.strip()
                        ident_f29 = licao.id_da_licao(a.causa, regra_f29)
                        projeto_f29 = projeto_de(e["raiz"])
                        tarefa_f29 = tarefa
                        inicio_f29 = e["inicio"]
                        existente_f29 = licao.ocorrencia_f29(licao.fatos_do_registro(), projeto_f29,
                                                            tarefa_f29, inicio_f29, ident_f29)
                        if existente_f29:
                            regra_f29 = existente_f29.get("regra", regra_f29)
                            ident_f29 = existente_f29.get("id") or ident_f29
                    else:
                        velha_escolhida = next((l for l in licao.em_vigor() if l.get("id") == selecionada), None)
                        if velha_escolhida is None:
                            raise ValueError("lição selecionada mudou durante a preparação")
                        regra_f29 = velha_escolhida.get("regra", "") if velha_escolhida else ""
                        ident_f29 = selecionada
                        projeto_f29 = velha_escolhida.get("projeto") if velha_escolhida else ""
                        tarefa_f29 = velha_escolhida.get("tarefa") if velha_escolhida else ""
                        inicio_f29 = velha_escolhida.get("inicio") if velha_escolhida else ""
                    ocorrencia_prova = velha_escolhida if selecionada is not None else existente_f29
                    if ocorrencia_prova is None:
                        ocorrencia_prova = {"id": ident_f29, "projeto": projeto_f29, "tarefa": tarefa_f29,
                                            "inicio": inicio_f29, "regra": regra_f29, "causa": a.causa}
                    a._snapshot_provas_registro = licao.snapshot_provas_f29(ocorrencia_prova)
                    for velha in licao.em_vigor():
                        if selecionada and velha.get("id") == selecionada:
                            valida = a._snapshot_provas_registro["comprovada"]
                            prova = None
                            if not valida and a.onde:
                                prova = desempenho.evidencia_da_skill(a.onde, velha.get("regra", ""))
                            a._provas_f29[selecionada] = (valida, prova,
                                json.dumps(velha, sort_keys=True, ensure_ascii=False, separators=(",", ":")))
                            break
    except Exception as err:
        a._erro_prova_skill = f"FALHA: evidência da regra na skill não comprovada ({type(err).__name__}: {err}); nada gravado"
    return _fim_travado(a)


@com_trava
def _fim_travado(a):
    if a.aceita and (a.causa or a.regra or a.voltou):
        sys.exit('FALHA: --causa, --regra e --voltou são da falha: com --aceita não valem (a folha aceita não tem lição); '
                 'sem --aceita, rode com --causa <código> --regra "<texto>"')
    arq, slug = arquivo_estado(a.spec)
    original, orfa = None, getattr(a, "orfa", False)  # original: a linha que o fim repetido corrige
    if arq.exists():
        e, t = ler_estado(arq), agora()
    elif a.aceita:
        e, original = estado_para_repetir(slug)
        t = datetime.datetime.fromisoformat(original["ended_at"])
    else:
        sys.exit("FALHA: folha sem relógio; nada a gravar")
    raiz_da_folha = e["raiz"]  # a chave da reserva, mesmo que a pasta tenha sumido
    if orfa:
        prova = prova_de_abandono(e)
        a.notas = f"folha abandonada: {a.motivo.strip()}; {prova}"
        # o relógio para no último registro da folha: o tempo morto não infla a estimativa das próximas
        t = max(datetime.datetime.fromtimestamp(arq.stat().st_mtime).astimezone(),
                datetime.datetime.fromisoformat(e["inicio"]))
        if not Path(e["raiz"]).is_dir():
            e["raiz"] = str(raiz_e_pasta()[0])
    if getattr(a, "_ciclo_preparado", None) and a._ciclo_preparado != (e.get("inicio"), e.get("task")):
        sys.exit("FALHA: ciclo da folha mudou durante a busca da prova; nada gravado, tente novamente")
    incidente = incidente_pendente(e, t)
    if incidente:
        sys.exit(mensagem_licao_pendente(incidente, a.spec))
    volta = None  # F66: id da lição que voltou
    if e.get("executores") and not a.aceita:  # F29: a falha não fecha sem lição; recusa antes de gravar qualquer coisa
        falha = ""
        a.grupo = a.grupo or licao.grupo_padrao(Path(a.spec).read_text())
        if a.voltou in ("", "nenhuma"):
            falha = licao.falha_da_licao(a.causa, a.regra.strip(), a.spec, a.forma, a.grupo)
        elif a.regra:
            falha = "FALHA: --voltou <id> já diz qual lição voltou: tire o --regra (ou use --voltou nenhuma)"
        elif a.causa not in desempenho.CAUSAS:
            falha = f"FALHA: --voltou pede --causa com um destes códigos: {', '.join(desempenho.CAUSAS)}"
        if not falha:
            spec_texto = Path(a.spec).read_text()
            falha, volta = licao.volta_do_fim(causa=a.causa, regra=a.regra.strip(), voltou=a.voltou,
                                              tipo=grupo.grupo_da_spec(spec_texto), inicio=e["inicio"],
                                              tarefa=campo(spec_texto, "id", r"(T-\d{8}-\S+)") or e["task"])
            if volta != getattr(a, "_volta_preparada", volta):
                falha = "FALHA: lição selecionada mudou durante a busca da prova; nada gravado, tente novamente"
        if not falha and volta:
            antiga = next((l for l in licao.em_vigor() if l.get("id") == volta), None)
            valida, prova_reparo, snapshot = getattr(a, "_provas_f29", {}).get(volta, (False, None, None))
            if antiga is None:
                sys.exit("FALHA: lição selecionada mudou durante a conferência; nada gravado, tente novamente")
            atual_snapshot = json.dumps(antiga, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
            if snapshot != atual_snapshot:
                sys.exit("FALHA: ocorrência da lição mudou durante a busca da prova; nada gravado, tente novamente")
            if a._snapshot_provas_registro is not None:
                atual_provas = licao.snapshot_provas_f29(antiga, verificar=False)
                if atual_provas["snapshot"] != a._snapshot_provas_registro["snapshot"]:
                    sys.exit("FALHA: fatos de evidência F29 mudaram; nada gravado, tente novamente")
            if antiga is None or not valida:
                if antiga is not None and a.onde:
                    if prova_reparo is None:
                        falha = (f"FALHA: lição {volta} sem evidência válida e a prova não pôde ser preparada; "
                                 "nada gravado, a folha segue aberta")
                    else:
                        falha = licao.grava_fim(tarefa=antiga.get("tarefa"), inicio=antiga.get("inicio"),
                                                projeto=antiga.get("projeto"), papel=antiga.get("papel", "executor"),
                                                especialista=antiga.get("especialista", ""), causa=antiga.get("causa", ""),
                                                regra=antiga.get("regra", ""), forma=antiga.get("forma", "regra"),
                                                grupo_=antiga.get("grupo", licao.TODOS), onde=a.onde,
                                                prova=prova_reparo,
                                                provas_verificadas=getattr(a, "_snapshot_provas_registro", None))
                else:
                    falha = (f"FALHA: lição {volta} sem evidência válida da regra em vigor; atualize a skill e registre "
                             "a prova com `folha.py fim --onde <skill> --voltou <id>` antes de fechar. "
                             "Nada gravado, a folha segue aberta")
        if not falha and not volta:
            if not a.onde:
                falha = "FALHA: --onde <skill> é obrigatório para provar a regra da lição; nada gravado, a folha segue aberta"
            else:
                if getattr(a, "_erro_prova_skill", ""):
                    falha = a._erro_prova_skill
                elif not a._prova_skill:
                    falha = "FALHA: prova da regra não preparada; nada gravado"
        if falha:
            sys.exit(falha)
    vereditos = e["vereditos"]
    refutados = [v for v in vereditos if v["veredito"] == "REFUTED"]
    ultimo = vereditos[-1]["veredito"] if vereditos else "SKIPPED"
    sem_juiz = bool(e.get("aceito")) and not e.get("juiz", "codex")  # aceite de antes desta regra teve juiz
    if a.aceita and (not e.get("aceito") or (not sem_juiz and ultimo != "UPHELD")):
        sys.exit(f"FALHA: --aceita exige 'folha.py aceite' com ACCEPTED=1 (veredito {ultimo})")
    executor_orca = None
    if a.orca_worker_dispatch or a.worker_commit:
        if not (a.orca_worker_dispatch and a.worker_commit):
            sys.exit("FALHA: informe --orca-worker-dispatch e --worker-commit juntos; nada gravado")
        if not a.aceita:
            sys.exit("FALHA: WORKER Orca só pode ser registrado no aceite; nada gravado")
        supervisor_orca = supervisor_orca_registrada(e)
        if not supervisor_orca:
            sys.exit("FALHA: sessão atual não corresponde a um nascimento supervisor Orca registrado; nada gravado")
        try:
            commit = orca_worker.commit_verificado(e["raiz"], a.worker_commit, e["aceito"])
            prova = orca_worker.evidencia(a.orca_worker_dispatch, supervisor_orca,
                                          os.environ.get("ORCA_CLI_COMMAND", "orca"), commit)
        except orca_worker.EvidenciaInvalida as err:
            sys.exit(f"FALHA: WORKER Orca sem atribuição verificável ({err}); nada gravado")
        problema = falha_do_especialista(prova["especialista"], e["raiz"], e["aceito"])
        if problema:
            sys.exit(f"FALHA: WORKER Orca sem especialista válido ({problema}); nada gravado")
        executor_orca = {"pasta": prova["pasta"], "branch": "", "modelo": prova["modelo"],
                         "esforco": prova["esforco"], "especialista": prova["especialista"],
                         "sessao": prova["worker_session"], "agente": prova["agente"], "motor": "orca",
                         "dispatch": prova["dispatch"], "task_id": prova["task_id"], "commit": commit,
                         "supervisor_sessao": supervisor_orca}
        e["executores"] = [*e.get("executores", []), executor_orca]
    if sem_juiz:
        ultimo = "SKIPPED"  # o aceite não usou veredito: eval em checkout limpo
    notas = a.notas
    if (sem_juiz or not vereditos) and DESLIGADO not in notas:
        notas = DESLIGADO + (f"; {notas}" if notas else "")
    if a.aceita:
        historico_reescrito(Path(e["raiz"]), e.get("base") or e["aceito"], arq)  # reescrita depois do aceite
        spec = Path(a.spec).resolve().relative_to(Path(e["raiz"]).resolve())
        novos = fora_do_commit(Path(e["raiz"]), spec, e["aceito"])
        if novos:
            sys.exit(f"FALHA: mudou depois do aceite, aceite de novo: {novos}")
        if not original:
            t = datetime.datetime.fromisoformat(e["aceito_em"])  # a folha termina no aceite
    linhas = ledger_de(Path(e["raiz"]))[0]
    if not original and any(r.get("task") == e["task"] and r.get("started_at") == e["inicio"] for r in linhas):
        liberar_caminhos(raiz_da_folha, e["task"], e["raiz"])
        arq.unlink()  # fim interrompido depois de gravar: repetir não grava de novo
        print("FIM: este ciclo já estava no medidor; relógio fechado")
        return 0
    espera = e.get("espera_ate_aceite") if a.aceita else None  # espera depois do aceite não entra no ciclo aceito
    espera = espera_s(e, t) if espera is None else espera
    pausa = round(pausa_da_folha(e, t)[0])
    ciclo_s = round((t - datetime.datetime.fromisoformat(e["inicio"])).total_seconds() - espera - pausa)
    total_s = ciclo_s + ciclos_anteriores_s(linhas, e["task"])
    texto = Path(a.spec).read_text()
    # risco: aceite com base vale o que entrou no commit aceito; ciclo parado ou relógio sem base, o que a spec promete
    avaliacao = (risco.do_diff(Path(e["raiz"]), e["base"], e["aceito"]) if a.aceita and e.get("base") and e.get("aceito")
                 else risco.da_spec(Path(e["raiz"]), frontmatter_de(texto)[0]))  # spec que não se lê é baixo, sem travar
    if a.aceita and sem_juiz and avaliacao["nivel"] == "alto" and not a.sem_juiz.strip():
        pedidos = "; ".join(f"{m['motivo']}: {', '.join(m['arquivos'])}" for m in avaliacao["motivos"])
        sys.exit(f"FALHA: risco alto sem juiz ({pedidos}): falta --sem-juiz \"<por que o teste basta>\" no fim. "
                 "Nada gravado, a folha segue aberta")
    if a.sem_juiz.strip():
        notas = f"{notas}; sem juiz: {a.sem_juiz.strip()}" if notas else f"sem juiz: {a.sem_juiz.strip()}"
    # F89 conta-do-supervisor: quanto o SUPERVISOR gastou nesta parte e quantos agentes abriu sem especialista
    sessao_claude = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    desde = conta.desde_da_parte(linhas, sessao_claude, datetime.datetime.fromisoformat(e["inicio"]))
    arq_conversa = conta.conversa(sessao_claude)
    custo_dados, avisos_custo = conta.custo(arq_conversa, desde, t)
    agentes = conta.agentes_soltos(arq_conversa, desde, t)
    if a.aceita:  # recusas antes de qualquer gravação: nada entra no medidor nem na lição
        falha, extra = recusas_da_parte(e, a, agentes)
        if falha:
            sys.exit(falha)
        notas = "; ".join(x for x in [notas, *extra] if x)
    titulo = (frontmatter_de(texto)[0] or {}).get("titulo")  # F10: o do frontmatter; null em Task-Spec antigo
    # versão da Factory em que a parte rodou: a do começo do laço, se a folha teve um; senão, a do motor agora
    versao = e["factory_versao"] if "factory_versao" in e else versao_da_factory(Path(__file__).resolve().parent.parent)
    linha = {"task": e["task"], "titulo": titulo, "factory_versao": versao, "task_id": campo(texto, "id", r"(T-\d{8}-\S+)"), "agentes": papeis_de(texto), "size": e["size"], "grupo": grupo.grupo_da_spec(texto), "estimate_min": e["estimate_min"],
             "duration_s": total_s, "ciclo_s": ciclo_s, "espera_vaga_s": round(espera),
             "pausa_s": pausa, "espera_fim": e.get("espera_fim"),
             "started_at": e["inicio"], "ended_at": t.isoformat(),
             "state": "SETTLED" if a.aceita else "BLOCKED", "verify": ultimo, "accepted": a.aceita,
             "passes": len(vereditos), "findings": [f for v in refutados for f in v["achados"]],
             "repetido": achado_repetido([{"findings": v["achados"]} for v in refutados]) is not None,
             "parada": not a.aceita, "notes": notas,
             "risco": avaliacao["nivel"], "risco_motivos": [m["motivo"] for m in avaliacao["motivos"]],
             "supervisor_sessao": {k: os.environ[v] for k, v in SUPERVISOR_VARS if os.environ.get(v)},  # só o que o ambiente prova
             "executores": e.get("executores", []), "receita": e.get("receita"),  # F66 parte 4: a versão e o lado do início
             "licoes": licao.ids_do_ciclo(licao.id_da_tarefa(texto), e["inicio"])}  # F66: o que entrou nos laços deste ciclo
    linha.update(e.get("laco") or {})  # F66: rc, contrato, testes, modelo e esforço do último laço do ciclo
    linha["supervisor_custo"] = conta.registro(custo_dados) if custo_dados is not None else None  # F89 B-3: None = não medido
    linha["agentes_soltos"] = agentes  # F89 B-2: None = não medido
    linha["tipo"] = tipos.tipo_da_folha(texto, linha["agentes"])  # T-315: o tipo da etapa (None se não casa)
    if original:  # linha nova que corrige a antiga, com o fim e as durações originais
        linha["corrige"] = original["started_at"]
        for campo_original in ("ended_at", "duration_s", "ciclo_s", "espera_vaga_s", "pausa_s", "espera_fim"):
            linha[campo_original] = original.get(campo_original)
    if orfa:  # quem socorre não é o SUPERVISOR da folha: o custo desta conversa não é dela
        linha.update(supervisor_custo=None, agentes_soltos=None, supervisor_sessao={})
    if a.conferencia is not None:
        if a.conferencia < 0:
            sys.exit("FALHA: --conferencia é um número de minutos, 0 ou mais")
        linha["conferencia_s"] = round(a.conferencia * 60)
    if a.liquidacao is not None:
        if a.liquidacao < 0:
            sys.exit("FALHA: --liquidacao é um número de minutos, 0 ou mais")
        linha["liquidacao_s"] = round(a.liquidacao * 60)
    if volta:
        falha = licao.grava_volta(ident=volta, tipo=linha["grupo"], projeto=projeto_de(e["raiz"]),
                                  tarefa=campo(texto, "id", r"(T-\d{8}-\S+)") or e["task"], folha=folha_de(e["task"]),
                                  minutos=round(ciclo_s / 60), inicio=e["inicio"])
        if falha:
            sys.exit(falha)
    elif e.get("executores") and not a.aceita:  # F29: a lição vem antes do medidor; repetir o mesmo ciclo não grava de novo
        if a.causa == licao.CAUSA_DE_CODIGO:
            papel, especialista = "executor", e["executores"][-1]["especialista"]
        else:
            papel, especialista = "supervisor", especialista_do_supervisor(e)
        falha = licao.grava_fim(tarefa=campo(texto, "id", r"(T-\d{8}-\S+)") or e["task"], inicio=e["inicio"],
                            projeto=projeto_de(e["raiz"]), papel=papel, especialista=licao.canonico(especialista),
                            causa=a.causa, regra=a.regra.strip(), forma=a.forma, grupo_=a.grupo, onde=a.onde,
                            prova=a._prova_skill, provas_verificadas=a._snapshot_provas_registro)
        if falha:
            sys.exit(falha)
    if not a.aceita:
        guarda_recibo(slug, "fecha-orfa" if orfa else "fim", {**e, "raiz": raiz_da_folha})
    ledger = Path(e["raiz"], "factory/runs.jsonl")
    ledger.parent.mkdir(exist_ok=True)
    velho = ledger.read_text() if ledger.exists() else ""
    with ledger.open("a") as f:
        f.write(("\n" if velho and not velho.endswith("\n") else "") + json.dumps(linha, ensure_ascii=False) + "\n")
    arq.unlink(missing_ok=True)
    liberar_caminhos(raiz_da_folha, e["task"], e["raiz"])
    print(f"FIM: {linha['duration_s'] / 60:.0f} min na folha ({ciclo_s / 60:.0f} neste ciclo) "
          f"de {linha['estimate_min']} estimados, gravado em {ledger}")
    for l in resumo_do_supervisor(custo_dados, avisos_custo, agentes):
        print(l)
    if linha["licoes"]:
        print(f"LICOES={','.join(linha['licoes'])}")
    return 0


def testes(a):
    texto = Path(a.spec).read_text()
    erros, avisos = problemas_de_teste(texto), []
    if not erros:  # estrutura ok: o teste declarado que já falha na base não é assinado (ver base_verde.py)
        erros, avisos = base_verde.conferir(texto, Path(git(".", "rev-parse", "--show-toplevel")))
    for e in erros:
        print("FALHA:", e)
    for v in avisos:
        print("AVISO:", v)
    print("TESTES=" + ("FALHOU" if erros else "OK"))
    return 1 if erros else 0


def git_em(pasta, *args):
    return subprocess.run(["git", "-C", str(pasta), *args], text=True, capture_output=True, timeout=30)


def pastas_da_principal_em_uso():
    """FABRICA_USO (pastas separadas por os.pathsep) quando existe; senão a Factory deste folha.py, mais ~/fabrica-uso e
    ~/fabrica só quando a execução parte de uma delas (direto ou pela cópia do laço, que guarda a origem em .origem)."""
    if os.environ.get("FABRICA_USO"):
        return [Path(p) for p in os.environ["FABRICA_USO"].split(os.pathsep) if p]
    try:
        origem = Path((PRINCIPAL / ".origem").read_text().strip())
    except OSError:
        origem = PRINCIPAL
    clones = [Path.home() / "fabrica-uso", Path.home() / "fabrica"]
    return [*clones, PRINCIPAL] if origem.resolve() in {c.resolve() for c in clones} else [PRINCIPAL]


def problemas_do_uso():
    """Clones da principal em uso (sem .git, pulam) sujos ou fora do origin/main: recusa e diz o comando; nunca conserta."""
    pastas, vistos = [], set()
    for p in pastas_da_principal_em_uso():
        if p.resolve() not in vistos and (p / ".git").exists():
            vistos.add(p.resolve())
            pastas.append(p)
    erros, buscados = [], set()
    for pasta in pastas:
        comum = git_em(pasta, "rev-parse", "--path-format=absolute", "--git-common-dir").stdout.strip() or str(pasta)
        if comum not in buscados:  # worktrees do mesmo repositório: um fetch só
            buscados.add(comum)
            try:
                git_em(pasta, "fetch", "-q", "origin")  # sem rede segue com o origin/main local
            except subprocess.TimeoutExpired:
                pass
        sujo = git_em(pasta, "status", "--porcelain").stdout.strip()
        if sujo:
            erros.append(f"{pasta} sujo (a Fábrica em uso não se edita à mão): confira com `git -C {pasta} status` e reverta:\n{sujo}")
        if git_em(pasta, "rev-parse", "HEAD").stdout != git_em(pasta, "rev-parse", "origin/main").stdout:
            num_branch = git_em(pasta, "branch", "--show-current").stdout.strip()
            acao = "merge --ff-only origin/main" if num_branch else "checkout --detach origin/main"
            erros.append(f"{pasta} fora do origin/main: rode `git -C {pasta} {acao}`")
    return erros


def origem_de(pasta):
    r = git_em(pasta, "remote", "get-url", "origin")
    return r.stdout.strip() if r.returncode == 0 else ""


def nome_da_principal(pasta):
    """Nome da pasta do repositório principal (a worktree vale por ele); "" se a pasta não é de git."""
    r = git_em(pasta, "rev-parse", "--path-format=absolute", "--git-common-dir")
    comum = Path(r.stdout.strip()) if r.returncode == 0 else None
    return comum.parent.name if comum and comum.name == ".git" else ""


def projeto_de(raiz, avisa=True):
    """O id da factory pelo endereço do git; sem origin, pelo nome da pasta do principal. Fora da lista é
    sem-factory, com AVISO."""
    origem = origem_de(raiz)
    nome = (re.split(r"[/:]", origem.rstrip("/"))[-1].removesuffix(".git") if origem
            else nome_da_principal(raiz))
    try:
        return desempenho.id_do_projeto(nome)
    except desempenho.Falha as e:
        if avisa:
            print(f"AVISO: projeto gravado como {desempenho.SEM_FACTORY}: {e}", file=sys.stderr)
        return desempenho.SEM_FACTORY


def trava_do_contrato(spec, raiz, texto, tipo):
    """(erro, aviso) do preflight. Recusa imprime LICAO= e grava `barrou`; trava que quebra só avisa (F66)."""
    avisos = []
    try:
        import travas  # aqui: até um travas.py que não carrega vira aviso
        do_contrato = travas.TRAVAS_DO_CONTRATO
    except Exception as e:
        return None, f"as travas do contrato não carregaram e não conferiram: {type(e).__name__}: {e}"
    for nome, (conferir, frase_base) in do_contrato.items():
        try:
            frase = conferir(spec, str(raiz))
            ident = licao.id_da_licao(nome, frase_base) if frase else ""
        except Exception as e:
            avisos.append(f"a trava {nome} quebrou e não conferiu: {type(e).__name__}: {e}")
            continue
        if frase:
            print(f"LICAO={ident} {frase}")
            licao.anota({"fato": "barrou", "id": ident, "grupo": tipo, "projeto": projeto_de(raiz),
                         "folha": licao.id_da_tarefa(texto) or Path(spec).stem})
            return f"a trava {nome} recusou o contrato (linha LICAO= acima)", "; ".join(avisos) or None
    return None, "; ".join(avisos) or None


def e_a_propria_factory(raiz):
    """Só B-1 abre exceção: o `origin` acaba como o da pasta da principal, ou é o mesmo repositório. Sem origin é projeto."""
    origem = origem_de(raiz)
    if not origem:
        return False
    ultimo = re.split(r"[/:]", origem.rstrip("/"))[-1]
    ultimo = ultimo[:-4] if ultimo.endswith(".git") else ultimo
    return ultimo == PRINCIPAL.name or origem == origem_de(PRINCIPAL)


def problemas_da_base(raiz):
    """Projeto parte da Factory principal, sempre atualizada (dono, 22/12): cópia de skill (B-1), motor ou modelo no catálogo (B-2), limites fora da base (B-4). Lê o git uma vez."""
    arquivos = git(raiz, "-c", "core.quotepath=off", "ls-files").splitlines()
    erros = []
    # B-1: skill da principal copiada para o projeto é recusada mesmo igual; a própria Factory fica de fora
    nomes = {p.name for pasta in (PRINCIPAL / ".agents/skills", PRINCIPAL / "skills") if pasta.is_dir() for p in pasta.iterdir() if p.is_dir()}
    kit_publicado = "factory-toolkit/ORIGEM.md" in arquivos  # kit do projeto na raiz, com ORIGEM.md no git: produto, não cópia
    copias = {}
    if not e_a_propria_factory(raiz):
        for arq in arquivos:
            if kit_publicado and arq.startswith("factory-toolkit/"):
                continue
            partes = arq.split("/")
            for i in range(len(partes) - 2):
                if partes[i] == "skills" and partes[i + 1] in nomes:
                    pasta = "/".join(partes[: i + 2])
                    copias[pasta] = copias.get(pasta, 0) + 1
                    break
    if copias:
        erros.append(f"{sum(copias.values())} arquivos copiados da Factory principal em {', '.join(sorted(copias))}: a skill vem da principal, não do projeto; apague essas pastas com `git rm -r <pasta>`")
    # B-2: motor, modelo, esforço e juiz vêm da principal; o catálogo do projeto guarda só especialistas
    catalogo = raiz / "factory/catalog.yaml"
    if catalogo.exists():
        try:
            import yaml
            dados = yaml.safe_load(catalogo.read_text())
        except Exception:
            dados = None  # ilegível já foi acusado por especialistas_conhecidos
        proibidas = [k for k in ("engines", "subagent_defaults") if isinstance(dados, dict) and k in dados]
        if proibidas:
            erros.append(f"factory/catalog.yaml com {' e '.join(proibidas)} na raiz: motor, modelo, esforço e juiz vêm da Factory principal; apague essas chaves (o catálogo guarda só especialistas)")
    # B-4: o projeto tem os limites da base, palavra por palavra, e o modelo preenchido
    try:
        regras = caminho_limites_projeto()
    except (OSError, ValueError) as erro:
        erros.append(str(erro))
        return erros
    if regras not in arquivos:
        erros.append(f"{regras} não está no git: o worktree nasce sem ele (confira o .gitignore); copie templates/limites.md, preenchido, e commite")
    else:
        texto = (raiz / regras).read_text()
        base = [l.rstrip() for l in (PRINCIPAL / "skills/factory/references/limites.md").read_text().splitlines() if l.startswith("- MUST")]
        linhas = {l.rstrip() for l in texto.splitlines()}
        faltam = [l for l in base if l not in linhas]
        if faltam:
            erros.append(f"{regras}: {len(faltam)} das {len(base)} regras da base faltam ou estão diferentes (as de skills/factory/references/limites.md): {'; '.join(faltam)}")
        pendente = []
        if not re.search(r"^Escopo:", texto, re.M):
            pendente.append("sem 'Escopo:'")
        if not re.search(r"^- ", texto.partition("Só deste projeto:")[2], re.M):
            pendente.append("sem regra depois de 'Só deste projeto:'")
        if "<" in texto:
            pendente.append("'<' sobrando")
        if pendente:
            erros.append(f"{regras} por preencher ({'; '.join(pendente)}): copie templates/limites.md e preencha o escopo e as regras 'Só deste projeto:'")
    return erros


def _maior_fixada(valor):
    """Versão maior exata (`24`, `v24.1.0`, `24.x`, `^24`, `~24`); faixa, `lts/*` ou ausente dá None."""
    achado = re.fullmatch(r"[v^~]?(\d+)(\.[\dx]+){0,2}", str(valor).strip())
    return int(achado[1]) if achado else None


def aviso_node(raiz):
    """Só avisa: node -v diferente da versão maior fixada (.nvmrc, engines.node ou workflow do CI)."""
    pkg = raiz / "package.json"
    if not pkg.is_file():
        return []
    fontes = []
    if (raiz / ".nvmrc").is_file():
        fontes.append(((raiz / ".nvmrc").read_text(errors="replace"), ".nvmrc"))
    try:
        dados = json.loads(pkg.read_text(errors="replace"))  # JSON inválido não quebra: só não tem pin
    except ValueError:
        dados = {}
    engines = dados.get("engines") if isinstance(dados, dict) else None
    if isinstance(engines, dict) and "node" in engines:
        fontes.append((engines["node"], "engines.node"))
    for wf in sorted((raiz / ".github/workflows").glob("*.y*ml")):
        for m in re.finditer(r"node-version:\s*['\"]?(\d[\w.]*)", wf.read_text(errors="replace")):
            fontes.append((m[1], wf.relative_to(raiz).as_posix()))
    pin = next(((maior, fonte) for valor, fonte in fontes if (maior := _maior_fixada(valor)) is not None), None)
    if pin is None:
        return []
    try:
        saida = subprocess.run(["node", "-v"], text=True, capture_output=True, timeout=10).stdout
    except (OSError, subprocess.SubprocessError):  # sem node no PATH não avisa nem quebra
        return []
    atual = re.match(r"v?(\d+)", saida.strip())
    if not atual or int(atual[1]) == pin[0]:
        return []
    return [f"node local v{atual[1]} difere do fixado {pin[0]} ({pin[1]}); use a mesma versão do CI"]


def aviso_nao_rastreado(spec, raiz):
    try:
        import ciclo_preflight  # bin/ é sys.path[0] ao rodar folha.py; yaml ausente não derruba o preflight
        return ciclo_preflight.nao_rastreados(os.path.abspath(spec), str(raiz))
    except Exception as e:
        return [f"NAO_RASTREADO não verificado: {type(e).__name__}: {e}"]


def so_deste_branch(raiz):
    """Arquivos dos commits que só este branch tem (fora de todo ref do origin). Sem ref nenhum no origin, não há o que comparar: vazio."""
    if not git(raiz, "for-each-ref", "--format=%(refname)", "refs/remotes/origin"):
        return []
    atual = git(raiz, "branch", "--show-current")
    # o --exclude não leva refs/remotes/: com --remotes ele casa sem esse prefixo
    saida = subprocess.run(["git", "log", "--no-merges", "--format=", "--name-only", "-z", "HEAD", "--not", f"--exclude=origin/{atual}", "--remotes=origin"],
                           cwd=raiz, check=True, text=True, capture_output=True).stdout
    return list(dict.fromkeys(x for x in saida.split("\0") if x))


def risco_que_chama(raiz, dados):
    """Risco que pede o ok do dono ('<motivo> (<até 3 arquivos>); …'), sem o motor da Factory; "" se não há."""
    caminhos = [str(x) for chave in ("touches_paths", "creates_paths") if isinstance(dados.get(chave), list) for x in dados[chave]]
    caminhos += so_deste_branch(raiz)
    partes = []
    for m in risco.classifica(caminhos, None, (Path(raiz) / "bin/folha.py").exists())["motivos"]:
        if m["motivo"] != risco.MOTOR:
            arquivos = m["arquivos"]
            partes.append(f"{m['motivo']} ({', '.join(arquivos[:3])}{', …' if len(arquivos) > 3 else ''})")
    return "; ".join(partes)


def falta_do_dono(raiz, texto):
    """Por que o executor não pode começar sem o ok do dono, ou "". É a única que decide: preflight e fundo a chamam.
    Spec sem signed_off: true não passa por aqui: quem recusa é o próprio laço (B-5)."""
    dados = frontmatter_de(texto)[0]
    if not dados or dados.get("signed_off") is not True:
        return ""
    quem = str(dados.get("signed_off_by") or "").strip()
    if quem.startswith("dono:"):
        ref = quem[len("dono:"):]
        if ref == "chat":
            ok = secao(texto, "Ok do dono")
            if ok.strip() and re.search(r"\b\d{1,2}(?:h|:)\d{2}\b", ok):
                return ""
            return "o ok do dono no chat precisa da seção ## Ok do dono, com as palavras dele e a hora"
        try:
            resposta = ok_do_dono.le(ref)
        except ValueError as e:
            return str(e)
        try:
            assinada = datetime.datetime.fromisoformat(str(dados.get("signed_off_at")).replace("Z", "+00:00"))
        except ValueError:
            return "a assinatura não tem hora válida (signed_off_at)"
        if assinada.tzinfo is None:
            assinada = assinada.replace(tzinfo=datetime.timezone.utc)
        if resposta["em"] > assinada:
            return f"a resposta do dono é depois da assinatura ({resposta['em']:%d/%m %H:%M} UTC)"
        return ""
    if quem.startswith("supervisor:") and quem[len("supervisor:"):].strip():
        risco_da_spec = risco_que_chama(raiz, dados)
        if not risco_da_spec:
            return ""
        return (f"esta folha precisa do ok do dono: {risco_da_spec}; depois da resposta dele, assine com "
                "dono:item-<n>:<evento> (ou dono:chat com a seção ## Ok do dono)")
    return f"a assinatura '{quem}' não vale: use supervisor:<nome> ou dono:item-<n>:<evento>"


def licoes_do_supervisor(estado, texto):
    """F66: as lições do SUPERVISOR para o tipo desta folha. Lição ajuda, não trava."""
    try:
        return licao.do_preflight(especialista_do_supervisor(estado), texto)
    except Exception as e:
        print(f"AVISO: as lições não saíram: {type(e).__name__}: {e}", file=sys.stderr)
        return []


def licao_da_recusa(spec, texto, raiz, contrato, teto):
    """A recusa real do preflight vira lição do SUPERVISOR: uma por preflight, o teto antes do contrato (B-1 a B-3).
    Sem causa identificável, nada é gravado. Falha ao aprender é AVISO: a recusa segue visível e bloqueante (B-6)."""
    if teto:
        (causa, regra), tipo = licao.RECUSA_TETO, "teto_preflight"
    elif contrato:
        (causa, regra), tipo = licao.RECUSA_CONTRATO, "assinatura_preflight"
    else:
        return
    try:
        arq, _ = arquivo_estado(spec)
        inicio = ler_estado(arq)["inicio"] if arq.exists() else licao.agora_utc()  # o relógio da folha, se já existe
        dono = especialista_do_supervisor({"supervisor": supervisor_da_sessao(texto)})
        falha = licao.grava(tarefa=licao.id_da_tarefa(texto) or Path(spec).stem, inicio=inicio, projeto=projeto_de(raiz),
                            papel="supervisor", especialista=licao.canonico(dono), causa=causa, regra=regra,
                            grupo_=licao.grupo_padrao(texto), recusa=True, evento=licao.EVENTO_RECUSA, tipo_recusa=tipo)
    except Exception as e:  # lição ajuda, não trava (como licoes_do_supervisor)
        falha = f"{type(e).__name__}: {e}"
    if falha:
        print(f"AVISO: a lição da recusa não saiu: {falha}", file=sys.stderr)


def licao_do_teto(e, raiz):
    """F29 (B-1, B-2): a folha da raiz que estourou o teto duro vira lição do SUPERVISOR, com o gasto e o limite medidos.
    Falha ao gravar é AVISO: o fundo segue parado, e a mensagem não diz que a lição saiu."""
    if e.get("raiz") != raiz:
        return
    gasto, limite = gasto_da_folha(e, agora()), teto_da_folha(e)[0]
    if gasto < limite:
        return
    try:
        # a mesma busca de ler_estado. Simplificação: spec fora de cvg/tasks cai no slug, e a linha de fim não fecha o
        # incidente. Upgrade: guardar o id T- no estado, no iniciar
        spec = next(Path(raiz, "cvg/tasks").glob(f"T-*-{e['task']}.md"), None)
        texto = spec.read_text() if spec else ""
        falha = licao.grava(tarefa=campo(texto, "id", r"(T-\d{8}-\S+)") or e["task"], inicio=e["inicio"],
                            projeto=projeto_de(raiz), papel="supervisor",
                            especialista=licao.canonico(especialista_do_supervisor(e)), causa=licao.CAUSA_TETO,
                            regra=licao.regra_do_teto(gasto, limite), grupo_=licao.grupo_padrao(texto),
                            evento=licao.EVENTO_RECUSA, tipo_recusa=licao.TIPO_TETO)
    except Exception as err:  # lição ajuda, não trava (como licao_da_recusa)
        falha = f"{type(err).__name__}: {err}"
    if falha:
        print(f"AVISO: a lição do teto não saiu: {falha}")
    else:
        print(f"LIÇÃO: teto da folha {e['task']} registrado como lição ({licao.CAUSA_TETO}: {gasto:.0f} min gastos, "
              f"limite {limite:g})")


def avaliar_preflight(spec, raiz=None):
    try:
        licao.revisa()  # F66: antes de tudo; no máximo uma vez a cada 7 dias
    except Exception as e:  # lição ajuda, não trava
        print(f"AVISO: a revisão das lições não rodou: {type(e).__name__}: {e}", file=sys.stderr)
    raiz = Path(raiz or git(".", "rev-parse", "--show-toplevel"))
    spec = str(spec)
    texto = Path(raiz, spec).read_text()
    tipo, aviso_grupo = grupo.avaliar(texto)  # F66: o grupo sai antes do início; só informa, nunca falha
    print(f"GRUPO={tipo}")
    print(receita.linha(receita.da_folha(texto, ledger_de(raiz)[0], raiz=raiz)))  # F66 parte 4: só informa, nunca recusa
    contrato = problemas_do_spec(texto) + problemas_de_teste(texto) + problemas_dos_papeis(texto, raiz) + problemas_do_eval(texto, raiz) + problemas_do_ciclo(texto, raiz)
    contrato += forma.erros(texto, raiz)  # T-20261224-forma-do-contrato (B-1 e B-6): a recusa sai como FALHA com a linha e o conserto
    falta = falta_do_dono(raiz, texto)
    contrato += [falta] * bool(falta)
    erros = contrato + problemas_do_uso() + problemas_da_base(raiz)  # contrato e assinatura primeiro: é a recusa que a lição descreve
    recusa, trava_quebrada = trava_do_contrato(spec, raiz, texto, tipo)
    erros += [recusa] * bool(recusa)
    teto_t = teto_da_tarefa(raiz)  # B-1 (30/12): tarefa no teto de US$ 5 sem causa, ou de US$ 10, não abre folha nova
    teto = recusa_do_teto(teto_t) if teto_t else ""
    erros += [teto] * bool(teto)
    sujo = git(raiz, "status", "--porcelain")
    if sujo:
        erros.append("árvore suja ou merge no meio (commite ou reverta; _state.yaml: git checkout --):\n" + sujo)
    # o loop liquida em `task/<slug>`: com o supervisor nesse branch a liquidação sai BLOCKED com o eval verde (F6g, sobras-dados)
    ident = re.search(r'^id:\s*"?([^"\n]+)', texto, re.M)
    slug = re.sub(r"^T-\d{8}-", "", ident.group(1).strip() if ident else Path(spec).stem)
    if git(raiz, "branch", "--show-current") == f"task/{slug}":
        erros.append(f"o branch do supervisor não pode se chamar task/{slug}: o loop liquida nesse nome; use spec/{slug}")
    if (raiz / "package.json").exists() and not (raiz / "node_modules").is_dir():
        erros.append("sem node_modules: rode npm ci")
    avisos = aviso_node(raiz) + aviso_nao_rastreado(spec, raiz)  # avisos não reprovam: ficam fora de erros
    avisos += [f"grupo: {aviso_grupo}"] * bool(aviso_grupo)
    avisos += [trava_quebrada] * bool(trava_quebrada)
    aviso_teto = conta.texto_da_faixa(teto_t["faixa"], teto_t["usd"], teto_t["faltam"]) if teto_t and not teto else ""
    avisos += [aviso_teto] * bool(aviso_teto)  # B-4: passou só avisa; a recusa, quando há, já está em erros
    dados = frontmatter_de(texto)[0] or {}
    if dados.get("signed_off") is not True and (risco_antes := risco_que_chama(raiz, dados)):
        avisos.append(f"esta folha precisa do ok do dono antes da assinatura: {risco_antes}")  # antes da assinatura só avisa (B-6)
    falha, aviso = desempenho.sem_estimativa()  # antes do relógio da folha
    erros += [falha] * bool(falha)
    avisos += [aviso] * bool(aviso)
    arq_estado, _ = arquivo_estado(spec)
    if arq_estado.exists():
        estado = ler_estado(arq_estado)
        medido = incidente_medido(estado, agora())
        if medido and medido["tipo"] == "atraso" and (
                licao.incidente_liberado(medido, licao.CAUSA_TETO)
                or licao.licao_legada_do_ciclo(estado["task"], estado["inicio"], licao.CAUSA_TETO)):
            gasto = (agora() - datetime.datetime.fromisoformat(estado["inicio"])).total_seconds() - espera_s(estado, agora())
            avisos.append(f"AVISO: a folha {estado['task']} passou do previsto: {gasto / 60:.0f} min "
                          f"(estimativa {estado['estimate_min']} min)")
        if medido and licao.incidente_liberado(medido, licao.CAUSA_TETO):
            remanescente = sobra_da_folha(estado, agora()) / 60
            if remanescente > 0:
                avisos.append(f"AVISO: saldo remanescente: {remanescente:.0f} min")
        incidente = incidente_pendente(estado, agora())
        if incidente:
            erros.append(mensagem_licao_pendente(incidente, spec))
            gasto = gasto_da_folha(estado, agora())
            limite = teto_da_folha(estado)[0]
            if gasto >= limite:
                erros.append(f"FALHA: folha sem saldo; revisão oficial: "
                             f"{texto_da_recusa(estado, gasto, limite).split('revisão oficial: ', 1)[-1]}")
    tarefa = relogio_da_tarefa(raiz)
    if tarefa:
        (erros if tarefa[0] else avisos).append(tarefa[1])
    return {"spec": spec, "raiz": raiz, "texto": texto, "contrato": contrato, "teto": teto, "falta": falta,
            "erros": erros, "avisos": avisos}


def relatar_preflight(avaliacao):
    spec, texto, raiz = avaliacao["spec"], avaliacao["texto"], avaliacao["raiz"]
    erros, avisos = avaliacao["erros"], avaliacao["avisos"]
    if erros:
        licao_da_recusa(spec, texto, raiz, contrato=bool(avaliacao["contrato"]), teto=bool(avaliacao["teto"]))
    for e in erros:
        print("FALHA:", e)
    for w in avisos:
        print("AVISO:", w)
    print("PREFLIGHT=" + ("FALHOU" if erros else "OK"))
    return 1 if erros else 0


def passagem_do_preflight(spec, avaliacao):
    """SPEC 442: sem o ok que falta, a aprovação espera (humano); preflight ok sai de aprova e entra em plano.
    passagens.py nunca levanta: falha de gravação só vira AVISO."""
    sessao, folha = passagens.sessao_do_ambiente(), Path(spec).stem
    if avaliacao["falta"]:
        passagens.entra("aprova", supervisor=sessao, folha=folha, modo="humano")
    elif not avaliacao["erros"]:
        passagens.sai("aprova", supervisor=sessao, folha=folha)
        passagens.entra("plano", supervisor=sessao, folha=folha)


def preflight(a):
    avaliacao = avaliar_preflight(a.spec)
    erros, avisos = avaliacao["erros"], avaliacao["avisos"]
    if not erros:
        _, estado = iniciar(a.spec, a.ha)
        conferido = checar(estado)
        erros += [m for n, m in conferido if n == "PARAR"]
        avisos += [m for n, m in conferido if n == "AVISO"]  # o saldo da revisão aparece no gate
        for l in licoes_do_supervisor(estado, avaliacao["texto"]):  # depois do relógio: o `fim` conta o que entrou desde o início
            print(l)
    passagem_do_preflight(a.spec, avaliacao)
    return relatar_preflight(avaliacao)


def vivo(pid):
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    estado = Path(f"/proc/{pid}/stat")
    return not estado.exists() or estado.read_text().rsplit(")", 1)[1].split()[0] != "Z"


SUPERVISOR_VARS = (("claude", "CLAUDE_CODE_SESSION_ID"), ("orca", "ORCA_AGENT_SESSION_ID"))  # F12: prova do supervisor pelo ambiente
MODELOS_APELIDO = ("haiku", "sonnet", "opus")  # o cvg aceita o apelido ou o id completo


def opcao(cmd, nome):
    """Valor de `--nome valor` ou `--nome=valor` no comando; None se ausente."""
    for i, a in enumerate(cmd):
        if a == nome and i + 1 < len(cmd) and not cmd[i + 1].startswith("--"):
            return cmd[i + 1]
        if a.startswith(nome + "="):
            return a.split("=", 1)[1] or None
    return None


def registro():
    """Registro de nascimentos: CVG_NASCIMENTOS, ou ~/.local/state/fabrica/nascimentos.jsonl (o arquivo que o painel lê)."""
    return Path(os.environ.get("CVG_NASCIMENTOS") or Path.home() / ".local/state/fabrica/nascimentos.jsonl")


def supervisor_orca_registrada(e):
    """Vincula o clock à sessão Orca do supervisor pelo nascimento estável, inclusive relógios antigos."""
    orca = os.environ.get("ORCA_AGENT_SESSION_ID", "")
    try:
        linhas = [x for x in linhas_de_nascimento(registro())
                  if isinstance(x, dict) and x.get("papel") == "supervisor" and x.get("orca") == orca and orca
                  and x.get("pasta")]
    except (OSError, KeyError, TypeError, ValueError):
        return None
    if len(linhas) != 1:
        return None
    linha = linhas[0]
    motor = linha.get("motor")
    sessao = os.environ.get("CODEX_SESSION_ID", "") if motor == "codex" else os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    if motor not in ("codex", "claude") or not sessao or linha.get("sessao") != sessao:
        return None
    snapshot = e.get("supervisor") or {}
    # Relógios antigos não guardavam motor/Orca; o nascimento estável supre esses campos.
    if snapshot.get("motor") == motor and snapshot.get("sessao") != sessao:
        return None
    if snapshot.get("orca") and snapshot.get("orca") != orca:
        return None
    return orca


def registrar_supervisor(especialista, nome=""):
    """F20: o supervisor nasce registrado, uma linha por sessão, no arquivo que o painel lê (mesmo formato do executor).
    Claude usa CLAUDE_CODE_SESSION_ID; Codex usa CODEX_SESSION_ID com identidade Orca.
    Sem identificador de sessão nada é gravado; falha de gravação vira AVISO e o comando segue."""
    codex = os.environ.get("CODEX_SESSION_ID") and os.environ.get("ORCA_AGENT_SESSION_ID")
    sessao = os.environ.get("CODEX_SESSION_ID") if codex else os.environ.get("CLAUDE_CODE_SESSION_ID")
    if not sessao:
        return
    reg = registro()
    try:
        if any(isinstance(l, dict) and l.get("papel") == "supervisor" and l.get("sessao") == sessao for l in linhas_de_nascimento(reg)):
            return  # o segundo comando da mesma sessão não repete
        linha = {"pasta": str(Path.cwd().resolve()), "folha": "", "ciclo": None, "papel": "supervisor", "pai": "",
                 "despacho": os.environ.get("ORCA_DISPATCH_ID", ""), "orca": os.environ.get("ORCA_AGENT_SESSION_ID", ""),
                 "motor": "codex" if codex else "claude", "modelo": "", "esforco": "", "especialista": especialista, "nome": nome, "sessao": sessao,
                 "hora": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
        reg.parent.mkdir(parents=True, exist_ok=True)
        with reg.open("a") as f:
            f.write(json.dumps(linha) + "\n")
    except OSError as e:
        print(f"AVISO: nao consegui gravar o nascimento do supervisor em {reg} ({e}); o comando segue", file=sys.stderr)


def linhas_de_nascimento(reg):
    """Linhas JSON do registro; linha ilegível é pulada, como o painel faz."""
    if not reg.exists():
        return []
    lidas = []
    for texto in reg.read_text(errors="replace").splitlines():
        try:
            lidas.append(json.loads(texto))
        except ValueError:
            pass
    return lidas


def registrar_do_spec(spec):
    """Todo comando que recebe spec: se o `## Papéis` declara o supervisor, ele nasce registrado antes do comando rodar."""
    try:
        papeis = papeis_de(Path(spec).read_text())
    except (OSError, ValueError):
        return  # spec ilegível: o próprio comando reporta
    for x in papeis:
        if x["papel"] == "supervisor":
            registrar_supervisor(x["especialista"], x["nome"])
            return


def agente_do_projeto(raiz, commit, nome):
    """O especialista que só o projeto tem: arquivo versionado no commit aceito (`.claude/agents/**/<nome>.md`) ou a
    `definicao:` do catálogo para `origin: projeto`. A árvore de trabalho e link simbólico não provam."""
    if normal(nome) in NOMES_GENERICOS | {"explore", "plan", "fork", "readme"}:
        return False
    try:
        arvore = git(raiz, "ls-tree", "-r", "-z", commit)
        arquivos = {i.split("\t", 1)[1] for i in arvore.split("\0") if i.startswith("100")}
        if any(p.startswith(".claude/agents/") and p.rsplit("/", 1)[1] == f"{nome}.md" for p in arquivos):
            return True
        if "factory/catalog.yaml" not in arquivos:
            return False
        import yaml  # só quem tem catálogo próprio precisa (Python da Factory, FABRICA_PY)
        catalogo = yaml.safe_load(git(raiz, "show", f"{commit}:factory/catalog.yaml"))
        return any(e.get("origin") == "projeto" and e.get("definicao") in arquivos for e in entradas_do_yaml(catalogo, nome))
    except Exception:  # sem prova legível: falha fechada
        return False


def falha_do_especialista(nome, raiz=None, commit=None):
    """"" se `nome` é especialista da biblioteca (nome ou alias); senão o motivo, com o comando que resolve.
    Uma regra só: `supervisor` e `autoriza` (item 137, B-4) chamam esta função.
    Com `raiz` e `commit` (o registro do WORKER no `fim`), vale também o especialista do próprio projeto."""
    buscar = f"python3 {Path(__file__).with_name('agentes.py')} buscar <termos>"
    if not nome.strip():
        return f"executor sem especialista: defina CVG_CLAUDE_AGENT com um nome da biblioteca; busque com `{buscar}`"
    try:
        biblioteca = agentes_da_biblioteca()
    except (OSError, ValueError, KeyError, TypeError) as e:  # índice quebrado: falha fechada, com o motivo
        return f"agentes/indice.jsonl não foi lido: {type(e).__name__}: {e}"
    if nome not in biblioteca and not (raiz and commit and agente_do_projeto(raiz, commit, nome)):
        return f"especialista '{nome}' não está na biblioteca (agentes/indice.jsonl, nome ou alias); busque com `{buscar}`"
    return ""


def falha_do_supervisor():
    """"" se a sessão do Claude Code ou a da Orca está no registro como supervisora; senão o motivo e o comando que resolve.
    Vazio não casa com nada, e linha que não é um mapa é pulada (item 137, B-1)."""
    sessao, orca = os.environ.get("CLAUDE_CODE_SESSION_ID", ""), os.environ.get("ORCA_AGENT_SESSION_ID", "")
    try:
        linhas = linhas_de_nascimento(registro())
    except OSError as e:  # registro ilegível: nada prova o supervisor, e a recusa diz por quê
        return f"registro de nascimentos não foi lido: {type(e).__name__}: {e}"
    for linha in linhas:
        if isinstance(linha, dict) and linha.get("papel") == "supervisor" and (
                (sessao and linha.get("sessao") == sessao) or (orca and linha.get("orca") == orca)):
            return ""
    return ("esta sessão não está registrada como supervisora, e executor só nasce de supervisor. "
            f"Rode antes: python3 {Path(__file__).resolve()} supervisor --especialista <nome da biblioteca> --nome <primeiro nome>")


def autoriza(a):
    """`autoriza`: sai 0 só se um executor pode nascer aqui e agora. Recusa sai 2 com `FALHA: …` no erro padrão."""
    falha = falha_do_especialista(os.environ.get("CVG_CLAUDE_AGENT", "")) or falha_do_supervisor()
    if falha:
        print(f"FALHA: {falha}", file=sys.stderr)
        return 2
    return 0


def passagem_do_supervisor():
    """SPEC 442: a tarefa da sessão, sem spec registrada, entra em spec. Falha só avisa; o comando segue."""
    try:
        da = desempenho.da_sessao(desempenho.quem_sou())  # (tarefa, fato) ou None
        if da and not registro_spec.versao_mais_nova(registro_spec.raiz() / str(da[0])):
            passagens.entra("spec", tarefa=da[0], supervisor=passagens.sessao_do_ambiente())
    except Exception as e:
        print(f"AVISO passagens: {type(e).__name__}: {e}; o comando segue", file=sys.stderr)


def supervisor(a):
    """`supervisor --especialista <nome>`: o especialista tem que estar na biblioteca; fora dela, recusa sem gravar."""
    falha = falha_do_especialista(a.especialista)
    if falha:
        print(f"FALHA: {falha}")
        return 1
    registrar_supervisor(a.especialista, a.nome)
    passagem_do_supervisor()
    # F29: as regras do supervisor, primeiro as nascidas neste projeto (F66); sem nenhuma, não imprime nada
    regras = licao.texto_do_supervisor(a.especialista, projeto_de(Path.cwd(), avisa=False))
    if regras:
        print(regras)
    return 0


def sessao_do_executor(pasta):
    """Id do .jsonl mais recente do executor em ~/.claude/projects/<pasta com [^A-Za-z0-9] trocado por '-'>/, ou None."""
    projeto = Path.home() / ".claude/projects" / re.sub(r"[^A-Za-z0-9]", "-", pasta)  # claude-only: transcrições de sessão do Claude Code
    transcritos = list(projeto.glob("*.jsonl")) if projeto.is_dir() else []
    return max(transcritos, key=lambda p: p.stat().st_mtime).stem if transcritos else None


def modelo_completo(modelo):
    """O apelido e o id completo são o mesmo modelo."""
    return f"claude-{modelo}-5-5" if modelo in MODELOS_APELIDO else modelo


def citados_no_repositorio(raiz, evals):
    """Arquivos versionados que Success Criteria cita pelo nome (glob e pasta não entram), em ordem.
    Fora do repositório, por caminho ou por link, nunca é lido; o gerado e não versionado não libera o laço."""
    palavras = re.split(r"""[\s'"`;|&<>=,:]+""", evals)
    palavras += [p.strip("()[]{}.") if not p.startswith(".") else p.rstrip("()[]{}.") for p in palavras]
    nomes = {c[0] for c in map(caminho_relativo, palavras) if c and not c[1]}
    if not nomes:
        return []
    real = os.path.realpath(raiz) + os.sep
    return sorted(n for n in nomes & set(git(raiz, "ls-files", "-z").split("\0"))
                  if os.path.isfile(Path(raiz, n)) and os.path.realpath(Path(raiz, n)).startswith(real))


def impressao_do_laco(raiz, issue, cmd):
    """O que faz dois laços serem iguais: contrato, testes, modelo e esforço. Assinatura, id e ciclo não contam."""
    texto = Path(raiz, issue).read_text()
    secao_de = r"^## (?:{})[ \t]*$.*?(?=^## |\Z)"
    evals = "".join(re.findall(secao_de.format("Success Criteria"), texto, re.M | re.S))
    contrato = re.sub(secao_de.format("Success Criteria|Ciclo anterior"), "", texto, flags=re.M | re.S)
    contrato = re.sub(r"^(?:id|status|created|signed_off\w*):.*\n", "", contrato, flags=re.M)
    testes = hashlib.sha256(evals.encode())
    declarados = (frontmatter_de(texto)[0] or {}).get("tests")
    for p in (declarados.get("paths") or []) if isinstance(declarados, dict) else []:
        c = caminho_relativo(p)
        if not c:
            continue
        base = Path(raiz, c[0])
        for arq in sorted(base.rglob("*")) if base.is_dir() else [base]:
            if arq.is_file() and "__pycache__" not in arq.parts:
                testes.update(str(arq.relative_to(raiz)).encode() + b"\0" + arq.read_bytes() + b"\0")
    for nome in citados_no_repositorio(raiz, evals):
        testes.update(nome.encode() + b"\0" + Path(raiz, nome).read_bytes() + b"\0")
    # a árvore do commit cobre o que o teste importa de tests/ sem citar; sem a pasta, o git não devolve nada
    arvore = subprocess.run(["git", "rev-parse", "-q", "--verify", "HEAD:tests"], cwd=raiz, text=True, capture_output=True)
    testes.update(arvore.stdout.encode())
    return {"contrato": hashlib.sha256(contrato.encode()).hexdigest()[:16], "testes": testes.hexdigest()[:16],
            "modelo": modelo_completo(opcao(cmd, "--model")), "esforco": opcao(cmd, "--effort")}


def laco_a_comecar(raiz, issue, cmd, sem_rc):
    """(impressão do laço ou None, recusado). A recusa imprime LICAO= e grava `barrou`; trava que quebra só avisa (F66)."""
    try:
        import travas  # aqui: até um travas.py que não carrega vira aviso
        atual = impressao_do_laco(raiz, issue, cmd)
        texto = Path(raiz, issue).read_text()
        slug = re.sub(r"^T-\d{8}-", "", Path(issue).stem)
        # sem_rc: a rodada anterior deste fundo morreu sem resultado, e ela pode recomeçar igual
        frase = "" if sem_rc else travas.laco_igual(da_folha(ledger_de(Path(raiz))[0], slug), atual)
        if not frase:
            return atual, False
        ident = licao.id_da_licao(travas.LACO_IGUAL, travas.FRASE_LACO_IGUAL)
    except Exception as e:
        print(f"AVISO: a trava laco-igual quebrou e não conferiu: {type(e).__name__}: {e}")
        return None, False
    print(f"LICAO={ident} {frase}")
    licao.anota({"fato": "barrou", "id": ident, "grupo": grupo.grupo_da_spec(texto), "projeto": projeto_de(raiz),
                 "folha": licao.id_da_tarefa(texto) or slug})
    return atual, True


def registrar_executor(raiz, folhas, cmd, log):
    """Com `cvg loop`: o executor do log (linha isolation:) entra no estado de cada folha aberta deste repositório."""
    achado = re.search(r"^isolation: worktree (.+) \(branch (.+)\)$", log.read_text(errors="replace"), re.M)
    if not achado:  # sem a linha não há prova do executor: não grava e não quebra o fundo
        return
    pasta, branch = achado.groups()
    modelo = opcao(cmd, "--model")
    entrada = {"pasta": pasta, "branch": branch, "modelo": modelo_completo(modelo),
               "esforco": opcao(cmd, "--effort"), "especialista": os.environ["CVG_CLAUDE_AGENT"], "sessao": sessao_do_executor(pasta)}

    def gravar(e):
        por_pasta = {x["pasta"]: x for x in e.get("executores", [])}
        por_pasta[pasta] = entrada  # repetir o comando troca a entrada da pasta, não duplica
        e["executores"] = list(por_pasta.values())

    for arq, e in estados_abertos(folhas):
        if e.get("raiz") == raiz:
            anotar(arq, gravar)


def so_juiz(cmd, raiz):
    """F20 revisor-sem-edicao: especialista que o ## Papéis do spec declara só como juiz não roda como executor.
    Nome comparado sem crase e sem prefixo `agentspec:`, porque spec e variável vêm em formatos diferentes."""
    def nome(texto):
        return texto.strip().strip("`").strip().removeprefix("agentspec:")
    agente, spec = nome(os.environ.get("CVG_CLAUDE_AGENT", "")), opcao(cmd, "--issue")
    if not agente or not spec or not Path(raiz, spec).is_file():
        return False  # sem spec legível: segue como antes
    papeis = {p["papel"] for p in papeis_de(Path(raiz, spec).read_text()) if nome(p["especialista"]) == agente}
    return papeis == {"juiz"}


def versao_da_factory(raiz):
    """Texto x.y.z do VERSION da Factory, aparado; None sem arquivo ou fora de x.y.z (anexo C: nunca inventa número)."""
    try:
        texto = Path(raiz, "VERSION").read_text().strip()
    except (OSError, ValueError):
        return None
    return texto if re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", texto) else None


def copia_da_factory(destino):
    """Cópia da Factory deste checkout: o laço lê esta cópia, e atualizar o clone no meio não muda o que ele lê.
    Devolve (cópia, versão): a versão é lida antes da cópia, então, se o VERSION mudar no meio, a cópia nunca fica
    com um número mais novo que o código copiado."""
    shutil.rmtree(destino, ignore_errors=True)  # cópia pela metade de um laço morto: refaz inteira
    raiz = Path(__file__).resolve().parent.parent
    versao = versao_da_factory(raiz)
    for parte in (".agents", "agentes", "bin", "skills"):
        shutil.copytree(raiz / parte, destino / parte, symlinks=True, ignore=shutil.ignore_patterns("__pycache__"))
    origem = raiz / ".origem"  # cópia de cópia mantém o primeiro clone
    (destino / ".origem").write_text(origem.read_text() if origem.exists() else str(raiz))
    return destino, versao


def systemd(*cmd):
    """Saída de um comando do systemd, ou None se ele não existe, falha ou passa de 10 s. Nunca levanta exceção."""
    try:
        r = subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout if r.returncode == 0 else None


def no_grupo():
    """Prefixo que põe a rodada no grupo com teto de memória (B-1, B-2); [] sem o systemd do usuário (B-3)."""
    grupo = ["systemd-run", "--user", "--scope", "--quiet", "--collect", "--slice=factory.slice"]
    if systemd(*grupo, "true") is None:  # o prefixo com `true` prova que o systemd do usuário aceita a rodada
        return []
    teto = systemd("systemctl", "--user", "set-property", "--runtime", "factory.slice", "MemoryMax=8704M", "MemorySwapMax=2G")
    return grupo if teto is not None else []  # MemoryHigh não entra: trava o grupo inteiro, não só o guloso


def mortos_por_memoria():
    """Processos que o Linux matou por falta de memória no grupo (linha oom_kill); 0 sem grupo ou sem arquivo."""
    grupo = systemd("systemctl", "--user", "show", "factory.slice", "-p", "ControlGroup", "--value")
    if not grupo or not grupo.strip():
        return 0
    try:
        eventos = Path("/sys/fs/cgroup" + grupo.strip(), "memory.events").read_text()
    except OSError:
        return 0
    for linha in eventos.splitlines():
        nome, _, valor = linha.partition(" ")  # oom_group_kill é outra linha: não a lê
        if nome == "oom_kill" and valor.strip().isdigit():
            return int(valor)
    return 0


def fundo(nome, cmd, espera, de_novo, leve=False, trava=None, termina=False, aceite=None, cabecalho=None, tela_longa=None):
    """aceite = (slug da folha, prazo em s): o prazo é o único corte; só a própria folha conta, sem o teto dela.
    cabecalho = o do passo de agora (F62) quando a rodada é o aceite; o laço monta o seu (ver agora.py)."""
    if tela_longa is not None and not tela_longa.strip():  # B-2 (30/12): o motivo do comando de tela sem limite não pode ser vazio
        print("FALHA: --tela-longa precisa de um motivo, uma frase (ex.: --tela-longa \"e2e de login: o Chromium leva 4 min\")")
        return 2
    tela = TELA.search(" ".join(cmd)) is not None and tela_longa is None  # comando de tela morre no limite, sem --tela-longa
    passo_agora.varre()  # F62: o registro de quem morreu sai antes de qualquer rodada
    e_loop = cmd[:2] == ["cvg", "loop"]
    if e_loop and not os.environ.get("CVG_CLAUDE_AGENT"):  # F12: executor sem especialista nem começa
        print("FALHA: cvg loop sem CVG_CLAUDE_AGENT no ambiente: todo executor tem especialista "
              "(ex.: CVG_CLAUDE_AGENT=agentspec:python:python-developer; catálogo em skills/fabrica/references/especialistas.md)")
        return 2
    raiz = git(".", "rev-parse", "--show-toplevel")
    if e_loop and so_juiz(cmd, raiz):  # F20: juiz não edita; o mesmo especialista como worker passa
        print(f"FALHA: CVG_CLAUDE_AGENT={os.environ['CVG_CLAUDE_AGENT']} está no ## Papéis do spec só como juiz: "
              "juiz não roda como executor (declare o especialista também como worker, ou troque CVG_CLAUDE_AGENT)")
        return 2
    comum = Path(raiz, git(raiz, "rev-parse", "--git-common-dir"))
    issue = opcao(cmd, "--issue") if e_loop and "--estimate" not in cmd else None
    if issue:  # sem relógio o preflight não passou: o loop rodaria e a folha sairia accepted: false no medidor
        slug = re.sub(r"^T-\d{8}-", "", Path(issue).stem)
        arq = comum / "folha" / f"{slug}.json"
        if arq.exists() and ler_estado(arq).get("raiz") != raiz:
            print(f"FALHA: folha {slug} pertence a outra árvore; nada foi iniciado")
            return 2
        try:  # B-2: teste comitado depois do contrato e fora da lista: o laço não abre, nem a cópia do motor começa
            recusa = forma.erros(Path(raiz, issue).read_text(), Path(raiz), laco=True)
        except OSError as e:
            recusa = [f"spec {issue} não se lê: {e.strerror}"]
        for r in recusa:
            print(f"FALHA: {r}")
        if recusa:
            print(f"ORIENTAÇÃO: rode folha.py preflight {issue} antes do fundo")
            return 2
    pasta = comum / "folha" / f"{nome}-{hashlib.sha1(raiz.encode()).hexdigest()[:8]}"  # um por worktree
    rc, pid, log, entregue = pasta / "rc", pasta / "pid", pasta / "log", pasta / "entregue"
    sem_vaga = pasta / "sem-vaga"  # marca do vaga.py: um 69 do próprio comando é resultado comum
    leve = leve or (e_loop and "--estimate" in cmd)
    head = git(raiz, "rev-parse", "HEAD")
    rodando = pid.exists() and not rc.exists() and vivo(int(pid.read_text()))
    sem_rc = pid.exists() and not rc.exists() and not rodando  # lido antes de apagar a pasta
    marca = pasta / "laco.json"  # a impressão do laço, do começo até o resultado
    # resultado ainda não entregue vale mesmo que o comando tenha commitado; depois de entregue, HEAD novo roda de novo
    recriar = not rodando and (de_novo or (entregue.exists() and entregue.read_text() != head))
    vai_iniciar = not rodando and (recriar or not rc.exists())
    def estouros():
        if aceite:  # só a própria folha, sem teto: o aceite para no prazo, não no teto (B-2, B-3)
            abertos = [(e, sem_teto(e)) for _, e in estados_abertos(pasta.parent)
                       if e.get("raiz") == raiz and e.get("task") == aceite[0]]
            alvo = aceite[0]
        else:
            abertos = [(e, e) for _, e in estados_abertos(pasta.parent) if e.get("raiz") == raiz]
            alvo = nome
        avisos = [av for _, e in abertos for av in checar(e)]
        for original, _ in abertos:
            if folha_de(original.get("task")) != folha_de(alvo):
                continue
            incidente = incidente_pendente(original, agora())
            if incidente:
                avisos.append(("PARAR", mensagem_licao_pendente(incidente, issue or "<spec>")))
        return avisos

    if vai_iniciar:
        if issue:
            avaliacao = avaliar_preflight(issue, Path(raiz))
            if relatar_preflight(avaliacao):
                print(f"ORIENTAÇÃO: rode folha.py preflight {issue} antes do fundo")
                return 1
        spec_pendente = issue or "<spec>"
        for _, e in estados_abertos(comum / "folha"):
            if e.get("raiz") != raiz or folha_de(e.get("task")) != folha_de(nome):
                continue
            incidente = incidente_pendente(e, agora())
            if incidente:
                print(mensagem_licao_pendente(incidente, spec_pendente))
                print("FUNDO=PARADO por lição pendente; nada foi iniciado")
                return 2
        tarefa = relogio_da_tarefa(raiz)  # só quando uma rodada vai começar; a que já corre não é morta
        if tarefa:
            barra = tarefa[0] and not (leve or termina)
            print(("FALHA: " if barra else "AVISO: ") + tarefa[1])
            if barra:
                return 2
        teto = teto_da_tarefa(raiz)  # B-4 (30/12): em dobro a rodada nova não abre, nem com causa; em passou só avisa
        if teto:
            texto = conta.texto_da_faixa(teto["faixa"], teto["usd"], teto["faltam"])
            if teto["faixa"] == "dobro":
                print(texto)
                print("FUNDO=PARADO pelo teto da tarefa; nada foi iniciado")
                return 2
            if texto:
                print(texto)
        avisos_antes = estouros()  # B-1: folha no limite duro não começa; o filho nem sai
        parados = [m for n, m in avisos_antes if n == "PARAR"]
        if parados:
            mostrar([a for a in avisos_antes if a[0] == "AVISO"])  # o saldo que cada folha da raiz tem (B-2)
            for _, e in estados_abertos(pasta.parent):  # sem revisão posterior à recusa dela, a folha recusada fica com saldo 0 (B-3)
                if not aceite and e.get("raiz") == raiz and not teto_da_folha(e)[1] and parar(checar(e)):  # o aceite não tem teto
                    print(f"AVISO: saldo adicional: 0 min para a folha {e['task']}: nenhuma revisão oficial posterior à recusa dela")
            if not aceite:  # F29 (B-1, B-2): o teto de cada folha da raiz que estourou vira lição antes de o fundo parar
                for _, e in estados_abertos(pasta.parent):
                    licao_do_teto(e, raiz)
            print("FALHA: folha sem saldo, nada começou: " + "; ".join(parados))
            print("FUNDO=PARADO pelo teto antes de começar; nada foi iniciado")
            return 1
        if issue:  # com risco, o laço não começa sem o ok do dono: lido antes de copiar o motor (B-3)
            laco, recusado = laco_a_comecar(raiz, issue, cmd, sem_rc)
            if recusado:
                return 1
        if recriar:
            shutil.rmtree(pasta, ignore_errors=True)
        pasta.mkdir(parents=True, exist_ok=True)
        if issue:
            prova_de(raiz, slug).unlink(missing_ok=True)  # B-1: só uma execução nova invalida a prova anterior
            estado, _ = arquivo_estado(issue)
            if not estado.exists():
                _, aberto = iniciar(issue)  # a reserva de caminhos vem antes do relógio
            else:
                esperar_caminhos(issue)  # recupera folhas antigas ainda sem reserva
                aberto = ler_estado(estado)
            for l in licoes_do_supervisor(aberto, Path(raiz, issue).read_text()):
                print(l)
            if laco:
                gravar_json(marca, {**laco, "rc": None})
        env = dict(os.environ)
        env.pop(passo_agora.CABECALHO, None)  # o cabeçalho é de cada rodada: sem ele, o vaga.py não grava passo
        for var in ("VITEST_MAX_FORKS", "VITEST_MAX_THREADS", "VITEST_MAX_WORKERS"):  # vitest sobe no máximo 3 processos
            env.setdefault(var, "3")  # quem já trouxe um valor fica com ele
        if cmd[:2] == ["cvg", "loop"]:
            # o laço lê a cópia feita agora (o kernel vem junto), não o checkout, que pode mudar no meio
            copia, versao = copia_da_factory(pasta / "factory")
            env["CVG_HOME"] = str(copia / ".agents")
            if issue:  # o fim grava esta versão, a do começo do laço, mesmo que a Factory mude depois
                anotar(comum / "folha" / f"{slug}.json", lambda e: e.update(factory_versao=versao))
        casca = 'f=$1; shift; "$@"; echo $? > "$f.tmp"; mv "$f.tmp" "$f"'
        if aceite:  # prazo próprio do aceite (B-1): as folhas da pasta não o cortam (B-3)
            sobra = [aceite[1]]
        else:
            sobra = [sobra_da_folha(e, agora()) for _, e in estados_abertos(pasta.parent) if e.get("raiz") == raiz]
        if tela:  # B-2 (30/12): o comando de tela morre no limite; o `timeout` usa o menor dos limites
            sobra = [*sobra, TELA_TETO_S]
        if sobra:
            cmd = ["timeout", "--kill-after=10", f"{max(min(sobra), 1):.0f}", *cmd]
        if not leve:  # o timeout fica por dentro: só começa a contar com a vaga na mão
            if issue:  # o laço: a etapa depois da vaga é escrevendo (F62)
                cabecalho = passo_agora.cabecalho(raiz, comum, issue, "escrevendo", os.environ.get("CLAUDE_CODE_SESSION_ID"))
            if cabecalho:
                env[passo_agora.CABECALHO] = json.dumps(cabecalho)
            cmd = [sys.executable, str(Path(__file__).resolve().with_name("vaga.py")), "--sem-vaga", str(sem_vaga),
                   *(["--trava", trava] if trava else []), "--", *cmd]
        if issue:
            esperar_caminhos(issue)  # a reserva também precisa existir no instante de ligar o executor
            estado, _ = arquivo_estado(issue)
            if not estado.exists() or ler_estado(estado).get("raiz") != raiz:
                print("FALHA: folha fechou antes de iniciar o executor")
                return 2
        prefixo = no_grupo()
        (pasta / "mortos").write_text(str(mortos_por_memoria()))  # contagem de antes: quem espera pode ser outra chamada
        with log.open("w") as saida:
            filho = subprocess.Popen([*prefixo, "sh", "-c", casca, "sh", str(rc), *cmd], cwd=raiz, env=env,
                                     stdin=subprocess.DEVNULL, stdout=saida, stderr=saida, start_new_session=True)
        pid.write_text(str(filho.pid))
        if issue:
            nascimento = nascimento_processo(filho.pid)
            if nascimento is not None:
                estado = comum / "folha" / f"{slug}.json"
                if estado.exists() and ler_estado(estado).get("raiz") == raiz:
                    anotar(estado, lambda e: e.update(executor_ciclo={"pid": filho.pid,
                                                                        "nascimento": nascimento}))
    fim = time.monotonic() + espera
    # estouros() relê todos os relógios e roda um git log por relógio: caro demais para cada 0,2 s (B-5). Confere
    # a cada 2 s; o fim do comando e o vivo() são baratos e seguem a cada 0,2 s. Tradeoff: um teto que passa no
    # meio da espera é notado em até 2 s; o teto já passado na chegada é notado na primeira conferência.
    ultimo = None
    while not rc.exists() and time.monotonic() < fim and vivo(int(pid.read_text())):
        if ultimo is None or time.monotonic() - ultimo >= 2:
            ultimo = time.monotonic()
            if parar(estouros()):
                break
        time.sleep(0.2)
    if e_loop:  # a cada chamada: o executor que ainda não tinha aparecido no log entra na próxima
        registrar_executor(raiz, comum / "folha", cmd, log)
    print("\n".join(log.read_text(errors="replace").splitlines()[-30:]))
    avisos = estouros()
    mostrar(avisos)
    antes = pasta / "mortos"  # rodada aberta pela versão antiga não tem o arquivo: sem aviso
    faltou_memoria = (rc.exists() and rc.read_text().strip() != "0" and antes.exists()
                      and mortos_por_memoria() > int(antes.read_text()))
    if issue and marca.exists():  # o fim copia isto para o medidor
        dados = json.loads(marca.read_text())
        if rc.exists():
            dados["rc"] = int(rc.read_text().strip())
            dados.update({"sem_vaga": True} if sem_vaga.exists() else {})
            dados.update({"memoria": True} if faltou_memoria else {})
        arq = comum / "folha" / f"{slug}.json"
        if arq.exists() and ler_estado(arq).get("raiz") == raiz:
            anotar(arq, lambda e: e.update(laco=dados))
    if rc.exists() and sem_vaga.exists():  # o comando não rodou: nada a guardar como resultado
        shutil.rmtree(pasta, ignore_errors=True)
        print("FUNDO=SEM_VAGA rc=69")
        return 69
    if parar(avisos):
        if not rc.exists():
            raiz_pid = int(pid.read_text())
            arvore = arvore_de_processo(raiz_pid, nascimento_processo(raiz_pid)) or []  # antes do SIGTERM: sem a raiz, os filhos se perdem
            try:
                os.killpg(raiz_pid, signal.SIGTERM)  # o timeout tem grupo próprio: o killpg sozinho não chega ao laço (medido 30/12)
            except ProcessLookupError:
                pass
            for alvo, identidade in arvore:
                try:
                    if nascimento_processo(alvo) == identidade:
                        os.kill(alvo, signal.SIGTERM)
                except ProcessLookupError:
                    pass
            limite = time.monotonic() + 10  # tradeoff: laço que ignora SIGTERM perde a cópia depois de 10 s; o próximo fundo a refaz
            while time.monotonic() < limite and any(nascimento_processo(a) == i and vivo(a) for a, i in arvore):
                time.sleep(0.2)
        # a cópia só some com o laço morto: ele lê folha.py dela (30/12: "can't open file" no mesmo segundo da parada)
        shutil.rmtree(pasta / "factory", ignore_errors=True)
        print(f"FUNDO=PARADO pelo teto. log={log}")
        return 1
    if rc.exists():
        entregue.write_text(git(raiz, "rev-parse", "HEAD"))
        shutil.rmtree(pasta / "factory", ignore_errors=True)
        codigo = rc.read_text().strip()
        if tela and codigo == "124":  # B-2: o timeout matou o comando de tela no limite; a rodada já fechou, nada fica aberto
            print(f"FALHA: comando de tela passou de {TELA_TETO_S:g} s e foi morto. Se ele precisa de mais tempo, rode de novo "
                  "com --tela-longa \"<motivo>\"")
        if issue:
            prova_do_verde(raiz, issue, slug, codigo, log)  # B-1: só o laço que fechou verde grava a prova
        if faltou_memoria:
            print("AVISO: faltou memória durante esta rodada e o Linux matou um processo do grupo: "
                  "o vermelho pode não ser do código. Repita com --de-novo antes de mudar qualquer coisa")
        print(f"FUNDO=FIM rc={codigo} log={log}")
        return int(codigo)
    if not vivo(int(pid.read_text())):
        print(f"FUNDO=MORTO sem resultado; rode de novo. log={log}")
        return 1
    print(f"FUNDO=RODANDO rode o MESMO comando de novo para esperar. log={log}")
    return EM_ANDAMENTO


def passo(cmd, cwd, env, exige=None, linha9=None):
    print("+", " ".join(cmd), flush=True)
    if linha9 is None:
        r = subprocess.run(cmd, cwd=cwd, env=env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    else:  # o descritor 9 leva a prova ao accept (reuse_attempt, accept-task.sh); sem ele o accept roda tudo
        leitura, escrita = os.pipe()
        os.write(escrita, (linha9 + "\n").encode())  # o read do accept acaba em erro sem a quebra final
        os.close(escrita)
        try:
            r = subprocess.run(["sh", "-c", 'exec 9<&"$1"; shift; exec "$@"', "sh", str(leitura), *cmd], cwd=cwd, env=env,
                               text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, pass_fds=(leitura,))
        finally:
            os.close(leitura)
    print(r.stdout, flush=True)
    if r.returncode or (exige and exige not in r.stdout.split()):
        sys.exit(f"ACEITE=FALHOU em '{cmd[0]} {cmd[1]}' (rc={r.returncode}, esperado {exige or 'rc 0'})")


def backend_selado(raiz, spec, base):
    """Backend do handoff, lido do frontmatter YAML da base selada (o que o handoff vê): `execution_backend`.

    Exemplo no corpo Markdown não conta (lição 111). `any`, campo ausente ou base sem o spec mantêm claude.
    Tradeoff: frontmatter ilegível na base também cai em claude (contrato legado). Upgrade: recusar com ACEITE=FALHOU.
    """
    lido = subprocess.run(["git", "show", f"{base}:{spec.as_posix()}"], cwd=raiz, text=True, capture_output=True)
    dados = frontmatter_de(lido.stdout)[0] if lido.returncode == 0 else None
    valor = (dados or {}).get("execution_backend")
    return "claude" if valor in (None, "", "any") else str(valor)


def aceite_interno(a):
    pedido = juiz_pedido(a)
    raiz = Path(git(".", "rev-parse", "--show-toplevel"))
    spec = Path(a.spec).resolve().relative_to(raiz)
    base, codigo = git(raiz, "rev-parse", a.base), git(raiz, "rev-parse", "HEAD")
    # /tmp fixo e curto: TMPDIR longo derruba o tsx no vitest
    temp = Path(tempfile.mkdtemp(prefix="ac-", dir="/tmp"))
    arvore, handoff = temp / "w", temp / "handoff.json"
    rodou = temp / "rodou.jsonl"  # o registrador anota aqui os npx/npm que passam no accept (ver ja_passou.py)
    env = {**os.environ, "TASKSPEC_BACKLOG_DIR": str(spec.parent), "TASKSPEC_WORKSPACE_ROOT": str(arvore), "TMPDIR": str(temp),
           "TASKSPEC_ACCEPTANCE_DIR": str(recibos_do_repo(raiz))}  # o aceite lê e grava onde o loop grava: fora da árvore
    env.setdefault("CVG_HOME", str(Path(__file__).resolve().parent.parent / ".agents"))
    git(raiz, "worktree", "add", "-q", "--detach", str(arvore), base)
    try:
        passo(["taskspec", "handoff", str(spec), "--backend", backend_selado(raiz, spec, base), "--out", str(handoff)], arvore, env)
        git(arvore, "checkout", "-q", "--", ".")
        git(arvore, "checkout", "-q", "--detach", codigo)
        for trava, cmd in INSTALAR:
            if (arvore / trava).exists():
                passo(cmd, arvore, env)
        estado, slug = arquivo_estado(raiz / spec)
        historico_reescrito(raiz, base, estado)  # o fundo roda depois da checagem do aceite
        recibo_comitado(raiz, spec, codigo)  # o commit aceito, não o HEAD de horas atrás
        if pedido:
            veredito = julgar(spec, base, arvore, env, estado)
            if veredito != "UPHELD":
                sys.exit(f"ACEITE=FALHOU veredito do juiz: {veredito}")
        else:  # o accept abaixo roda o eval do spec neste checkout limpo; ACCEPTED=0 falha
            print(f"JUIZ=DESLIGADO {DESLIGADO} (14/12): aceite = eval do spec em checkout limpo de {codigo[:9]}", flush=True)
        if estado.exists() and parar(checar(sem_teto(ler_estado(estado)))):  # o prazo do fundo é o corte, não o teto (B-2)
            sys.exit("ACEITE=FALHOU teto da folha: rode folha.py progresso")
        git(arvore, "checkout", "-q", "--", ".")
        linha9 = telas_da_prova(raiz, spec, codigo, slug)  # B-2: sem opção; a prova desta spec e desta árvore basta
        print("PROVA=" + (f"LIDA {linha9}" if linha9 else "RECUSADA: o aceite roda tudo"), flush=True)
        # B-1: o que a prova reaproveitada já mostrou entra no registro; o accept acrescenta o que ele rodar
        rodou.write_text("".join(json.dumps({"argv": argv}) + "\n" for argv in rodou_da_prova(raiz, spec, codigo, slug, arvore)))
        passo(["taskspec", "accept", "--stamp", "--handoff", str(handoff), str(spec)], arvore,
              {**env, "PATH": f"{REGISTRADOR}{os.pathsep}{env['PATH']}", "FABRICA_JA_PASSOU": str(rodou)}, "ACCEPTED=1",
              linha9=linha9)
        try:  # depois do accept, e só dele: a conferência reaproveita o que passou aqui; sem registro, roda de novo
            ja_passou.grava_registro(raiz, codigo, rodou)
        except Exception as e:
            print(f"AVISO registro da conferência não gravado: {e}", flush=True)
        historico_reescrito(raiz, base, estado)
        # traz só os recibos; o que os testes gerarem na árvore temporária fica lá
        novos = git(arvore, "ls-files", "-z", "--modified", "--others", "--exclude-standard").split("\0")
        novos = [n for n in novos if n]
        locais = [n for n in novos if e_recibo(n, spec) and git(raiz, "status", "--porcelain", "--", n)]
        locais += git(raiz, "diff", "--name-only", codigo, "HEAD", "--", str(spec)).split()
        if locais:
            sys.exit(f"ACEITE=FALHOU há alteração local que o recibo sobrescreveria: {locais}")
        if not estado.exists():  # antes de copiar recibo: folha fechada no meio não é aceita
            sys.exit("ACEITE=FALHOU folha sem relógio: fechada durante o aceite")
        for nome in novos:
            if e_recibo(nome, spec) and (arvore / nome).is_file():
                (raiz / nome).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(arvore / nome, raiz / nome)
                print("recibo:", nome)
        if parar(checar(sem_teto(ler_estado(estado)))):  # verde dentro do prazo passa mesmo depois do teto (B-2)
            sys.exit("ACEITE=FALHOU teto da folha estourado durante o aceite")
        def fechar(e):  # sob a trava: veredito gravado por um juiz concorrente também é conferido
            historico_reescrito(raiz, base, estado)
            e.update(aceito=codigo, aceito_em=agora().isoformat(), base=base, juiz=pedido,
                     espera_ate_aceite=espera_s(e, agora()))

        anotar(estado, fechar)
    finally:
        subprocess.run(["git", "worktree", "remove", "--force", str(arvore)], cwd=raiz)
        shutil.rmtree(temp, ignore_errors=True)
    print("ACEITE=OK")
    return 0


def e_recibo(nome, spec):
    return nome.startswith(".taskspec/") or nome in (str(spec), str(spec.parent / "_metrics.jsonl"))


def fora_do_commit(raiz, spec, desde="HEAD"):
    """Arquivos diferentes de `desde` (inclusive não rastreados) que não são recibo nem medidor."""
    nomes = git(raiz, "diff", "--name-only", "-z", desde).split("\0")
    nomes += git(raiz, "ls-files", "-z", "--others", "--exclude-standard").split("\0")
    return [n for n in nomes if n and not e_recibo(n, spec) and n != "factory/runs.jsonl"
            and not (desde != "HEAD" and Path(n).parent == Path("factory") and n.endswith((".md", ".jsonl")))]


def recibos_do_repo(raiz):
    """Recibos do cvg loop e do aceite: fora de todo worktree e de todo commit, comum aos worktrees do repo."""
    return Path(git(raiz, "rev-parse", "--path-format=absolute", "--git-common-dir"), "cvg-recibos")


def recibo_comitado(raiz, spec, commit="HEAD"):
    """Recibo do cvg loop comitado na árvore do commit julgado (kernel antigo). Falha fechada, sem reverter."""
    s = Path(spec)
    rel = (s.resolve().relative_to(Path(raiz).resolve()) if s.is_absolute() else s).as_posix()
    lido = subprocess.run(["git", "show", f"{commit}:{rel}"], cwd=raiz, text=True, capture_output=True)
    ident = campo(lido.stdout, "id", r"(T-\d{8}-\S+)") if lido.returncode == 0 else None
    if not ident:  # o id vem do commit julgado, não do worktree (que pode ter sido editado): sem ele, recusa
        sys.exit(f"FALHA: sem 'id: T-...' em {rel} no commit {commit[:9]}: não dá para conferir o recibo")
    rastro = re.compile(rf"(^|/)\.taskspec/acceptance/{re.escape(ident)}/")
    presos = [n for n in git(raiz, "ls-tree", "-r", "--name-only", commit).splitlines() if rastro.search(n)]
    if presos:
        sys.exit(f"ACEITE=FALHOU recibo do cvg loop comitado na árvore julgada ({presos[0]}, kernel antigo): "
                 "rode o cvg loop de novo (o recibo novo fica fora do branch) e tire o recibo antigo da árvore com um "
                 "commit novo; reescrever o histórico não é caminho.")


def prova_de(raiz, slug):
    """Prova do laço da folha no git comum (.git/folha): fora do worktree, onde a tentativa não a escreve (B-1)."""
    return Path(git(raiz, "rev-parse", "--path-format=absolute", "--git-common-dir"), "folha", f"{slug}.prova")


def rodou_de(raiz, slug):
    """B-1: o que o laço viu passar na volta verde, ao lado da prova (`<git comum>/folha/<slug>.rodou.jsonl`)."""
    return Path(git(raiz, "rev-parse", "--path-format=absolute", "--git-common-dir"), "folha", f"{slug}.rodou.jsonl")


def comandos_da_volta(texto, volta):
    """B-1: o argv de cada linha `RODOU <volta> <json>` do log, na ordem. Linha quebrada, recuada ou sem `argv` de
    lista de texto é ignorada."""
    comandos = []
    for m in re.finditer(rf"^RODOU {volta} (.*)$", texto, re.M):
        try:
            dado = json.loads(m.group(1))
        except ValueError:
            continue
        argv = dado.get("argv") if isinstance(dado, dict) else None
        if isinstance(argv, list) and argv and all(isinstance(a, str) for a in argv):
            comandos.append({"argv": argv})
    return comandos


def prova_do_verde(raiz, issue, slug, codigo, log):
    """B-1: o laço que fechou verde (rc 0 e a linha GREEN do kernel) grava `verde <spec> <árvore> <N>`, com a spec e a
    árvore do commit que ele deixou em task/<slug>: é esse commit que o aceite julga. Ao lado, grava o que o log mostra
    em `RODOU <N> <json>`, regravado a cada verde (vazio se não houver). Os outros fins não gravam."""
    texto = log.read_text(errors="replace")
    verde = re.search(r"^GREEN at iteration (\d+)\.", texto, re.M)
    if codigo != "0" or not verde:
        return
    try:
        spec = Path(raiz, issue).relative_to(raiz).as_posix()
        spec_hash, arvore = git(raiz, "rev-parse", f"task/{slug}:{spec}"), git(raiz, "rev-parse", f"task/{slug}^{{tree}}")
    except (ValueError, subprocess.CalledProcessError):  # sem o branch ou sem o contrato: sem prova, o aceite roda tudo
        print("AVISO prova do laço não gravada: sem o branch task/" + slug, flush=True)
        return
    prova_de(raiz, slug).write_text(f"verde {spec_hash} {arvore} {verde.group(1)}\n")
    comandos = comandos_da_volta(texto, verde.group(1))
    rodou_de(raiz, slug).write_text("".join(json.dumps(c) + "\n" for c in comandos), encoding="utf-8")


def telas_da_prova(raiz, spec, codigo, slug):
    """B-2: a linha `telas` para o accept, se a prova é desta spec e desta árvore do commit julgado; senão None (B-3)."""
    try:
        partes = prova_de(raiz, slug).read_text().split()
        atual = [git(raiz, "rev-parse", f"{codigo}:{spec.as_posix()}"), git(raiz, "rev-parse", f"{codigo}^{{tree}}")]
    except (OSError, subprocess.CalledProcessError):
        return None
    if len(partes) != 4 or partes[0] != "verde" or partes[1:3] != atual or not re.fullmatch(r"[1-9][0-9]*", partes[3]):
        return None
    return f"telas {partes[1]} {partes[2]} {partes[3]}"


def rodou_da_prova(raiz, spec, codigo, slug, arvore):
    """B-1: o argv que o laço viu passar, se a prova é desta spec e desta árvore do commit julgado e a árvore do aceite
    (`arvore`) está limpa; senão []. Erro de leitura também devolve []: na dúvida, o registro não reaproveita nada."""
    try:
        if telas_da_prova(raiz, spec, codigo, slug) is None or git(arvore, "status", "--porcelain"):
            return []
        linhas = rodou_de(raiz, slug).read_text(encoding="utf-8").splitlines()
        argvs = [json.loads(linha)["argv"] for linha in linhas if linha.strip()]
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError):
        return []
    if not all(isinstance(argv, list) and argv and all(isinstance(t, str) for t in argv) for argv in argvs):
        return []
    return argvs


def prazo_do_aceite(arq, raiz, spec):
    """Prazo próprio do aceite (s): o maior entre o que sobra do teto da folha e 3 x o maior Exit Check do laço desta
    tarefa (cvg/loop/<tarefa>/attempts/*.log). Sem registro do teste, o maior entre o que sobra e PISO_ACEITE_S."""
    sobra = sobra_da_folha(ler_estado(arq), agora())
    logs = Path(raiz, "cvg/loop", Path(spec).stem, "attempts").glob("*.log")
    testes = [float(s) for log in logs
              for s in re.findall(r"^Exit Check: \S+ \(([\d.]+)s\)", log.read_text(errors="replace"), re.M)]
    return max(sobra, 3 * max(testes) if testes else PISO_ACEITE_S)


def aceite(a):
    nome = "aceite-" + Path(a.spec).stem
    raiz = git(".", "rev-parse", "--show-toplevel")
    spec = Path(a.spec).resolve().relative_to(raiz)
    arq, slug = arquivo_estado(a.spec)
    if not arq.exists():
        sys.exit("ACEITE=FALHOU folha sem relógio: rode folha.py preflight")
    recibo_comitado(raiz, spec)  # antes da árvore suja: o recibo antigo é o que precisa de ação
    sujos = fora_do_commit(raiz, spec)
    if sujos:
        sys.exit(f"ACEITE=FALHOU árvore suja: commite ou reverta antes (só o commit é julgado): {sujos}")
    base = base_certa(raiz, spec, a.base)  # antes do handoff: base errada não custa juiz
    historico_reescrito(raiz, base, arquivo_estado(a.spec)[0])
    cmd =[sys.executable, str(Path(__file__).resolve()), "_aceite", str(Path(a.spec).resolve()), "--base", base]
    if juiz_pedido(a):  # resultado sem juiz não serve para quem pediu juiz: outro fundo
        nome, cmd = nome + "-juiz", cmd + ["--juiz", juiz_pedido(a)]
    cab = passo_agora.cabecalho(raiz, Path(raiz, git(raiz, "rev-parse", "--git-common-dir")), str(spec), "conferindo",
                          os.environ.get("CLAUDE_CODE_SESSION_ID"))  # F62: o aceite grava 'conferindo'
    return fundo(nome, cmd, a.espera, a.de_novo, termina=True, aceite=(slug, prazo_do_aceite(arq, raiz, spec)),
                 cabecalho=cab)


def previa(a):
    erros = []
    if subprocess.run(["systemctl", "--user", "is-active", "--quiet", a.unit]).returncode:
        erros.append(f"unidade {a.unit} não está ativa: suba com systemd-run --user (sobrevive ao worker)")
    lib = Path(sys.executable).resolve().parent.parent / "lib"  # libs do Chromium do Python da Factory (FABRICA_PY) (libasound)
    env = {**os.environ, "LD_LIBRARY_PATH": f"{lib}:{os.environ.get('LD_LIBRARY_PATH', '')}"}
    dom = subprocess.run(DOM_CMD + [a.url], capture_output=True, text=True, timeout=90, env=env)
    if dom.returncode:
        erros.append(f"WSL não renderiza {a.url}: {dom.stderr.strip()[-300:]}")
    # Windows: só alcance (curl lê o HTML do servidor, sem JavaScript); o dado vem do DOM renderizado no WSL
    win = subprocess.run([CURL_WIN, "-fsS", "--max-time", "15", a.url], capture_output=True)
    if win.returncode:
        erros.append(f"Windows não abre {a.url} (curl.exe rc={win.returncode})")
    erros += [f"DOM: falta '{t}' (porta de outro programa ou tela sem o dado real)" for t in a.contem if t not in dom.stdout]
    erros += [f"DOM: apareceu '{t}'" for t in a.nao_contem if t in dom.stdout]
    for e in erros:
        print("FALHA:", e)
    print("PREVIA=" + ("FALHOU" if erros else "OK"))
    return 1 if erros else 0


def avisar_factory_nova():
    """Aviso, nunca bloqueia: se skills da Factory principal mudaram desde a versão vista deste worktree, escreve no stderr FACTORY ATUALIZADA com o que reler. A versão vista fica no git-dir do worktree (`factory-vista`)."""
    try:
        dono = git_em(Path.cwd(), "rev-parse", "--path-format=absolute", "--git-dir")
        nova = git_em(PRINCIPAL, "rev-parse", "origin/main")
        if dono.returncode or nova.returncode:
            return  # fora de repositório ou sem origin/main: nada a avisar, nada a guardar
        nova = nova.stdout.strip()
        marca = Path(dono.stdout.strip(), "factory-vista")
        vista = marca.read_text(errors="replace").strip() if marca.is_file() else ""
        if not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", vista):
            vista = ""  # marca ausente ou ilegível: recomeça na versão nova, sem aviso
        if vista and vista != nova:
            d = git_em(PRINCIPAL, "diff", "--name-only", vista, nova, "--", "skills", ".agents/skills")
            if d.returncode == 0 and d.stdout.strip():
                existem = [str(PRINCIPAL / f) for f in d.stdout.splitlines() if (PRINCIPAL / f).is_file()]
                print(f"FACTORY ATUALIZADA: releia antes de seguir: {', '.join(existem) or '(só remoções em skills)'}", file=sys.stderr)
        if vista != nova:
            marca.write_text(nova + "\n")
    except (OSError, subprocess.SubprocessError):
        return  # o aviso não derruba o comando


# --- teste corrigido (T-20261224-teste-corrigido): o código do WORKER guardado, o teste trocado, a prova uma vez ---
GUARDADO_FORA = (":(exclude)cvg", ":(exclude)next-env.d.ts", ":(exclude).taskspec")  # não é código do WORKER (B-1)
PROVA_RUNNER = PRINCIPAL / ".agents/skills/task-loop/scripts/run-issue-eval.sh"  # a mesma prova do laço (verify)
COPIA_DEPS = PRINCIPAL / ".agents/skills/task-loop/scripts/copy-node-modules.sh"  # as dependências do checkout na cópia (como o laço)
CHAMADAS_TESTE = 2  # B-10: duas chamadas por folha que passam do passo 1; a terceira manda reler o contrato


def _comum(raiz):
    return Path(git(raiz, "rev-parse", "--path-format=absolute", "--git-common-dir"))


def _git_lista(raiz, *args):
    """Caminhos que o git devolve separados por NUL (vazio se não há nenhum)."""
    r = subprocess.run(["git", "-C", str(raiz), *args], capture_output=True, check=True)
    return [n for n in r.stdout.decode(errors="replace").split("\0") if n]


def codigo_do_laco(wt, base):
    """O que o WORKER deixou em `wt` desde `base`: (patch binário, nomes, arquivos novos sem git add)."""
    patch = subprocess.run(["git", "-C", str(wt), "diff", "--binary", "--no-color", "--no-ext-diff", base, "--", ".",
                            *GUARDADO_FORA], capture_output=True, check=True).stdout
    nomes = _git_lista(wt, "diff", "--name-only", "-z", base, "--", ".", *GUARDADO_FORA)
    novos = _git_lista(wt, "ls-files", "-z", "--others", "--exclude-standard", "--", ".", *GUARDADO_FORA)
    return patch, sorted(set(nomes) | set(novos)), novos


def guarda_codigo(a):
    """`_guardar` (B-1): o laço chama ao sair sem verde. Guarda o código em <.git comum>/folha/guardado/<folha>-<hora>/
    com a impressão sha256 de cada arquivo (SHA256SUMS). Sem código, não grava (B-3). Sai 0 sempre: o laço não para por isso."""
    try:
        patch, nomes, novos = codigo_do_laco(a.worktree, a.base)
        if not patch.strip() and not novos:
            return 0
        slug = re.sub(r"^T-\d{8}-", "", a.tarefa)
        pasta_guardado = _comum(a.worktree) / "folha" / "guardado"
        pasta_guardado.mkdir(parents=True, exist_ok=True)
        hora = agora().strftime("%Y%m%d-%H%M%S")
        nome, n = f"{slug}-{hora}", 1
        while (pasta_guardado / nome).exists() or (pasta_guardado / f".{nome}").exists():
            n += 1
            nome = f"{slug}-{hora}-{n}"
        temp = pasta_guardado / f".{nome}"  # ponto no nome: o que a queda deixar pela metade não conta
        (temp / "novos").mkdir(parents=True)
        (temp / "vivo.patch").write_bytes(patch)
        for arq in novos:
            destino = temp / "novos" / arq
            destino.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(Path(a.worktree, arq), destino)
        impressao = {"vivo.patch": temp / "vivo.patch", **{f"novos/{arq}": temp / "novos" / arq for arq in novos}}
        (temp / "SHA256SUMS").write_text("".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {rel}\n"
                                                 for rel, p in impressao.items()))
        try:
            spec = Path(a.arquivo_spec).resolve().relative_to(Path(a.worktree).resolve()).as_posix()
        except ValueError:
            spec = a.arquivo_spec
        meta = {"folha": slug, "tarefa": a.tarefa, "spec": spec, "base": a.base, "inicio": a.inicio,
                "fim": agora().isoformat(), "agente": a.agente,
                "especialista": os.environ.get("CVG_CLAUDE_AGENT", ""), "arquivos": nomes}
        (temp / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n")
        os.replace(temp, pasta_guardado / nome)
        print(f"GUARDADO={pasta_guardado / nome}")
        return 0
    except (OSError, subprocess.CalledProcessError) as e:
        print(f"AVISO código do laço não guardado: {e}", file=sys.stderr)
        return 0


def confere_impressao(pasta):
    """B-6: cada arquivo do guardado bate com a impressão sha256 gravada junto. Lista de problemas, com o nome do arquivo."""
    try:
        gravado = {rel: hexa for hexa, rel in (l.split("  ", 1) for l in (pasta / "SHA256SUMS").read_text().splitlines() if l)}
    except (OSError, ValueError):
        return ["SHA256SUMS ausente ou ilegível: sem impressão gravada, não dá para conferir"]
    atual = {"vivo.patch": pasta / "vivo.patch"}
    if (pasta / "novos").is_dir():
        atual.update({f"novos/{f.relative_to(pasta / 'novos').as_posix()}": f
                      for f in (pasta / "novos").rglob("*") if f.is_file()})
    problemas = []
    for rel, arq in atual.items():
        if rel not in gravado:
            problemas.append(f"{rel}: sem impressão gravada")
            continue
        try:
            hexa = hashlib.sha256(arq.read_bytes()).hexdigest()
        except OSError as e:
            problemas.append(f"{rel}: não se lê ({e.strerror})")
            continue
        if hexa != gravado[rel]:
            problemas.append(f"{rel}: mudou (sha256 não bate com a impressão gravada)")
    problemas += [f"{rel}: sumiu do guardado" for rel in gravado if rel not in atual]
    return problemas


def mudancas_desde(raiz, base):
    """Arquivos que mudaram desde `base` (commit e árvore), sem o que a Factory escreve (cvg/, .taskspec/, medidor)."""
    fora = (*GUARDADO_FORA, ":(exclude)factory/runs.jsonl")
    nomes = _git_lista(raiz, "diff", "--name-only", "-z", base, "--", ".", *fora)
    nomes += _git_lista(raiz, "ls-files", "-z", "--others", "--exclude-standard", "--", ".", *fora)
    return sorted(set(nomes))


def declarados_de_teste(texto):
    """Caminhos declarados no frontmatter: tests:, touches_paths e creates_paths."""
    dados, _ = frontmatter_de(texto)
    dados = dados or {}
    testes = dados.get("tests") if isinstance(dados.get("tests"), dict) else {}
    partes = [testes.get("paths"), dados.get("touches_paths"), dados.get("creates_paths")]
    return {p.rstrip("/") for lista in partes if isinstance(lista, list) for p in lista if isinstance(p, str)}


def e_teste(caminho, declarados):
    """B-7: teste é o declarado (tests:, touches_paths ou creates_paths) que fica em tests/, em e2e/ ou se chama test_*."""
    return (caminho.startswith(("tests/", "e2e/")) or Path(caminho).name.startswith("test_")) and any(
        caminho == d or caminho.startswith(d + "/") for d in declarados)


def registros_de_teste(raiz):
    """Linhas do medidor com teste_corrigido (o registro deste comando)."""
    linhas, _ = ledger_de(raiz)
    return [x for x in linhas if isinstance(x, dict) and isinstance(x.get("teste_corrigido"), dict)]


def _instante(texto):
    return datetime.datetime.fromisoformat(str(texto).replace("Z", "+00:00"))


def prova(raiz, spec, pasta):
    """A prova inteira do spec numa cópia limpa do HEAD; com `pasta`, com o código guardado por cima. -> (rc, saída)."""
    temp = Path(tempfile.mkdtemp(prefix="tc-"))
    arvore = temp / "w"
    try:
        git(raiz, "worktree", "add", "-q", "--detach", str(arvore), "HEAD")
        # node_modules fica fora do git: sem a cópia o eval não acha o binário do projeto (o laço faz o mesmo)
        r = subprocess.run(["bash", str(COPIA_DEPS), str(raiz), str(arvore)], capture_output=True, text=True)
        if r.returncode:
            return 1, f"FALHA: não copiei as dependências para a cópia limpa:\n{r.stderr}"
        if pasta is not None:
            r = subprocess.run(["git", "-C", str(arvore), "apply", "--binary", str(pasta / "vivo.patch")],
                               capture_output=True, text=True)
            if r.returncode:
                return 1, f"FALHA: o código guardado não entra no HEAD atual:\n{r.stderr}"
            for origem in (pasta / "novos").rglob("*") if (pasta / "novos").is_dir() else []:
                if origem.is_file():
                    destino = arvore / origem.relative_to(pasta / "novos")
                    destino.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(origem, destino)
        contrato = arvore / "cvg/execution" / spec.stem / "execution-profile.yaml"
        r = subprocess.run(["bash", str(PROVA_RUNNER), "--issue", str(arvore / spec), "--tasks-dir",
                            str(arvore / spec.parent), "--contract", str(contrato)],
                           cwd=arvore, text=True, capture_output=True)
        return r.returncode, r.stdout + r.stderr
    except subprocess.CalledProcessError as e:
        return 1, f"FALHA: não abri a cópia limpa do HEAD: {e.stderr}"
    finally:
        subprocess.run(["git", "-C", str(raiz), "worktree", "remove", "--force", str(arvore)], capture_output=True)
        subprocess.run(["git", "-C", str(raiz), "worktree", "prune"], capture_output=True)
        shutil.rmtree(temp, ignore_errors=True)


def _sai_com_143(_n, _quadro):
    sys.exit(143)  # SIGTERM do corte (killpg do fundo): o finally limpa a cópia e a passo, sem deixar folha aceita (B-15)


def teste_corrigido(a):
    """`teste-corrigido <spec> --motivo` (B-4): o teste estava errado e o código do WORKER está guardado. Não abre WORKER:
    confere o guardado e o contrato, roda a prova do código com o teste trocado numa cópia limpa e, verde, roda sem o código
    (tem de falhar). Só então registra no medidor (B-5). Recusa sai 1 com o motivo; vermelho não registra nada (B-9)."""
    if not a.motivo.strip():
        print("FALHA: --motivo vazio: diga em uma frase por que o teste estava errado")
        return 2
    signal.signal(signal.SIGTERM, _sai_com_143)
    raiz = Path(git(".", "rev-parse", "--show-toplevel"))
    comum = _comum(raiz)
    spec = Path(a.spec).resolve().relative_to(raiz)
    slug = re.sub(r"^T-\d{8}-", "", spec.stem)
    pasta_folha = comum / "folha"
    pasta_folha.mkdir(parents=True, exist_ok=True)
    trava = (pasta_folha / f"{slug}.teste-corrigido.lock").open("w")
    try:  # B-14: uma vaga por folha; o segundo comando não espera, recusa
        fcntl.flock(trava, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        trava.close()
        print("FALHA: outro teste-corrigido desta folha está rodando: uma vaga por folha. Espere e confira o medidor.")
        return 1
    try:
        return _teste_corrigido(a, raiz, comum, spec, slug)
    finally:
        trava.close()


def _teste_corrigido(a, raiz, comum, spec, slug):
    tarefa = spec.stem
    pasta_folha = comum / "folha"
    texto = Path(raiz, spec).read_text()
    pastas = sorted(p for p in (pasta_folha / "guardado").glob("*") if p.is_dir() and p.name.startswith(f"{slug}-"))
    if not pastas:  # B-12
        print(f"FALHA: falta o código guardado desta folha ({slug}): nenhum laço deixou código guardado em "
              f"{pasta_folha / 'guardado'}, ou o guardado foi apagado. Rode o laço de novo.")
        return 1
    pasta = pastas[-1]
    try:
        meta = json.loads((pasta / "meta.json").read_text())
    except (OSError, ValueError) as e:
        print(f"FALHA: o guardado {pasta.name} não se lê ({e}): recusado")
        return 1
    if any(x["teste_corrigido"].get("guardado") == pasta.name for x in registros_de_teste(raiz)):
        print(f"FALHA: esta folha já foi aceita pelo teste corrigido ({pasta.name}): nada a fazer")
        return 1
    contador = pasta_folha / f"{slug}.teste-corrigido.json"  # B-10: conta as chamadas que chegam à prova
    try:
        chamadas = int(json.loads(contador.read_text()).get("chamadas", 0))
    except (OSError, ValueError, AttributeError):
        chamadas = 0
    if chamadas >= CHAMADAS_TESTE:
        print(f"FALHA: teste-corrigido já rodou {chamadas} vezes nesta folha: não roda mais a prova. "
              f"Faça: reler o contrato (cvg/tasks/{tarefa}.md) e refazer pelo laço.")
        return 1
    problemas = confere_impressao(pasta)  # B-6
    if problemas:
        print(f"FALHA: o código guardado ({pasta.name}) não bate com a impressão gravada; recusado:")
        print("\n".join(f" - {p}" for p in problemas))
        return 1
    mudados = mudancas_desde(raiz, meta["base"])  # B-7: desde o contrato, só arquivo de teste
    declarados = declarados_de_teste(texto)
    nao_teste = [n for n in mudados if not e_teste(n, declarados)]
    if nao_teste:
        print("FALHA: a correção mexe em arquivo que não é teste: " + ", ".join(nao_teste)
              + ". Só o teste sai por comando; o resto volta pelo laço.")
        return 1
    testes = [n for n in mudados if e_teste(n, declarados)]
    if not testes:
        print("FALHA: nenhum arquivo de teste mudou desde o contrato: corrija o teste antes de rodar o comando")
        return 1
    movidos = (_git_lista(raiz, "diff", "--name-only", "-z", meta["base"], "HEAD", "--", *meta.get("arquivos", []))
               if meta.get("arquivos") else [])  # B-13: a main andou no arquivo que o guardado muda
    if movidos:
        print("FALHA: a main andou no arquivo que o guardado muda: " + ", ".join(movidos)
              + ". Refaça pelo laço a partir da main nova.")
        return 1
    contador.write_text(json.dumps({"chamadas": chamadas + 1}))
    cab = passo_agora.cabecalho(raiz, comum, str(spec), "testando", os.environ.get("CLAUDE_CODE_SESSION_ID"))
    passo = passo_agora.Passo(cab) if cab else None  # B-11: o passo de agora diz testando do começo ao fim da prova
    if passo:
        passo.muda("testando")
    try:
        rc, saida = prova(raiz, spec, pasta)
        if rc:  # B-9: vermelho não muda nada; a saída mostra o caso que caiu
            print(saida)
            print("FALHA: a prova do código guardado com o teste corrigido ficou vermelha. Nada foi registrado; o guardado segue.")
            return 1
        rc_sem, saida_sem = prova(raiz, spec, None)
        if rc_sem == 0:  # B-8: o teste tem de falhar sem o código
            print("FALHA: o teste corrigido passa sem o código: a prova fica verde sem o código guardado, então o teste "
                  "não mede o que o WORKER fez. Nada registrado.")
            return 1
        if rc_sem != 1:  # só o vermelho de verdade conta; prova que não rodou não prova nada
            print(saida_sem)
            print(f"FALHA: a prova sem o código não rodou (rc={rc_sem}): não dá para afirmar que o teste mede o código. "
                  "Nada registrado.")
            return 1
    finally:
        if passo:
            passo.fecha()
    agora_ = agora()
    titulo = (frontmatter_de(texto)[0] or {}).get("titulo")
    try:
        ini, antes = _instante(meta["inicio"]), _instante(meta["fim"])
    except (KeyError, ValueError, TypeError):
        ini = antes = agora_
    executores = ([{"especialista": meta.get("especialista", ""), "agente": meta.get("agente", "")}]
                  if meta.get("especialista") else [])
    base_linha = {"task": slug, "task_id": tarefa, "titulo": titulo, "executores": executores, "parada": False}
    # B-5: a tentativa vermelha sai com a causa preparo (o teste estava errado); a aceita leva o motivo e os arquivos
    anterior = {**base_linha, "started_at": ini.isoformat(), "ended_at": antes.isoformat(),
                "duration_s": round((antes - ini).total_seconds()), "accepted": False, "state": "BLOCKED",
                "verify": "SKIPPED", "causas": {"preparo": round((antes - ini).total_seconds() / 60, 1)},
                "notes": f"laço vermelho por teste errado: código guardado em {pasta.name}"}
    aceita = {**base_linha, "started_at": antes.isoformat(), "ended_at": agora_.isoformat(),
              "duration_s": round((agora_ - antes).total_seconds()), "accepted": True, "state": "SETTLED",
              "verify": "GREEN", "teste_corrigido": {"motivo": a.motivo.strip(), "arquivos": testes,
                                                     "hora": agora_.isoformat(), "guardado": pasta.name},
              "notes": "teste corrigido por comando: código guardado, prova uma vez, sem WORKER"}
    ledger = raiz / "factory/runs.jsonl"
    ledger.parent.mkdir(exist_ok=True)
    velho = ledger.read_text() if ledger.exists() else ""
    with ledger.open("a") as f:
        f.write(("\n" if velho and not velho.endswith("\n") else "")
                + "".join(json.dumps(x, ensure_ascii=False) + "\n" for x in (anterior, aceita)))
    print(f"TESTE_CORRIGIDO=ACEITO guardado={pasta} arquivos={', '.join(testes)} (sem WORKER; prova uma vez)")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="acao", required=True)
    for n in ("inicio", "preflight", "progresso"):
        s = sub.add_parser(n); s.add_argument("spec")
        if n != "progresso":
            s.add_argument("--ha")
    s = sub.add_parser("juiz"); s.add_argument("spec"); s.add_argument("--base"); s.add_argument("--juiz", choices=["codex"])
    s = sub.add_parser("fim"); s.add_argument("spec"); s.add_argument("--aceita", action="store_true"); s.add_argument("--notas", default="")
    s = sub.add_parser("pausa"); s.add_argument("spec"); s.add_argument("--aguarda-ok", action="store_true")
    s = sub.add_parser("retoma"); s.add_argument("spec"); s.add_argument("--ok-do-dono", action="store_true")
    s = sub.add_parser("prioriza"); s.add_argument("spec"); s.add_argument("--dono", action="store_true")
    s = sub.add_parser("_retoma-caminho"); s.add_argument("spec"); s.add_argument("pid", type=int)
    s.add_argument("nascimento"); s.add_argument("token")
    s = sub.choices["fim"]
    s.add_argument("--sem-juiz", default="", metavar="POR_QUE", help="por que o teste basta num risco alto aceito sem juiz (obrigatório nesse caso)")
    s.add_argument("--sem-worker", default="", metavar="MOTIVO", help="F89 B-1: parte só de texto, sem WORKER: por que (vai para notes)")
    s.add_argument("--agente-solto", default=None, metavar="MOTIVO", help="F89 B-2: agente aberto sem especialista na conversa: por que (vai para notes)")
    s.add_argument("--conferencia", type=float, help="minutos de conferência medidos nesta folha (piso da próxima estimativa)")
    s.add_argument("--liquidacao", type=float, help="minutos da liquidação do loop (do GREEN ao SETTLED) desta folha; soma ao piso da estimativa enquanto não há folha medida")
    s.add_argument("--causa", default="", metavar="CÓDIGO", help="F29: por que a falha aconteceu (código de CAUSAS em desempenho.py); obrigatório com executor sem --aceita")
    s.add_argument("--regra", default="", metavar="TEXTO", help="F29: uma frase que sirva para a próxima tarefa do mesmo tipo; uma linha, até 240 caracteres")
    s.add_argument("--onde", default="", metavar="SKILL", help="F29: skill registrada que contém a regra numa revisão Git")
    s.add_argument("--voltou", default="", metavar="ID", help="F66: número da lição que voltou, ou 'nenhuma' (é outro erro)")
    s.add_argument("--orca-worker-dispatch", default="", metavar="ID", help="WORKER Orca: despacho oficial concluído, com spec e supervisor conferidos")
    s.add_argument("--worker-commit", default="", metavar="SHA", help="WORKER Orca: SHA citado pelo resultado oficial e incluído no commit aceito")
    s.add_argument("--forma", default="regra", help="F66: regra (padrão) ou receita")
    s.add_argument("--grupo", default="", help="F66: grupo da lição: tela-S, tela ou *; sem ele, o tipo da folha em que a lição nasceu")
    orfa = sub.add_parser("fecha-orfa", help="fecha a folha abandonada, com prova de que os processos dela morreram")
    orfa.add_argument("spec", help="o spec ou o slug da folha"); orfa.add_argument("--motivo", required=True)
    for opcao_da_licao in ("--causa", "--regra", "--onde", "--voltou", "--grupo"):
        orfa.add_argument(opcao_da_licao, default="")
    orfa.add_argument("--forma", default="regra")
    orfa.set_defaults(aceita=False, notas="", sem_juiz="", sem_worker="", agente_solto=None, conferencia=None,
                      liquidacao=None, orca_worker_dispatch="", worker_commit="")
    s = sub.add_parser("licao", help="registra a regra para a pausa ou atraso medido desta folha")
    s.add_argument("spec"); s.add_argument("--causa", required=True); s.add_argument("--regra", required=True)
    s.add_argument("--onde", required=True, metavar="SKILL", help="skill registrada que contém a regra em revisão Git")
    s = sub.add_parser("fundo"); s.add_argument("nome"); s.add_argument("cmd", nargs="+")
    g = s.add_mutually_exclusive_group()
    g.add_argument("--leve", action="store_true", help="rodada leve: não ocupa nem espera vaga")
    g.add_argument("--trava", metavar="ARQUIVO", help="espera também o flock deste arquivo, sem segurar vaga enquanto espera")
    s.add_argument("--espera", type=float, default=100); s.add_argument("--de-novo", action="store_true")
    s.add_argument("--tela-longa", default=None, metavar="MOTIVO", help="comando de tela (playwright, e2e) sem o limite de 180 s: o motivo, uma frase (B-2, 30/12)")
    for n in ("aceite", "_aceite"):
        s = sub.add_parser(n); s.add_argument("spec"); s.add_argument("--base", required=n == "_aceite")
        s.add_argument("--espera", type=float, default=100); s.add_argument("--de-novo", action="store_true")
        s.add_argument("--juiz", choices=["codex"])
    s = sub.add_parser("testes"); s.add_argument("spec")
    s = sub.add_parser("teste-corrigido"); s.add_argument("spec")
    s.add_argument("--motivo", required=True, help="uma frase: por que o teste estava errado (vai para o medidor)")
    # interno: o laço chama ao sair sem verde; o spec do laço não é `spec`, para não registrar supervisor nenhum
    s = sub.add_parser("_guardar"); s.add_argument("--worktree", required=True); s.add_argument("--base", required=True)
    s.add_argument("--tarefa", required=True); s.add_argument("--spec", dest="arquivo_spec", required=True)
    s.add_argument("--inicio", default=""); s.add_argument("--agente", default="")
    s = sub.add_parser("supervisor"); s.add_argument("--especialista", required=True); s.add_argument("--nome", default="")
    sub.add_parser("autoriza")
    s = sub.add_parser("ordem"); s.add_argument("--efeito", required=True, choices=ordens.EFEITOS, help="o que a ORDEM fez: ajudou, nada ou atrapalhou")
    s.add_argument("--causa", choices=ordens.CAUSAS_ORDEM, default=None, metavar="CÓDIGO", help="causa do caso aberto desta conversa (obrigatória com caso aberto)")
    s.add_argument("--seguiu", choices=("sim", "nao"), default=None, metavar="sim|nao", help="se você seguiu a sugestão de lição da ORDEM (obrigatório quando ela traz uma)")
    s.add_argument("resposta", help="o que você fez com a ORDEM do Vigia")
    s = sub.add_parser("previa"); s.add_argument("--unit", required=True); s.add_argument("--url", required=True)
    s.add_argument("--contem", action="append", required=True); s.add_argument("--nao-contem", action="append", default=[])
    a = p.parse_args(argv)
    aviso = aviso_sem_worker.linha_de_aviso()  # só imprime; não muda código de saída nem o comando
    if aviso:
        print(aviso, flush=True)
    if a.acao not in ("_aceite", "autoriza", "_guardar"):
        avisar_factory_nova()  # só aviso no stderr: não muda código de saída nem stdout
    if hasattr(a, "spec"):
        registrar_do_spec(a.spec)  # antes do comando: o supervisor já nasceu registrado mesmo se o comando falhar
    try:
        if a.acao in ("preflight", "inicio", "fundo", "aceite", "juiz"):
            anota_donos(a)
        if a.acao == "fundo":
            return fundo(a.nome, a.cmd, a.espera, a.de_novo, a.leve, a.trava and str(Path(a.trava).resolve()),
                         tela_longa=a.tela_longa)
        if a.acao == "inicio":
            iniciar(a.spec, a.ha)
            return 0
        if a.acao in ("pausa", "retoma", "prioriza"):
            return operacao_caminho(a)
        if a.acao == "_retoma-caminho":
            return retoma_caminho(a.spec, a.pid, a.nascimento, a.token)
        return {"progresso": progresso, "juiz": juiz, "fim": fim, "licao": licao_evento, "preflight": preflight, "aceite": aceite, "_aceite": aceite_interno, "previa": previa, "testes": testes, "supervisor": supervisor, "autoriza": autoriza, "fecha-orfa": fecha_orfa, "ordem": ordem, "teste-corrigido": teste_corrigido, "_guardar": guarda_codigo}[a.acao](a)
    finally:
        if a.acao not in ("_aceite", "autoriza", "_guardar"):
            imprime_ordem_do_vigia()  # no fim de todo comando, também no que falha ou sai (B-8); só stderr


def imprime_ordem_do_vigia():
    """Bloco ORDEM DO VIGIA no stderr quando a sessão do ambiente tem ordem pendente. Nunca muda rc nem stdout."""
    sys.stdout.flush()  # com 2>&1 | tail, o stdout preso no buffer sairia depois da ordem e a empurraria para fora
    sessao = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    if not sessao:
        return
    try:
        texto = ordens.bloco(sessao, str(Path(__file__).resolve()))
    except OSError as e:
        print(f"AVISO: ordem do Vigia ilegível ({e}); o comando segue", file=sys.stderr)
        return
    if texto:
        print(texto, file=sys.stderr, flush=True)


def ordem(a):
    """folha.py ordem <resposta>: grava a resposta da ORDEM pendente desta sessão em .lida (B-7)."""
    sessao = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    if not a.resposta.strip():
        print("FALHA: a resposta da ordem está vazia: diga o que você fez", file=sys.stderr)
        return 2
    if not sessao:
        print("Sem CLAUDE_CODE_SESSION_ID: não há ordem do Vigia para esta conversa.", file=sys.stderr)
        return 1
    try:
        propostas = ordens.responde(sessao, a.resposta.strip(), a.efeito, a.causa, a.seguiu)
    except ordens.Recusa as e:  # recusa antes de gravar: nada foi escrito (A-4)
        print(f"FALHA: {e}. Nada gravado.", file=sys.stderr)
        return 2
    if propostas is None:
        print("Não há ordem pendente do Vigia nesta sessão.", file=sys.stderr)
        return 1
    for p in propostas:  # causa repetida: o caminho sai quando a proposta nasce (R-5)
        print(f"PROPOSTA de lição (causa repetida): {p}")
        print("  Leia e aplique por pull request, se couber. O Vigia não escreve no repositório.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
