---
id: T-20261222-tempos-cartao-celular
title: "Números grandes no cartão de três tempos"
titulo: "tempos-cartao-celular"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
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
source_note: "F18a tempos-cartao-celular"
created: 2026-12-27T11:38:44Z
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
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/dashboard-tres-tempos.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Clara | especialista-telas.

# Números grandes no cartão de três tempos

## Pedido do dono
"Em 390 px, em português, espanhol e inglês, 1.060, 2.503 e 12.345 com h não podem quebrar, nem a palavra conversas, sem overflow lateral. Prove agentes + conversas = total exibido tanto global quanto filtrado; global sem vínculo é detalhe dentro de conversas, filtro deixa sem vínculo nomeado fora da soma. Desktop 1272 × 649, 82 px e página cabe. Use cena sintética com números prontos: agentes 1060 e conversas 11285 total 12345, das quais 2503 sem vínculo; na factory agentes 1060 e conversas vinculadas 8782 total 9842 e sem vínculo 2503 fora da soma. Use o formato de payload da base, com valores localizados." 

## Behavior
- **B-1** — Em 390 px PT/ES/EN, números e unidade h ficam em uma linha cada, palavra de conversas sem quebra, sem overflow lateral. Prova TD-C2-1.
- **B-2** — Global: agentes 1.060 + conversas 11.285 = total 12.345; sem vínculo 2.503 é detalhe descendente de conversas, não parcela adicional. Aberto é 2.503 h. Prova TD-C2-1.
- **B-3** — Em `?factory=fa-loja&periodo=semana`, agentes 1.060 + conversas vinculadas 8.782 = total 9.842; sem vínculo 2.503 está nomeado fora do grupo de parcelas. Prova TD-C2-1.
- **B-4** — Em 1272 × 649 a faixa tem 82 px e a página cabe em ambos eixos. Prova TD-C2-1.

## Bordas
- entrada: 390 px em pt/es/en; leitura de horas, unidade e nomes via `Range.getClientRects` (TD-C2-1).
- legado: manter TD-1 a TD-7 e casos anteriores; detalhe sem vínculo global é filho de conversas (eval_2).
- colisão: global detalhe sem vínculo dentro de conversas e fora do grupo de parcelas no filtro (eval_2).
- tempo: valores localizados 1060, 11285, 2503, 12345 e 8782/9842; desktop 1272 × 649 (eval_2).
- falha: a cena usa formato do payload da base, aberto separado em 2503 h (eval_2).
- real: dados sintéticos; nenhum dado real de usuário (eval_2).

## Papéis
- supervisora: Marina | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
