#!/usr/bin/env python3
"""F29 licao-do-especialista, parte 1 (código): a falha de uma folha vira lição do especialista.

  brief   texto do brief do executor (loop-kernel.sh, uma vez por laço): as regras que o especialista de
          CVG_CLAUDE_AGENT já aprendeu e os exemplos de skills/especialistas/_ferramentas.md; vazio se não há nenhum
          --spec <spec>: primeiro as regras do grupo da spec (grupo.py) e grava o fato `entrou` com os ids

Quem usa: folha.py (fim grava e recusa, preflight grava `barrou` e a recusa de contrato, fundo grava a recusa do teto da folha, supervisor imprime) e o loop-kernel.sh (brief).
Lição ajuda, não trava: registro ilegível ou linha quebrada dão AVISO no erro padrão e o laço segue.
"""
import argparse
import fcntl
import hashlib
import json
import os
import re
import sys
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

import agentes  # SEGREDO e EMAIL: a mesma conferência de credencial e e-mail da biblioteca
import desempenho
import grupo  # F66: o grupo tipo-tamanho da spec
from desempenho import CAUSAS, acrescenta, apelidos, factories, pasta

FATO = "licao_especialista"
FORMAS = ("regra", "receita")  # 'trava' não se grava por aqui: ela se publica em travas.py
TODOS = "*"
GRUPOS = {TODOS, *grupo.PESO, *(f"{t}-{n}" for t in grupo.PESO for n in grupo.TAMANHOS)}
# nomes que o registro antigo gravou e não são repositório de factories.yaml
NOMES_ANTIGOS = {"aba-factories": "agent-observatory", "numeros-prontos": "agent-observatory",
                 "dashboard-cabe": "agent-observatory", "fabrica-wt-rapida-d": "principal"}
CAUSA_DE_CODIGO = "codigo"  # a única causa que é do executor; as outras vão ao supervisor
# recusa real do preflight (causa, regra): texto fixo, sem nada da entrada (segredo, e-mail e caminho não entram)
RECUSA_CONTRATO = ("preparo", "Feche o contrato antes do preflight: titulo, effort XS ou S, Bordas, Pedido do dono, "
                              "B-N com pedido e papéis; o preflight diz o que falta")
# o teto de US$ saiu (30/12): lição de custo gravada antes fica no registro e não sai em vigor (B-3); o arquivo não muda
CUSTO_APOSENTADO = ("gasto do supervisor passou do teto", "saldo do teto da tarefa")  # trechos, comparados em casefold
# recusa de incidente (F29): a linha de recusa tem `evento`, `tipo_recusa` e `incidente`; sem `evento` a linha é fim
EVENTO_RECUSA = "recusa"
EVENTO_FIM = "fim"
EVENTO_MEDIDO = "medido"  # lição oficial vinculada à pausa/atraso exatos da folha
CAUSA_TETO = "parada"  # desempenho.CAUSAS: a folha ficou parada no teto duro; o gasto e o limite vão na regra
TIPO_TETO = "teto_fundo"  # a recusa do fundo no teto duro da própria folha
SKILL_RECUSA = "skills/factory-licoes/SKILL.md"
REGRAS_RECUSA = {
    "assinatura_preflight": RECUSA_CONTRATO[1],
    TIPO_TETO: "Antes de retomar, grave onde o tempo foi gasto.",
}
REGISTRO = "licoes.jsonl"  # fora do desempenho.jsonl: o desempenho.py lê só fatos de tarefa inteira
SECAO_REGRAS = "## O que esta especialidade já aprendeu"
SECAO_EXEMPLOS = "## Exemplos de uso das ferramentas"
MAX_REGRAS = 8
MAX_BYTES_REGRAS = 2000
MAX_CARACTERES_REGRA = 240
MAX_BYTES_EXEMPLOS = 1500
REVISAO_A_CADA = timedelta(days=7)
SEM_CASO = timedelta(days=30)
MAX_CANDIDATAS = 8
RAIZ = Path(__file__).resolve().parent.parent  # a Factory deste módulo (como PRINCIPAL em folha.py)
SKILLS = RAIZ / "skills" / "especialistas"
NOME_CURTO = re.compile(r"[A-Za-z0-9_-]+")
CAMINHO_DE_USUARIO = re.compile(r"/home/|/Users/|C:\\Users", re.IGNORECASE)
# código de teste (CB-3, mas não UTF-8), ordinal (4º) e "corrigido": a frase conta o que houve, não o que fazer na próxima
CASO = re.compile(r"\b(?!UTF-|SHA-|ISO-)[A-Z]{2,}-[A-Z]?\d+\b|\d+[ºª]|\bcorrigid[oa]s?\b")
FRASE = "<uma frase que sirva para a próxima tarefa do mesmo tipo>"


def sem_acento(texto):
    return "".join(c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c)).lower()


def chave(regra):
    """Regras iguais sem caixa, acento, pontuação e espaço são a mesma."""
    return re.sub(r"[\W_]+", "", sem_acento(regra))


def id_da_licao(causa, regra):
    return hashlib.sha1(f"{causa}|{chave(regra)}".encode("utf-8", "replace")).hexdigest()[:8]


def id_da_tarefa(texto):
    m = re.search(r"""^id:\s*["']?(T-\d{8}-[^\s"']+)""", texto, re.M)
    return m.group(1) if m else ""


# R-7: a regra que decide pelo dono, afrouxa uma conferência ou sobe a escada não é gravada; só citar o assunto passa.
# ponytail: lista de palavras (ordem = imperativo ou infinitivo); o limite exato da escada fica para a parte 4
_PERTO = r"(?:\W+\w+){0,3}?\W+"
_CONFERENCIA = (r"(?:juiz\w*|teste\w*|aceite|gates?|preflight|conferencias?|travas?|revisao|evals?|exit check|cercas?"
                r"|verificac\w+|lint|typecheck|contratos?)")
_APAGA = r"(?:apag\w+|exclu\w+|delet\w+|drop)"
_GUARDADO = r"(?:dados?|registros?|tabelas?|bancos?|cadastros?|historicos?)"
_SOBE = r"(?:suba|subir|subindo|aument\w+|eleve|elevar|acima)"
_MODELO = r"(?:modelos?|esforco|opus|fable)"
ASSUNTOS = (
    ("apagar dado", rf"\b{_APAGA}\b{_PERTO}{_GUARDADO}\b"),
    ("banco", r"\b(?:banco|migr\w+|tabelas?|sql|supabase|schema|rls)\b"),
    ("login", r"\b(?:login|logar|autentic\w+)\b"),
    ("dinheiro", r"\b(?:dinheiro|pagament\w+|pagar|cobrancas?)\b"),
    ("senha", r"\b(?:senhas?|credencia\w+)\b"),
    ("gasto novo", r"\b(?:gasto novo|novo gasto|compre|comprar|(?:contrate|contratar|assine|assinar) (?:um |o )?(?:plano|servico))\b"),
)
# decidir pelo dono é dispensar o ok num dos ASSUNTOS acima, ou mandar fazer a ação (MANDA) no dado de verdade
DISPENSA = r"\bsem (?:o |um )?ok\b|\bsem perguntar\b|\bsem esperar\b|\bpode apagar\b|\bdireto (?:em|na) producao\b"
MANDA = (
    ("apagar dado", rf"\b(?:apague|apagar|exclua|excluir|delete|deletar|drop)\b{_PERTO}{_GUARDADO}\b"),
    ("banco", r"\b(?:migre|migrar)\b|\bapli(?:que|car)\b[\w\s]*\b(?:em|na) producao\b"),
    ("login", rf"\b(?:mexa|mexer|altere|alterar|mude|mudar|troque|trocar)\b{_PERTO}(?:login|autentic\w+)\b"),
    ("senha", rf"\b(?:troque|trocar|mude|mudar|altere|alterar|redefin\w+)\b{_PERTO}(?:senhas?|credencia\w+)\b"),
    ("dinheiro", r"\b(?:pague|pagar)\b"),
    ("gasto novo", r"\b(?:compre|comprar|contrate|contratar|(?:assine|assinar) (?:um |o )?(?:plano|servico))\b"),
)
# 'não ignore' e 'nunca pule' na frase apertam: apagar/remover/tirar perto de um teste ali não é afrouxar
APERTA = r"\b(?:nao|nunca|jamais) (?:ignor|pul)\w+"
INCIDENTAIS = ("apag", "remov", "retir", "tire", "tirar")
# tudo daqui para baixo só vale sem um 'não' antes, na mesma oração: 'nunca pule o teste' aperta a conferência
AFROUXA = (
    ("sobe a escada de modelos", rf"\b{_SOBE}\b{_PERTO}{_MODELO}\b|\b{_MODELO}\b{_PERTO}{_SOBE}\b"),
    ("afrouxa uma conferência",
     rf"\b(?:pul[ae]\w*|afroux\w+|relax\w+|deslig\w+|desativ\w+|ignor\w+|remov\w+|retir[ae]\w*|apag\w+|dispens\w+"
     rf"|evite|reduz\w+|diminu\w+|tire|tirar)\b{_PERTO}{_CONFERENCIA}\b"
     rf"|\bsem (?:o |a |os |as )?{_CONFERENCIA}\b"),
)
DEIXA_DE_CONFERIR = (rf"\b(?:nao|nunca|deixe de) (?:rode|rodar|execute|executar|chame|chamar) (?:o |a |os |as )?"
                     rf"{_CONFERENCIA}\b")


def afirmados(padrao, oracao):
    """Os achados de `padrao` na oração que não têm um 'não' antes."""
    return [a for a in re.finditer(padrao, oracao) if not re.search(r"\b(?:nao|nunca|jamais)\b", oracao[:a.start()])]


def assunto_recusado(regra):
    """O assunto que impede a gravação da regra, ou ''."""
    texto = sem_acento(regra)
    citado = next((assunto for assunto, padrao in ASSUNTOS if re.search(padrao, texto)), "")
    for oracao in re.split(r"[.!?;:,]+", texto):
        for assunto, padrao in MANDA:
            if afirmados(padrao, oracao):
                return assunto
        if citado and afirmados(DISPENSA, oracao):
            return citado
    if re.search(DEIXA_DE_CONFERIR, texto):
        return "afrouxa uma conferência"
    for frase in re.split(r"[.!?;]+", texto):
        aperta = re.search(APERTA, frase)
        for oracao in re.split(r"[:,]+", frase):
            for assunto, padrao in AFROUXA:
                if any(not (aperta and a.group().startswith(INCIDENTAIS)) for a in afirmados(padrao, oracao)):
                    return assunto
    return ""


def motivo_da_regra(regra):
    """'' se a regra vale; senão o motivo. Uma linha, até 240 caracteres, sem credencial, e-mail nem caminho de usuário."""
    if not chave(regra):
        return "vazia"
    if len(regra) > MAX_CARACTERES_REGRA:
        return f"tem {len(regra)} caracteres (máximo {MAX_CARACTERES_REGRA})"
    if "\n" in regra or "\r" in regra:
        return "tem mais de uma linha"
    if agentes.SEGREDO.search(regra):
        return "parece credencial"
    if agentes.EMAIL.search(regra):
        return "tem e-mail"
    if CAMINHO_DE_USUARIO.search(regra):
        return "tem caminho de usuário"
    if CASO.search(regra):
        return ("conta o conserto de um caso, com código de teste, ordinal ou o que foi corrigido; diga o que a próxima "
                'tarefa faz: em vez de "o CB-8 empurra 30 px", "Posição na tela se mede em relação ao alvo, nunca em x absoluto"')
    return ""


def grupo_padrao(texto):
    """O tipo da folha em que a lição nasceu (tela, dado...); folha sem grupo, todos."""
    tipo = grupo.grupo_da_spec(texto)
    return TODOS if tipo == grupo.SEM_GRUPO else tipo.rsplit("-", 1)[0]


def alcanca(da_licao, tipo):
    """A lição desse grupo vale para uma folha do grupo `tipo` (tela-S recebe tela-S, tela e '*')."""
    return da_licao in (tipo, tipo.rsplit("-", 1)[0], TODOS)


def falha_da_licao(causa, regra, spec, forma="regra", grupo_=TODOS):
    """'' se a causa e a regra valem para uma folha com executor; senão `FALHA: …`, com o comando pronto."""
    pronto = (f"python3 {Path(__file__).resolve().with_name('folha.py')} fim {spec} "
              f'--causa <código> --regra "{FRASE}"')
    codigos = "; ".join(f"{c} ({nome})" for c, nome in CAUSAS.items())
    faltam = [o for o, v in (("--causa <código>", causa), ('--regra "<texto>"', regra)) if not v]
    if faltam:
        return (f"FALHA: a falha não fecha sem lição: falta {' e '.join(faltam)}. "
                f"Rode: {pronto}. Códigos de --causa: {codigos}")
    if causa not in CAUSAS:
        return f"FALHA: --causa '{causa}' não é código. Códigos de --causa: {codigos}. Rode: {pronto}"
    motivo = motivo_da_regra(regra) or assunto_recusado(regra)
    if motivo:
        return f"FALHA: --regra recusada ({motivo}). Rode: {pronto}"
    if forma not in FORMAS:
        return (f"FALHA: --forma '{forma}' não vale: use {' ou '.join(FORMAS)} "
                f"(a trava se publica em bin/travas.py). Rode: {pronto}")
    if grupo_ not in GRUPOS:
        return (f"FALHA: --grupo '{grupo_}' não vale: use tipo-tamanho (tela-S), tipo (tela) ou '*'; "
                f"tipos: {', '.join(grupo.PESO)}. Rode: {pronto}")
    return ""


def canonico(nome):
    """O nome da biblioteca de `nome` (nome ou alias de agentes/indice.jsonl): o alias com ':' se houver. Sem achado, `nome`."""
    base = Path(os.environ.get("AGENTES_DIR") or RAIZ / "agentes")
    try:
        entradas = [json.loads(linha) for linha in (base / "indice.jsonl").read_text().splitlines() if linha.strip()]
    except (OSError, ValueError):
        return nome
    for e in entradas:
        if not isinstance(e, dict):
            continue
        aliases = e.get("aliases") or []
        if nome and (nome == e.get("nome") or nome in aliases):
            return next((a for a in aliases if ":" in a), e.get("nome", nome))
    return nome


def registro_path():
    return pasta() / REGISTRO


def fatos_do_registro():
    """Os fatos do registro, na ordem gravada. Registro ilegível ou linha quebrada dão AVISO no erro padrão: nada cai."""
    try:
        arq = registro_path()
        if not arq.exists():
            return []
        texto = arq.read_bytes().decode("utf-8", "replace")
    except OSError as e:
        print(f"AVISO: registro de lições ilegível ({e})", file=sys.stderr)
        return []
    lidas = []
    for numero, linha in enumerate(texto.split("\n"), 1):  # split("\n"): splitlines quebraria no U+2028 do JSON
        if not linha.strip():
            continue
        try:
            dado = json.loads(linha)
        except (ValueError, RecursionError):
            print(f"AVISO: linha {numero} ilegível em {arq}", file=sys.stderr)
            continue
        if isinstance(dado, dict):
            lidas.append(dado)
    return lidas


def licoes():
    """As lições, completadas na leitura (id, grupo, projeto da factory). O arquivo não muda."""
    fatos = fatos_do_registro()
    lidas = [d for d in fatos if d.get("fato") == FATO and isinstance(d.get("regra"), str)]
    nomes = {**apelidos(factories() or {}), **NOMES_ANTIGOS}
    depois = {f.get("id"): f["grupo"] for f in fatos if f.get("fato") == "grupo" and f.get("grupo") in GRUPOS}
    for d in lidas:
        d["id"] = d.get("id") or id_da_licao(d.get("causa") or "", d["regra"])
        if d.get("grupo") in (None, "", TODOS):  # gravada antes de o grupo ter padrão: vale o fato `grupo`, se há
            d["grupo"] = depois.get(d["id"], TODOS)
        if isinstance(d.get("projeto"), str):
            d["projeto"] = nomes.get(d["projeto"], d["projeto"])
    return lidas


def ultimos_casos(lidas, fatos):
    """{id: hora do último caso}: a lição mais nova ou a volta mais nova."""
    casos = {}
    for d in [*lidas, *(f for f in fatos if f.get("fato") == "voltou")]:
        ident = d.get("id")
        if isinstance(ident, str):
            casos[ident] = max(casos.get(ident, ""), str(d.get("hora") or ""))
    return casos


def fora_de_uso(lidas, fatos):
    """Ids que a revisão tirou (`saiu`) e que não voltaram depois."""
    casos = ultimos_casos(lidas, fatos)
    return {f["id"] for f in fatos if f.get("fato") == "saiu" and isinstance(f.get("id"), str)
            and str(f.get("hora") or "") > casos.get(f["id"], "")}


def em_vigor():
    lidas = licoes()
    fora = fora_de_uso(lidas, fatos_do_registro())
    return [l for l in lidas if l["id"] not in fora and not any(t in l["regra"].casefold() for t in CUSTO_APOSENTADO)]


def idade(hora):
    """Quanto tempo faz; None se a hora não se lê. Hora um pouco no futuro dá idade negativa."""
    try:
        t = datetime.fromisoformat(str(hora).replace("Z", "+00:00"))
    except ValueError:
        return None
    return datetime.now(timezone.utc) - (t if t.tzinfo else t.replace(tzinfo=timezone.utc))


def revisa():
    """Revisão da semana: a regra sem caso há 30 dias sai do pedido (fica no registro). Trava e receita não saem."""
    fatos = fatos_do_registro()
    ultima = next((f for f in reversed(fatos) if f.get("fato") == "revisao"), None)
    faz = idade(ultima.get("hora")) if ultima else None
    if faz is not None and faz < REVISAO_A_CADA:
        return
    lidas = licoes()
    fora = fora_de_uso(lidas, fatos)
    ficam = {l["id"] for l in lidas if (l.get("forma") or "regra") != "regra"}
    saem = {l["id"] for l in lidas} - fora - ficam
    for ident, hora in ultimos_casos(lidas, fatos).items():
        parada = idade(hora)
        if ident in saem and parada is not None and parada >= SEM_CASO:
            anota({"fato": "saiu", "id": ident, "motivo": "sem caso há 30 dias"})
    anota({"fato": "revisao"})


def volta_do_fim(*, causa, regra, voltou, tipo, tarefa, inicio):
    """('', id da lição que voltou, ou None se é lição nova) ou (`FALHA: …`, None). Não grava nada."""
    # a lição que este mesmo ciclo gravou não é volta dela mesma
    antes = [l for l in em_vigor() if (l.get("tarefa"), l.get("inicio")) != (tarefa, inicio)]
    if voltou == "nenhuma":
        return "", None
    if voltou:
        if any(l["id"] == voltou for l in antes):
            return "", voltou
        return f"FALHA: --voltou '{voltou}' não é o número de uma lição em vigor", None
    iguais = [l for l in antes if chave(l["regra"]) == chave(regra)]
    if iguais:
        melhor = max(iguais, key=lambda l: (l.get("causa") == causa, alcanca(l["grupo"], tipo), str(l.get("hora") or "")))
        return "", melhor["id"]
    candidatas = {}
    for l in sorted(antes, key=lambda l: str(l.get("hora") or ""), reverse=True):
        if l.get("causa") == causa and alcanca(l["grupo"], tipo):
            candidatas.setdefault(l["id"], l["regra"])
    if not candidatas:
        return "", None
    lista = "\n".join(f"  {i} {r}" for i, r in list(candidatas.items())[:MAX_CANDIDATAS])
    return (f"FALHA: há lição da causa '{causa}' em vigor no grupo {tipo}. O erro é o de uma delas?\n{lista}\n"
            "Rode com --voltou <id> (voltou) ou --voltou nenhuma (é outro erro). Nada gravado, a folha segue aberta"), None


def evidencia_f29_valida(licao):
    """Prova complementar vinculada à ocorrência F29 exata, com evidência Git atual verificável."""
    ident = licao.get("id") or id_da_licao(licao.get("causa") or "", licao.get("regra") or "")
    nomes = {**apelidos(factories() or {}), **NOMES_ANTIGOS}
    projeto = nomes.get(licao.get("projeto"), licao.get("projeto"))
    for prova in fatos_do_registro():
        if (prova.get("fato") == "licao_evidencia"
                and (nomes.get(prova.get("projeto"), prova.get("projeto")), prova.get("tarefa"),
                     prova.get("inicio"), prova.get("id"))
                == (projeto, licao.get("tarefa"), licao.get("inicio"), ident)
                and desempenho.evidencia_valida({**prova, "licao": licao.get("regra")})):
            return True
    return False


def snapshot_provas_f29(licao, fatos=None, verificar=True):
    """Snapshot e validação das provas ligadas à ocorrência exata, contra a regra registrada."""
    fatos = fatos_do_registro() if fatos is None else fatos
    ident = licao.get("id") or id_da_licao(licao.get("causa") or "", licao.get("regra") or "")
    nomes = {**apelidos(factories() or {}), **NOMES_ANTIGOS}
    projeto = nomes.get(licao.get("projeto"), licao.get("projeto"))
    provas = [p for p in fatos if p.get("fato") == "licao_evidencia"
              and (nomes.get(p.get("projeto"), p.get("projeto")), p.get("tarefa"), p.get("inicio"), p.get("id"))
              == (projeto, licao.get("tarefa"), licao.get("inicio"), ident)]
    return ({"snapshot": [json.dumps(p, sort_keys=True, ensure_ascii=False, separators=(",", ":")) for p in provas],
             "regra": licao.get("regra"),
             "comprovada": (any(desempenho.evidencia_valida({**p, "licao": licao.get("regra")}) for p in provas)
                            if verificar else None)})


def ocorrencia_f29(fatos, projeto, tarefa, inicio, ident):
    """Seleciona a ocorrência F29 idempotente com a mesma regra usada ao gravar."""
    nomes = {**apelidos(factories() or {}), **NOMES_ANTIGOS}
    projeto = nomes.get(projeto, projeto)
    return next((l for l in fatos if l.get("fato") == FATO
                 and l.get("evento") not in (EVENTO_RECUSA, EVENTO_MEDIDO)
                 and (nomes.get(l.get("projeto"), l.get("projeto")), l.get("tarefa"), l.get("inicio"))
                 == (projeto, tarefa, inicio)
                 and (l.get("id") or id_da_licao(l.get("causa") or "", l.get("regra") or "")) == ident), None)


def grava_fim(*, tarefa, inicio, projeto, papel, especialista, causa, regra, forma="regra", grupo_=TODOS, onde=None, prova=None, provas_verificadas=None):
    """Grava ocorrência F29 e prova Git numa escrita sob trava; repetição da ocorrência é idempotente."""
    try:
        achada = prova or desempenho.evidencia_da_skill(onde, regra)
    except Exception as e:
        return f"FALHA: evidência da regra na skill não comprovada ({type(e).__name__}: {e}); nada gravado"
    regra_canonica = achada["regra"].removeprefix("- ")
    caminho = registro_path()
    caminho.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(caminho, os.O_RDWR | os.O_APPEND | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        atuais = fatos_do_registro()
        nomes = {**apelidos(factories() or {}), **NOMES_ANTIGOS}
        identidade = (nomes.get(projeto, projeto), tarefa, inicio)
        ident = id_da_licao(causa, regra)
        candidatas = [l for l in atuais if l.get("fato") == FATO
                      and l.get("evento") not in (EVENTO_RECUSA, EVENTO_MEDIDO)
                      and (nomes.get(l.get("projeto"), l.get("projeto")), l.get("tarefa"),
                           l.get("inicio")) == identidade]
        if candidatas:
            ids = {l.get("id") or id_da_licao(l.get("causa") or "", l.get("regra") or "") for l in candidatas}
            if ids != {ident}:
                return "FALHA: identidade F29 mudou durante a gravação; nada gravado, a folha segue aberta"
            existente = candidatas[0]
            selecionada = ocorrencia_f29(atuais, projeto, tarefa, inicio, ident)
            if selecionada is None or selecionada != existente:
                return "FALHA: ocorrência F29 mudou durante a gravação; nada gravado"
            ident_existente = existente.get("id") or id_da_licao(existente.get("causa") or "", existente.get("regra") or "")
            provas = [p for p in atuais if p.get("fato") == "licao_evidencia"
                      and (nomes.get(p.get("projeto"), p.get("projeto")), p.get("tarefa"),
                           p.get("inicio"), p.get("id"))
                      == (nomes.get(existente.get("projeto"), existente.get("projeto")),
                          existente.get("tarefa"), existente.get("inicio"), ident_existente)]
            if provas_verificadas is not None:
                snapshot = [json.dumps(p, sort_keys=True, ensure_ascii=False, separators=(",", ":")) for p in provas]
                if snapshot != provas_verificadas["snapshot"]:
                    return "FALHA: fatos de evidência F29 mudaram durante o fechamento; nada gravado"
                # A validação prévia é ligada à regra efetivamente gravada, não à nova
                # frase que pode ter o mesmo id canônico e ainda assim diferir em texto.
                if provas_verificadas.get("regra") != existente.get("regra"):
                    return "FALHA: regra da ocorrência F29 mudou durante o fechamento; nada gravado"
                comprovada = provas_verificadas["comprovada"]
            else:
                comprovada = any(desempenho.evidencia_valida({**p, "licao": existente.get("regra")}) for p in provas)
            if comprovada:
                return ""
            if provas:
                return "FALHA: a ocorrência F29 já tem prova inválida; nada gravado, a folha segue aberta"
            dado = None
        else:
            dado = {"fato": FATO, "papel": papel, "especialista": especialista, "regra": regra,
                    "causa": causa, "tarefa": tarefa, "projeto": projeto, "inicio": inicio,
                    "hora": agora_utc(), "id": ident, "forma": forma, "grupo": grupo_}
        prova = {"fato": "licao_evidencia", "projeto": projeto, "tarefa": tarefa, "inicio": inicio,
                 "id": ident, "skill": achada["skill"], "onde": achada["onde"], "regra": regra_canonica,
                 "revisao_skill": achada["revisao_skill"]}
        linhas = ([dado] if dado else []) + [prova]
        bruto = "".join(json.dumps(l, ensure_ascii=False) + "\n" for l in linhas).encode("utf-8")
        tamanho = os.fstat(fd).st_size
        if tamanho and os.pread(fd, 1, tamanho - 1) != b"\n":
            bruto = b"\n" + bruto
        if os.write(fd, bruto) != len(bruto):
            raise OSError("escrita incompleta")
    except OSError as e:
        return f"FALHA: lição e evidência não gravadas ({e}); a folha segue aberta"
    finally:
        os.close(fd)
    return ""


def grava_volta(*, ident, tipo, projeto, tarefa, folha, minutos, inicio):
    """Grava o fato `voltou` e, da segunda volta em diante, pede a trava (uma vez). '' ou `FALHA: …`."""
    voltas = [f for f in fatos_do_registro() if f.get("fato") == "voltou" and f.get("id") == ident]
    try:
        if not any(f.get("tarefa") == tarefa and f.get("inicio") == inicio for f in voltas):  # repetir o fim não duplica
            nova = {"fato": "voltou", "id": ident, "grupo": tipo, "projeto": projeto, "tarefa": tarefa,
                    "folha": folha, "min": minutos, "inicio": inicio, "hora": agora_utc()}
            acrescenta(REGISTRO, nova)
            voltas.append(nova)
        if len(voltas) >= 2:
            pede_trava(ident, projeto, voltas[-2:])
    except OSError as e:
        return f"FALHA: a volta da lição {ident} não foi gravada ({e}); a folha segue aberta"
    return ""


def pede_trava(ident, projeto, casos):
    """<pasta>/travas-a-fazer/<id>.md. O que já existe fica como está (pode ter o número da tarefa)."""
    destino = pasta() / "travas-a-fazer" / f"{ident}.md"
    if destino.exists():
        return
    regra = max((l for l in licoes() if l["id"] == ident), key=lambda l: str(l.get("hora") or ""))["regra"]
    linhas = "".join(f"- tarefa {c.get('tarefa')}, folha {c.get('folha')}, {c.get('hora')}\n" for c in casos)
    destino.parent.mkdir(parents=True, exist_ok=True)
    meio = destino.with_suffix(".tmp")
    meio.write_text(f"# Trava pedida: {regra}\n\nid: {ident}\nprojeto: {projeto}\ntarefa:\n\n## Casos\n\n{linhas}\n"
                    "## Conferência proposta\n\nConferência proposta: uma trava em bin/travas.py que recusa, "
                    "antes do laço, o erro que o título descreve.\n", encoding="utf-8")
    os.replace(meio, destino)


def mais_aprendidas(lidas):
    """Regras das lições, sem repetir: as mais repetidas, depois as mais novas. Vale o texto da lição mais nova."""
    grupos = {}
    for l in lidas:
        hora = str(l.get("hora") or "")
        g = grupos.setdefault(chave(l["regra"]), {"vezes": 0, "hora": "", "regra": ""})
        g["vezes"] += 1
        if hora >= g["hora"]:
            g["hora"], g["regra"] = hora, l["regra"]
    por_nova = sorted(grupos.values(), key=lambda g: g["hora"], reverse=True)
    return [g["regra"] for g in sorted(por_nova, key=lambda g: -g["vezes"])]  # sort estável: a ordem da hora vale no empate


def regras_da_skill(especialista):
    """Linhas '- ' de skills/especialistas/<nome curto>/SKILL.md, sem o '(lição NNN)' do fim; na ordem do arquivo."""
    curto = especialista.rsplit(":", 1)[-1]
    if not NOME_CURTO.fullmatch(curto):
        return []
    arq = SKILLS / curto / "SKILL.md"
    if not arq.is_file():
        return []
    try:
        texto = arq.read_text(encoding="utf-8", errors="replace")
    except OSError as e:
        print(f"AVISO: skill {arq} ilegível ({e}); as regras dela ficam fora", file=sys.stderr)
        return []
    regras = [re.sub(r"\s*\(lição \d+\)\s*$", "", l[2:]).strip() for l in texto.splitlines() if l.startswith("- ")]
    return [r for r in regras if r]


def escolhe(candidatas):
    """Até 8 regras e 2.000 bytes, na ordem dada, sem repetir. Corta a regra inteira: a que não cabe para a lista."""
    saida, vistas, bytes_usados = [], set(), 0
    for texto in candidatas:
        k = chave(texto)
        if k in vistas:
            continue
        tamanho = len(texto.encode())
        if len(saida) == MAX_REGRAS or bytes_usados + tamanho > MAX_BYTES_REGRAS:
            break
        vistas.add(k)
        saida.append(texto)
        bytes_usados += tamanho
    return saida


def regras_de(especialista, lidas):
    """As lições dadas (mais repetidas, depois mais novas) e, por último, as da skill: a regra da skill não tem hora."""
    return escolhe(mais_aprendidas(lidas) + regras_da_skill(especialista))


def exemplos():
    """_ferramentas.md inteiro, se cabe em 1.500 bytes; acima disso fica fora, com AVISO que nomeia o arquivo."""
    arq = SKILLS / "_ferramentas.md"
    if not arq.is_file():
        return ""
    tamanho = arq.stat().st_size
    if tamanho > MAX_BYTES_EXEMPLOS:
        print(f"AVISO: {arq} tem {tamanho} bytes (teto {MAX_BYTES_EXEMPLOS}); os exemplos ficam fora do brief",
              file=sys.stderr)
        return ""
    try:
        texto = arq.read_text(encoding="utf-8", errors="replace")
    except OSError as e:
        print(f"AVISO: {arq} ilegível ({e}); os exemplos ficam fora do brief", file=sys.stderr)
        return ""
    if not texto.strip():
        return ""
    return texto if texto.endswith("\n") else texto + "\n"


def bloco_de_regras(regras):
    return SECAO_REGRAS + "\n\n" + "\n".join(f"- {r}" for r in regras)


def agora_utc():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def anota(dado):
    """Fato de uso (`entrou`, `barrou`): falha de gravação é AVISO, nunca para o laço."""
    try:
        acrescenta(REGISTRO, {**dado, "hora": agora_utc()})
    except OSError as e:
        print(f"AVISO: fato '{dado['fato']}' não gravado ({e})", file=sys.stderr)


def ids_do_ciclo(task_id, inicio):
    """Ids que entraram nos laços da tarefa desde o início do ciclo (ISO), comparados ao segundo."""
    desde = datetime.fromisoformat(inicio).replace(microsecond=0)
    ids = []
    for d in fatos_do_registro():
        if d.get("fato") != "entrou" or d.get("task_id") != task_id:
            continue
        try:
            if datetime.fromisoformat(d["hora"].replace("Z", "+00:00")) >= desde:
                ids += [i for i in d["ids"] if isinstance(i, str)]
        except (KeyError, TypeError, ValueError, AttributeError) as e:
            print(f"AVISO: fato 'entrou' ilegível no registro ({type(e).__name__})", file=sys.stderr)
    return list(dict.fromkeys(ids))


def le_spec(spec):
    """(id da tarefa, grupo) da spec; spec ilegível dá AVISO e ('', sem-grupo)."""
    try:
        texto = Path(spec).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as e:
        print(f"AVISO: spec ilegível ({e}); o brief sai sem as regras do grupo", file=sys.stderr)
        return "", grupo.SEM_GRUPO
    tipo, aviso = grupo.avaliar(texto)
    if aviso:
        print(f"AVISO: {aviso}", file=sys.stderr)
    return id_da_tarefa(texto), tipo


def camadas(lidas, especialista, tipo, papel):
    """As lições do papel, na ordem do pedido: grupo exato, tipo, '*' de todos e as do especialista.
    Grupo dito vale para qualquer especialista; '*' com especialista é só dele; outro grupo ou outro papel não entra."""
    lidas = [l for l in lidas if l.get("papel") == papel]
    exato = [] if tipo == grupo.SEM_GRUPO else [tipo, tipo.rsplit("-", 1)[0]]
    do_grupo = [[l for l in lidas if l["grupo"] == g] for g in exato]
    de_todos = [l for l in lidas if l["grupo"] == TODOS and not l.get("especialista")]
    minhas = [l for l in lidas if l["grupo"] == TODOS and l.get("especialista") and l.get("especialista") == especialista]
    return [*do_grupo, de_todos, minhas]


def aplica(especialista, task_id, tipo, papel, da_skill=()):
    """As regras do papel para este tipo de folha (até 8), com o fato `entrou` no registro."""
    ordenadas, ids = [], {}
    for camada in camadas(em_vigor(), especialista, tipo, papel):
        ordenadas += mais_aprendidas(camada)
        for l in sorted(camada, key=lambda l: str(l.get("hora") or ""), reverse=True):
            ids.setdefault(chave(l["regra"]), l["id"])  # a camada de cima e, nela, a lição mais nova
    regras = escolhe([*ordenadas, *da_skill])
    entraram = [ids[chave(r)] for r in regras if chave(r) in ids]
    if entraram and task_id:
        anota({"fato": "entrou", "task_id": task_id, "grupo": tipo, "ids": entraram})
    return regras


def do_preflight(especialista, texto):
    """As linhas `LIÇÃO: …` do preflight: as do SUPERVISOR para o tipo desta folha."""
    regras = aplica(canonico(especialista), id_da_tarefa(texto), grupo.grupo_da_spec(texto), "supervisor")
    return [f"LIÇÃO: {r}" for r in regras]


def brief(spec=None):
    """Texto do brief do executor de CVG_CLAUDE_AGENT: regras que já se aprendeu e exemplos. '' se nenhum."""
    especialista = canonico(os.environ.get("CVG_CLAUDE_AGENT", "").strip())
    if spec is None:
        minhas = [l for l in em_vigor() if l.get("papel") == "executor" and l.get("especialista") == especialista]
        regras = regras_de(especialista, minhas)
    else:
        regras = aplica(especialista, *le_spec(spec), "executor", regras_da_skill(especialista))
    blocos = []
    if regras:
        blocos.append(bloco_de_regras(regras))
    ex = exemplos()
    if ex:
        blocos.append(SECAO_EXEMPLOS + "\n\n" + ex)
    return "\n\n".join(blocos)


def texto_do_supervisor(especialista, projeto=""):
    """O que `folha.py supervisor` imprime: as regras do supervisor (skill e lições de papel supervisor, as sem especialista
    incluídas), primeiro as nascidas neste projeto. '' se nenhuma. A regra de causa de código não entra: ela é do executor."""
    esp = canonico(especialista)
    minhas = [l for l in em_vigor() if l.get("papel") == "supervisor" and l.get("especialista") in (esp, "")]
    daqui = [l for l in minhas if l.get("projeto") == projeto]
    regras = escolhe(mais_aprendidas(daqui) + mais_aprendidas(minhas) + regras_da_skill(esp))
    return bloco_de_regras(regras) if regras else ""


def regra_do_teto(gasto, limite):
    """A regra da recusa de teto: o gasto e o limite medidos. Não atribui o ocorrido a escopo, que não foi medido."""
    return (f"A folha parou no teto duro: {gasto:.0f} min gastos contra limite de {limite:g} min. "
            "Antes de retomar, grave onde o tempo foi gasto.")


def grava(*, tarefa, inicio, projeto, papel, especialista, causa, regra, forma="regra", grupo_=TODOS,
          recusa=False, evento=None, tipo_recusa=None, incidente=None, onde=None):
    """Acrescenta a lição do ciclo. Repetir o mesmo ciclo (mesma tarefa e mesmo inicio) não grava de novo.
    recusa=True (preflight, sem ciclo aberto): a mesma causa e regra da tarefa também não repete, com outro inicio.
    evento=EVENTO_RECUSA e tipo_recusa: uma recusa por (projeto, folha, início, tipo). A linha de fim (sem evento) mantém
    as chaves legadas (F29); só ganha evento, tipo_recusa e incidente se o mesmo ciclo já tem recusa.
    evento=EVENTO_MEDIDO: uma linha por incidente medido, cuja identidade inclui projeto, folha, início, sessão e evento.
    '' se gravou ou já estava; senão `FALHA: …` (a folha segue aberta)."""
    ident = id_da_licao(causa, regra)
    evidencia = None
    if evento == EVENTO_RECUSA:
        canonica = REGRAS_RECUSA.get(tipo_recusa)
        if canonica is None:
            return f"FALHA: tipo de recusa sem regra canônica de skill: {tipo_recusa}; nada gravado"
        try:
            achada = desempenho.evidencia_da_skill(SKILL_RECUSA, canonica)
            evidencia = {"skill": achada["skill"], "regra_skill": achada["regra"].removeprefix("- "),
                         "revisao_skill": achada["revisao_skill"]}
        except Exception as e:
            return f"FALHA: evidência da regra na skill não comprovada ({type(e).__name__}: {e}); nada gravado"
    elif evento == EVENTO_MEDIDO:
        try:
            achada = desempenho.evidencia_da_skill(onde, regra)
            # A frase curta pode existir numa linha antiga mais longa. Use a linha
            # completa da revisão atual para que uma correção posterior seja provada.
            _, pasta_abs, _ = desempenho.onde_esta(onde)
            repo = desempenho.raiz_git(pasta_abs)
            pasta = pasta_abs.relative_to(repo).as_posix()
            conteudo = desempenho.conteudo_da_skill(repo, "HEAD", pasta)
            alvo = desempenho.de_comparacao(regra)
            atual = next((linha.strip() for linha in conteudo.splitlines()
                          if alvo in desempenho.de_comparacao(linha)), None)
            if atual and atual != achada["regra"]:
                achada = desempenho.evidencia_da_skill(onde, atual)
        except Exception as e:
            return f"FALHA: evidência da regra na skill não comprovada ({type(e).__name__}: {e}); nada gravado"
        canonica = achada["regra"]
        motivo = motivo_da_regra(canonica) or assunto_recusado(canonica)
        if motivo:
            return f"FALHA: regra canônica da skill recusada ({motivo}); nada gravado"
        regra = canonica
        ident = id_da_licao(causa, regra)
        evidencia = {"skill": achada["skill"], "revisao_skill": achada["revisao_skill"]}
    lidas = licoes()
    recusas = [l for l in lidas if l.get("evento") == EVENTO_RECUSA]
    incidente_recusa = {"projeto": projeto, "folha": tarefa, "inicio": inicio, "tipo": tipo_recusa}
    if evento == EVENTO_RECUSA:
        if any(l.get("incidente") == incidente_recusa
               or (recusa and (l.get("projeto"), l.get("tarefa"), l.get("id"), l.get("tipo_recusa"))
                   == (projeto, tarefa, ident, tipo_recusa))
               for l in recusas):
            return ""
    elif evento == EVENTO_MEDIDO:
        if not isinstance(incidente, dict):
            return "FALHA: lição de evento medido sem identidade; a folha segue aberta"
        if any(l.get("evento") == EVENTO_MEDIDO and l.get("incidente") == incidente for l in lidas):
            return ""
    elif any(l.get("tarefa") == tarefa and l.get("inicio") == inicio
             for l in lidas if l.get("evento") not in (EVENTO_RECUSA, EVENTO_MEDIDO)):
        return ""
    dado = {"fato": FATO, "papel": papel, "especialista": especialista, "regra": regra, "causa": causa,
            "tarefa": tarefa, "projeto": projeto, "inicio": inicio, "hora": agora_utc(),
            "id": ident, "forma": forma, "grupo": grupo_}
    if evento == EVENTO_RECUSA:
        dado |= {"evento": EVENTO_RECUSA, "tipo_recusa": tipo_recusa, "incidente": incidente_recusa}
        dado |= evidencia
    elif evento == EVENTO_MEDIDO:
        dado |= {"evento": EVENTO_MEDIDO, "incidente": incidente}
        dado |= evidencia
    elif evento == EVENTO_FIM and any(l.get("tarefa") == tarefa and l.get("inicio") == inicio for l in recusas):
        dado |= {"evento": EVENTO_FIM, "tipo_recusa": None, "incidente": {**incidente_recusa, "tipo": None}}
    try:
        acrescenta(REGISTRO, dado)
    except OSError as e:
        return f"FALHA: lição não gravada em {registro_path()} ({e}); a folha segue aberta"
    return ""


def licoes_do_incidente(incidente):
    """Lições oficiais ligadas ao incidente exato, inclusive depois de revisão da regra geral."""
    return [l for l in licoes() if l.get("evento") == EVENTO_MEDIDO and l.get("incidente") == incidente]


def incidente_liberado(incidente, causa):
    """True só quando o incidente exato tem regra válida com a causa exigida."""
    return any(l.get("causa") == causa and l.get("forma", "regra") in FORMAS
               and l.get("grupo", TODOS) in GRUPOS and not motivo_da_regra(l.get("regra", ""))
               for l in licoes_do_incidente(incidente))


def licao_legada_do_ciclo(tarefa, inicio, causa):
    """Compatibilidade F29 para eventos de atraso anteriores ao vínculo explícito de incidente."""
    return any(l.get("evento") not in (EVENTO_RECUSA, EVENTO_MEDIDO)
               and l.get("tarefa") == tarefa and l.get("inicio") == inicio and l.get("causa") == causa
               and l.get("forma", "regra") in FORMAS and not motivo_da_regra(l.get("regra", ""))
               for l in licoes())


def licao_legada_de_outro_projeto(tarefa, inicio, projeto, causa):
    """Uma ficha antiga com a mesma folha e início, mas de outro projeto, não prova esta pausa."""
    return any(l.get("evento") not in (EVENTO_RECUSA, EVENTO_MEDIDO)
               and l.get("tarefa") == tarefa and l.get("inicio") == inicio and l.get("causa") == causa
               and l.get("projeto") != projeto for l in licoes())


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="acao", required=True)
    sub.add_parser("brief", help="texto do brief do executor de CVG_CLAUDE_AGENT").add_argument("--spec")
    sys.stdout.write(brief(p.parse_args(argv).spec))
    return 0


if __name__ == "__main__":
    sys.exit(main())
