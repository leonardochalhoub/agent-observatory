#!/usr/bin/env python3
"""Biblioteca de agentes: sync com versões, busca e carga. Só stdlib + git.

O conteúdo das fontes é dado não confiável: nunca é executado nem feito checkout.
"""
import difflib
import fnmatch
import hashlib
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

SEGREDO = re.compile(
    r"gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|\bsk-[A-Za-z0-9_-]{20,}"
    r"|AKIA[0-9A-Z]{16}|-----BEGIN .*PRIVATE KEY"
    r"|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}"
)
URL = re.compile(r"[a-z][a-z0-9+.-]*://[^\s)>\]\"'`]+", re.I)
COMANDO = re.compile(r"\bcurl\b|\bwget\b|\brm -rf\b|\bsudo\b|\|\s*sh\b")
MENCAO = re.compile(r"\.env\b|id_rsa|\.ssh\b|credentials|\.netrc|secrets", re.I)
GRAVE = re.compile(r"id_rsa|\.ssh/|\.netrc|\b(curl|wget)\b[^\n]*\|\s*(sudo\s+)?(ba)?sh\b")


def raiz_dados():
    padrao = Path(__file__).resolve().parent.parent / "agentes"
    return Path(os.environ.get("AGENTES_DIR") or padrao).resolve()


def raiz_cache():
    padrao = "~/.cache/fabrica-agentes/sync"
    return Path(os.environ.get("AGENTES_CACHE") or padrao).expanduser()


def rodar(*cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, **kw)
    if r.returncode:
        erro = r.stderr.decode(errors="replace").strip().splitlines()
        raise RuntimeError(erro[-1] if erro else f"{cmd[0]} saiu {r.returncode}")
    return r.stdout


def gravar(caminho, texto):
    dados = texto.encode()
    if caminho.is_file() and caminho.read_bytes() == dados:
        return
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_bytes(dados)


def ler(caminho):
    return caminho.read_bytes().decode() if caminho.is_file() else None


def em_json(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


# --- frontmatter -----------------------------------------------------------


def separar(texto):
    """(linhas do frontmatter ou None, corpo)."""
    m = re.match(r"---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", texto, re.S)
    if not m:
        return None, texto
    return m.group(1).splitlines(), texto[m.end() :]


def campo(linhas, chave):
    """(valor inline, linhas indentadas/lista abaixo) ou None."""
    for i, linha in enumerate(linhas or []):
        if linha.startswith(chave + ":"):
            bloco = []
            for seg in linhas[i + 1 :]:
                if seg.strip() and not seg.startswith((" ", "\t", "- ")):
                    break
                bloco.append(seg.strip())
            return linha[len(chave) + 1 :].strip(), bloco
    return None


def escalar(linhas, chave):
    c = campo(linhas, chave)
    if not c:
        return ""
    valor, bloco = c
    if valor[:1] in ("|", ">"):
        valor = ""
    return " ".join(x for x in [valor, *bloco] if x).strip().strip("\"'")


def ferramentas(linhas):
    c = campo(linhas, "tools")
    if not c:
        return None
    valor, bloco = c
    if any(x.startswith("- ") for x in bloco) and not valor:
        itens = [x[2:] for x in bloco if x.startswith("- ")]
    else:
        junto = " ".join([valor, *bloco]).strip().strip("[]")
        itens = re.split(r",(?![^()]*\))", junto)
    itens = [x.strip().strip("\"'") for x in itens]
    itens = [x for x in itens if x]
    if not itens and valor != "[]":
        return None
    return itens


def escreve(ferr):
    return ferr is None or any(
        f.split("(")[0] in ("Write", "Edit", "MultiEdit") for f in ferr
    )


def renomear(texto, nome):
    linhas, corpo = separar(texto)
    if linhas is None:
        return f"---\nname: {nome}\n---\n{texto}"
    for i, linha in enumerate(linhas):
        if linha.startswith("name:"):
            linhas[i] = f"name: {nome}"
            break
    else:
        linhas.insert(0, f"name: {nome}")
    return "---\n" + "\n".join(linhas) + "\n---\n" + corpo


def com_frontmatter(texto, nome):
    """Frontmatter mínimo; a descrição é a 1ª frase do 1º parágrafo sem título."""
    desc = ""
    for bloco in re.split(r"\n\s*\n", texto):
        util = [x for x in bloco.splitlines() if not x.lstrip().startswith("#")]
        desc = " ".join(" ".join(util).split())
        if desc:
            break
    frase = re.split(r"(?<=[.!?])\s", desc)[0]
    return f"---\nname: {nome}\ndescription: {frase}\n---\n{texto}"


def limpar(texto):
    texto = re.sub(r"\s+(do|da|no|na)\s+Aurora\b", "", texto)
    return re.sub(r"\bO Aurora\b|\bAurora\b", "o projeto", texto)


def kebab(nome):
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "agente"


def sha(texto):
    return hashlib.sha256(texto.encode()).hexdigest()


def chave_texto(texto):
    return sha(renomear(texto, ""))


# --- riscos ----------------------------------------------------------------


def _comandos(texto):
    achados, shell = set(), False
    for linha in texto.splitlines():
        s = linha.strip()
        if s.startswith(("```", "~~~")):
            lingua = s.lstrip("`~").strip().lower()
            shell = not shell and lingua.split(" ")[0] in ("bash", "sh", "shell")
            continue
        if s and (shell or COMANDO.search(s)):
            achados.add(s)
    return achados


def riscos(antigo, novo, ferr_antigas, ferr_novas):
    """Motivos para não ativar `novo` sem aprovação."""
    if antigo is None:
        return ["comando ou leitura de segredo grave"] if GRAVE.search(novo) else []
    motivos = []
    if ferr_antigas is not None:
        if ferr_novas is None:
            motivos.append("passou a ter todas as ferramentas")
        elif set(ferr_novas) - set(ferr_antigas):
            extra = sorted(set(ferr_novas) - set(ferr_antigas))
            motivos.append("ferramenta nova: " + ", ".join(extra))
    if set(URL.findall(novo)) - set(URL.findall(antigo)):
        motivos.append("URL nova")
    if _comandos(novo) - _comandos(antigo):
        motivos.append("comando novo")

    def mencoes(t):
        return {x.strip() for x in t.splitlines() if MENCAO.search(x)}

    if mencoes(novo) - mencoes(antigo):
        motivos.append("menção nova a segredo")
    return motivos


# --- fontes ----------------------------------------------------------------


def casa(caminho, padroes):
    def seg(partes, pad):
        if not pad:
            return not partes
        if pad[0] == "**":
            return any(seg(partes[i:], pad[1:]) for i in range(len(partes) + 1))
        return (
            bool(partes)
            and fnmatch.fnmatchcase(partes[0], pad[0])
            and seg(partes[1:], pad[1:])
        )

    return any(seg(caminho.split("/"), p.split("/")) for p in padroes)


def abrir_fonte(f):
    """(commit, {caminho: leitor de bytes}, blobs do histórico)."""
    if "pasta" in f:
        base = Path(f["pasta"]).expanduser().resolve()
        if not base.is_dir():
            raise RuntimeError(f"pasta inexistente: {base}")
        arquivos = {
            p.relative_to(base).as_posix(): p.read_bytes
            for p in sorted(base.rglob("*"))
            # link para fora da pasta não entra
            if p.is_file() and p.resolve().is_relative_to(base)
        }
        return "", arquivos, set()

    repo = raiz_cache() / f["id"]
    historico = f.get("historico", False)
    if historico and (repo / ".git/shallow").exists():
        shutil.rmtree(repo)
    if not (repo / ".git").is_dir():
        rodar("git", "init", "-q", str(repo))

    def git(*a):
        return rodar("git", "-C", str(repo), *a)

    url, ref = f["url"], f.get("ref") or "HEAD"
    if historico:
        git("fetch", "-q", "--prune", "--", url, "+refs/heads/*:refs/remotes/origin/*")
        git("fetch", "-q", "--", url, ref)
    else:
        git("fetch", "-q", "--depth", "1", "--", url, ref)
    commit = git("rev-parse", "FETCH_HEAD^{commit}").decode().strip()
    git("update-ref", "refs/fabrica/atual", commit)

    arquivos = {}
    for item in git("ls-tree", "-r", "-z", "--full-tree", commit).split(b"\0"):
        if not item:
            continue
        meta, caminho = item.split(b"\t", 1)
        modo, tipo, blob = meta.decode().split()
        if tipo == "blob" and modo != "120000":  # sem links simbólicos
            arquivos[caminho.decode(errors="replace")] = (
                lambda b=blob: git("cat-file", "blob", b)
            )
    blobs = set()
    if historico:
        log = git("log", "--all", "--raw", "--no-abbrev", "--format=").decode(
            errors="replace"
        )
        for linha in log.splitlines():
            if linha.startswith(":"):
                blobs.update(linha.split()[2:4])
    return commit, arquivos, blobs


def descobrir(cfg):
    d = cfg["descobrir"]
    saida = rodar(
        "gh", "repo", "list", d["dono"], "--limit", "200",
        "--json", "name,defaultBranchRef",
    )  # fmt: skip

    def norma(u):
        return u.lower().rstrip("/").removesuffix(".git")

    urls = {norma(f["url"]) for f in cfg["fontes"] if "url" in f}
    ids = {f["id"] for f in cfg["fontes"]}
    novas = []
    for r in sorted(json.loads(saida), key=lambda r: r["name"]):
        url = f"https://github.com/{d['dono']}/{r['name']}"
        ident = f"repo-{r['name']}"
        # repo vazio não tem branch padrão
        if norma(url) in urls or ident in ids or not (r.get("defaultBranchRef") or {}).get("name"):
            continue
        novas.append(
            {
                "id": ident,
                "url": url,
                "globs": d["globs"],
                "excluir": d.get("excluir", []),
                "licenca": d["licenca"],
            }
        )
    return novas


# --- biblioteca ------------------------------------------------------------


def ler_indice(base):
    texto = ler(base / "indice.jsonl") or ""
    entradas = [json.loads(x) for x in texto.split("\n") if x.strip()]
    return {e["nome"]: e for e in entradas}


def gravar_indice(base, indice):
    linhas = [json.dumps(indice[n], ensure_ascii=False) + "\n" for n in sorted(indice)]
    gravar(base / "indice.jsonl", "".join(linhas))


def ler_pendentes(base):
    saida = {}
    for p in sorted((base / "pendentes").glob("*.json")):
        saida[p.stem] = json.loads(p.read_text())
    return saida


def apagar_pendente(base, nome):
    for sufixo in (".md", ".json"):
        (base / "pendentes" / (nome + sufixo)).unlink(missing_ok=True)


def ativar(base, indice, entrada, texto):
    """Grava `texto` como ativo, guardando o anterior como _vN."""
    nome = entrada["nome"]
    destino = base / entrada["arquivo"]
    antigo = ler(destino)
    atual = indice.get(nome)
    versoes = list(atual["versoes"]) if atual else []
    if antigo is not None and antigo != texto:
        n = 1
        while (destino.parent / f"{nome}_v{n}.md").exists():
            n += 1
        gravar(destino.parent / f"{nome}_v{n}.md", antigo)
        versoes.append(f"{nome}_v{n}")
    gravar(destino, texto)
    indice[nome] = {**entrada, "versoes": versoes}


VARIAVEL = "${CLAUDE_PLUGIN_ROOT}"


def raiz_plugin(caminho):
    """Partes da pasta acima do último `agents`, ou None."""
    pastas = caminho.split("/")[:-1]
    if "agents" not in pastas:
        return None
    return pastas[: max(i for i, p in enumerate(pastas) if p == "agents")]


def montar(fonte, caminho, linhas, nome_original, override):
    partes = caminho.split("/")
    pai = partes[-2] if len(partes) > 1 else ""
    categoria = pai if pai and pai != "agents" else fonte["id"]
    desc = escalar(linhas, "description")
    desc = re.split(r"Use PROACTIVELY", desc, flags=re.I)[0].strip()
    frase = re.split(r"(?<=[.!?])\s", " ".join(desc.split()))[0][:160]
    aliases = []
    if fonte.get("alias_prefixo"):
        aliases.append(f"{fonte['alias_prefixo']}:{categoria}:{nome_original}")
    if fonte.get("alias_plugin") and "agents" in partes[1:-1]:
        i = max(i for i, p in enumerate(partes[:-1]) if p == "agents")
        if i:
            aliases.append(f"{partes[i - 1].removesuffix('-plugin')}:{nome_original}")
    return {
        "especialidade": override.get("especialidade") or frase,
        "categoria": categoria,
        "aliases": aliases,
    }


class Sync:
    def __init__(self, base):
        self.base = base
        self.indice = ler_indice(base)
        self.pendentes = ler_pendentes(base)
        self.nomes = json.loads(ler(base / "nomes.json") or "{}")
        self.chaves = {(e["fonte"], e["caminho"]): n for n, e in self.indice.items()}
        self.chaves_pend = {
            (p["entrada"]["fonte"], p["entrada"]["caminho"]): n
            for n, p in self.pendentes.items()
        }

    def entrada_de(self, nome):
        if nome in self.indice:
            return self.indice[nome]
        return self.pendentes[nome]["entrada"]

    def texto_de(self, nome):
        if nome in self.indice:
            return ler(self.base / self.indice[nome]["arquivo"])
        return ler(self.base / "pendentes" / f"{nome}.md")

    def todos(self):
        return list(dict.fromkeys([*self.indice, *self.pendentes]))

    def somar(self, nome, ref):
        e = self.entrada_de(nome)
        if ref not in e["tambem_em"]:
            e["tambem_em"].append(ref)
        if nome not in self.indice:
            gravar(
                self.base / "pendentes" / f"{nome}.json", em_json(self.pendentes[nome])
            )

    def agente(self, f, commit, caminho, dados, blobs):
        arquivo = caminho.rsplit("/", 1)[-1]
        if arquivo.lower() == "readme.md" or arquivo.endswith("CONTEXT.md"):
            return
        try:
            original = dados.decode("utf-8-sig").replace("\r\n", "\n")
        except UnicodeDecodeError:
            return
        linhas, _ = separar(original)
        if linhas is None and f.get("sem_frontmatter"):
            original = com_frontmatter(original, arquivo.rsplit(".", 1)[0])
            linhas, _ = separar(original)
        nome_fm = escalar(linhas, "name")
        em_skill = re.search(r"(^|/)skills/[^/]+/agents/", caminho)
        if not (nome_fm or escalar(linhas, "description") or em_skill):
            return
        ref = f"{f['id']}:{caminho}"
        if SEGREDO.search(original):
            print(f"RECUSADO {ref}")
            return

        override = self.nomes.get(ref, {})
        nome_original = nome_fm or arquivo.rsplit(".", 1)[0]
        texto = limpar(original)
        chave = (f["id"], caminho)
        nome = self.chaves.get(chave) or self.chaves_pend.get(chave)

        if nome is None:
            igual = chave_texto(texto)
            for outro in self.todos():
                atual = self.texto_de(outro)
                if atual is not None and chave_texto(atual) == igual:
                    self.somar(outro, ref)
                    return
            nome = kebab(override.get("nome") or nome_original)
            blob = hashlib.sha1(b"blob %d\0" % len(dados) + dados).hexdigest()
            if nome in self.todos() and blob in blobs.get(
                self.entrada_de(nome)["fonte"], ()
            ):
                self.somar(nome, ref)
                return
            if nome in self.todos():
                radical = nome = f"{nome}-{kebab(f['id'])}"
                n = 2
                while nome in self.todos():
                    nome, n = f"{radical}-{n}", n + 1

        texto = renomear(texto, nome)
        linhas, _ = separar(texto)
        ferr = ferramentas(linhas)
        atual = self.indice.get(nome)
        antigo = ler(self.base / atual["arquivo"]) if atual else None
        anterior = atual or self.pendentes.get(nome, {}).get("entrada", {})
        # entrada (ativa ou pendente) que já tem este mesmo texto
        pend = self.pendentes.get(nome, {}).get("entrada", {})
        mesmo = next((e for e in (anterior, pend) if e.get("hash") == sha(texto)), None)
        entrada = {
            "nome": nome,
            **montar(f, caminho, linhas, nome_original, override),
            "fonte": f["id"],
            "caminho": caminho,
            # commit só muda junto com o texto: sync sem mudança não gera diff
            "commit": mesmo["commit"] if mesmo else commit,
            "licenca": f["licenca"],
            "hash": sha(texto),
            "ferramentas": ferr,
            "escreve": escreve(ferr),
            "tambem_em": anterior.get("tambem_em", []),
            "versoes": atual["versoes"] if atual else [],
            "arquivo": f"def/{f['id']}/{nome}.md",
        }
        ordem = (
            "nome especialidade categoria fonte caminho commit licenca hash "
            "ferramentas escreve aliases tambem_em versoes arquivo"
        ).split()
        entrada = {k: entrada[k] for k in ordem}
        self.chaves[chave] = nome

        motivos = []
        if antigo != texto:
            motivos = riscos(
                antigo, texto, atual["ferramentas"] if atual else None, ferr
            )
        if motivos:
            pendente = {"entrada": entrada, "motivos": motivos}
            self.pendentes[nome] = pendente
            gravar(self.base / "pendentes" / f"{nome}.md", texto)
            gravar(self.base / "pendentes" / f"{nome}.json", em_json(pendente))
            print(f"PENDENTE {nome}: {'; '.join(motivos)}")
            return
        if nome in self.pendentes:
            del self.pendentes[nome]
            apagar_pendente(self.base, nome)
        if antigo != texto:
            print(f"{'ATUALIZADO' if atual else 'NOVO'} {nome}")
        ativar(self.base, self.indice, entrada, texto)

    def apoio(self, f, arquivos):
        base = Path("apoio") / f["id"]
        # (pasta ou arquivo na fonte, destino na biblioteca), sem repetição
        copias = {}
        for pasta in f.get("apoio", []):
            pasta = pasta.strip("/")
            copias[pasta, base / pasta.rsplit("/", 1)[-1]] = None
        if f.get("alias_plugin"):
            for nome in self.todos():
                e = self.entrada_de(nome)
                raiz = raiz_plugin(e["caminho"])
                if e["fonte"] != f["id"] or raiz is None:
                    continue
                citados = re.findall(
                    re.escape(VARIAVEL) + r"/([\w.-]+)", self.texto_de(nome) or ""
                )
                for sub in (c.rstrip(".") for c in citados):
                    if sub:  # "." e ".." ficam vazios
                        destino = base.joinpath(*raiz[-1:], sub)
                        copias["/".join([*raiz, sub]), destino] = None
        for origem, destino in copias:
            for caminho, leitor in arquivos.items():
                if caminho != origem and not caminho.startswith(origem + "/"):
                    continue
                rel = destino / caminho[len(origem) + 1 :]
                if ".." in rel.parts:
                    continue
                dados = leitor()
                try:
                    texto = dados.decode()
                except UnicodeDecodeError:
                    continue
                if "\0" in texto:
                    continue
                if SEGREDO.search(texto):
                    print(f"RECUSADO {f['id']}:{caminho}")
                    continue
                antigo = ler(self.base / rel)
                if antigo is not None and antigo != texto:
                    motivos = riscos(antigo, texto, [], [])
                    if motivos:
                        print(f"PENDENTE {rel.as_posix()}: {'; '.join(motivos)}")
                        continue
                gravar(self.base / rel, texto)


def sync():
    base = raiz_dados()
    cfg = json.loads((base / "fontes.json").read_text())
    falhas = 0
    fontes = list(cfg["fontes"])
    if cfg.get("descobrir"):
        try:
            fontes += descobrir(cfg)
        except (OSError, RuntimeError, ValueError) as e:
            print(f"FALHA descobrir: {e}")
            falhas += 1

    abertas, blobs = [], {}
    for f in fontes:
        try:
            commit, arquivos, historia = abrir_fonte(f)
        except (OSError, RuntimeError) as e:
            print(f"FALHA {f['id']}: {e}")
            falhas += 1
            continue
        abertas.append((f, commit, arquivos))
        blobs[f["id"]] = historia

    estado = Sync(base)
    # tambem_em das fontes lidas é recalculado; fonte fora do ar mantém o seu
    lidas = {f["id"] for f, _, _ in abertas}
    for nome in estado.todos():
        e = estado.entrada_de(nome)
        e["tambem_em"] = [
            r for r in e["tambem_em"] if r.split(":", 1)[0] not in lidas
        ]

    for f, commit, arquivos in abertas:
        try:
            for caminho in sorted(arquivos):
                if casa(caminho, f["globs"]) and not casa(caminho, f.get("excluir", [])):
                    dados = arquivos[caminho]()
                    estado.agente(f, commit, caminho, dados, blobs)
            estado.apoio(f, arquivos)
        except (OSError, RuntimeError) as e:
            print(f"FALHA {f['id']}: {e}")
            falhas += 1

    for nome, p in estado.pendentes.items():
        gravar(base / "pendentes" / f"{nome}.json", em_json(p))
    gravar_indice(base, estado.indice)
    gravar_listas(base, estado.indice.values())
    print(f"TOTAL {len(estado.indice)} agentes")
    return 1 if falhas else 0


def sync_pr():
    aqui = Path(__file__).resolve()
    repo = rodar("git", "-C", str(aqui.parent), "rev-parse", "--show-toplevel")
    repo = repo.decode().strip()
    ramo = "agentes/sync"  # fixo e exclusivo deste comando
    prs = rodar(
        "gh", "pr", "list", "--state", "open", "--head", ramo,
        "--json", "headRefName,url", cwd=repo,
    )  # fmt: skip
    aberto = next((p["url"] for p in json.loads(prs) if p["headRefName"] == ramo), None)
    fonte = ramo if aberto else "main"
    ref = f"+refs/heads/{fonte}:refs/remotes/origin/{fonte}"
    rodar("git", "-C", repo, "fetch", "-q", "origin", ref)
    with tempfile.TemporaryDirectory() as tmp:
        wt = str(Path(tmp) / "wt")
        base = f"origin/{fonte}"
        rodar("git", "-C", repo, "worktree", "add", "-q", "--detach", wt, base)
        try:
            r = subprocess.run(
                [sys.executable, str(aqui), "sync"],
                env={**os.environ, "AGENTES_DIR": str(Path(wt) / "agentes")},
                capture_output=True,
                text=True,
            )
            if "TOTAL " not in r.stdout:
                print(r.stdout + r.stderr)
                return 1
            resumo = r.stdout.strip()
            print(resumo)
            if not rodar("git", "-C", wt, "status", "--porcelain", "--", "agentes"):
                print(aberto or "SEM MUDANCA")
                return r.returncode
            titulo = "agentes: sync das fontes"
            rodar("git", "-C", wt, "add", "agentes")
            rodar("git", "-C", wt, "commit", "-qm", titulo)
            destino = f"HEAD:refs/heads/{ramo}"
            rodar("git", "-C", wt, "push", "-q", "--force", "origin", destino)
            if not aberto:
                pr = rodar(
                    "gh", "pr", "create", "--head", ramo, "--title", titulo,
                    "--body", resumo[:60000], cwd=wt,
                )  # fmt: skip
                aberto = pr.decode().strip()
            print(aberto)
            return r.returncode
        finally:
            rodar("git", "-C", repo, "worktree", "remove", "--force", wt)


# --- lista legível --------------------------------------------------------
# Gerada junto com o índice (sync e aprovar). Só depende do índice: mesmo
# índice, mesmo texto. Sem data. Especialidade é texto de terceiros: escapada.
# Página NÃO copiada do gerar_lista.py (leitura negada ao executor): refeita pela
# spec e pelo teste. Conferir com a aprovada; para portar, liberar a leitura dele.

GRUPOS = {"repos": "Dos seus repositórios", "agentspec": "AgentSpec"}
MD_ESCAPA = str.maketrans({c: f"&#{ord(c)};" for c in "&<>\"'`*_[]()!#~|\\@"})
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
CSS = (
    "body{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;"
    "padding:0 1rem;color:var(--foreground,#171717)}"
    "input{box-sizing:border-box;width:100%;padding:.5rem;font:inherit}"
    "summary{cursor:pointer;font-weight:600;padding:.5rem 0}"
    ".n{font-weight:400;opacity:.6}"
    "table{width:100%;border-collapse:collapse;table-layout:fixed}"
    "td{padding:.35rem .5rem;border-bottom:1px solid #ddd;vertical-align:top;"
    "overflow-wrap:anywhere}"
    "td:first-child{width:35%}"
    "small{opacity:.6}"
)
JS = r"""
const q=document.getElementById('q'),conta=document.getElementById('conta');
const limpo=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const grupos=[...document.querySelectorAll('details')].map(d=>(
  {d,aberto:d.open,linhas:[...d.querySelectorAll('tr')]}));
let filtrando=false;
q.addEventListener('input',()=>{
  const termos=limpo(q.value).split(/\s+/).filter(Boolean);
  let total=0;
  for(const g of grupos){
    if(!filtrando)g.aberto=g.d.open;
    let n=0;
    for(const tr of g.linhas){
      const texto=limpo(tr.textContent);
      tr.hidden=!termos.every(t=>texto.includes(t));
      if(!tr.hidden)n++;
    }
    g.d.hidden=!n;
    g.d.open=termos.length?n>0:g.aberto;
    total+=n;
  }
  filtrando=termos.length>0;
  conta.textContent=total+' agentes';
});
"""


def resumo(texto):
    return EMAIL.sub("[e-mail omitido]", " ".join(texto.split()))


def md_escapa(texto):
    s = texto.translate(MD_ESCAPA)
    return s.replace("://", "&#58;//").replace("www.", "www&#46;")


def listas(indice):
    """(LISTA.md, lista.html) gerados a partir das entradas do índice."""
    entradas = sorted(indice, key=lambda e: e["nome"])
    grupos = {}
    for e in entradas:
        chave = "repos" if e["fonte"].startswith("repo-") else e["fonte"]
        grupos.setdefault(chave, []).append(e)
    ordem = [k for k in GRUPOS if k in grupos]
    ordem += sorted(k for k in grupos if k not in GRUPOS)

    md = ["# Agentes da Fábrica", "", f"{len(entradas)} agentes", ""]
    md += ["Gerado pelo sync: não editar à mão.", ""]
    secoes = []
    for k in ordem:
        titulo, membros = GRUPOS.get(k, k), grupos[k]
        md += [f"## {md_escapa(titulo)} ({len(membros)})", ""]
        md += ["| Nome | Especialidade |", "| --- | --- |"]
        aberto = "" if secoes else " open"
        secoes.append(
            f"<details{aberto}><summary>{html.escape(titulo)} "
            f"<span class='n'>{len(membros)}</span></summary><table><tbody>"
        )
        for e in membros:
            espec = resumo(e["especialidade"])
            repo = e["fonte"].removeprefix("repo-")
            nome_md = f"`{e['nome']}`"
            nome_html = f"<code>{html.escape(e['nome'])}</code>"
            if k == "repos":
                nome_md += f" <sub>{md_escapa(repo)}</sub>"
                nome_html += f" <small>{html.escape(repo)}</small>"
            md.append(f"| {nome_md} | {md_escapa(espec)} |")
            secoes.append(f"<tr><td>{nome_html}</td><td>{html.escape(espec)}</td></tr>")
        md.append("")
        secoes.append("</tbody></table></details>")

    pagina = [
        "<!doctype html>",
        '<html lang="pt-BR">',
        "<head>",
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1">',
        "<title>Agentes da Fábrica</title>",
        f"<style>{CSS}</style>",
        "</head>",
        "<body>",
        "<h1>Agentes da Fábrica</h1>",
        '<input type="search" id="q" placeholder="Buscar agente" '
        'aria-label="Buscar agente">',
        f'<p id="conta" aria-live="polite">{len(entradas)} agentes</p>',
        *secoes,
        f"<script>{JS}</script>",
        "</body>",
        "</html>",
    ]
    return "\n".join(md) + "\n", "\n".join(pagina) + "\n"


def gravar_listas(base, indice):
    md, pagina = listas(indice)
    gravar(base / "LISTA.md", md)
    gravar(base / "lista.html", pagina)


# --- consulta --------------------------------------------------------------


def achar(indice, nome):
    if nome in indice:
        return indice[nome]
    return next((e for _, e in sorted(indice.items()) if nome in e["aliases"]), None)


def normal(texto):
    s = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def buscar(termos):
    for _, e in sorted(ler_indice(raiz_dados()).items()):
        alvo = normal(
            " ".join([e["nome"], e["especialidade"], e["categoria"], *e["aliases"]])
        )
        if all(normal(t) in alvo for t in termos):
            modo = "escreve" if e["escreve"] else "só-lê"
            print(f"{e['nome']} | {e['especialidade']} | {e['fonte']} | {modo}")
    return 0


def ver(nome):
    base = raiz_dados()
    e = achar(ler_indice(base), nome)
    pend = ler_pendentes(base).get(e["nome"] if e else nome)
    if not e and not pend:
        print(f"agente desconhecido: {nome}", file=sys.stderr)
        return 3
    if e:
        print(em_json(e), end="")
    if pend:
        chave = pend["entrada"]["nome"]
        print(f"PENDENTE {chave}: {'; '.join(pend['motivos'])}")
        antigo = (ler(base / e["arquivo"]) if e else "") or ""
        novo = ler(base / "pendentes" / f"{chave}.md") or ""
        for linha in difflib.unified_diff(
            antigo.splitlines(), novo.splitlines(), "ativo", "pendente", lineterm=""
        ):
            print(linha)
    return 0


def carregar(nome, saida):
    base = raiz_dados()
    e = achar(ler_indice(base), nome)
    if not e:
        print(f"agente desconhecido: {nome}", file=sys.stderr)
        return 3
    _, corpo = separar(ler(base / e["arquivo"]))
    apoio = base / "apoio" / e["fonte"]
    fontes = json.loads(ler(base / "fontes.json") or "{}").get("fontes", [])
    raiz = raiz_plugin(e["caminho"])
    if raiz is not None and VARIAVEL in corpo:
        if any(f["id"] == e["fonte"] and f.get("alias_plugin") for f in fontes):
            apoio = apoio.joinpath(*raiz[-1:])
    pasta = str(apoio) if apoio.is_dir() else ""
    if pasta:
        corpo = corpo.replace(VARIAVEL, pasta)
    agente = {"description": e["especialidade"], "prompt": corpo.strip()}
    if e["ferramentas"] is not None:
        agente["tools"] = e["ferramentas"]
    gravar(Path(saida), em_json({e["nome"]: agente}))
    print(e["nome"])
    print(pasta)
    return 0


def aprovar(nome):
    base = raiz_dados()
    pend = ler_pendentes(base).get(nome)
    if not pend:
        print(f"nada pendente: {nome}", file=sys.stderr)
        return 3
    indice = ler_indice(base)
    texto = ler(base / "pendentes" / f"{nome}.md")
    ativar(base, indice, pend["entrada"], texto)
    gravar_indice(base, indice)
    gravar_listas(base, indice.values())
    apagar_pendente(base, nome)
    print(f"APROVADO {nome}")
    return 0


def categorias():
    contagem = {}
    for e in ler_indice(raiz_dados()).values():
        contagem[e["categoria"]] = contagem.get(e["categoria"], 0) + 1
    for nome, n in sorted(contagem.items()):
        print(f"{nome} | {n}")
    return 0


def main(argv):
    match argv:
        case ["sync"]:
            return sync()
        case ["sync", "--pr"]:
            return sync_pr()
        case ["buscar", *termos] if termos:
            return buscar(termos)
        case ["ver", nome]:
            return ver(nome)
        case ["carregar", nome, "--saida", saida]:
            return carregar(nome, saida)
        case ["aprovar", nome]:
            return aprovar(nome)
        case ["categorias"]:
            return categorias()
    print(
        "uso: agentes.py sync [--pr] | buscar TERMO... | ver NOME | "
        "carregar NOME --saida ARQ | aprovar NOME | categorias",
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
