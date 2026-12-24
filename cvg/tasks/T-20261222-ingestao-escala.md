---
id: T-20261222-ingestao-escala
title: "Ingestão: passos sem counter() e títulos na escala"
titulo: "Ingestão: escala"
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
  - src/components/fontes.css
creates_paths: []
source_note: "F18a ingestao-escala"
created: 2026-12-24T10:49:56Z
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
accepted_at: 2026-12-24T11:07:55Z
evidence_refs: []

tests:
  na: "testes que já existem: totais (E-LABEL) e controles-tipografia (CT-4)"
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T10:55:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6a5503c785bedb31699873db43b8a94ff0270ecb45139a18a3c032feaa40b9e0
accepted_tier: 1
accepted_attempt_id: 9c9988cc-f356-49ba-a654-48cbd2a0ee1c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6a5503c785bedb31699873db43b8a94ff0270ecb45139a18a3c032feaa40b9e0
acceptance_record_digest: sha256:46e30212a4d1125716f6e8b333a64a227d604af1558acdc29f4789840147cede
---
Papel: worker Nina | especialista-telas.

# Ingestão: passos numerados sem counter() de CSS e títulos de bloco na escala do painel

## Pedido do dono
"faça uma nova versão que seja clara em comunicar o que está apresentado ali" (23/12).

## Behavior
- **B-1** — Nenhum elemento da página usa `counter()` ou `counters()` em `content`: o painel proíbe número escondido em CSS. Os cinco passos continuam numerados pela lista nativa (`ol`), no mesmo lugar e sem mudar a altura da linha [pedido: "clara em comunicar o que está apresentado ali"]
- **B-2** — O título de bloco (`h2`) da página é 14 px, peso 500, `var(--color-muted)`, como nos outros cartões do painel [pedido: "clara em comunicar o que está apresentado ali"]

## Onde mexer
`src/components/fontes.css`, só: a regra `.fontes-coluna h2` (e qualquer outra `h2` da página) passa a `font-size: 14px; line-height: 16px; font-weight: 500`; em `.fontes-no`, `.fontes-no li` e `.fontes-no li::before` saem `counter-reset`, `counter-increment` e o `::before` inteiro; o `li` vira `display: list-item` com `list-style: decimal inside` (o `ol` pode ter `list-style` próprio se algum reset o tira). Não use `attr()` nem texto escrito para o número. Não mexa em TSX.

## Context
Os testes que cobram isto já existem e estão vermelhos na base: `tests/e2e/totais.spec.ts` (E-LABEL: "counter em li") e `tests/e2e/controles-tipografia.spec.ts` (CT-4: "h2 13/600"). A tela tem de continuar cabendo em 1272 × 649 (`tests/e2e/fontes-cabe.spec.ts`).

## Goal
A página da Ingestão segue as duas regras visuais do painel.

## Bordas
- entrada: n/a — só CSS
- legado: n/a — só CSS
- colisao: n/a — classes exclusivas desta página
- tempo: n/a — sem tempo
- falha: n/a — só CSS
- real: 1272 × 649 nos dois temas e três idiomas (tests/e2e/fontes-cabe.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: nada de counter() no CSS da página
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  ! grep -nE "counters?\(" src/components/fontes.css
}
# eval_2: as duas regras e o ajuste à janela
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  flock /tmp/agent-observatory-e2e.lock npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/totais.spec.ts tests/e2e/controles-tipografia.spec.ts tests/e2e/fontes-cabe.spec.ts -g "E-LABEL|CT-4|A-3" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "sem counter() no CSS"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 5
  - id: eval_2
    description: "E-LABEL, CT-4 e A-3 verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 30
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
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
