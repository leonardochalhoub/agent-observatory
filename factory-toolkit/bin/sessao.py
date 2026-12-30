"""Conta do SUPERVISOR numa parte: custo, agentes soltos e a janela (F89, conta-do-supervisor).

A conversa é o `.jsonl` do Claude Code, em `~/.claude/projects/<pasta>/<sessão>.jsonl`; os subagentes
ficam em `<sessão>/subagents/*.jsonl` ao lado dela. Só lê: nunca grava na conversa. O preço fica em
`precos.json`. Só stdlib.

Tradeoff: a faixa do Haiku usa a entrada inteira da resposta (entrada + cache), não só `input_tokens`.
Upgrade: se a página do preço disser outra coisa, mude só a conta aqui e no teste.
"""
from __future__ import annotations

import datetime
import json
import re
from pathlib import Path

PRECOS = Path(__file__).resolve().with_name("precos.json")
AVISO_USD = 1.15  # F89 (R-9): acima disto numa parte, o fim avisa (não medido; spec, não a conta)
TETO_TAREFA_USD = 5.0  # D2 (30/12): gasto do SUPERVISOR na tarefa; acima disto, a folha nova pede causa depois do fim da parte
TETO_DOBRO_USD = 10.0  # D3 (30/12): acima disto a tarefa para; nenhuma rodada nova, nem com causa
UTC = datetime.timezone.utc
SESSAO = re.compile(r"[A-Za-z0-9_-]{1,100}")
CLI_SOLTO = (  # claude -p/--print e codex exec: o agente sai sem especialista se não vier com --agent
    re.compile(r"(?:^|[\s;&|(/])claude\s+(?:-p|--print)(?=\s|$)"),
    re.compile(r"(?:^|[\s;&|(/])codex\s+exec(?=\s|$)"),
)
WORKER = re.compile(r"(?:^|[\s;&|(/])worker-start(?=\s|$)")
HEREDOC = re.compile(r"<<-?[ \t]*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1")
AGENTE = re.compile(r"(?:^|\s)--agent(?:\s|=|$)")


def momento(texto):
    """Instante ISO (Z ou fuso). Sem fuso, vale UTC. Lança ValueError se não der."""
    dt = datetime.datetime.fromisoformat(texto.replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def dinheiro(usd):
    """US$ no padrão brasileiro: 1,20."""
    return f"{usd:.2f}".replace(".", ",")


def precos():
    return json.loads(PRECOS.read_text(encoding="utf-8"))["modelos"]


def _n(valor):
    """Token é inteiro não negativo; ausente, texto ou bool conta zero."""
    return valor if type(valor) is int and valor >= 0 else 0


def _uso(msg):
    u = msg.get("usage")
    if not isinstance(u, dict):
        return None
    cache = u.get("cache_creation")
    if isinstance(cache, dict) and ("ephemeral_5m_input_tokens" in cache or "ephemeral_1h_input_tokens" in cache):
        e5, e1 = _n(cache.get("ephemeral_5m_input_tokens")), _n(cache.get("ephemeral_1h_input_tokens"))
    else:
        e5, e1 = _n(u.get("cache_creation_input_tokens")), 0
    return {"entrada": _n(u.get("input_tokens")), "escrita_5m": e5, "escrita_1h": e1,
            "leitura": _n(u.get("cache_read_input_tokens")), "saida": _n(u.get("output_tokens"))}


def _usd(uso, modelo):
    entrada_total = uso["entrada"] + uso["escrita_5m"] + uso["escrita_1h"] + uso["leitura"]
    faixas = modelo["faixas"]
    f = next((x for x in faixas if x["ate"] is None or entrada_total <= x["ate"]), faixas[-1])
    por_milhao = (uso["entrada"] * f["entrada"] + uso["escrita_5m"] * f["escrita_5m"]
                  + uso["escrita_1h"] * f["escrita_1h"] + uso["leitura"] * f["leitura"] + uso["saida"] * f["saida"])
    return por_milhao / 1_000_000


def _linhas(arq):
    """(objetos, linhas que não são JSON). Linha pela metade não para a conta."""
    objetos, ruins = [], 0
    # split("\n"): splitlines quebraria no U+2028 que o JSON guarda sem escape
    for texto in arq.read_text(encoding="utf-8", errors="replace").split("\n"):
        if not texto.strip():
            continue
        try:
            objeto = json.loads(texto)
        except (ValueError, RecursionError):
            ruins += 1
            continue
        if isinstance(objeto, dict):
            objetos.append(objeto)
    return objetos, ruins


def _respostas(objetos, desde, ate):
    """[(modelo, uso)] das respostas com desde < momento <= ate; cada message.id conta uma vez (B-3, B-4)."""
    vistas, saida = set(), []
    for o in objetos:
        msg = o.get("message")
        if o.get("type") != "assistant" or not isinstance(msg, dict) or not isinstance(o.get("timestamp"), str):
            continue
        uso = _uso(msg)
        if uso is None:
            continue
        try:
            quando = momento(o["timestamp"])
        except ValueError:
            continue
        if not desde < quando <= ate:
            continue
        ident = msg.get("id")
        if isinstance(ident, str):
            if ident in vistas:
                continue
            vistas.add(ident)
        modelo = msg.get("model") if isinstance(msg.get("model"), str) else "?"
        saida.append((modelo, uso))
    return saida


def _soma(respostas, tabela):
    tot = {"usd": 0.0, "tokens": {"entrada": 0, "escrita_cache": 0, "leitura_cache": 0, "saida": 0},
           "respostas": 0, "sem_preco": 0, "sem_preco_modelos": {}, "modelos_usd": {}}
    for modelo, uso in respostas:
        tot["respostas"] += 1
        t = tot["tokens"]  # modelo sem preço entra nos tokens, nunca no custo como zero (B-6)
        t["entrada"] += uso["entrada"]
        t["escrita_cache"] += uso["escrita_5m"] + uso["escrita_1h"]
        t["leitura_cache"] += uso["leitura"]
        t["saida"] += uso["saida"]
        if modelo not in tabela:
            tot["sem_preco"] += 1
            tot["sem_preco_modelos"][modelo] = tot["sem_preco_modelos"].get(modelo, 0) + 1
            continue
        usd = _usd(uso, tabela[modelo])
        tot["usd"] += usd
        tot["modelos_usd"][modelo] = tot["modelos_usd"].get(modelo, 0.0) + usd
    return tot


def custo(arq, desde, ate):
    """(dados, avisos) do SUPERVISOR entre `desde` e `ate`. `dados` é None quando não se mede (B-7)."""
    if desde > ate:
        return None, ["relógio andou para trás nesta parte: custo não medido"]
    if arq is None:
        return None, ["conversa do SUPERVISOR não achada: custo não medido"]
    try:
        objetos, ruins = _linhas(arq)
    except OSError as erro:
        return None, [f"conversa do SUPERVISOR não se lê ({erro.strerror or type(erro).__name__}): custo não medido"]
    avisos = [f"conversa pela metade: {ruins} linha(s) não lidas"] if ruins else []
    tabela = precos()
    dados = _soma(_respostas(objetos, desde, ate), tabela)
    dados["agentes_usd"] = 0.0  # subagentes à parte: não entram no custo do SUPERVISOR
    pasta = arq.parent / arq.stem / "subagents"
    for sub in sorted(pasta.glob("*.jsonl")) if pasta.is_dir() else []:
        try:
            objetos_sub, _ = _linhas(sub)
        except OSError as erro:
            avisos.append(f"subagente não se lê ({erro.strerror or type(erro).__name__}): {sub.name}")
            continue
        dados["agentes_usd"] += _soma(_respostas(objetos_sub, desde, ate), tabela)["usd"]
    return dados, avisos


def registro(dados):
    """O que o medidor guarda da conta: só estes campos (o teste e o fecha leem esta forma)."""
    return {"usd": round(dados["usd"], 6), "tokens": dados["tokens"], "respostas": dados["respostas"],
            "sem_preco": dados["sem_preco"], "agentes_usd": round(dados["agentes_usd"], 6)}


def faixa_da_tarefa(usd):
    """ok, passou (a partir de US$ 5), dobro (a partir de US$ 10) ou nao_medido, que nunca é zero (B-1)."""
    if usd is None:
        return "nao_medido"
    usd = round(usd, 6)  # soma de centavos em float: 4,9999999 conta como 5
    if usd >= TETO_DOBRO_USD:
        return "dobro"
    return "passou" if usd >= TETO_TAREFA_USD else "ok"


def bloqueia_folha_nova(faixa, causa_depois):
    """A folha nova não abre em dobro, nem em passou sem causa gravada depois do fim da parte que levou a US$ 5 (B-1)."""
    return faixa == "dobro" or (faixa == "passou" and not causa_depois)


def texto_da_faixa(faixa, usd, nao_medidas):
    """O que o progresso e a rodada dizem da tarefa (B-1, B-4). Vazio quando ok e sem parte não medida."""
    nota = f"; custo não medido em {nao_medidas} parte(s), que não conta como zero" if nao_medidas else ""
    if faixa == "passou":
        return (f"AVISO: a tarefa gastou US$ {dinheiro(usd)} do SUPERVISOR, acima de US$ {TETO_TAREFA_USD:g}: a parte em "
                f"curso termina e se relata, sem parar; a folha nova pede causa gravada depois do fim da parte que "
                f"levou a US$ {TETO_TAREFA_USD:g}{nota}")
    if faixa == "dobro":
        return (f"FALHA: a tarefa gastou US$ {dinheiro(usd)} do SUPERVISOR, acima de US$ {TETO_DOBRO_USD:g}: parar e "
                f"avisar o coordenador; nenhuma rodada nova abre, nem com causa{nota}")
    if faixa == "nao_medido":
        return f"AVISO: custo não medido em {nao_medidas} parte(s) da tarefa; não conta como zero"
    return f"AVISO: custo não medido em {nao_medidas} parte(s); não conta como zero" if nao_medidas else ""


def _sem_aspas_nem_heredoc(texto):
    """Só o que o shell executa: sem o conteúdo de aspas e sem o corpo de heredoc (B-2)."""
    saida, pendentes, i, n = [], [], 0, len(texto)
    while i < n:
        c = texto[i]
        if c == "\\" and i + 1 < n:  # escape fora de aspas: o próximo caractere não conta
            i += 2
            continue
        if c in "'\"":
            j = i + 1
            while j < n and texto[j] != c:
                j += 2 if c == '"' and texto[j] == "\\" else 1
            i = j + 1
            continue
        if c == "<" and texto.startswith("<<", i):
            m = HEREDOC.match(texto, i)
            if m:
                pendentes.append(m.group(2))
                i = m.end()
                continue
        if c == "\n" and pendentes:
            saida.append("\n")
            i += 1
            for palavra in pendentes:  # o corpo vai até a linha que é só a palavra
                while i < n:
                    j = texto.find("\n", i)
                    j = n if j < 0 else j
                    linha = texto[i:j]
                    i = j + 1
                    if linha.strip() == palavra:
                        break
            pendentes = []
            continue
        saida.append(c)
        i += 1
    return "".join(saida)


def solto(comando):
    """Quantos agentes este comando abre sem especialista (B-2)."""
    codigo = _sem_aspas_nem_heredoc(comando)
    n = 0
    for trecho in re.split(r"[;&|\n]", codigo):  # cada comando do shell: o --agent vale só dentro dele
        hits = sum(len(p.findall(trecho)) for p in CLI_SOLTO)
        if hits and not AGENTE.search(trecho):
            n += hits
    # worker-start sem a linha Papel: (a Papel: vale mesmo dentro de aspas, como o soltos.py)
    n += sum(1 for _ in WORKER.finditer(codigo) if "Papel:" not in comando)
    return n


def agentes_soltos(arq, desde, ate):
    """Quantos agentes a conversa abriu sem especialista na parte. None quando não se lê (B-7)."""
    if arq is None:
        return None
    try:
        objetos, _ = _linhas(arq)
    except OSError:
        return None
    n = 0
    for o in objetos:
        msg = o.get("message")
        if o.get("type") != "assistant" or not isinstance(msg, dict) or not isinstance(o.get("timestamp"), str):
            continue
        try:
            quando = momento(o["timestamp"])
        except ValueError:
            continue
        if not desde < quando <= ate or not isinstance(msg.get("content"), list):
            continue
        for bloco in msg["content"]:
            entrada = bloco.get("input") if isinstance(bloco, dict) else None
            if isinstance(bloco, dict) and bloco.get("type") == "tool_use" and isinstance(entrada, dict) \
                    and isinstance(entrada.get("command"), str):
                n += solto(entrada["command"])
    return n


def conversa(sessao):
    """O .jsonl da conversa pelo id da sessão, em qualquer pasta de projeto; None se não há."""
    if not SESSAO.fullmatch(sessao or ""):
        return None
    achadas = list(Path.home().glob(f".claude/projects/*/{sessao}.jsonl"))
    return max(achadas, key=lambda p: p.stat().st_mtime, default=None)


def desde_da_parte(linhas, sessao, inicio):
    """Fim da parte anterior desta conversa no medidor; sem ela, o início da parte (B-4)."""
    fins = [inicio]
    for l in linhas:
        if not isinstance(l, dict) or not isinstance(l.get("supervisor_sessao"), dict):
            continue
        if not sessao or l["supervisor_sessao"].get("claude") != sessao or not isinstance(l.get("ended_at"), str):
            continue
        try:
            fins.append(momento(l["ended_at"]))
        except ValueError:
            continue
    return max(fins)
