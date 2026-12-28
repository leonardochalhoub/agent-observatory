#!/usr/bin/env bash
# Instala o kit da Factory. Rodar de novo não muda nada; o que seria trocado ganha cópia com data antes.
# Uso: bash factory-toolkit/instala.sh
# Também grava, liga e inicia os serviços de usuário factory-vigia e factory-para-worker (bin/servicos.py).
# Variáveis: FACTORY_DIR (padrão $HOME/fabrica, o caminho que as skills usam), FABRICA_PY (padrão python3),
# FACTORY_SEM_TRAVAS=1 (não liga os ganchos do Claude Code), FACTORY_PASTAS (pastas separadas por ":" onde
# vale a trava de WORKER; vazio: em toda pasta).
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

# usados por partes do fluxo: avisa e segue
for programa in gh claude orca; do
  command -v "$programa" >/dev/null 2>&1 || echo "aviso: falta o programa $programa; instale-o antes de usar a Factory por inteiro" >&2
done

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

# .agents que é link (instalação antiga apontava para ferramentas/cvg): guarda antes, para não escrever através dele.
if [ -L "$DESTINO/.agents" ]; then guarda "$DESTINO/.agents" kit/.agents; fi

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
if [ -f "$DESTINO/ferramentas/cvg/bin/cvg" ]; then
  liga "$DESTINO/ferramentas/cvg/bin/cvg" "$HOME/.local/bin/cvg"
fi

# Liga os dois ganchos PreToolUse no settings.json de quem instala, sem tocar no que já existe.
if [ "${FACTORY_SEM_TRAVAS:-}" != 1 ]; then
  "$PY" -I - "$HOME/.claude/settings.json" "$COPIA/home/.claude/settings.json" "$DESTINO" "$(command -v "$PY")" "${FACTORY_PASTAS:-}" <<'PYTHON'
import json, os, shlex, shutil, sys, tempfile

arquivo, copia, destino, py, pastas = sys.argv[1:]
alvo = os.path.realpath(arquivo)  # settings.json que é link continua link
existe = os.path.exists(alvo)


def nao_liga(motivo):
    print(f"aviso: ganchos não ligados, {arquivo} {motivo}; o arquivo ficou como estava", file=sys.stderr)
    sys.exit(0)


try:
    with open(alvo, encoding="utf-8") as a:
        dados = json.load(a)
except FileNotFoundError:
    dados = {}
except (OSError, ValueError):
    nao_liga("não é um JSON que dê para ler")
ganchos = dados.setdefault("hooks", {}) if isinstance(dados, dict) else None
lista = ganchos.setdefault("PreToolUse", []) if isinstance(ganchos, dict) else None
if not isinstance(lista, list):
    nao_liga("tem hooks em formato desconhecido")

novos = []
for quando, script, extras in (
    ("Agent|Task", "so_especialista.py", []),
    ("Bash", "trava_worker_comando.py", [p for p in pastas.split(":") if p]),
):
    if script in json.dumps(lista):
        continue
    partes = [py, "-I", os.path.join(destino, "bin", script), *extras]
    # "|| true": script apagado faria o python sair com 2, que barra a ferramenta
    comando = " ".join(map(shlex.quote, partes)) + " 2>/dev/null || true"
    lista.append({"matcher": quando, "hooks": [{"type": "command", "command": comando, "timeout": 10}]})
    novos.append(script)
if not novos:
    print(f"ganchos já estavam em {arquivo}")
    sys.exit(0)
os.makedirs(os.path.dirname(alvo), exist_ok=True)
if existe:
    os.makedirs(os.path.dirname(copia), exist_ok=True)
    shutil.copy2(alvo, copia)
fd, provisorio = tempfile.mkstemp(dir=os.path.dirname(alvo), prefix=".settings-")
with os.fdopen(fd, "w", encoding="utf-8") as a:
    json.dump(dados, a, ensure_ascii=False, indent=2)
    a.write("\n")
if existe:
    shutil.copymode(alvo, provisorio)
os.replace(provisorio, alvo)
print(f"ganchos ligados em {arquivo}: {', '.join(novos)}")
PYTHON
fi

# Os dois serviços de usuário, sempre (decisão do dono). Sem systemd de usuário, avisa e segue.
"$PY" -B "$DESTINO/bin/servicos.py" liga

echo "Factory instalada em $DESTINO"
if [ -d "$COPIA" ]; then echo "o que foi trocado está em $COPIA"; fi
echo "no seu shell: export FABRICA_PY=$PY PATH=\"\$HOME/.local/bin:\$PATH\""
# folha.py e cvg procuram o Converge em .agents/, que vem no kit.
echo "                export CVG_HOME=$DESTINO/.agents"
echo "para desligar e remover os dois serviços: $PY $DESTINO/bin/servicos.py desliga"
FACTORY_DIR="$DESTINO" bash "$DESTINO/confere.sh"
