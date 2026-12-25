---
id: T-20261222-centavo-cliques-formato
title: "Tokenomics: call price comes from format.ts"
titulo: "O preço das chamadas segue a regra de números da aba"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 1
agent: any
parent: (none)
depends_on: [T-20261222-centavo-cliques-c2]
supersedes: (none)

touches_paths:
  - src/components/tokenomics/chamadas.tsx
  - src/components/format.ts
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "spec F96 tokenomics-centavo, parte 2 (pedido do dono em 24/12/2026, spec v2): folha 2 de 2 (tela)"
created: 2026-12-25T04:30:00Z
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
execution_backend: claude
evidence_refs: []
signed_off: true
signed_off_by: supervisor:Vera
signed_off_at: 2026-12-25T06:11:37Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T06:22:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:89033d02a61e7368d1fc3c7bfc3ad9f0ae63c4100bcdc293a889f0a422502dc1
accepted_tier: 1
accepted_attempt_id: 2e411b3d-ae6c-4dc6-b2cb-02bada3a25e1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:89033d02a61e7368d1fc3c7bfc3ad9f0ae63c4100bcdc293a889f0a422502dc1
acceptance_record_digest: sha256:4964cba4e5002ca733783c98881952bd483c4be3b36e34ae6d4e27a7b00edd13
---

## Pedido do dono
- P1 (24/12/2026 18:26, chat do dono): "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular."

## Context
`src/components/tokenomics/chamadas.tsx` formata o preço com `toLocaleString` próprio. A regra da aba (teste TKE-1) exige que número só seja formatado em `src/components/format.ts`.

## Goal
O preço de cada chamada continua igual na tela e passa a ser formatado por uma função de `src/components/format.ts`.

## Behavior
- **B-1** formato único. Mover a formatação do preço (`precoDe`) para uma função exportada em `src/components/format.ts`, sem mudar o texto mostrado ("US$ 0,0500"; abaixo de 0,0001, dois algarismos significativos, ex. "US$ 0,00022"), e usá-la em `chamadas.tsx`. Nenhum `toLocaleString` nem `Intl.NumberFormat` fica em `src/components/tokenomics`. Nada mais muda. [pedido: "números reais in and out"] Prova: eval_1, eval_2.

## Testes
Os testes já existem: `tests/unit/tokenomics-equipe.spec.ts` (TKE-1, vermelho hoje) e `tests/e2e/cliques-primeiro-nivel.spec.ts`.

## Bordas
- entrada: preço nulo segue "sem preço" em `tests/e2e/cliques-primeiro-nivel.spec.ts`.
- legado: n/a — só muda onde a função mora.
- colisao: n/a — função nova, com nome que não existe em format.ts.
- tempo: n/a — sem estado.
- falha: n/a — função pura.
- real: n/a — dados inventados.

## Success Criteria

```bash
# eval_2: a tela das chamadas
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cliques-primeiro-nivel.spec.ts --reporter=line 2>&1 | tail -40
}
# eval_1: tipos e regra de números
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-equipe.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e TKE-1: número só por format.ts"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "tela dos cliques continua verde"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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
- supervisor: Vera | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter o commit (`git revert`): a formatação volta para chamadas.tsx.

## Observability Hooks
(none)

## Anti-Patterns
- mudar o texto mostrado;
- mexer em outra função de format.ts.

## Do-Not-Touch
- src/components/data.ts
- src/components/tokenomics/centavo.tsx
- src/lib/gastos.ts

## Open Questions
(none)
