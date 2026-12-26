---
id: T-20261222-quadro-acabamento-f
title: "Mobile board: one column per screen, roomier header, Vigia on its own line"
titulo: "Quadro no celular: uma coluna por tela e nada sobreposto"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/quadro.css
  - src/components/vigia.css
creates_paths: []
source_note: "tarefa 339; desenho do bot Designer sobre as fotos a 390"
created: 2026-12-26T10:30:00Z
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

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T10:31:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:59edd83cafa193a65d0c3a7eb9b03e067319945bb873dfa7f0bdf71d29e6872d
accepted_by: leochalhoub
accepted_at: 2026-12-26T11:44:44Z
accepted_tier: 1
accepted_attempt_id: ac36a440-9440-42f3-87cd-cbc7716b3850
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:59edd83cafa193a65d0c3a7eb9b03e067319945bb873dfa7f0bdf71d29e6872d
acceptance_record_digest: sha256:f22c86dc450b9b33689b1793e5cf888d1c2292b7540d00103f5da297b0980a22
---

Papel: worker Caio | especialista-telas.

# Quadro no celular: acabamento pelo desenho do Designer

## Pedido do dono
"nota 9 ou mais do bot Designer"; "um acabamento só (colunas vizinhas, cabeçalho, bloco do olho sobreposto)".

## Behavior
- **B-1** — Até 640 px, uma coluna por tela (358 px a 390), sem a vizinha à vista. [pedido: "colunas vizinhas"] Prova: QC-2.
- **B-2** — Cabeçalho: nome e número na mesma linha, resumo abaixo, filtro de 44 px na terceira. [pedido: "cabeçalho"] Prova: QC-10.
- **B-3** — O Vigia tem a sua linha de 44 px e não cobre nada. [pedido: "bloco do olho sobreposto"] Prova: QC-10, VE-4.
- **B-4** — Cartão na largura toda; botão de posição em coluna própria a 8 px da borda, data alinhada à esquerda, recuo interno de 10 a 12 px com o ícone em coluna fixa; no tema claro, cartão comum branco e creme só em "Esperando você". A Agile não muda. [pedido: "nota 9 ou mais do bot Designer"] Prova: QC-10, QC-11, AQ-9.

## Vermelho na base
- QC-2, QC-10, QC-11 e VE-4 falham no código de hoje: é o que a folha muda.

## Context
- O CSS provado é posto nesta pasta pelo supervisor quando a tentativa começa (repor-patch). Não o reescreva nem o desfaça: confira o diff de src e rode os evals.
- Não edite teste.

## Goal
Quadro legível a 390 px nos dois temas.

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 120 npm run typecheck 2>&1 | tail -20 && timeout 120 nice -n 10 npx vitest run tests/unit/pecas-do-quadro.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -20
}
# eval_2: build fora da trava; telas do quadro
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -30 && flock /tmp/agent-observatory-e2e.lock bash -c 'set -o pipefail; npx playwright test tests/e2e/quadro-aberto.spec.ts tests/e2e/quadro-no-celular.spec.ts tests/e2e/agile-quadro.spec.ts tests/e2e/vigia-olho.spec.ts -g "QA-3|QC-|VE-4|AQ-9" 2>&1 | tail -40'
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a unidade do quadro"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build e telas do quadro"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 260
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Bordas
- entrada: 390 px (eval_2)
- legado: acima de 640 px nada muda (n/a — as regras são só até 640 px)
- colisao: a faixa continua passando com o dedo, QC-3 (eval_2)
- tempo: n/a — só desenho
- falha: n/a — sem dado novo
- real: n/a — dados inventados da cena

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Do-Not-Touch
- `src/app/globals.css`

## Rollback Plan
Reverter os dois arquivos.

## Observability Hooks
(none)

## Anti-Patterns
- editar teste para fazê-lo passar

## Open Questions
(none)
