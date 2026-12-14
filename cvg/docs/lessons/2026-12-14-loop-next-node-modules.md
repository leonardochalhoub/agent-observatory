# cvg loop STALLED em projeto Next: worktree sem node_modules

Evidência (folha grafo-abertura): eval_1 falhou em 4s nas 2 tentativas; o mesmo código passou no projeto.
`next build` num worktree com `node_modules` só na pasta acima (link do TMPDIR do `folha.py fundo`):
"Could not find the Next.js package". `tsc` passa, o Turbopack não.

Proposta: em projeto Next, o eval começa com `[ -d node_modules ] || npm ci --prefer-offline`.

Também: estado de hover no componente recriava os nós do React Flow e o detalhe sumia (1 em ~8, só sob carga).
Teste de hover/foco roda com `--repeat-each` antes do juiz.
