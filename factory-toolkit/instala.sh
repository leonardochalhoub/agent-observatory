#!/usr/bin/env bash
# Instala o kit da Factory. Rodar de novo não muda nada; o que seria trocado ganha cópia com data antes.
# Uso: bash factory-toolkit/instala.sh
# Variáveis: FACTORY_DIR (padrão $HOME/fabrica, o caminho que as skills usam), FABRICA_PY (padrão python3).
set -euo pipefail

KIT="$(cd "$(dirname "$0")" && pwd -P)"
DESTINO="${FACTORY_DIR:-$HOME/fabrica}"
PY="${FABRICA_PY:-python3}"

faltam=()
for programa in bash git "$PY" openssl flock timeout shellcheck; do
  command -v "$programa" >/dev/null 2>&1 || faltam+=("$programa")
done
if [ "${#faltam[@]}" -gt 0 ]; then
  echo "faltam programas: ${faltam[*]}" >&2
  echo "instale-os e rode de novo; nada foi alterado." >&2
  exit 1
fi

mkdir -p "$DESTINO"
DESTINO="$(cd "$DESTINO" && pwd -P)"
case "$DESTINO/" in
  "$KIT"/*) echo "FACTORY_DIR não pode ficar dentro do kit" >&2; exit 1 ;;
esac
COPIA="$DESTINO.antes-$(date +%Y%m%d-%H%M%S)-$$"

# Guarda o que está em $1 (se houver) como $COPIA/$2 e tira do lugar.
guarda() {
  [ -e "$1" ] || [ -L "$1" ] || return 0
  mkdir -p "$COPIA/$(dirname "$2")"
  mv "$1" "$COPIA/$2"
}

# Copia arquivo por arquivo: o que só existe no destino fica como está.
while IFS= read -r -d '' origem; do
  rel="${origem#"$KIT"/}"
  alvo="$DESTINO/$rel"
  if [ -L "$origem" ]; then
    [ -L "$alvo" ] && [ "$(readlink "$alvo")" = "$(readlink "$origem")" ] && continue
  else
    [ ! -L "$alvo" ] && [ -f "$alvo" ] && cmp -s "$origem" "$alvo" && continue
  fi
  guarda "$alvo" "kit/$rel"
  mkdir -p "$(dirname "$alvo")"
  cp -pP "$origem" "$alvo"
done < <(find "$KIT" -name __pycache__ -prune -o \( -type f -o -type l \) -print0)

# Liga $2 -> $1.
liga() {
  [ -L "$2" ] && [ "$(readlink "$2")" = "$1" ] && return 0
  guarda "$2" "home/${2#"$HOME"/}"
  mkdir -p "$(dirname "$2")"
  ln -s "$1" "$2"
}

for skill in "$DESTINO"/skills/*/; do
  skill="${skill%/}"
  # fabrica e fabrica-licoes são nomes antigos: a skill com esses nomes é o atalho-*.
  if [ -L "$skill" ] || [ ! -f "$skill/SKILL.md" ]; then continue; fi
  nome="${skill##*/}"
  liga "$skill" "$HOME/.claude/skills/${nome#atalho-}"
done

# O motor chama `taskspec` pelo PATH.
TASKSPEC="$DESTINO/ferramentas/task-spec/3.8.0/bin/taskspec"
if [ -f "$TASKSPEC" ]; then
  lancador="$HOME/.local/bin/taskspec"
  texto="$(printf '#!/usr/bin/env sh\nexec bash "%s" "$@"' "$TASKSPEC")"
  if [ ! -f "$lancador" ] || [ "$(cat "$lancador")" != "$texto" ]; then
    guarda "$lancador" "home/.local/bin/taskspec"
    mkdir -p "$HOME/.local/bin"
    printf '%s\n' "$texto" >"$lancador"
    chmod +x "$lancador"
  fi
fi
# folha.py e cvg procuram o Converge em .agents/: aponta para o que veio no kit (se não houver um .agents próprio).
if [ -d "$DESTINO/ferramentas/cvg/skills" ] && [ ! -e "$DESTINO/.agents" ]; then
  ln -s ferramentas/cvg "$DESTINO/.agents"
fi
if [ -f "$DESTINO/ferramentas/cvg/bin/cvg" ]; then
  liga "$DESTINO/ferramentas/cvg/bin/cvg" "$HOME/.local/bin/cvg"
fi

echo "Factory instalada em $DESTINO"
if [ -d "$COPIA" ]; then echo "o que foi trocado está em $COPIA"; fi
echo "no seu shell: export FABRICA_PY=$PY PATH=\"\$HOME/.local/bin:\$PATH\""
if [ -f "$DESTINO/.agents/skills/idea-to-brd/SKILL.md" ]; then
  echo "                export CVG_HOME=$DESTINO/.agents"
else
  echo "aviso: o kit não traz as skills do Converge (.agents/); cvg loop e cvg bind precisam de um CVG_HOME seu."
fi
