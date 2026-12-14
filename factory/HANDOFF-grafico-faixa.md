# Passagem: grafico-faixa-r2 (aceita, 2026-12-14)

- Feito: `T-20261214-grafico-faixa-r2`, tooltip da FinOps pela tabela fechada de estados (TB-1 a TB-7). Juiz codex `UPHELD`, aceite Tier 1. Substitui a `grafico-faixa-r-c2` estacionada.
- Fora da folha: soma de só parte das chamadas sem uma categoria não é marcada como parcial (a API não conta chamadas sem categoria).
- O adaptador Codex grava escrita de cache como 0 (`cache_write_input_tokens`), não como nulo: nos dados reais de hoje não há dia com série nula além dos dias sem execução.
