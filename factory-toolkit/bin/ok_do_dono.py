#!/usr/bin/env python3
"""Ok do dono: a resposta que ele deu a um item do Orca, lida pela máquina (regra do dono, 22/12/2026: "Só quando houver risco").

  python3 bin/ok_do_dono.py item-<número>:<evento>

Imprime "dd/mm/aaaa HH:MM item N: texto" (hora local) e sai com 0. Qualquer outro caso sai com 1 e "FALHA: <causa>" no stderr.
Só biblioteca padrão. Usa ORCA_CLI_COMMAND (ou "orca"); nenhum modelo é chamado e nada usa a rede.
"""
import datetime, json, os, re, subprocess, sys, unicodedata

REF = re.compile(r"item-(\d+):e([1-9]\d*)")
NAO_OK = ("nao", "ainda nao", "espere", "precisa")  # sem acento e em minúsculas: "Não" e "nao" valem igual
PRAZO_S = 30


def _sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()


def le(ref):
    """Resposta do dono ao evento de `ref` (item-<n>:e<k>): {"item", "texto", "em"}, com em em UTC.
    Qualquer recusa levanta ValueError com a causa em uma linha."""
    m = REF.fullmatch(ref)
    if not m:
        raise ValueError(f"'{ref}' não é item-<número>:<evento>")
    item, evento = m.group(1), f"e{m.group(2)}"
    anterior = f"e{int(m.group(2)) - 1}"  # --after: o evento pedido vem primeiro na lista (páginas de 50)
    cmd = [os.environ.get("ORCA_CLI_COMMAND") or "orca", "bot", "item", "show", item, "--after", anterior, "--json"]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=PRAZO_S)
        dados = json.loads(r.stdout)
    except (OSError, subprocess.TimeoutExpired, ValueError):
        raise ValueError(f"não consegui ler o item {item} no Orca") from None
    if not isinstance(dados, dict):
        raise ValueError(f"não consegui ler o item {item} no Orca")
    if dados.get("ok") is not True:
        erro = dados.get("error")
        msg = erro.get("message") if isinstance(erro, dict) else None
        raise ValueError(" ".join(str(msg or "o Orca recusou a leitura").split()))
    resultado = dados.get("result")
    eventos = resultado.get("events") if isinstance(resultado, dict) else None
    if not isinstance(eventos, list):
        eventos = []
    ev = next((e for e in eventos if isinstance(e, dict) and e.get("id") == evento), None)
    if ev is None:
        raise ValueError(f"o item {item} não tem o evento {evento}")
    ator = ev.get("actor") if isinstance(ev.get("actor"), dict) else {}
    dado = ev.get("data") if isinstance(ev.get("data"), dict) else {}
    if ev.get("kind") != "commented" or ator.get("kind") != "owner":
        raise ValueError("não é uma resposta do dono")
    texto = dado.get("text")
    texto = texto.strip() if isinstance(texto, str) else ""
    if not texto or _sem_acento(texto).startswith(NAO_OK):
        raise ValueError("isso não é um ok")
    try:
        em = datetime.datetime.fromtimestamp(ev["at"] / 1000, tz=datetime.timezone.utc)
    except (KeyError, TypeError, ValueError, OverflowError, OSError):
        raise ValueError(f"o evento {evento} do item {item} não tem hora") from None
    return {"item": int(item), "texto": texto, "em": em}


if __name__ == "__main__":
    try:
        r = le(sys.argv[1] if len(sys.argv) == 2 else "")
    except ValueError as e:
        print(f"FALHA: {e}", file=sys.stderr)
        sys.exit(1)
    print(f"{r['em'].astimezone():%d/%m/%Y %H:%M} item {r['item']}: {r['texto']}")
