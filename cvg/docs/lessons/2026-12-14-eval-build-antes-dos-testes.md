# Eval com build depois dos testes falha em checkout limpo

- Evidência: T-20261214-spans-f2, `cvg loop` STALLED com `Could not find a production build` em tests/integration; no worktree de quem escreveu o spec havia `.next` velho.
- Regra: no eval, `npm run build` vem antes de `npm test` e do e2e.
