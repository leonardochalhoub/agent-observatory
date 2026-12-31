#!/usr/bin/env bash
# Confere se o clone está pronto: versões, skills, catálogo de skills por papel, ganchos, serviços, programas de fora e a ordem de leitura.
# Só lê (o demo roda em pasta temporária); --grava-leitura grava só o manifesto.
# Uso, de qualquer pasta (mesmas variáveis do instala.sh: FACTORY_DIR, FABRICA_PY, FACTORY_SEM_TRAVAS):
#   bash factory-toolkit/confere.sh                  confere tudo; sai 0 com PRONTO, ou 1 com uma linha por falta
#   bash factory-toolkit/confere.sh --leitura        mostra o que ler antes de agir; sempre sai 0
#   bash factory-toolkit/confere.sh --grava-leitura  grava factory-toolkit/leitura.manifesto
# "aviso:" não reprova (sem orca, sem systemd de usuário).
set -uo pipefail
# Sem FACTORY_DIR, manda a skill ligada: ~/.claude/skills/factory dentro de ~/fabrica-uso confere essa cópia; o resto, ~/fabrica.
destino_padrao() {
  local skill uso
  skill="$(cd -P "$HOME/.claude/skills/factory" 2>/dev/null && pwd -P)"
  uso="$(cd -P "$HOME/fabrica-uso" 2>/dev/null && pwd -P)"
  if [ -n "$uso" ] && { [ "$skill" = "$uso" ] || [[ "$skill" == "$uso"/* ]]; }; then
    echo "$HOME/fabrica-uso"
  else
    echo "$HOME/fabrica"
  fi
}
DESTINO="${FACTORY_DIR:-$(destino_padrao)}"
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
aviso() { echo "aviso: $*" >&2; }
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
  ganchos_sumidos
}

# Gancho de trava que cita um arquivo que sumiu: a leitura mostra o caminho e segue (sai 0).
ganchos_sumidos() {
  local caminho sumidos
  sumidos="$("$PY" -I -c '
import json, os, shlex, sys

TRAVAS = ("so_especialista.py", "trava_worker_comando.py")
try:
    with open(sys.argv[1], encoding="utf-8") as a:
        lista = json.load(a)["hooks"]["PreToolUse"]
    comandos = [h.get("command", "") for item in lista for h in item.get("hooks", [])]
except Exception:
    sys.exit(0)
for comando in comandos:
    try:
        partes = shlex.split(comando)
    except ValueError:
        continue
    for p in partes:
        if os.path.basename(p) in TRAVAS:
            caminho = os.path.expanduser(os.path.expandvars(p))
            if not os.path.exists(caminho):
                print(caminho)
' "$HOME/.claude/settings.json" 2>/dev/null)" || return 0
  while IFS= read -r caminho; do
    [ -n "$caminho" ] && echo "ATENÇÃO: gancho de trava em settings.json aponta para $caminho, que não existe"
  done <<<"$sumidos"
  return 0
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

# Clone da Factory visível (FACTORY_ORIGEM, ou ~/fabrica com .git): se origin/main tem VERSION mais nova, reprova.
# Só lê, sem fetch: vale o origin/main já baixado (para a versão da rede, dê git fetch no clone antes).
item
clone_visto="${FACTORY_ORIGEM:-$HOME/fabrica}"
publicada=""
[ -e "$clone_visto/.git" ] && publicada="$(git -C "$clone_visto" show origin/main:VERSION 2>/dev/null | head -n 1)"
publicada="${publicada#v}"
if [ -n "$publicada" ] && [ -n "$pedida" ] && [ "$publicada" != "${pedida#v}" ] &&
  [ "$(printf '%s\n%s\n' "${pedida#v}" "$publicada" | sort -V | head -n 1)" = "${pedida#v}" ]; then
  falta "o kit deste clone está na versão $pedida; origin/main do clone da Factory ($clone_visto) está na $publicada: atualize o kit"
fi
if [ -n "$publicada" ]; then feito "kit não atrasado em relação ao clone da Factory"; fi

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
# Skills de especialista (skills/especialistas/) e de .agents/skills/: o instala.sh liga cada uma sem trocar o que já está em ~/.claude/skills.
# Falta se não há SKILL.md com esse nome lá; se a pessoa tem a própria, de mesmo nome, só avisa (não reprova).
for skill in "$DESTINO"/skills/especialistas/*/ "$DESTINO"/.agents/skills/*/; do
  skill="${skill%/}"
  [ ! -L "$skill" ] && [ -f "$skill/SKILL.md" ] || continue
  nome="${skill##*/}"
  if [ "$HOME/.claude/skills/$nome/SKILL.md" -ef "$skill/SKILL.md" ]; then
    continue
  elif [ -f "$HOME/.claude/skills/$nome/SKILL.md" ]; then
    aviso "skill $nome em $HOME/.claude/skills é outra, não a deste kit; ficou como estava (para ligar a deste kit, tire a outra e rode o instala.sh)"
  else
    falta "skill $nome em $HOME/.claude/skills"
  fi
done
feito "skills ligadas"

# Catálogo de skills por papel (config/ ao lado deste script): toda skill tem papel e todo papel cita skill do catálogo;
# skill do kit precisa estar no clone e no destino (no destino, um clone Git só avisa); skill de outra origem sem
# SKILL.md em ~/.claude/skills e pasta de lá fora do catálogo viram aviso. Só o que começa com falta: reprova.
item
catalogo_saida="$("$PY" -I -c '
import json, os, sys

arquivo, raiz, destino, casa = sys.argv[1:5]
PREFIXO = "factory-toolkit/"


def lista(xs):
    return ", ".join(sorted(xs))


try:
    with open(arquivo, encoding="utf-8") as a:
        cat = json.load(a)
except FileNotFoundError:
    print("falta: o catálogo de skills por papel (factory-toolkit/config/skills-por-papel.json) não existe")
    sys.exit(0)
except (OSError, ValueError):
    print("falta: o catálogo de skills por papel não é um JSON legível")
    sys.exit(0)
papeis = cat.get("papeis") if isinstance(cat, dict) else None
skills = cat.get("skills") if isinstance(cat, dict) else None
forma_ok = (
    isinstance(papeis, list)
    and isinstance(skills, list)
    and all(isinstance(s, dict) and isinstance(s.get("nome"), str) for s in skills)
    and all(isinstance(p, dict) and isinstance(p.get("skills"), list) and all(isinstance(n, str) for n in p["skills"]) for p in papeis)
)
if not forma_ok:
    print("falta: o catálogo de skills por papel não tem a forma esperada (papeis e skills em lista; nome em cada skill; skills em lista em cada papel)")
    sys.exit(0)

nomes = {s["nome"] for s in skills}
citadas = {n for p in papeis for n in p["skills"]}
for p in papeis:
    fora = {n for n in p["skills"] if n not in nomes}
    if fora:
        papel = p.get("papel")
        print(f"falta: o papel {papel} cita skill fora do catálogo: {lista(fora)}")
if nomes - citadas:
    print(f"falta: skill sem papel: {lista(nomes - citadas)}")

kit = [s for s in skills if s.get("origem") == "kit"]
sem_arquivo = {s["nome"] for s in kit if not os.path.isfile(os.path.join(raiz, str(s.get("como", ""))))}
if sem_arquivo:
    print(f"falta: skills do kit sem arquivo no clone: {lista(sem_arquivo)}")
sem_destino = set()
for s in kit:
    como = str(s.get("como", ""))
    relativo = como[len(PREFIXO):] if como.startswith(PREFIXO) else como
    if not os.path.isfile(os.path.join(destino, relativo)):
        sem_destino.add(s["nome"])
if sem_destino:
    if os.path.exists(os.path.join(destino, ".git")):
        print(f"aviso: skills do kit que não estão em {destino}, que é um clone Git (rode o instala.sh): {lista(sem_destino)}")
    else:
        print(f"falta: skills do kit que não estão em {destino} (rode o instala.sh): {lista(sem_destino)}")

por_como = {}
for s in skills:
    if s.get("origem") != "kit" and not os.path.isfile(os.path.join(casa, ".claude", "skills", s["nome"], "SKILL.md")):
        por_como.setdefault(str(s.get("como", "")), set()).add(s["nome"])
for como, grupo in por_como.items():
    print(f"aviso: sem SKILL.md em ~/.claude/skills (instalar com {como}): {lista(grupo)}")

pasta = os.path.join(casa, ".claude", "skills")
# o atalho-X aparece em ~/.claude/skills como X: é a mesma ligação que a checagem de skills ligadas já aceita
conhecidas = nomes | {n[len("atalho-"):] for n in nomes if n.startswith("atalho-")}
try:
    achadas = sorted(os.listdir(pasta))
except OSError:
    achadas = []
for nome in achadas:
    if nome not in conhecidas and os.path.isfile(os.path.join(pasta, nome, "SKILL.md")):
        print(f"aviso: a pasta {nome} em ~/.claude/skills tem SKILL.md e não está no catálogo")
' "$AQUI/config/skills-por-papel.json" "$RAIZ" "$DESTINO" "$HOME")" || falta "o catálogo de skills por papel: $PY não rodou a conferência"
while IFS= read -r linha; do
  case "$linha" in
    falta:*) falta "${linha#falta: }" ;;
    aviso:*) aviso "${linha#aviso: }" ;;
  esac
done <<<"$catalogo_saida"
feito "catálogo de skills por papel"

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
# o cvg precisa da casa dele, e o systemd da rotina não traz CVG_HOME
CVG_HOME="${CVG_HOME:-$DESTINO/.agents}" "$HOME/.local/bin/cvg" --version >/dev/null 2>&1 || falta "o cvg em $HOME/.local/bin"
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
if systemctl --user show-environment >/dev/null 2>&1; then
  "$PY" -B "$DESTINO/bin/servicos.py" estado || falta "os dois serviços ativos (veja acima)"
  feito "serviços ativos"
else
  aviso "sem systemd de usuário: factory-vigia e factory-para-worker não rodam como serviço nesta máquina"
fi

for programa in git gh claude; do
  item
  command -v "$programa" >/dev/null 2>&1 || falta "o programa $programa no PATH"
  feito "programa $programa"
done
item
if command -v orca >/dev/null 2>&1; then
  feito "programa orca"
else
  aviso "sem o orca no PATH: o quadro de tarefas, os WORKERS e os bots não funcionam nesta máquina"
fi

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
