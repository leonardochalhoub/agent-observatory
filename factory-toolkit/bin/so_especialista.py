#!/usr/bin/env python3
"""Hook PreToolUse: a ferramenta Agent só abre agente especialista (regra do dono, 23/12/2026).

Recusa com uma linha de JSON (permissionDecision deny) e sai sempre com 0: código 2
barraria a ferramenta. Defeito da própria trava deixa a chamada passar e fica anotado.
Só stdlib, mais o `agentes.py` que está ao lado deste script.
"""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

FERRAMENTAS = {"Agent", "Task"}
GENERICOS = {"general-purpose", "claude", "explore", "plan", "fork"}
PAGINA = "web-fetch"  # só busca uma página da internet; não é agente da biblioteca
REGISTRO_PADRAO = ".local/state/fabrica/so-especialista.jsonl"

EXEMPLOS = (
    "- Leitura, revisão ou desenho: chame de novo com o nome inteiro de um especialista "
    "da lista da ferramenta Agent em `subagent_type`. Exemplos: "
    "`agentspec:python:code-reviewer` (revisar), "
    "`agentspec:dev:codebase-explorer` (ler um repositório), "
    "`claude-best-practices-specialist` (simplificar).\n"
    "- Código, teste, script ou spec: abra uma folha no `cvg loop`, "
    "com CVG_CLAUDE_AGENT=<nome>.\n"
    "- Para achar o nome: python3 {pasta}/agentes.py buscar <termos>. "
    "Se ele só existe na biblioteca, abra a folha ou faça você mesmo, sem abrir agente.\n"
    "Citar o especialista no texto do pedido não carrega o especialista."
)


def normal(nome: str) -> str:
    """Maiúscula, espaço e `_` não mudam o tipo: `Code Reviewer` vira `code-reviewer`."""
    return "-".join(nome.replace("_", " ").lower().split())


def agora() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def anota(registro: dict) -> None:
    """Grava uma linha no registro. Se não der, a decisão vale do mesmo jeito."""
    try:
        caminho = Path(os.environ.get("SO_ESPECIALISTA_REGISTRO") or Path.home() / REGISTRO_PADRAO)
        caminho.parent.mkdir(parents=True, exist_ok=True)
        with caminho.open("a", encoding="utf-8") as arq:
            arq.write(json.dumps({"hora": agora(), **registro}, ensure_ascii=False) + "\n")
    except OSError:
        pass


def recusa(o_que_houve: str) -> str:
    pasta = Path(__file__).resolve().parent
    primeira = (
        f"Recusado: {o_que_houve}. "
        "Neste computador só nasce agente especialista (regra do dono, 23/12/2026).\n"
    )
    return primeira + EXEMPLOS.format(pasta=pasta)


def le_evento(texto: str) -> dict:
    evento = json.loads(texto)
    if not isinstance(evento, dict) or not isinstance(evento.get("tool_name"), str):
        raise ValueError("evento sem tool_name")
    return evento


def pedido_de_agente(evento: dict) -> tuple[dict, str]:
    pedido, cwd = evento.get("tool_input"), evento.get("cwd")
    if not isinstance(pedido, dict) or not isinstance(cwd, str):
        raise ValueError("evento de Agent sem tool_input ou cwd")
    return pedido, cwd


def biblioteca() -> dict:
    """Índice da biblioteca. Ausente, vazio ou ilegível é defeito da trava."""
    import agentes  # ao lado deste script; importado aqui para o defeito não derrubar o hook

    indice = agentes.ler_indice(agentes.raiz_dados())
    if not indice:
        raise ValueError("biblioteca vazia ou ausente")
    return indice


def na_biblioteca(indice: dict, tipo: str) -> bool:
    alvo = normal(tipo)
    return any(
        alvo in {normal(n) for n in [e["nome"], *e["aliases"]]} for e in indice.values()
    )


def nome_do_cabecalho(arquivo: Path) -> str | None:
    """O `name:` do cabeçalho entre `---`; o que está no corpo não define nada."""
    try:
        linhas = arquivo.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return None
    if not linhas or linhas[0].strip() != "---":
        return None
    for linha in linhas[1:]:
        if linha.strip() == "---":
            break
        chave, _, valor = linha.partition(":")
        if chave.strip() == "name":
            return valor.strip().strip("\"'") or None
    return None


def definicao_local(tipo: str, cwd: str) -> bool:
    """Agente com arquivo próprio em .claude/agents: da pasta do evento, de cima dela ou da casa."""
    pasta = Path(cwd).resolve()
    pastas = [p / ".claude" / "agents" for p in (pasta, *pasta.parents)]
    pastas.append(Path.home() / ".claude" / "agents")
    alvo = normal(tipo)
    for pasta_de_agentes in pastas:
        if not pasta_de_agentes.is_dir():
            continue
        for arquivo in pasta_de_agentes.rglob("*.md"):
            nome = nome_do_cabecalho(arquivo)
            if nome and normal(nome) == alvo:
                return True
    return False


def checa(pedido: dict, cwd: str) -> str | None:
    """Motivo da recusa, ou None para passar. Defeito da trava levanta exceção."""
    tipo = pedido.get("subagent_type")
    if not isinstance(tipo, str) or not tipo.strip():
        return recusa("chamada sem `subagent_type` abre um agente genérico")
    # a lista de genéricos vem antes de tudo: a biblioteca tem um `explore`
    if normal(tipo) in GENERICOS:
        return recusa(f"`{tipo}` é um agente genérico do Claude")
    if normal(tipo) == PAGINA:
        return None
    if na_biblioteca(biblioteca(), tipo) or definicao_local(tipo, cwd):
        return None
    return recusa(
        f"`{tipo}` não está na biblioteca da Factory nem tem definição própria em .claude/agents"
    )


def main() -> int:
    try:
        evento = le_evento(sys.stdin.read())
        if evento["tool_name"] not in FERRAMENTAS:
            return 0
        pedido, cwd = pedido_de_agente(evento)
        motivo = checa(pedido, cwd)
    except Exception as erro:  # defeito da trava: a chamada passa e fica anotada
        anota({"decisao": "defeito", "erro": f"{type(erro).__name__}: {erro}"})
        return 0
    if motivo is not None:
        saida = {
            "hookSpecificOutput": {
                "hookEventName": "PreToolUse",
                "permissionDecision": "deny",
                "permissionDecisionReason": motivo,
            }
        }
        print(json.dumps(saida, ensure_ascii=False))
        tipo = pedido.get("subagent_type")
        anota(
            {
                "decisao": "recusa",
                "tipo": tipo if isinstance(tipo, str) else "",
                "sessao": evento.get("session_id", ""),
                "pasta": cwd,
            }
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
