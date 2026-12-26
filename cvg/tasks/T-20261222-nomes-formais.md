---
id: T-20261222-nomes-formais
title: "Nomes formais das histórias no Orca"
titulo: "Nomes formais"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/adapters/orca.ts
  - src/server/agile/registro.ts
  - tests/unit/agile-registro.spec.ts
  - tests/unit/tarefas-do-orca.spec.ts
creates_paths:
  - tests/unit/nomes-formais.spec.ts
source_note: "F18a nomes-formais"
created: 2026-12-26T23:49:41Z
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
    - tests/unit/nomes-formais.spec.ts
    - tests/unit/agile-registro.spec.ts
    - tests/unit/tarefas-do-orca.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker nomes-formais | especialista-dados-ts.

## Pedido do dono
P1: "Toda tarefa tem um nome formal; títulos de épicos e histórias em tom profissional e executivo. Em Kanbans e listas, o nome começa com a sigla do Agile (ex.: EP-27, OBS-232, OBS-257)."
P2: "Encerre e aplique os nomes"

## Comportamentos
- **B-1** [pedido: "Toda tarefa tem um nome formal; títulos de épicos e histórias em tom profissional e executivo. Em Kanbans e listas, o nome começa com a sigla do Agile (ex.: EP-27, OBS-232, OBS-257)."]: o nome formal registrado aparece no título da tarefa Orca quando corresponde. (eval_1, tests/unit/nomes-formais.spec.ts)
- **B-2** [pedido: "Se o título mudou no Orca depois da aprovação, o painel DEVE mostrar o título do Orca"]: título divergente conserva o título do Orca; a comparação normaliza espaços. (eval_1, tests/unit/nomes-formais.spec.ts)
- **B-3** [pedido: "Sem nome formal, ou com a linha do registro estragada, o painel DEVE mostrar o título do Orca"]: fallback ao Orca e aviso para linha formal malformada. (eval_1, tests/unit/nomes-formais.spec.ts)
- **B-4** [pedido: "A execução que repete o título da tarefa DEVE mostrar o mesmo nome formal, e a que tem título próprio NÃO DEVE mudar"]: despachos repetidos recebem o nome formal e títulos próprios ficam intactos. (eval_1, tests/unit/nomes-formais.spec.ts)
- **B-5** [pedido: "O título no Orca NÃO DEVE mudar"]: transformação somente na leitura. (eval_1, tests/unit/tarefas-do-orca.spec.ts)
- **B-6** [pedido: "P2: Encerre e aplique os nomes"]: última linha válida prevalece e null desfaz sem de. (eval_1, tests/unit/nomes-formais.spec.ts)

## Bordas
- entrada: registro ausente, válido e atualizado depois da leitura (eval_1, tests/unit/nomes-formais.spec.ts)
- legado: n/a — não há migração nem mudança de esquema
- colisao: nome vazio, repetido e título igual após normalizar espaços (eval_1, tests/unit/nomes-formais.spec.ts)
- tempo: n/a — sem cálculos de data, hora ou janela
- falha: JSON malformado, nome vazio ou `de` ausente/inválido mantém fallback e registra aviso (eval_1, tests/unit/nomes-formais.spec.ts)
- real: n/a — provas usam registro e Orca inventados, sem acesso a dados reais

## Do Not Touch
- `src/server/adapters/orca.ts`
- `src/server/agile/registro.ts`
- `tests/unit/agile-registro.spec.ts`
- `tests/unit/tarefas-do-orca.spec.ts`
- `tests/e2e`
- registro Agile real

## eval_1
```bash
npm run typecheck && npx vitest run tests/unit/nomes-formais.spec.ts tests/unit/agile-registro.spec.ts tests/unit/tarefas-do-orca.spec.ts
```

## eval_2
n/a — sem navegador: a mudança não altera tela, desenho, cor, posição ou texto visual.

## Papéis
- supervisor: Bruno | agentspec:architect:genai-architect
- worker: nomes-formais | especialista-dados-ts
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
