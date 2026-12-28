#!/usr/bin/env python3
"""Conferência por folha: lista os e2e a rodar (um por linha).

São os e2e que o spec toca (touches_paths e creates_paths sob a pasta e2e) mais os que citam um rótulo
que a folha muda (seção `## Rótulos` do spec, um `- texto` por linha, ou --rotulo). `--sempre` soma
arquivos fixos (ex.: visual-geral). O e2e completo roda uma vez no fim da tarefa, não por folha.

Uso: python bin/conferencia.py <spec> [--e2e tests/e2e] [--rotulo texto]... [--sempre arquivo]...
"""
import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ciclo_preflight import caminhos, frontmatter  # noqa: E402


def rotulos_do_spec(texto):
    m = re.search(r"^## Rótulos\s*$(.*?)(?=^## |\Z)", texto, re.M | re.S)
    return [l[2:].strip() for l in (m.group(1).splitlines() if m else []) if l.startswith("- ") and l[2:].strip()]


def lista(spec, e2e, rotulos, sempre):
    texto = Path(spec).read_text(encoding="utf-8")
    fm = frontmatter(texto)
    pasta = e2e.rstrip("/") + "/"
    achados = {p for c in ("touches_paths", "creates_paths") for p in caminhos(fm.get(c)) if p.startswith(pasta)}
    rotulos = rotulos + rotulos_do_spec(texto)
    for arq in sorted(Path(pasta).rglob("*.ts")) if Path(pasta).is_dir() else []:
        if any(r in arq.read_text(encoding="utf-8", errors="replace") for r in rotulos):
            achados.add(arq.as_posix())
    return sorted(achados | set(sempre))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("spec")
    p.add_argument("--e2e", default="tests/e2e")
    p.add_argument("--rotulo", action="append", default=[])
    p.add_argument("--sempre", action="append", default=[])
    a = p.parse_args()
    print("\n".join(lista(a.spec, a.e2e, a.rotulo, a.sempre)))
