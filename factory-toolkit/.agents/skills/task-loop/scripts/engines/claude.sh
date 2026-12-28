#!/usr/bin/env bash
# claude.sh — Pass 8 execution engine: Claude Code, headless.
#
# Write-capable by design: this is the maker, not the checker. The confinement
# is the capability envelope, not the tool list — the postflight path guard
# rejects anything outside the contract's fs.write scope, and the eval it is
# graded on is HMAC-sealed and unreachable from that scope.
#
# The Task-Spec is deliberately NOT passed on the command line: the brief points
# at it by path so the agent reads the sealed file itself rather than a copy that
# could have been altered in transit.
set -uo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_engine_lib.sh"
eng_parse_args "$@"

CMD="${CVG_CLAUDE_CMD:-claude}"
[ "$ENG_MODE" = "available" ] && { command -v "$CMD" >/dev/null 2>&1; exit $?; }

# antes do cd: BASH_SOURCE pode ser relativo
AGENTES_PY="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../../bin" 2>/dev/null && pwd)/agentes.py"

RC=0
cd "$ENG_WORKDIR" || exit 4

# Translate the neutral tier into this CLI's spelling. Claude Code happens to
# accept the tier names directly; that is a convenience of this vendor, not the
# contract, so it still goes through an explicit map.
ENG_ARGS=()
# Liberações de ferramenta: uma lista, passada numa opção --allowedTools só, no fim (ver abaixo).
ALLOWED=()
case "$ENG_MODEL" in
  haiku)  ENG_ARGS+=(--model haiku) ;;
  sonnet) ENG_ARGS+=(--model sonnet) ;;
  opus)   ENG_ARGS+=(--model opus) ;;
  "")     : ;;
  *)      printf 'ERROR: unknown --model tier %s\n' "$ENG_MODEL" >&2; exit 2 ;;
esac
case "$ENG_EFFORT" in
  low|medium|high|xhigh|max) ENG_ARGS+=(--effort "$ENG_EFFORT") ;;
  "")     : ;;
  *)      printf 'ERROR: unknown --effort level %s\n' "$ENG_EFFORT" >&2; exit 2 ;;
esac

# Especialista do worker (dono, 2026-12-20): `CVG_CLAUDE_AGENT=<agente>` carrega a definição dele pelo
# mecanismo de agente da CLI (`claude --agent`). Agente do projeto vale; senão a definição vem da biblioteca
# (bin/agentes.py carregar). Falha fechada: erro na biblioteca ou nome que a CLI não conhece derruba a
# tentativa, nunca cai em silêncio no agente padrão.
if [ -n "${CVG_CLAUDE_AGENT:-}" ]; then
  case "$CVG_CLAUDE_AGENT" in
    *[!A-Za-z0-9:_.-]*) printf 'ERROR: invalid CVG_CLAUDE_AGENT %s\n' "$CVG_CLAUDE_AGENT" >&2; exit 2 ;;
  esac
  if [ -n "$(find .claude/agents -name "$CVG_CLAUDE_AGENT.md" 2>/dev/null)" ]; then
    ENG_ARGS+=(--agent "$CVG_CLAUDE_AGENT")
  else
    AGENTE_ARQ="$(mktemp)" || exit 2
    trap 'rm -f "$AGENTE_ARQ"' EXIT
    AGENTE_RC=0
    AGENTE_OUT="$(python3 "$AGENTES_PY" carregar "$CVG_CLAUDE_AGENT" --saida "$AGENTE_ARQ")" || AGENTE_RC=$?
    case "$AGENTE_RC" in
      0)
        { IFS= read -r AGENTE_NOME; IFS= read -r AGENTE_PASTA; } <<<"$AGENTE_OUT"
        ENG_ARGS+=(--agents "$AGENTE_ARQ" --agent "$AGENTE_NOME")
        # pasta absoluta: a regra começa com //
        [ -n "$AGENTE_PASTA" ] && ALLOWED+=("Read(/$AGENTE_PASTA/**)") ;;
      3) ENG_ARGS+=(--agent "$CVG_CLAUDE_AGENT") ;;
      *) printf 'ERROR: agent library failed (rc %s) for %s\n' "$AGENTE_RC" "$CVG_CLAUDE_AGENT" >&2; exit 2 ;;
    esac
  fi
fi

# O teste do executor (dono, 2026-12-22): UM comando exato, sem curinga, liberado ao Bash. O kernel só o
# passa quando a spec tem eval_1 e o contrato concede proc.exec (teste-do-executor.sh).
[ -n "${CVG_TESTE_CMD:-}" ] && ALLOWED+=("Bash($CVG_TESTE_CMD)")
[ "${#ALLOWED[@]}" -gt 0 ] && ENG_ARGS+=(--allowedTools "${ALLOWED[@]}")

# acceptEdits keeps the run unattended without granting shell-level authority.
to "$ENG_TIMEOUT" "$CMD" -p "$(cat "$ENG_PROMPT")" \
  --permission-mode acceptEdits \
  "${ENG_ARGS[@]+"${ENG_ARGS[@]}"}" \
  --output-format json </dev/null 2>&1 || RC=$?

eng_finish "$RC"
