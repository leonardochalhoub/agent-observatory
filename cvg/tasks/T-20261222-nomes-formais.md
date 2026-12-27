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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T00:17:27Z
evidence_refs: []

tests:
  paths:
    - tests/unit/nomes-formais.spec.ts
signed_off: true
signed_off_by: supervisor:nomes-formais
signed_off_at: 2026-12-27T00:04:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7f87c339f936df4ac99198e539d91b741b2a6684dec1e5d82c3d3e9fc8515eb9
accepted_tier: 1
accepted_attempt_id: 3a623408-ddc8-46a6-a629-93910e03dadb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7f87c339f936df4ac99198e539d91b741b2a6684dec1e5d82c3d3e9fc8515eb9
acceptance_record_digest: sha256:4491018eecfc42adb896bad5a3009217b63f19bc17509fe6855ce01c14e71ac2
---
Papel: worker Registro | especialista-dados-ts.

## Pedido do dono
P1: "Toda tarefa tem um nome formal; títulos de épicos e histórias em tom profissional e executivo. Em Kanbans e listas, o nome começa com a sigla do Agile (ex.: EP-27, OBS-232, OBS-257)."
P2: "Encerre e aplique os nomes"
P3: "Se o título mudou no Orca depois da aprovação, o painel DEVE mostrar o título do Orca."
P4: "Sem nome formal, ou com a linha do registro estragada, o painel DEVE mostrar o título do Orca, como hoje."
P5: "A execução que repete o título da tarefa DEVE mostrar o mesmo nome formal, e a que tem título próprio NÃO DEVE mudar."
P6: "O título no Orca NÃO DEVE mudar."

## Behavior
- **B-1** — Dado história com nome formal e título Orca igual ao campo `de`, quando `itemDoOrca` processa a história, então o título do item e o título de despacho que repete o original são o nome formal [pedido: "Toda tarefa tem um nome formal; títulos de épicos e histórias em tom profissional e executivo. Em Kanbans e listas, o nome começa com a sigla do Agile (ex.: EP-27, OBS-232, OBS-257)."]
- **B-2** — Dado título do Orca diferente do campo `de`, quando a tarefa é lida, então o título do Orca fica visível [pedido: "Se o título mudou no Orca depois da aprovação, o painel DEVE mostrar o título do Orca."]
- **B-3** — Dado registro ausente ou formal ilegível, quando a tarefa é lida, então o título original aparece e a linha ilegível conta em avisos [pedido: "Sem nome formal, ou com a linha do registro estragada, o painel DEVE mostrar o título do Orca, como hoje."]
- **B-4** — Dado despacho com título próprio, quando é lido, então esse título não muda; despacho repetindo título da tarefa recebe o nome formal [pedido: "A execução que repete o título da tarefa DEVE mostrar o mesmo nome formal, e a que tem título próprio NÃO DEVE mudar."]
- **B-5** — Dado qualquer item do Orca, quando passa pela transformação, então nenhum dado do Orca é escrito [pedido: "O título no Orca NÃO DEVE mudar."]
- **B-6** — Dado linhas formais sucessivas, quando `lerRegistro` aplica a última válida, então ela prevalece e `nome: null` desfaz sem `de` [pedido: "Encerre e aplique os nomes"]

## Context
O adaptador transforma `title` ao construir OrcaItem; o registro é lido uma vez por página e o mapa passa direto a `itemDoOrca`, nunca se relê o registro dentro do item. `HistoriaEscrita.nome` é opcional para manter o formato anterior. Uma mesma regra de igualdade compara, de modo independente, `title` do item e o `title` de cada despacho com `de`, normalizando espaços. Nome formal estragado produz fallback ao título Orca e aviso, preservando épico e pontos anteriores.

## Goal
Usar o nome formal aprovado quando título e origem coincidem, com fallback seguro ao título atual do Orca.

## Comportamentos
- **B-1** [pedido: "Toda tarefa tem um nome formal; títulos de épicos e histórias em tom profissional e executivo. Em Kanbans e listas, o nome começa com a sigla do Agile (ex.: EP-27, OBS-232, OBS-257)."]: o nome formal registrado substitui o título correspondente do item nas leituras leve e completa (eval_1).
- **B-2** [pedido: "Se o título mudou no Orca depois da aprovação, o painel DEVE mostrar o título do Orca."]: título divergente conserva o título do Orca, com comparação que normaliza espaços (eval_1).
- **B-3** [pedido: "Sem nome formal, ou com a linha do registro estragada, o painel DEVE mostrar o título do Orca, como hoje."]: ausência ou linha formal ilegível mantém fallback ao Orca e contabiliza aviso (eval_1).
- **B-4** [pedido: "A execução que repete o título da tarefa DEVE mostrar o mesmo nome formal, e a que tem título próprio NÃO DEVE mudar."]: despacho correspondente recebe o formal; despacho com título próprio fica intacto (eval_1).
- **B-5** [pedido: "O título no Orca NÃO DEVE mudar."]: adaptação ocorre somente na leitura e mantém os dados do Orca (eval_1).
- **B-6** [pedido: "Encerre e aplique os nomes"]: última linha formal válida prevalece e nome null desfaz sem exigir de (eval_1).

## Bordas
- entrada: registro ausente, válido e atualizado depois da leitura (eval_1, tests/unit/nomes-formais.spec.ts)
- legado: n/a — não há migração nem mudança de esquema
- colisao: nome vazio, repetido e título igual após normalizar espaços (eval_1, tests/unit/nomes-formais.spec.ts)
- tempo: n/a — sem cálculos de data, hora ou janela
- falha: JSON malformado, nome vazio ou `de` ausente/inválido mantém fallback e registra aviso (eval_1, tests/unit/nomes-formais.spec.ts)
- real: n/a — provas usam registro e Orca inventados, sem acessar dados reais

## Do Not Touch
- `tests/unit/agile-registro.spec.ts`
- `tests/unit/tarefas-do-orca.spec.ts`
- `tests/e2e`
- registro Agile real

## Success Criteria

```bash
# eval_1: tipos e os três testes unitários exigidos
eval_1() {
   cd "$(git rev-parse --show-toplevel)" || return
   npm run typecheck || return
   npx vitest run tests/unit/nomes-formais.spec.ts tests/unit/agile-registro.spec.ts tests/unit/tarefas-do-orca.spec.ts
 }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "registro e títulos formais passam nos tipos e três testes unitários"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: nomes-formais | agentspec:architect:genai-architect
- worker: Registro | especialista-dados-ts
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
