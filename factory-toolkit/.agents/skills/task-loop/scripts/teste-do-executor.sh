#!/usr/bin/env bash
# =============================================================================
# teste-do-executor.sh — o teste que o executor roda antes de terminar: só o eval_1 da spec
#
# Copia para <pasta>/eval_1.sh as linhas `set` que vêm antes da função eval_1 no primeiro bloco bash de
# "## Success Criteria" (o `set -o pipefail` da spec vale para o eval), a função eval_1, e a chamada eval_1.
# Nada mais entra na cópia: muitas specs terminam o bloco com `eval_1 && eval_2` solto, e isso rodaria os
# testes caros junto. Escreve <pasta>/teste.sh, que roda essa cópia uma vez dentro do projeto, e imprime
# uma linha só: bash <pasta>/teste.sh.
#
# Sem permissão proc.exec concedida no contrato, sem contrato, sem eval_1 ou com a função sem fim:
# não escreve nem imprime nada, sai 0 e diz o motivo em uma linha no erro padrão. O laço segue como
# hoje, sem comando de teste.
#
# Prerequisites:
#   python3 (lê o contrato JSON)
#
# Usage:
#   teste-do-executor.sh <spec> <projeto> <pasta>
# =============================================================================
set -euo pipefail

SPEC="${1:?uso: teste-do-executor.sh <spec> <projeto> <pasta>}"
PROJETO="${2:?uso: teste-do-executor.sh <spec> <projeto> <pasta>}"
PASTA="${3:?uso: teste-do-executor.sh <spec> <projeto> <pasta>}"

# Sai 0 sem comando: o motivo vai ao erro padrão, que o laço deixa passar para o registro.
sem_comando() {
  printf 'teste do worker: sem comando (%s)\n' "$1" >&2
  exit 0
}

# 1. O contrato tem de conceder proc.exec. O contrato é JSON; sem ele, ou negado, não há teste.
concedido() {
  python3 - "$1" 2>/dev/null <<'PY'
import json, sys
try:
    grants = json.load(open(sys.argv[1], encoding="utf-8"))["authority"]["grants"]
    ok = any(g.get("capability") == "proc.exec" and g.get("granted") is True for g in grants)
except (OSError, ValueError, KeyError, TypeError, AttributeError):
    ok = False
sys.exit(0 if ok else 1)
PY
}
CONTRATO="$PROJETO/cvg/execution/$(basename "$SPEC" .md)/execution-profile.yaml"
concedido "$CONTRATO" || sem_comando "o contrato não concede proc.exec"

# 2. A função eval_1 do primeiro bloco bash de "## Success Criteria", linha a linha, até bash -n aceitar.
#    Contar chaves erra com { dentro de texto; o bash -n não erra.
[[ -f "$SPEC" ]] || sem_comando "a spec não foi encontrada"
ESTADO=procura
FUNCAO=""
PREAMBULO=""  # as linhas `set` antes da função: sem elas, o pipefail da spec não chega ao eval (um pipe vermelho dá verde)
while IFS= read -r LINHA || [[ -n "$LINHA" ]]; do
  case "$ESTADO" in
    procura)
      [[ "$LINHA" == "## Success Criteria"* ]] && ESTADO=secao ;;
    secao)
      [[ "$LINHA" == '```bash'* ]] && { ESTADO=bloco; continue; }
      [[ "$LINHA" == "## "* ]] && break ;;
    bloco)
      [[ "$LINHA" == '```'* ]] && break
      [[ "$LINHA" =~ ^set[[:space:]] ]] && PREAMBULO+="$LINHA"$'\n'
      if [[ "$LINHA" =~ ^eval_1\(\)[[:space:]]*\{ ]]; then
        ESTADO=funcao
        FUNCAO="$LINHA"
        # Função inteira numa linha: se a linha sozinha fecha, não lê as seguintes.
        if bash -n <<<"$FUNCAO" 2>/dev/null; then
          ESTADO=fim
          break
        fi
      fi ;;
    funcao)
      [[ "$LINHA" == '```'* ]] && break
      FUNCAO+=$'\n'"$LINHA"
      if bash -n <<<"$FUNCAO" 2>/dev/null; then
        ESTADO=fim
        break
      fi ;;
  esac
done < "$SPEC"

# 3. Sem eval_1 fechada, nada é escrito: o laço segue como hoje.
case "$ESTADO" in
  fim) ;;
  funcao) sem_comando "a função eval_1 não fecha" ;;
  *) sem_comando "a spec não tem eval_1" ;;
esac

# 4. A cópia (só a função e a chamada) e o script que a roda dentro do projeto.
printf '%s%s\n%s\n' "$PREAMBULO" "$FUNCAO" "eval_1" > "$PASTA/eval_1.sh"
{
  printf '#!/usr/bin/env bash\n'
  printf '# teste.sh — gerado por teste-do-executor.sh: roda o eval_1 da spec uma vez, dentro do projeto.\n'
  printf 'set -euo pipefail\n'
  printf 'cd %q\n' "$PROJETO"
  printf 'RC=0\n'
  printf 'SAIDA="$(bash %q </dev/null 2>&1)" || RC=$?\n' "$PASTA/eval_1.sh"
  cat <<'FIM'
# Só o que importa: sem as linhas ✓ (passou), as últimas 60 e o código.
FILTRADA="$(printf '%s\n' "$SAIDA" | grep -vE '^[[:space:]]*✓' || true)"
printf '%s\n' "$FILTRADA" | tail -n 60
if [ "$RC" -eq 0 ]; then
  printf 'TESTE=VERDE\n'
else
  printf 'TESTE=VERMELHO (código %s)\n' "$RC"
fi
exit "$RC"
FIM
} > "$PASTA/teste.sh"

printf 'bash %s/teste.sh\n' "$PASTA"
