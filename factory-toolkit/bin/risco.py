#!/usr/bin/env python3
"""Risco de uma entrega, pelos arquivos que muda (regra do dono, 22/12/2026: "Só quando houver risco").

  --diff <base> [--ate <commit>]   o que o commit (HEAD por padrão) mudou desde que saiu da base
  --spec <spec>                    o que a spec diz que vai mudar (touches_paths e creates_paths), antes do código

Sai em JSON: nivel ("alto", "médio" ou "baixo"), chama_dono, motivos [{motivo, arquivos}] e codigo (quantos arquivos de código).
Só biblioteca padrão. Nenhum modelo é chamado e nada usa a rede.
"""
import argparse, fnmatch, json, re, subprocess, sys, unicodedata
from pathlib import Path, PurePosixPath

MOTOR = "motor da Factory"
MOTIVOS = ("banco", "login e permissão", "dinheiro e preço", "credencial", "apaga dado", MOTOR)  # ordem da saída
PASTAS_MOTOR = ("bin", ".agents", "evaluator", "ferramentas")  # só no repositório da própria Factory
PASTAS_NAO_CODIGO = {"test", "tests", "e2e", "__tests__", "eval", "evals", "fixtures", "doc", "docs", "cvg", "spec", "specs",
                     "factory", "lessons", "licoes"}
EXT_NAO_CODIGO = {".md", ".jsonl", ".snap", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico", ".bmp"}
EXT_LOGIN = {".ts", ".tsx", ".js", ".jsx", ".py"}
EXT_ESQUEMA = {".ts", ".js", ".mjs", ".py", ".prisma"}
# nomes em minúsculas e sem acento; "author" não é login, "authorize" e "authorise" são (authori[sz])
LOGIN_CAMINHO = re.compile(r"(auth|login|signin|middleware|rls|permiss[a-z]*)([._-]|$)")
LOGIN_NOME = re.compile(r"auth(?!or)|authori[sz]|login|signin|permiss")
DINHEIRO = re.compile(r"price|payment|pagamento|stripe|checkout|fatura|lancamento|preco(s)?(?![a-z])")  # preço só no fim da palavra
CREDENCIAL = re.compile(r"secret|credencia|gitleaks")
APAGA = [re.compile(p, re.I) for p in (r"drop\s+(table|column|schema|database)\b", r"truncate\s+table\b", r"delete\s+from\b")]
APAGA_SQL = re.compile(r"^\s*truncate\b", re.I)  # num .sql, a linha que começa com truncate


def _norm(s):
    """Minúsculas e sem acento: 'Preço' e 'preco' são o mesmo nome para a regra."""
    s = unicodedata.normalize("NFKD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def e_codigo(arquivo):
    """Teste, texto, imagem, registro e pastas de spec ou de fixture não são código."""
    p = PurePosixPath(arquivo)
    nome = _norm(p.name)
    if any(_norm(x) in PASTAS_NAO_CODIGO for x in p.parts[:-1]) or p.suffix.lower() in EXT_NAO_CODIGO:
        return False
    return not any(fnmatch.fnmatch(nome, g) for g in ("test_*", "*.test.*", "*.spec.*"))


def _motivos(arquivo, linhas, da_factory):
    """Motivos de risco de um arquivo de código, na ordem de MOTIVOS. linhas: as linhas acrescentadas nele."""
    p = PurePosixPath(arquivo)
    pastas = [_norm(x) for x in p.parts[:-1]]
    nome = _norm(p.name)
    stem, ext = PurePosixPath(nome).stem, PurePosixPath(nome).suffix
    out = []
    if any(x in ("migration", "migrations") for x in pastas) or ext == ".sql" or (stem in ("db", "database", "schema") and ext in EXT_ESQUEMA):
        out.append("banco")
    if any(LOGIN_CAMINHO.match(x) for x in [*pastas, nome]) or (ext in EXT_LOGIN and LOGIN_NOME.search(nome)):
        out.append("login e permissão")
    if DINHEIRO.search(_norm(arquivo)):
        out.append("dinheiro e preço")
    if nome.startswith(".env") or CREDENCIAL.search(nome):
        out.append("credencial")
    regras = [*APAGA, *([APAGA_SQL] if ext == ".sql" else [])]
    if any(r.search(linha) for linha in linhas for r in regras):
        out.append("apaga dado")
    if da_factory and len(p.parts) > 1 and _norm(p.parts[0]) in PASTAS_MOTOR:
        out.append(MOTOR)
    return out


def classifica(arquivos, novas=None, da_factory=False):
    """Risco de um conjunto de arquivos. novas: {arquivo: [linhas acrescentadas]}; da_factory: repositório da Factory."""
    novas = novas or {}
    codigo = sorted({a for a in arquivos if e_codigo(a)})
    por_motivo = {m: [] for m in MOTIVOS}
    for arquivo in codigo:
        for m in _motivos(arquivo, novas.get(arquivo, []), da_factory):
            por_motivo[m].append(arquivo)
    motivos = [{"motivo": m, "arquivos": fs} for m, fs in por_motivo.items() if fs]
    if motivos:
        nivel = "alto"
    else:
        nivel = "médio" if len(codigo) > 5 else "baixo"
    return {"nivel": nivel, "chama_dono": any(m["motivo"] != MOTOR for m in motivos), "motivos": motivos, "codigo": len(codigo)}


def _linhas_novas(patch):
    """{arquivo: [linhas acrescentadas]} de um diff com --unified=0: '+' depois de um '@@'; o '+++ b/…' diz o arquivo."""
    novas, arquivo, no_trecho = {}, None, False
    for linha in patch.split("\n"):
        if linha.startswith("diff --git "):
            arquivo, no_trecho = None, False
        elif not no_trecho and linha.startswith("+++ "):
            arquivo = linha[6:] if linha.startswith("+++ b/") else None  # /dev/null: arquivo apagado, sem linha nova
        elif linha.startswith("@@"):
            no_trecho = True
        elif no_trecho and linha.startswith("+") and arquivo:
            novas.setdefault(arquivo, []).append(linha[1:])
    return novas


def _git(raiz, *args):
    r = subprocess.run(["git", *args], cwd=raiz, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"FALHA: git {args[0]}: {' '.join(r.stderr.split())}")
    return r.stdout


def _commit(raiz, rev):
    r = subprocess.run(["git", "rev-parse", "--verify", "--quiet", f"{rev}^{{commit}}"], cwd=raiz, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"FALHA: '{rev}' não é um commit deste repositório")
    return r.stdout.strip()


def do_diff(raiz, base, ate="HEAD"):
    """Risco do que `ate` mudou desde que saiu de `base`: o que a base andou depois não conta."""
    base, ate = _commit(raiz, base), _commit(raiz, ate)
    m = subprocess.run(["git", "merge-base", base, ate], cwd=raiz, capture_output=True, text=True)
    if m.returncode:
        sys.exit(f"FALHA: '{base}' e '{ate}' não têm ancestral comum")
    origem = m.stdout.strip()
    diff = ["diff", "--no-color", "--no-ext-diff", "--no-renames", "--src-prefix=a/", "--dst-prefix=b/"]
    arquivos = [n for n in _git(raiz, *diff, "--name-only", "-z", origem, ate).split("\0") if n]
    novas = _linhas_novas(_git(raiz, *diff, "--unified=0", origem, ate))
    da_factory = subprocess.run(["git", "cat-file", "-e", f"{ate}:bin/folha.py"], cwd=raiz, capture_output=True).returncode == 0
    return classifica(arquivos, novas, da_factory)


def da_spec(raiz, frontmatter):
    """Risco do que a spec diz que vai mudar, antes do código: touches_paths e creates_paths."""
    frontmatter = frontmatter or {}
    arquivos = []
    for chave in ("touches_paths", "creates_paths"):
        valor = frontmatter.get(chave)
        if isinstance(valor, list):  # lista malformada não conta: a spec ainda assim se lê
            arquivos += [str(x) for x in valor]
    return classifica(arquivos, None, (Path(raiz) / "bin/folha.py").exists())


def _raiz():
    r = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True)
    if r.returncode:
        sys.exit("FALHA: não é um repositório git (rode dentro dele)")
    return r.stdout.strip()


def main(argv=None):
    p = argparse.ArgumentParser(description="Risco de uma entrega, pelos arquivos que muda")
    grupo = p.add_mutually_exclusive_group(required=True)
    grupo.add_argument("--diff", metavar="BASE", help="o que o commit (--ate) mudou desde que saiu da base")
    grupo.add_argument("--spec", metavar="SPEC", help="o que a spec diz que vai mudar, antes do código")
    p.add_argument("--ate", default="HEAD", help="commit do diff (padrão: HEAD)")
    a = p.parse_args(argv)
    raiz = _raiz()
    if a.diff is not None:
        r = do_diff(raiz, a.diff, a.ate)
    else:
        from folha import frontmatter_de  # import tardio: o folha.py importa este arquivo no topo
        try:
            texto = Path(a.spec).read_text()
        except OSError as e:
            sys.exit(f"FALHA: spec '{a.spec}' não se lê: {e.strerror}")
        dados, erro = frontmatter_de(texto)
        if dados is None:
            sys.exit(f"FALHA: spec '{a.spec}': {erro}")
        r = da_spec(raiz, dados)
    print(json.dumps(r, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
