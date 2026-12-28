"""Só para os testes: o ambiente em que um executor pode nascer. A regra está em `folha.py autoriza`."""
import json
from pathlib import Path

ESPECIALISTA = "agentspec:python:python-developer"


def com_supervisor(env, registro, especialista=ESPECIALISTA, sessao="sessao-de-teste"):
    """`env` com um especialista da biblioteca e a sessão já registrada como supervisora em `registro`, que é só do teste."""
    Path(registro).write_text(json.dumps({"papel": "supervisor", "sessao": sessao}) + "\n")
    return {**env, "CVG_NASCIMENTOS": str(registro), "CLAUDE_CODE_SESSION_ID": sessao, "CVG_CLAUDE_AGENT": especialista}
