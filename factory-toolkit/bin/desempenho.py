#!/usr/bin/env python3
"""Parecidas e estimativa antes de começar; previsto x real ao terminar.

semelhantes <projeto> --pedido <arquivo ou texto>
estima <projeto> <tarefa> --pontos N --razao '<frase>' --pedido <arquivo ou texto>
       [--revisao '<o que houve>' --causa <código>]
compara <projeto> <tarefa> [--medidor <runs.jsonl>]…
fecha <projeto> <tarefa> [--causa <código> --minutos N --nota '<frase>']
      [--licao '<frase>' --onde <skill> | --sem-licao '<motivo>', só sem incidente]
      [--medidor <runs.jsonl>]…
padroes
confere-licoes [--geral] [--listar]  lições sem evidência em skill (sai 1 se houver alguma;
                                     --listar: só as identidades das pendências, sai 0)
repara-licao <identidade> --onde <skill> --regra '<frase>'
                           põe evidência numa lição antiga; não mexe no que já está
trava <id> --tarefa N      grava o número da tarefa numa trava pedida (travas-a-fazer/)

Sem modelo e sem rede. Os dados ficam em arquivos de só acréscimo, fora do git.
"""

import argparse
import fcntl
import hashlib
import importlib.util
import json
import math
import os
import posixpath
import re
import shlex
import statistics
import subprocess
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

FATOS = ("estimativa", "revisao", "assume", "causa", "licao", "sem-licao", "faixa", "entrega")

CAUSAS = {
    "vaga": "Esperou vaga ou memória",
    "github": "Esperou o GitHub",
    "parada": "Ficou parada",
    "outra": "Esperou outra tarefa",
    "juiz": "JUIZ desnecessário",
    "testes": "Testes demais",
    "preparo": "Refeita por preparo",
    "codigo": "Refeita por código",
    "pressa": "Pressa",
    "escopo": "Escopo cresceu",
    "partes": "Muitas partes, conferidas uma a uma",
    "ferramenta": "Ferramenta quebrada",
}
ESCALA = (1, 2, 3, 5, 8, 13, 21)
LISTA = Path(__file__).resolve().parent.parent / "factories.yaml"
SEM_FACTORY = "sem-factory"  # projeto fora de qualquer factory: não lê a lista
RAIZES = "FABRICA_FACTORY_ROOTS"  # pastas onde achar factory fora da lista; ":" separa; vazia não procura
PROFUNDIDADE = 3  # a pasta de uma factory fica até tantos níveis abaixo da raiz
MARCAS = ("factory/factory.yaml", "factory/runs.jsonl")
ID_VALIDO = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
SECAO = "## Quanto vale e quanto testar"

VAZIAS = set(
    "a o as os um uma uns umas de da do das dos em no na nos nas por para com sem que "
    "e ou se ao aos mais menos como quando onde sobre ate entre cada todo toda todos "
    "todas ja nao sim ser foi esta este isso essa esse seu sua seus suas meu minha "
    "pelo pela pelos pelas so tem ter fazer fica ficar item tarefa".split()
)
SUFIXOS = (
    "mente coes cao ados adas ado ada idos idas ido ida ando endo indo ar er ir es s"
).split()
TIPOS = {
    tipo: chaves.split()
    for tipo, chaves in (
        (
            "ajuste",
            "alinh tir remov troc cor bot icon posic recolh enxut cort larg altur marg "
            "espac desloc cima baix lad movimen renom fix",
        ),
        ("texto", "readm texto fras docum term descric rotul mensag imag traduc"),
        ("defeito", "erro falh 404 duplic regres corrig consert engan recu quebr perd "
                    "sum repet trav"),
        ("refaz", "redesen visual bonit desenh melhor profis"),
        ("cria", "impleme nov cri modul fas complet onboard kanban exten gamific visao "
                 "aba fluxo grafic"),
        ("decide", "spec pesqui anali revi investi test comp decid"),
    )
}
RISCO = re.compile(
    r"(?<![a-z0-9])(?:migr|login|senha|token|credencia|permiss|rls|pagament|banco|"
    r"dinheiro)[a-z0-9]*"
)
APAGA = re.compile(r"(?<![a-z0-9])(?:apag|exclu)[a-z0-9]*")
GUARDADO = re.compile(r"(?<![a-z0-9])(?:dado|registro|tabela|banco|cadastro|historico)")

# campo do fato, chave no `supervisor_sessao` do medidor, variável de ambiente
SESSAO = (
    ("sessao", "claude", "CLAUDE_CODE_SESSION_ID"),
    ("orca", "orca", "ORCA_AGENT_SESSION_ID"),
)
PARADOS = ("waiting", "needs_you")  # estados do item no Orca que são pausa
PRAZO_ORCA_S = 30
PADRAO_TAREFAS = 3  # causa que aparece em tantas tarefas vira proposta...
PADRAO_MINUTOS = 60  # ...ou que custa tantos minutos
_orca = {}  # item: (quando li, mudanças de estado ou None se não deu para ler)


class Falha(Exception):
    pass


# --- projetos ------------------------------------------------------------------


def factories():
    """{id: [repositórios]} do factories.yaml desta Factory; None se não deu para ler."""
    try:
        import yaml

        lista = yaml.safe_load(LISTA.read_text(encoding="utf-8"))
        if not isinstance(lista, list) or not lista:
            return None
        achadas = {}
        for f in lista:
            ident, repos = f["id"], f.get("repos")
            if not isinstance(ident, str) or not ident:
                return None
            repos = repos if isinstance(repos, list) else []
            achadas[ident] = [r for r in repos if isinstance(r, str)]
        return achadas
    except Exception:  # qualquer falha: quem grava recusa, a trava segue lendo
        return None


def apelidos(lista):
    """{nome aceito: id}; repositório com o nome de um `id` perde para o `id`."""
    dos_repos = {r: i for i, repos in lista.items() for r in repos}
    return {**dos_repos, **{i: i for i in lista}}


def id_valido(ident):
    return isinstance(ident, str) and ident != SEM_FACTORY and ID_VALIDO.fullmatch(ident) is not None


def slug(nome):
    """Id tirado do nome da pasta: sem acento, minúsculas, o resto vira '-'. None se não serve."""
    ascii_ = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode()
    ident = re.sub(r"[^a-z0-9]+", "-", ascii_.lower()).strip("-")
    return ident if id_valido(ident) else None


def raizes_de_busca():
    """Pastas onde procurar factories fora da lista: FABRICA_FACTORY_ROOTS (vazia não procura);
    sem a variável, a pasta pessoal."""
    if RAIZES not in os.environ:
        return [Path.home().resolve()]
    return [Path(r).expanduser().resolve() for r in os.environ[RAIZES].split(":") if r]


def tem_marca(pasta):
    return any(os.path.isfile(pasta / marca) for marca in MARCAS)


def pastas_com_marca(pasta, nivel=1):
    """Pastas com uma das MARCAS até PROFUNDIDADE níveis abaixo de `pasta`. Não entra numa pasta achada,
    nem em pasta que começa com ponto ou é node_modules, nem segue link."""
    if nivel > PROFUNDIDADE:
        return []
    try:
        with os.scandir(pasta) as it:
            entradas = sorted(it, key=lambda e: e.name)
    except OSError:  # sumiu ou sem permissão: não há o que achar ali
        return []
    achadas = []
    for e in entradas:
        filho = Path(e.path)
        if e.name.startswith(".") or e.name == "node_modules" or os.path.islink(filho):
            continue
        if not os.path.isdir(filho):
            continue
        if tem_marca(filho):
            achadas.append(filho)
        else:
            achadas += pastas_com_marca(filho, nivel + 1)
    return achadas


def id_do_factory_yaml(pasta):
    """O id de factory/factory.yaml se for válido; None se não há o arquivo, não lê ou o id não serve."""
    import yaml  # a mesma dependência da lista central

    try:
        dados = yaml.safe_load((pasta / "factory/factory.yaml").read_text(encoding="utf-8"))
    except (OSError, ValueError, yaml.YAMLError):
        return None
    ident = dados.get("id") if isinstance(dados, dict) else None
    return ident if id_valido(ident) else None


def projeto_achado(pasta):
    """O que se sabe de uma pasta com marca, ou None se não conta. A worktree vale pelo repositório
    principal; sem git, ou com git sem commit, a pasta só conta com factory/factory.yaml."""
    principal, historico = pasta, None
    if os.path.exists(pasta / ".git"):
        comum = git(pasta, "rev-parse", "--path-format=absolute", "--git-common-dir")
        if comum and Path(comum.strip()).name == ".git":
            principal = Path(comum.strip()).parent
        commits = git(pasta, "rev-list", "--max-parents=0", "HEAD")
        historico = tuple(sorted(commits.split())) if commits else None
    if historico is None and not os.path.isfile(pasta / "factory/factory.yaml"):
        return None
    return {
        "principal": principal.resolve(),
        "historico": historico,
        "yaml": id_do_factory_yaml(pasta),
        "nome": principal.name,
        "pasta": slug(principal.name),
    }


def identidade_propria(achada, centrais):
    """O id que a pasta declara por si: a lista central (pelo nome da pasta ou pelo id do factory.yaml),
    ou o do factory.yaml. None se não declara: a cópia sem factory.yaml leva o id da história."""
    for nome in (achada["nome"], achada["yaml"]):
        if nome in centrais:
            return centrais[nome]
    return achada["yaml"]


def id_da_historia(membros, centrais):
    """Id de quem não declara o próprio, entre os de uma mesma história (commit raiz): o da lista central,
    senão o factory.yaml do primeiro que o tem, senão o nome da pasta do mais raso."""
    declarados = [i for i in (identidade_propria(a, centrais) for a in membros) if i]
    for ident in declarados:
        if ident in centrais.values():
            return ident
    if declarados:
        return declarados[0]
    return next((a["pasta"] for a in membros if a["pasta"]), None)


def factories_achadas(lista):
    """{id: [nomes]} das factories achadas nas raízes de busca. Factory.yaml com id próprio é factory
    própria, mesmo com a história de outra; só a cópia sem factory.yaml se junta pelo commit raiz. O id pode
    ser o de uma factory da lista central, e nesse caso ela não é nova."""
    centrais = apelidos(lista)
    achados = {}
    for raiz in raizes_de_busca():
        for pasta in pastas_com_marca(raiz):
            achada = projeto_achado(pasta)
            if achada:
                achados.setdefault(achada["principal"], achada)
    ordem = sorted(achados.values(), key=lambda a: (len(a["principal"].parts), str(a["principal"])))
    historias = {}
    for achada in ordem:
        historias.setdefault(achada["historico"] or achada["principal"], []).append(achada)
    achadas = {}
    for membros in historias.values():
        da_historia = id_da_historia(membros, centrais)
        for achada in membros:
            ident = identidade_propria(achada, centrais) or da_historia
            if ident:
                achadas.setdefault(ident, {ident}).add(achada["nome"])
    return {ident: sorted(nomes) for ident, nomes in achadas.items()}


def id_do_projeto(nome):
    """O `id` que se grava para `nome`: a lista central primeiro, depois as factories achadas nas raízes.
    Recusa o que não acha e o nome que é de mais de uma factory."""
    if nome == SEM_FACTORY:
        return nome
    lista = factories()
    if lista is None:
        raise Falha(
            f"não li a lista de projetos em {LISTA} (ausente, ilegível ou sem `id`): "
            "nada é gravado sem ela"
        )
    ids = apelidos(lista)
    if nome in ids:
        return ids[nome]
    achadas = factories_achadas(lista)
    por_nome = {}
    for ident, nomes in achadas.items():
        for n in nomes:
            por_nome.setdefault(n, set()).add(ident)
    por_nome.update({ident: {ident} for ident in achadas})  # o id vale mais que o nome de outra pasta
    if nome in por_nome:
        if len(por_nome[nome]) > 1:
            raise Falha(
                f"'{nome}' é nome de mais de uma factory ({', '.join(sorted(por_nome[nome]))}): use o id"
            )
        return next(iter(por_nome[nome]))
    existem = []
    for ident, repos in lista.items():
        outros = ", ".join(repos) if set(repos) - {ident} else ""
        existem.append(f"{ident} ({outros})" if outros else ident)
    for ident, nomes in achadas.items():
        if ident not in lista:
            outros = ", ".join(n for n in nomes if n != ident)
            existem.append(f"{ident} ({outros})" if outros else ident)
    raise Falha(
        f"o projeto '{nome}' não existe. Existem: "
        f"{', '.join([*existem, SEM_FACTORY])}. Projeto novo entra com factory/factory.yaml na pasta dele"
    )


# --- dados ---------------------------------------------------------------------


def pasta() -> Path:
    destino = Path(
        os.environ.get("FABRICA_DESEMPENHO_DIR") or Path.home() / ".local/share/factory"
    )
    destino.mkdir(parents=True, exist_ok=True)
    return destino


def linhas(nome, brutas=False):
    """Linhas legíveis de um arquivo de dados; as outras viram AVISO.

    `brutas` devolve as linhas como estão no arquivo, sem o apelido de projeto."""
    arquivo = pasta() / nome
    if not arquivo.exists():
        return []
    boas = []
    # split("\n"): splitlines quebraria no U+2028 que o JSON guarda sem escape
    texto = arquivo.read_bytes().decode("utf-8", "replace")
    for numero, linha in enumerate(texto.split("\n"), 1):
        if not linha.strip():
            continue
        try:
            dado = json.loads(linha)
        except (ValueError, RecursionError):
            dado = None
        # fato de outro módulo (ex.: a lição do especialista) não é defeito daqui
        if isinstance(dado, dict) and isinstance(dado.get("fato"), str):
            if dado["fato"] not in FATOS:
                continue
        # o fato entrega liga-se à tarefa pela sessão, não pelo número: não tem `tarefa`.
        # a lição sem tarefa não some: a conferência a conta como pendente
        if isinstance(dado, dict) and (
            type(dado.get("tarefa")) is int
            or dado.get("fato") == "entrega"
            or (dado.get("fato") == "licao" and "tarefa" not in dado)
        ):
            boas.append(dado)
        else:
            print(f"AVISO: linha {numero} ilegível em {arquivo}", file=sys.stderr)
    if brutas:  # a identidade da lição é o hash da linha crua, antes do apelido
        return boas
    return com_apelido(boas)


def com_apelido(dados):
    """Linha antiga com nome de repositório vale como o `id`; o arquivo não muda."""
    ids = apelidos(factories() or {})
    for dado in dados:
        if isinstance(dado.get("projeto"), str):
            dado["projeto"] = ids.get(dado["projeto"], dado["projeto"])
    return dados


def fatos() -> list[dict]:
    return linhas("desempenho.jsonl")


def acrescenta(nome, *dados):
    """Só acréscimo, numa escrita só, sem emendar em linha que ficou pela metade."""
    texto = "".join(json.dumps(d, ensure_ascii=False) + "\n" for d in dados)
    fd = os.open(pasta() / nome, os.O_RDWR | os.O_APPEND | os.O_CREAT, 0o600)
    try:
        os.fchmod(fd, 0o600)
        tamanho = os.fstat(fd).st_size
        if tamanho and os.pread(fd, 1, tamanho - 1) != b"\n":
            texto = "\n" + texto
        bruto = texto.encode("utf-8", "replace")
        if os.write(fd, bruto) != len(bruto):
            raise OSError(f"escrita incompleta em {nome}")
    finally:
        os.close(fd)


def pasta_das_specs():
    """Pasta das tarefas: FACTORY_SPECS_DIR, ou ~/.local/share/factory/specs."""
    return Path(os.environ.get("FACTORY_SPECS_DIR") or Path.home() / ".local/share/factory/specs")


def registro_do_caminho(pasta):
    """O caminho.json da pasta lido; None se falta ou não se lê (legado: sem registro)."""
    try:
        return json.loads((pasta / "caminho.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def spec_registrada(n):
    """A tarefa tem spec registrada? É o v1.md na pasta dela (o spec.py grava; não lê o texto),
    ou um caminho.json de caminho curto (caminho_curto.py: a tarefa simples não tem spec)."""
    pasta = pasta_das_specs() / str(n)
    dados = registro_do_caminho(pasta)
    return (pasta / "v1.md").is_file() or (isinstance(dados, dict) and dados.get("caminho") == "curto")


def caminho_curto_do_id(spec_id):
    """Algum caminho.json curto na pasta de specs tem este id? A folha confere pelo id: não sabe o número da tarefa."""
    if not isinstance(spec_id, str) or not spec_id:
        return False
    try:
        pastas = [p for p in pasta_das_specs().iterdir() if p.is_dir()]
    except OSError:
        return False
    for pasta in pastas:
        dados = registro_do_caminho(pasta)
        if isinstance(dados, dict) and dados.get("id") == spec_id and dados.get("caminho") == "curto":
            return True
    return False


def numero_valido(valor):
    # o intervalo também barra NaN, infinito e inteiro que não cabe em float
    return type(valor) in (int, float) and -1e12 < valor < 1e12


def concluidas(indice, sem=None):
    return [
        t
        for n, t in indice.items()
        if n != sem
        and numero_valido(t.get("real_min"))
        and type(t.get("pontos")) is int
        and t["pontos"] in ESCALA
    ]


def ordem_de_hora(valor):
    return str(valor or "").rstrip("Z")


# --- régua ---------------------------------------------------------------------


def minutos(celula):
    achado = re.fullmatch(r"(\d{1,3}(?:\.\d{3})+|\d+)\s*min", celula)
    return int(achado[1].replace(".", "")) if achado else None


def regua() -> dict:
    """{ponto: {previsto, teto, testar, porte}}, lido da tabela da SKILL.md."""
    skill = Path(__file__).resolve().parent.parent / "skills/factory/SKILL.md"
    try:
        texto = skill.read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        texto = ""
    tabela, colunas, dentro = {}, None, False
    for linha in texto.splitlines():
        if linha.startswith("## "):
            dentro, colunas = linha.startswith(SECAO), None
            continue
        if not dentro or not linha.strip().startswith("|"):
            continue
        celulas = [
            c.replace("**", "").strip()
            for c in re.split(r"(?<!\\)\|", linha.strip().strip("|"))
        ]
        if colunas is None:
            nomes = {nome: i for i, nome in enumerate(celulas)}
            testar = [n for n in nomes if n.startswith("O que testar")]
            exigidas = ("Pontos", "Previsto", "Teto", "Do porte de")
            if testar and all(n in nomes for n in exigidas):
                colunas = [nomes[n] for n in (*exigidas, testar[0])]
            continue
        if len(celulas) <= max(colunas):
            continue
        ponto, previsto, teto, porte, testar = (celulas[i] for i in colunas)
        previsto, teto = minutos(previsto), minutos(teto)
        if ponto in map(str, ESCALA) and previsto is not None and teto is not None:
            tabela.setdefault(
                int(ponto),
                {"previsto": previsto, "teto": teto, "testar": testar, "porte": porte},
            )
    if len(tabela) != len(ESCALA):
        raise Falha(
            f'falta a seção "{SECAO}" em {skill}, com a tabela dos pontos '
            "1, 2, 3, 5, 8, 13 e 21"
        )
    return tabela


def prever(tabela, base):
    """Previsto de cada ponto: tela e gravação usam esta mesma conta."""
    previstos, anterior = {}, 0
    recentes = sorted(base, key=lambda t: ordem_de_hora(t.get("fim")), reverse=True)
    for ponto in ESCALA:
        reais = [t["real_min"] for t in recentes if t["pontos"] == ponto][:20]
        valor = tabela[ponto]["previsto"]
        if len(reais) >= 5:
            arredondado = math.floor(statistics.median(reais) / 5 + 0.5) * 5
            valor = min(max(arredondado, 5), valor)
        previstos[ponto] = anterior = max(valor, anterior)
    return previstos


# --- o método ------------------------------------------------------------------


def sem_acento(texto):
    decomposto = unicodedata.normalize("NFKD", texto.lower())
    return "".join(c for c in decomposto if not unicodedata.combining(c))


def palavras(texto):
    achadas = set()
    for palavra in set(re.findall(r"[a-z0-9]{2,}", sem_acento(texto))) - VAZIAS:
        for sufixo in SUFIXOS:
            if palavra.endswith(sufixo) and len(palavra) - len(sufixo) >= 4:
                palavra = palavra[: -len(sufixo)]
                break
        achadas.add(palavra[:7])
    return achadas


def tipos(cortadas):
    achados = set()
    for palavra in cortadas:
        for tipo, chaves in TIPOS.items():
            if any(
                palavra.startswith(c) and (len(c) >= 4 or len(palavra) <= len(c) + 2)
                for c in chaves
            ):
                achados.add(tipo)
                break
    return achados


def parecidas(pedido, projeto, base):
    """As até 3 concluídas mais parecidas com o pedido."""
    docs = [palavras(str(t.get("texto") or "")) for t in base]
    df = {}
    for doc in docs:
        for w in doc:
            df[w] = df.get(w, 0) + 1
    quadrado = {}

    def peso(w):  # idf ao quadrado
        if w not in quadrado:
            quadrado[w] = math.log((len(base) + 1) / (df.get(w, 0) + 0.5)) ** 2
        return quadrado[w]

    def norma(doc):
        return math.sqrt(math.fsum(peso(w) for w in doc))

    minhas = palavras(pedido)
    meus_tipos, minha_norma = tipos(minhas), norma(minhas)
    notas = []
    for t, doc in zip(base, docs):
        comuns, seus_tipos = minhas & doc, tipos(doc)
        tipos_comuns = meus_tipos & seus_tipos
        if not comuns and not tipos_comuns:
            continue
        nota = 0.0
        if comuns:
            nota = math.fsum(peso(w) for w in comuns) / (minha_norma * norma(doc))
        if tipos_comuns:
            nota += 0.5 * len(tipos_comuns) / len(meus_tipos | seus_tipos)
        if t.get("projeto") == projeto:
            nota += 0.1
        nota = round(nota, 9)  # 0,25 entra, sem depender do arredondamento
        if nota >= 0.25:
            notas.append((nota, ordem_de_hora(t.get("fim")), t))
    notas.sort(key=lambda x: x[:2], reverse=True)
    return [t for _, _, t in notas[:3]]


def risco(texto):
    """A primeira palavra de risco do texto, ou None."""
    for frase in re.split(r"[.!?;\r\n]+", sem_acento(texto)):
        apaga = APAGA.search(frase) if GUARDADO.search(frase) else None
        achados = [m for m in (RISCO.search(frase), apaga) if m]
        if achados:
            return min(achados, key=lambda m: m.start())[0]
    return None


# --- telas ---------------------------------------------------------------------


def numero(valor):
    valor = round(valor, 1)
    if valor == int(valor):
        valor = int(valor)
    return f"{valor:,}".translate(str.maketrans(",.", ".,"))


def pontos_por_extenso(n):
    return f"{n} {'ponto' if n == 1 else 'pontos'}"


def resumo(estimativa):
    ponto, previsto, teto = (
        estimativa.get(k) for k in ("pontos", "previsto_min", "teto_min")
    )
    return (
        f"{pontos_por_extenso(ponto)}, previsto {numero(previsto)} min, "
        f"teto {numero(teto)} min"
    )


def uma_linha(valor):
    return " ".join(str(valor).split())


def causas_de(t):
    """Causas com minutos, na ordem da lista."""
    causas = t.get("causas")
    if not isinstance(causas, dict):
        return {}
    return {
        c: causas[c] for c in CAUSAS if numero_valido(causas.get(c)) and causas[c] > 0
    }


def linha_parecida(t):
    causas = causas_de(t)
    pesou = "nada fora do previsto"
    if causas:
        maior = max(causas, key=causas.get)  # empate: a primeira da lista
        pesou = f"{CAUSAS[maior]} ({numero(causas[maior])} min)"
    previsto = t.get("previsto_min")
    previsto = f"{numero(previsto)} min" if numero_valido(previsto) else "não houve"
    primeira = str(t.get("texto") or "").strip().split("\n")[0]
    return (
        f"- {t['tarefa']} · {pontos_por_extenso(t['pontos'])} · previsto {previsto} · "
        f"real {numero(t['real_min'])} min · {uma_linha(primeira)[:80]} · pesou: {pesou}"
    )


def nao_repita(achadas):
    das_tres = {c for t in achadas for c in causas_de(t)}
    novas = {}
    for f in fatos():
        causa = f.get("causa")
        if f.get("fato") != "licao" or not f.get("licao") or causa not in list(das_tres):
            continue
        atual = novas.get(causa)
        if not atual or ordem_de_hora(f.get("hora")) >= ordem_de_hora(atual.get("hora")):
            novas[causa] = f
    saida = []
    for causa, nome in CAUSAS.items():
        if causa in novas:
            onde = novas[causa].get("onde")
            onde = f" ({uma_linha(onde)})" if onde else ""
            saida.append(f"- {nome}: {uma_linha(novas[causa]['licao'])}{onde}")
    return ["Não repita:", *saida] if saida else []


def linha_de_risco(palavra):
    return f"Risco: {palavra}. Os testes sobem um degrau: use os do ponto seguinte."


def linhas_de_testes(tabela, ponto, texto):
    palavra = risco(texto)
    saida = []
    if palavra:
        saida.append(linha_de_risco(palavra))
        ponto = ESCALA[min(ESCALA.index(ponto) + 1, len(ESCALA) - 1)]
    saida.append(f"Testes ({pontos_por_extenso(ponto)}): {tabela[ponto]['testar']}")
    return saida


# --- comandos ------------------------------------------------------------------


def ler_indice():
    indice = {}
    for linha in linhas("tarefas.jsonl"):
        indice.setdefault(linha["tarefa"], {}).update(linha)
    return indice


def ler_pedido(valor):
    texto = valor or ""
    if valor and os.path.isfile(valor):  # nome longo demais dá False, não erro
        texto = Path(valor).read_text(encoding="utf-8", errors="replace")
    if not texto.strip():
        raise Falha("diga o pedido em --pedido: um arquivo ou um texto, não vazio")
    return texto


def semelhantes(args):
    args.projeto = id_do_projeto(args.projeto)
    pedido = ler_pedido(args.pedido)
    tabela = regua()
    base = concluidas(ler_indice())
    achadas = parecidas(pedido, args.projeto, base)
    if achadas:
        saida = ["Tarefas parecidas:", *map(linha_parecida, achadas)]
        saida += nao_repita(achadas)
    else:
        saida = ["Nenhuma tarefa parecida."]
    saida.append(
        "Escolha os pontos pelo porte. A parecida mostra o tipo de trabalho e o que "
        "não repetir, não o tamanho:"
    )
    for ponto, previsto in prever(tabela, base).items():
        saida.append(
            f"- {pontos_por_extenso(ponto)} · previsto {numero(previsto)} min, "
            f"teto {numero(2 * previsto)} min · do porte de: {tabela[ponto]['porte']} "
            f"· testes: {tabela[ponto]['testar']}"
        )
    palavra = risco(pedido)
    if palavra:
        saida.append(linha_de_risco(palavra))
    saida.append(
        f"Para gravar: python3 {shlex.quote(str(Path(__file__).resolve()))} estima "
        f"{shlex.quote(args.projeto)} <tarefa> --pontos <n> --razao '<frase>' "
        f"--pedido {shlex.quote(args.pedido)}"
    )
    saida.append("SEMELHANTES=" + ",".join(str(t["tarefa"]) for t in achadas))
    print("\n".join(saida))


def frase(valor, nome):
    if not valor.strip() or len(valor) > 160:
        raise Falha(f"{nome} é uma frase de 1 a 160 letras")
    return valor


def trava_pedida(projeto):
    """Recusa a estima enquanto uma trava pedida deste projeto não tem o número da tarefa."""
    for arquivo in sorted((pasta() / "travas-a-fazer").glob("*.md")):
        try:
            texto = arquivo.read_text(encoding="utf-8")
        except (OSError, UnicodeError) as e:
            print(f"AVISO: trava pedida ilegível em {arquivo} ({e})", file=sys.stderr)
            continue
        dono = re.search(r"^projeto:[ \t]*(\S*)", texto, re.M)
        gravado = re.search(r"^tarefa:[ \t]*(\S*)", texto, re.M)
        if dono and dono[1] == projeto and gravado and not gravado[1]:
            eu = f"python3 {shlex.quote(str(Path(__file__).resolve()))}"
            raise Falha(
                f"há trava pedida sem tarefa em {arquivo}: quem coordena abre a tarefa "
                f"e roda {eu} trava {arquivo.stem} --tarefa <n>"
            )


def trava(args):
    if not re.fullmatch(r"[0-9a-f]{8}", args.id):
        raise Falha("o id da trava tem 8 caracteres, de 0-9 e a-f")
    if not re.fullmatch(r"[0-9]{1,18}", args.tarefa) or int(args.tarefa) == 0:
        raise Falha("a tarefa é um número inteiro maior que zero")
    arquivo = pasta() / "travas-a-fazer" / f"{args.id}.md"
    if not arquivo.is_file():
        raise Falha(f"não há trava pedida em {arquivo}")
    texto, trocas = re.subn(
        r"^tarefa:.*$",
        f"tarefa: {int(args.tarefa)}",
        arquivo.read_text(encoding="utf-8"),
        count=1,
        flags=re.M,
    )
    if not trocas:
        raise Falha(f"{arquivo} não tem a linha 'tarefa:'")
    meio = arquivo.with_suffix(".tmp")
    meio.write_text(texto, encoding="utf-8")
    os.replace(meio, arquivo)
    print(f"TRAVA: {args.id} na tarefa {int(args.tarefa)}")


# --- o GitHub na estimativa e na conta (anexo F da SPEC_F89) ---------------------

ARQUIVO_GH = "github.json"  # cache: {projeto: {"quando": s, "corridas": [...]}}, fora do git
GH_CAMPOS = "workflowName,event,createdAt,updatedAt,conclusion"
GH_LIMITE_S = 10  # sem resposta nesse tempo: a estimativa sai sem o tempo do GitHub
GH_CACHE_S = 24 * 3600  # uma consulta por projeto a cada 24 horas
GH_ULTIMAS = 10  # a mediana é das dez últimas execuções de pull_request com sucesso


def repos_do_projeto(projeto):
    return (factories() or {}).get(projeto, [])


def horas_da_corrida(corrida):
    """(criada, terminou) em segundos; None se o registro não dá para ler."""
    criada, fim = segundos(corrida.get("createdAt")), segundos(corrida.get("updatedAt"))
    if criada is None or fim is None or fim < criada:
        return None
    return criada, fim


def consulta_gh(repo):
    """Execuções do repositório, a mais nova primeiro; None se não respondeu, sem login ou não é JSON."""
    try:
        r = subprocess.run(
            ["gh", "run", "list", "-R", repo, "-L", "30", "--json", GH_CAMPOS],
            capture_output=True, text=True, timeout=GH_LIMITE_S,
        )
        dados = json.loads(r.stdout) if r.returncode == 0 else None
    except (OSError, subprocess.SubprocessError, ValueError, RecursionError):
        return None
    if type(dados) is not list or not all(type(c) is dict for c in dados):
        return None
    return dados


def le_cache_gh():
    """O cache do GitHub; {} se não existe. Ilegível: AVISO, e a consulta refaz."""
    arquivo = pasta() / ARQUIVO_GH
    if not arquivo.exists():
        return {}
    try:
        dados = json.loads(arquivo.read_text(encoding="utf-8"))
    except (OSError, ValueError, RecursionError):
        dados = None
    if type(dados) is not dict:
        print(f"AVISO: cache do GitHub ilegível em {arquivo}: a consulta refaz", file=sys.stderr)
        return {}
    return dados


def guarda_gh(cache, projeto, corridas, quando):
    """Troca o arquivo de cache de uma vez. Falha de escrita é AVISO: não para a estimativa."""
    cache[projeto] = {"quando": quando, "corridas": corridas}
    arquivo = pasta() / ARQUIVO_GH
    temporario = arquivo.with_name(ARQUIVO_GH + ".tmp")
    try:
        temporario.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
        os.replace(temporario, arquivo)
    except OSError as erro:
        print(f"AVISO: não gravei o cache do GitHub ({erro}): a próxima consulta refaz", file=sys.stderr)


def corridas_do_projeto(projeto):
    """Execuções do GitHub do projeto (uma consulta a cada 24 h); None se não há um repositório ou não respondeu.

    Falha não vira zero e não fica no cache: a próxima chamada lê de novo."""
    repos = repos_do_projeto(projeto)
    if len(repos) != 1:
        return None
    agora = time.time()
    cache = le_cache_gh()
    feito = cache.get(projeto)
    if (
        type(feito) is dict
        and type(feito.get("quando")) in (int, float)
        and type(feito.get("corridas")) is list
        and all(type(c) is dict for c in feito["corridas"])
        and 0 <= agora - feito["quando"] < GH_CACHE_S
    ):
        return feito["corridas"]
    corridas = consulta_gh(repos[0])
    if corridas is not None:
        guarda_gh(cache, projeto, corridas, agora)
    return corridas


def minutos_por_fluxo(corridas):
    """{workflow: minutos} da mediana das dez últimas execuções de pull_request com sucesso."""
    por_fluxo = {}
    for c in sorted(corridas, key=lambda c: ordem_de_hora(c.get("createdAt")), reverse=True):
        horas, nome = horas_da_corrida(c), c.get("workflowName")
        if (
            horas is None
            or type(nome) is not str
            or c.get("event") != "pull_request"
            or c.get("conclusion") != "success"
        ):
            continue
        duracoes = por_fluxo.setdefault(nome, [])
        if len(duracoes) < GH_ULTIMAS:
            duracoes.append(horas[1] - horas[0])
    return {nome: em_min(statistics.median(d)) for nome, d in por_fluxo.items()}


def intervalos_do_github(corridas):
    """(início, fim) em segundos de cada execução de pull_request: é onde o GitHub correu."""
    achados = []
    for c in corridas:
        horas = horas_da_corrida(c)
        if c.get("event") == "pull_request" and horas:
            achados.append(horas)
    return achados


def github_na_estimativa(projeto):
    """(minutos a somar à régua ou None, linhas da tela). Projeto sem repositório: nada a dizer."""
    repos = repos_do_projeto(projeto)
    if not repos:
        return 0, []
    if len(repos) > 1:  # a regra para dois repositórios não está na SPEC: não inventa
        return None, [
            "GitHub: não medido: o projeto tem mais de um repositório, e a regra para isso "
            "não está na SPEC; a previsão sai só com a régua"
        ]
    corridas = corridas_do_projeto(projeto)
    if corridas is None:
        return None, [
            "GitHub: faltou (sem resposta em 10 s, sem login ou sem JSON): a previsão sai "
            "sem o tempo dele, só com a régua"
        ]
    medianas = minutos_por_fluxo(corridas)
    if not medianas:
        return 0, ["GitHub: o GitHub não roda nada aqui: 0 min"]
    linhas = [
        f"GitHub: {nome}, mediana das últimas {GH_ULTIMAS} de pull_request: {minutos} min"
        for nome, minutos in sorted(medianas.items())
    ]
    mais = max(sorted(medianas.items()), key=lambda par: par[1])  # workflows correm juntos: o mais demorado
    linhas.append(f"GitHub: soma só o mais demorado, {mais[0]}: {mais[1]} min")
    return mais[1], linhas


def estima(args):
    args.projeto = id_do_projeto(args.projeto)
    trava_pedida(args.projeto)
    if not re.fullmatch(r"[0-9]{1,18}", args.tarefa) or int(args.tarefa) == 0:
        raise Falha("a tarefa é um número inteiro maior que zero")
    n = int(args.tarefa)
    if args.pontos not in map(str, ESCALA):
        raise Falha("os pontos são 1, 2, 3, 5, 8, 13 ou 21")
    pontos = int(args.pontos)
    if pontos >= 13:
        raise Falha(
            f"{pontos} pontos é projeto: quebre em tarefas menores antes de começar, "
            "cada uma com os seus pontos"
        )
    razao = frase(args.razao, "--razao")
    revisao = args.revisao is not None
    if revisao != (args.causa is not None):
        raise Falha("--revisao e --causa andam juntos")
    if revisao:
        motivo = frase(args.revisao, "--revisao")
        if args.causa not in CAUSAS:
            raise Falha("--causa é um destes: " + ", ".join(CAUSAS))
    else:
        pedido = ler_pedido(args.pedido)
    tabela = regua()

    indice = ler_indice()
    da_tarefa = [f for f in fatos() if f.get("tarefa") == n]
    for dado in [indice.get(n, {}), *da_tarefa]:
        if dado.get("projeto") not in (None, args.projeto):
            raise Falha(f"a tarefa {n} já está gravada no projeto {dado['projeto']}")
    primeira = next((f for f in da_tarefa if f.get("fato") == "estimativa"), None)

    if not primeira and not revisao and not spec_registrada(n):
        raise Falha(
            f"a tarefa {n} não tem spec registrada. Modelo: ~/fabrica/templates/spec.md. "
            f"Depois: spec.py registra {n} <arquivo>"
        )

    quem = quem_sou()
    cabeca = {
        "projeto": args.projeto,
        "tarefa": n,
        "hora": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }

    if revisao and not primeira:
        raise Falha(f"a tarefa {n} ainda não tem estimativa: grave sem --revisao")
    if primeira and not revisao:
        campo = next(iter(quem), None)  # a sessão; sem ela, o orca
        if campo and all(f.get(campo) != quem[campo] for f in da_tarefa):
            acrescenta("desempenho.jsonl", {"fato": "assume", **cabeca, **quem})
            print(
                f"ASSUME: tarefa {n}, esta sessão continua na estimativa que já "
                f"existe: {resumo(primeira)}"
            )
            return
        raise Falha(
            f"a tarefa {n} já tem estimativa: {resumo(primeira)}. "
            "Para mudar, use --revisao e --causa"
        )

    if not revisao:  # aqui é a primeira estimativa: o que já terminou é fechado antes
        trava_do_fim(args.projeto, n)
        indice = ler_indice()  # o que acabou de fechar já conta como parecida
    base = concluidas(indice, sem=n)
    previsto = prever(tabela, base)[pontos]
    gh_min, gh_linhas = github_na_estimativa(args.projeto)
    if gh_min is not None:  # a régua mais o mais demorado do GitHub; sem leitura, só a régua
        previsto += gh_min
    valores = {"pontos": pontos, "previsto_min": previsto, "teto_min": 2 * previsto}
    if revisao:
        texto = str(indice.get(n, {}).get("texto") or "")
        fato = {"fato": "revisao", **cabeca, **valores}
        fato.update(causa=args.causa, motivo=motivo, razao=razao, **quem)
        acrescenta("desempenho.jsonl", fato)
        rotulo = "REVISAO"
    else:
        texto = pedido
        achadas = [
            {"tarefa": t["tarefa"], "pontos": t["pontos"]}
            for t in parecidas(pedido, args.projeto, base)
        ]
        fato = {"fato": "estimativa", **cabeca, "quando": "antes", **valores}
        fato.update(parecidas=achadas, razao=razao, **quem)
        acrescenta("desempenho.jsonl", fato)
        acrescenta(
            "tarefas.jsonl",
            {
                "tarefa": n,
                "projeto": args.projeto,
                "texto": pedido,
                "pontos": pontos,
                "previsto_min": previsto,
            },
        )
        rotulo = "ESTIMATIVA"
    if gh_linhas:
        print("\n".join(gh_linhas))
    print(f"{rotulo}: tarefa {n}, {resumo(valores)}")
    print("\n".join(linhas_de_testes(tabela, pontos, texto)))


# --- a trava da estimativa (o folha.py chama) ----------------------------------


def quem_sou():
    """{campo do fato: id} das variáveis de sessão preenchidas."""
    return {campo: os.environ[v] for campo, _, v in SESSAO if os.environ.get(v)}


def segundos(hora):
    """Hora ISO em segundos desde 1970, ou None."""
    try:
        return datetime.fromisoformat(str(hora).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def da_sessao(quem):
    """(tarefa, fato que liga o relógio dela ou None); None se a sessão não tem fato."""
    antes = [f for f in fatos() if f.get("quando") != "depois"]
    meus = [
        f
        for f in antes
        if f.get("fato") in ("estimativa", "assume", "revisao")
        and any(f.get(campo) == valor for campo, valor in quem.items())
    ]
    if not meus:
        return None
    n = meus[-1]["tarefa"]
    com_relogio = [
        f
        for f in antes
        if f.get("tarefa") == n
        and numero_valido(f.get("previsto_min"))
        and numero_valido(f.get("teto_min"))
        and segundos(f.get("hora")) is not None
    ]
    base = next(
        (
            f
            for tipo in ("revisao", "estimativa")
            for f in reversed(com_relogio)
            if f.get("fato") == tipo
        ),
        None,
    )
    return n, base


def sem_estimativa():
    """(falha | None, aviso | None): a folha desta sessão pode começar?"""
    quem = quem_sou()
    if not quem:
        return None, (
            "sem CLAUDE_CODE_SESSION_ID nem ORCA_AGENT_SESSION_ID: "
            "não há como ligar a folha a uma estimativa"
        )
    minha = da_sessao(quem)
    if minha and minha[1]:
        return None, None
    eu = f"python3 {shlex.quote(str(Path(__file__).resolve()))}"
    return (
        "esta sessão não tem estimativa, e sem ela a folha não começa. Rode antes:\n"
        f"  {eu} semelhantes <projeto> --pedido '<o pedido>'\n"
        f"  {eu} estima <projeto> <tarefa> --pontos N --razao '…' --pedido '<o pedido>'"
    ), None


def coberto(trechos, de, ate):
    """Segundos de [de, ate] dentro de algum trecho; o mesmo minuto conta uma vez."""
    total, feito = 0, de
    for a, b in sorted(trechos):
        a, b = max(a, feito), min(b, ate)
        if b > a:
            total, feito = total + b - a, b
    return total


def bloco_de_espera(d):
    """A espera acumulada de uma folha (aberta ou linha do medidor) como trecho."""
    acumulado = d.get("espera_vaga_s")
    fim = segundos(d.get("espera_fim") or d.get("ended_at"))
    if not numero_valido(acumulado) or acumulado <= 0 or fim is None:
        return []
    # ponytail: várias esperas viram um bloco só, colado no fim da última; uma pausa
    # entre elas pode sair errada. Para separar, o vaga.py teria de gravar cada trecho.
    return [(fim - acumulado, fim)]


def ler_orca(item, prazo=PRAZO_ORCA_S):
    """[(segundos, estado novo)] do item, em ordem; None se não deu no `prazo` (s)."""
    comando = os.environ.get("ORCA_CLI_COMMAND") or "orca"
    mudancas, cursor, vistos = [], None, set()
    acaba = time.monotonic() + prazo  # o prazo vale para todas as páginas juntas
    try:
        while True:
            restante = acaba - time.monotonic()
            if restante <= 0:
                return None
            depois = ["--after", str(cursor)] if cursor else []
            r = subprocess.run(
                [comando, "bot", "item", "show", str(item), *depois, "--json"],
                capture_output=True,
                text=True,
                timeout=restante,
            )
            dados = json.loads(r.stdout)
            if dados["ok"] is not True:
                return None
            for evento in dados["result"]["events"]:
                if evento.get("kind") == "status":
                    mudancas.append((evento["at"] / 1000, evento["data"]["to"]))
            cursor = dados["result"].get("nextCursor")
            if not cursor:
                return sorted(mudancas, key=lambda m: m[0])
            if cursor in vistos:  # cursor repetido não acaba nunca
                return None
            vistos.add(cursor)
    except (
        OSError,
        subprocess.SubprocessError,
        ValueError,
        LookupError,
        TypeError,
        AttributeError,
    ):
        return None


def pausas(item, ate, prazo=PRAZO_ORCA_S):
    """Trechos de pausa do item, o que ainda corre até `ate`; None se o Orca não deu."""
    lido = _orca.get(item)
    if not lido or time.monotonic() - lido[0] >= 60:  # a falha também vale 1 min
        mudancas = ler_orca(item, prazo)
        lido = _orca[item] = (time.monotonic(), mudancas)
    if lido[1] is None:
        return None
    fins = [hora for hora, _ in lido[1][1:]] + [ate]
    return [(a, b) for (a, estado), b in zip(lido[1], fins) if estado in PARADOS]


def pausa_fora_da_vaga(trechos, de, ate, esperas):
    return coberto([*trechos, *esperas], de, ate) - coberto(esperas, de, ate)


def pausa_da_sessao(de, ate, esperas):
    """(segundos de pausa em [de, ate] fora das esperas, fim da última pausa | None)."""
    minha = da_sessao(quem_sou())
    trechos = pausas(minha[0], ate) if minha else None
    if not trechos:
        return 0, None
    fim = max((min(b, ate) for a, b in trechos if a < ate), default=None)
    return pausa_fora_da_vaga(trechos, de, ate, esperas), fim


def relogio_da_tarefa(medidor, abertas, t):
    """None dentro do previsto; senão (no_teto, texto)."""
    quem = quem_sou()
    minha = da_sessao(quem)
    if not minha or not minha[1]:
        return None
    n, base = minha
    previsto, teto = int(base["previsto_min"]), int(base["teto_min"])
    inicio = segundos(base["hora"])
    esperas = list(abertas)
    for linha in medidor:
        dela = linha.get("supervisor_sessao")
        if isinstance(dela, dict) and any(
            quem.get(campo) and dela.get(chave) == quem[campo]
            for campo, chave, _ in SESSAO
        ):
            esperas += bloco_de_espera(linha)

    gasto = t - inicio - coberto(esperas, inicio, t)
    if gasto // 60 <= previsto and gasto < teto * 60:  # o Orca nem é lido
        return None
    trechos = pausas(n, t)
    if trechos is None:
        return False, (
            f"não li o item {n} no Orca: a pausa não foi descontada. A tarefa está há "
            f"{int(gasto // 60)} min (previsto {previsto}, teto {teto}); "
            "nada é barrado sem essa leitura"
        )
    gasto -= pausa_fora_da_vaga(trechos, inicio, t, esperas)
    minutos_gastos = int(gasto // 60)
    if gasto >= teto * 60:
        eu = f"python3 {shlex.quote(str(Path(__file__).resolve()))}"
        return True, (
            f"a tarefa {n} chegou ao teto: {minutos_gastos} min de {teto}, já sem pausa "
            "e sem espera por vaga. Pare, ache a causa e grave para continuar:\n"
            f"  {eu} estima {base.get('projeto')} {n} --pontos N --razao '…' "
            "--revisao '<o que houve>' --causa <causa>"
        )
    if minutos_gastos > previsto:
        return False, (
            f"a tarefa {n} passou do previsto: {minutos_gastos} min de {previsto}. "
            f"No teto ({teto} min) nada novo começa"
        )
    return None


# --- o teto de US$ por tarefa (30/12, B-1): o gasto do SUPERVISOR de todas as partes da tarefa ---------

def custo_usd_da_parte(linha):
    """O US$ do SUPERVISOR da parte mais o dos subagentes dele (usd + agentes_usd). Registro antigo, sem agentes_usd, conta só o usd.
    None quando não há medida (usd ou agentes_usd que não é número finito): nunca zero (B-2, borda entrada)."""
    custo = linha.get("supervisor_custo")
    custo = custo if isinstance(custo, dict) else {}
    usd, agentes = custo.get("usd"), custo.get("agentes_usd", 0.0)
    if not all(type(v) in (int, float) and math.isfinite(v) for v in (usd, agentes)):
        return None
    return usd + agentes


def sessao_da_parte(linha):
    """A sessão do SUPERVISOR que fechou a parte no medidor, ou None."""
    dela = linha.get("supervisor_sessao")
    sessao = dela.get("claude") if isinstance(dela, dict) else None
    return sessao if isinstance(sessao, str) else None


def tarefa_da_parte(fatos_, linha):
    """A tarefa que a sessão da parte tinha quando ela começou: a última estimativa ou revisão dessa sessão até o início (B-1, borda
    tempo). None quando não dá para datar a parte ou a sessão não tinha fato antes dela: a parte não sai da conta por isso."""
    sessao, inicio = sessao_da_parte(linha), segundos(linha.get("started_at"))
    if sessao is None or inicio is None:
        return None
    antes = [(segundos(f.get("hora")), f.get("tarefa")) for f in fatos_
             if f.get("fato") in ("estimativa", "revisao") and f.get("sessao") == sessao]
    antes = [(hora, tarefa) for hora, tarefa in antes if hora is not None and hora <= inicio]
    return max(antes, key=lambda par: par[0])[1] if antes else None


def inicio_da_tarefa(n, fatos_):
    """Segundos (1970) da primeira estimativa da tarefa n; None sem ela."""
    horas = [segundos(f.get("hora")) for f in fatos_ if f.get("tarefa") == n and f.get("fato") == "estimativa"]
    horas = [h for h in horas if h is not None]
    return min(horas) if horas else None


def partes_da_tarefa(n, medidor, fatos_):
    """As linhas do medidor das sessões que já trabalharam na tarefa n, fechadas depois da estimativa dela (B-1).
    Mesmo critério do fecha (ler_medidores): a sessão liga a parte à tarefa; a data separa a tarefa anterior da sessão.
    A diferença: a parte que começou na janela de outra tarefa da sessão sai (B-1, borda tempo); o fecha ainda não faz isso."""
    inicio = inicio_da_tarefa(n, fatos_)
    sessoes = {f.get("sessao") for f in fatos_
               if f.get("tarefa") == n and f.get("fato") in ("estimativa", "assume", "revisao") and isinstance(f.get("sessao"), str)}
    partes = []
    for linha in medidor:
        dela = linha.get("supervisor_sessao")
        fim = segundos(linha.get("ended_at"))
        if (inicio is not None and isinstance(dela, dict) and isinstance(dela.get("claude"), str)
                and dela["claude"] in sessoes and fim is not None and fim > inicio
                and tarefa_da_parte(fatos_, linha) in (None, n)):  # a parte que começou na janela de outra tarefa sai (B-1, borda tempo)
            partes.append(linha)
    return partes


def partes_de_outra_tarefa_na_conversa(n, eu, medidor, fatos_, inicio, ate):
    """As partes desta sessão que começaram entre `inicio` e `ate` (segundos) numa tarefa que não é n: saem da conversa (B-1)."""
    saida = []
    for linha in medidor:
        comeco = segundos(linha.get("started_at"))
        if (eu and sessao_da_parte(linha) == eu and comeco is not None and inicio <= comeco <= ate
                and tarefa_da_parte(fatos_, linha) not in (None, n)):
            saida.append(linha)
    return saida


def gasto_da_tarefa(partes, conversa_usd, conversas=()):
    """(US$ da tarefa ou None, faltam). A soma tem as partes medidas, a conversa desta sessão e as dos executores (cada uma None
    quando não se mede). O que não se mede conta em `faltam` e fica fora da soma; sem nada medido, é None (B-1, B-4)."""
    medidos = [usd for usd in map(custo_usd_da_parte, partes) if usd is not None]
    faltam = len(partes) - len(medidos)
    for usd in (conversa_usd, *conversas):
        if usd is None:
            faltam += 1
        else:
            medidos.append(usd)
    return (sum(medidos) if medidos else None), faltam


def fim_da_parte_que_levou(partes, limite):
    """O fim (ISO) da parte em que o gasto da tarefa chegou a `limite`, na ordem do fim; None se não chegou (B-1)."""
    total = 0.0
    for linha in sorted(partes, key=lambda p: segundos(p["ended_at"])):
        usd = custo_usd_da_parte(linha)
        if usd is None:
            continue
        total += usd
        if round(total, 6) >= limite:
            return linha["ended_at"]
    return None


def causa_gravada_depois(fatos_, tarefa, fim_iso):
    """Há revisão desta tarefa com causa não vazia gravada depois de fim_iso? Sem fim (a parte não fechou), não há depois (B-1)."""
    fim = segundos(fim_iso)
    if fim is None:
        return False
    for f in fatos_:
        hora = segundos(f.get("hora"))
        if (f.get("fato") == "revisao" and f.get("tarefa") == tarefa and hora is not None and hora > fim
                and isinstance(f.get("causa"), str) and f["causa"].strip()):
            return True
    return False


# --- ao terminar: compara e fecha ----------------------------------------------

ID_DE_SESSAO = re.compile(r"[A-Za-z0-9_-]{1,100}")
FIM_DE_COMANDO = re.compile(r"<tool-use-id>([A-Za-z0-9_-]+)</tool-use-id>")
SEM_REGISTRO_S = 600  # mais que isto sem registro é tarefa parada
PERGUNTA_MIN = 10  # pausa sem nome que o compara pergunta
NOMEIAM_PAUSA = ("vaga", "outra")


def em_min(s):
    return int(s / 60 + 0.5)


def hora_iso(s):
    return datetime.fromtimestamp(s, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def janelas(n, todos):
    """{sessão: [(de, até)]}: do fato dela na tarefa até o fato dela em outra."""
    marcas = [
        (f["sessao"], f["tarefa"], segundos(f.get("hora")))
        for f in todos
        if f.get("fato") in ("estimativa", "assume")
        and f.get("quando") != "depois"
        and ID_DE_SESSAO.fullmatch(str(f.get("sessao", "")))
    ]
    marcas = [m for m in marcas if m[2] is not None]
    achadas = {}
    for sessao, tarefa, de in marcas:
        if tarefa == n:
            depois = (h for s, t, h in marcas if s == sessao and t != n and h >= de)
            achadas.setdefault(sessao, []).append((de, min(depois, default=math.inf)))
    return achadas


def recorta(trechos, de_quem):
    """A parte dos trechos que cai nas janelas."""
    cortes = [(max(a, de), min(b, ate)) for a, b in trechos for de, ate in de_quem]
    return [(a, b) for a, b in cortes if a <= b]


def janelas_de_entrega(todos, das_janelas):
    """[(pedido, merge)] das entregas das sessões da tarefa, dentro das janelas delas."""
    achadas = []
    for f in todos:
        sessao = str(f.get("sessao", ""))
        if f.get("fato") != "entrega" or not ID_DE_SESSAO.fullmatch(sessao) or sessao not in das_janelas:
            continue
        de, ate = segundos(f.get("pedido")), segundos(f.get("merge"))
        if de is not None and ate is not None:
            achadas += recorta([(de, ate)], das_janelas[sessao])
    return achadas


def registro_da_sessao(sessao):
    """(instantes, comandos) do registro da sessão. Só horas: nenhum texto sai daqui."""
    instantes, abertos, fechados = [], {}, {}
    for arquivo in (Path.home() / ".claude/projects").glob(f"*/{sessao}.jsonl"):  # claude-only: registro de sessão do Claude Code, só horas
        with arquivo.open(encoding="utf-8", errors="replace") as entrada:
            for linha in entrada:
                try:
                    dado = json.loads(linha)
                    t = segundos(dado["timestamp"])
                except (ValueError, RecursionError, LookupError, TypeError):
                    continue
                if t is None:
                    continue
                instantes.append(t)
                mensagem = dado.get("message")
                blocos = mensagem.get("content") if type(mensagem) is dict else None
                acabaram = FIM_DE_COMANDO.findall(linha)
                for bloco in blocos if type(blocos) is list else []:
                    if type(bloco) is not dict:
                        continue
                    if bloco.get("type") == "tool_use":
                        abertos[str(bloco.get("id"))] = t
                    elif bloco.get("type") == "tool_result":
                        acabaram.append(str(bloco.get("tool_use_id")))
                for comando in acabaram:  # em segundo plano, vale o último aviso
                    fechados[comando] = max(t, fechados.get(comando, t))
    comandos = [(a, fechados[c]) for c, a in abertos.items() if c in fechados]
    return instantes, comandos


def sem_registro(atividade, de, ate):
    """Os vãos de mais de 10 min em [de, ate] sem registro nem comando."""
    vaos, feito = [], de
    for a, b in sorted([*atividade, (ate, ate)]):
        a = min(a, ate)
        if a - feito > SEM_REGISTRO_S:
            vaos.append((feito, a))
        feito = max(feito, b)
    return vaos


def sem_corrigidas(linhas):
    """A folha corrigida (`corrige` = o `started_at` dela) conta uma vez: vale a última linha com `corrige`;
    a original e as correções anteriores saem das somas."""
    ultima = {(x.get("task"), x.get("corrige")): i
              for i, x in enumerate(linhas) if isinstance(x, dict) and x.get("corrige")}
    return [x for i, x in enumerate(linhas) if not isinstance(x, dict)
            or (ultima[x.get("task"), x["corrige"]] == i if x.get("corrige")
                else (x.get("task"), x.get("started_at")) not in ultima)]


def ler_medidores(caminhos, das_janelas):
    """[(sessão, linha)] dos medidores, só das sessões da tarefa."""
    achadas = []
    for caminho in caminhos or ["factory/runs.jsonl"]:
        arquivo = Path(caminho)
        if not arquivo.is_file():
            if caminhos:
                print(f"AVISO: não achei o medidor {caminho}", file=sys.stderr)
            continue
        lidas = []
        for texto in arquivo.read_bytes().decode("utf-8", "replace").split("\n"):
            try:
                lidas.append(json.loads(texto))
            except (ValueError, RecursionError):
                continue
        for linha in sem_corrigidas(lidas):
            try:
                sessao = linha["supervisor_sessao"]["claude"]
                if sessao in das_janelas:
                    achadas.append((sessao, linha))
            except (LookupError, TypeError):
                continue
    return achadas


def medir(n, inicio, fim_gravado, das_janelas, medidores, entregas=(), github=None):
    """(tempos em segundos ou None, fim, falhou o Orca).

    `entregas`: janelas (pedido, merge) da tarefa. `github`: (início, fim) das execuções de
    pull_request, ou None se o GitHub não foi lido. Sem entrega, não há a espera do GitHub."""
    trechos = pausas(n, math.inf)
    if trechos is None:
        return None, None, True
    mudancas = _orca[n][1]
    estados = [estado for _, estado in mudancas if estado in PARADOS]
    dono = [t for t, e in zip(trechos, estados) if e == "needs_you"]
    pausa = [t for t, e in zip(trechos, estados) if e == "waiting"]

    instantes, comandos = [], []
    for sessao, de_quem in das_janelas.items():
        seus_instantes, seus_comandos = registro_da_sessao(sessao)
        instantes += [t for t, _ in recorta([(t, t) for t in seus_instantes], de_quem)]
        comandos += recorta(seus_comandos, de_quem)

    fim = fim_gravado
    if fim is None and instantes:
        fim = max(instantes)
        encerrado = None
        for hora, estado in mudancas:
            if estado not in ("done", "canceled"):
                encerrado = None
            elif encerrado is None:
                encerrado = hora
        if inicio is not None and encerrado is not None and encerrado > inicio:
            fim = min(fim, encerrado)
    if inicio is None or fim is None:
        return None, None, False
    fim = int(fim)  # o fim gravado não tem fração: rodar de novo dá o mesmo real

    vaga, preparo, codigo, tem_vaga = [], [], [], False
    for sessao, linha in medidores:
        de_quem = das_janelas[sessao]
        tem_vaga = tem_vaga or numero_valido(linha.get("espera_vaga_s"))
        vaga += recorta(bloco_de_espera(linha), de_quem)
        a, b = segundos(linha.get("started_at")), segundos(linha.get("ended_at"))
        if linha.get("accepted") is False and a is not None and b is not None:
            refez = (
                linha.get("verify") == "REFUTED" or linha.get("state") == "EXHAUSTED"
            )
            (codigo if refez else preparo).extend(recorta([(a, b)], de_quem))

    vaos = []
    if instantes:  # sem registro nenhum, não há vão: há falta de medida
        atividade = [(t, t) for t in instantes if t <= fim] + comandos
        vaos = sem_registro(atividade, inicio, fim)

    # a espera do GitHub: a pausa que cai na entrega e numa execução de pull_request
    espera_gh = recorta(pausa, recorta(entregas, github or []))

    # cada segundo conta uma vez: o que cada grupo acrescenta aos anteriores
    juntos, partes, antes = [], [], 0
    for grupo in (dono, vaga, espera_gh, pausa, vaos, preparo, codigo):
        juntos += grupo
        agora = coberto(juntos, inicio, fim)
        partes.append(agora - antes)
        antes = agora
    do_dono, de_vaga, do_github, em_pausa, nos_vaos, de_preparo, de_codigo = partes
    relogio = max(fim - inicio, 0)
    tempos = {
        "relógio": relogio,
        "trabalhando": relogio - antes,
        "esperando o dono": do_dono,
        "em pausa no item": em_pausa,
        "esperando vaga": de_vaga if tem_vaga else None,
    }
    if entregas:  # só a tarefa com entrega tem a espera do GitHub; sem leitura, não registrado
        tempos["esperou o GitHub"] = do_github if github is not None else None
    tempos.update({
        "parada": em_pausa + nos_vaos,
        "refeita por preparo": de_preparo if medidores else None,
        "refeita por código": de_codigo if medidores else None,
    })
    return tempos, fim, False


def linha_do_supervisor(medidores):
    """A linha `SUPERVISOR:` do fecha (R-8): a soma do custo das partes desta tarefa (F89).
    Parte sem custo conta como sem medida, nunca como zero. Sem partes, não há linha."""
    if not medidores:
        return None
    usd = []
    for _, linha in medidores:
        custo = linha.get("supervisor_custo")
        valor = custo.get("usd") if isinstance(custo, dict) else None
        if type(valor) in (int, float) and math.isfinite(valor):
            usd.append(valor)
    partes = len(medidores)
    if not usd:
        return f"SUPERVISOR: custo não medido em {partes} parte(s)"
    total = f"{sum(usd):.2f}".replace(".", ",")
    return f"SUPERVISOR: US$ {total} em {partes} parte(s); {partes - len(usd)} sem medida"


def analisa(args):
    """O que se sabe da tarefa; recusa a que não tem estimativa ou é de outro projeto."""
    projeto = id_do_projeto(args.projeto)
    if not re.fullmatch(r"[0-9]{1,18}", args.tarefa) or int(args.tarefa) == 0:
        raise Falha("a tarefa é um número inteiro maior que zero")
    n = int(args.tarefa)
    todos, indice = fatos(), ler_indice().get(n, {})
    da_tarefa = [f for f in todos if f.get("tarefa") == n]
    primeira = next((f for f in da_tarefa if f.get("fato") == "estimativa"), None)
    if not primeira:
        raise Falha(f"a tarefa {n} não tem estimativa: não há com o que comparar")
    for dado in [indice, *da_tarefa]:
        if dado.get("projeto") not in (None, projeto):
            raise Falha(f"a tarefa {n} está gravada no projeto {dado['projeto']}")

    inicio = None
    if primeira.get("quando") != "depois":  # estimativa feita depois não é o começo
        inicio = segundos(primeira.get("hora"))
    das_janelas = janelas(n, todos)
    entregas = janelas_de_entrega(todos, das_janelas)
    github = None
    if entregas:  # só a tarefa com entrega pergunta ao GitHub; falha deixa o tempo não registrado
        corridas = corridas_do_projeto(projeto)
        if corridas is not None:
            github = intervalos_do_github(corridas)
    medidores = ler_medidores(args.medidor, das_janelas)
    tempos, fim, sem_orca = medir(
        n,
        inicio,
        segundos(indice.get("fim")),
        das_janelas,
        medidores,
        entregas=entregas,
        github=github,
    )
    previsto, real = primeira.get("previsto_min"), None
    if tempos:
        real = em_min(tempos["relógio"] - tempos["esperando o dono"])
    return {
        "projeto": projeto,
        "n": n,
        "indice": indice,
        "fatos": da_tarefa,
        "pontos": primeira.get("pontos"),
        "previsto": previsto if numero_valido(previsto) and previsto > 0 else None,
        "tempos": tempos,
        "real": real,
        "fim": fim,
        "sem_orca": sem_orca,
        "supervisor": linha_do_supervisor(medidores),
    }


def resultado(previsto, real):
    if previsto is None or real is None:
        return None
    if abs(real - previsto) < 15:
        return "dentro"
    razao = round(real / previsto, 1)
    if razao < 0.5:
        return "abaixo"
    if razao <= 1.5:
        return "dentro"
    return "passou" if razao <= 2 else "muito acima"


def anotadas(da_tarefa):
    """{causa: o último fato válido dela}."""
    return {
        f["causa"]: f
        for f in da_tarefa
        if f.get("fato") == "causa"
        and f.get("causa") in list(CAUSAS)
        and numero_valido(f.get("minutos"))
        and f["minutos"] >= 0
    }


def ja_nomeada(da_tarefa):
    """Minutos que `vaga` e `outra` já tiraram de `parada`."""
    anotacoes = anotadas(da_tarefa)
    return sum(tirado(anotacoes.get(c)) for c in NOMEIAM_PAUSA)


def tirado(anotacao):
    valor = (anotacao or {}).get("tirou")
    return valor if numero_valido(valor) else 0


MEDIDAS = (  # causa -> o tempo que medir() mede para ela
    ("vaga", "esperando vaga"),
    ("github", "esperou o GitHub"),
    ("parada", "parada"),
    ("preparo", "refeita por preparo"),
    ("codigo", "refeita por código"),
)


def medidos_de(a):
    """{causa: min} do que o relógio mediu; {} se não há medida. A chave do GitHub só existe com entrega."""
    tempos = a["tempos"] or {}
    return {c: em_min(tempos[n]) for c, n in MEDIDAS if tempos.get(n) is not None}


def teve_evento(a):
    """Houve bloqueio, pausa, interrupção ou atraso medido? Então exige lição, mesmo abaixo do previsto."""
    return any(minutos > 0 for minutos in medidos_de(a).values())


def conta(a, da_tarefa):
    """(resultado, {causa: min}, sem explicação): cada minuto acima numa causa só.

    Dentro do previsto não há excesso: vale o que foi anotado, até o que o relógio mediu."""
    como = resultado(a["previsto"], a["real"])
    if como is None:
        return como, {}, 0
    valores = medidos_de(a)
    if como not in ("passou", "muito acima"):
        dito = {
            c: min(f["minutos"], valores[c])
            for c, f in anotadas(da_tarefa).items()
            if valores.get(c, 0) > 0
        }
        return como, {c: dito[c] for c in CAUSAS if dito.get(c, 0) > 0}, 0
    valores.update({c: f["minutos"] for c, f in anotadas(da_tarefa).items()})
    causas, resta = {}, round(a["real"] - a["previsto"])
    for causa in CAUSAS:
        parte = min(valores.get(causa, 0), resta)
        if parte > 0:
            causas[causa] = parte
            resta -= parte
    return como, causas, resta


def cabecalho(a, como):
    pontos = a["pontos"]
    pontos = pontos_por_extenso(pontos) if type(pontos) is int else "não registrado"
    previsto, real = (
        "não registrado" if v is None else f"{numero(v)} min"
        for v in (a["previsto"], a["real"])
    )
    como = f" · {como}" if como else ""
    return f"Tarefa {a['n']}: {pontos} · previsto {previsto} · real {real}{como}"


def linha_de_tempo(a):
    if a["sem_orca"]:
        return (
            "Tempo: não registrado (não li o item no Orca: sem a espera pelo dono "
            "não há real)"
        )
    if a["tempos"] is None:
        return "Tempo: não registrado"
    return "Tempo: " + "; ".join(
        f"{nome} " + ("não registrado" if s is None else f"{numero(em_min(s))} min")
        for nome, s in a["tempos"].items()
    )


def linhas_de_causas(a, causas, sem):
    saida = [f"Acima do previsto: {numero(a['real'] - a['previsto'])} min"]
    saida += [f"- {CAUSAS[c]}: {numero(m)} min" for c, m in causas.items()]
    if sem > 0:
        saida.append(f"- sem explicação: {numero(sem)} min")
    return saida


def tem_licao(da_tarefa):
    """Só a lição conta: --sem-licao não libera atraso nem evento medido."""
    return any(f.get("fato") == "licao" for f in da_tarefa)


def compara(args):
    a = analisa(args)
    como, causas, sem = conta(a, a["fatos"])
    saida = [cabecalho(a, como), linha_de_tempo(a)]

    eu = f"python3 {shlex.quote(str(Path(__file__).resolve()))}"
    fechar = f"{eu} fecha {shlex.quote(a['projeto'])} {a['n']}"
    for caminho in args.medidor or []:
        fechar += f" --medidor {shlex.quote(caminho)}"
    licao = "--licao '<lição>' --onde <skill ou arquivo>"
    obrigatoria = (como in ("passou", "muito acima") or teve_evento(a)) and not tem_licao(a["fatos"])
    if como in ("passou", "muito acima"):
        saida += linhas_de_causas(a, causas, sem)
        parada = causas.get("parada", 0)
        pausa = em_min(a["tempos"]["em pausa no item"]) - ja_nomeada(a["fatos"])
        sem_nome = min(pausa, parada)
        dono_anotou = any(
            f.get("fato") == "causa"
            and f.get("causa") == "parada"
            and not f.get("resto")
            for f in a["fatos"]
        )
        if sem_nome >= PERGUNTA_MIN and not dono_anotou:
            saida.append(
                f"Pausa de {numero(sem_nome)} min: foi por vaga, por outra tarefa "
                "ou ficou parada?"
            )
            resto = f" {licao}" if obrigatoria else ""
            for causa, minutos in (
                ("vaga", causas.get("vaga", 0)),  # a espera medida; a pausa não vira vaga
                ("outra", causas.get("outra", 0) + sem_nome),
                ("parada", parada),
            ):
                saida.append(
                    f"  {fechar} --causa {causa} --minutos {int(minutos)} "
                    f"--nota '<o que houve>'{resto}"
                )
    falta = []
    if sem > 0:
        falta.append(
            f"- a causa de {numero(sem)} min: --causa <{'|'.join(CAUSAS)}> "
            "--minutos N --nota '<o que houve>'"
        )
    if obrigatoria:
        falta.append(f"- a lição, obrigatório para fechar: {licao}")
    if falta:
        saida += ["Falta anotar:", *falta]
    saida.append(f"Para fechar: {fechar}")
    print("\n".join(saida))


HASH_DE_REVISAO = re.compile(r"[0-9a-f]{40}")
LINK_DE_DOC = re.compile(r"\]\(([A-Za-z0-9_./-]+\.md)\)")  # o .md que o SKILL.md cita
CHAVES_DA_LICAO = ("licao", "onde", "causa", "skill", "revisao_skill")


def onde_esta(valor):
    """(nome, pasta, raiz) da skill registrada, por nome ou pelo caminho do SKILL.md.

    Arquivo avulso e documento que a skill só cita não valem: a lição precisa da skill."""
    caminhos = (
        [valor]
        if valor.endswith("SKILL.md")
        else [f"skills/{valor}/SKILL.md", f".claude/skills/{valor}/SKILL.md"]  # claude-only: skill também em .claude/skills, onde o Claude Code a procura
    )
    for raiz in (Path.cwd().resolve(), LISTA.parent.resolve()):
        for caminho in caminhos:
            alvo = (raiz / caminho).resolve()
            if alvo.name == "SKILL.md" and alvo.is_relative_to(raiz) and alvo.is_file():
                return alvo.parent.name, alvo.parent, raiz
    raise Falha(
        f"--onde '{valor}' não é uma skill nem um arquivo da Factory ou do projeto: "
        "arquivo avulso não vale, só skill registrada (nome ou caminho do SKILL.md). "
        "Nada gravado"
    )


def de_comparacao(texto):
    """Sem acento, sem caixa e com um espaço entre palavras: é assim que a regra se acha."""
    return " ".join(sem_acento(texto).split())


def git(repo, *args):
    """Saída do git no repositório; None se o git falhou (sem repositório, revisão ou arquivo)."""
    feito = subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    return feito.stdout if feito.returncode == 0 else None


def raiz_git(pasta_):
    saida = git(pasta_, "rev-parse", "--show-toplevel")
    return Path(saida.strip()).resolve() if saida else None


def repos_do_trabalho():
    """Onde a skill pode estar: o repositório de onde se roda e o da Factory."""
    repos = []
    for pasta_ in (Path.cwd(), LISTA.parent):
        repo = raiz_git(pasta_)
        if repo and repo not in repos:
            repos.append(repo)
    return repos


def conteudo_da_skill(repo, revisao, pasta, ler=git):
    """O SKILL.md da pasta na revisão e os .md dela que ele cita; None se não há SKILL.md."""
    skill = ler(repo, "show", f"{revisao}:{pasta}/SKILL.md")
    if skill is None:
        return None
    partes = []
    for caminho in caminhos_da_skill(pasta, skill):
        doc = skill if caminho == f"{pasta}/SKILL.md" else ler(repo, "show", f"{revisao}:{caminho}")
        if doc is not None:
            partes.append(doc)
    return "\n".join(partes)


def caminhos_da_skill(pasta, skill):
    """Caminhos em ordem de aparição, preservando links repetidos e autorreferências."""
    return [f"{pasta}/SKILL.md", *(
        caminho for link in LINK_DE_DOC.findall(skill)
        if (caminho := posixpath.normpath(f"{pasta}/{link}")).startswith(f"{pasta}/")
    )]


def revisao_que_incorpora(repo, pasta, licao):
    """(revisão, linha da regra) do commit mais novo que põe a lição na skill sem estar antes."""
    alvo = de_comparacao(licao)
    linhas = (git(repo, "log", "--format=%H %P", "--", pasta) or "").splitlines()
    revisoes = [(linha.split()[0], linha.split()[1:]) for linha in linhas if linha.split()]
    cache_expressao = {}
    oid_expressao = {}
    cache_oid = {}
    cache_normalizado = {}
    cache_partes = {}
    cache_arvore = {}
    proc = None
    try:
        proc = subprocess.Popen(
            ["git", "-C", str(repo), "cat-file", "--batch"],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )

        def resposta(expressao):
            cabecalho = proc.stdout.readline()
            campos = cabecalho.rstrip(b"\n").split()
            if not cabecalho.endswith(b"\n"):
                raise ValueError("cabeçalho cat-file incompleto")
            if len(campos) == 2 and campos[1] == b"missing":
                cache_expressao[expressao] = None
                return None
            if len(campos) != 3 or not campos[2].isdigit():
                raise ValueError("cabeçalho cat-file inválido")
            oid, tipo, tamanho = campos[0].decode("ascii"), campos[1], int(campos[2])
            bruto = proc.stdout.read(tamanho)
            if len(bruto) != tamanho or proc.stdout.read(1) != b"\n":
                raise ValueError("payload cat-file incompleto")
            return oid, tipo, bruto

        def guardar_blob(expressao, oid, tipo, bruto):
            if tipo != b"blob":
                raise ValueError("objeto cat-file não é blob")
            if oid not in cache_oid:
                cache_oid[oid] = bruto.decode("utf-8", "replace").replace("\r\n", "\n").replace("\r", "\n")
                cache_normalizado[oid] = de_comparacao(cache_oid[oid])
            cache_expressao[expressao] = cache_oid[oid]
            oid_expressao[expressao] = oid
            return cache_oid[oid]

        def ler(_repo, _cmd, expressao):
            if expressao in cache_expressao:
                return cache_expressao[expressao]
            proc.stdin.write((expressao + "\n").encode())
            proc.stdin.flush()
            item = resposta(expressao)
            if item is None:
                cache_expressao[expressao] = None
                return None
            return guardar_blob(expressao, *item)

        def ler_grupo(expressoes):
            pendentes = list(dict.fromkeys(e for e in expressoes if e not in cache_expressao))
            limite = os.fpathconf(proc.stdin.fileno(), "PC_PIPE_BUF")
            grupos = []
            grupo = []
            bytes_grupo = 0
            for expressao in pendentes:
                pedido = (expressao + "\n").encode()
                if grupo and bytes_grupo + len(pedido) > limite:
                    grupos.append(grupo)
                    grupo = []
                    bytes_grupo = 0
                grupo.append((expressao, pedido))
                bytes_grupo += len(pedido)
            if grupo:
                grupos.append(grupo)
            for grupo in grupos:
                proc.stdin.write(b"".join(pedido for _, pedido in grupo))
                proc.stdin.flush()
                for expressao, _ in grupo:
                    item = resposta(expressao)
                    if item is None:
                        cache_expressao[expressao] = None
                        continue
                    guardar_blob(expressao, *item)

        def oid_da_arvore(revisao):
            expressao = f"{revisao}:{pasta}"
            if expressao not in cache_expressao:
                proc.stdin.write((expressao + "\n").encode())
                proc.stdin.flush()
                item = resposta(expressao)
                if item is None or item[1] != b"tree":
                    cache_expressao[expressao] = None
                else:
                    cache_expressao[expressao] = item[0]
            return cache_expressao[expressao]

        def conteudo(revisao):
            arvore = oid_da_arvore(revisao)
            if arvore in cache_arvore:
                return cache_arvore[arvore]
            skill = ler(repo, "show", f"{revisao}:{pasta}/SKILL.md")
            if skill is None:
                return None
            caminhos = caminhos_da_skill(pasta, skill)
            expressoes = [f"{revisao}:{caminho}" for caminho in caminhos[1:]]
            ler_grupo(expressoes)
            partes = []
            for caminho in caminhos:
                texto = skill if caminho == caminhos[0] else ler(repo, "show", f"{revisao}:{caminho}")
                if texto is not None:
                    expressao = f"{revisao}:{caminho}"
                    normalizado = cache_normalizado[oid_expressao[expressao]]
                    if normalizado:
                        partes.append((texto, normalizado))
            chave = tuple(texto for texto, _ in partes)
            if chave not in cache_partes:
                cache_partes[chave] = ("\n".join(t for t, _ in partes), " ".join(n for _, n in partes))
            cache_arvore[arvore] = cache_partes[chave]
            return cache_arvore[arvore]

        for revisao, pais in revisoes:
            agora = conteudo(revisao)
            if agora is None or alvo not in agora[1]:
                continue
            antes = conteudo(pais[0]) if pais else None
            if antes is not None and antes[1] is not None and alvo in antes[1]:
                continue
            regra = next((l.strip() for l in agora[0].splitlines() if alvo in de_comparacao(l)), licao)
            return revisao, regra
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None
    finally:
        if proc is not None:
            for pipe in (proc.stdin, proc.stdout):
                if pipe is not None and not pipe.closed:
                    pipe.close()
            if proc.poll() is None:
                try:
                    proc.wait(timeout=30)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
    return None


def evidencia_da_skill(valor, licao):
    """Skill, regra e revisão que provam a lição; sem a regra numa revisão, nada se grava."""
    nome, pasta_abs, raiz = onde_esta(valor)
    repo = raiz_git(pasta_abs)
    achada = None
    if repo:
        pasta = pasta_abs.relative_to(repo).as_posix()
        achada = revisao_que_incorpora(repo, pasta, licao)
    if achada is None:
        raise Falha(
            f"a skill '{nome}' não tem a regra '{licao}' no conteúdo versionado: falta a regra "
            "(uma revisão precisa pô-la no SKILL.md ou no documento que ele indexa). "
            "Nada gravado"
        )
    revisao, regra = achada
    onde = pasta_abs.joinpath("SKILL.md").relative_to(raiz).as_posix()
    return {"onde": onde, "skill": nome, "regra": regra, "revisao_skill": revisao}


def identidade(f):
    """Hash canônico da linha crua: a identidade exata que `--listar` mostra e `repara-licao` aceita."""
    canonica = json.dumps(f, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonica.encode()).hexdigest()


def identidade_antiga(f):
    """Campos que o reparo da v2.6.13 gravava em `reparo_de`; serve só para ler esses reparos."""
    return {
        "projeto": f.get("projeto"),
        "tarefa": f.get("tarefa"),
        "hora": f.get("hora"),
        "licao": f.get("licao"),
    }


def licoes_com_identidade():
    """(identidade, lição) de cada lição do ledger, na ordem do arquivo.

    A identidade sai da linha crua; a lição devolvida já vem com o apelido do projeto."""
    crus = linhas("desempenho.jsonl", brutas=True)
    ids = [identidade(f) for f in crus]
    return [(i, f) for i, f in zip(ids, com_apelido(crus)) if f.get("fato") == "licao"]


def mesma_licao_sem_skill(f, licao):
    return (
        f.get("fato") == "licao"
        and not f.get("skill")
        and de_comparacao(str(f.get("licao") or "")) == de_comparacao(licao)
    )


def evidencia_valida(f):
    """A lição tem skill, regra e revisão, e a revisão põe a regra em relação à anterior."""
    nome, regra, revisao = f.get("skill"), f.get("regra"), f.get("revisao_skill")
    if not (
        isinstance(nome, str)
        and re.fullmatch(r"[\w.-]+", nome)
        and isinstance(regra, str)
        and regra.strip()
        and isinstance(revisao, str)
        and HASH_DE_REVISAO.fullmatch(revisao)
    ):
        return False
    licao = f.get("licao")
    if isinstance(licao, str) and licao.strip() and de_comparacao(licao) not in de_comparacao(regra):
        return False
    alvo = de_comparacao(regra)
    for repo in repos_do_trabalho():
        for pasta in (f"skills/{nome}", f".claude/skills/{nome}"):  # claude-only: skill também em .claude/skills, onde o Claude Code a procura
            agora = conteudo_da_skill(repo, revisao, pasta)
            if agora is None:
                continue
            pais = (git(repo, "log", "-1", "--format=%P", revisao) or "").split()
            antes = conteudo_da_skill(repo, pais[0], pasta) if pais else None
            return alvo in de_comparacao(agora) and not (
                antes is not None and alvo in de_comparacao(antes)
            )
    return False


def reparada(i, f, validas):
    """Linha com reparo numa evidência válida: pelo hash da linha ou pelos campos do reparo antigo."""
    antiga = identidade_antiga(f)
    return any(
        isinstance(e.get("reparo_de"), list) and (i in e["reparo_de"] or antiga in e["reparo_de"])
        for e in validas
    )


def registros_brutos(nome):
    """Todos os objetos JSONL de um registro, sem filtrar tipos de fato nem alterar linhas."""
    arquivo = pasta() / nome
    if not arquivo.exists():
        return []
    try:
        texto = arquivo.read_bytes().decode("utf-8", "replace")
    except OSError:
        raise Falha("não foi possível ler um dos registros de lições")
    lidas = []
    for linha in texto.split("\n"):
        if not linha.strip():
            continue
        try:
            dado = json.loads(linha)
        except (ValueError, RecursionError):
            continue
        if isinstance(dado, dict):
            lidas.append(dado)
    return lidas


def chave_f29(f):
    """Identidade de vínculo F29; alias de projeto iguala ao id sem mudar a identidade da linha."""
    projeto, tarefa, inicio, ident = (f.get(k) for k in ("projeto", "tarefa", "inicio", "id"))
    if not isinstance(projeto, str) or not projeto.strip():
        return None
    if not ((type(tarefa) is int) or (isinstance(tarefa, str) and tarefa)):
        return None
    if not isinstance(inicio, str) or not inicio or not isinstance(ident, str) or not ident:
        return None
    nomes = apelidos(factories() or {})
    return nomes.get(projeto, projeto), tarefa, inicio, ident


def regra_da_prova(f):
    """Regra canônica explícita para eventos variáveis; em outros fatos, a regra registrada."""
    canonica = f.get("regra_skill")
    if isinstance(canonica, str) and canonica.strip():
        return canonica
    regra = f.get("regra")
    return regra if isinstance(regra, str) else ""


def prova_f29_valida(licao, prova):
    """Confere regra Git e vínculo exato da prova complementar à ocorrência F29."""
    if chave_f29(licao) is None or chave_f29(licao) != chave_f29(prova):
        return False
    esperada = regra_da_prova(licao)
    regra = regra_da_prova(prova)
    if not esperada or not regra or de_comparacao(esperada) not in de_comparacao(regra):
        return False
    return evidencia_valida({**prova, "regra": regra})


def confere_licoes_geral(args):
    """Audita as lições de tarefa e F29 sem contar os fatos de evidência como lições."""
    desempenho = licoes_com_identidade()
    validas = [f for _, f in desempenho if evidencia_valida(f)]
    pendentes = [
        i for i, f in desempenho
        if f not in validas and not reparada(i, f, validas)
    ]

    f29_brutas = registros_brutos("licoes.jsonl")
    f29 = [f for f in f29_brutas if f.get("fato") == "licao_especialista"]
    evidencias = [
        f for nome in ("licoes.jsonl", "desempenho.jsonl")
        for f in registros_brutos(nome)
        if f.get("fato") == "licao_evidencia"
    ]
    for f in f29:
        direta = prova_f29_valida(f, f)
        vinculada = not direta and any(prova_f29_valida(f, e) for e in evidencias)
        if not direta and not vinculada:
            pendentes.append(identidade(f))

    if args.listar:
        if pendentes:
            print("\n".join(pendentes))
        return
    total = len(desempenho) + len(f29)
    print(f"lições: {total}")
    print(f"lições sem evidência: {len(pendentes)}")
    if pendentes:
        raise Falha("há lição sem evidência em skill: a regra precisa estar numa revisão da skill")


def anota(a, causa, minutos, nota, cabeca):
    """Os fatos novos de uma anotação; `vaga` e `outra` dão nome à pausa parada."""
    anterior = anotadas(a["fatos"]).get(causa)
    if anterior and (anterior["minutos"], anterior.get("nota")) == (minutos, nota):
        return []  # repetir não muda nada
    como, causas, sem = conta(a, a["fatos"])
    atual, parada = causas.get(causa, 0), causas.get("parada", 0)
    nomeia = causa in NOMEIAM_PAUSA
    if a["real"] is not None:
        medido = medidos_de(a).get(causa, 0)
        if como in ("passou", "muito acima"):
            cabe = sem + atual + (parada if nomeia else 0)
            onde = "sem explicação ou parados" if nomeia else "sem explicação"
        else:  # dentro do previsto: só o que o relógio mediu para a causa
            cabe, onde = medido, "medidos"
        if minutos > cabe:
            raise Falha(f"só há {numero(cabe)} min {onde} para '{causa}'")
        if causa == "vaga" and minutos > medido:  # vaga é a espera medida, nunca a pausa
            raise Falha(f"só há {numero(medido)} min de espera por vaga medida para 'vaga'")
    fato = {"fato": "causa", **cabeca, "causa": causa, "minutos": minutos, "nota": nota}
    if not nomeia:
        return [fato]

    ja_tirou, aumento = tirado(anterior), minutos - atual
    sai = 0
    # só a outra tarefa tira da pausa: a espera por vaga já está fora da parada
    if causa == "outra" and aumento > 0 and parada > 0:  # primeiro a pausa, depois o que passa do sem
        pausa = em_min(a["tempos"]["em pausa no item"]) - ja_nomeada(a["fatos"])
        sai = min(aumento, parada, max(pausa, 0))
        sai = min(sai + max(aumento - sai - sem, 0), parada)
    elif aumento < 0:
        sai = -min(-aumento, ja_tirou)  # negativo: devolve à parada
    fato["tirou"] = ja_tirou + sai
    if not sai:
        return [fato]
    resto = {"fato": "causa", **cabeca, "causa": "parada", "minutos": parada - sai}
    return [fato, {**resto, "resto": True}]


def confere_anotacoes(args):
    """A forma do que veio para o `fecha`, antes de medir qualquer coisa."""
    anotacao = (args.causa, args.minutos, args.nota)
    if any(v is not None for v in anotacao):
        if any(v is None for v in anotacao):
            raise Falha("--causa, --minutos e --nota andam juntos")
        if args.causa not in CAUSAS:
            raise Falha("--causa é um destes: " + ", ".join(CAUSAS))
        if not re.fullmatch(r"[0-9]{1,9}", args.minutos):
            raise Falha("--minutos é um número inteiro, de 0 para cima")
        frase(args.nota, "--nota")
    if args.sem_licao is not None:
        if args.licao is not None or args.onde is not None:
            raise Falha("ou há lição (--licao e --onde) ou não há (--sem-licao)")
        frase(args.sem_licao, "--sem-licao")
    if (args.licao is None) != (args.onde is None):
        raise Falha("--licao e --onde andam juntos")
    if args.licao is not None:
        frase(args.licao, "--licao")


# --- a faixa do ponto do dono: passou da faixa, o item ganha o porquê ----------

DIA_UTIL_MIN = 480  # proposta da spec: um dia útil de trabalho
FAIXA_MIN = {  # ponto do dono (escala de 1 a 5) -> minutos da faixa
    1: 30,
    2: 4 * 60,
    3: 2 * DIA_UTIL_MIN,
    4: 5 * DIA_UTIL_MIN,
    5: 10 * DIA_UTIL_MIN,
}
PARTES_QUE_SAO_CAUSA = (  # a "maior causa" sai daqui; espera por você e trabalho não
    "fila (em pausa no item)",
    "parada sem registro",
    "máquina cheia",
    "rodadas recusadas",
    "testes",
)


def pontos_do_dono():
    """{tarefa: ponto de 1 a 5 ou None} do painel do dono; a última linha de cada tarefa decide.

    Linha estragada e linha sem `escala` são puladas. Valor nulo cancela; escala que não é
    `cinco`, ou valor que não é inteiro de 1 a 5, não tem faixa."""
    arquivo = Path(os.environ.get("OBS_AGILE") or pasta() / "agile") / "painel.jsonl"
    try:
        texto = arquivo.read_bytes().decode("utf-8", "replace") if arquivo.is_file() else ""
    except OSError as erro:
        print(f"AVISO: não li o painel {arquivo}: {erro}", file=sys.stderr)
        return {}
    ultimo = {}
    for linha in texto.split("\n"):  # split("\n"), como em linhas()
        try:
            dado = json.loads(linha)
        except (ValueError, RecursionError):
            continue
        if not isinstance(dado, dict) or dado.get("tipo") != "pontos" or "escala" not in dado:
            continue
        n, valor = dado.get("tarefa"), dado.get("valor")
        if type(n) is int:
            ok = dado["escala"] == "cinco" and type(valor) is int and valor in FAIXA_MIN
            ultimo[n] = valor if ok else None
    return ultimo


def partes_do_relogio(t, testes):
    """(partes em min, relógio em min, não medido em min); partes + não medido = relógio.

    `t` são os `tempos` de medir(). O trabalho só é medido com medidor (espera por vaga e
    rodada); sem ele o resto do relógio é não medido. `testes` (min anotados ou None) sai do
    trabalho e não passa dele."""
    medido = t["esperando vaga"] is not None and t["refeita por preparo"] is not None
    trabalho = t["trabalhando"] if medido else 0
    gasto_testes = 0 if testes is None else min(testes * 60, trabalho)
    partes = {
        "espera por você": t["esperando o dono"],
        "fila (em pausa no item)": t["em pausa no item"],
        "parada sem registro": t["parada"] - t["em pausa no item"],
    }
    if t.get("esperou o GitHub") is not None:  # a chave só existe com entrega; sem leitura não entra
        partes["espera do GitHub"] = t["esperou o GitHub"]
    if medido:
        partes["máquina cheia"] = t["esperando vaga"]
        partes["rodadas recusadas"] = t["refeita por preparo"] + t["refeita por código"]
    if testes is not None:
        partes["testes"] = gasto_testes
    if medido:
        partes["trabalho"] = trabalho - gasto_testes
    medidas = {k: int(v // 60) for k, v in partes.items()}
    relogio = int(t["relógio"] // 60)
    return medidas, relogio, max(relogio - sum(medidas.values()), 0)


def comentario_da_faixa(n, valor, real, partes, relogio, nao_medido):
    causas = {c: partes[c] for c in PARTES_QUE_SAO_CAUSA if partes.get(c, 0) > 0}
    if causas:  # empate: a primeira da lista
        maior = max(causas, key=causas.get)
        dita = f"Maior causa medida: {maior}, {causas[maior]} min."
    else:
        dita = "Maior causa medida: nenhuma; o resto foi trabalho ou não deu para medir."
    saida = [
        f"Tarefa {n}: seu ponto {valor} (faixa de {FAIXA_MIN[valor]} min). "
        f"Real: {real} min, {real - FAIXA_MIN[valor]} min acima da faixa.",
        dita,
        f"Por onde foi o tempo (relógio de {relogio} min):",
        *(f"- {nome}: {minutos} min" for nome, minutos in partes.items()),
    ]
    if nao_medido:
        saida.append(f"- Não deu para medir: {nao_medido} min")
    return "\n".join(saida)


def avisa_faixa(a, valor, cabeca, testes):
    """Comenta no item por que a tarefa passou da faixa; devolve o fato `faixa`, ou None.

    Sem o aceite do Orca, nada é gravado: a próxima rodada tenta de novo."""
    partes, relogio, nao_medido = partes_do_relogio(a["tempos"], testes)
    texto = comentario_da_faixa(a["n"], valor, a["real"], partes, relogio, nao_medido)
    comando = os.environ.get("ORCA_CLI_COMMAND") or "orca"
    try:
        r = subprocess.run(
            [comando, "bot", "item", "comment", str(a["n"]), "--text", texto, "--json"],
            capture_output=True,
            text=True,
            timeout=PRAZO_ORCA_S,
        )
        aceito = r.returncode == 0 and json.loads(r.stdout).get("ok") is True
    except (OSError, subprocess.SubprocessError, ValueError, AttributeError):
        aceito = False
    if not aceito:
        print(
            f"AVISO: o Orca não aceitou o comentário da tarefa {a['n']}: nada gravado; "
            "a próxima rodada tenta de novo",
            file=sys.stderr,
        )
        return None
    return {
        "fato": "faixa",
        **cabeca,
        "pontos": valor,
        "faixa_min": FAIXA_MIN[valor],
        "real_min": a["real"],
        "relogio_min": relogio,
        "partes": partes,
        "nao_medido_min": nao_medido,
    }


def grava_fechamento(a, causa=None, minutos=None, nota=None, licao=None, onde=None,
                     sem_licao=None):
    """Grava o que se anotou e o fechamento de `a`; devolve (resultado, causas, sem).

    O `fecha` e a trava do fim gravam por aqui: a conta e a recusa são as mesmas."""
    cabeca = {
        "projeto": a["projeto"],
        "tarefa": a["n"],
        "hora": hora_iso(time.time()),
    }
    novos = []
    if causa is not None:
        novos = anota(a, causa, minutos, nota, cabeca)
    como, causas, sem = conta(a, a["fatos"] + novos)
    if a["real"] is None:  # sem o real não há conta: vale o que foi anotado
        ditas = anotadas(a["fatos"] + novos)
        causas = causas_de({"causas": {c: f["minutos"] for c, f in ditas.items()}})

    ultimo = {f.get("fato"): f for f in a["fatos"]}
    if licao is not None:
        # sem skill com a regra numa revisão, recusa antes de qualquer gravação
        fato = {"fato": "licao", **cabeca, "licao": licao, **evidencia_da_skill(onde, licao)}
        if causas:
            fato["causa"] = max(causas, key=causas.get)  # empate: a primeira da lista
        # a evidência nova aponta a linha antiga da mesma tarefa, sem editá-la
        reparo = [
            i
            for i, f in licoes_com_identidade()
            if f.get("tarefa") == a["n"] and mesma_licao_sem_skill(f, licao)
        ]
        if reparo:
            fato["reparo_de"] = reparo
        antes = ultimo.get("licao", {})
        if any(antes.get(k) != fato.get(k) for k in CHAVES_DA_LICAO):
            novos.append(fato)
    if sem_licao is not None:
        if ultimo.get("sem-licao", {}).get("motivo") != sem_licao:
            novos.append({"fato": "sem-licao", **cabeca, "motivo": sem_licao})

    evento = teve_evento(a)
    if como in ("passou", "muito acima") or evento:  # atraso ou evento medido: causa e lição
        quem = {"muito acima": "muito acima do previsto", "passou": "passou do previsto"}
        quem = quem.get(como, "evento medido")
        if not causas:
            raise Falha(f"{quem} e nenhuma causa medida: anote com --causa, --minutos e --nota")
        if not tem_licao(a["fatos"] + novos):
            regra = "evento medido exige lição" if evento else "atraso acima do previsto exige lição"
            raise Falha(
                f"{quem}: falta a lição (--licao e --onde); {regra}, e --sem-licao não libera"
            )

    valor = pontos_do_dono().get(a["n"])
    if (
        valor is not None
        and a["real"] is not None
        and a["real"] > FAIXA_MIN[valor]
        and not any(f.get("fato") == "faixa" for f in a["fatos"])
    ):
        ditas = anotadas(a["fatos"] + novos)
        testes = ditas["testes"]["minutos"] if "testes" in ditas else None
        fato = avisa_faixa(a, valor, cabeca, testes)
        if fato is not None:
            novos.append(fato)

    linha = {"tarefa": a["n"], "projeto": a["projeto"]}
    if a["real"] is not None:
        linha.update(fim=hora_iso(a["fim"]), real_min=a["real"])
    linha["causas"] = causas
    if novos:
        acrescenta("desempenho.jsonl", *novos)
    if any(a["indice"].get(k) != v for k, v in linha.items()):
        acrescenta("tarefas.jsonl", linha)
    return como, causas, sem


# --- a regra do git, conferida no `fecha` ---------------------------------------


def git_da_pasta(*args):
    """A saída do git na pasta atual; None se o comando falhou."""
    try:
        r = subprocess.run(["git", *args], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout.strip() if r.returncode == 0 else None


def versao_no_commit(ref):
    """A versão em `VERSION` ou `package.json` naquele commit; None se o projeto não tem."""
    texto = git_da_pasta("show", f"{ref}:VERSION")
    if texto is not None:
        return texto
    try:
        return json.loads(git_da_pasta("show", f"{ref}:package.json") or "").get("version")
    except (ValueError, AttributeError):
        return None


def falta_no_git():
    """O que falta no ramo da pasta atual, com o comando. Só lê (e busca a main).

    Pasta sem git passa. Sem remoto, só se cobra o commit."""
    if git_da_pasta("rev-parse", "--is-inside-work-tree") != "true":
        return []
    falta = []
    if git_da_pasta("status", "--porcelain"):
        falta.append("arquivo sem commit: git status; git add <arquivos> && git commit")
    if not git_da_pasta("remote"):
        return falta
    git_da_pasta("fetch", "--quiet", "origin", "main")  # sem rede, vale o que já se sabe
    if git_da_pasta("rev-parse", "--verify", "--quiet", "origin/main") is None:
        return falta
    ramo = git_da_pasta("branch", "--show-current") or "HEAD"
    na_main = git_da_pasta("merge-base", "--is-ancestor", "HEAD", "origin/main") is not None
    if not na_main and git_da_pasta("rev-list", "HEAD", "--not", "--remotes"):
        falta.append(f"commit sem envio: git push -u origin {shlex.quote(ramo)}")
    if ramo == "main":
        return falta
    antes = depois = None
    if na_main:  # já juntado: compara a main antes e depois da junção que o trouxe
        linha = (git_da_pasta("rev-list", "--first-parent", "HEAD..origin/main") or "").split()
        caminho = set((git_da_pasta("rev-list", "--ancestry-path", "HEAD..origin/main") or "").split())
        juncao = next((c for c in reversed(linha) if c in caminho), None)
        if juncao and git_da_pasta("merge-base", "--is-ancestor", "HEAD", f"{juncao}^1") is None:
            antes, depois = f"{juncao}^1", juncao
    else:
        antes, depois = git_da_pasta("merge-base", "origin/main", "HEAD"), "HEAD"
    entrega = f"python3 {shlex.quote(str(Path(__file__).resolve().with_name('entrega.py')))}"
    entrega += " --bump patch --titulo '<título>' --corpo <arquivo>"
    if antes and versao_no_commit(depois) is not None and versao_no_commit(antes) == versao_no_commit(depois):
        falta.append(f"versão sem subir: {entrega}")
    if not na_main:
        falta.append(f"ramo {ramo} sem junção na main: {entrega}")
    return falta


def licao_do_release(args):
    """SPEC 442: o release diz se a tarefa aprendeu: o id da lição, "nenhuma" (--sem-licao) ou None (sem dado)."""
    if args.sem_licao is not None:
        return "nenhuma"
    if args.licao:
        import licao_do_especialista  # tardio: licao_do_especialista importa este módulo (CAUSAS, acrescenta)
        return licao_do_especialista.id_da_licao(args.causa or "", args.licao)
    return None


def passagem_do_fecha(n, args):
    """SPEC 442: o release sai no fecha. passagens.py fica ao lado e é carregado pelo caminho (como o escrita.py do
    spec); desempenho.py copiado sozinho não tem passagens e segue sem registrar. Falha só avisa."""
    caminho = Path(__file__).with_name("passagens.py")
    if not caminho.exists():
        return
    try:
        modulo = importlib.util.spec_from_file_location("passagens", caminho)
        lib = importlib.util.module_from_spec(modulo)
        modulo.loader.exec_module(lib)
        lib.sai("release", tarefa=n, licao=licao_do_release(args))
    except Exception as e:
        print(f"AVISO passagens: {type(e).__name__}: {e}; o comando segue", file=sys.stderr)


def fecha(args):
    confere_anotacoes(args)
    a = analisa(args)
    if a["sem_orca"]:
        raise Falha(
            f"não li o item {a['n']} no Orca: sem a espera pelo dono não há real. "
            "Nada gravado"
        )
    falta = falta_no_git()
    if falta:
        raise Falha(
            f"a tarefa {a['n']} não fecha com o git pendente nesta pasta. Nada gravado\n- "
            + "\n- ".join(falta)
        )
    como, causas, sem = grava_fechamento(
        a,
        causa=args.causa,
        minutos=None if args.causa is None else int(args.minutos),
        nota=args.nota,
        licao=args.licao,
        onde=args.onde,
        sem_licao=args.sem_licao,
    )

    passagem_do_fecha(a["n"], args)
    saida = [f"FECHADA: tarefa {a['n']}", cabecalho(a, como)]
    if a["supervisor"]:
        saida.append(a["supervisor"])
    if a["real"] is None:
        saida.append(
            "Fechada sem o real (não registrado): não vira parecida enquanto não "
            "houver o tempo."
        )
    elif como in ("passou", "muito acima"):
        saida += linhas_de_causas(a, causas, sem)
    print("\n".join(saida))


# --- a trava do fim (o estima chama antes da primeira estimativa) --------------

TRAVA_DO_FIM_DESDE = "2026-12-24T03:00:00Z"  # o que terminou até esta hora não é cobrado
TRAVA_DO_FIM_TETO = 10  # no máximo as estimadas mais novas, olhadas por vez
TRAVA_DO_FIM_PRAZO_S = 8  # espera total pelo Orca; passou disto, avisa e segue


def estimadas_antes(projeto, n):
    """Tarefas do projeto estimadas antes de começar, sem real no índice: as mais novas."""
    indice, horas = ler_indice(), {}
    for f in fatos():
        if (
            f.get("fato") == "estimativa"
            and f.get("quando") == "antes"
            and f.get("projeto") == projeto
            and f["tarefa"] != n  # a própria tarefa nunca se barra
        ):
            horas.setdefault(f["tarefa"], ordem_de_hora(f.get("hora")))
    sem_real = [
        t for t in horas if not numero_valido(indice.get(t, {}).get("real_min"))
    ]
    return sorted(sem_real, key=horas.get, reverse=True)[:TRAVA_DO_FIM_TETO]


def recusa(pendentes, nova):
    """A mensagem que lista as pendentes, com os comandos prontos para colar."""
    eu = f"python3 {shlex.quote(str(Path(__file__).resolve()))}"
    saida = [f"nada da tarefa {nova} foi gravado. Antes, anote estas:"]
    for a in pendentes:
        p, t = shlex.quote(a["projeto"]), a["n"]
        saida += [
            f"A tarefa {t} teve atraso ou evento medido sem causa e lição; "
            "anote antes de começar outra",
            f"  {eu} compara {p} {t}",
            f"  {eu} fecha {p} {t} --causa '<causa>' --minutos '<minutos>' "
            "--nota '<o que houve>' --licao '<lição>' --onde '<skill ou arquivo>'",
        ]
    saida.append(
        f"  causa: {'|'.join(CAUSAS)}; --minutos é o que ela tomou (o compara mostra)"
    )
    return "\n".join(saida)


def trava_do_fim(projeto, n):
    """Fecha sozinho o que terminou e dá para medir; recusa o muito acima sem causa e lição.

    Só conta o que terminou depois de TRAVA_DO_FIM_DESDE, lido pelo Orca com o prazo que
    resta. Orca ou registro ilegível: AVISO e segue; Orca que falhou para de perguntar."""
    corte = segundos(TRAVA_DO_FIM_DESDE)
    prazo = time.monotonic() + TRAVA_DO_FIM_PRAZO_S
    candidatas = estimadas_antes(projeto, n)
    nao_li, pendentes = [], []
    for i, t in enumerate(candidatas):
        trechos = pausas(t, math.inf, prazo=prazo - time.monotonic())
        if trechos is None:  # Orca falhou: não pergunta pelos outros
            nao_li += candidatas[i:]
            break
        mudancas = _orca[t][1]  # o que a pausas leu
        if not mudancas or mudancas[-1][1] != "done" or mudancas[-1][0] <= corte:
            continue  # ainda corre, foi cancelada, ou terminou antes do corte
        try:
            a = analisa(argparse.Namespace(projeto=projeto, tarefa=str(t), medidor=None))
        except (Falha, OSError):  # índice com outro projeto, registro que não abre
            nao_li.append(t)
            continue
        como =resultado(a["previsto"], a["real"])
        if como is None:  # sem o real não há como fechar: avisa e segue
            nao_li.append(t)
            continue
        try:
            grava_fechamento(a)
        except Falha:  # atraso ou evento sem causa e lição: a próxima estimativa recusa
            pendentes.append(a)
            continue
        print(
            f"Fechei a tarefa {t}: previsto {numero(a['previsto'])} min, "
            f"real {numero(a['real'])} min, {como}"
        )
    if nao_li:
        print(
            "AVISO: não li no Orca ou no registro as tarefas "
            f"{', '.join(map(str, nao_li))}: seguem sem fechar",
            file=sys.stderr,
        )
    if pendentes:
        raise Falha(recusa(pendentes, n))


# --- o que se repete -----------------------------------------------------------


def proposta(causa, fechadas, fatos_):
    """O que fazer com a causa: a lição que já há, ou a trava se ela não bastou."""
    licoes = [
        f
        for f in fatos_
        if f.get("fato") == "licao" and f.get("licao") and f.get("causa") == causa
    ]
    if not licoes:
        return (
            "não há lição: escreva na skill que já trata do assunto "
            "(nova só se nenhuma servir)"
        )
    ultima = sorted(licoes, key=lambda f: ordem_de_hora(f.get("hora")))[-1]
    onde = uma_linha(ultima.get("onde") or "sem onde")
    primeira_estimativa = {}
    for f in fatos_:
        if f.get("fato") == "estimativa":
            primeira_estimativa.setdefault(f["tarefa"], f)
    comecou = {  # estimada "depois" não diz quando começou
        n: ordem_de_hora(f.get("hora"))
        for n, f in primeira_estimativa.items()
        if f.get("quando") == "antes"
    }
    depois = [
        t
        for t in fechadas
        if causa in causas_de(t)
        and comecou.get(t["tarefa"], "") > ordem_de_hora(ultima.get("hora"))
    ]
    if depois:
        return (
            f"a lição em {onde} não bastou ({len(depois)} tarefa(s) depois dela): "
            "transforme em trava"
        )
    return f"já há lição em {onde}, e nenhuma tarefa depois dela"


def padroes(args):
    """O que se repete: causa em 3 tarefas ou que custa 60 min vira proposta."""
    fechadas = [t for t in ler_indice().values() if isinstance(t.get("causas"), dict)]
    print(f"Tarefas fechadas: {len(fechadas)}")
    fatos_ = fatos()
    soma = {}
    for t in fechadas:
        for causa, minutos in causas_de(t).items():
            tarefas_, total = soma.get(causa, (0, 0))
            soma[causa] = (tarefas_ + 1, total + minutos)
    achadas = [
        (causa, *soma[causa])
        for causa in CAUSAS
        if causa in soma
        and (soma[causa][0] >= PADRAO_TAREFAS or soma[causa][1] >= PADRAO_MINUTOS)
    ]
    if not achadas:
        print(
            f"Nenhuma causa se repetiu em {PADRAO_TAREFAS} tarefas nem custou "
            f"{PADRAO_MINUTOS} min."
        )
        return
    achadas.sort(key=lambda c: c[2], reverse=True)  # a mais cara primeiro
    for causa, tarefas_, total in achadas:
        print(
            f"- {CAUSAS[causa]}: {tarefas_} tarefa(s), {numero(total)} min. "
            f"PROPOSTA: {proposta(causa, fechadas, fatos_)}"
        )


def pendencia(identidade):
    """A lição da identidade, se ainda não tem evidência; None se já tem. Falha se não existe."""
    licoes = licoes_com_identidade()
    alvo = next((f for i, f in licoes if i == identidade), None)
    if alvo is None:
        raise Falha(
            f"não há lição com a identidade {identidade}: veja com "
            "confere-licoes --listar. Nada gravado"
        )
    validas = [f for _, f in licoes if evidencia_valida(f)]
    if alvo in validas or reparada(identidade, alvo, validas):
        return None
    return alvo


def repara_licao(args):
    """Põe evidência de skill numa lição antiga, achada pela identidade da linha; o ledger só cresce.

    A validação Git roda sem trava, em paralelo. A conferência final e a gravação andam juntas,
    sob trava exclusiva do arquivo, e só gravam se o registro ainda começa pelos bytes vistos.
    Repetir não grava de novo: a lição já coberta sai 0 sem tocar no arquivo."""
    arquivo = pasta() / "desempenho.jsonl"
    visto = arquivo.read_bytes() if arquivo.exists() else b""
    if pendencia(args.identidade) is None:
        print(f"lição {args.identidade[:12]} já tem evidência: nada gravado")
        return
    evidencia = evidencia_da_skill(args.onde, args.regra)  # recusa antes de gravar
    fd = os.open(arquivo, os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)  # um reparo grava por vez
        if not arquivo.read_bytes().startswith(visto):
            raise Falha("o registro mudou durante a validação: nada gravado")
        alvo = pendencia(args.identidade)
        if alvo is None:
            print(f"lição {args.identidade[:12]} já tem evidência: nada gravado")
            return
        linha = {
            "fato": "licao",
            **{k: alvo[k] for k in ("projeto", "tarefa", "hora") if k in alvo},
            "licao": args.regra,  # a redação sanitizada da skill, não a lição antiga
            **evidencia,
            "reparo_de": [args.identidade],
        }
        acrescenta("desempenho.jsonl", linha)
    finally:
        os.close(fd)  # soltar o descritor solta a trava
    print(f"REPARADA: lição {args.identidade[:12]} com a regra da skill {evidencia['skill']}")


def confere_licoes(args):
    """Quantas lições não têm evidência em skill; sai 1 se houver alguma. Imprime só totais.

    Com `--listar`, imprime só a identidade (hash) de cada pendência e sai 0."""
    if args.geral:
        return confere_licoes_geral(args)
    licoes = licoes_com_identidade()
    validas = [f for _, f in licoes if evidencia_valida(f)]
    sem = [i for i, f in licoes if f not in validas and not reparada(i, f, validas)]
    if args.listar:
        if sem:
            print("\n".join(sem))
        return
    print(f"lições: {len(licoes)}")
    print(f"lições sem evidência: {len(sem)}")
    if sem:
        raise Falha("há lição sem evidência em skill: a regra precisa estar numa revisão da skill")


class Argumentos(argparse.ArgumentParser):
    def error(self, message):  # o argparse sairia com 2
        raise Falha(f"{self.format_usage().strip()} ({message})")


def main(argv=None):
    for saida in (sys.stdout, sys.stderr):
        saida.reconfigure(errors="replace")
    parser = Argumentos(description=__doc__.split("\n")[0])
    comandos = parser.add_subparsers(dest="comando", required=True)
    s = comandos.add_parser("semelhantes")
    s.add_argument("projeto")
    s.add_argument("--pedido", required=True)
    s.set_defaults(rodar=semelhantes)
    e = comandos.add_parser("estima")
    e.add_argument("projeto")
    e.add_argument("tarefa")
    e.add_argument("--pontos", required=True)
    e.add_argument("--razao", required=True)
    e.add_argument("--pedido")
    e.add_argument("--revisao")
    e.add_argument("--causa")
    e.set_defaults(rodar=estima)
    c = comandos.add_parser("compara")
    f = comandos.add_parser("fecha")
    for sub, rodar in ((c, compara), (f, fecha)):
        sub.add_argument("projeto")
        sub.add_argument("tarefa")
        sub.add_argument("--medidor", action="append")
        sub.set_defaults(rodar=rodar)
    for opcao in ("--causa", "--minutos", "--nota", "--licao", "--onde", "--sem-licao"):
        f.add_argument(opcao)
    p = comandos.add_parser("padroes")
    p.set_defaults(rodar=padroes)
    k = comandos.add_parser("confere-licoes")
    k.add_argument("--geral", action="store_true")
    k.add_argument("--listar", action="store_true")
    k.set_defaults(rodar=confere_licoes)
    r = comandos.add_parser("repara-licao")
    r.add_argument("identidade")
    r.add_argument("--onde", required=True)
    r.add_argument("--regra", required=True)
    r.set_defaults(rodar=repara_licao)
    t = comandos.add_parser("trava")
    t.add_argument("id")
    t.add_argument("--tarefa", required=True)
    t.set_defaults(rodar=trava)
    try:
        args = parser.parse_args(argv)
        args.rodar(args)
    except (Falha, OSError) as erro:
        print(f"FALHA: {erro}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
