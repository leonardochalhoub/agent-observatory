#!/usr/bin/env python3
"""Validação determinística de comentário da supervisão para a história."""
import re

MAX_PALAVRAS = 120
CAMPOS = ("Mudança", "Prova", "Fora do escopo", "Link")
ANDAMENTO = re.compile(r"\b(?:em andamento|trabalhando|investigando|vou (?:fazer|corrigir)|ainda estou|progresso)\b", re.I)


def valida(texto, comentarios_ciclo=0):
    texto = texto.replace("\r\n", "\n").replace("\r", "\n")
    erros = []
    palavras = re.findall(r"\b[\wÀ-ÿ-]+\b", texto)
    if not texto.strip() or len(palavras) > MAX_PALAVRAS:
        erros.append(f"tamanho: esperado de 1 a {MAX_PALAVRAS} palavras")
    for campo in CAMPOS:
        m = re.search(rf"(?im)^[ \t]*{re.escape(campo)}[ \t]*:[ \t]*(\S[^\r\n]*)$", texto)
        if not m:
            erros.append(f"campo ausente: {campo}")
        elif campo == "Link" and not re.search(r"https?://\S+", m.group(1)):
            erros.append("Link precisa conter URL http(s)")
    if ANDAMENTO.search(texto):
        erros.append("linguagem de andamento não permitida")
    if comentarios_ciclo:
        erros.append("já existe comentário de entrega neste ciclo")
    return erros


def valida_historico(texto, comentarios, ciclo):
    """Valida texto e conta apenas comentários de entrega no ciclo solicitado."""
    existentes = sum(1 for c in comentarios if c.get("tipo") == "entrega" and c.get("ciclo") == ciclo)
    return valida(texto, existentes)
