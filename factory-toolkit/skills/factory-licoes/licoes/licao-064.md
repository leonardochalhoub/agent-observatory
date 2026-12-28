# Lição didática 064

- `cvg tasks new` deixa comentários `# ...` inline no frontmatter; `execution_backend: any # OPEN STRING...` derruba o handoff (`HANDOFF=REFUSED backend 'any' conflicts`). Tire os comentários antes do `gate --stamp`.
- O aceite roda no branch `task/<slug>`: do branch do supervisor (`spec/<slug>`) o checkout limpo não tem o código e o eval falha. Mude de branch antes (e omita `--base`).
- Worktree tem `.git` como arquivo-ponteiro: `rm -rf <worktree>/.git` o apaga; recrie com `gitdir: <repo>/.git/worktrees/<nome>`.
- Depois de cada merge na fábrica o preflight recusa até `git -C <clone isolado> checkout --detach origin/main`.
- `conferencia.py` sai vazio quando o spec só toca `src/server`: rode as áreas por regex no Playwright.
- Fábrica de uma folha de fábrica (`exemplo-registro`): o `fim` grava `supervisor_sessao` e `executores` só com o `folha.py` já novo; o loop que a própria folha rodou usou o antigo e saiu com `executores: []`.
- **Folha que remove tipos de nó sem perder dados** deve ser dividida por tipo de nó quando o escopo não cabe em uma folha pequena.

