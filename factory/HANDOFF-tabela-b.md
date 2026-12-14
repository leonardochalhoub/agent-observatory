# tabela-b: handoff (folha T-20261214-tabela-b, S, tipo B, Haiku 5.5 high)

Base: `origin/painel-v1` 4d7394f. Branch `leaf-tabela-b`.

## Escopo
- `src/components/Tabela.tsx`: cabeçalho com botão de ordenação (`aria-sort`), `proximaOrdem` (none → asc → desc → none; coluna nova começa em asc), linhas focáveis (`tabIndex=0`), números com `Num` (procedência, "ver a fonte") e `data-field` com os nomes do cartão (`input`, `output`, `cache_write`, `cache_read`, `total`, `usd`, `inicio`, `fim`, `duracao`), coluna "Total de tokens".
- `tests/unit/tabela-b.spec.ts`: tabela de casos (texto, número, data, duração, ausente, mais de 30, juiz, 1 agente, aria-sort).
- `tests/e2e/tabela-b.spec.ts`: foco por teclado e "ver a fonte" na aba Tabela.

## Fora desta folha (decisão registrada)
- `contexto` e `temperatura` ficam como texto. Não há regra de procedência no servidor para eles (`FIELD_RULES` não tem; `RULE` do e2e de procedência também não). Folha própria.
- Enter em linha: sem ação de abrir detalhe; o painel `detail` ainda não existe no `painel-v1` (folha detalhe-b).
- Cartão (`AgentCard.tsx`) e FinOps: não tocar.

## Testes e2e de tab-tabela (estado esperado)
Os que dependem de `detail`, `agent-card`, `detail-tab-*` ou `node-own-usd` continuam vermelhos nesta folha: layout, idioma, procedencia, sem-dado, hostil, vazamento, totais, linha-r1. Só a conferência limpa diz quais viram verdes.
