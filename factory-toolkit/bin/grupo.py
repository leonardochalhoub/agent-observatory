#!/usr/bin/env python3
"""F66: o grupo `tipo-tamanho` de uma folha (ex.: `tela-S`), pelos arquivos que ela toca.

Fonte: `touches_paths` e `creates_paths` da spec; tamanho: `effort` (XS, S ou M). Pesos por arquivo:
banco 3, tela 2, dado 1, ferramenta 1, texto 0,4 (aqui em décimos). Vale a maior soma; empate segue
a ordem da tabela. Arquivo de teste não conta. Só biblioteca padrão: spec ilegível dá `sem-grupo`
com um AVISO e nunca recusa nada (quem chama decide o que fazer com o aviso).

Uso: python3 bin/grupo.py <spec.md>   imprime GRUPO=… (e AVISO: … se houver) e sai com 0.
"""
import sys
from pathlib import Path

SEM_GRUPO = "sem-grupo"
TAMANHOS = ("XS", "S", "M")
PESO = {"banco": 30, "tela": 20, "dado": 10, "ferramenta": 10, "texto": 4}  # décimos; a ordem é o desempate


def _valor(bruto):
    v = bruto.strip()
    if " #" in v:  # comentário depois do valor
        v = v.split(" #", 1)[0].rstrip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
        return v[1:-1]
    return v


def _frontmatter(texto):
    """Campos do frontmatter: texto ou lista de texto. None se não há frontmatter legível (chave repetida conta como ilegível)."""
    linhas = [linha.rstrip("\r") for linha in texto.split("\n")]
    if not linhas or linhas[0] != "---":
        return None
    fim = next((i for i in range(1, len(linhas)) if linhas[i] == "---"), None)
    if fim is None:
        return None
    campos, lista = {}, None
    for linha in linhas[1:fim]:
        if not linha.strip() or linha.lstrip().startswith("#"):
            continue
        if linha[0] in " \t":  # item de lista (`  - caminho`); o resto indentado não importa aqui
            if lista is not None and linha.lstrip().startswith("- "):
                lista.append(_valor(linha.lstrip()[2:]))
            continue
        chave, sep, valor = linha.partition(":")
        chave, valor = chave.strip(), valor.strip()
        if not sep or not chave or chave in campos:
            return None
        lista = None
        if valor == "":
            lista = campos[chave] = []
        elif valor.startswith("[") and valor.endswith("]"):
            campos[chave] = [_valor(v) for v in valor[1:-1].split(",") if v.strip()]
        else:
            campos[chave] = _valor(valor)
    return campos


def _caminho(bruto):
    c = bruto.strip().replace("\\", "/")
    return c[2:] if c.startswith("./") else c


def _pastas(caminho):
    return caminho.split("/")[:-1]


def e_de_teste(caminho):
    """Arquivo de teste não conta no peso: tests/, e2e/, *.spec.*, *.test.* e test_*.py."""
    nome = caminho.rsplit("/", 1)[-1]
    return (any(p in ("tests", "e2e") for p in _pastas(caminho)) or ".spec." in nome
            or ".test." in nome or nome.startswith("test_"))


def tipo_do_arquivo(caminho):
    """Tipo do arquivo pela primeira regra que casa (ordem da tabela), ou None se nenhuma casa."""
    pastas, nome = _pastas(caminho), caminho.rsplit("/", 1)[-1]
    if nome.endswith(".sql") or "supabase" in pastas:
        return "banco"
    if nome.endswith((".tsx", ".css", ".svg")) or "components" in pastas or "i18n" in pastas:
        return "tela"
    if nome.endswith((".ts", ".js", ".mjs")):
        return "dado"
    if nome.endswith((".py", ".sh")) or "bin" in pastas:
        return "ferramenta"
    if nome.endswith((".md", ".json", ".yaml")):
        return "texto"
    return None


def avaliar(texto):
    """(grupo, aviso): aviso é None quando o grupo sai limpo da spec. Nunca levanta exceção."""
    campos = _frontmatter(texto)
    if campos is None:
        return SEM_GRUPO, "spec sem frontmatter legível: grupo sem-grupo"
    effort = campos.get("effort")
    if effort not in TAMANHOS:
        return SEM_GRUPO, f"effort {effort!r} fora de XS, S e M: grupo sem-grupo"
    caminhos = []
    for chave in ("touches_paths", "creates_paths"):
        itens = campos.get(chave, [])
        if not isinstance(itens, list):
            return SEM_GRUPO, f"{chave} não é lista: grupo sem-grupo"
        caminhos += [_caminho(i) for i in itens]
    caminhos = list(dict.fromkeys(c for c in caminhos if c))  # o mesmo arquivo duas vezes conta uma
    if not caminhos:
        return SEM_GRUPO, None  # spec legível sem caminhos: sem-grupo calado; o AVISO é só para spec ilegível
    contam = [c for c in caminhos if not e_de_teste(c)]
    if not contam:  # contrato só de teste: tela se tiver e2e/, dado no resto
        tipo = "tela" if any("e2e" in _pastas(c) for c in caminhos) else "dado"
        return f"{tipo}-{effort}", None
    pontos, sem_tipo = {}, []
    for c in contam:
        tipo = tipo_do_arquivo(c)
        if tipo is None:
            sem_tipo.append(c)
            continue
        pontos[tipo] = pontos.get(tipo, 0) + PESO[tipo]
    if not pontos:
        return SEM_GRUPO, f"nenhum arquivo de tipo conhecido em {sem_tipo}: grupo sem-grupo"
    tipo = max((t for t in PESO if t in pontos), key=pontos.get)  # max devolve o primeiro empate: a ordem da tabela
    aviso = f"sem tipo conhecido, não contam no peso: {', '.join(sem_tipo)}" if sem_tipo else None
    return f"{tipo}-{effort}", aviso


def grupo_da_spec(texto):
    """O grupo `tipo-tamanho` (ou `sem-grupo`) da spec em texto."""
    return avaliar(texto)[0]


def main(argv):
    if len(argv) != 1:
        print("uso: python3 bin/grupo.py <spec.md>", file=sys.stderr)
        return 2
    try:
        grupo, aviso = avaliar(Path(argv[0]).read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError) as erro:
        grupo, aviso = SEM_GRUPO, f"spec não lida ({erro}): grupo sem-grupo"
    print(f"GRUPO={grupo}")
    if aviso:
        print(f"AVISO: {aviso}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
