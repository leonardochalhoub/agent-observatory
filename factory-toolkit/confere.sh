#!/usr/bin/env bash
# Confere a instalação do kit: skills, ganchos, cvg, taskspec, `taskspec demo` e os dois serviços de usuário.
# Só lê; o demo roda em pasta temporária.
# Uso: bash confere.sh   (mesmas variáveis do instala.sh: FACTORY_DIR, FABRICA_PY, FACTORY_SEM_TRAVAS)
# Sai 0 se está tudo lá; 1 se falta algo, uma linha por falta.
set -uo pipefail
DESTINO="${FACTORY_DIR:-$HOME/fabrica}"
PY="${FABRICA_PY:-python3}"
export PATH="$HOME/.local/bin:$PATH"  # o cvg acha o taskspec pelo PATH
faltas=0
falta() { echo "falta: $*" >&2; faltas=$((faltas + 1)); }

vistas=0
for skill in "$DESTINO"/skills/*/; do
  skill="${skill%/}"
  [ ! -L "$skill" ] && [ -f "$skill/SKILL.md" ] || continue
  vistas=$((vistas + 1))
  nome="${skill##*/}"
  [ "$HOME/.claude/skills/${nome#atalho-}/SKILL.md" -ef "$skill/SKILL.md" ] || falta "skill ${nome#atalho-} em $HOME/.claude/skills"
done
[ "$vistas" -gt 0 ] || falta "skills em $DESTINO/skills"

if [ "${FACTORY_SEM_TRAVAS:-}" != 1 ]; then
  for gancho in so_especialista.py trava_worker_comando.py; do
    [ -f "$DESTINO/bin/$gancho" ] || falta "o arquivo $DESTINO/bin/$gancho"
    "$PY" -I - "$HOME/.claude/settings.json" "$gancho" <<'PYTHON' || falta "o gancho PreToolUse $gancho em $HOME/.claude/settings.json"
import json, sys
try:
    with open(sys.argv[1], encoding="utf-8") as a:
        lista = json.load(a)["hooks"]["PreToolUse"]
    ok = any(sys.argv[2] in h.get("command", "") for item in lista for h in item["hooks"])
except Exception:
    ok = False
sys.exit(0 if ok else 1)
PYTHON
  done
fi

"$HOME/.local/bin/cvg" --version >/dev/null 2>&1 || falta "o cvg em $HOME/.local/bin"
taskspec="$HOME/.local/bin/taskspec"
if "$taskspec" version >/dev/null 2>&1; then
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  mkdir "$tmp/casa" "$tmp/repo"
  if ! (cd "$tmp/repo" && git init -q && env HOME="$tmp/casa" PYTHONDONTWRITEBYTECODE=1 "$taskspec" demo) >"$tmp/demo.log" 2>&1; then
    falta "o taskspec demo passar; últimas linhas:"
    tail -5 "$tmp/demo.log" >&2
  fi
else
  falta "o taskspec em $HOME/.local/bin"
fi

# 0: os dois ativos; 3: sem systemd de usuário ou não ligados por esta instalação (dito na tela, sem reprovar).
"$PY" -B "$DESTINO/bin/servicos.py" estado
case $? in
  0) servicos="serviços ativos" ;;
  3) servicos="serviços NÃO ligados (veja acima)" ;;
  *) falta "os dois serviços ativos (veja acima)" ;;
esac

if [ "$faltas" -gt 0 ]; then echo "conferência: $faltas falta(s)" >&2; exit 1; fi
echo "conferência: skills, ganchos, cvg, taskspec e demo ok; $servicos"
