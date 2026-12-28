# Lição didática 011

- "Não lê segredo real": limpar o ambiente não basta, Next/Vite carregam `.env*`
  do diretório do projeto. Rode o app numa cópia sem `.env*` e teste isso.
- Porta fixa fica abaixo de 32768 (faixa efêmera do Linux); recuse porta ocupada.
- Se a subida ou o navegador falhar, encerre os processos já iniciados.
- `cvg loop` pode passar do tempo de uma chamada: rode com `folha.py fundo`. Um corte depois do `UPHELD` deixa a branch `task/<slug>` pela
  metade e o run seguinte sai `BLOCKED`; remova worktree e branches do próprio
  leaf (`git worktree list`, `git branch --list 'loop/*' 'task/*'`) e rode de novo.
- Banco em uso se copia com o backup do SQLite, nunca com `cp` (<data>).

