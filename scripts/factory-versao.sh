#!/usr/bin/env bash
# Sobe o patch da versão 0.7.x em todos os lugares. Não faz commit nem git add.
# Uso: scripts/factory-versao.sh "<uma linha do que mudou>"
# Com o banco (OBS_DB, padrão data/obs.db) as horas e a data são recalculadas por factory/versao.sh;
# sem ele, só o número da versão muda e as horas publicadas ficam como estão.
set -euo pipefail
cd "$(dirname "$0")/.."

linha="${1:-}"
if [ -z "$linha" ] || [[ "$linha" == *$'\n'* ]]; then
  echo 'uso: scripts/factory-versao.sh "<uma linha do que mudou>"' >&2
  exit 2
fi

ARQUIVOS=(package.json package-lock.json CHANGELOG.md docs/horas.json README.md README.pt-BR.md README.es.md)
antes="$(mktemp -d)"
tar -cf "$antes/antes.tar" "${ARQUIVOS[@]}"
# falhou no meio: volta tudo ao que era
fim() {
  local st=$?
  [ "$st" -eq 0 ] || tar -xf "$antes/antes.tar"
  rm -rf "$antes"
}
trap fim EXIT

nova="$(LINHA="$linha" node <<'JS'
const fs = require("node:fs");
const ler = (f) => fs.readFileSync(f, "utf8");
const json = (f) => JSON.parse(ler(f));
const grava = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + "\n");

const pkg = json("package.json");
const m = /^0\.7\.(\d+)$/.exec(pkg.version);
if (!m) throw new Error(`versão ${pkg.version} fora de 0.7.x: ajuste este script e o nome da edição do rodapé`);
const nova = `0.7.${Number(m[1]) + 1}`;

const lock = json("package-lock.json");
pkg.version = lock.version = lock.packages[""].version = nova;
grava("package.json", pkg);
grava("package-lock.json", lock);
grava("docs/horas.json", { ...json("docs/horas.json"), versao: nova });

for (const f of ["README.md", "README.pt-BR.md", "README.es.md"]) {
  const marca = /(<!-- versao -->)[^<]*(<!-- \/versao -->)/;
  if (!marca.test(ler(f))) throw new Error(`${f}: sem a marca de versão`);
  fs.writeFileSync(f, ler(f).replace(marca, `$1${nova}$2`));
}

const historico = ler("CHANGELOG.md");
const topo = historico.indexOf("\n## ");
if (topo < 0) throw new Error("CHANGELOG.md sem entrada");
const entrada = `\n## ${nova} — Revisão dos Mestres\n\nVersão atual. ${process.env.LINHA}\n`;
// só a entrada de cima deixa de ser a atual
const resto = historico.slice(topo).replace("Versão atual. ", "");
fs.writeFileSync("CHANGELOG.md", historico.slice(0, topo) + entrada + resto);
process.stdout.write(nova);
JS
)"

if [ -f "${OBS_DB:-data/obs.db}" ]; then
  bash factory/versao.sh
else
  echo "sem banco em ${OBS_DB:-data/obs.db}: horas e data publicadas foram mantidas" >&2
fi
echo "versão $nova"
