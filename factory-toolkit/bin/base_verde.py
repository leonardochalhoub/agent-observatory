"""T-20261225-base-verde: teste que já falha na base não é assinado (`folha.py testes` chama conferir()).

Roda cada arquivo de `tests.paths` que existe. Vermelho fora de `## Vermelho na base` é erro (recusa).
O que não dá para rodar (tipo sem corredor, sem node_modules, build que falha, tempo esgotado, programa
ausente, import que não carrega) é aviso: não recusa, e diz que não foi conferido.
"""

import json
import os
import re
import subprocess
from pathlib import Path

from forma import caminho_relativo, frontmatter_de, secao

TESTE_PY = re.compile(r"test_.*\.py$")
TESTE_TS = re.compile(r".*\.(spec|test)\.tsx?$")
SEM_TESTES = 5  # unittest: código 5 = nenhum teste coletado; não é falha
PODA = {"node_modules", ".git"}  # pastas que a varredura de pasta declarada não entra


def teto():
    """Segundos por comando: FABRICA_BASE_TETO_S, senão 600 (B-4). Lido a cada chamada."""
    try:
        return float(os.environ.get("FABRICA_BASE_TETO_S") or 600)
    except ValueError:
        return 600.0


def e_teste(nome):
    return bool(TESTE_PY.match(nome) or nome.endswith(".sh") or TESTE_TS.match(nome))


def testes_na_pasta(pasta):
    # os.walk poda node_modules; rglob entraria nele
    for atual, pastas, arquivos in os.walk(pasta):
        pastas[:] = [p for p in pastas if p not in PODA]
        for nome in sorted(arquivos):
            if e_teste(nome):
                yield Path(atual, nome)


def alvos(paths, raiz):
    """[(caminho relativo, arquivo)] que existem. Pasta vale os testes dentro; caminho inexistente é pulado."""
    achados = {}
    for p in paths:
        c = caminho_relativo(p)  # folha.problemas_de_teste já recusou o que não é caminho
        if c is None:
            continue
        arq = raiz / c[0]
        if arq.is_dir():
            cands = list(testes_na_pasta(arq))
        elif arq.is_file():
            cands = [arq]  # declarado e existente: o tipo é decidido em comando_de
        else:
            continue
        for f in cands:
            achados.setdefault(f.relative_to(raiz).as_posix(), f)
    return list(achados.items())


def comando_de(rel, arq, raiz):
    """(comando, pasta, motivo): motivo preenchido quando o tipo não tem corredor ou falta node_modules."""
    nome = arq.name
    if TESTE_PY.match(nome):
        return ["python3", "-m", "unittest", arq.stem], arq.parent, None
    if nome.endswith(".sh"):
        return ["bash", rel], raiz, None  # da raiz, como o repositório roda: `bash tests/ola.sh` (B-1)
    if TESTE_TS.match(nome):
        if not (raiz / "node_modules").is_dir():
            return None, None, "sem node_modules na raiz"
        if "e2e" in arq.relative_to(raiz).parts[:-1]:
            return ["npx", "--no-install", "playwright", "test", rel], raiz, None
        return ["npx", "--no-install", "vitest", "run", rel], raiz, None
    return None, None, "tipo sem corredor (só test_*.py, *.sh e *.spec/test.ts|tsx)"


def executa(cmd, cwd):
    """(código, saída), ou (None, motivo) quando não dá para rodar: sem o programa ou tempo esgotado."""
    limite = teto()
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, errors="replace", timeout=limite)
    except subprocess.TimeoutExpired:
        return None, f"tempo esgotado ({limite:.0f} s)"
    except OSError as e:
        return None, f"{cmd[0]} não roda ({e.strerror or type(e).__name__})"
    return r.returncode, r.stdout + r.stderr


def cauda(saida, n=8):
    return " | ".join([l.strip() for l in saida.splitlines() if l.strip()][-n:])


def importa_quebrado(saida):
    """Vermelho por import (ModuleNotFoundError ou ImportError no início de uma linha) e nenhuma linha com
    AssertionError: o teste nem chegou a rodar (B-2). Com AssertionError em qualquer linha, continua vermelho."""
    linhas = saida.splitlines()
    return (any(re.match(r"(ModuleNotFoundError|ImportError)\b", l) for l in linhas)
            and not any("AssertionError" in l for l in linhas))


def citado(rel, texto):
    """rel aparece como caminho inteiro (não como prefixo de outro nome)."""
    return re.search(rf"(?<![\w./-]){re.escape(rel)}(?![\w/-]|\.\w)", texto) is not None


def build_ok(raiz, avisos):
    """`npm run build` uma vez, se o package.json tem o script. Falhou ou não rodou: False (os e2e viram aviso)."""
    try:
        tem_build = "build" in (json.loads((raiz / "package.json").read_text()).get("scripts") or {})
    except FileNotFoundError:
        return True
    except (OSError, ValueError, AttributeError, TypeError) as e:
        avisos.append(f"package.json não lido ({type(e).__name__}): build não conferido, e2e não conferidos")
        return False
    if not tem_build:
        return True
    codigo, saida = executa(["npm", "run", "build"], raiz)
    if codigo == 0:
        return True
    motivo = saida if codigo is None else f"código {codigo}: {cauda(saida)}"
    avisos.append(f"npm run build não roda ({motivo}): e2e não conferidos")
    return False


def conferir(texto_do_spec, raiz):
    """(erros, avisos) dos testes de tests.paths que existem em raiz. Erro = vermelho na base sem citação em
    '## Vermelho na base'. Aviso = não conferido (não recusa). A estrutura de `tests:` é de folha.problemas_de_teste."""
    raiz = Path(raiz)
    dados, erro = frontmatter_de(texto_do_spec)
    tests = None if erro else dados.get("tests")
    if not isinstance(tests, dict) or not isinstance(tests.get("paths"), list):
        return [], []  # tests.na ou estrutura inválida: nada a rodar aqui
    vermelho = secao(texto_do_spec, "Vermelho na base")
    erros, avisos, estado = [], [], {}
    for rel, arq in alvos(tests["paths"], raiz):
        cmd, cwd, motivo = comando_de(rel, arq, raiz)
        if motivo:
            avisos.append(f"{rel} não foi conferido: {motivo}")
            continue
        if "playwright" in cmd:  # e2e: o build da app vem antes do primeiro
            if "pronto" not in estado:
                estado["pronto"] = build_ok(raiz, avisos)
            if not estado["pronto"]:
                avisos.append(f"{rel} não foi conferido: build falhou ou não rodou")
                continue
        codigo, saida = executa(cmd, cwd)
        if codigo is None:
            avisos.append(f"{rel} não foi conferido: {saida}")
        elif codigo == SEM_TESTES and cmd[0] == "python3":
            avisos.append(f"{rel}: nenhum teste coletado (código {SEM_TESTES}), não conta como falha")
        elif codigo != 0 and cmd[0] == "python3" and importa_quebrado(saida):
            avisos.append(f"{rel} não foi conferido: import quebrado ({cauda(saida)})")
        elif codigo != 0:
            if citado(rel, vermelho):
                avisos.append(f"{rel} falha na base, citado em ## Vermelho na base: não recusado")
            else:
                erros.append(f"{rel} já falha no código de hoje (código {codigo}): {cauda(saida)}. "
                             "Corrija, ou cite em ## Vermelho na base se é o defeito que a folha conserta")
    return erros, avisos
