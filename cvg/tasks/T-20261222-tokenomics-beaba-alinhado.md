---
id: T-20261222-tokenomics-beaba-alinhado
title: "Cartões do beabá alinhados e número de 11 dígitos inteiro na tela e no PDF"
titulo: "Beabá alinhado e número inteiro no PDF"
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
  - src/components/tokenomics/beaba.css
  - tests/e2e/tokenomics-padrao.spec.ts
creates_paths: []
source_note: "F18a tokenomics-beaba-alinhado"
created: 2026-12-26T02:10:32Z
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
accepted_at: 2026-12-26T02:27:31Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-padrao.spec.ts
signed_off: true
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-26T02:15:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0a835cc086e34f178b2604213105453aa8f3bf076b3588d98b431a240504175d
accepted_tier: 1
accepted_attempt_id: f086b6cc-8bc9-4e1a-99d1-33742c23d78a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0a835cc086e34f178b2604213105453aa8f3bf076b3588d98b431a240504175d
acceptance_record_digest: sha256:5cd7b03b4c3eb689471ca0e336ad491a05a7a7070a579cb4cee8cb156caf8525
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# Tokenomics: cartões do beabá alinhados e número inteiro

## Pedido do dono
"Refazer no padrão do resto do site."; "um botão para baixar um PDF da própria página".

## Behavior
- **B-1** — Os cartões do beabá não herdam a margem de `.card + .card`: os da mesma linha começam no mesmo topo. O número e o rótulo ficam alinhados à esquerda, como nos outros cartões do site [pedido: "Refazer no padrão do resto do site."]
- **B-2** — Um número de 11 dígitos (11.033.821.561) fica inteiro, numa linha só e dentro do cartão, a 1272, 984 e 390 px e no papel A4 (714 px, `@media print`) [pedido: "um botão para baixar um PDF da própria página"]

## Onde mexer (arquivo e função)
- `src/components/tokenomics/beaba.css`, e só ele. Visto na prévia: Saída e Cache descem 16 px (margem de `.card + .card`) e, no PDF, "11.033.821.561" quebra em "11.033.821.5" e "61" (o `overflow-wrap: anywhere`). Uma saída: `container-type: inline-size` no cartão e `font-size: min(28px, 11cqi)` com `white-space: nowrap`.

## Context
O teste já está no repositório: PAD-8 em `tests/e2e/tokenomics-padrao.spec.ts`. Não edite testes.

## Goal
O beabá fica alinhado e legível na tela e no PDF.

## Mensagens esperadas na base (medidas antes do bind)
- PAD-8 falha no primeiro número (`alinhado: "right"`).

## Bordas
- entrada: "sem dado" e "Carregando" cabem no cartão (PAD-5, eval_2)
- legado: os outros cartões do site não mudam (o seletor é preso a `#beaba`, PAD-1, eval_2)
- colisao: n/a — só CSS do componente
- tempo: n/a — sem relógio
- falha: n/a — sem I/O
- real: n/a — o supervisor baixa o PDF na prévia real depois do merge

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/tokenomics-padrao.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40 )
}
# eval_2: tela (build fora da trava)
eval_2() { ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" || exit 1; npm run build 2>&1 | tail -40; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "${rc:-1}" -eq 0 ] || exit 1; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-padrao.spec.ts -g "PAD-(1|5|8) " 2>&1 | tail -40 ); }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "cartões alinhados e número inteiro (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 25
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
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
