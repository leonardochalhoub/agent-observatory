"""Trava de escopo multi-motor: reprova leitura exclusiva do Claude sem justificativa.

Uso: check_motor_scope.py --root RAIZ --files ARQ... --changed ARQ...

Examina só os .py de --changed (código novo); legado intacto passa.
Leitura é literal de texto cujo valor inteiro é um diretório de sessão, como
"~/.claude/projects" ou ".codex". Arquivo que lê dois ou mais motores passa.
Caminho só do Claude passa só com `# claude-only: <motivo>` na mesma linha.

Saída: 0 aceito, 1 reprovado, 2 arquivo ilegível ou que não é Python.
"""
import argparse
import ast
import re
import sys
from pathlib import Path

MOTORES = ("claude", "codex", "grok", "kimi", "gemini")

# Prefixo opcional (~, $HOME, /home/usuario) e depois o diretório do motor.
PREFIXO = r"(?:~|\$HOME|\$\{HOME\}|/(?:home|Users)/[^/]+)?/?"
CAMINHO = re.compile(rf"{PREFIXO}\.({'|'.join(MOTORES)})(?:/|$)")
JUSTIFICATIVA = re.compile(r"#\s*claude-only:\s*\S.{9,}")


def leituras(fonte: str) -> list[tuple[int, str]]:
    """Lista (linha, motor) de cada literal que aponta para diretório de sessão."""
    achados = []
    for no in ast.walk(ast.parse(fonte)):
        if isinstance(no, ast.Constant) and isinstance(no.value, str):
            casou = CAMINHO.match(no.value)
            if casou:
                achados.append((no.lineno, casou.group(1)))
    return achados


def reprovas(nome: str, fonte: str) -> list[str]:
    """Problemas do arquivo; lista vazia significa aceito."""
    achados = leituras(fonte)
    if {motor for _, motor in achados} != {"claude"}:
        return []  # sem leitura, ou lê mais de um motor
    linhas = fonte.splitlines()
    return [
        f"{nome}:{linha}: leitura só do Claude sem "
        "'# claude-only: <motivo>' na mesma linha"
        for linha, _ in achados
        if not JUSTIFICATIVA.search(linhas[linha - 1])
    ]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Trava leitura só-Claude.")
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--files", nargs="*", default=[])
    parser.add_argument("--changed", nargs="*", default=[])
    args = parser.parse_args(argv)

    novos = set(args.changed)
    falhas: list[str] = []
    for nome in args.files:
        if nome not in novos or not nome.endswith(".py"):
            continue  # legado intacto não é examinado
        try:
            fonte = (args.root / nome).read_text(encoding="utf-8")
            falhas += reprovas(nome, fonte)
        except (OSError, UnicodeDecodeError, SyntaxError) as erro:
            print(f"{nome}: não foi possível examinar: {erro}")
            return 2
    for falha in falhas:
        print(falha)
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
