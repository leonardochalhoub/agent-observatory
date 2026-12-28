#!/usr/bin/env python3
"""T-315: a tabela de tipos de etapa e de tarefa (tipos/tipos.json), validada e classificada.

Uma etapa é uma folha; uma tarefa é o conjunto das suas etapas. A classificação é determinística: vale a
primeira linha da tabela, do mesmo nível, em que TODO critério preenchido casa (papel entre os agentes;
especialista do worker na lista; algum arquivo casa algum regex). Nenhuma casa: sem tipo (None), e a conta
diz quantas. Arquivo de teste não entra na classificação de tarefa (grupo.e_de_teste).

`tipo_da_folha` nunca levanta: tabela ou spec ruim dá None com um AVISO no stderr, para o fim da folha seguir.

Uso:
  python3 bin/tipos.py valida [tabela.json]          TABELA=OK, ou um FALHA por campo; sai 1 se falhar
  python3 bin/tipos.py conta <repo> [--tabela X]     lê <repo>/factory/runs.jsonl e conta etapas e tarefas sem tipo
"""
import argparse, collections, json, re, sys
from pathlib import Path

import forma  # frontmatter_de e caminho: o mesmo leitor da spec que o folha.py usa
import grupo  # e_de_teste: arquivo de teste não conta na classificação de tarefa

PRINCIPAL = Path(__file__).resolve().parent.parent
TABELA = PRINCIPAL / "tipos/tipos.json"
IDIOMAS = ("pt", "es", "en")
NIVEIS = ("etapa", "tarefa")
RISCOS = ("nenhum", "baixo", "alto")
PAPEIS = ("supervisor", "worker", "juiz")
CAMPOS = ("id", "nivel", "nome", "descricao", "reconhecer", "papel", "especialista", "modelo",
          "esforco", "pontos", "risco", "testes", "licoes", "skills", "exemplos", "mudou_em")
CRITERIOS = ("papel", "especialistas", "caminhos")


def carregar(caminho=TABELA):
    return json.loads(Path(caminho).read_text(encoding="utf-8"))


def _texto(valor):
    return isinstance(valor, str) and bool(valor.strip())


def _lista_de_texto(valor):
    return isinstance(valor, list) and all(isinstance(x, str) for x in valor)


def _erros_do_tipo(t, id_):
    erros = []
    for campo in ("nome", "descricao"):
        if campo in t:
            valor = t[campo] if isinstance(t[campo], dict) else {}
            erros += [f"{id_}: falta {campo}.{i}" for i in IDIOMAS if not _texto(valor.get(i))]
    for campo in ("papel", "especialista", "modelo", "esforco"):
        if campo in t and not _texto(t[campo]):
            erros.append(f"{id_}: falta {campo}")
    if "nivel" in t and t["nivel"] not in NIVEIS:
        erros.append(f"{id_}: nivel precisa ser etapa ou tarefa")
    if "risco" in t and t["risco"] not in RISCOS:
        erros.append(f"{id_}: risco precisa ser nenhum, baixo ou alto")
    if "pontos" in t and (not isinstance(t["pontos"], int) or isinstance(t["pontos"], bool) or t["pontos"] < 1):
        erros.append(f"{id_}: falta pontos (inteiro de 1 para cima)")
    if "mudou_em" in t and not (_texto(t["mudou_em"]) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", t["mudou_em"])):
        erros.append(f"{id_}: falta mudou_em (data AAAA-MM-DD)")
    for campo in ("licoes", "skills", "exemplos"):
        if campo in t and not _lista_de_texto(t[campo]):
            erros.append(f"{id_}: falta {campo} (lista de texto)")
    if "testes" in t:
        if not isinstance(t["testes"], dict):
            erros.append(f"{id_}: falta testes.unidade e testes.tela")
        else:
            erros += [f"{id_}: falta testes.{c}" for c in ("unidade", "tela") if not _texto(t["testes"].get(c))]
    if "reconhecer" in t:
        r = t["reconhecer"] if isinstance(t["reconhecer"], dict) else {}
        texto = r.get("texto") if isinstance(r.get("texto"), dict) else {}
        erros += [f"{id_}: falta reconhecer.texto.{i}" for i in IDIOMAS if not _texto(texto.get(i))]
        erros += [f"{id_}: falta reconhecer.{c} (lista de texto)" for c in CRITERIOS if not _lista_de_texto(r.get(c))]
        if all(_lista_de_texto(r.get(c)) for c in CRITERIOS) and not any(r[c] for c in CRITERIOS):
            erros.append(f"{id_}: reconhecer sem critério (papel, especialistas ou caminhos)")
        if _lista_de_texto(r.get("papel")):
            erros += [f"{id_}: reconhecer.papel com papel desconhecido: {p}" for p in r["papel"] if p not in PAPEIS]
        for rx in r.get("caminhos") if _lista_de_texto(r.get("caminhos")) else []:
            try:
                re.compile(rx)
            except re.error:
                erros.append(f"{id_}: reconhecer.caminhos com regex inválido: {rx!r}")
    return erros


def valida(tabela):
    """Lista de erros; vazia quando a tabela está certa. Cada erro diz o tipo e o campo que falta."""
    if not isinstance(tabela, dict) or not isinstance(tabela.get("tipos"), list):
        return ["tabela sem a lista 'tipos'"]
    erros, ids = [], []
    for t in tabela["tipos"]:
        if not isinstance(t, dict):
            erros.append("tipo que não é um objeto")
            continue
        id_ = t["id"] if _texto(t.get("id")) else "(sem id)"
        erros += [f"{id_}: falta {c}" for c in CAMPOS if c not in t]
        if _texto(t.get("id")):
            ids.append(t["id"])
        erros += _erros_do_tipo(t, id_)
    erros += [f"id repetido: {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    return erros


def classifica(tabela, nivel, papeis, especialista, arquivos):
    """O id do primeiro tipo do `nivel` em que todo critério preenchido casa; None se nenhum casa."""
    if nivel == "tarefa":
        arquivos = [a for a in arquivos if not grupo.e_de_teste(a)]
    for t in tabela.get("tipos", []):
        if t.get("nivel") != nivel:
            continue
        r = t["reconhecer"]
        criterios = []
        if r["papel"]:
            criterios.append(bool(set(r["papel"]) & set(papeis)))
        if r["especialistas"]:
            criterios.append(especialista in r["especialistas"])
        if r["caminhos"]:
            criterios.append(any(re.search(rx, a) for rx in r["caminhos"] for a in arquivos))
        if criterios and all(criterios):
            return t["id"]
    return None


def arquivos_da_spec(texto):
    """touches_paths e creates_paths do frontmatter, como caminhos relativos. Spec sem frontmatter dá []."""
    dados, erro = forma.frontmatter_de(texto)
    if erro or not dados:
        return []
    arquivos = []
    for chave in ("touches_paths", "creates_paths"):
        valor = dados.get(chave)
        if isinstance(valor, list):
            arquivos += [c[2:] if c.startswith("./") else c for c in map(str, valor) if c.strip()]
    return arquivos


def tipo_da_folha(texto, agentes, tabela=None):
    """Tipo da etapa (a folha) pela spec e pelos agentes do medidor. Nunca levanta: falha dá None e um AVISO."""
    try:
        tab = carregar() if tabela is None else tabela
        worker = next((a.get("especialista") for a in agentes if a.get("papel") == "worker"), None)
        return classifica(tab, "etapa", [a.get("papel") for a in agentes], worker, arquivos_da_spec(texto))
    except Exception as erro:  # a tabela não pode derrubar o fim da folha: sem tipo, com aviso
        print(f"AVISO: tipo da etapa não classificado ({erro}): gravado sem tipo", file=sys.stderr)
        return None


def _spec_do_repo(repo, task_id):
    if not isinstance(task_id, str) or not task_id or "/" in task_id:
        return None
    for pasta in ("cvg/tasks", "tasks"):
        caminho = Path(repo) / pasta / f"{task_id}.md"
        if caminho.is_file():
            return caminho.read_text(encoding="utf-8", errors="replace")
    return None


def conta(repo, tabela):
    """Conta as etapas (linhas do runs.jsonl) e as tarefas (task_id) sem tipo; o que não casa conta como sem tipo."""
    ids = {t["id"] for t in tabela["tipos"]}
    ledger = Path(repo) / "factory/runs.jsonl"
    etapas, tarefas = collections.Counter(), collections.Counter()
    sem_spec = ilegiveis = 0
    por_tarefa = {}  # task_id -> (arquivos, agentes) somados das etapas
    for linha in ledger.read_text(encoding="utf-8", errors="replace").splitlines():
        if not linha.strip():
            continue
        try:
            r = json.loads(linha)
        except ValueError:
            ilegiveis += 1
            continue
        if not isinstance(r, dict):
            ilegiveis += 1
            continue
        texto = _spec_do_repo(repo, r.get("task_id"))
        sem_spec += texto is None
        agentes = r.get("agentes") if isinstance(r.get("agentes"), list) else []
        arquivos = arquivos_da_spec(texto or "")
        tipo = r["tipo"] if isinstance(r.get("tipo"), str) and r["tipo"] in ids else classifica(
            tabela, "etapa", [a.get("papel") for a in agentes if isinstance(a, dict)],
            next((a.get("especialista") for a in agentes if isinstance(a, dict) and a.get("papel") == "worker"), None),
            arquivos)
        etapas[tipo or "sem tipo"] += 1
        arq_t, ag_t = por_tarefa.setdefault(r.get("task_id") or r.get("task") or "?", ([], []))
        arq_t += arquivos
        ag_t += agentes
    for ident, (arquivos, agentes) in por_tarefa.items():
        papeis = [a.get("papel") for a in agentes if isinstance(a, dict)]
        worker = next((a.get("especialista") for a in agentes if isinstance(a, dict) and a.get("papel") == "worker"), None)
        tarefas[classifica(tabela, "tarefa", papeis, worker, arquivos) or "sem tipo"] += 1
    return etapas, tarefas, sem_spec, ilegiveis


def main(argv):
    p = argparse.ArgumentParser(description="Tipos de etapa e de tarefa (T-315)")
    sub = p.add_subparsers(dest="comando", required=True)
    v = sub.add_parser("valida", help="confere a tabela de tipos")
    v.add_argument("tabela", nargs="?", default=str(TABELA))
    c = sub.add_parser("conta", help="conta as linhas do runs.jsonl sem tipo")
    c.add_argument("repo")
    c.add_argument("--tabela", default=str(TABELA))
    a = p.parse_args(argv)
    try:
        tabela = carregar(a.tabela)
    except (OSError, ValueError) as erro:
        print(f"FALHA: tabela ilegível ({erro})")
        return 1
    erros = valida(tabela)
    if a.comando == "valida":
        for e in erros:
            print("FALHA:", e)
        print("TABELA=" + ("FALHOU" if erros else "OK"))
        return 1 if erros else 0
    if erros:
        for e in erros:
            print("FALHA:", e)
        print("TABELA=FALHOU")
        return 1
    etapas, tarefas, sem_spec, ilegiveis = conta(a.repo, tabela)
    print("TABELA=OK")
    print(f"ETAPAS={sum(etapas.values())} SEM_TIPO={etapas['sem tipo']} SEM_SPEC={sem_spec} ILEGIVEIS={ilegiveis}")
    print(f"TAREFAS={sum(tarefas.values())} SEM_TIPO={tarefas['sem tipo']}")
    for nome, cont in (("ETAPA", etapas), ("TAREFA", tarefas)):
        for tipo, n in sorted(cont.items()):
            print(f"{nome} {tipo}={n}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
