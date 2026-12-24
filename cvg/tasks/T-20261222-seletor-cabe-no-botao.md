---
id: T-20261222-seletor-cabe-no-botao
title: "O texto do seletor cabe dentro do botão a 984"
titulo: "Seletor cabe no botão"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-seletor-sem-corte]
supersedes: (none)

touches_paths:
  - src/app/tarefas/[numero]/tarefa.css
creates_paths: []
source_note: "SPEC_F64 folha seletor-cabe-no-botao (tarefa 264)"
created: 2026-12-24T12:00:00Z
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
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T12:27:06Z
accepted_by: leochalhoub
accepted_at: 2026-12-24T12:47:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:67b268f11fa7708535cde159dbf428c72993fb243ec2a8bd943cfc19002e74d9
accepted_tier: 1
accepted_attempt_id: affc8445-103b-47a3-a16c-64d2a9595ad9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:67b268f11fa7708535cde159dbf428c72993fb243ec2a8bd943cfc19002e74d9
acceptance_record_digest: sha256:08b5fe55cf023bb54da0790f46730a32c0a12ff0db68c5dfc2d1a10c88116e20
---
Papel: worker Gil | especialista-telas; leia a definição dela e atue como tal.

# O texto do seletor cabe dentro do botão a 984

## Pedido do dono
"essas páginas também podem caber numa tela, com o footer" (23/12, 23h48).

Contexto: a 984 × 662, com números largos, sobram 114 px para o botão e o texto "SUPERVISOR 6 de 6 ▾" transborda dele.

## Behavior
- **B-1** — O botão do seletor nunca encolhe nem quebra o texto (`flex: none`, `white-space: nowrap`; o lugar dele é `flex: 1 0 auto`) [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-2** — Abaixo de 1200 px, com seletor na linha: folga de 4 px entre os números, 7 px de preenchimento em cada número e 6 px no botão (folga de 4 dentro dele); entre os números e o botão seguem 8 px, e a página não rola a 984 × 662 [pedido: "essas páginas também podem caber numa tela, com o footer"]

## Onde mexer (arquivo e função)
- `src/app/tarefas/[numero]/tarefa.css`: `.supervisor-lugar`, `.supervisor-botao` (tirar `max-width`) e o bloco `@media (max-width: 1199px)`; os preenchimentos só em `.tarefa-faixa-linha:has(.supervisor-lugar) .tarefa-faixa :is(li:not(.tarefa-tempo), .tarefa-tempo a)`.

## Bordas
- entrada: custo de três dígitos e nome de bot de 32 letras (tests/e2e/um-supervisor.spec.ts, US-16)
- legado: com um supervisor só os números ficam como estão (tests/e2e/tarefa-cabe.spec.ts, CB-1)
- colisao: números e botão na mesma linha, sem encostar (tests/e2e/um-supervisor.spec.ts, US-8)
- tempo: a janela muda de 899 para 900 px (tests/e2e/um-supervisor.spec.ts, US-10)
- falha: janela baixa rola e a caixa não encolhe (tests/e2e/um-supervisor.spec.ts, US-9)
- real: no servidor compilado, es e en saem na língua da tela (tests/e2e/um-supervisor.spec.ts, US-11)

## Context
- A 168 mexe em `Graph.tsx` ao mesmo tempo: não tocar.
- Repositório público: só dados inventados.

## Ciclo anterior

(none)

## Goal
O texto do botão fica sempre dentro do botão, e a página segue cabendo.

## Success Criteria

```bash
# eval_1: tipos e textos (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts
}
# eval_2: telas, compilando antes
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && { npm run build > /tmp/sel2-build.txt 2>&1 || { tail -40 /tmp/sel2-build.txt; git checkout -q -- next-env.d.ts; false; }; } && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/um-supervisor.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-cabe.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e tabelas de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "botão, lista, barra do escolhido, título e as guardas de caber"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 360
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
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
- supervisor: Teresa | agentspec:architect:genai-architect
- worker: Gil | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- cortar o texto do botão com reticências ou `overflow: hidden`

## Do-Not-Touch
- `src/components/SeletorSupervisor.tsx`, `src/components/Graph.tsx`, `src/app/globals.css`, `src/app/tarefas/[numero]/page.tsx`, `src/lib/tarefa.ts`
- `tests/e2e/app.ts`, `tests/e2e/imagem.ts`

## Open Questions
(none)
