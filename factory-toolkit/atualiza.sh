#!/usr/bin/env bash
# =============================================================================
# atualiza.sh — Atualização diária deste computador: repositório, kit e skills
#
# liga     timer diário do systemd do usuário (Persistent=true); sem systemd, uma linha marcada no crontab.
# desliga  tira os dois.
# roda     o que o timer chama: avança este clone por fast-forward e roda o preparo que o repositório já tem.
#          Nunca mexe em pasta suja, em outro ramo, divergente ou worktree: registra o motivo.
# Registro: ~/.local/state/agent-observatory/atualiza.log, uma linha por execução, só com motivos de lista fechada.
# Atenção: quem junta na main deste repositório passa a rodar código em toda máquina com a rotina ligada.
#
# Prerequisitos: git, flock, timeout, node/npm, python3 e os do instala.sh.
# Usage:
#   bash factory-toolkit/atualiza.sh liga|desliga        # FACTORY_DIR e FABRICA_PY ficam gravados na unidade
# =============================================================================
# Tudo em funções: o git merge troca este arquivo durante a execução.
set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
DESTINO="${FACTORY_DIR:-$HOME/fabrica}"
PY="${FABRICA_PY:-python3}"
ESTADO="$HOME/.local/state/agent-observatory"
UNIDADES="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
NOME=factory-atualiza
MARCA="# $NOME"
MOTIVOS=()

erro() { echo "atualiza: $*" >&2; }
motivo() { MOTIVOS+=("$1"); }

tem_systemd() { systemctl --user show-environment >/dev/null 2>&1; }

# Só liga ou desliga o que o systemd lê do nosso arquivo: uma pasta pessoal de teste não toca no timer de verdade.
e_nosso() {
  local lido
  lido="$(systemctl --user show -p FragmentPath --value "$NOME.timer" 2>/dev/null)"
  [[ -n "$lido" && "$lido" -ef "$UNIDADES/$NOME.timer" ]]
}

# Valor entre aspas como o systemd lê; `%` literal.
aspas_unidade() {
  local t="${1//\\/\\\\}"
  t="${t//\"/\\\"}"
  printf '"%s"' "${t//%/%%}"
}

# Valor entre aspas simples para o sh do cron; `%` é especial no crontab.
aspas_cron() {
  local t="'${1//\'/\'\\\'\'}'"
  printf '%s' "${t//%/\\%}"
}

variaveis() {
  local v
  for v in PATH FACTORY_DIR FABRICA_PY; do
    [[ -z "${!v:-}" ]] || printf '%s=%s\0' "$v" "${!v}"
  done
}

# Grava $2 em $1; conteúdo diferente que já estava lá ganha cópia antes.
grava_unidade() {
  if [[ -f "$1" ]]; then
    [[ "$(cat "$1")" != "$2" ]] || return 0
    cp -p "$1" "$1.antes-$(date +%Y%m%d-%H%M%S)-$$" || return 1
  fi
  printf '%s\n' "$2" >"$1"
}

# Crontab atual; vazio quando não há. Outro erro de leitura para tudo, para não perder linhas.
le_cron() {
  local saida
  if saida="$(LC_ALL=C crontab -l 2>&1)"; then
    printf '%s' "$saida"
  elif [[ "$saida" != *"no crontab"* ]]; then
    return 1
  fi
}

# Troca a nossa linha do crontab por $1 (vazio: só tira). Guarda o anterior.
grava_cron() {
  local atual novo
  atual="$(le_cron)" || { erro "não consegui ler o crontab; nada mudou"; return 1; }
  novo="$(printf '%s\n' "$atual" | grep -v -- "$MARCA\$")"
  [[ -z "$1" ]] || novo="${novo:+$novo$'\n'}$1"
  [[ "$novo" != "$atual" ]] || return 0
  mkdir -p "$ESTADO" || return 1
  [[ -z "$atual" ]] || printf '%s\n' "$atual" >"$ESTADO/crontab.antes-$(date +%Y%m%d-%H%M%S)-$$" || return 1
  printf '%s\n' "$novo" | crontab -
}

liga() {
  local script="$RAIZ/factory-toolkit/atualiza.sh" v ambiente="" prefixo=""
  if tem_systemd; then
    while IFS= read -r -d '' v; do ambiente+="Environment=$(aspas_unidade "$v")"$'\n'; done < <(variaveis)
    local exec_start
    exec_start="$(aspas_unidade "${script//\$/\$\$}")"
    mkdir -p "$UNIDADES" || return 1
    grava_unidade "$UNIDADES/$NOME.service" "[Unit]
Description=Atualização diária da Factory

[Service]
Type=oneshot
${ambiente}ExecStart=/usr/bin/env bash $exec_start roda" || return 1
    grava_unidade "$UNIDADES/$NOME.timer" "[Unit]
Description=Atualização diária da Factory

[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target" || return 1
    systemctl --user daemon-reload
    e_nosso || { erro "o systemd do usuário não lê as unidades gravadas; não ligado"; return 1; }
    systemctl --user enable --now "$NOME.timer" || return 1
    echo "Ligado: timer diário do systemd ($NOME.timer)."
  else
    while IFS= read -r -d '' v; do prefixo+="${v%%=*}=$(aspas_cron "${v#*=}") "; done < <(variaveis)
    grava_cron "17 9 * * * ${prefixo}bash $(aspas_cron "$script") roda >/dev/null 2>&1 $MARCA" || return 1
    echo "Ligado: linha diária no crontab (sem systemd de usuário)."
  fi
  echo "Quem junta na main passa a rodar código nesta máquina. Para desligar: bash factory-toolkit/atualiza.sh desliga"
}

desliga() {
  if tem_systemd && e_nosso; then
    systemctl --user disable --now "$NOME.timer" || return 1
  fi
  rm -f "$UNIDADES/$NOME.timer" "$UNIDADES/$NOME.service"
  if tem_systemd; then systemctl --user daemon-reload; fi
  if command -v crontab >/dev/null 2>&1; then grava_cron "" || return 1; fi
  echo "Desligado."
}

# Avança a pasta $1 até a main da origem, só por fast-forward. $2 é o prefixo do motivo.
avanca() {
  local pasta="$1" quem="$2" sujo
  if [[ "$(git -C "$pasta" symbolic-ref --short -q HEAD)" != main ]]; then motivo "$quem-outro-ramo"; return 1; fi
  if ! sujo="$(git -C "$pasta" status --porcelain)" || [[ -n "$sujo" ]]; then motivo "$quem-sujo"; return 1; fi
  if ! GIT_TERMINAL_PROMPT=0 timeout 120 git -C "$pasta" fetch -q origin main; then motivo "$quem-sem-rede"; return 1; fi
  # HEAD à frente ou divergente não é ancestral; --no-overwrite-ignore protege arquivo ignorado.
  if ! git -C "$pasta" merge-base --is-ancestor HEAD FETCH_HEAD ||
    ! git -C "$pasta" merge -q --ff-only --no-overwrite-ignore FETCH_HEAD; then
    motivo "$quem-divergente"
    return 1
  fi
}

atualiza_repo() {
  local antes
  if [[ -L "$RAIZ/.git" || -f "$RAIZ/.git" ]]; then motivo repo-worktree; return 1; fi
  antes="$(git -C "$RAIZ" rev-parse HEAD)" || { motivo repo-sujo; return 1; }
  avanca "$RAIZ" repo || return 1
  if [[ ! -f "$RAIZ/node_modules/.package-lock.json" ]] || ! git -C "$RAIZ" diff --quiet "$antes" HEAD -- package-lock.json; then
    (cd "$RAIZ" && npm ci --no-audit --no-fund) || { motivo npm-falhou; return 1; }
  fi
}

# Num destino clone, cria só o link que falta; o que já existe nunca é trocado.
liga_skills_que_faltam() {
  local skill nome alvo alheio=0
  for skill in "$DESTINO"/skills/*/; do
    skill="${skill%/}"
    [[ ! -L "$skill" && -f "$skill/SKILL.md" ]] || continue
    nome="${skill##*/}"
    alvo="$HOME/.claude/skills/${nome#atalho-}"
    if [[ ! -e "$alvo" && ! -L "$alvo" ]]; then
      if ! { mkdir -p "$HOME/.claude/skills" && ln -s "$skill" "$alvo"; }; then motivo link-falhou; fi
    elif [[ ! "$alvo" -ef "$skill" ]]; then
      alheio=1
    fi
  done
  [[ "$alheio" == 0 ]] || motivo skills-de-outra-pasta
}

# $1 = clone: antes de rodar, o ensaio tem de mostrar que nenhum link seria movido.
passo_codex() {
  command -v codex >/dev/null 2>&1 || [[ -d "${CODEX_HOME:-$HOME/.codex}" ]] || return 0
  local script="$RAIZ/factory-toolkit/bin/instala_codex.py" ensaio
  # o bloco do próprio destino, quando há, para não voltar atrás um destino mais novo que o kit
  [[ ! -f "$DESTINO/bin/instala_codex.py" ]] || script="$DESTINO/bin/instala_codex.py"
  if [[ "${1:-}" == clone ]]; then
    ensaio="$("$PY" -I -B "$script" --ensaio)" || { motivo codex-falhou; return 0; }
    if grep -q '^faria: mover ' <<<"$ensaio"; then motivo codex-link-alheio; return 0; fi
  fi
  "$PY" -I -B "$script" || motivo codex-falhou
}

atualiza_destino() {
  local codigo=0
  if [[ -L "$DESTINO/.git" || -f "$DESTINO/.git" ]]; then
    motivo destino-worktree
  elif [[ -d "$DESTINO/.git" ]]; then
    avanca "$DESTINO" destino || return 0
    liga_skills_que_faltam
    passo_codex clone
    FACTORY_DIR="$DESTINO" FABRICA_PY="$PY" bash "$RAIZ/factory-toolkit/confere.sh" || motivo confere-falhou
  else
    FACTORY_DIR="$DESTINO" FABRICA_PY="$PY" bash "$RAIZ/factory-toolkit/preparar.sh" || codigo=$?
    case "$codigo" in
      0) ;;
      2) motivo destino-recusado ;;
      *) motivo preparo-falhou ;;
    esac
    passo_codex
  fi
}

registra() {
  local versao resultado=ok lista="-"
  versao="$(sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p' "$RAIZ/package.json" | head -n 1)"
  if [[ "${#MOTIVOS[@]}" -gt 0 ]]; then
    resultado=parou
    lista="$(IFS=,; echo "${MOTIVOS[*]}")"
  fi
  echo "$(date +%Y-%m-%dT%H:%M:%S%z) versao=${versao:-?} resultado=$resultado motivos=$lista" >>"$ESTADO/atualiza.log"
}

roda() {
  mkdir -p "$ESTADO" || return 1
  exec 9>>"$ESTADO/atualiza.lock" || return 1
  if ! flock -n 9; then
    motivo ja-rodando
    registra
    return 0
  fi
  if atualiza_repo; then atualiza_destino; fi
  registra
  [[ "${#MOTIVOS[@]}" -eq 0 ]]
}

main() {
  case "${1:-}" in
    liga) liga ;;
    desliga) desliga ;;
    roda) roda ;;
    *) echo "uso: bash factory-toolkit/atualiza.sh liga|desliga" >&2; return 2 ;;
  esac
  exit $?
}

main "$@"
