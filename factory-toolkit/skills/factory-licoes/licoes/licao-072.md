# Lição didática 072

- **Falha:** o eval fazia `out=$(python3 bin/test_folha.py 2>&1)` para filtrar falhas já existentes. O loop roda o eval
  com `set -e`: a atribuição aborta a função e a folha nunca fica verde (3 tentativas com o código certo).
- **Regra:** em eval, `out=$(cmd 2>&1) || true` e confira o resultado pelo texto. Antes do `gate --stamp`, rode o eval
  com `bash -e`.
