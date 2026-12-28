#!/usr/bin/env bash
# Uso: copy-node-modules.sh <checkout> <worktree>
# Põe no worktree uma CÓPIA real de cada node_modules (raiz e pacotes com package.json).
# Link simbólico não serve: o Turbopack recusa link que sai da raiz do projeto e não acha o `next`.
# Só copia o que o git ignora, para a cópia não entrar no diff da folha.
set -euo pipefail
src="$1"; dst="$2"
# a lista vem do worktree (o commit que o executor roda); a raiz entra sempre
{ printf 'package.json\0'; git -C "$dst" ls-files -z -- '*/package.json'; } | while IFS= read -r -d '' pkg; do
  d="$(dirname "$pkg")"; rel="$d/node_modules"; rel="${rel#./}"
  [ -d "$src/$rel" ] || continue
  # daqui em diante há dependências no checkout: todo pulo avisa
  if [ -e "$dst/$rel" ] || [ -L "$dst/$rel" ]; then
    printf 'NOTE: %s já vem no worktree (há arquivo rastreado); não copiado\n' "$rel"; continue
  fi
  if ! git -C "$dst" check-ignore -q "$rel/"; then
    printf 'NOTE: %s não está no .gitignore; não copiado\n' "$rel"; continue
  fi
  # "/." segue o link quando o node_modules do checkout já é um; --reflink não existe no macOS
  cp -a --reflink=auto "$src/$rel/." "$dst/$rel" 2>/dev/null || { rm -rf "$dst/$rel"; cp -a "$src/$rel/." "$dst/$rel"; }
  printf 'isolation: %s copiado para o worktree\n' "$rel"
done
