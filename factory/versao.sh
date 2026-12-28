#!/usr/bin/env bash
# F60: a entrega chama este script depois de trocar o número da versão; atualiza as horas da factory.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run --silent horas
