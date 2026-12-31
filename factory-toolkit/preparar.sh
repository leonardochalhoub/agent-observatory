#!/usr/bin/env bash
# =============================================================================
# preparar.sh — Um comando só instala e confere um clone novo da Factory
#
# Roda de qualquer pasta, nesta ordem: npm ci, se faltar node_modules/.package-lock.json; instala.sh no
# destino (FACTORY_DIR ou $HOME/fabrica), que não roda quando o destino já é clone Git (aí só se confere);
# confere.sh, que decide. Verde: mostra a ordem de leitura, a sugestão de bots e as skills privadas que
# faltam. Vermelho: sai com o código da etapa que falhou, sem PRONTO. A sugestão de bots só mostra o
# comando de criação: este script nunca roda `orca bot`.
#
# Prerequisitos: node 22.13+, npm, git, python3 com PyYAML, shellcheck, openssl, flock e timeout (ver instala.sh).
#   Opcionais: FACTORY_ORIGEM (clone da Factory com catalogo/skills-privadas.json) e
#   FACTORY_PRIVADA_REPO=<conta>/<repositorio> (repositório desse catálogo no GitHub, lido pelo gh api quando não há
#   clone local). Sem clone local e sem FACTORY_PRIVADA_REPO (vazia conta como ausente), o gh lista os repositórios
#   privados da conta logada (gh repo list) e pede o catálogo a cada um, os de nome com factory ou fabrica primeiro;
#   para no primeiro que tem catálogo, com no máximo 30 pedidos. Sem gh, sem login ou sem achado, diz que o catálogo
#   não está disponível. Nunca imprime o nome do repositório achado, nem traz conta ou repositório como padrão.
#
# Usage:
#   bash factory-toolkit/preparar.sh                       # ou: npm run preparar
#   FACTORY_DIR=/caminho/fabrica bash factory-toolkit/preparar.sh
# =============================================================================
set -euo pipefail

DESTINO="${FACTORY_DIR:-$HOME/fabrica}"
case "$DESTINO" in /*) ;; *) DESTINO="$PWD/$DESTINO" ;; esac
# Só repassa FACTORY_DIR (já absoluto) se veio definido: sem ele, o confere.sh escolhe o destino.
if [ -n "${FACTORY_DIR:-}" ]; then export FACTORY_DIR="$DESTINO"; fi
PY="${FABRICA_PY:-python3}"
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
KIT="$RAIZ/factory-toolkit"
cd "$RAIZ" || exit 1

# Uma etapa falhou: diz qual e sai com o código dela, sem PRONTO.
falha() {
  echo "FALHOU: $1. O clone não está pronto." >&2
  exit "$2"
}

# Sugestão de bots, da chave bots do catálogo: nome, propósito, papéis, skills do kit desses papéis e o comando.
sugere_bots() {
  echo "Sugestão de bots (nada foi criado; o comando de cada um serve para criar depois):"
  "$PY" -I - "$KIT/config/skills-por-papel.json" <<'PYTHON' || echo "aviso: não consegui montar a sugestão de bots"
import json, sys

cat = json.load(open(sys.argv[1], encoding="utf-8"))
papeis = {p["papel"]: p.get("skills", []) for p in cat.get("papeis", [])}
kit = {s["nome"] for s in cat.get("skills", []) if s.get("origem") == "kit"}
for bot in cat.get("bots", []):
    nome, proposito, cargos = bot["nome"], bot["proposito"], bot.get("papeis", [])
    do_kit = sorted({n for c in cargos for n in papeis.get(c, []) if n in kit})
    print(f"- {nome}: {proposito}")
    print(f"    papéis: {', '.join(cargos)}")
    print(f"    skills do kit desses papéis: {', '.join(do_kit) or 'nenhuma'}")
    print(f'    criar: orca bot create --offer --name {nome} --purpose "{proposito}"')
PYTHON
}

# Um catálogo é JSON com a lista "skills", a forma que skills_privadas lê. Outro conteúdo não conta como achado.
catalogo_valido() {
  printf '%s' "$1" | "$PY" -I -c 'import json, sys; sys.exit(0 if isinstance(json.load(sys.stdin).get("skills"), list) else 1)' 2>/dev/null
}

# Sem clone e sem FACTORY_PRIVADA_REPO: lista os repositórios privados da conta logada e pede o catálogo a cada um,
# os de nome com factory ou fabrica primeiro. Para no primeiro que responde com um catálogo; no máximo 30 pedidos.
# Sem gh, sem login ou sem achado, não imprime nada. Nunca imprime o nome do repositório achado.
catalogo_do_github() {
  local repos r pedidos=0 json prio outros
  repos="$(gh repo list --visibility private --limit 200 --json nameWithOwner --jq '.[].nameWithOwner' 2>/dev/null)" || return 0
  prio="$(printf '%s\n' "$repos" | grep -iE '/[^/]*(factory|fabrica)' || true)"
  outros="$(printf '%s\n' "$repos" | grep -viE '/[^/]*(factory|fabrica)' || true)"
  while IFS= read -r r; do
    [[ -n "$r" ]] || continue
    pedidos=$((pedidos + 1))
    [[ "$pedidos" -le 30 ]] || return 0
    json="$(gh api "repos/${r}/contents/catalogo/skills-privadas.json" -H "Accept: application/vnd.github.raw" 2>/dev/null)" || continue
    if catalogo_valido "$json"; then
      printf '%s' "$json"
      return 0
    fi
  done <<< "$(printf '%s\n%s\n' "$prio" "$outros")"
}

# Catálogo privado de skills: diz quais faltam em ~/.claude/skills. Só informa; não muda o código de saída.
skills_privadas() {
  local origem arq="" json=""
  for origem in "${FACTORY_ORIGEM:-}" "$HOME/fabrica"; do
    if [[ -n "$origem" && -f "$origem/catalogo/skills-privadas.json" ]]; then
      arq="$origem/catalogo/skills-privadas.json"
      break
    fi
  done
  if [[ -n "$arq" ]]; then
    json="$(cat "$arq")" || json=""
  elif [[ -n "${FACTORY_PRIVADA_REPO:-}" ]]; then
    json="$(gh api "repos/${FACTORY_PRIVADA_REPO}/contents/catalogo/skills-privadas.json" -H "Accept: application/vnd.github.raw" 2>/dev/null)" || json=""
  else
    json="$(catalogo_do_github)" || json=""
  fi
  if [[ -z "$json" ]]; then
    echo "Skills privadas: o catálogo privado não está disponível (sem clone da Factory em FACTORY_ORIGEM nem em ~/fabrica, e sem leitura pelo gh). Para apontá-lo: FACTORY_ORIGEM=<pasta do clone> ou FACTORY_PRIVADA_REPO=<conta>/<repositorio>. As skills privadas não vieram."
    return 0
  fi
  printf '%s' "$json" | "$PY" -I -c '
import json, os, sys
try:
    nomes = [s["nome"] for s in json.load(sys.stdin)["skills"]]
except (ValueError, KeyError, TypeError):
    print("aviso: o catálogo privado não está na forma esperada; as skills privadas não foram conferidas")
    sys.exit(0)
faltam = [n for n in nomes if not os.path.exists(os.path.join(sys.argv[1], n))]
if faltam:
    print("Skills privadas que não estão em ~/.claude/skills: " + ", ".join(faltam))
else:
    print("Skills privadas: todas as do catálogo já estão em ~/.claude/skills.")
' "$HOME/.claude/skills" || echo "aviso: não consegui ler o catálogo privado de skills"
  return 0
}

echo "Preparando o clone em $RAIZ."

# 1. Dependências: npm ci só se faltar o arquivo que o confere procura.
if [[ ! -f "$RAIZ/node_modules/.package-lock.json" ]]; then
  echo "Dependências: falta node_modules/.package-lock.json; rodando npm ci."
  codigo=0
  npm ci --no-audit --no-fund || codigo=$?
  [[ "$codigo" -eq 0 ]] || falha "npm ci saiu com $codigo" "$codigo"
fi

# 2. Kit no destino. Clone Git não é sobrescrito: nesse caso só se confere.
if [[ -e "$DESTINO/.git" || -L "$DESTINO/.git" ]]; then
  echo "Destino $DESTINO é clone Git: não rodo o instala.sh, que não sobrescreve clone. Só confiro."
else
  echo "Instalando o kit em $DESTINO."
  codigo=0
  FACTORY_DIR="$DESTINO" FABRICA_PY="$PY" FACTORY_SEM_CONFERE=1 bash "$KIT/instala.sh" || codigo=$?
  [[ "$codigo" -eq 0 ]] || falha "instala.sh saiu com $codigo" "$codigo"
fi

# 3. Conferência: ela decide. Verde, o confere.sh já imprime PRONTO; depois vêm a ordem de leitura e as sugestões.
codigo=0
FABRICA_PY="$PY" bash "$KIT/confere.sh" || codigo=$?
if [[ "$codigo" -eq 0 ]]; then
  FABRICA_PY="$PY" bash "$KIT/confere.sh" --leitura
  sugere_bots
fi
skills_privadas
exit "$codigo"
