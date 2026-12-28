# Lição didática 057

- **Caminho cercado não entra em `creates_paths`** (`.github/workflows/**`, `**/.env.*`, `**/migrations/**`): o executor reescreve e a liquidação dá `CHECK_PATH_POLICY=FAIL`. O supervisor escreve e commita antes do bind; vai no Do-Not-Touch. Artefato de build (`next-env.d.ts`, `*.tsbuildinfo`) vai no `.gitignore` do fixture.
- **Fixture cercado:** valide o próprio fixture contra o contrato antes do bind. Comentários e dados mínimos precisam satisfazer as regras verificadas pelo catálogo.
- **Nunca `| tail` antes de `&&` num portão**: o preflight falhou escondido e o `cvg bind` rodou assim mesmo.
- **Especialista de usuário no `factory/catalog.yaml` é `origin: global`**; `origin: projeto` exige `definicao:` com arquivo.
- **Teste de caminho inválido:** não use `/proc`, `/sys` nem `/dev`; em alguns ambientes, criação recursiva nesses caminhos pode travar. Use um arquivo comum como pasta-pai para exercitar `ENOTDIR`.
- **Teto de ciclos é gate**: o `preflight` do c3 devolve `ESTACIONAR`; a folha vai para `cvg/tasks/parked/` e as dependentes ficam bloqueadas. Proposta: executor do loop sem Bash não roda o próprio teste, então o supervisor roda cada `*.spec.ts` com `timeout 60` num worktree antes de assinar o contrato de uma folha que cria teste de I/O.
- **Eval do loop sem `timeout`**: um teste que trava prende o loop até o limite duro; proposta de gate, `timeout` no eval do vitest.

