#!/usr/bin/env bash
# =============================================================================
# brief-title.sh — escreve a linha "Tarefa: <titulo>" do brief do executor
#
# Lê `titulo:` do frontmatter do Task-Spec e imprime "Tarefa: <titulo>" seguido
# de uma linha em branco. Sem título (ou vazio) não imprime nada e sai 0: o loop
# segue. Quem recusa título ausente é o gate (folha.py preflight), não este script.
#
# Prerequisites: nenhum (awk e bash)
#
# Usage:
#   bash brief-title.sh <task-spec.md>     # chamado pelo loop-kernel.sh
# =============================================================================

set -uo pipefail

spec="${1:-}"
[ -f "$spec" ] || exit 0

# Leitor de bash, sem PyYAML: aspas duplas ou simples são tiradas. Escapes dentro das aspas
# não são traduzidos; título com escape não aparece aqui (o gate lê o YAML inteiro).
titulo="$(awk '
  BEGIN { aspas = "\""; apostrofo = sprintf("%c", 39) }
  NR == 1 { if ($0 != "---") exit; next }
  $0 == "---" { exit }
  /^titulo:/ {
    v = substr($0, 8)
    sub(/^[ \t]+/, "", v); sub(/[ \t]+$/, "", v)
    q = substr(v, 1, 1)
    if (length(v) >= 2 && (q == aspas || q == apostrofo) && substr(v, length(v), 1) == q) v = substr(v, 2, length(v) - 2)
    if (v ~ /[^ \t]/) print v
    exit
  }
' "$spec")"

[ -n "$titulo" ] && printf 'Tarefa: %s\n\n' "$titulo"
exit 0
