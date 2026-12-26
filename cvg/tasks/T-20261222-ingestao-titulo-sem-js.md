---
id: T-20261222-ingestao-titulo-sem-js
title: "Mostrar título de Ingestão sem JavaScript"
titulo: "Mostrar título de Ingestão sem JavaScript"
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
  - src/components/Fontes.tsx
  - src/app/ingestao/page.tsx
  - tests/e2e/menu-da-barra.spec.ts
  - tests/e2e/faixa-da-factory.spec.ts
creates_paths: []
source_note: "F18a ingestao-titulo-sem-js"
created: 2026-12-26T19:45:05Z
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
    - tests/e2e/menu-da-barra.spec.ts
    - tests/e2e/faixa-da-factory.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T19:50:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4a0b94b31e5b85512f0d63dfa8d640a7a9a97109b3cabc2b35be9e17fddaa7fa
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
> defeito de tela vira conserto pelo laço

## Context
Conferência da primeira entrega do painel. A prova direcionada registra uma falha na base da conferência.

## Goal
Os comportamentos abaixo passam nas provas direcionadas, com o resultado verificável na prévia.

## Behavior
- **B-1** — Ao abrir Ingestão pelo menu com JavaScript desligado, o título localizado da página aparece no HTML entregue. [pedido: "defeito de tela vira conserto pelo laço"]

## Evidência
Em a3f6f356, BORDA falha chega a /ingestao e aguarda main h1 por 15 s, sem encontrar elemento. Fontes registra o título da faixa em useLayoutEffect, que só roda com hidratação. Renderizar um título único em main para o cenário sem JavaScript, mantendo a faixa e a tradução nos três idiomas quando há hidratação. Não alterar os dados ou os controles de Ingestão.

## Bordas
- entrada: link direto e link do menu levam à mesma página. (eval_2)
- legado: em navegador com JavaScript, conservar o título e o desenho da faixa. (eval_2)
- colisao: um só título exposto ao visitante, sem título duplicado após hidratar. (eval_2)
- tempo: o título sem JavaScript está no HTML inicial. (eval_2)
- falha: o título não depende do carregamento dos dados. (eval_2)
- real: demonstrar na prévia com o painel local (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return
  npx vitest run --maxWorkers=2 tests/unit/fontes-saida.spec.ts 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/menu-da-barra.spec.ts tests/e2e/faixa-da-factory.spec.ts -g 'BORDA falha:|FD-3' --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos e regressão de unidade
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: Prova direcionada de navegador
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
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
