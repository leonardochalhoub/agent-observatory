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
creates_paths:
  - tests/unit/nomes-formais.spec.ts
source_note: "F18a nomes-formais"
created: 2026-12-26T23:48:54Z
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

## Pedido
Aplicar os nomes formais aprovados às tarefas e despachos do Orca quando o título corresponde ao título registrado, preservando o título atual quando divergir. O contrato implementa a parte nomes-formais da tarefa 362.

## Comportamentos
- **B-1** [pedido: "Toda tarefa tem um nome formal; títulos de épicos e histórias em tom profissional e executivo. Em Kanbans e listas, o nome começa com a sigla do Agile"]: com nome formal válido no registro e título correspondente, as leituras leve e completa expõem o nome formal.
- **B-2** [pedido: "Se o título mudou no Orca depois da aprovação, o painel DEVE mostrar o título do Orca"]: título divergente mantém texto do Orca; espaços repetidos são normalizados apenas para comparação.
- **B-3** [pedido: "Sem nome formal, ou com a linha do registro estragada, o painel DEVE mostrar o título do Orca"]: ausência, nome vazio, de ausente/inválido ou linha formal ilegível preserva fallback ao título do Orca e registra aviso; linha formal inválida não altera épico nem pontos.
- **B-4** [pedido: "A execução que repete o título da tarefa DEVE mostrar o mesmo nome formal, e a que tem título próprio NÃO DEVE mudar"]: despachos cujo título corresponde ao título de origem recebem nome formal; título próprio fica como está.
- **B-5** [pedido: "O título no Orca NÃO DEVE mudar"]: a transformação ocorre somente na leitura do painel e não altera dados do Orca.
- **B-6** [pedido: "Vale a última linha. nome: null desfaz"]: última linha formal válida prevalece; null desfaz sem exigir `de`.

## Bordas
- **Entrada:** registro ausente, válido, atualizado após leitura, inválido; título do item e de cada despacho.
- **Limites:** número de história inteiro positivo; nome e origem não vazios após trim; normalização de espaços na comparação.
- **Estado:** última linha prevalece; linha inválida não modifica épico/pontos anteriores; null desfaz.
- **Falhas:** JSON ruim, nome vazio, `de` ausente ou inválido contabilizados em avisos, com fallback ao Orca.
- **Compatibilidade:** leitura leve/completa compartilham itemDoOrca; campos existentes e título do Orca permanecem inalterados.
- **Desempenho:** registro lido uma vez por página e mapa passado diretamente a cada item.

## Do Not Touch
- `src/server/adapters/orca.ts`
- `src/server/agile/registro.ts`
- `tests/unit/agile-registro.spec.ts`
- `tests/unit/tarefas-do-orca.spec.ts`
- `tests/e2e`
- registros reais em `~/.local/share/factory/agile`

## eval_1
```bash
npm run typecheck && npx vitest run tests/unit/nomes-formais.spec.ts tests/unit/agile-registro.spec.ts tests/unit/tarefas-do-orca.spec.ts
```

## eval_2
Sem eval de navegador. Não há mudança de desenho, cor, posição, texto de tela ou layout.

## Papéis
- supervisor: Codex | agentspec:architect:genai-architect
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
