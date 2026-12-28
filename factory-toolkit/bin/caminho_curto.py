#!/usr/bin/env python3
"""Porta do caminho curto (tarefa 340, partes 1 e 2): decide se a tarefa vai ao curto ou ao completo.

decide <tarefa> --id <T-...> --pedido "<texto>" [--arquivo <caminho>]...
medida <tarefa> --segundos N   grava o tempo do pedido ao push no casos.jsonl do Vigia e na skill do tipo (B-4)

Curto: troca de cor ou de texto, até 2 arquivos de produto e nenhum risco. Passos: mudar, olhar a tela, commit, push.
No curto, a saída traz também o tipo (`cor-e-texto`) e a skill (`caminho-curto`) (B-1).
Completo: qualquer risco (banco, login e permissão, dinheiro e preço, credencial, apaga dado) ou mais de 2 arquivos de produto.
Sai em JSON na saída padrão e grava <FACTORY_SPECS_DIR>/<tarefa>/caminho.json: é esse registro que a estimativa
(desempenho.spec_registrada) e a folha (problemas_dos_papeis) leem. Sai com 0 para qualquer decisão.
Só biblioteca padrão. Nada usa a rede. CAMINHO_CURTO_SKILL troca a skill (padrão: skills/caminho-curto/SKILL.md).
"""
import argparse
import json
import os
import re
import statistics
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

import desempenho  # a pasta das specs e o registro lido pela estimativa
import ordens  # o caso do tipo no casos.jsonl do Vigia (medida)
import risco  # os arquivos de produto e o risco deles (risco.classifica)

LIMITE = 2  # arquivos de produto (os que risco.e_codigo conta) que o curto aceita
PASSOS = ["mudar", "olhar a tela", "commit", "push"]
SKILL = "caminho-curto"  # B-1: a skill que o tipo do curto aponta
TIPO = "cor-e-texto"  # B-1: o tipo do curto; não entra em tipos/tipos.json nesta folha
CASO_TIPO = f"{SKILL}:{TIPO}"  # B-4: o tipo do caso no casos.jsonl
MEDIDA_INICIO = "<!-- medida:inicio -->"  # B-4: só o bloco entre estes marcadores muda na skill
MEDIDA_FIM = "<!-- medida:fim -->"
MEDIDA_BLOCO = re.compile(re.escape(MEDIDA_INICIO) + r".*?" + re.escape(MEDIDA_FIM), re.S)
# o pedido, sem acento e em minúsculas, mapeia para os mesmos nomes de motivo de risco.MOTIVOS
PEDIDO = (
    ("banco", r"banco|migra|schema|\bsql\b"),
    ("login e permissão", r"login|logon|autentic|permiss"),
    ("dinheiro e preço", r"preco|price|pagament|payment|cobranc|fatura|stripe|checkout|dinheiro|lancamento"),
    ("credencial", r"senha|password|credencia|secret|token|gitleaks|api ?key"),
    ("apaga dado", r"apag|delet|exclu|drop|truncat|remov\w* (os |as )?dados?"),
)


def _sem_acento(texto):
    s = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def riscos_do_pedido(pedido):
    p = _sem_acento(pedido)
    return [motivo for motivo, padrao in PEDIDO if re.search(padrao, p)]


def decide(pedido, arquivos):
    """(caminho, motivos). Os arquivos entram pelo risco.classifica; o motivo do motor da Factory não recusa o curto."""
    r = risco.classifica(arquivos)
    riscos = {m["motivo"] for m in r["motivos"]} | set(riscos_do_pedido(pedido))
    motivos = [f"risco: {m}" for m in risco.MOTIVOS if m in riscos]
    if r["codigo"] > LIMITE:
        motivos.append(f"limite: {r['codigo']} arquivos de produto (máximo {LIMITE})")
    return ("completo" if motivos else "curto"), motivos


def tarefa_numero(valor):
    if not (valor.isascii() and valor.isdigit()):
        raise argparse.ArgumentTypeError(f"a tarefa é um número: {valor!r}")
    return int(valor)


def segundos_inteiros(valor):
    if not (valor.isascii() and valor.isdigit()):
        raise argparse.ArgumentTypeError(f"segundos é um inteiro não negativo: {valor!r}")
    return int(valor)


def cmd_decide(a):
    arquivos = a.arquivo or []
    caminho, motivos = decide(a.pedido, arquivos)
    agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    pasta = desempenho.pasta_das_specs() / str(a.tarefa)
    pasta.mkdir(parents=True, exist_ok=True)
    registro = {"id": a.id, "tarefa": a.tarefa, "caminho": caminho, "motivos": motivos, "arquivos": arquivos, "hora": agora}
    tmp = pasta / "caminho.json.tmp"  # troca atômica: a decisão nova só substitui a antiga inteira
    tmp.write_text(json.dumps(registro, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, pasta / "caminho.json")
    saida = {"tarefa": a.tarefa, "caminho": caminho, "motivos": motivos}
    if caminho == "curto":
        saida["tipo"] = TIPO  # B-1: antes do primeiro agente, a porta já diz o tipo e a skill
        saida["skill"] = SKILL
        saida["passos"] = PASSOS
    print(json.dumps(saida, ensure_ascii=False))
    return 0


def skill_arquivo():
    """A skill do caminho curto: CAMINHO_CURTO_SKILL, senão skills/caminho-curto/SKILL.md do repositório (B-4)."""
    padrao = Path(__file__).resolve().parent.parent / "skills" / SKILL / "SKILL.md"
    return Path(os.environ.get("CAMINHO_CURTO_SKILL") or padrao)


def cmd_medida(a):
    """Grava o caso (tempo do pedido ao push) e troca o bloco da medida na skill: mediana e número de casos (B-4).
    A mediana é da conta toda do tipo no casos.jsonl, não de uma parte dela. Sem a skill legível, nada é gravado."""
    skill = skill_arquivo()
    texto = skill.read_text(encoding="utf-8")
    ordens.caso({"tarefa": a.tarefa, "tipo": CASO_TIPO, "gasto_s": a.segundos})
    dist = [c["gasto_s"] for c in ordens.linhas_casos()
            if c.get("tipo") == CASO_TIPO and type(c.get("gasto_s")) is int]
    mediana = statistics.median(dist)
    mediana = int(mediana) if float(mediana).is_integer() else mediana  # 120.0 sai 120; 1.5 segue
    bloco = f"{MEDIDA_INICIO}\nMediana: {mediana} s em {len(dist)} casos.\n{MEDIDA_FIM}"
    if MEDIDA_BLOCO.search(texto):
        novo = MEDIDA_BLOCO.sub(lambda _: bloco, texto)
    else:  # skill sem o bloco (primeira medida): ele entra no fim, e o resto do texto fica como está
        novo = texto.rstrip("\n") + f"\n\n## Medida do tempo\n\n{bloco}\n"
    skill.write_text(novo, encoding="utf-8")
    saida = {"tarefa": a.tarefa, "tipo": CASO_TIPO, "gasto_s": a.segundos, "mediana_s": mediana, "casos": len(dist)}
    print(json.dumps(saida, ensure_ascii=False))
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description="Porta do caminho curto: curto ou completo, com o motivo gravado")
    sub = p.add_subparsers(dest="comando", required=True)
    d = sub.add_parser("decide", help="decide o caminho desta tarefa e grava caminho.json")
    d.add_argument("tarefa", type=tarefa_numero, help="número da tarefa")
    d.add_argument("--id", required=True, help="id da spec (T-...)")
    d.add_argument("--pedido", required=True, help="o pedido, em texto")
    d.add_argument("--arquivo", action="append", help="arquivo que a mudança toca (repita para mais de um)")
    m = sub.add_parser("medida", help="grava o tempo do pedido ao push no caso do tipo e na skill")
    m.add_argument("tarefa", type=tarefa_numero, help="número da tarefa do caminho curto")
    m.add_argument("--segundos", required=True, type=segundos_inteiros, help="tempo do pedido ao push, em segundos")
    a = p.parse_args(argv)
    return {"decide": cmd_decide, "medida": cmd_medida}[a.comando](a)


if __name__ == "__main__":
    sys.exit(main())
