---
id: T-20261226-link-de-download
title: "Link de download não é reescrito pela barra de filtro"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 15
agent: any
parent: (none)  # FEATURE-altitude PRD/SDD this task decomposes from (path or url); the task DISTILLS it, never embeds it
depends_on: []
supersedes: (none)  # explicit replanning only; downstream dependencies are never rewritten automatically

touches_paths:
  - src/components/FactoryNoTopo.tsx
creates_paths: []
source_note: "(none)"
created: 2026-12-26T10:24:19Z
tags: []
owner: (none)
priority: P1
severity: bugfix  # cosmetic | refactor | feature | bugfix | security | financial-critical
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: any  # OPEN STRING naming the executor. L must use a backend listed in TASKSPEC_LONG_HORIZON_BACKENDS.
signed_off: false  # flipped true by safe-to-delegate.sh — the autonomy contract; nothing runs unattended without it
signed_off_by: (none)  # who/what signed off (e.g. luan, safe-to-delegate.sh)
signed_off_at: (none)  # ISO-8601 timestamp of sign-off
accepted: false  # flipped true by accept-task.sh AFTER execution — closes the loop (evals re-run from clean checkout + blast-radius + envelope)
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

titulo: "Baixar imagem e apresentação funcionam com factory escolhida"
tests: 
  na: "teste do supervisor, commitado antes do bind"
---

Papel: worker Nina | especialista-telas.

# Link de download não é reescrito pela barra de filtro

## Pedido do dono
link com download, blob: ou de outra origem não se toca.

## Behavior
- **B-1** — Com factory escolhida, o clique num link com o atributo `download` não muda o `href` e o arquivo baixa [pedido: "link com download"]
- **B-2** — Link `blob:` não muda [pedido: "blob:"]
- **B-3** — Link de outra origem continua intocado, como já é [pedido: "de outra origem não se toca"]

## Context
`src/components/FactoryNoTopo.tsx`, a função `completa` do `useEffect` que completa o endereço no clique. A origem de um `blob:` é a do site, então a guarda de origem não basta. Conserto: acrescentar na mesma guarda `a.hasAttribute("download") || a.protocol === "blob:"`. O teste `tests/e2e/link-de-download.spec.ts` já está no repositório e não se edita.

## Goal
"Baixar imagem" e a apresentação da Tokenomics baixam com factory escolhida.

## Bordas
- entrada: link blob: com download (tests/e2e/link-de-download.spec.ts, eval_1)
- legado: link de tela continua completado (tests/e2e/filtro-barra.spec.ts, eval_1)
- colisao: n/a — não há estado novo
- tempo: n/a — sem datas
- falha: n/a — só uma condição no clique
- real: n/a — conferido na prévia depois de no ar, sem teste automático

## Success Criteria

```bash
# eval_1: tipos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/link-de-download.spec.ts && npm run typecheck
}

# eval_2: o download e o link de tela da barra, no navegador
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && npm run build && LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/link-de-download.spec.ts tests/e2e/filtro-barra.spec.ts -g "LD-1|FB-4"
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 30
  - id: eval_2
    description: "o link de download fica como veio e baixa; o link de tela segue completado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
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
- supervisor: Teo | agentspec:python:code-reviewer
- worker: Nina | especialista-telas

## Rollback Plan

Reverter o arquivo da folha.

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes

## Do-Not-Touch
- tests/

## Open Questions
(none)
