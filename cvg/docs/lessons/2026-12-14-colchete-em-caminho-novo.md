# Rota nova com `[param]` é recusada pela checagem de caminhos

Evidência (T-20261214-passos-d): `cvg loop` saiu `BLOCKED` com o eval verde; `CHECK_PATH_POLICY=FAIL` em `spans/[passo]/route.ts`, que estava declarado. `path_matches` (`task-to-runtime-contract/scripts/_runtime_contract.py`) trata toda regra com `[` só como glob. Declarar com `*` passa no loop e é recusado pelo `taskspec accept` (`_overlap` compara literal).

Contorno: declare o diretório sem colchetes (`src/app/api/runs`).
Proposta na Fábrica: em `path_matches`, `if candidate == rule: return True` antes do glob, com teste.

Também: `npm run e2e` não compila; rode `npm run build` antes, senão o teste novo falha contra o build antigo.
