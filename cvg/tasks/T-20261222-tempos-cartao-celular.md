---
id: T-20261222-tempos-cartao-c2
title: "Three agent times card: large values on mobile"
titulo: "Cartão de três tempos: números grandes no celular"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/i18n/tempos.json
  - tests/e2e/dashboard-tres-tempos.spec.ts
creates_paths: []
source_note: "Pedido da supervisora Marina; folha tempos-cartao-celular"
created: 2026-12-27T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: false
tests:
  paths:
    - tests/e2e/dashboard-tres-tempos.spec.ts
---
Papel: worker Clara | especialista-telas.

# Cartão de três tempos: números grandes no celular

## Pedido do dono
O cartão deve mostrar os tempos de agentes e conversas com os totais fechando, inclusive em celular estreito e com números grandes. Tempo sem vínculo deve ter tratamento explícito no global e no filtro de factory.

## Behavior
- **B-1** — Em 390 px, pt/es/en, 1.060, 2.503 e 12.345 h e o rótulo “conversas” cabem sem corte, quebra indesejada ou rolagem lateral. O tempo aberto e o detalhe sem vínculo exibem 2.503 h. Prova: TD-C2-1.
- **B-2** — Global: agentes + conversas = total; sem vínculo é detalhe de conversas e não aumenta o total. Prova: TD-C2-1.
- **B-3** — Filtrando `fa-loja`: agentes 1.060 + conversas vinculadas 8.782 = total 9.842; sem vínculo 2.503 aparece nomeado fora da soma. Prova: TD-C2-1.
- **B-4** — Em desktop 1272 × 649, a faixa mede 82 px e a página cabe sem rolagem vertical ou lateral. Prova: TD-C2-1.

## Bordas
- Viewports: 390 px em pt/es/en; desktop 1272 × 649.
- Dados: cena sintética, valores localizados; agentes 1060, conversas 11285, total 12345, sem vínculo 2503; em `fa-loja`, conversas vinculadas 8782, total 9842 e sem vínculo 2503 fora da soma.
- Legado: preservar os casos já existentes em `dashboard-tres-tempos.spec.ts`.
- Escopo de produto: `TempoDosAgentes.tsx`, `dashboard.css`, `tempos.json`.

## Papéis
- supervisora: Marina
- worker: Clara | especialista-telas
- implementação: laço Factory
- juiz: (a designar)
