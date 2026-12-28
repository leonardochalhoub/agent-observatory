# Lição didática 024

- `src/app/api/runs/[id]/[passo]/route.ts` era lido como glob e a rota não casava consigo mesma. Declare o
  arquivo exato, nunca a pasta inteira: só `*` e `?` são glob no `path_matches` e no staging do PR. Todo
  comparador de caminho novo segue essa regra e tem teste com `[id]`.

