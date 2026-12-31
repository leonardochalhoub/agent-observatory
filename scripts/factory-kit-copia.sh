#!/usr/bin/env bash
# Copia o kit da Factory para factory-toolkit/ e põe o Converge público inteiro em ferramentas/cvg.
# Uso: scripts/factory-kit-copia.sh <factory> <converge> <trocas.sed> <padroes.txt> [destino]
#   <factory>      git archive do origin/main da Factory (só leitura), com o arquivo VERSION
#   <converge>     clone do https://github.com/leonardochalhoub/converge
#   <trocas.sed>   trocas de nomes privados por inventados; FORA do repositório
#   <padroes.txt>  textos que não podem sobrar, um por linha; FORA do repositório
# Nunca apaga lições do destino nem copia lições da origem (pastas licoes/).
# Os arquivos com versão pública limpa não são sobrescritos: a da origem entra ao lado, com outro nome.
set -euo pipefail
[ $# -ge 4 ] || { sed -n '2,9p' "$0" >&2; exit 1; }
F=$1 C=$2 TROCAS=$3 PADROES=$4 D=${5:-factory-toolkit}
[ -d "$F/bin" ] && [ -s "$F/VERSION" ] && [ -f "$C/LICENSE" ] && [ -s "$TROCAS" ] && [ -s "$PADROES" ] || { echo "entrada incompleta" >&2; exit 1; }
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

for p in .agents bin skills templates tipos config evaluator ferramentas; do mkdir -p "$TMP/$p"; cp -R "$F/$p/." "$TMP/$p/"; done
cp "$F/VERSION" "$TMP/VERSION"                              # de que versão da Factory o kit veio
find "$TMP" -type d -name licoes -prune -exec rm -rf {} +   # só na cópia temporária
mv "$TMP/skills/factory/SKILL.md" "$TMP/skills/factory/references/fluxo-completo.md"
mv "$TMP/templates/AGENTS.md" "$TMP/templates/AGENTS-factory.md"
rm "$TMP/skills/factory-licoes/SKILL.md"                     # é o índice das lições privadas
# lições privadas citadas por número passam a apontar para o índice público
sed -i 's#licoes/[0-9]\{3\}-[a-z0-9-]*\.md#licoes/README.md#g' "$TMP/skills/factory/references/fluxo-completo.md"

# Índice dos especialistas: sem ele nenhum worker nasce. Entram só as definições públicas que o destino já traz.
mkdir -p "$TMP/agentes"
python3 -I - "$F/agentes/indice.jsonl" "$D/agentes/def" > "$TMP/agentes/indice.jsonl" <<'PY'
import json, os, sys
publicas = {"agentspec", "claude-code-best-practice", "claude-official", "understand-anything", "voltagent", "wshobson"}
for linha in open(sys.argv[1], encoding="utf-8"):
    e = json.loads(linha)
    if e["fonte"] in publicas and os.path.isfile(os.path.join(sys.argv[2], e["arquivo"].removeprefix("def/"))):
        for campo in ("tambem_em", "versoes"):  # também citam fontes; só as públicas ficam
            e[campo] = [v for v in e.get(campo, []) if any(f in json.dumps(v) for f in publicas) and "repo-" not in json.dumps(v)]
        print(json.dumps(e, ensure_ascii=False))
PY

# a .agents deriva do Converge: leva a licença dele
cp "$C/LICENSE" "$TMP/.agents/LICENSE"

# o .gitignore do repositório esconde data/; esta pasta do Converge entra
printf '\n!apps/cockpit/src/data/\n' > "$TMP/.cvg-ignore"
# Converge: árvore versionada inteira, menos imagem acima de 200 KB
rm -rf "$TMP/ferramentas/cvg/LICENSE"
git -C "$C" ls-files -z | while IFS= read -r -d '' a; do
  case $a in *.png|*.jpg|*.gif|*.mp4) [ "$(stat -c %s "$C/$a")" -le 204800 ] || { echo "fora (mídia pesada): $a"; continue; };; esac
  mkdir -p "$TMP/ferramentas/cvg/$(dirname "$a")"; cp -P "$C/$a" "$TMP/ferramentas/cvg/$a"
done
cat "$TMP/.cvg-ignore" >> "$TMP/ferramentas/cvg/.gitignore"; rm "$TMP/.cvg-ignore"
cat > "$TMP/ferramentas/cvg/ORIGEM.md" <<FIM
# Origem

- URL: https://github.com/leonardochalhoub/converge (MIT, ver LICENSE)
- SHA: $(git -C "$C" rev-parse HEAD)

Árvore versionada inteira em \`bin/\`, \`skills/\` etc.; ficam fora só as imagens acima de 200 KB.
\`cvg\` e \`.cvg-ui.sh\` na raiz desta pasta são a cópia em uso pela Factory (difere um pouco de \`bin/cvg\`).
FIM

# Trocas só no que vem da Factory; o clone público fica como é.
find "$TMP" -path "$TMP/ferramentas/cvg" -prune -o -type f -print0 | xargs -0 grep -IlZ . | xargs -0 sed -i -f "$TROCAS"
# Nomes de bots do dono viram configuração.
sed -i 's#^BOTS = \[.*\]$#BOTS = (os.environ.get("FABRICA_BOTS") or "Bot Professor").split(",")  \# nomes separados por vírgula#' "$TMP/bin/sem_worker_daemon.py"
grep -qE '^import .*\bos\b' "$TMP/bin/sem_worker_daemon.py" || sed -i '0,/^import /s//import os\nimport /' "$TMP/bin/sem_worker_daemon.py"
# A fonte dos preços citava o título de uma tarefa interna.
sed -i 's#\("_fonte": "https://[^,]*, conferido em [0-9-]*\)[^"]*"#\1"#' "$TMP/bin/precos.json"

# E-mail e pasta pessoal de autor de terceiro, e segredo de mentira dos testes, viram exemplo (a varredura do repo público acusa). LICENSE fica intacta.
# grep sai 1 quando não acha nada (caso normal); só erro de verdade, código 2 ou mais, interrompe
{ grep -rIlZE --exclude=LICENSE 'owshq\.com|you@org\.com|SEGREDO123|sk-abcdefghij|github_pat_abcdefgh|/Users/[A-Za-z0-9._-]+' "$TMP" || [ $? -eq 1 ]; } | xargs -0r sed -i -E \
  -e 's/[A-Za-z0-9._-]+@(owshq|org)\.com/pessoa@example.com/g' -e 's/SEGREDO123/exemploSEGREDO123/g' \
  -e 's/sk-abcdefghij/sk-exemploabcdefghij/g' -e 's/github_pat_abcdefgh/github_pat_exemplo_abcdefgh/g' -e 's#/Users/[A-Za-z0-9._-]+#/Users/exemplo#g'
if grep -rIiF -f "$PADROES" "$TMP" --exclude=ORIGEM.md --exclude=LICENSE; then echo "padrão privado no kit: nada foi copiado" >&2; exit 1; fi
cp -R --remove-destination "$TMP/." "$D/"
echo "copiado: $(find "$TMP" -type f | wc -l) arquivos em $D"
