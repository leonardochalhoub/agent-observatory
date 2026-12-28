#!/usr/bin/env bash
# =============================================================================
# brief-limites.sh — imprime o bloco de limites do brief do executor, se íntegro
#
# Lê skills/fabrica/references/limites.md e confere o sha256 do texto aprovado
# (guardado aqui). Igual ao aprovado: imprime o texto e sai 0. Ausente, ilegível,
# vazio ou com qualquer palavra diferente: diz o motivo em stderr e sai 1. Diferente
# do brief-title.sh, aqui NÃO se segue: quem chama para o loop antes do motor.
#
# CVG_LIMITES_FILE troca só o caminho do arquivo (os testes usam). O sha256 é sempre
# conferido, inclusive com o caminho trocado.
#
# Prerequisites: sha256sum (coreutils) ou shasum (macOS)
#
# Usage:
#   bash brief-limites.sh                 # chamado pelo loop-kernel.sh
# =============================================================================

set -uo pipefail

# Texto aprovado pelo dono (22/12). Mudar o texto exige novo ok do dono e novo sha aqui.
SHA_APROVADO="bc44eeb7dc71e3f671fc213305e5c0ba2a15e4c6074e94862dce2770e65b3954"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
arquivo="${CVG_LIMITES_FILE:-$SCRIPT_DIR/../../../../skills/fabrica/references/limites.md}"

if [ ! -f "$arquivo" ]; then
  printf 'ERRO: limites.md ausente (%s). O loop não chama o motor sem os limites.\n' "$arquivo" >&2
  exit 1
fi
if [ ! -r "$arquivo" ]; then
  printf 'ERRO: limites.md ilegível (%s). O loop não chama o motor sem os limites.\n' "$arquivo" >&2
  exit 1
fi
if [ ! -s "$arquivo" ]; then
  printf 'ERRO: limites.md vazio (%s). O loop não chama o motor sem os limites.\n' "$arquivo" >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  obtido="$(sha256sum "$arquivo" | awk '{print $1}')"
else
  obtido="$(shasum -a 256 "$arquivo" | awk '{print $1}')"
fi

if [ "$obtido" != "$SHA_APROVADO" ]; then
  printf 'ERRO: limites.md diferente do aprovado (%s). sha256 esperado %s, obtido %s.\n' \
    "$arquivo" "$SHA_APROVADO" "$obtido" >&2
  printf 'O loop não chama o motor. Restaure o texto aprovado; só o dono muda os limites.\n' >&2
  exit 1
fi

cat "$arquivo"
