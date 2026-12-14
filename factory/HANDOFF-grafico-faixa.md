# Passagem: grafico-faixa-r (estacionada, 2026-12-14)

- Trabalho: branch `leaf-grafico-faixa-r-c2` (no origin), spec `cvg/tasks/T-20261214-grafico-faixa-r-c2.md`, bind `ca83320`. Sem merge.
- Verde no loop: GI-1 a GI-6, F6, divisa/bordas do clique, toque, ano e hora no rótulo. Executor `claude-sonnet-5-5`, medium.
- Aberto (juiz codex): o Total de tokens soma só as séries com valor. Com Entrada 100, Saída nula e cache 0 mostra `Total: 100`, sem dizer que é parcial. No dado real isso aparece sempre que uma fonte não registra uma categoria (ex.: sem escrita de cache).
- Correção proposta: `Total: 100 parcial (1 sem dado)`, o mesmo texto que o custo usa, com um teste (misto e zero+nulo).
- Spec a ajustar junto: B-9 diz `DD/MM`; o balde de hora mostra `DD/MM HHh`.
- Pendente depois do merge: prévia :4400, conferência no Edge e e2e completo (base 72 passando, 21 falhando).
