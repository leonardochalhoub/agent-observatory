#!/usr/bin/env python3
"""Conferência que não repete o teste que já passou (T-20261224-conferir-uma-vez).

  unidade <arquivo>...        os arquivos de unidade (vitest) que precisam rodar de novo
  tipos                       'passou' ou 'roda' (npm run typecheck)
  telas <arquivo>... [-g G]   os specs de Playwright que precisam rodar de novo
                              (aceita --grep-invert R, --workers N, --reporter R, --fully-parallel, -x;
                              qualquer outro erro de argumento devolve tudo com saída 0)

Caminhos relativos à raiz do repositório. Reaproveita só o que o registro
(<git-common-dir>/folha/ja-passou/<commit>.json: commit, node, rodou) mostra que passou, no mesmo código,
com o mesmo node, árvore limpa e package-lock.json igual. O registro só é gravado pelo aceite (folha.py,
depois do taskspec accept) com os comandos que o registrador viu passar (rc 0).
Erro em qualquer passo devolve tudo para rodar, com saída 0: na dúvida, roda.
"""
import argparse, json, os, posixpath, re, subprocess, sys
from pathlib import Path

EXCLUIDOS = ("factory/runs.jsonl", "cvg")  # não contam como mudança (B-3)
LOCK = "package-lock.json"
VARREDURA = {"static", "idioma", "idioma-principal", "docs"}  # B-8: varrem o repositório, saem só sem mudança
TIPOS = ["npm", "run", "typecheck"]
EXTENSOES = ("", ".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", "/index.ts", "/index.tsx", "/index.js")
IMPORTA = re.compile(r"""\b(?:from|import|require)\s*\(?\s*['"]([^'"\n]+)['"]""")


def git(*args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, check=True, text=True, capture_output=True).stdout


def sem_excluidos():
    return [f":!{e}" for e in EXCLUIDOS]


def versao_node(raiz):
    return subprocess.run(["node", "-v"], cwd=raiz, check=True, text=True, capture_output=True).stdout.strip()


def pasta_do_registro(raiz):
    return Path(raiz, git("rev-parse", "--git-common-dir", cwd=raiz).strip()) / "folha" / "ja-passou"


def registro_mais_novo(raiz):
    """(commit, registro) do commit mais novo que é ancestral do HEAD e tem registro; None se não há."""
    pasta = pasta_do_registro(raiz)
    for commit in git("rev-list", "HEAD", cwd=raiz).split():
        arq = pasta / f"{commit}.json"
        if arq.is_file():
            return commit, json.loads(arq.read_text())
    return None


def base_de(raiz):
    """(rodou, mudados) do que pode ser reaproveitado. None = roda tudo: sem registro, árvore suja,
    node diferente ou package-lock.json mudado."""
    achado = registro_mais_novo(raiz)
    if achado is None:
        return None
    commit, reg = achado
    if git("status", "--porcelain", "--untracked-files=all", "--", ".", *sem_excluidos(), cwd=raiz).strip():
        return None
    if versao_node(raiz) != reg["node"]:
        return None
    mudados = set(git("diff", "--name-only", commit, "HEAD", "--", ".", *sem_excluidos(), cwd=raiz).split())
    if LOCK in mudados:
        return None
    return reg["rodou"], mudados


def candidatos(de, especificador):
    """Os arquivos do repositório que um import de `de` pode carregar. Pacote de npm não é arquivo daqui."""
    if especificador.startswith("@/"):
        base = "src/" + especificador[2:]
    elif especificador.startswith("."):
        base = posixpath.normpath(posixpath.join(posixpath.dirname(de), especificador))
    else:
        return []
    return [b + e for b in {base, os.path.splitext(base)[0]} for e in EXTENSOES]


def citado(texto, mudados):
    """O texto cita pelo nome um src/ mudado (caminho sem extensão, ou o alias @/)."""
    for m in mudados:
        if m.startswith("src/"):
            sem = os.path.splitext(m)[0]
            if sem in texto or "@/" + sem[len("src/"):] in texto:
                return True
    return False


def afetado(arquivo, mudados, raiz):
    """Roda de novo se o próprio arquivo mudou, se o fecho de imports dele chega num mudado ou se ele cita
    um src/ mudado pelo nome. Sem mudança nenhuma, nada é afetado."""
    if not mudados:
        return False
    if arquivo in mudados or not (raiz / arquivo).is_file():
        return True
    if citado((raiz / arquivo).read_text(errors="replace"), mudados):
        return True
    visto, pilha = {arquivo}, [arquivo]
    while pilha:
        atual = pilha.pop()
        if not (raiz / atual).is_file():
            continue
        for especificador in IMPORTA.findall((raiz / atual).read_text(errors="replace")):
            for alvo in candidatos(atual, especificador):
                if alvo in mudados:
                    return True
                if alvo not in visto and (raiz / alvo).is_file():
                    visto.add(alvo)
                    pilha.append(alvo)
    return False


def cobertos_unidade(rodou):
    """Arquivos que um `npx vitest run` sem opções já rodou e passou."""
    cobertos = set()
    for argv in rodou:
        if argv[:3] == ["npx", "vitest", "run"] and not any(t.startswith("-") for t in argv[3:]):
            cobertos.update(argv[3:])
    return cobertos


SEM_EFEITO = ("--fully-parallel", "-x")  # não mudam o que é testado (B-1)
SEM_EFEITO_COM_VALOR = ("--workers", "--reporter")  # idem, aceitos como --workers=N ou --workers N


def cobertos_telas(rodou):
    """(arquivo, -g) que um `npx playwright test` já rodou e passou, sem opções que mudam o teste (B-2).
    -g None = arquivo inteiro."""
    cobertos = []
    for argv in rodou:
        if argv[:3] != ["npx", "playwright", "test"]:
            continue
        arquivos, grep, ok, resto, i = [], None, True, argv[3:], 0
        while i < len(resto):
            if resto[i] in ("-g", "--grep") and i + 1 < len(resto):
                grep, i = resto[i + 1], i + 2
            elif resto[i] in SEM_EFEITO:
                i += 1
            elif any(resto[i].startswith(o + "=") for o in SEM_EFEITO_COM_VALOR):
                i += 1
            elif resto[i] in SEM_EFEITO_COM_VALOR and i + 1 < len(resto):
                i += 2
            elif resto[i].startswith("-"):
                ok = False
                break
            else:
                arquivos.append(resto[i])
                i += 1
        if ok:
            cobertos += [(f, grep) for f in arquivos]
    return cobertos


def coberto_tela(arquivo, grep, cobertos):
    """Registro sem -g cobre o arquivo todo; com -g cobre só o mesmo valor."""
    return any(cf == arquivo and (cg is None or cg == grep) for cf, cg in cobertos)


def linha_tela(arquivo, grep):
    return arquivo if grep is None else f"{arquivo} -g {grep}"


def varre(arquivo):
    """Um dos testes que varrem o repositório (tests/unit/static, idioma, idioma-principal, docs)."""
    return arquivo.startswith("tests/") and any(p.split(".")[0] in VARREDURA for p in arquivo.split("/")[1:])


def unidade(a, raiz):
    base = base_de(raiz)
    if base is None:
        return a.arquivos
    rodou, mudados = base
    if any(not m.endswith((".ts", ".tsx")) for m in mudados):  # B-8: config, json, css, documento roda tudo
        return a.arquivos
    cobertos = cobertos_unidade(rodou)
    return [f for f in a.arquivos if f not in cobertos or (mudados and varre(f)) or afetado(f, mudados, raiz)]


def tipos(_a, raiz):
    base = base_de(raiz)
    if base is None:
        return ["roda"]
    rodou, mudados = base
    return ["passou" if not mudados and TIPOS in rodou else "roda"]


def telas(a, raiz):
    base = base_de(raiz)
    if base is not None and any(not m.startswith("tests/") for m in base[1]):  # B-6: fora de tests/ derruba o Playwright
        base = None
    cobertos = cobertos_telas(base[0]) if base is not None else []
    return [linha_tela(f, a.grep) for f in a.arquivos
            if base is None or not coberto_tela(f, a.grep, cobertos) or afetado(f, base[1], raiz)]


def tudo(a):
    """Erro aqui: tudo roda (B-4)."""
    if a.cmd == "tipos":
        return ["roda"]
    if a.cmd == "unidade":
        return a.arquivos
    return [linha_tela(f, a.grep) for f in a.arquivos]


OPCOES_TELAS_COM_VALOR = ("-g", "--grep", "--grep-invert", *SEM_EFEITO_COM_VALOR)


def arquivos_de_telas(argv):
    """Os arquivos pedidos em `telas`, lidos sem o argparse: só para o erro de argumento (B-1)."""
    arquivos, pula = [], False
    for tok in argv[1:]:
        if pula:
            pula = False
        elif tok in OPCOES_TELAS_COM_VALOR:
            pula = True
        elif not tok.startswith("-"):
            arquivos.append(tok)
    return arquivos


def grava_registro(raiz, commit, rodou_arq):
    """Grava o registro do aceite. Só o folha.py chama, depois do taskspec accept passar."""
    arq = Path(rodou_arq)
    rodou = [json.loads(linha)["argv"] for linha in arq.read_text().splitlines() if linha.strip()] if arq.is_file() else []
    pasta = pasta_do_registro(raiz)
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / f"{commit}.json").write_text(json.dumps({"commit": commit, "node": versao_node(raiz), "rodou": rodou}))


def parser():
    p = argparse.ArgumentParser(description="Conferência que não repete o teste que já passou.")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("unidade").add_argument("arquivos", nargs="+")
    sub.add_parser("tipos")
    t = sub.add_parser("telas")
    t.add_argument("arquivos", nargs="+")
    t.add_argument("-g", "--grep", default=None)
    # B-1: só restringem ou não mudam o teste, então não entram na conta da cobertura (o registro decide).
    # Upgrade: se um dia a linha de saída precisar levar --grep-invert, ela entra aqui.
    t.add_argument("--grep-invert", default=None)
    t.add_argument("--workers", default=None)
    t.add_argument("--reporter", default=None)
    t.add_argument("--fully-parallel", action="store_true")
    t.add_argument("-x", action="store_true")
    return p


def main(argv=None):
    argv = sys.argv[1:] if argv is None else list(argv)
    try:
        a = parser().parse_args(argv)
    except SystemExit as e:  # argparse sai 2 no erro de argumento; só `telas` devolve tudo (B-1)
        if e.code != 2 or argv[:1] != ["telas"]:
            raise
        saida = [linha_tela(f, None) for f in arquivos_de_telas(argv)]
    else:
        try:
            raiz = Path(git("rev-parse", "--show-toplevel", cwd=Path.cwd()).strip())
            saida = {"unidade": unidade, "tipos": tipos, "telas": telas}[a.cmd](a, raiz)
        except Exception as e:  # na dúvida, roda: erro aqui devolve tudo com saída 0
            print(f"ja_passou: {e}", file=sys.stderr)
            saida = tudo(a)
    for linha in saida:
        print(linha)
    return 0


if __name__ == "__main__":
    sys.exit(main())
