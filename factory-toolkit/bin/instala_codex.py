#!/usr/bin/env python3
"""Liga as skills da Factory no Codex e grava a tradução de ferramentas no AGENTS.md global.

Uso: python3 bin/instala_codex.py [--ensaio]

Usa só $HOME e $CODEX_HOME (padrão $HOME/.codex). O que já estiver no caminho vai para
$HOME/.local/state/fabrica/codex-copias/<hora UTC>/, nunca é apagado.
"""
import argparse
import os
import re
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

SKILLS = ("factory", "factory-licoes", "task-spec", "factory-vigia")
INICIO = b"<!-- fabrica-codex:inicio -->"
FIM = b"<!-- fabrica-codex:fim -->"
TEXTO = """\
## Factory (vale para todo projeto)

- Todo projeto começa pela Factory: chame `$factory` (lista em `/skills`), leia o SKILL.md inteiro e, junto, o de `factory-licoes`. O Codex não aceita `/factory`.
- Antes de começar, leia `~/.claude/CLAUDE.md` (regras globais de quem usa a máquina) e o `CLAUDE.md` do projeto: valem para você.
- Antes do primeiro comando: `export CVG_HOME="$HOME/fabrica/.agents"`. Python só no conda `dev-env`.

Mesmo um pedido pequeno passa pelo fluxo inteiro: SUPERVISOR registrado, Task-Spec assinado, `cvg loop`, `folha.py aceite`. O SUPERVISOR não escreve o código. As pastas temporárias que o `cvg` e o `folha.py` criam fazem parte do fluxo, mesmo quando o pedido fala em pasta isolada.

As skills usam o vocabulário do Claude Code. No Codex:

| A skill diz | No Codex |
|---|---|
| ferramenta `Skill` ou `/nome` | ler `~/.agents/skills/<nome>/SKILL.md`, ou chamar `$nome` |
| `$HOME/.claude/skills/factory/../../bin/...` | o mesmo caminho |
| Bash com `run_in_background` e `timeout` | rodar no terminal e consultar até terminar; comando longo sempre por `folha.py fundo` |
| `Agent` com `subagent_type` (leitura, análise, revisão) | não há equivalente: `worker-start` do Orca não carrega especialista, e o WORKER Claude aberto assim recusa criar subagente. Leia você mesmo ou abra uma folha no `cvg loop` |
| WORKER de código | `cvg loop --agent claude` com `CVG_CLAUDE_AGENT=<especialista>` |
| travas e ganchos do Claude | não rodam no Codex: cumpra à mão (só especialista; suíte e build só no WORKER) |

Os WORKERS são Claude, até a pessoa responsável dizer outra coisa.
"""
BLOCO = INICIO + b"\n" + TEXTO.encode() + FIM


class Recusa(Exception):
    pass


def dentro(caminho, pasta):
    caminho, pasta = os.path.realpath(caminho), os.path.realpath(pasta)
    return os.path.commonpath([caminho, pasta]) == pasta


def lugar(caminho):
    """Onde a entrada está, sem seguir o link dela mesma."""
    pasta, nome = os.path.split(os.path.normpath(caminho))
    return os.path.join(os.path.realpath(pasta), nome)


def planeja_skills(home):
    """[(nome, destino, alvo)] do que falta ligar. Confere tudo antes de qualquer mudança."""
    claude = home / ".claude"
    origens = {nome: claude / "skills" / nome for nome in SKILLS}
    faltam = [str(o / "SKILL.md") for o in origens.values() if not (o / "SKILL.md").is_file()]
    if faltam:
        raise Recusa("falta " + ", ".join(faltam))

    pasta = home / ".agents" / "skills"
    protegidas = [claude, *origens.values()]
    if any(dentro(pasta, p) for p in protegidas):
        raise Recusa(f"{pasta} aponta para dentro do Claude ou do alvo de uma skill")

    plano = []
    for nome, origem in origens.items():
        destino = pasta / nome
        alvo = str(origem)
        if origem.is_symlink():
            # link relativo vale a partir da pasta do Claude, não da pasta do Codex
            alvo = os.path.join(origem.parent, os.readlink(origem))
        if destino.is_symlink() and os.readlink(destino) == alvo:
            continue
        # mover o destino não pode levar junto a origem do Claude (nem um elo do link dela)
        elo = str(origem)
        for _ in range(40):
            if lugar(elo) == lugar(destino):
                raise Recusa(f"a origem {origem} passa por {destino}")
            if not os.path.islink(elo):
                break
            elo = os.path.join(os.path.dirname(elo), os.readlink(elo))
        if not destino.is_symlink() and destino.is_dir() and dentro(origem, destino):
            raise Recusa(f"a origem {origem} está dentro de {destino}")
        plano.append((nome, destino, alvo))
    return plano


def planeja_agents(home, codex):
    """(arquivo, conteúdo novo), ou None se já está em dia."""
    arquivo = codex / "AGENTS.md"
    if codex.exists() and not codex.is_dir():
        raise Recusa(f"{codex} não é uma pasta")
    # antes de ler: um link aqui não pode levar ao Claude, às skills nem às credenciais
    real = Path(os.path.realpath(arquivo))
    protegidas = [home / ".claude", *(home / ".claude" / "skills" / n for n in SKILLS)]
    if any(dentro(real, p) for p in protegidas) or real.name in ("config.toml", "auth.json"):
        raise Recusa(f"{arquivo} aponta para um arquivo que não pode ser tocado")

    atual = arquivo.read_bytes() if os.path.lexists(arquivo) and arquivo.exists() else b""
    marcas = re.findall(re.escape(INICIO) + b"|" + re.escape(FIM), atual)
    if marcas != [INICIO, FIM] * (len(marcas) // 2):
        raise Recusa(f"marcadores fabrica-codex sem par em {arquivo}")

    if marcas:
        par = re.compile(re.escape(INICIO) + b".*?" + re.escape(FIM), re.DOTALL)
        antes, *depois = par.split(atual)
        novo = antes + BLOCO + b"".join(depois)
    elif atual:
        folga = b"" if atual.endswith(b"\n\n") else b"\n" if atual.endswith(b"\n") else b"\n\n"
        novo = atual + folga + BLOCO + b"\n"
    else:
        novo = BLOCO + b"\n"
    return None if novo == atual else (arquivo, novo)


def instala(ensaio):
    if not os.environ.get("HOME"):
        raise Recusa("HOME não definido")
    home = Path(os.path.abspath(os.environ["HOME"]))
    codex = Path(os.path.abspath(os.environ.get("CODEX_HOME") or home / ".codex"))
    skills = planeja_skills(home)
    agents = planeja_agents(home, codex)

    hora = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S.%fZ")
    copias = home / ".local" / "state" / "fabrica" / "codex-copias" / hora
    faria = "faria: " if ensaio else ""

    for nome, destino, alvo in skills:
        if os.path.lexists(destino):
            guardado = copias / "skills" / nome
            print(f"{faria}mover {destino} -> {guardado}")
            if not ensaio:
                guardado.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(destino, guardado)
        print(f"{faria}ligar {destino} -> {alvo}")
        if not ensaio:
            destino.parent.mkdir(parents=True, exist_ok=True)
            os.symlink(alvo, destino, target_is_directory=True)

    if agents:
        arquivo, novo = agents
        if arquivo.exists():
            print(f"{faria}copiar {arquivo} -> {copias / 'AGENTS.md'}")
            if not ensaio:
                copias.mkdir(parents=True, exist_ok=True)
                shutil.copy2(arquivo, copias / "AGENTS.md")
        print(f"{faria}gravar o bloco da Factory em {arquivo}")
        if not ensaio:
            arquivo.parent.mkdir(parents=True, exist_ok=True)
            # escrita direta mantém link e permissão; se cortar no meio, há a cópia acima
            arquivo.write_bytes(novo)

    if not skills and not agents:
        print("tudo já instalado")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--ensaio", action="store_true", help="só mostra o que faria")
    args = parser.parse_args()
    try:
        instala(args.ensaio)
    except (Recusa, OSError) as erro:
        print(f"instala_codex: {erro}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
