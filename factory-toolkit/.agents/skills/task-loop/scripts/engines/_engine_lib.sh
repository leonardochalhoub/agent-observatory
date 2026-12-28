#!/usr/bin/env bash
# _engine_lib.sh — shared contract for Pass 8 execution engines.
#
# An engine adapter is the ONLY place that knows how a particular CLI is spelled.
# The loop kernel knows nothing about any vendor; it calls this contract:
#
#   bash engines/<name>.sh --available
#       exit 0 if the engine can actually run on this host. Nothing else.
#
#   bash engines/<name>.sh --prompt-file F --workdir D [--timeout SECONDS]
#                          [--model TIER] [--effort LEVEL]
#       run ONE attempt with a FRESH context, cwd = workdir. The transcript goes
#       to stdout. If the engine reports usage, the adapter emits one line
#       `ENGINE_TOKENS=<n>` so the kernel can debit its token budget.
#
#   --model accepts a portable tier, or a supported Codex model id in codex.sh.
#   An unknown tier or effort is REFUSED (exit 2, message on stderr), never
#   silently run on the default: a run on the wrong model is a failure nobody
#   sees. An empty value means "no preference" and is accepted.
#
# WHY EACH ATTEMPT IS A NEW PROCESS
#   A retry inside one session re-reads every prior failure, so cost grows
#   quadratically while attention degrades — and content pushed deep into a long
#   context is attended to least. A fresh process per attempt keeps each
#   iteration flat and forces state to live on disk, where it can be reviewed.
#
# WHY THE TIMEOUT IS NOT OPTIONAL
#   A hung engine must not hang the loop. This was observed live in Pass 4:
#   `codex exec` blocking at 0% CPU on a model round-trip. macOS ships neither
#   timeout(1) nor gtimeout, so a pure-bash watchdog enforces the same cap with
#   zero dependencies. A timeout normalizes to exit 124, the way timeout(1) does.
#
# Bash 3.2 compatible (stock macOS).

ENGINE_TIMEOUT="${ENGINE_TIMEOUT:-900}"

_eng_timeout_bin=""
if command -v timeout >/dev/null 2>&1; then _eng_timeout_bin="timeout"
elif command -v gtimeout >/dev/null 2>&1; then _eng_timeout_bin="gtimeout"; fi

# to <seconds> <cmd...> — run under a hard wall-clock cap; 124 on timeout.
to() {
  _to_secs="$1"; shift
  if [ -n "$_eng_timeout_bin" ]; then "$_eng_timeout_bin" "$_to_secs" "$@"; return $?; fi
  _to_flag="$(mktemp)"; _to_rc=0
  # Preserve stdin across the backgrounding. Bash redirects a background job's
  # stdin from /dev/null, so `to ... < prompt` silently delivers NOTHING — the
  # engine then reports "no prompt provided" and the loop records a failed
  # attempt whose real cause is the watchdog, not the model. Duplicating the
  # caller's stdin onto FD 3 and handing that to the job keeps the redirect
  # intact whichever timeout mechanism is in play.
  exec 3<&0
  "$@" <&3 &
  _to_pid=$!
  exec 3<&-
  ( sleep "$_to_secs"
    if kill -0 "$_to_pid" 2>/dev/null; then
      printf T > "$_to_flag"; kill -TERM "$_to_pid" 2>/dev/null
      sleep 2; kill -KILL "$_to_pid" 2>/dev/null
    fi ) &
  _to_wd=$!
  wait "$_to_pid" 2>/dev/null || _to_rc=$?
  kill "$_to_wd" 2>/dev/null || true; wait "$_to_wd" 2>/dev/null || true
  if [ -s "$_to_flag" ]; then rm -f "$_to_flag"; return 124; fi
  rm -f "$_to_flag"; return "$_to_rc"
}

# The closed sets. Each occurrence is checked WHEN IT IS READ: a validation done
# once after the loop only sees the last value, so `--model claude-haiku-5-5
# --model haiku` passed and the bad value vanished. Empty is the explicit default.
eng_check_model() {
  case "${0##*/}:$1" in
    codex.sh:gpt-6-luna|codex.sh:gpt-6.2-sol) return 0 ;;
  esac
  case "$1" in
    ""|haiku|sonnet|opus) ;;
    *) printf 'ERROR: unknown --model tier %s (expected haiku|sonnet|opus)\n' "$1" >&2; exit 2 ;;
  esac
}
eng_check_effort() {
  case "$1" in
    ""|low|medium|high|xhigh|max) ;;
    *) printf 'ERROR: unknown --effort level %s (expected low|medium|high|xhigh|max)\n' "$1" >&2; exit 2 ;;
  esac
}
# A value-taking flag must be followed by SOMETHING, but an empty string is a
# valid value. `${2:?}` cannot tell the two apart (it rejects empty too), so
# presence is checked by argument count instead.
eng_need_arg() {
  [ $# -ge 2 ] || { printf 'ERROR: %s requires a value\n' "$1" >&2; exit 2; }
}

# JSON string literal for a value; an empty value is JSON null. Escapes what would
# break the one-line record: backslash, quote and the control characters.
eng_json() {
  [ -n "$1" ] || { printf 'null'; return; }
  _j="$1"
  _j="${_j//\\/\\\\}"
  _j="${_j//\"/\\\"}"
  _j="${_j//$'\n'/\\n}"
  _j="${_j//$'\r'/\\r}"
  _j="${_j//$'\t'/\\t}"
  printf '"%s"' "$_j"
}
# JSON integer for a counter; anything that is not a plain number is null.
eng_json_int() {
  case "$1" in
    ""|*[!0-9]*) printf 'null' ;;
    *) if [ "${#1}" -le 9 ]; then printf '%d' "$((10#$1))"; else printf 'null'; fi ;;
  esac
}

# Nascimento: ONE JSON line per attempt, written before the engine runs, so every
# executor and judge is tied to whoever launched it in the global registry — even
# when a helper script calls the adapter without the leaf id. It never records the
# request or the prompt. An absent parent is a warning on stderr. An unwritable
# registry is FATAL for an executor (B-1): it prints FALHA: and exits 2 before the
# CLI runs, and no alternative line is written. A judge keeps the warning and goes
# on (B-3): it is outside the mandatory registry.
# Registry: $CVG_NASCIMENTOS, else ~/.local/state/fabrica/nascimentos.jsonl.
eng_registra_nascimento() {
  local reg="${CVG_NASCIMENTOS:-${HOME:-.}/.local/state/fabrica/nascimentos.jsonl}"
  local pai="${CLAUDE_CODE_SESSION_ID:-${ORCA_AGENT_SESSION_ID:-}}"
  local pasta motor linha
  if [ -z "$pai" ]; then
    pai="pai desconhecido"
    printf 'AVISO: pai desconhecido - sem CLAUDE_CODE_SESSION_ID nem ORCA_AGENT_SESSION_ID; a tentativa segue\n' >&2
  fi
  pasta="$(cd "$ENG_WORKDIR" 2>/dev/null && pwd)"
  motor="${0##*/}"; motor="${motor%.sh}"
  linha="{\"pasta\":$(eng_json "$pasta")"
  linha="$linha,\"folha\":$(eng_json "${CVG_TASK_ID:-}")"
  linha="$linha,\"ciclo\":$(eng_json_int "${CVG_ITER:-}")"
  linha="$linha,\"papel\":$(eng_json "${CVG_PAPEL:-executor}")"
  linha="$linha,\"pai\":$(eng_json "$pai")"
  linha="$linha,\"despacho\":$(eng_json "${ORCA_DISPATCH_ID:-}")"
  linha="$linha,\"orca\":$(eng_json "${ORCA_AGENT_SESSION_ID:-}")"
  linha="$linha,\"motor\":$(eng_json "$motor")"
  linha="$linha,\"modelo\":$(eng_json "$ENG_MODEL")"
  linha="$linha,\"esforco\":$(eng_json "$ENG_EFFORT")"
  linha="$linha,\"especialista\":$(eng_json "${CVG_CLAUDE_AGENT:-}")"
  linha="$linha,\"hora\":$(eng_json "$(date -u +%Y-%m-%dT%H:%M:%SZ)")}"
  if mkdir -p "$(dirname "$reg")" 2>/dev/null && printf '%s\n' "$linha" >> "$reg" 2>/dev/null; then
    return 0
  fi
  if [ "${CVG_PAPEL:-executor}" = executor ]; then
    printf 'FALHA: nao consegui gravar o nascimento em %s; a tentativa nao comecou\n' "$reg" >&2
    exit 2
  fi
  printf 'AVISO: nao consegui gravar o nascimento em %s; a tentativa segue\n' "$reg" >&2
  return 0
}

# Quem pode nascer (item 137, B-2): o executor só nasce com especialista da biblioteca e supervisor registrado.
# A regra é a do bin/folha.py desta mesma cópia (cinco pastas acima de engines/); o motor só pergunta e obedece.
# Recusa sai com 2 e o motivo vai para o erro padrão: sem chamar a CLI e sem gravar nascimento. O juiz
# (CVG_PAPEL diferente de executor) e a sonda --available não passam por aqui.
eng_autoriza() {
  [ "${CVG_PAPEL:-executor}" = executor ] || return 0
  _eng_folha="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)/bin/folha.py"
  python3 "$_eng_folha" autoriza >/dev/null || exit 2
}

# Parse the uniform adapter arguments into ENG_* variables.
#
# SC2034: ENG_MODEL and ENG_EFFORT are set here and read by the ADAPTER that
# sources this file, never inside it. That is the whole point of the split — the
# lib owns the contract, the adapter owns the vendor spelling — so "unused" is
# correct within this file and wrong about the program.
# shellcheck disable=SC2034
eng_parse_args() {
  ENG_MODE="run"; ENG_PROMPT=""; ENG_WORKDIR="$PWD"; ENG_TIMEOUT="$ENGINE_TIMEOUT"
  ENG_MODEL=""; ENG_EFFORT=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --available)     ENG_MODE="available"; shift ;;
      --prompt-file)   ENG_PROMPT="${2:?--prompt-file requires a path}"; shift 2 ;;
      --prompt-file=*) ENG_PROMPT="${1#--prompt-file=}"; shift ;;
      --workdir)       ENG_WORKDIR="${2:?--workdir requires a path}"; shift 2 ;;
      --workdir=*)     ENG_WORKDIR="${1#--workdir=}"; shift ;;
      --timeout)       ENG_TIMEOUT="${2:?--timeout requires seconds}"; shift 2 ;;
      --timeout=*)     ENG_TIMEOUT="${1#--timeout=}"; shift ;;
      # An UNKNOWN VALUE for a known argument is refused on every occurrence, so
      # no adapter can run the CLI on a default the operator did not ask for.
      --model)         eng_need_arg "$@"; eng_check_model "$2"; ENG_MODEL="$2"; shift 2 ;;
      --model=*)       ENG_MODEL="${1#--model=}"; eng_check_model "$ENG_MODEL"; shift ;;
      --effort)        eng_need_arg "$@"; eng_check_effort "$2"; ENG_EFFORT="$2"; shift 2 ;;
      --effort=*)      ENG_EFFORT="${1#--effort=}"; eng_check_effort "$ENG_EFFORT"; shift ;;
      *) printf 'ERROR: unknown engine argument %s\n' "$1" >&2; exit 2 ;;
    esac
  done
  if [ "$ENG_MODE" = "run" ]; then
    [ -n "$ENG_PROMPT" ] && [ -f "$ENG_PROMPT" ] || {
      printf 'ERROR: --prompt-file is required and must exist\n' >&2; exit 2; }
    [ -d "$ENG_WORKDIR" ] || { printf 'ERROR: --workdir does not exist\n' >&2; exit 2; }
    eng_autoriza
    eng_registra_nascimento
  fi
}

# Report a timeout the same way for every engine so the kernel needs no special
# cases, and so a hang is never mistaken for a clean empty attempt.
eng_finish() {
  _rc="$1"
  if [ "$_rc" -eq 124 ]; then
    printf '\n[engine timed out after %ss — the attempt was killed]\n' "$ENG_TIMEOUT"
    return 124
  fi
  return "$_rc"
}
