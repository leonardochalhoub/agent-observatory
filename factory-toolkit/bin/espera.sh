#!/bin/bash
# espera.sh <arquivo> <padrão> [<arquivo> <padrão>…]: para quem espera vaga, laço, aceite ou entrega.
# Fica quieto e só volta quando um arquivo ganha linha NOVA com o padrão, quando um WORKER seu (ferramenta Agent) acaba, quando chega mensagem para você, ou aos 9 min.
# Chame com o limite do comando em 600000 ms. Substitui o `sleep 60` repetido (23/12: 51 comandos em 25 min só para ver se a vaga abriu).
# MINUTOS=<n> muda o limite; SEM_CORREIO=1 não olha mensagens. Arquivo que ainda não existe vale: conta a partir de quando nascer.
ATE=$(( $(date +%s) + ${SEGUNDOS:-$(( ${MINUTOS:-9}*60 ))} )); a=("$@"); n=(); O="${ORCA_CLI_COMMAND:-orca}"  # SEGUNDOS (T-20261224-vigia-ordem) tem prioridade sobre MINUTOS
[ $(( $# % 2 )) = 0 ] || { echo "uso: espera.sh <arquivo> <padrão> [<arquivo> <padrão>…]"; exit 2; }  # zero pares é válido: espera só a ordem do Vigia
# ORDEM do Vigia (T-20261224-vigia-ordem, R-2/A-2): a ordem pendente desta sessão faz voltar, já existente ou nascida durante a espera; responder é folha.py ordem
D=$(cd "$(dirname "$0")" && pwd); ORDENS="${FABRICA_VIGIA_DIR:-$HOME/.local/state/fabrica/vigia}/ordens"
ordem_pendente() { [[ "${CLAUDE_CODE_SESSION_ID:-}" =~ ^[A-Za-z0-9_-]+$ ]] && [ -f "$ORDENS/$CLAUDE_CODE_SESSION_ID.md" ] && [ ! -e "$ORDENS/$CLAUDE_CODE_SESSION_ID.lida" ]; }
volta_ordem() {  # o bloco do ordens.py, o mesmo que o folha.py imprime (30/12, B-3); se o python falha, a ordem crua (eval_3 d)
  ordem_txt=$(PYTHONPATH="$D" python3 -c 'import sys, ordens; t = ordens.bloco(sys.argv[1], sys.argv[2]); t and print(t)' "$CLAUDE_CODE_SESSION_ID" "$D/folha.py" 2>/dev/null)
  if [ -n "$ordem_txt" ]; then echo "$ordem_txt"; else echo "ORDEM $(date +%H:%M:%S) do Vigia:"; cat "$ORDENS/$CLAUDE_CODE_SESSION_ID.md"; echo "Responda com: python3 $D/folha.py ordem --efeito ajudou|nada|atrapalhou [--causa <código>] \"<o que você fez>\""; fi
  exit 0; }
ordem_pendente && volta_ordem
ERRO=': line [0-9]+: |^JUNTAR=(CONFLITO|FALHOU|RECUSADO)|^ÁRVORE SUJA|^(BUILD|TIPOS|TELAS|UNIDADE) VERMELH|^VERMELHO DEPOIS|^(ACEITE|FIM) NÃO PASSOU|^NÃO ENTROU|^PAROU'  # fechamento que parou na junção (24/12: a 264 ficou 5 min sem saber) e erro do próprio bash (script que nem começou): volta sempre, mesmo fora do padrão pedido. Em 24/12 a 265 esperou 6 min por um roteiro que saiu em "PASTA: defina PASTA"; às 9h19 a 232 esperou 4 min por um fechamento que já tinha dito "UNIDADE VERMELHA também sozinha: não entrega"
conta() { c=$(grep -cE -- "$2|$ERRO" "$1" 2>/dev/null); echo "${c:-0}"; }
# WORKER seu que acaba durante a espera também faz voltar: o aviso do Claude só chega quando este comando termina (24/12: 22 esperas em 6 h seguiram de 1 a 10 min
# depois de o WORKER já ter acabado, 106 min somados; medida em espera-perdida.py). SEM_WORKER=1 desliga.
S=$(ls -d ~/.claude/projects/*/"${CLAUDE_CODE_SESSION_ID:-nenhuma}"/subagents 2>/dev/null | head -1); INI=$(( $(date +%s) - 15 ))
acabou() { [ -n "$S" ] && [ -z "$SEM_WORKER" ] || return 1; f=$(find "$S" -name '*.meta.json' -newermt "@$INI" -exec grep -l '"finished":true' {} + 2>/dev/null | head -1); [ -n "$f" ]; }
correio() { [ -z "$SEM_CORREIO" ] || return 1; "$O" orchestration check --peek --json 2>/dev/null | python3 -c 'import json, sys; sys.exit(0 if (json.load(sys.stdin).get("result") or {}).get("messages") else 1)' 2>/dev/null; }  # 30/12: qualquer mensagem real acorda, com ou sem assunto (o Orca deixa subject opcional, F4); messages: [] não
# Programa que já acabou não escreve mais: esperar por ele de novo só gasta os 9 min (24/12, 15h38: a 257 esperou assim por um aceite que tinha falhado às 15h37).
# Vale quando o fim do arquivo já traz a linha final e ninguém o tem aberto; olha duas vezes, com 2 s no meio, para não pegar um roteiro que está nascendo.
FIM="$ERRO|^ACCEPTED=0|^(ACEITE|ENTREGA|FIM)=|\\] pronto|^TASK_LOOP="
acabado() { [ -f "$1" ] && command -v fuser >/dev/null && ! fuser -s "$1" 2>/dev/null && tail -n 6 "$1" | grep -qE -- "$FIM"; }
for ((i=0;i<${#a[@]};i+=2)); do acabado "${a[i]}" && sleep 2 && acabado "${a[i]}" && { echo "JÁ TINHA ACABADO às $(date -r "${a[i]}" +%H:%M:%S): ninguém escreve mais em ${a[i]##*/}. Última linha: $(grep -E -- "$FIM" "${a[i]}" | tail -1 | cut -c1-200). Não espere por ele de novo: leia, corrija e rode outra vez"; exit 0; }; done
for ((i=0;i<${#a[@]};i+=2)); do n+=("$(conta "${a[i]}" "${a[i+1]}")"); done
volta=0
while [ "$(date +%s)" -lt "$ATE" ]; do
  ordem_pendente && volta_ordem
  for ((i=0;i<${#a[@]};i+=2)); do
    c=$(conta "${a[i]}" "${a[i+1]}"); [ "$c" -lt "${n[i/2]}" ] && n[i/2]=0   # arquivo recomeçado
    [ "$c" -gt "${n[i/2]}" ] && { echo "MUDOU $(date +%H:%M:%S) ${a[i]##*/}: $(grep -E -- "${a[i+1]}|$ERRO" "${a[i]}" | tail -1 | cut -c1-240)"; exit 0; }
  done
  if acabou; then echo "WORKER TERMINOU $(date -r "$f" +%H:%M:%S): $(grep -o '"description":"[^"]*"' "$f" | cut -d'"' -f4). Confira o que ele entregou; se o que você espera ainda não veio, rode de novo este mesmo comando"; exit 0; fi
  if [ $(( volta++ % 8 )) = 0 ] && correio; then echo "MENSAGEM $(date +%H:%M:%S): leia com \"$O orchestration check\" e depois volte a esperar"; exit 0; fi
  sleep 3
done; echo "NADA MUDOU $(date +%H:%M:%S): rode de novo este mesmo comando"
