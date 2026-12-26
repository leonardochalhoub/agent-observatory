---
id: T-20261226-relatorios-papel
title: "Não partir os cartões Por modelo e Por projeto entre páginas"
titulo: "Cartões de modelo e projeto inteiros no papel"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261226-relatorios-acabamento]
supersedes: (none)

touches_paths:
  - src/components/relatorio.css
creates_paths: []
source_note: "tarefa 346, defeito visto pelo bot Designer no PDF"
created: 2026-12-26T13:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T12:31:23Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T12:41:48Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off_sig: hmac-sha256-v3:705d1b9b:9e77ca65bfb00684e8be528a440826cf546011946958107d4c97b1f731f1a776
accepted_tier: 1
accepted_attempt_id: c01f73c5-50e4-4a23-90b4-67509c8b604a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9e77ca65bfb00684e8be528a440826cf546011946958107d4c97b1f731f1a776
acceptance_record_digest: sha256:2f2bd79f38cfd97096e5ef06f80bc799e5dabe82928c756c92f76f8f360b6804
---

# Cartões de modelo e projeto inteiros no papel

## Pedido do dono
Revisão 1, item 24 (spec `~/.local/share/factory/specs/346/v1.md`): "O site não tem relatórios numéricos profissionais."

## Behavior
- **B-1** — GIVEN o relatório impresso do FinOps WHEN os cartões "Por modelo", "Por projeto" e "Por factory" chegam ao fim de uma página THEN cada um vai inteiro para uma página, com as barras dentro dele [pedido: "relatórios numéricos profissionais"]

## Context
No PDF, o par "Por modelo | Por projeto" se partiu entre páginas e a barra de "Outros" vazou do cartão. `.barras-par` é grade e os cartões usam `subgrid` (`barras.css`); os três cartões são `.barras-par > .card` (`Barras.tsx`; o de factory também tem `.barras-fabrica`). O caso RF-5 já está escrito (o WORKER não mexe em `tests/`).

## Goal
RF-1 a RF-5 passam, sem mudar a tela.

## Onde mexer
Só `src/components/relatorio.css`, dentro do `@media print`:
```css
  :root .finops .barras-par > .card { break-inside: avoid; }
```
A regra vai nos cartões, não no `.barras-par`: o par inclui "Por factory" em largura total, e prender o bloco todo empurraria os três para a página seguinte. Os dois cartões lado a lado são a mesma fileira da grade e passam juntos.

RF-5 confere o estilo computado, não o PDF. A quebra no PDF real é conferida depois pelo Designer.

## Bordas
- entrada: n/a — nenhum dado novo, só regra de impressão
- legado: o resto do papel segue como está, casos RF-1 a RF-4 (eval_2)
- colisao: os dois cartões lado a lado e o de factory embaixo (eval_2)
- tempo: n/a — nada depende de data
- falha: n/a — sem carga nem gravação
- real: papel em retrato a 688 px (eval_2)

## Success Criteria

```bash
# eval_1: tipos e varredura de src
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/relatorio-finops.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "RF-" tests/e2e/relatorio-finops.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "cartões sem quebra no papel e o resto do relatório como antes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter `src/components/relatorio.css`.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- mexer em `barras.css` ou `Barras.tsx`

## Do-Not-Touch
- `src/server/`, `src/app/`, `tests/`, `package.json`

## Open Questions
(none)
