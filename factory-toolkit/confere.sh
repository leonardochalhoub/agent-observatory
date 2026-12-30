#!/usr/bin/env bash
# Confere se o clone está pronto: versões, skills, ganchos, serviços, programas de fora e a ordem de leitura.
# Só lê (o demo roda em pasta temporária); --grava-leitura grava só o manifesto.
# Uso, de qualquer pasta (mesmas variáveis do instala.sh: FACTORY_DIR, FABRICA_PY, FACTORY_SEM_TRAVAS):
#   bash factory-toolkit/confere.sh                  confere tudo; sai 0 com PRONTO, ou 1 com uma linha por falta
#   bash factory-toolkit/confere.sh --leitura        mostra o que ler antes de agir; sempre sai 0
#   bash factory-toolkit/confere.sh --grava-leitura  grava factory-toolkit/leitura.manifesto
set -uo pipefail
DESTINO="${FACTORY_DIR:-$HOME/fabrica}"
PY="${FABRICA_PY:-python3}"
export PATH="$HOME/.local/bin:$PATH"  # o cvg acha o taskspec pelo PATH
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
RAIZ="$(dirname "$AQUI")"
MANIFESTO="$AQUI/leitura.manifesto"
ORDEM=(
  AGENTS.md
  .claude/rules/limites.md
  CLAUDE.md
  factory-toolkit/skills/factory/SKILL.md
  factory-toolkit/skills/factory/references/fluxo-completo.md
  factory-toolkit/skills/factory-licoes/SKILL.md
  docs/hierarquia-e-cartoes.md
)

faltas=0
falta() { echo "falta: $*" >&2; faltas=$((faltas + 1)); }
antes=0
item() { antes=$faltas; }
# Diz "ok:" se nada faltou desde o último item.
feito() { [ "$faltas" -gt "$antes" ] || echo "ok: $*"; }

soma() { local s; s="$(sha256sum <"$RAIZ/$1")" || return 1; echo "${s%% *}"; }

# Preenche estado[] (ok, MUDOU ou FALTA, na ordem fixa) e problemas[] com o que não confere com o manifesto.
confere_leitura() {
  local i arquivo linha linhas=() caminhos=() somas=()
  estado=()
  problemas=()
  if [ -f "$MANIFESTO" ]; then
    mapfile -t linhas <"$MANIFESTO"
    for linha in "${linhas[@]}"; do
      somas+=("${linha%%  *}")
      caminhos+=("${linha#*  }")
    done
    [ "${caminhos[*]}" = "${ORDEM[*]}" ] || problemas+=("o manifesto de leitura tem outra ordem ou outra lista")
  else
    problemas+=("o manifesto de leitura factory-toolkit/leitura.manifesto")
  fi
  for i in "${!ORDEM[@]}"; do
    arquivo="${ORDEM[$i]}"
    if [ ! -f "$RAIZ/$arquivo" ]; then
      estado+=(FALTA)
      problemas+=("$arquivo sumiu")
      continue
    fi
    # a soma é procurada pelo caminho, para a ordem trocada não virar "mudou" em todos
    estado+=(MUDOU)
    for linha in "${!caminhos[@]}"; do
      [ "${caminhos[$linha]}" = "$arquivo" ] || continue
      [ "${somas[$linha]}" = "$(soma "$arquivo")" ] && estado[i]=ok
    done
    if [ "${estado[$i]}" = MUDOU ] && [ -f "$MANIFESTO" ]; then problemas+=("$arquivo mudou"); fi
  done
}

mostra_leitura() {
  local i
  confere_leitura
  echo "Antes de agir, leia nesta ordem:"
  for i in "${!ORDEM[@]}"; do
    echo "$((i + 1)). ${ORDEM[$i]} [${estado[$i]}]"
  done
  echo "$((${#ORDEM[@]} + 1)). a spec da tarefa"
  echo "Das lições, leia só as da tarefa."
  if [ "${#problemas[@]}" -gt 0 ]; then
    echo "ATENÇÃO: a leitura não confere; rode bash factory-toolkit/confere.sh"
    printf -- '- %s\n' "${problemas[@]}"
  fi
}

grava_leitura() {
  local arquivo s texto=""
  for arquivo in "${ORDEM[@]}"; do
    if [ ! -f "$RAIZ/$arquivo" ] || ! s="$(soma "$arquivo")"; then
      echo "falta: $arquivo; manifesto não gravado" >&2
      return 1
    fi
    texto+="$s  $arquivo"$'\n'
  done
  printf '%s' "$texto" >"$MANIFESTO" || return 1
  echo "manifesto gravado em factory-toolkit/leitura.manifesto"
}

case "${1:-}" in
  --leitura) mostra_leitura; exit 0 ;;
esac
if [ ! -f "$RAIZ/AGENTS.md" ]; then
  echo "falta: AGENTS.md em $RAIZ; rode o confere.sh de dentro do clone (bash factory-toolkit/confere.sh)" >&2
  exit 1
fi
case "${1:-}" in
  --grava-leitura) grava_leitura; exit ;;
  "") ;;
  *) echo "uso: bash factory-toolkit/confere.sh [--leitura | --grava-leitura]" >&2; exit 2 ;;
esac

tmp="$(mktemp -d)" || exit 1
trap 'rm -rf "${tmp:?}"' EXIT

item
versao_node="$(node --version 2>/dev/null)"
if ! [[ "$versao_node" =~ ^v([0-9]+)\.([0-9]+) ]] ||
  ((BASH_REMATCH[1] < 22 || (BASH_REMATCH[1] == 22 && BASH_REMATCH[2] < 13))); then
  falta "node 22.13 ou mais novo (achado: ${versao_node:-nenhum})"
fi
feito "node $versao_node"

item
[ -f "$RAIZ/node_modules/.package-lock.json" ] || falta "as dependências do clone (rode npm ci)"
feito "dependências do clone"

item
pedida="" instalada=""
[ -f "$AQUI/VERSION" ] && read -r pedida <"$AQUI/VERSION"
[ -f "$DESTINO/VERSION" ] && read -r instalada <"$DESTINO/VERSION"
if [ -z "$pedida" ]; then
  falta "o arquivo factory-toolkit/VERSION"
elif [ -z "$instalada" ]; then
  falta "o arquivo $DESTINO/VERSION (rode o instala.sh)"
elif [ "$(printf '%s\n%s\n' "${pedida#v}" "${instalada#v}" | sort -V | head -n 1)" != "${pedida#v}" ]; then
  falta "a Factory na versão $pedida ou mais nova (instalada: $instalada; rode o instala.sh)"
fi
feito "Factory na versão $instalada"

item
vistas=0
for skill in "$DESTINO"/skills/*/; do
  skill="${skill%/}"
  [ ! -L "$skill" ] && [ -f "$skill/SKILL.md" ] || continue
  vistas=$((vistas + 1))
  nome="${skill##*/}"
  [ "$HOME/.claude/skills/${nome#atalho-}/SKILL.md" -ef "$skill/SKILL.md" ] || falta "skill ${nome#atalho-} em $HOME/.claude/skills"
done
[ "$vistas" -gt 0 ] || falta "skills em $DESTINO/skills"
feito "skills ligadas"

item
if [ "${FACTORY_SEM_TRAVAS:-}" = 1 ]; then
  falta "as travas: tire FACTORY_SEM_TRAVAS=1 e rode o instala.sh"
fi
for par in so_especialista.py:Agent trava_worker_comando.py:Bash; do
  gancho="${par%:*}"
  [ -f "$DESTINO/bin/$gancho" ] || falta "o arquivo $DESTINO/bin/$gancho"
  "$PY" -I - "$HOME/.claude/settings.json" "$DESTINO/bin/$gancho" "${par#*:}" <<'PYTHON' || falta "o gancho PreToolUse $gancho em $HOME/.claude/settings.json, apontando para $DESTINO/bin"
import json, os, shlex, sys

arquivo, script, ferramenta = sys.argv[1:]


def aponta(comando):
    try:
        partes = shlex.split(comando)
    except ValueError:
        return False
    # o script é o próprio programa ou o primeiro argumento que não é opção
    candidatos = partes[:1] + [p for p in partes[1:] if not p.startswith("-")][:1]
    return any(os.path.realpath(p) == os.path.realpath(script) for p in candidatos)


try:
    with open(arquivo, encoding="utf-8") as a:
        lista = json.load(a)["hooks"]["PreToolUse"]
    ok = any(
        ferramenta in item.get("matcher", "").split("|") and aponta(h.get("command", ""))
        for item in lista
        for h in item["hooks"]
    )
except Exception:
    ok = False
sys.exit(0 if ok else 1)
PYTHON
done
"$PY" -I - "$RAIZ/.claude/settings.json" <<'PYTHON' || falta "o gancho SessionStart com factory-toolkit/confere.sh --leitura em .claude/settings.json do clone"
import json, sys

try:
    with open(sys.argv[1], encoding="utf-8") as a:
        lista = json.load(a)["hooks"]["SessionStart"]
    comandos = [h.get("command", "") for item in lista for h in item["hooks"]]
    ok = any("factory-toolkit/confere.sh" in c and "--leitura" in c for c in comandos)
except Exception:
    ok = False
sys.exit(0 if ok else 1)
PYTHON
feito "ganchos"

item
"$HOME/.local/bin/cvg" --version >/dev/null 2>&1 || falta "o cvg em $HOME/.local/bin"
feito "cvg"

item
taskspec="$HOME/.local/bin/taskspec"
if "$taskspec" version >/dev/null 2>&1; then
  mkdir "$tmp/casa" "$tmp/repo"
  if ! (cd "$tmp/repo" && git init -q && env HOME="$tmp/casa" PYTHONDONTWRITEBYTECODE=1 "$taskspec" demo) >"$tmp/demo.log" 2>&1; then
    falta "o taskspec demo passar; últimas linhas:"
    tail -5 "$tmp/demo.log" >&2
  fi
else
  falta "o taskspec em $HOME/.local/bin"
fi
feito "taskspec e demo"

item
"$PY" -B "$DESTINO/bin/servicos.py" estado || falta "os dois serviços ativos (veja acima)"
feito "serviços ativos"

for programa in claude gh orca; do
  item
  command -v "$programa" >/dev/null 2>&1 || falta "o programa $programa no PATH"
  feito "programa $programa"
done

item
gh auth status >/dev/null 2>&1 || falta "o login do gh (rode gh auth login)"
feito "login do gh"

item
# roda na pasta temporária: um yaml.py da pasta atual não conta
(cd "$tmp" && "$PY" -B -c 'import yaml') >/dev/null 2>&1 || falta "o módulo yaml no Python $PY"
feito "Python com yaml"

item
"$PY" -I -c 'import json, sys; json.load(open(sys.argv[1], encoding="utf-8"))' "$RAIZ/config/observatory.json" 2>/dev/null ||
  falta "config/observatory.json em JSON (rode npm run onboarding)"
feito "config/observatory.json"

item
confere_leitura
for problema in "${problemas[@]}"; do falta "$problema"; done
feito "ordem de leitura igual ao manifesto"

if [ "$faltas" -gt 0 ]; then echo "conferência: $faltas falta(s)" >&2; exit 1; fi
echo "PRONTO"
