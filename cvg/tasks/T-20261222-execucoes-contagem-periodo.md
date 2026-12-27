---
id: T-20261222-execucoes-contagem-periodo
title: "Contagem de Execuções no período"
titulo: "Igualar contagem de Execuções na aba e na lista"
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
  - src/components/Caminho.tsx
  - src/app/api/caminho/route.ts
  - src/server/recorte.ts
creates_paths: []
source_note: "F18a execucoes-contagem-periodo"
created: 2026-12-26T22:50:26Z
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
accepted_at: 2026-12-26T23:01:13Z
evidence_refs: []

tests:
  na: "provas do supervisor já commitadas antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T22:52:32Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d058bbc17d0afb26bca0d1291fb4232970ae11e93ef6f6cb468cec230e3fdd9e
accepted_tier: 1
accepted_attempt_id: 398ffbc9-26f2-43d6-af72-5b03705c2049
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d058bbc17d0afb26bca0d1291fb4232970ae11e93ef6f6cb468cec230e3fdd9e
acceptance_record_digest: sha256:cc522d3462142f3bc58b53a3bee67beff008707ffd0d85f76778094a616280b3
---
Papel: worker Hugo | especialista-dados-ts.

## Pedido do dono
> número que não bate entre duas telas é defeito à vista

## Context

A navegação conta todas as execuções da factory. A lista usa também a janela temporal. A prova de unidade na base registrou três na aba e duas na lista para Dia, com nove casos preservados.

## Goal

Igualar a contagem de Execuções na navegação à da lista para a factory e o período selecionados.

## Behavior

- **B-1** [pedido: "número que não bate entre duas telas é defeito à vista"] Ao abrir Execuções pela navegação, o total exibido na aba corresponde ao total da lista para a factory e a Semana inicial. LR-6 verificou 27 na aba e 24 na lista.
- **B-2** [pedido: "número que não bate entre duas telas é defeito à vista"] Ao selecionar um período, a aba usa o mesmo recorte temporal da lista. Com relógio fixado, a Semana inclui três execuções fictícias e o Dia inclui duas, pois 22/12 às 00:10Z é 21/12 às 21:10 em São Paulo.
- **B-3** [pedido: "número que não bate entre duas telas é defeito à vista"] A API mantém a contagem histórica de Execuções quando um cliente omite o período. As contagens de Traces e Tarefas continuam com a semântica atual.

## Bordas

- entrada: período declarado na URL e Semana inicial (eval_1 e eval_2).
- legado: CD-10 conserva a contagem sem período (eval_1).
- colisao: a factory selecionada filtra a mesma população (eval_2).
- tempo: janela relativa de Dia e Semana com relógio fixado (eval_1).
- falha: preservar o tratamento de parâmetros e alvos ausentes (eval_1).
- real: n/a — os testes usam dados fictícios nas rotas reais.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/caminho-dados.spec.ts --maxWorkers=2 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/listas-no-recorte.spec.ts -g 'LR-6:' --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Contagens em Dia, Semana e sem parâmetro
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: Contagem e navegação na lista real
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
eval_1 && eval_2
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Hugo | especialista-dados-ts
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
