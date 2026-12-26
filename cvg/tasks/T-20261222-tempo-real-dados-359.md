---
id: T-20261222-tempo-real-dados-359
title: "Dados e intervalo da arquitetura"
titulo: "início, trabalho, espera, pausas e comparação"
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
  - src/components/RunTabs.tsx
  - src/server/metrics.ts
creates_paths:
  - tests/unit/tempo-real-dados359.spec.ts
source_note: "F18a tempo-real-dados-359"
created: 2026-12-26T17:43:45Z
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
    - tests/unit/tempo-real-dados359.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-26T17:53:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5c7c7d4e84642f248fc0eb18939acd0c4e00556dae7cc022f8693c43a802f7f8
---
Papel: worker dados | task-architect.

# Dados e intervalo

## Bordas
- entrada: turnos sucessivos e sessão ativa; teste sintético tests/unit/tempo-real-dados359.spec.ts (eval_1)
- legado: intervalo de sessão sem eventos de atividade permanece sem cobertura (eval_1)
- colisao: agentes paralelos e novo WORKER paralelo não criam pausa (eval_1)
- tempo: hiato/retomada e limite 7, 8, 19, 20 (eval_1)
- falha: motivo e cobertura ausentes mostram “sem registro” (eval_1)
- real: n/a — dados reais não são usados; cobertura histórica descrita em F1–F3

## Provas sintéticas

- **A-1** Falha na base: turno mais recente usa seu início com duração da sessão inteira; inclui execução ativa e intervalo coerente após correção.
- **A-2** Cobre intervalos paralelos, comando longo, pergunta aberta sem agentes, hiato sem causa, retomada, outro WORKER paralelo, evidência temporal ausente e motivo ausente. Trabalho e espera não excedem o intervalo; agente-horas pode exceder.
- **A-3** Confere igualdade das medidas da aba Desempenho e transições n=7, 8, 19 e 20.

## Pedido do dono
Na página da execução e na imagem exportada, o dono pediu "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"; também "tempo em espera, tempo de processamento/trabalho" e "data do último reinício, com outro i pequeniniho ao lado, com as datas e horários utc-3 dos reinícios". Também pediu "interligando isso com a questão da Perfomance". Exemplo sintético: início 26/12/2026 14:18:47 e duração 13 h 43 min.

## Behavior
- **B-1** — Dado um grupo com mais de um turno, quando a página calcula o cabeçalho, então início é o primeiro registro de trabalho do grupo, fim é do mesmo grupo (ou atualização atual se ativo), e decorrido é a diferença entre eles [pedido: "eu quero saber início real"]
- **B-2** — Dado atividade concorrente e comando longo, quando calcula trabalho, então une intervalos de todos os agentes e inclui chamada–resultado [pedido: "tempo em espera, tempo de processamento/trabalho"]
- **B-3** — Dado hiato coberto entre eventos, quando não há agente ativo, então conta pausa; pergunta aberta indica espera pelo dono, causa ausente indica “sem registro”; sem cobertura temporal suficiente, pausas também ficam “sem registro” [pedido: "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"]
- **B-4** — Dada comparação com Desempenho, quando há 7, 8, 19 ou 20 casos, então omite comparação em 7, mostra mediana+n entre 8–19 e mediana+p90+p99+n a partir de 20 [pedido: "interligando isso com a questão da Perfomance"]

## Context
A exportação PNG captura a mesma arquitetura e metadados renderizados pela UI. O cabeçalho lê `/api/runs/:id/tree`, cujo `runTree` agrega os nós de `totalRuns`; a duração é diferença entre o menor `startedAt` e maior `endedAt` do invólucro da sessão. A fixture com invólucro 17:00–20:00Z e primeiro evento de uso 18:15Z confirma que esse início não é início real de trabalho. Corrigir a origem dos metadados e preservar a desigualdade duração ≤ fim − início. Sessões sem cobertura de atividade não provam atividade contínua.

## Goal
Mostrar extremos e distribuição de tempo coerentes, com ausências de evidência explícitas.

## Bordas
- entrada: turnos sucessivos e sessão ativa; teste sintético tests/unit/tempo-real-dados359.spec.ts (eval_1)
- legado: intervalo de sessão sem eventos de atividade permanece sem cobertura (eval_1)
- colisao: agentes paralelos e novo WORKER paralelo não criam pausa (eval_1)
- tempo: hiato/retomada e limite 7, 8, 19, 20 (eval_1)
- falha: motivo e cobertura ausentes mostram “sem registro” (eval_1)
- real: n/a — dados reais não são usados; cobertura histórica descrita em F1–F3

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "intervalos sintéticos, união, cobertura ausente e limiares de comparação"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [tests/unit/tempo-real-dados359.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Leonardo | agentspec:architect:genai-architect
- worker: dados | task-architect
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
