#!/usr/bin/env python3
"""F66 parte 4: a receita de cada grupo `tipo-tamanho` (modelo, esforço e prazo com que o laço começa).

Ponto de partida: o anexo D (Haiku 5.5 high para nove grupos). Receita nova (`em-teste` no registro)
só entra pelo sorteio: o último dígito hexadecimal do sha1 do id, par = `nova`, ímpar = `atual`
(fixado aqui: a spec não diz qual paridade é a nova). Só fica se a prova a mostrar mais rápida
(Mann-Whitney unilateral a 10%, aproximação normal com correção de empates) e sem mais recusas.
O freio para na quarta recusa entre os 10 primeiros laços da nova.

Nunca recusa nada: quem chama só imprime (`RECEITA=`) e grava. Não sorteia pelo título nem pelo texto.
Só biblioteca padrão (mais o registro de lições do próprio repositório).
"""
import hashlib
import math
import re
import statistics
import sys
from collections import Counter
from pathlib import Path

import grupo
from licao_do_especialista import anota, fatos_do_registro

# R-22 (dono, 24/12 20h35): workers começam no mínimo em Haiku 5.5 high; Sonnet 5.6 low só depois de Haiku 5.5 max.
ESCADA = (("haiku-5.5", "high"), ("haiku-5.5", "xhigh"), ("haiku-5.5", "max"), ("sonnet-5.6", "low"), ("sonnet-5.6", "medium"),
          ("sonnet-5.6", "high"), ("sonnet-5.6", "xhigh"), ("sonnet-5.6", "max"))
ANEXO_D = {g: ("haiku-5.5", "high") for g in ("tela-S", "dado-S", "ferramenta-S", "banco-S", "tela-XS", "dado-XS", "ferramenta-XS", "texto-S", "banco-XS")}
PARTIDA = "v1"
ALFA = 0.10
CASOS_PRAZO = 8  # a partir daqui o prazo é a mediana do grupo (a spec não diz; ver Open Questions)
PROVA_COMPLETA = 40
PROVA_MINIMA = 20
DIAS_PROVA = 14
FREIO_RECUSAS = 4
FREIO_JANELA = 10


def sorteio(id_folha):
    """`nova` se o último dígito hexadecimal do sha1 (UTF-8) do id é par; `atual` se é ímpar."""
    digito = hashlib.sha1(id_folha.encode("utf-8")).hexdigest()[-1]
    return "nova" if int(digito, 16) % 2 == 0 else "atual"


def inicio(grupo_):
    """(modelo, esforço) com que o grupo começa, ou None fora do anexo D."""
    return ANEXO_D.get(grupo_)


def _arredonda(x):
    return int(math.floor(x + 0.5))  # inteiro mais próximo; meio sobe (round() arredonda para o par)


def _minutos(linha):
    s = linha.get("duration_s")
    if isinstance(s, bool) or not isinstance(s, (int, float)) or not math.isfinite(s):
        return None
    return s / 60


def _tipo(grupo_):
    return grupo_.split("-", 1)[0]


def prazo_min(grupo_, linhas):
    """Prazo em minutos do grupo: com menos de 8 casos, (n × mediana do grupo + 8 × mediana do tipo) / (n + 8)."""
    aceitas = []
    for linha in linhas:
        if not isinstance(linha, dict) or linha.get("accepted") is not True:
            continue
        minutos = _minutos(linha)
        g = linha.get("grupo")
        if minutos is not None and isinstance(g, str):
            aceitas.append((g, minutos))
    do_tipo = [m for g, m in aceitas if _tipo(g) == _tipo(grupo_)]
    if not do_tipo:
        return None
    mediana_tipo = statistics.median(do_tipo)
    do_grupo = [m for g, m in aceitas if g == grupo_]
    if not do_grupo:
        return _arredonda(mediana_tipo)
    n = len(do_grupo)
    mediana_grupo = statistics.median(do_grupo)
    if n >= CASOS_PRAZO:
        return _arredonda(mediana_grupo)
    return _arredonda((n * mediana_grupo + CASOS_PRAZO * mediana_tipo) / (n + CASOS_PRAZO))


def valida(modelo, esforco):
    """Vazio nos cinco pares da escada; motivo escrito para qualquer outro."""
    if (modelo, esforco) in ESCADA:
        return ""
    pares = ", ".join(f"{m} {e}" for m, e in ESCADA)
    return f"{modelo} {esforco} fora da escada de modelos ({pares}): receita não sai daqui"


def mann_whitney_menor(nova, atual):
    """P-valor unilateral de a nova ser menor que a atual: aproximação normal com correção de empates."""
    n1, n2 = len(nova), len(atual)
    if not n1 or not n2:
        return 1.0
    u = 0.0  # pares (x da nova, y da atual) com x < y; empate vale meio
    for x in nova:
        for y in atual:
            if x < y:
                u += 1
            elif x == y:
                u += 0.5
    total = n1 + n2
    ties = sum(t ** 3 - t for t in Counter(list(nova) + list(atual)).values()) / (total * (total - 1))
    var = n1 * n2 / 12 * ((total + 1) - ties)
    if var <= 0:
        return 1.0  # tudo igual: nenhuma evidência de ganho
    z = (u - n1 * n2 / 2) / math.sqrt(var)
    return 0.5 * math.erfc(z / math.sqrt(2))  # P(Z >= z)


def freio(aceitos_nova):
    """Posição (1 a 10) da quarta recusa entre os 10 primeiros laços da nova, ou None."""
    recusas = [k for k, ok in enumerate(list(aceitos_nova)[:FREIO_JANELA], 1) if not ok]
    return recusas[FREIO_RECUSAS - 1] if len(recusas) >= FREIO_RECUSAS else None


def _mins(lista):
    return [l["min"] for l in lista if l["aceito"]]


def _taxa_recusa(lista):
    return sum(not l["aceito"] for l in lista) / len(lista) if lista else 0.0


def veredito(nova, atual, dias=0):
    """(estado, motivo) da receita nova: saiu, ajudou, nao_ajudou, em-teste, inconclusivo ou nao_demonstrado."""
    parada = freio([l["aceito"] for l in nova])
    if parada is not None:
        return "saiu", f"quarta recusa entre os 10 primeiros laços (laço {parada})"
    aceites_nova, aceites_atual = _mins(nova), _mins(atual)
    menor = min(len(aceites_nova), len(aceites_atual))
    p = mann_whitney_menor(aceites_nova, aceites_atual)
    mais_rapida = p < ALFA and _taxa_recusa(nova) <= _taxa_recusa(atual)
    detalhe = f"p={p:.3f}, recusa nova {_taxa_recusa(nova):.2f} contra atual {_taxa_recusa(atual):.2f}"
    if menor >= PROVA_COMPLETA:  # 40 aceites de cada lado: a conta sai na hora
        return ("ajudou" if mais_rapida else "nao_ajudou"), detalhe
    if menor >= PROVA_MINIMA:  # 20 a 39: só aos 14 dias
        if dias < DIAS_PROVA:
            return "em-teste", f"{menor} aceites de um lado: a conta sai aos 14 dias"
        return ("ajudou" if mais_rapida else "nao_demonstrado"), detalhe
    if dias < DIAS_PROVA:
        return "em-teste", f"{menor} aceites de um lado: faltam dados"
    return "inconclusivo", f"{menor} aceites de um lado em 14 dias: nunca vira nao_ajudou"


def registra(grupo, versao, campos, era, licao, estado, motivo):
    """Acrescenta o fato `receita` ao registro de lições (falha de gravação é AVISO, nunca para)."""
    anota({"fato": "receita", "grupo": grupo, "versao": versao, "campos": campos,
           "era": era, "licao": licao, "estado": estado, "motivo": motivo})


def _receitas_do_grupo(grupo_, fatos):
    """Último fato `receita` de cada versão do grupo, com modelo e esforço da escada."""
    ultima = {}
    for f in fatos:
        if not isinstance(f, dict) or f.get("fato") != "receita" or f.get("grupo") != grupo_:
            continue
        v, c = f.get("versao"), f.get("campos")
        if not isinstance(v, str) or not isinstance(c, dict) or valida(c.get("modelo"), c.get("esforco")):
            continue
        ultima.pop(v, None)  # a ordem do registro é a da última gravação
        ultima[v] = f
    return list(ultima.values())


def escolhe(grupo_, id_folha, linhas, fatos=None):
    """A receita deste laço: {versao, lado, modelo, esforco, prazo_min}, ou None (RECEITA=nenhuma)."""
    ponto = inicio(grupo_)
    if ponto is None:
        return None
    prazo = prazo_min(grupo_, linhas)
    if prazo is None:
        return None
    fatos = fatos_do_registro() if fatos is None else fatos
    do_grupo = _receitas_do_grupo(grupo_, fatos)
    ajudou = [f for f in do_grupo if f.get("estado") == "ajudou"]
    em_teste = [f for f in do_grupo if f.get("estado") == "em-teste"]
    base = ajudou[-1] if ajudou else {"versao": PARTIDA, "campos": {"modelo": ponto[0], "esforco": ponto[1]}}
    lado = sorteio(id_folha) if em_teste else "atual"
    escolhida = em_teste[-1] if lado == "nova" else base
    return {"versao": escolhida["versao"], "lado": lado, "modelo": escolhida["campos"]["modelo"],
            "esforco": escolhida["campos"]["esforco"], "prazo_min": prazo}


def com_grupo(linhas, raiz):
    """As linhas de antes do campo `grupo` ganham o do contrato delas, que está no projeto. Sem contrato, ficam como estão."""
    saida = []
    for l in linhas:
        ident = l.get("task_id") if isinstance(l, dict) and not l.get("grupo") else None
        if isinstance(ident, str) and re.fullmatch(r"T-\d{8}-[\w.-]+", ident):
            contrato = next((c for p in ("cvg/tasks", "tasks") if (c := Path(raiz, p, f"{ident}.md")).is_file()), None)
            if contrato:
                l = {**l, "grupo": grupo.grupo_da_spec(contrato.read_text(errors="replace"))}
        saida.append(l)
    return saida


def da_folha(texto, linhas, fatos=None, raiz=None):
    """A receita da spec (texto) com as linhas do medidor. Nunca levanta: erro vira AVISO e None."""
    try:
        ident = re.search(r'^id:\s*"?(T-\d{8}-[^\s"]+)', texto, re.M)
        if ident is None:
            return None
        return escolhe(grupo.grupo_da_spec(texto), ident.group(1), com_grupo(linhas, raiz) if raiz else linhas, fatos)
    except Exception as erro:  # a receita ajuda, não trava
        print(f"AVISO: receita não calculada ({type(erro).__name__}: {erro})", file=sys.stderr)
        return None


def linha(r):
    """A linha que o preflight imprime."""
    if r is None:
        return "RECEITA=nenhuma"
    return f"RECEITA={r['versao']} {r['lado']} modelo={r['modelo']} esforco={r['esforco']} prazo_min={r['prazo_min']}"
