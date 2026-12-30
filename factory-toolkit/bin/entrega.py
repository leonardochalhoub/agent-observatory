#!/usr/bin/env python3
"""Entrega até o merge num comando só: rebase na main (ou merge, se o branch já tem merge), versão, push, PR, espera do
CI e merge.

Termina com `ENTREGA=OK pr=<n> sha=<sha> versao=<v|->`, `ENTREGA=PAROU <motivo>` (rc 1) ou `ENTREGA=ESPERA` (rc 3, ver
o portão abaixo). Parar não faz merge e não deixa rebase nem merge no meio. Só resolve sozinho conflito de linha de
versão (`"version"` em package.json e package-lock.json, `APP_RELEASE_AT =`). Nunca mergeia check vermelho, check ausente
quando há workflow, nem verde numa leitura só. A base é sempre main, conferida no origin antes de publicar.

Factory (tem VERSION e não tem package.json): antes do push sobe VERSION, a linha da versão de cada README e a entrada
do histórico (`--nota`, ou o título do PR), com uma data só. Conflito nesses três fica com a base, e a versão é refeita.
Depois do merge, cria a release da versão (Latest) e a da anterior, se faltou (bin/lanca.py). `--bump nenhum` só passa
se o número já subiu na mudança.

Branch sem commit de merge é rebaseado na main. Branch que já tem commit de merge não é rebaseado: entra a main com
`git merge --no-ff`, e o histórico e a resolução já feita são publicados como estão. No merge, conflito de versão
fica com o lado da main; qualquer outro para com o merge desfeito.

Em projeto da Fábrica (tem factory/ e cvg/, sem bin/folha.py), antes do push, cada commit que toca código de produto
precisa de um spec assinado (cvg/tasks/T-*.md com signed_off: true) no commit anterior, criado ou alterado no branch.
Em commit de merge, conta só o que difere de todos os pais, e o spec tem de estar no primeiro pai.
`--so-spec` faz essas conferências e imprime o bloco de evidência, sem publicar (para merge feito à mão).
`--integra-de <branch>` confere um merge local das pontas remotas da base e da origem. Consulta os PRs já juntados da
origem e reproduz o merge numa cópia. Conflitos exigem uma única folha aceita em checkout limpo, com os caminhos exatos
dos conflitos e a seção `## Merge de integração` contendo o SHA completo do merge. Registros gerados exigem a união
dos dois pais. Para publicar, use `--bump nenhum`; a integração preserva a versão dos ramos.

Prova (bin/evidencia.py), no mesmo projeto: antes do push, cada arquivo de código que o branch muda precisa de tarefa
aceita que o cubra, com a mudança anterior ao recibo dela. Sem prova para com `ENTREGA=PAROU sem prova: …`;
`--sem-tarefa "<motivo>"` publica o que ficou sem prova (desfazer, configuração, arquivo gerado), e o motivo vai no topo
do PR. O topo do PR traz o bloco de evidência: risco e tarefas aceitas. `--base <branch>` entrega numa base que não é a
principal, se ela existir no origin.

Portão do dono (decisão dele, 22/12: "Só quando houver risco"): com risco (banco, login, dinheiro, credencial ou apaga
dado), a entrega faz tudo até os checks e para sem merge: o PR guarda a espera e sai `ENTREGA=ESPERA`. Rode de novo com
`--ok-do-dono item-<n>:<evento>` (resposta dele no Orca) ou `--ok-do-dono "chat: <palavras dele e hora>"`. O ok só vale
para o conteúdo que já estava à espera, e para resposta dada depois da hora da espera. Sem risco, o ok é ignorado.

Uso: python bin/entrega.py --bump patch|minor|major|nenhum [--titulo T] [--nota T] [--corpo arquivo] [--squash]
                           [--intervalo 60] [--espera-checks 300] [--limite 3600] [--sem-ci]
                           [--sem-tarefa "<motivo>"] [--base <branch>] [--ok-do-dono item-<n>:<evento> | "chat: <texto>"]
     python bin/entrega.py --so-spec [--sem-tarefa "<motivo>"]
Roda no repositório do diretório atual.
"""
import argparse
import comentario_entrega
import atexit
import json
import os
import re
import shlex
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import agora  # F62: o passo `entregando` desta entrega (ver agora.py)
import passagens  # SPEC 442: o pr espera e sai no merge; o release entra no merge (ver passagens.py)
import desempenho  # o fato `entrega` (pedido e merge) que a conta da tarefa usa
import lanca  # as releases da Factory (bin/lanca.py): as mesmas funções que `lanca.py --faltam` usa


def ambiente_do_medidor():
    """Ambiente das chamadas de git da entrega: `merge=medidor` para factory/runs.jsonl e _metrics.jsonl (padrão sem
    barra: casa em qualquer pasta) e o driver deste arquivo. Vai por GIT_CONFIG_* e um arquivo de atributos temporário;
    não mexe no .gitattributes nem na configuração dos projetos. Git 2.31 ou mais novo."""
    fd, atributos = tempfile.mkstemp(prefix="medidor-atributos-")
    with os.fdopen(fd, "w") as f:
        f.write("factory/runs.jsonl merge=medidor\n_metrics.jsonl merge=medidor\n")
    atexit.register(os.unlink, atributos)
    driver = f"{shlex.quote(sys.executable)} {shlex.quote(str(Path(__file__).resolve()))} --junta-medidor %O %A %B"
    return {"GIT_CONFIG_COUNT": "2",
            "GIT_CONFIG_KEY_0": "core.attributesFile", "GIT_CONFIG_VALUE_0": atributos,
            "GIT_CONFIG_KEY_1": "merge.medidor.driver", "GIT_CONFIG_VALUE_1": driver}


BASE = "main"
CAMPOS = "number,state,isDraft,headRefOid,mergeable,baseRefName,statusCheckRollup,body"
NAO_MERGEADO = {"DD", "AU", "UD", "UA", "DU", "AA", "UU"}  # XY do `git status` em conflito
VERSAO_JSON = re.compile(r'\s*"version"\s*:\s*"[^"]*",?\s*')
NAO_PRODUTO_DIR = ("cvg/", "factory/", "docs/", "tests/", "e2e/", ".github/", ".cvg/", ".claude/")
NAO_PRODUTO_ARQ = {"package.json", "package-lock.json"}
SIGNED_OFF = re.compile(r"^signed_off:\s*true\s*$", re.M)
ACEITO = re.compile(r"^accepted:\s*true\s*$", re.M)
ENV = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_EDITOR": "true", **ambiente_do_medidor()}
M0, M1 = "<!-- factory:evidencia -->", "<!-- /factory:evidencia -->"
MARCA = re.compile(re.escape(M0) + r".*?" + re.escape(M1), re.S)
ESPERA_LINHA = re.compile(r"<!-- factory:espera (\w{12}) (\S+) -->")
BRASILIA = timezone(timedelta(hours=-3))  # Brasília não tem horário de verão desde 2019
READMES = ("README.md", "README.en.md", "README.es.md")
ARQS_DA_VERSAO = {"VERSION", "CHANGELOG.md", *READMES}  # conflito neles fica com a base; a versão é refeita
LINHA_README = re.compile(r"(?m)^(\*\*(?:Version|Versão|Versión) )\d+\.\d+\.\d+(\*\* · )\d{2}/\d{2}/\d{4}")


class Parou(Exception):
    """Motivo de parada: vira `ENTREGA=PAROU <motivo>`."""


def cauda(r):
    return " | ".join((r.stdout + r.stderr).strip().splitlines()[-4:])


def roda(cmd, ok=False):
    r = subprocess.run(cmd, capture_output=True, text=True, env=ENV)
    if r.returncode and not ok:
        raise Parou(f"`{' '.join(cmd[:3])}` falhou: {cauda(r)}")
    return r


def git(*args, ok=False):
    return roda(["git", *args], ok)


def passo(msg):
    print(f"· {msg}", flush=True)


def em_rebase():
    r = git("rev-parse", "--git-dir", ok=True)
    d = r.stdout.strip()
    return r.returncode == 0 and any(os.path.isdir(os.path.join(d, x)) for x in ("rebase-merge", "rebase-apply"))


def em_merge():
    r = git("rev-parse", "--git-dir", ok=True)
    return r.returncode == 0 and os.path.exists(os.path.join(r.stdout.strip(), "MERGE_HEAD"))


def entradas():
    """(XY, caminho) de `git status --porcelain -z`, pulando a origem de renomeação."""
    partes, out, i = git("status", "--porcelain", "-z").stdout.split("\0"), [], 0
    while i < len(partes):
        e = partes[i]
        i += 1
        if len(e) > 3:
            out.append((e[:2], e[3:]))
            if "R" in e[:2] or "C" in e[:2]:
                i += 1
    return out


def le(arq):
    return Path(arq).read_bytes().decode("utf-8", "surrogateescape")


def escreve(arq, texto):
    Path(arq).write_bytes(texto.encode("utf-8", "surrogateescape"))


# --- versão -----------------------------------------------------------------------------------------------------------

def semver(v):
    m = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", str(v))
    if not m:
        raise Parou(f"versão '{v}' não é x.y.z")
    return tuple(map(int, m.groups()))


def proxima(v_head, v_base, nivel):
    """Maior entre a versão do HEAD e a da base com o bump aplicado."""
    a, b, c = semver(v_base)
    bumpada = {"major": (a + 1, 0, 0), "minor": (a, b + 1, 0)}.get(nivel, (a, b, c + 1))
    return ".".join(map(str, max(semver(v_head), bumpada)))


def versao_em(ref):
    return json.loads(git("show", f"{ref}:package.json").stdout)["version"]


def troca_versao(arq, nova, n):
    """Troca só o texto das n primeiras "version" (package.json: 1; package-lock.json: 2)."""
    if not Path(arq).exists():
        return
    novo, feitas = re.subn(r'("version"\s*:\s*")[^"]*(")', lambda m: m[1] + nova + m[2], le(arq), count=n)
    try:
        dados = json.loads(novo)
    except ValueError:
        dados = {}
    ok = feitas == n and dados.get("version") == nova
    if n == 2:  # a 2ª precisa ser a do pacote raiz (packages[""]), não de dependência
        ok = ok and dados.get("packages", {}).get("", {}).get("version") == nova
    if not ok:
        raise Parou(f"não consegui trocar a versão em {arq} (formato inesperado)")
    escreve(arq, novo)


def e_da_factory():
    """Projeto da Factory: tem VERSION e não tem package.json (projeto com package.json segue como hoje)."""
    return Path("VERSION").exists() and not Path("package.json").exists()


def versao_lida(texto):
    """O número de VERSION sem espaço nem linha em branco em volta; quebra se não for x.y.z."""
    v = texto.strip()
    semver(v)
    return v


def com_entrada(texto, v, data, nota):
    """A entrada `## v · data`, uma linha em branco e `- nota`, antes da entrada mais nova do histórico."""
    entrada = f"## {v} · {data}\n\n- {nota}\n\n"
    m = re.search(r"(?m)^## ", texto)
    return texto[:m.start()] + entrada + texto[m.start():] if m else texto + entrada


def desfaz(arqs):
    """Volta os arquivos que a versão escreveu (são rastreados e a árvore estava limpa). Erro do git para a entrega."""
    git("checkout", "--", *arqs)
    if git("status", "--porcelain").stdout.strip():
        raise Parou("a árvore não voltou a ficar limpa depois da versão recusada; nada foi publicado")


def commita_versao(nova):
    mudados = [p for _, p in entradas()]  # árvore estava limpa: tudo que aparece veio da versão
    if mudados:
        git("add", "--", *mudados)
        git("commit", "-qm", f"chore(versao): {nova}")


def versao_da_factory(nivel, nota):
    """Sobe VERSION, a linha da versão de cada README e a entrada do histórico, com uma data só (Brasília). O número
    sai da base; se o HEAD já traz um número maior, ele é publicado sem subir de novo."""
    r = git("show", f"origin/{BASE}:VERSION", ok=True)
    if r.returncode:
        raise Parou(f"origin/{BASE} não tem VERSION; nada foi publicado")
    base_v, head_v = versao_lida(r.stdout), versao_lida(le("VERSION"))
    if nivel == "nenhum":
        if semver(head_v) <= semver(base_v):
            raise Parou("aqui toda entrega muda a versão: use --bump patch, minor ou major")
        nova = head_v
    else:
        nova = proxima(head_v, base_v, nivel)
    data = datetime.now(BRASILIA).strftime("%d/%m/%Y")
    novos = {"VERSION": f"{nova}\n"}  # tudo calculado antes de escrever: recusa aqui não deixa árvore suja
    for arq in READMES:
        if Path(arq).exists():
            texto, n = LINHA_README.subn(lambda m: f"{m[1]}{nova}{m[2]}{data}", le(arq), count=1)
            if not n:
                raise Parou(f"{arq} sem a linha da versão (**Versão x.y.z** · dd/mm/aaaa); nada foi publicado")
            novos[arq] = texto
    historico = le("CHANGELOG.md") if Path("CHANGELOG.md").exists() else ""
    if not re.search(rf"(?m)^## {re.escape(nova)} · ", historico):
        novos["CHANGELOG.md"] = com_entrada(historico, nova, data, nota)
    for arq, texto in novos.items():
        escreve(arq, texto)
    if Path("factory/versao.sh").exists():
        r = roda(["bash", "factory/versao.sh", nova], ok=True)
        if r.returncode:
            desfaz(list(novos))
            raise Parou(f"factory/versao.sh recusou: {cauda(r)}")
    commita_versao(nova)
    return nova


def versao(nivel, nota):
    """Sobe a versão no commit do projeto e devolve a publicada; None quando não há o que subir (projeto com
    package.json e --bump nenhum)."""
    if e_da_factory():
        return versao_da_factory(nivel, nota)
    if nivel == "nenhum" or not Path("package.json").exists():
        return None
    nova = proxima(versao_em("HEAD"), versao_em(f"origin/{BASE}"), nivel)
    troca_versao("package.json", nova, 1)
    troca_versao("package-lock.json", nova, 2)
    if Path("factory/versao.sh").exists():
        roda(["bash", "factory/versao.sh", nova])
    commita_versao(nova)
    return nova


# --- rebase e merge ---------------------------------------------------------------------------------------------------------

def nome_do_projeto():
    r = git("show", f"origin/{BASE}:package.json", ok=True)
    return json.loads(r.stdout).get("name", "") if r.returncode == 0 else ""


def linha_de_versao(linha, arq):
    if "APP_RELEASE_AT =" in linha:
        return True
    return Path(arq).name in ("package.json", "package-lock.json") and VERSAO_JSON.fullmatch(linha) is not None


def resolve_texto(arq, texto, nome, lado_base):
    """Em cada trecho de conflito fica o lado da base (`ours` no rebase, `theirs` no merge); só aceita trecho que é
    inteiro de versão do projeto."""
    linhas, saida, i, trechos = texto.splitlines(keepends=True), [], 0, 0
    while i < len(linhas):
        if not linhas[i].startswith("<<<<<<< "):
            saida.append(linhas[i])
            i += 1
            continue
        ours, theirs, j = [], [], i + 1
        sec = ours
        while j < len(linhas) and not linhas[j].startswith(">>>>>>> "):
            if linhas[j].startswith("|||||||"):  # diff3: a seção da base não entra
                sec = []
            elif linhas[j].startswith("======="):
                sec = theirs
            else:
                sec.append(linhas[j])
            j += 1
        if j == len(linhas):
            raise Parou(f"marcador de conflito sem fim em {arq}")
        # Lock: o trecho tem de estar no pacote raiz (3 linhas antes com "name": "<projeto>"), senão é dependência.
        dependencia = Path(arq).name == "package-lock.json" and not re.search(
            rf'"name"\s*:\s*"{re.escape(nome)}"', "".join(saida[-3:]))
        if not ours or not theirs or dependencia or not all(linha_de_versao(x, arq) for x in ours + theirs):
            raise Parou(f"conflito que não é só de versão do projeto em {arq}; nada foi publicado, resolva à mão")
        saida.extend(ours if lado_base == "ours" else theirs)  # lado da base: upstream no rebase, main no merge
        trechos += 1
        i = j + 1
    if not trechos:
        raise Parou(f"{arq} aparece em conflito sem marcador")
    return "".join(saida)


def lado_da_base(arq, lado_base):
    """Conteúdo de `arq` como está no lado da base do conflito (estágio 2 no rebase, 3 no merge)."""
    estagio = 2 if lado_base == "ours" else 3
    r = subprocess.run(["git", "show", f":{estagio}:{arq}"], capture_output=True, env=ENV)
    if r.returncode:
        raise Parou(f"não consegui o lado da base de {arq}: {r.stderr.decode('utf-8', 'replace').strip()}")
    return r.stdout


def resolve_conflitos(nome, lado_base):
    """Resolve os conflitos do rebase ou merge em curso; o que não é só de versão para (a chamada desfaz)."""
    for xy, arq in entradas():
        if xy not in NAO_MERGEADO:
            continue
        if xy != "UU":
            raise Parou(f"conflito {xy} em {arq} (arquivo apagado de um dos lados); nada foi publicado")
        if arq in ARQS_DA_VERSAO and e_da_factory():  # Factory: fica o da base, e a versão desta entrega é refeita
            Path(arq).write_bytes(lado_da_base(arq, lado_base))
        else:
            escreve(arq, resolve_texto(arq, le(arq), nome, lado_base))
        git("add", "--", arq)


def rebase(nome):
    """Rebase em origin/main. Conflito só de versão se resolve; o resto para (a chamada faz o abort)."""
    r = git("rebase", f"origin/{BASE}", ok=True)
    if r.returncode and not em_rebase():
        raise Parou(f"rebase em origin/{BASE} falhou: {cauda(r)}")
    for _ in range(100):
        if not em_rebase():
            return
        resolve_conflitos(nome, "ours")
        staged = git("diff", "--cached", "--quiet", ok=True).returncode != 0  # commit vazio: pula
        r = git("rebase", "--continue" if staged else "--skip", ok=True)
        if r.returncode and not em_rebase():
            raise Parou(f"rebase falhou: {cauda(r)}")
    raise Parou("rebase não terminou em 100 passos")


def merge(nome):
    """Merge de origin/main em branch que já tem merge (o histórico não é reescrito). Conflito só de versão se resolve,
    ficando com a main; o resto para e desfaz o merge que esta chamada começou."""
    if em_merge():
        raise Parou("já há um merge em andamento; termine ou aborte antes")
    try:
        r = git("merge", "--no-ff", "--no-edit", f"origin/{BASE}", ok=True)
        if r.returncode and not em_merge():
            raise Parou(f"merge de origin/{BASE} falhou: {cauda(r)}")
        if em_merge():
            resolve_conflitos(nome, "theirs")
            git("commit", "-q", "--no-edit")
    except Parou:
        if em_merge():
            git("merge", "--abort", ok=True)
        raise


# --- medidor: junção só de acréscimo (driver merge=medidor) -------------------------------------------------------------

def linhas_com_quebra(texto):
    """Linhas de `texto`, cada uma com a sua quebra; None se o texto não termina em quebra de linha."""
    partes = texto.split("\n")
    if partes.pop() != "":
        return None
    return [p + "\n" for p in partes]


def e_json(linha):
    try:
        json.loads(linha)
        return True
    except ValueError:
        return False


def junta_medidor(base, ours, theirs, rebase=False):
    """Junta medidor que só ganhou linhas no fim: as novas dos dois lados, cada uma uma vez. No rebase vêm antes as de
    ours (a main); no merge, as de theirs. None quando não é só acréscimo, a base não termina em quebra de linha, ou
    alguma linha nova não é JSON com quebra de linha."""
    base_linhas = linhas_com_quebra(base)
    if base_linhas is None or not ours.startswith(base) or not theirs.startswith(base):
        return None
    novas_ours = linhas_com_quebra(ours[len(base):])
    novas_theirs = linhas_com_quebra(theirs[len(base):])
    if novas_ours is None or novas_theirs is None or not all(e_json(x) for x in novas_ours + novas_theirs):
        return None
    junto, vistas = base, set(base_linhas)
    for linha in (novas_ours + novas_theirs) if rebase else (novas_theirs + novas_ours):
        if linha not in vistas:
            vistas.add(linha)
            junto += linha
    return junto


def marca_conflito(ours, theirs):
    """Conflito com os dois lados inteiros, no formato do git: a entrega para na mesma mensagem de sempre."""
    def fim(t):
        return t if t.endswith("\n") or not t else t + "\n"
    return f"<<<<<<< ours\n{fim(ours)}=======\n{fim(theirs)}>>>>>>> theirs\n"


def junta_medidor_cli(base_arq, ours_arq, theirs_arq):
    """Driver do git (%O %A %B). Junta em %A e sai 0; sai 1 quando não é só acréscimo (%A fica com marcadores)."""
    base, ours, theirs = le(base_arq), le(ours_arq), le(theirs_arq)
    junto = junta_medidor(base, ours, theirs, rebase=em_rebase())
    if junto is None:
        escreve(ours_arq, marca_conflito(ours, theirs))
        return 1
    escreve(ours_arq, junto)
    return 0


# --- PR e checks ------------------------------------------------------------------------------------------------------

def pr_de(branch):
    r = roda(["gh", "pr", "view", branch, "--json", CAMPOS], ok=True)
    if r.returncode == 0:
        return json.loads(r.stdout)
    if "no pull requests found" in r.stdout + r.stderr:
        return None
    raise Parou(f"`gh pr view` falhou: {cauda(r)}")


def classifica(itens):
    """(vermelhos, pendentes, ci_ok). CheckRun tem `conclusion`/`status`; StatusContext tem `state`."""
    vermelhos, pendentes, ci_ok = [], [], False
    for it in itens:
        if "conclusion" in it or "status" in it:
            nome = it.get("name", "?")
            valor = it.get("conclusion") or ("" if it.get("status") == "COMPLETED" else "PENDING")
            ci_ok = ci_ok or valor == "SUCCESS"
        else:
            nome, valor = it.get("context", "?"), it.get("state") or ""
        if valor in ("SUCCESS", "NEUTRAL", "SKIPPED"):
            continue
        if valor in ("PENDING", "EXPECTED"):
            pendentes.append(nome)
        else:
            vermelhos.append(f"{nome} ({valor or 'sem resultado'})")
    return vermelhos, pendentes, ci_ok


def espera(a, branch, head, exige):
    """Devolve o PR quando os checks estão verdes em duas leituras seguidas e o HEAD local é o do PR."""
    inicio, verdes, ci_ok, ultimo = time.monotonic(), 0, False, None
    while True:
        pr = pr_de(branch)
        if pr is None:
            raise Parou(f"o PR da branch {branch} sumiu durante a espera")
        n = pr["number"]
        if pr["state"] != "OPEN":
            raise Parou(f"PR #{n} não está aberto ({pr['state']}); nada foi mergeado")
        if pr["isDraft"]:
            roda(["gh", "pr", "ready", str(n)])
        vermelhos, pendentes, ci = classifica(pr.get("statusCheckRollup") or [])
        if vermelhos:
            raise Parou("check vermelho: " + ", ".join(vermelhos))
        if pr["headRefOid"] != head:
            pendentes.append("commit novo no PR")
        ci_ok = ci_ok or ci
        verdes = 0 if pendentes else verdes + 1
        estado = "pendente: " + ", ".join(pendentes) if pendentes else "sem pendências"
        if estado != ultimo:
            print(f"  checks: {estado}", flush=True)
            ultimo = estado
        if verdes >= 2 and (ci_ok or not exige):
            return pr
        decorrido = time.monotonic() - inicio
        if exige and not ci_ok and decorrido >= a.espera_checks:
            raise Parou(f"nenhum CheckRun do CI passou em {a.espera_checks:g}s (há workflow em .github/workflows)")
        if decorrido >= a.limite:
            raise Parou(f"checks não fecharam em {a.limite:g}s")
        time.sleep(a.intervalo)


def tem_workflow():
    d = Path(".github/workflows")
    return any([*d.glob("*.yml"), *d.glob("*.yaml")])


# --- spec antes do código ---------------------------------------------------------------------------------------------

def e_produto(arq):
    return not (arq.endswith(".md") or arq in NAO_PRODUTO_ARQ or arq.startswith(NAO_PRODUTO_DIR))


def spec_assinado(texto):
    """Frontmatter (entre os dois `---` do início do arquivo) com `signed_off: true`."""
    partes = texto.split("---", 2)
    return len(partes) == 3 and partes[0].strip() == "" and SIGNED_OFF.search(partes[1]) is not None


def spec_assinado_em(ref):
    """Há spec assinado que `ref` criou ou alterou desde que saiu da base (ponto de saída, não a ponta da main):
    spec já na main e intacto, ou que a main mexeu depois da saída, não vale."""
    saida = git("merge-base", f"origin/{BASE}", ref).stdout.strip()
    mudados = git("diff", "--no-renames", "--name-only", "-z", saida, ref, "--", "cvg/tasks").stdout
    for arq in filter(None, mudados.split("\0")):
        if arq.endswith(".md") and Path(arq).name.startswith("T-"):
            r = git("show", f"{ref}:{arq}", ok=True)
            if r.returncode == 0 and spec_assinado(r.stdout):
                return True
    return False


def confere_spec(merge_com_prova=None):
    """Em projeto da Fábrica, commit que toca código de produto precisa de spec assinado no commit anterior."""
    if not (Path("factory").is_dir() and Path("cvg").is_dir()) or Path("bin/folha.py").exists():
        return
    for linha in git("log", "--reverse", "--topo-order", "--format=%H %P", f"origin/{BASE}..HEAD").stdout.splitlines():
        partes = linha.split()
        if len(partes) == 1:  # commit raiz: fora da conferência
            continue
        sha, pai = partes[0], partes[1]
        if sha == merge_com_prova:
            continue  # a folha de resolução assinada e aceita foi conferida separadamente
        if len(partes) == 2:
            arquivos = git("diff", "--no-renames", "--name-only", "-z", pai, sha).stdout.split("\0")
        else:  # merge: só o que difere de todos os pais (o que veio da main não conta); spec tem de estar no 1º pai
            arquivos = git("diff-tree", "-r", "-c", "--no-commit-id", "--name-only", "-z", sha).stdout.split("\0")
        produto = next((x for x in arquivos if x and e_produto(x)), None)
        if produto and not spec_assinado_em(pai):
            raise Parou(f"commit {sha[:7]} mexe em código de produto ({produto}) sem spec assinado antes dele "
                        "(cvg/tasks/T-*.md com signed_off: true num commit anterior); nada foi publicado")
    passo("spec antes do código: ok")


# --- prova e bloco do PR ----------------------------------------------------------------------------------------------

def resumo(itens):
    """Até seis itens; o resto vira 'e mais N'."""
    return "; ".join(itens[:6] + ([f"e mais {len(itens) - 6}"] if len(itens) > 6 else []))


def arquivo_temporario(texto):
    fd, arq = tempfile.mkstemp(suffix=".md")
    os.close(fd)
    escreve(arq, texto)
    atexit.register(os.unlink, arq)
    return arq


def monta(bloco, texto):
    """Bloco na frente e o texto inteiro depois; sem bloco, o texto como está."""
    if not bloco:
        return texto
    return bloco + ("\n\n" + texto if texto else "\n")


def bloco_de(corpo):
    """O bloco de evidência que o corpo do PR já tem (o GitHub devolve \\r\\n)."""
    achado = MARCA.search(corpo.replace("\r\n", "\n"))
    return achado.group(0) if achado else None


def celula(x):
    return str(x).replace("|", "\\|")


def cita(xs):
    return ", ".join(f"`{x}`" for x in xs)


def confere_prova(motivo, resolucao=None):
    """(bloco de evidência do branch, motivos que chamam o dono): ("", "") fora de projeto da Factory. Para se falta
    prova e não há motivo escrito."""
    if not (Path("factory").is_dir() and Path("cvg").is_dir()):
        return "", ""
    import evidencia, risco  # import tardio: só a entrega de projeto da Factory usa
    try:
        prova = evidencia.do_branch(Path.cwd(), f"origin/{BASE}", "HEAD")
        risco_ = risco.do_diff(Path.cwd(), f"origin/{BASE}", "HEAD")
    except SystemExit as e:
        raise Parou(f"não consegui conferir a prova: {' '.join(str(e.code).split())}")
    except Exception as e:
        raise Parou(f"não consegui conferir a prova: {' '.join(str(e).split())}")
    faltam = prova["faltam"]
    if faltam and not motivo:
        itens = [f"{arq} ({m})" for arq, m in faltam.items()]
        raise Parou(f"sem prova: {resumo(itens)}; publique com --sem-tarefa \"<motivo>\" se é desfazer, configuração "
                    "ou arquivo gerado; nada foi publicado")
    linhas = [M0]
    if faltam:
        linhas += [f"**Sem tarefa da Factory:** {motivo}", "", *[f"- `{arq}`: {m}" for arq, m in faltam.items()], ""]
    motivos = [f"{m['motivo']} ({cita(m['arquivos'])})" for m in risco_["motivos"]]
    sufixo = ": " + "; ".join(motivos) if motivos else ""
    linhas += [f"**Risco {risco_['nivel']}**{sufixo}", "", "| Tarefa aceita | Testes verdes | Tentativas | Minutos |",
               "|---|---|---|---|"]
    linhas += [f"| {celula(t['titulo'])} | {t['testes']} | {t['tentativas']} | {t['minutos']} |" for t in prova["tarefas"]]
    if resolucao:
        arquivos, spec_prova = resolucao
        linhas += ["", "**Resolução de conflitos**", *[f"- `{arq}` — `{spec_prova}`" for arq in arquivos]]
    linhas.append(M1)
    chamam = [f"{m['motivo']} ({', '.join(m['arquivos'])})" for m in risco_["motivos"] if m["motivo"] != risco.MOTOR]
    try:  # a spec aceita também chama o dono (assinatura, risco nos caminhos ou spec citada com risco)
        chamam += chamam_pela_spec(Path.cwd())
    except Exception as e:
        raise Parou(f"não consegui conferir a spec: {' '.join(str(e).split())}; nada foi publicado")
    return "\n".join(linhas), "; ".join(chamam)


# --- portão do dono ---------------------------------------------------------------------------------------------------

def espera_de(corpo):
    """(conteudo, hora com fuso) da espera que o corpo do PR já guarda, ou None."""
    achado = ESPERA_LINHA.search((corpo or "").replace("\r\n", "\n"))
    if not achado:
        return None
    try:
        hora = datetime.fromisoformat(achado.group(2))
    except ValueError:
        return None
    return (achado.group(1), hora) if hora.tzinfo else None


def com_linhas(bloco, linhas):
    """O bloco de evidência com linhas logo depois da marca de abertura; sem bloco, nada."""
    if not bloco:
        return bloco
    cab, resto = bloco.split("\n", 1)
    return "\n".join([cab, *linhas, resto])


def resto_do_corpo(corpo):
    """O corpo do PR sem o bloco de evidência: o texto que quem abriu escreveu."""
    return MARCA.sub("", (corpo or "").replace("\r\n", "\n"), count=1).lstrip("\n")


def le_ok(ref):
    """(texto que o PR mostra, hora da resposta; None no chat). Recusa o que não vale, antes de qualquer push."""
    if ref.startswith("chat:"):
        texto = " ".join(ref[5:].split())
        if not texto:
            raise Parou("ok do chat sem texto; nada foi publicado")
        return f"dito no chat e não conferido: {texto}", None
    import ok_do_dono  # import tardio: só a entrega com risco lê o Orca
    try:
        dado = ok_do_dono.le(ref)
    except ValueError as e:
        raise Parou(f"{e}; nada foi publicado") from None
    return f"item {dado['item']}, {dado['em'].astimezone():%d/%m/%Y %H:%M}", dado["em"]


# --- fluxo ------------------------------------------------------------------------------------------------------------

def specs_aceitos(raiz):
    """Task-Specs com `accepted: true` que o branch muda contra a base da entrega, o mais novo primeiro. Falha do git
    ou de leitura não para a entrega: o spec só fica de fora."""
    base = f"origin/{BASE}"
    if git("rev-parse", "--verify", "-q", base, ok=True).returncode:
        base = BASE  # sem origin ainda: a base local
    r = git("diff", "--no-renames", "--name-only", "-z", f"{base}...HEAD", "--", "tasks", "cvg/tasks", ok=True)
    mudados = [Path(x) for x in r.stdout.split("\0") if x] if r.returncode == 0 else []
    for arq in sorted(mudados, key=lambda x: x.name, reverse=True):
        if not re.fullmatch(r"T-\d{8}-.+\.md", arq.name):
            continue
        try:
            partes = Path(raiz, arq).read_text().split("---", 2)
        except (OSError, ValueError):
            continue
        if len(partes) == 3 and not partes[0].strip() and ACEITO.search(partes[1]):
            yield arq


CITA_SPEC = re.compile(r"\bspec (\d+) v\d+\b|\bspecs/(\d+)/v\d+\.md\b")  # spec registrada que a Task-Spec cita


def risco_da_spec(texto):
    """O `- **Risco:**` do corpo da spec, ou "nenhum" se não tem."""
    import spec  # import tardio: só a entrega de projeto da Factory usa
    for _, linha in spec.corpo_da_spec(texto):
        m = re.fullmatch(r"- \*\*Risco:\*\* (.+)", linha)
        if m:
            return m.group(1).strip()
    return "nenhum"


def chamam_pela_spec(raiz):
    """Motivos (uma string cada) de as specs aceitas do branch chamarem o dono: assinada por ele, com risco nos caminhos
    que declara, ou citando uma spec registrada cuja versão mais nova tem risco (ou que não se lê)."""
    import folha, spec  # import tardio: só a entrega de projeto da Factory usa
    chamam = []
    for arq in specs_aceitos(raiz):
        try:
            texto = spec.le_texto(Path(raiz, arq))
        except spec.Recusa:  # specs_aceitos acabou de lê-la; se falhou agora, o portão fica do lado seguro
            chamam.append(f"{arq} (ilegível)")
            continue
        dados = folha.frontmatter_de(texto)[0] or {}
        quem = str(dados.get("signed_off_by") or "").strip()
        risco = folha.risco_que_chama(raiz, dados)
        if quem.startswith("dono:"):
            chamam.append(f"{arq} (assinada pelo dono ({quem}))")
        elif risco:
            chamam.append(f"{arq} ({risco})")
        for n in dict.fromkeys(a or b for a, b in CITA_SPEC.findall(texto)):
            pasta = spec.raiz() / n
            try:
                ultima = spec.versao_mais_nova(pasta)
                if not ultima:
                    raise spec.Recusa("sem versão registrada")
                declarado = risco_da_spec(spec.le_texto(pasta / f"v{ultima}.md"))
            except spec.Recusa:
                chamam.append(f"spec {n} citada e ilegível")
                continue
            if declarado != "nenhum":
                chamam.append(f"spec {n}: {declarado}")
    return chamam


def sessao_aberta(raiz, comum):
    """A sessão do supervisor que o estado aberto desta árvore guarda, ou None (o `fim` apaga o estado)."""
    for arq in sorted((comum / "folha").glob("*.json")):
        try:
            e = json.loads(arq.read_text())
        except (OSError, ValueError):
            continue
        if isinstance(e, dict) and e.get("raiz") == raiz and isinstance(e.get("supervisor"), dict):
            return e["supervisor"].get("sessao")
    return None


def cabecalho_da_entrega():
    """F62 (B-14): sem o cabeçalho do ambiente, o spec aceito do branch diz a folha, o worker e o especialista (o
    roteiro roda `folha.py fim` antes, então o estado aberto já sumiu). Supervisor: a sessão que roda a entrega; de
    reserva, o estado aberto ou o registro de nascimentos. None sem spec aceito."""
    raiz = git("rev-parse", "--show-toplevel").stdout.strip()
    comum = Path(os.path.abspath(git("rev-parse", "--git-common-dir").stdout.strip()))
    for spec in specs_aceitos(raiz):
        sessao = (os.environ.get("CLAUDE_CODE_SESSION_ID") or sessao_aberta(raiz, comum)
                  or agora.sessao_do_supervisor(raiz))
        return agora.cabecalho(raiz, comum, spec, "entregando", sessao)
    return None


def hora_iso_z():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def grava_entrega(pedido, merge):
    """Fato `entrega` do desempenho: a sessão de quem entregou, a hora do pedido e a do merge (ISO Z).

    Sem sessão não há como ligar à tarefa: não grava e avisa. Falha de escrita é AVISO; o merge já foi feito."""
    quem = desempenho.quem_sou()
    if not quem:
        print("AVISO: sem CLAUDE_CODE_SESSION_ID nem ORCA_AGENT_SESSION_ID: o fato entrega não foi gravado",
              file=sys.stderr)
        return
    try:
        desempenho.acrescenta("desempenho.jsonl", {"fato": "entrega", **quem, "pedido": pedido, "merge": merge})
    except OSError as e:
        print(f"AVISO: não gravei o fato entrega ({e.strerror or e})", file=sys.stderr)


def publica_release(nova):
    """Depois do merge: a release da versão nova sai como Latest; a da versão anterior sai antes, com --latest=false,
    se faltou (a entrega que a publicou não conseguiu criá-la). Falha do gh não desfaz o merge: vira RELEASE=FALHOU."""
    try:
        lanca.atualiza()
        versoes = lanca.versoes_da_main(BASE)
        nomes = [v for v, _ in versoes]
        if nova not in nomes:
            raise lanca.Falha(f"a versão {nova} não aparece na {BASE}")
        existentes = lanca.releases_existentes()
        i = nomes.index(nova)
        for v, sha in versoes[max(i - 1, 0):i + 1]:
            if f"v{v}" not in existentes:
                lanca.cria(v, sha, ultima=(v == nova))
    except lanca.Falha as e:
        print(f"RELEASE=FALHOU {e}", flush=True)
        return
    print(f"RELEASE=OK v{nova}", flush=True)


def identidade_do_passo(cab):
    """SPEC 442: supervisor e folha do passo desta entrega (os de agora/*.json). Sem cabeçalho (caminho curto, repo
    público sem spec no ramo), o supervisor é a sessão que roda a entrega: sem ele a passagem não liga a ninguém."""
    cab = cab or {}
    return {"supervisor": cab.get("supervisor") or passagens.sessao_do_ambiente(), "folha": cab.get("folha")}


def entrega(a):
    a.pedido = hora_iso_z()  # o pedido de entrega é a hora em que a chamada começou
    os.chdir(git("rev-parse", "--show-toplevel").stdout.strip())
    cab = agora.cabecalho_do_ambiente() or cabecalho_da_entrega()  # F62: 'entregando' enquanto a entrega roda
    passo_de_agora = agora.Passo(cab) if cab else None
    if passo_de_agora:
        passo_de_agora.muda("entregando")
    try:
        return entrega_com_checagem(a, cab)
    finally:
        if passo_de_agora:
            passo_de_agora.fecha()


REGISTROS_INTEGRACAO = ("cvg/tasks/_state.yaml", "cvg/tasks/_metrics.jsonl", "factory/runs.jsonl")
METRICAS_INTEGRACAO, MEDIDOR_INTEGRACAO = REGISTROS_INTEGRACAO[1:]


def conteudo_em(ref, arq):
    r = git("show", f"{ref}:{arq}", ok=True)
    return r.stdout if r.returncode == 0 else ""


def entradas_do_registro(arq, texto):
    if arq == REGISTROS_INTEGRACAO[0]:
        import yaml
        if not texto:
            return []
        dado = yaml.safe_load(texto)
        linhas = dado.get("tasks") if isinstance(dado, dict) else None
    else:
        linhas = [json.loads(linha) for linha in texto.splitlines() if linha.strip()]
    if not isinstance(linhas, list) or not all(isinstance(linha, dict) for linha in linhas):
        raise ValueError("formato de registro inválido")
    return linhas


def chave_e_data(arq, linha):
    if arq == REGISTROS_INTEGRACAO[0]:
        return (linha["id"],), linha.get("last_validated")
    if arq == MEDIDOR_INTEGRACAO:
        inicio = linha.get("started_at")
        instante = linha.get("ended_at") or linha.get("ts") or inicio
        ciclo = inicio or linha.get("attempt_id") or linha.get("agent_id") or instante
        return (linha.get("task_id") or linha["task"], ciclo), instante
    evento = linha["event"]
    tentativa = linha.get("attempt_id")
    if not tentativa and evento not in ("created", "accepted"):
        tentativa = linha.get("ts")
    return (linha["task"], evento, tentativa), linha.get("ts")


def data_do_registro(valor):
    if not isinstance(valor, (str, datetime)):
        raise ValueError("entrada divergente sem data")
    data = datetime.fromisoformat(valor.replace("Z", "+00:00")) if isinstance(valor, str) else valor
    if data.tzinfo is None:
        raise ValueError("entrada divergente sem fuso na data")
    return data


def uniao_registro(arq, *textos, ancestral=""):
    """União por multiplicidade máxima, disputando somente deltas divergentes."""
    from collections import Counter, defaultdict
    pais = [entradas_do_registro(arq, texto) for texto in textos]
    base = entradas_do_registro(arq, ancestral)
    serial = lambda linha: json.dumps(linha, sort_keys=True, default=str)
    linhas = {serial(l): l for grupo in [base, *pais] for l in grupo}
    por_chave = defaultdict(set)
    for l in linhas.values():
        k, _ = chave_e_data(arq, l)
        por_chave[k].add(serial(l))
    saida = Counter()
    contagens = [Counter(map(serial, grupo)) for grupo in pais]
    ancestral_counts = Counter(map(serial, base))
    for k, variantes in por_chave.items():
        escolhidas = set(variantes)
        # A divergence requires distinct new variants on both sides. Common copies
        # and inherited copies remain, with the maximum multiplicity of either parent.
        deltas = []
        for c in contagens:
            deltas.append({s for s in variantes if c[s] and not ancestral_counts[s]})
        comuns = set.intersection(*deltas) if deltas else set()
        exclusivas = [d - comuns for d in deltas]
        disputa = len(exclusivas) >= 2 and any(a and b for i, a in enumerate(exclusivas) for b in exclusivas[i+1:])
        if disputa:
            candidatos = set().union(*exclusivas)
            maxima = []
            for side in exclusivas:
                if not side:
                    continue
                dated = []
                for s in side:
                    _, d = chave_e_data(arq, linhas[s])
                    try:
                        dated.append((data_do_registro(d), s))
                    except ValueError as e:
                        raise ValueError(f"{e}: {k}") from None
                maxima.append(max(dated))
            if len(maxima) > 1 and maxima[-1][0] == maxima[-2][0]:
                raise ValueError(f"entrada divergente com a mesma data: {k}")
            escolhidas -= candidatos
            escolhidas.add(max(maxima)[1])
        for s in escolhidas:
            saida[s] = max([ancestral_counts[s], *(c[s] for c in contagens)])
    resultado = {}
    for s in sorted(saida):
        for i in range(saida[s]):
            resultado[(chave_e_data(arq, linhas[s])[0], s, i)] = linhas[s]
    return resultado


def confere_registros_integracao(merge, pais, conflitos):
    comum = git("merge-base", *pais).stdout.strip()
    for arq in REGISTROS_INTEGRACAO:
        lados = [conteudo_em(pai, arq) for pai in pais]
        ancestral = conteudo_em(comum, arq)
        if arq not in conflitos and (lados[0] == lados[1] or ancestral in lados):
            continue
        try:
            esperado = uniao_registro(arq, *lados, ancestral=ancestral)
            resolvido = conteudo_em(merge, arq)
            linhas = entradas_do_registro(arq, resolvido)
            from collections import Counter
            canon = lambda seq: Counter(json.dumps(l, sort_keys=True, default=str) for l in seq)
            if canon(esperado.values()) != canon(linhas):
                raise ValueError("a resolução precisa conter exatamente a união das entradas dos dois pais")
        except Exception as e:
            raise Parou(f"{arq}: {e}") from None


def confere_apendices_prova(merge, folha, dados):
    """Só a folha e os apêndices identificados desse aceite podem suceder ao merge."""
    commits = git("rev-list", f"{merge}..HEAD").stdout.split()
    mudados = {p for sha in commits for p in git("diff-tree", "-r", "--no-commit-id", "--no-renames",
                                               "--name-only", "-z", sha).stdout.split("\0") if p}
    fora = mudados - {folha, METRICAS_INTEGRACAO, MEDIDOR_INTEGRACAO}
    if fora:
        raise Parou(f"mudança após a resolução fora da prova: {cita(sorted(fora))}")
    for arq in (METRICAS_INTEGRACAO, MEDIDOR_INTEGRACAO):
        original = conteudo_em(merge, arq)
        final = conteudo_em("HEAD", arq)
        if not final.startswith(original):
            raise Parou(f"{arq}: a prova não pode substituir entradas do merge")
        try:
            extras = entradas_do_registro(arq, final[len(original):])
        except ValueError as e:
            raise Parou(f"{arq}: recibo inválido ({e})") from None
        if arq == METRICAS_INTEGRACAO:
            esperado = {"event": "accepted", "task": dados["id"], "attempt_id": dados.get("accepted_attempt_id"),
                        "acceptance_record_digest": dados.get("acceptance_record_digest")}
        else:
            esperado = {"task_id": dados["id"], "accepted": True}
        if len(extras) > 1 or any(not all(e.get(k) == v for k, v in esperado.items()) for e in extras):
            raise Parou(f"{arq}: só o apêndice do aceite da folha de resolução pode suceder ao merge")


def confere_folha_integracao(merge, conflitos):
    import folha
    import ja_passou

    nomes = git("diff", "--diff-filter=A", "--name-only", "-z", merge, "HEAD", "--", "cvg/tasks", "tasks").stdout
    candidatas = []
    for arq in filter(None, nomes.split("\0")):
        caminho = Path(arq)
        if caminho.parent.as_posix() not in ("cvg/tasks", "tasks") or not re.fullmatch(r"T-\d{8}-.+\.md", caminho.name):
            continue
        texto = conteudo_em("HEAD", arq)
        if folha.secao(texto, "Merge de integração").strip() == merge:
            candidatas.append((arq, texto))
    if len(candidatas) != 1:
        raise Parou(f"merge {merge[:7]} com conflitos em {cita(conflitos)}; apresente uma folha aceita vinculada ao merge")
    arq, texto = candidatas[0]
    dados, erro = folha.frontmatter_de(texto)
    ident = Path(arq).stem
    if erro or not dados or dados.get("id") != ident or not spec_assinado(texto):
        raise Parou(f"{arq}: a folha de resolução precisa estar assinada")
    if dados.get("accepted") is not True or dados.get("accepted_tier") != 1:
        raise Parou(f"{arq}: a folha de resolução precisa de aceite Tier 1 em checkout limpo")
    escopo = []
    for chave in ("touches_paths", "creates_paths"):
        caminhos = dados.get(chave, [])
        if not isinstance(caminhos, list) or not all(isinstance(p, str) for p in caminhos):
            raise Parou(f"{arq}: cerca da folha inválida")
        escopo.extend(caminhos)
    if sorted(escopo) != conflitos:
        raise Parou(f"{arq}: a cerca da folha precisa conter exatamente os conflitos {cita(conflitos)}")
    confere_apendices_prova(merge, arq, dados)

    comum = Path(git("rev-parse", "--path-format=absolute", "--git-common-dir").stdout.strip())
    tentativa = dados.get("accepted_attempt_id")
    if not isinstance(tentativa, str) or not re.fullmatch(r"[a-zA-Z0-9-]+", tentativa):
        raise Parou(f"{arq}: tentativa de aceite inválida")
    recibo = comum / "cvg-recibos" / ident / f"{tentativa}.json"
    try:
        r = subprocess.run(["taskspec", "status", arq, "--json"], capture_output=True, text=True, check=True,
                           env={**ENV, "TASKSPEC_BACKLOG_DIR": str(Path(arq).parent),
                                "TASKSPEC_ACCEPTANCE_DIR": str(comum / "cvg-recibos")})
        status = json.loads(r.stdout)
        auth, aceite = status["authorization"], status["acceptance"]
        if (status["contract"] != "TaskStatus/v1" or status["task_id"] != ident or auth["tier"] != 1
                or auth["verification"] != "verified" or auth["stale"] is not False
                or aceite["accepted"] is not True or aceite["record_matches"] is not True):
            raise ValueError("assinatura ou recibo não conferem")
        base = json.loads(recibo.read_text())["subject"]["base_commit"]
        if (not re.fullmatch(r"[0-9a-f]{40,64}", base)
                or git("merge-base", "--is-ancestor", merge, base, ok=True).returncode
                or git("merge-base", "--is-ancestor", base, "HEAD", ok=True).returncode):
            raise ValueError("o checkout aceito precisa partir da resolução e estar neste branch")
        # A base do aceite precisa conter a assinatura da própria folha, anterior ao carimbo.
        assinatura, _ = folha.frontmatter_de(conteudo_em(base, arq))
        if (not assinatura or not dados.get("signed_off_sig")
                or assinatura.get("signed_off_sig") != dados["signed_off_sig"]):
            raise ValueError("a base do aceite não contém a assinatura da resolução")
    except (OSError, ValueError, TypeError, KeyError, subprocess.CalledProcessError) as e:
        raise Parou(f"{arq}: não consegui conferir o aceite em checkout limpo ({e})") from None

    # O marcador externo só é gravado por folha.py depois de a avaliação no checkout limpo passar.
    commit_avaliado = None
    registro = None
    for sha in git("rev-list", "--first-parent", f"{base}..HEAD").stdout.split() + [base]:
        if git("diff", "--quiet", sha, base, "--", *conflitos, ok=True).returncode:
            continue
        marcador = comum / "folha" / "ja-passou" / f"{sha}.json"
        try:
            dado = json.loads(marcador.read_text())
        except (OSError, ValueError):
            continue
        if isinstance(dado, dict) and dado.get("commit") == sha and isinstance(dado.get("rodou"), list):
            commit_avaliado, registro = sha, dado
            break
    if commit_avaliado is None:
        raise Parou(f"{arq}: falta o registro do aceite em checkout limpo deste merge")

    produto = [p for p in conflitos if p.startswith("src/")]
    if produto:
        testes = dados.get("tests") or {}
        caminhos = testes.get("paths", []) if isinstance(testes, dict) else []
        # Testes existentes podem ser declarados para leitura sem ampliar a cerca de escrita.
        caminhos = caminhos or re.findall(r"^- (\S+)$", folha.secao(texto, "Testes da resolução"), re.M)
        rodaram = ja_passou.cobertos_unidade(registro["rodou"])
        rodaram.update(p for p, grep in ja_passou.cobertos_telas(registro["rodou"]) if grep is None)
        raiz = Path.cwd()
        for caminho in produto:
            if not any(isinstance(t, str) and t in rodaram and folha.caminho_relativo(t)
                       and ja_passou.afetado(t, {caminho}, raiz) and Path(t).is_file() for t in caminhos):
                raise Parou(f"{arq}: falta teste ligado e executado no aceite para {caminho}")
    return arq


def confere_integracao(origem, antigos):
    """Confere a procedência e reproduz o merge sem alterar a árvore da entrega."""
    ref = f"refs/heads/{origem}"
    if origem == BASE or git("check-ref-format", ref, ok=True).returncode:
        raise Parou(f"origem da integração inválida: {origem}")
    remoto = git("ls-remote", "--exit-code", "--refs", "origin", ref, ok=True)
    if remoto.returncode:
        raise Parou(f"não consegui confirmar {ref} no origin")
    fonte = remoto.stdout.split("\t", 1)[0]
    url = git("config", "--get", "remote.origin.url").stdout.strip()
    repo = re.fullmatch(r"(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)"
                        r"([\w.-]+/[\w.-]+?)(?:\.git)?/?", url)
    if not repo:
        raise Parou("origin precisa apontar para um repositório do GitHub para conferir a integração")
    base = git("rev-parse", f"refs/remotes/origin/{BASE}").stdout.strip()
    linha = git("log", "--first-parent", "--merges", "-1", "--format=%H %P", "HEAD").stdout.split()
    head, *pais = linha or [git("rev-parse", "HEAD").stdout.strip()]
    depois = set(git("rev-list", f"{head}..HEAD").stdout.split())
    for sha in antigos:
        if sha not in depois and (sha != head or len(pais) != 2):
            if git("merge-base", "--is-ancestor", sha, fonte, ok=True).returncode:
                raise Parou(f"commit {sha[:7]} não está na origem {origem}")
    if len(pais) != 2 or set(pais) != {base, fonte}:
        raise Parou(f"commit {head[:7]} precisa ser o merge das pontas de {BASE} e {origem} no origin")

    # Git 2.34 ainda não tem merge-tree --write-tree. A cópia tem índice e configuração próprios.
    with tempfile.TemporaryDirectory(prefix="entrega-integracao-") as copia:
        git("clone", "-q", "--shared", "--no-checkout", ".", copia)
        prefixo = ("-C", copia, "-c", "core.hooksPath=/dev/null", "-c", "core.attributesFile=/dev/null")
        git(*prefixo, "checkout", "-q", "--detach", pais[0])
        r = git(*prefixo, "-c", "user.name=Factory", "-c", "user.email=factory@localhost",
                "merge", "--no-commit", "--no-ff", pais[1], ok=True)
        conflitos = []
        if r.returncode:
            out = git(*prefixo, "diff", "--name-only", "--diff-filter=U", "-z").stdout
            conflitos = sorted(set(filter(None, out.split("\0"))))
            if not conflitos:
                raise Parou(f"não consegui reproduzir o merge {head[:7]}: {cauda(r)}")
        if conflitos:
            # Unmerged entries cannot be written as a tree. Remove only those index entries;
            # every remaining stage-0 entry still participates in the tree comparison.
            git(*prefixo, "update-index", "--force-remove", "--", *conflitos)
        esperado = git(*prefixo, "write-tree").stdout.strip()
        obtido = git("rev-parse", f"{head}^{{tree}}").stdout.strip()
        if esperado != obtido:
            arquivos = git(*prefixo, "diff", "--no-renames", "--name-only", "-z", esperado, obtido).stdout
            nomes = sorted(set(filter(None, arquivos.split("\0"))) - set(conflitos))
            if nomes:
                raise Parou(f"merge {head[:7]} introduz mudança fora da junção em {cita(nomes)}")
    confere_registros_integracao(head, pais, conflitos)
    resolucao = (conflitos, confere_folha_integracao(head, conflitos)) if conflitos else None
    if depois and not resolucao:
        raise Parou(f"commit {next(sha for sha in antigos if sha in depois)[:7]} não está na origem {origem}")

    for sha in antigos:
        if sha == head or sha in depois:
            continue
        arquivos = git("diff-tree", "-r", "-c", "--no-renames", "--no-commit-id", "--name-only", "-z", sha).stdout
        if not any(e_produto(x) for x in arquivos.split("\0") if x):
            continue
        endpoint = f"repos/{repo[1]}/commits/{sha}/pulls"
        r = roda(["gh", "api", "--paginate", "--slurp", "--hostname", "github.com", endpoint], ok=True)
        if r.returncode:
            raise Parou(f"commit {sha[:7]}: não consegui conferir o PR no GitHub: {cauda(r)}")
        try:
            juntado = any(
                pr.get("merged_at") and re.fullmatch(r"[0-9a-f]{40,64}", pr.get("merge_commit_sha") or "")
                and git("merge-base", "--is-ancestor", sha, pr["merge_commit_sha"], ok=True).returncode == 0
                and git("merge-base", "--is-ancestor", pr["merge_commit_sha"], fonte, ok=True).returncode == 0
                for pagina in json.loads(r.stdout) for pr in pagina
            )
        except (ValueError, TypeError, AttributeError):
            raise Parou(f"commit {sha[:7]}: resposta inválida ao conferir PR no GitHub") from None
        if not juntado:
            raise Parou(f"commit {sha[:7]} de produto sem PR já juntado na origem {origem}")
    passo(f"integração de {origem}: procedência e merge conferidos")
    return base, head if resolucao else None, resolucao



def entrega_com_checagem(a, cab=None):
    if a.comentario_entrega is not None:
        erros = comentario_entrega.valida(a.comentario_entrega)
        if erros:
            raise Parou("comentário de entrega inválido: " + "; ".join(erros))
    passo("conferindo árvore, branch e base real")
    if git("status", "--porcelain").stdout.strip():
        raise Parou("árvore suja; faça commit ou guarde o que está aberto antes")
    r = git("symbolic-ref", "-q", "--short", "HEAD", ok=True)
    if r.returncode:
        raise Parou("HEAD destacado; saia de uma branch de trabalho")
    branch = r.stdout.strip()
    if branch == BASE:
        raise Parou(f"você está na {BASE}; a entrega sai de uma branch de trabalho")
    git("fetch", "-q", "origin")
    if git("rev-parse", "--verify", "-q", f"origin/{branch}", ok=True).returncode == 0:
        atras = git("rev-list", "--cherry-pick", "--right-only", "--count", f"HEAD...origin/{branch}").stdout.strip()
        if atras != "0":
            raise Parou(f"origin/{branch} tem {atras} commit(s) que não estão aqui; atualize o branch antes")

    if a.base:  # escolhida por escrito: tem de existir no origin, não precisa ser a principal
        if git("ls-remote", "--exit-code", "origin", f"refs/heads/{BASE}", ok=True).returncode:
            raise Parou(f"a base {BASE} (--base) não existe no origin; nada foi publicado")
    else:
        real = "?"
        for linha in git("ls-remote", "--symref", "origin", "HEAD").stdout.splitlines():
            if linha.startswith("ref: "):
                real = linha[5:].split("\t")[0].replace("refs/heads/", "", 1)
        if real != BASE:
            raise Parou(f"a base real do origin é '{real}', não {BASE}; nada foi publicado")
    antigo = git("rev-list", "--reverse", "--topo-order", f"origin/{BASE}..HEAD").stdout.split()
    if not antigo:
        raise Parou(f"nada a entregar: o branch não tem commit além de {BASE}")
    outros = [x.strip() for x in git("branch", "-r", "--contains", antigo[0]).stdout.splitlines() if "->" not in x]
    outros = [b for b in outros if b not in (f"origin/{BASE}", f"origin/{branch}")]
    merge_com_prova = resolucao = None
    if a.integra_de is not None:
        base_integracao, merge_com_prova, resolucao = confere_integracao(a.integra_de, antigo)
    elif outros:
        raise Parou(f"o commit mais antigo da entrega já está em {', '.join(outros)}; a base não é {BASE}")
    confere_spec(merge_com_prova)
    bloco, chamam = confere_prova(a.sem_tarefa, resolucao)
    if a.so_spec:  # só a conferência: nenhuma publicação
        if bloco:
            print(bloco, flush=True)
        return 0
    ok = le_ok(a.ok_do_dono) if chamam and a.ok_do_dono is not None else None  # antes de qualquer gh e de qualquer push
    pr = pr_de(branch)
    if pr and pr["baseRefName"] != BASE:
        raise Parou(f"o PR #{pr['number']} aponta para '{pr['baseRefName']}', não {BASE}; nada foi publicado")
    antes = espera_de(pr.get("body")) if pr else None  # a espera que o PR já tinha, antes desta chamada

    titulo = a.titulo or git("log", "-1", "--format=%s").stdout.strip()
    try:
        texto = le(a.corpo) if a.corpo else git("log", "-1", "--format=%b").stdout
    except OSError as e:
        raise Parou(f"não consegui ler o corpo {a.corpo}: {e.strerror}")
    exige = tem_workflow() and not a.sem_ci

    for rodada in range(1, 4):
        git("fetch", "-q", "origin")
        if a.integra_de is not None:
            if git("rev-parse", f"origin/{BASE}").stdout.strip() != base_integracao:
                raise Parou(f"{BASE} andou; refaça o merge da integração e confira a prova novamente")
            nova = None
        else:
            nome = nome_do_projeto()
            if git("rev-list", "--merges", f"origin/{BASE}..HEAD").stdout.strip():
                passo(f"rodada {rodada}: branch já tem merge; merge de origin/{BASE} (histórico não é reescrito)")
                merge(nome)
            else:
                passo(f"rodada {rodada}: rebase em origin/{BASE}")
                rebase(nome)
            nova = versao(a.bump, a.nota or titulo)
        head = git("rev-parse", "HEAD").stdout.strip()
        passo(f"push de {head[:7]}" + (f" (versão {nova})" if nova else ""))
        git("push", "--force-with-lease", "-u", "origin", "HEAD")
        novo, conteudo, liberado = bloco, None, None
        if chamam:  # com risco, o bloco guarda a espera; o ok só vale para o que já estava à espera
            import evidencia  # import tardio, como em confere_prova
            try:  # depois do rebase e da versão: o que o PR muda no produto
                conteudo = evidencia.conteudo(Path.cwd(), f"origin/{BASE}", "HEAD")
            except SystemExit as e:
                raise Parou(f"não consegui calcular o conteúdo do PR: {' '.join(str(e.code).split())}")
            mesmo = antes is not None and antes[0] == conteudo
            hora = antes[1] if mesmo else datetime.now(timezone.utc)  # a primeira vez em que o conteúdo ficou à espera
            if ok is not None:
                texto_ok, em = ok
                if mesmo and (em is None or em > hora):
                    liberado = texto_ok
                elif em is not None and em <= hora:
                    passo("O ok informado é de antes deste conteúdo.")
            novo = com_linhas(bloco, [f"<!-- factory:espera {conteudo} {hora.isoformat(timespec='seconds')} -->",
                                      "**Espera o ok do dono antes do merge.**", ""])
        pr = pr_de(branch)
        if pr is None:
            passo("abrindo PR")
            roda(["gh", "pr", "create", "--base", BASE, "--head", branch, "--title", titulo, "--body-file",
                  arquivo_temporario(monta(novo, texto))])
        elif novo and bloco_de(pr.get("body") or "") != novo:
            passo("trocando o bloco de evidência do PR (o resto do texto fica)")
            roda(["gh", "pr", "edit", str(pr["number"]), "--body-file",
                  arquivo_temporario(monta(novo, resto_do_corpo(pr.get("body"))))])
        passo("esperando checks")
        info = espera(a, branch, head, exige)
        git("fetch", "-q", "origin")
        if git("merge-base", "--is-ancestor", f"origin/{BASE}", "HEAD", ok=True).returncode:
            passo(f"{BASE} andou durante o CI; refaço a rodada")
            continue
        if info.get("mergeable") == "CONFLICTING":
            raise Parou(f"PR #{info['number']} conflita com {BASE} sem a {BASE} ter andado; resolva à mão")
        if chamam:  # a parada fica aqui, no lugar do merge
            if liberado is None:
                passagens.entra("pr", modo="humano", **identidade_do_passo(cab))  # SPEC 442: o gate pr espera a pessoa
                print(f"ENTREGA=ESPERA pr={info['number']} conteudo={conteudo}: {chamam}. Pergunte ao dono num item e "
                      "rode de novo com --ok-do-dono item-<n>:<evento da resposta>", flush=True)
                return 3
            novo_ok = com_linhas(bloco, [f"**Ok do dono:** {liberado}", ""])
            if bloco_de(info.get("body") or "") != novo_ok:
                passo("registrando o ok do dono no PR")
                roda(["gh", "pr", "edit", str(info["number"]), "--body-file",
                      arquivo_temporario(monta(novo_ok, resto_do_corpo(info.get("body"))))])
        passo("mergeando")
        roda(["gh", "pr", "merge", str(info["number"]), "--squash" if a.squash else "--merge",
              "--match-head-commit", head])
        grava_entrega(a.pedido, hora_iso_z())  # logo depois do merge: a conta da tarefa usa pedido e merge
        passagens.entrega_concluida(**identidade_do_passo(cab))  # SPEC 442: o merge leva a tarefa até release
        print(f"ENTREGA=OK pr={info['number']} sha={head} versao={nova or '-'}", flush=True)
        if nova and e_da_factory():
            publica_release(nova)
        return 0
    raise Parou(f"{BASE} andou nas 3 rodadas seguidas; tente de novo")


def main(argv):
    global BASE
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--bump", choices=["patch", "minor", "major", "nenhum"], help="obrigatório, salvo com --so-spec")
    p.add_argument("--so-spec", action="store_true",
                   help="só confere spec e prova, e imprime o bloco de evidência; não publica nada")
    p.add_argument("--sem-tarefa", metavar="MOTIVO",
                   help="publica o que ficou sem prova (desfazer, configuração, arquivo gerado)")
    p.add_argument("--base", metavar="BRANCH", help="entrega nesta base, em vez da principal (tem de existir no origin)")
    p.add_argument("--integra-de", metavar="BRANCH", help="confere um merge local da origem já entregue no GitHub")
    p.add_argument("--ok-do-dono", metavar="OK", help="resposta do dono com risco: item-<n>:<evento> (Orca) ou "
                   "\"chat: <texto>\"; vale só para o conteúdo que já estava à espera, depois da espera")
    p.add_argument("--titulo", help="título do PR (padrão: assunto do último commit)")
    p.add_argument("--nota", metavar="TEXTO", help="entrada do histórico da Factory (padrão: o título do PR)")
    p.add_argument("--corpo", help="arquivo com o corpo do PR (padrão: corpo do último commit)")
    p.add_argument("--squash", action="store_true", help="merge por squash (padrão: merge commit)")
    p.add_argument("--intervalo", type=float, default=60, help="segundos entre leituras dos checks")
    p.add_argument("--espera-checks", type=float, default=300, help="segundos até aparecer um CheckRun verde")
    p.add_argument("--limite", type=float, default=3600, help="segundos no total esperando os checks")
    p.add_argument("--sem-ci", action="store_true", help="não exigir CheckRun verde mesmo com workflow")
    p.add_argument("--comentario-entrega", help="texto para comentário da supervisão; valida antes do merge, sem publicar")
    a = p.parse_args(argv)
    if not a.so_spec and not a.bump:
        p.error("--bump é obrigatório (ou --so-spec)")
    if a.integra_de is not None and (a.squash or a.bump not in (None, "nenhum")):
        p.error("--integra-de exige histórico preservado e --bump nenhum ou --so-spec")
    a.corpo = os.path.abspath(a.corpo) if a.corpo else None  # antes do chdir: caminho relativo ao cwd do usuário
    a.sem_tarefa = " ".join((a.sem_tarefa or "").split())  # motivo em branco não vale
    if a.integra_de is not None and a.sem_tarefa:
        p.error("--integra-de exige prova de entrega e não aceita --sem-tarefa")
    if a.base:
        BASE = a.base
    try:
        return entrega(a)
    except Parou as e:
        if em_rebase():
            git("rebase", "--abort", ok=True)
        print(f"ENTREGA=PAROU {e}", flush=True)
        return 1


if __name__ == "__main__":
    if sys.argv[1:2] == ["--junta-medidor"] and len(sys.argv) == 5:  # driver do git: antes do argparse, fora do --help
        sys.exit(junta_medidor_cli(*sys.argv[2:5]))
    sys.exit(main(sys.argv[1:]))
