# cartao-c estacionada no teto (c2: 46 min de 45,6). Não mergeada.

Branch `cartao-c` (de painel-v1 8a10bc1): código completo e testes (`tests/e2e/cartao-c.spec.ts` 3/3), juiz Codex `UPHELD` no diff
(commit ab92612; o código não mudou depois). Falta só `ACCEPTED=1`.

- O que faz: `node-subtree-usd` com fonte no nó; coluna `card-subtree` "Com os filhos" ao lado de `card-own` (cartão de 400px);
  folha e juiz sem a coluna; `subtreeRuns` na árvore.
- E2E completo do branch: 79 ok, 17 falham; painel-v1: 72 ok, 21. Nenhuma falha nova; passam E-CARD-2 (2) e E-TIME (2).
- Paradas: c1, espera com `pgrep -f` que casava consigo e spec assinado duas vezes (build depois do teste);
  c2, aceite `BLAST_RADIUS`: recibo do loop ficou sob o commit da correção e o teste do achado fora de `touches_paths`.

## Próximo (ciclo novo, XS)
Spec com `tests/e2e/cartao-c.spec.ts` em `touches_paths`; `preflight` antes do `gate --stamp`; partir deste branch e aceitar.

## Fatia própria
- cartão no nó compacto do juiz: hoje só `judge-detail`; trocar pelo cartão sem repetir o valor (mexe em juiz-tela).
- Subárvore com mais de 1000 agentes: `/api/provenance` recusa a lista de ids (não testado, limite da rota).
