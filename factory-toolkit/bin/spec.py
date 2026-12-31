#!/usr/bin/env python3
"""Spec registrada: confere o modelo e guarda cada versão, sem sobrescrever.

spec.py confere <arquivo>
spec.py registra <tarefa> <arquivo>            confere e grava a versão seguinte
spec.py registra --antiga <tarefa> <arquivo>   grava texto livre, sem conferir
spec.py mostra <tarefa>                        imprime a última versão como gravada

Pasta: FACTORY_SPECS_DIR, ou ~/.local/share/factory/specs (pastas 0700, arquivos 0600).
Só biblioteca padrão. Modelo: templates/spec.md.
"""

import importlib.util
import os
import re
import sys
import tempfile
from pathlib import Path

LIMITE = 512 * 1024
MARCA_LIVRE = "<!-- formato: livre -->"
TAREFA = re.compile(r"[1-9][0-9]{0,17}")
VERSAO = re.compile(r"v([1-9][0-9]*)\.md")
FICHA = ("Tarefa", "Versão", "Data", "Autor", "Factory", "Pontos", "Prazo", "Risco")
PONTOS = ("1", "2", "3", "5", "8", "13", "21")
NOVE = {
    1: "Pedido", 2: "Objetivo", 3: "Escopo", 4: "Requisitos", 5: "Critérios de aceite",
    6: "Partes e prazo", 7: "Decisões", 8: "Referências", 9: "Versões",
}
CINCO = (1, 2, 4, 5, 6)  # pontos 1 e 2 (SKILL.md, "Quanto vale"): só as de D2
SECAO = {"P": 1, "R": 4, "A": 5, "D": 7, "F": 8}  # seção em que cada item mora
DETECTA = re.compile(r"- \*\*([PDFRA])-?\d")
ITEM = {
    "P": re.compile(r"- \*\*P(\d+)\*\* · (.*\S.*)"),
    "D": re.compile(r"- \*\*D(\d+)\*\* · (.*\S.*)"),
    "F": re.compile(r"- \*\*F(\d+)\*\* · (.*\S.*)"),
    "R": re.compile(r"- \*\*R-(\d+)\.\*\* (.*\S.*)"),
    "A": re.compile(r"- \*\*A-(\d+)\.\*\* (.*\S.*)"),
}


class Recusa(Exception):
    """Motivo de recusa, dito ao usuário sem traceback."""


def rotulo(tipo, n):
    return f"{tipo}{n}" if tipo in "PDF" else f"{tipo}-{n}"


def valor_invalido(chave, valor):
    if chave == "Tarefa" and not TAREFA.fullmatch(valor):
        return "ficha: Tarefa tem de ser um número de 1 a 18 algarismos"
    if chave == "Versão" and not re.fullmatch(r"[1-9][0-9]*", valor):
        return "ficha: Versão tem de ser um número"
    if chave == "Pontos" and valor not in PONTOS:
        return "ficha: Pontos é 1, 2, 3, 5, 8, 13 ou 21"
    if chave == "Risco" and valor != "nenhum" and not re.fullmatch(r"precisa do seu ok: .+", valor):
        return "ficha: Risco é 'nenhum' ou 'precisa do seu ok: <motivo>'"
    return None


def corpo_da_spec(texto):
    """[(linha, texto)] fora de bloco de código e antes de "## Anexo"."""
    corpo = []
    dentro = False
    for numero, linha in enumerate(texto.split("\n"), 1):
        if linha.startswith(("```", "~~~")):
            dentro = not dentro
        elif not dentro:
            if linha.startswith("## Anexo"):
                break
            corpo.append((numero, linha))
    return corpo


def erros_de_escrita(texto):
    """Erros do bin/escrita.py (A-12), carregado pelo caminho: spec.py segue só com a biblioteca padrão."""
    caminho = Path(__file__).with_name("escrita.py")
    modulo = importlib.util.spec_from_file_location("escrita", caminho)
    lib = importlib.util.module_from_spec(modulo)
    modulo.loader.exec_module(lib)
    return lib.defeitos(texto)


def confere_texto(texto):
    """Lista de (linha ou None, motivo) das faltas; vazia quando a spec passa."""
    erros = erros_de_escrita(texto)  # antes do laço de critérios, que reusa o nome "texto"
    corpo = corpo_da_spec(texto)

    titulo = texto.split("\n", 1)[0]
    if not titulo.startswith("# "):
        erros.append((1, "o título é a primeira linha e começa com `# `"))
    elif sum(c.isalpha() for c in titulo) > 70:
        erros.append((1, "o título passa de 70 letras"))

    # ficha: a primeira lista de "- **" logo depois do título; termina na primeira linha que não começa assim
    ficha = []
    for numero, linha in corpo[1:]:
        if linha.startswith("- **"):
            ficha.append((numero, linha))
        elif ficha or linha.strip():
            break
    linhas_da_ficha = {numero for numero, _ in ficha}
    if len(ficha) != len(FICHA):
        erros.append((ficha[0][0] if ficha else None,
                      f"ficha: são {len(FICHA)} linhas, e há {len(ficha)}"))
    valores = {}
    for (numero, linha), chave in zip(ficha, FICHA):
        m = re.fullmatch(r"- \*\*([^*]+):\*\* (.+)", linha)
        if not m or m.group(1) != chave:
            erros.append((numero, f"ficha: a linha tem de ser {chave}, nesta ordem"))
            break
        valores[chave] = m.group(2)
        motivo = valor_invalido(chave, m.group(2))
        if motivo:
            erros.append((numero, motivo))

    # pontos 1 e 2 pedem só as cinco de D2; o número de cada seção fica o original
    esperadas = [(k, NOVE[k]) for k in CINCO] if valores.get("Pontos") in ("1", "2") else list(NOVE.items())
    cabecalhos = [(numero, linha) for numero, linha in corpo if linha.startswith("## ")]
    for i, (k, nome) in enumerate(esperadas):
        if i == len(cabecalhos):
            erros.append((None, f"faltam seções a partir de {k}, {nome}"))
            break
        numero, linha = cabecalhos[i]
        if linha != f"## {k}. {nome}":
            erros.append((numero, f"esperava a seção {k}, {nome}, nesta posição"))
            break
    else:
        for numero, _ in cabecalhos[len(esperadas):]:
            erros.append((numero, "seção a mais, fora do modelo"))

    secao = None
    seq = dict.fromkeys("PDFRA", 0)
    ids = {"P": set(), "D": set(), "F": set(), "A": set()}
    citacoes = []  # (linha, "P1")
    provas = []  # (linha, número do A)
    criterios = []  # (linha, número, texto)
    for numero, linha in corpo:
        if numero in linhas_da_ficha:
            continue
        if linha.startswith("## "):
            m = re.match(r"## (\d+)\. ", linha)
            secao = int(m.group(1)) if m else None
            continue
        # só conta como item a linha com prefixo e número; "- **Fora do produto:**" é texto
        d = DETECTA.match(linha)
        if d is None:
            continue
        tipo = d.group(1)
        m = ITEM[tipo].fullmatch(linha)
        if not m:
            erros.append((numero, f"item {tipo} fora do formato do modelo"))
            continue
        n, texto = int(m.group(1)), m.group(2)
        seq[tipo] += 1
        if secao != SECAO[tipo]:
            erros.append((numero, f"{rotulo(tipo, n)} fora da seção {SECAO[tipo]}"))
        if n != seq[tipo]:
            erros.append((numero, f"{rotulo(tipo, n)} fora de ordem: esperava {rotulo(tipo, seq[tipo])}"))
        if tipo != "R":
            ids[tipo].add(n)
        if tipo == "P" and not re.search(r'"[^"]+"', texto):
            erros.append((numero, f"{rotulo(tipo, n)} sem a fala entre aspas"))
        if tipo == "A":
            criterios.append((numero, n, texto))
        if tipo == "R":
            if not re.search(r"\*\*(NÃO )?DEVEM?\*\*", texto):
                erros.append((numero, f"{rotulo(tipo, n)} sem **DEVE**, **DEVEM**, **NÃO DEVE** ou **NÃO DEVEM**"))
            cits = re.findall(r"\[((?:[PDF][0-9]+)(?:, [PDF][0-9]+)*)\]", texto)
            if not cits:
                erros.append((numero, f"{rotulo(tipo, n)} sem citação [P#, D#, F#]"))
            citacoes += [(numero, x) for c in cits for x in c.split(", ")]
            prova = re.search(r"Prova: ((?:A-[0-9]+)(?:, A-[0-9]+)*)", texto)
            if not prova:
                erros.append((numero, f"{rotulo(tipo, n)} sem prova: Prova: A-<n>"))
            else:
                provas += [(numero, int(x[2:])) for x in prova.group(1).split(", ")]

    for numero, x in citacoes:
        if int(x[1:]) not in ids[x[0]]:
            erros.append((numero, f"cita {x}, que não existe"))
    for numero, n in provas:
        if n not in ids["A"]:
            erros.append((numero, f"prova A-{n}, que não existe"))
    provados = {n for _, n in provas}
    for numero, n, texto in criterios:
        if n not in provados and not texto.startswith("No seu painel"):
            erros.append((numero, f"A-{n} não é provado por nenhum requisito"))
    return erros


def le_texto(caminho):
    """Texto UTF-8 do arquivo, com o limite de 512 KB; o motivo da recusa é a exceção."""
    try:
        with open(caminho, "rb") as f:
            dados = f.read(LIMITE + 1)
    except OSError as e:
        raise Recusa(f"não consigo ler o arquivo: {e.strerror or e}")
    if len(dados) > LIMITE:
        raise Recusa("o arquivo passa de 512 KB")
    try:
        return dados.decode("utf-8")
    except UnicodeDecodeError:
        raise Recusa("o arquivo não é UTF-8")


def raiz():
    return Path(os.environ.get("FACTORY_SPECS_DIR") or Path.home() / ".local/share/factory/specs")


def tarefa_valida(tarefa):
    if not TAREFA.fullmatch(tarefa):
        raise Recusa("a tarefa tem de ser um número de 1 a 18 algarismos, sem zero à frente")


def versao_mais_nova(pasta):
    if not pasta.is_dir():
        return 0
    numeros = []
    for p in pasta.iterdir():
        m = VERSAO.fullmatch(p.name)
        if m:
            numeros.append(int(m.group(1)))
    return max(numeros, default=0)


def ficha_da_tarefa(texto):
    for _, linha in corpo_da_spec(texto):
        m = re.fullmatch(r"- \*\*Tarefa:\*\* (.+)", linha)
        if m:
            return m.group(1)
    return None


def grava_versao(pasta, dados, ultima):
    """Cria v<n>.md por os.link de um temporário; nunca abre versão existente para escrita."""
    pasta.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    pasta.mkdir(mode=0o700, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=pasta, prefix=".registro-", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(dados)
        k = ultima + 1
        while True:
            destino = pasta / f"v{k}.md"
            try:
                os.link(tmp, destino)
                return destino
            except FileExistsError:
                k += 1  # outro gravou este número antes: a versão vai para o seguinte
    finally:
        os.unlink(tmp)


def mostra_erros(erros):
    for numero, motivo in erros:
        print(f"ERRO linha {numero}: {motivo}" if numero else f"ERRO: {motivo}")


def confere(caminho):
    try:
        texto = le_texto(caminho)
    except Recusa as e:
        print(f"ERRO: {e}")
        return 1
    erros = confere_texto(texto)
    if erros:
        mostra_erros(erros)
        return 1
    print("OK")
    return 0


def passagem_do_registro(tarefa):
    """SPEC 442: com a spec registrada, pedido e spec estão completos e a tarefa entra em aprova. passagens.py é
    carregado pelo caminho (como o escrita.py), para spec.py seguir só com a biblioteca padrão. Falha só avisa."""
    try:
        modulo = importlib.util.spec_from_file_location("passagens", Path(__file__).with_name("passagens.py"))
        lib = importlib.util.module_from_spec(modulo)
        modulo.loader.exec_module(lib)
        lib.entra("aprova", tarefa=tarefa, supervisor=lib.sessao_do_ambiente())
    except Exception as e:
        print(f"AVISO passagens: {type(e).__name__}: {e}; o comando segue", file=sys.stderr)


def registra(tarefa, caminho, antiga):
    tarefa_valida(tarefa)
    try:
        texto = le_texto(caminho)
    except Recusa as e:
        print(f"ERRO: {e}")
        return 1
    if antiga:  # anexo B: texto livre, sem conferir nada além do arquivo e da tarefa
        dados = f"{MARCA_LIVRE}\n{texto}".encode("utf-8")
    else:
        erros = confere_texto(texto)
        if erros:
            mostra_erros(erros)
            return 1
        if ficha_da_tarefa(texto) != tarefa:
            print(f"ERRO: a ficha é de outra tarefa; o registro é da tarefa {tarefa}")
            return 1
        dados = texto.encode("utf-8")
    pasta = raiz() / tarefa
    ultima = versao_mais_nova(pasta)
    if ultima and (pasta / f"v{ultima}.md").read_bytes() == dados:
        print(f"IGUAL: tarefa {tarefa}, a versão {ultima} já tem este texto")
    else:
        print(f"REGISTRADA: {grava_versao(pasta, dados, ultima)}")
    passagem_do_registro(tarefa)
    return 0


def mostra(tarefa):
    tarefa_valida(tarefa)
    pasta = raiz() / tarefa
    ultima = versao_mais_nova(pasta)
    if not ultima:
        raise Recusa(f"a tarefa {tarefa} não tem spec registrada")
    sys.stdout.buffer.write((pasta / f"v{ultima}.md").read_bytes())
    sys.stdout.flush()
    return 0


USO = "uso: spec.py confere <arquivo> | registra [--antiga] <tarefa> <arquivo> | mostra <tarefa>"


def main(argv):
    try:
        if len(argv) == 2 and argv[0] == "confere":
            return confere(argv[1])
        if len(argv) == 2 and argv[0] == "mostra":
            return mostra(argv[1])
        if argv[:1] == ["registra"]:
            antiga = argv[1:2] == ["--antiga"]
            resto = argv[2:] if antiga else argv[1:]
            if len(resto) == 2:
                return registra(resto[0], resto[1], antiga)
        print(USO, file=sys.stderr)
        return 2
    except Recusa as e:
        print(f"FALHA: {e}", file=sys.stderr)
        return 1
    except OSError as e:
        print(f"FALHA: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
