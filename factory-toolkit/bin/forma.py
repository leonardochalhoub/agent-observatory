#!/usr/bin/env python3
"""Forma do contrato: o erro de forma é recusado antes da assinatura e antes do laço (T-20261224-forma-do-contrato).

  erros(texto, raiz, laco=False)   uma string por recusa, com a linha e o conserto; [] passa
                                   laco=True também recusa teste comitado depois do contrato (B-2)
  --aceitos <pasta>                relatório dos contratos aceitos (*.md): LIDOS, RECUSADOS (sempre 0) e
                                   RECUSARIAM (quantos a regra crua recusaria, sem a isenção de accepted: true)

Contrato com `accepted: true` não passa por estas regras (R-3): já foi aceito. Este arquivo não importa o
folha.py (o folha.py importa este): as funções de frontmatter e caminho moraram aqui por isso.
"""
import argparse, fnmatch, re, subprocess, sys
from pathlib import Path


def secao(texto, titulo):
    m = re.search(rf"^## {titulo}[ \t]*$(.*?)(?=^## |\Z)", texto, re.M | re.S)
    return m.group(1) if m else ""


def frontmatter_de(texto):
    """Frontmatter YAML como mapa, ou (None, motivo). Chave repetida recusa: nenhuma leitura pega a última."""
    linhas = texto.split("\n")  # '---' inteiro na linha de abertura e na de fechamento; frontmatter vazio é vazio
    fim = next((i for i in range(1, len(linhas)) if linhas[i] == "---"), None)
    if not linhas or linhas[0] != "---" or fim is None:
        return None, "spec sem frontmatter ('---' sozinho na linha de abertura e na de fechamento)"
    try:
        import yaml
    except ImportError:
        return None, "PyYAML ausente no python do preflight (rode no Python da Factory (FABRICA_PY))"

    class Estrito(yaml.SafeLoader):
        # data não vira objeto: '2026-02-30' é texto, e nenhuma conversão de calendário falha no meio
        yaml_implicit_resolvers = {k: [r for r in v if r[0] != "tag:yaml.org,2002:timestamp"]
                                   for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}

        def construct_mapping(self, node, deep=False):
            chaves = [self.construct_object(k, deep=deep) for k, _ in node.value]
            repetidas = sorted({str(c) for c in chaves if chaves.count(c) > 1})
            if repetidas:
                raise yaml.constructor.ConstructorError(None, None, f"chave repetida: {repetidas}", node.start_mark)
            return super().construct_mapping(node, deep)

    try:
        dados = yaml.load("\n".join(linhas[1:fim]), Loader=Estrito)
    except Exception as e:  # qualquer falha de leitura é recusa com motivo, nunca traceback
        return None, "frontmatter não é YAML válido: " + " ".join(str(e).split())
    return (dados, None) if isinstance(dados, dict) else (None, "frontmatter precisa ser um mapa de chaves")


def caminho_relativo(p):
    """(caminho, é_pasta) na forma canônica do repositório, ou None. Sem '.', '..', segmento vazio, barra inicial,
    barra invertida nem unidade 'C:' no começo. Um './' inicial é aceito; pasta termina em '/'."""
    if not isinstance(p, str) or not p:
        return None
    if p == "./":
        return ".", True
    pasta = p.endswith("/")
    base = p[:-1] if pasta else p
    if base.startswith("./"):
        base = base[2:]
    if (not base or any(seg in ("", ".", "..") for seg in base.split("/")) or base.startswith("/")
            or "\\" in base or re.match(r"[A-Za-z]:", base)):
        return None
    return base, pasta


def coberto_por(caminho, pasta, declarados):
    """Igual a um declarado do mesmo tipo, ou dentro de um declarado que é pasta. Pasta termina em '/': 'src' é arquivo e não cobre 'src/a.py'."""
    return any((caminho == d and pasta == dp) or (dp and (d == "." or caminho.startswith(d + "/"))) for d, dp in declarados)


def e_teste(caminho):
    """Pasta de teste (tests/, e2e/) ou arquivo test_*.py: não conta no Do-Not-Touch nem no limite de arquivos."""
    return caminho.split("/", 1)[0] in ("tests", "e2e") or fnmatch.fnmatch(caminho.rsplit("/", 1)[-1], "test_*.py")


def declarados(dados):
    """(caminho, é_pasta) de touches_paths e creates_paths. O que não se lê fica fora: problemas_de_teste recusa."""
    return [c for chave in ("touches_paths", "creates_paths") if isinstance(dados.get(chave), list)
            for c in map(caminho_relativo, dados[chave]) if c]


def _blocos(texto_secao):
    """Corpo de cada bloco de código cercado (``` ou ~~~, de qualquer tamanho), em ordem."""
    return [corpo for _, corpo in re.findall(r"^ {0,3}(`{3,}|~{3,})[^\n]*\n(.*?)^ {0,3}\1", texto_secao, re.M | re.S)]


def _do_not_touch(texto, arquivos):
    """B-1 e B-4: a linha inteira conta, cada crase é caminho proibido. '(exceto ...)' na mesma linha poupa o arquivo
    cujo nome traz uma palavra de 7 letras ou mais da exceção. arquivos: (caminho, é_pasta) sem os de teste."""
    erros = []
    for linha in secao(texto, "Do-Not-Touch").splitlines():
        proibidos = [c for c in map(caminho_relativo, re.findall(r"`([^`]+)`", linha)) if c]
        if not proibidos:
            continue
        exceto = re.search(r"\(exceto(.*)", linha, re.I)
        palavras = {p.lower() for p in re.findall(r"[^\W\d_]{7,}", exceto.group(1))} if exceto else set()
        cobertos = [c for c, pasta in arquivos
                    if coberto_por(c, pasta, proibidos)
                    and not any(p in c.rsplit("/", 1)[-1].lower() for p in palavras)]
        if cobertos:
            erros.append(f"Do-Not-Touch cobre {', '.join(cobertos)}, que está em touches_paths ou creates_paths. "
                         f"Linha: {linha.strip()}. Conserto: tire o arquivo do contrato, ou tire o caminho desta "
                         "linha do Do-Not-Touch.")
    return erros


def _evals_fora_do_primeiro(texto):
    """B-1: eval_N definido fora do primeiro bloco de código de ## Success Criteria."""
    blocos = _blocos(secao(texto, "Success Criteria"))
    fora = sorted({n for corpo in blocos[1:] for n in re.findall(r"\b(eval_\d+)\s*\(\)", corpo)})
    return [f"{n} está fora do primeiro bloco de código de ## Success Criteria. "
            f"Conserto: ponha {n} no primeiro bloco." for n in fora]


GREP_C = re.compile(r"\bgrep\b[^|;&\n]*?\s-[a-zA-Z]*c")  # grep -c, -cE, -Ec...


def _grep_solto(texto):
    """B-1: grep -c que não está depois de '$(' na linha, sem '|| true' nem '| wc -l': sai com erro se a conta dá zero."""
    erros = []
    for corpo in _blocos(secao(texto, "Success Criteria")):
        for linha in corpo.splitlines():
            m = GREP_C.search(linha)
            if m and "$(" not in linha[:m.start()] and "|| true" not in linha and "| wc -l" not in linha:
                erros.append(f"grep -c sem '|| true' nem '| wc -l': sai com erro quando a conta dá zero. "
                             f"Linha: {linha.strip()}. Conserto: acrescente ' || true' ao fim da linha.")
    return erros


def _limite(raiz, arquivos):
    """B-5: max_changed_files de .cvg/gate.yaml contra os arquivos fora de teste, sem repetir um arquivo.
    Gate que existe e não se lê recusa com o motivo; projeto sem o campo não tem limite."""
    gate = Path(raiz, ".cvg", "gate.yaml")
    if not gate.exists():
        return []
    try:
        import yaml
    except ImportError:
        return ["PyYAML ausente no python do preflight (rode no Python da Factory (FABRICA_PY))"]
    try:
        dados = yaml.safe_load(gate.read_text(encoding="utf-8"))
    except OSError as e:
        return [f".cvg/gate.yaml não se lê: {e.strerror}. Conserto: corrija o arquivo, ele é o limite do projeto."]
    except (UnicodeDecodeError, yaml.YAMLError) as e:
        return [f".cvg/gate.yaml não é YAML válido: {' '.join(str(e).split())}. Conserto: corrija o arquivo."]
    if dados is None:
        return []
    if not isinstance(dados, dict):
        return [".cvg/gate.yaml precisa ser um mapa de chaves. Conserto: corrija o arquivo."]
    if "max_changed_files" not in dados:
        return []
    limite = dados["max_changed_files"]
    if isinstance(limite, bool) or not isinstance(limite, int) or limite < 1:
        return [f".cvg/gate.yaml: max_changed_files precisa ser inteiro maior que 0, não {limite!r}. "
                "Conserto: escreva um número inteiro, ex.: max_changed_files: 12."]
    n = len({c for c, _ in arquivos})
    if n <= limite:
        return []
    return [f"contrato declara {n} arquivos fora de tests/ em touches_paths e creates_paths, e o limite de "
            f".cvg/gate.yaml (max_changed_files) é {limite}. Conserto: divida a folha em Task-Specs menores "
            f"até caber em {limite} arquivos."]


def _git(raiz, *args):
    return subprocess.run(["git", *args], cwd=raiz, check=True, text=True, capture_output=True).stdout


def _laco(raiz, dados, todos):
    """B-2: teste comitado depois do contrato (cvg/execution/<id>) e fora de touches_paths e creates_paths.
    Sem registro de execução não recusa. todos: (caminho, é_pasta) de touches_paths e creates_paths, com os de teste."""
    ident = dados.get("id")
    if not isinstance(ident, str) or not ident.strip():
        return []
    try:
        contratos = _git(raiz, "log", "--format=%H", "--", f"cvg/execution/{ident}").splitlines()
        if not contratos:
            return []
        contrato = contratos[-1]  # contrato[-1]: o commit mais antigo do registro
        linha = _git(raiz, "rev-list", "--first-parent", "HEAD").splitlines()
        args = ["log", "--format=", "--name-only", "--diff-filter=A"]
        if contrato in linha:
            args.extend(("--first-parent", "--no-diff-merges"))
        args.append(f"{contrato}..HEAD")
        novos = _git(raiz, *args).splitlines()
    except (OSError, subprocess.CalledProcessError) as e:
        return [f"histórico do git não se lê para conferir o laço ({e}). Conserto: rode no checkout do projeto."]
    tocados = [caminho_relativo(n) for n in novos if n.strip()]
    fora = sorted({c[0] for c in tocados if c and e_teste(c[0]) and not coberto_por(c[0], False, todos)})
    if not fora:
        return []
    return [f"teste comitado depois do contrato e fora de touches_paths e creates_paths: {', '.join(fora)}. "
            f"Conserto: declare o arquivo em creates_paths do contrato; para conferir, rode 'python3 <arquivo>'."]


def _regras(texto, dados, raiz, laco=False):
    todos = declarados(dados)
    arquivos = [(c, p) for c, p in todos if not e_teste(c)]
    erros = _do_not_touch(texto, arquivos) + _evals_fora_do_primeiro(texto) + _grep_solto(texto)
    erros += _limite(raiz, arquivos)
    if laco:
        erros += _laco(raiz, dados, todos)
    return erros


def erros(texto, raiz, laco=False):
    """Recusas de forma do contrato, uma string cada, com a linha e o conserto; [] passa.
    raiz: o projeto (onde mora .cvg/gate.yaml). laco=True também confere o teste depois do contrato (B-2)."""
    dados, falha = frontmatter_de(texto)
    if falha or dados.get("accepted") is True:  # frontmatter ilegível: problemas_de_teste já recusa; accepted: R-3
        return []
    return _regras(texto, dados, Path(raiz), laco)


def relatorio(pasta, raiz):
    """B-3: LIDOS, RECUSADOS (0 para aceitos) e RECUSARIAM (a regra crua, sem a isenção de accepted)."""
    lidos = recusados = riam = 0
    detalhe = []
    for arq in sorted(pasta.glob("*.md")):
        try:
            texto = arq.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as e:
            print(f"FALHA: {arq.name} não se lê: {e}", file=sys.stderr)
            return 1
        lidos += 1
        recusados += bool(erros(texto, raiz))
        dados, falha = frontmatter_de(texto)
        crua = [] if falha else _regras(texto, dados, raiz)
        riam += bool(crua)
        detalhe += [f"  {arq.name}: {msg}" for msg in crua]
    for linha in detalhe:
        print(linha)
    print(f"LIDOS: {lidos}")
    print(f"RECUSADOS: {recusados}")
    print(f"RECUSARIAM: {riam}")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description="Forma do contrato (ver o topo deste arquivo).")
    p.add_argument("--aceitos", metavar="PASTA", type=Path, required=True,
                   help="pasta com os contratos aceitos (*.md): conta quantos a regra recusaria")
    a = p.parse_args(argv)
    if not a.aceitos.is_dir():
        print(f"FALHA: {a.aceitos} não é pasta", file=sys.stderr)
        return 2
    return relatorio(a.aceitos, Path.cwd())


if __name__ == "__main__":
    sys.exit(main())
