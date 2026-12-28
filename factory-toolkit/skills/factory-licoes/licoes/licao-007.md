# Lição didática 007

**Use `folha.py aceite`, que faz o caminho abaixo.** O texto fica para diagnosticar.

`cvg tasks accept` recusa sem recibo do loop, e com o spec em `cvg/tasks/` dá
`HANDOFF_STALE`. Caminho: handoff **antes** de o código entrar, (só com juiz pedido: `cvg verify
--base`), depois `taskspec accept`, com `TASKSPEC_BACKLOG_DIR=cvg/tasks` e
`TASKSPEC_WORKSPACE_ROOT=<raiz do repo>`.

- **O passo que se esquece é passar `--handoff` ao aceite** (contexto de exemplo, <data>): sem
  ele sai `TIER_TOO_LOW` (`HANDOFF_MISSING_OR_LEGACY`), mesmo com o juiz `UPHELD`. Não use
  `--allow-tier2`. Com o código já commitado: worktree no commit assinado, `taskspec handoff <spec>
  --backend claude --out <fora do repo>`, avance até o código, `cvg verify --base <assinado>`,
  `taskspec accept --stamp --handoff <arquivo>`. Nesse worktree use `npm ci`, não link de `node_modules`.

- `taskspec` (assinar, handoff, aceite) regrava `cvg/tasks/_state.yaml`: reverta com
  `git checkout -- cvg/tasks/_state.yaml` antes do `cvg verify`, senão o juiz reprova por escopo
  (contexto de exemplo, <data>).
- `taskspec accept` roda o `Exit Check` de novo e passa de 2 min: rode em background com
  `<id-operacional>` (timeout de 480 s ou mais) e saída em log. Em primeiro plano foi cortado 2x
  (200 s e 230 s) em "Independent evaluation" e a folha estourou o teto já com o juiz `UPHELD`.

