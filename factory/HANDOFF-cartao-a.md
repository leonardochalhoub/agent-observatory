# cartao-a aceita e mergeada (PR 28, painel-v1 97e35eb)

- 24 min (ciclo 1: 15, parado no limite; c2: 8), estimativa 9,8. vitest 134 ok; e2e 69 ok, 21 falham (telas não construídas).
- Prévia :4400 = painel-v1 (só `src` recopiado por git archive).
- Próxima: cartao-b. Depois cartao-c, detalhe-b (traz o `card-open` que falta ao E-CARD-1).
- Pendente: aplicar na skill fabrica-licoes a proposta de `cvg/docs/lessons/2026-12-14-cartao-estado-unico.md`.
- Ressalvas: custo aparece no nó e no cartão aberto; o título do cartão repete o nome; esforço não é ingerido; juiz compacto não tem o cartão novo.
- `npm test` antes do `npm run build` deu 14 falhas com `.next` velho; depois do build, 134 ok.
