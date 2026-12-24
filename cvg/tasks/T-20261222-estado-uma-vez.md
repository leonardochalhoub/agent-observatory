---
id: T-20261222-estado-uma-vez
title: "Estado em uma tabela só, com Status em inglês"
titulo: "Estado uma vez"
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
  - src/i18n/listas.json
  - src/i18n/fontes.json
creates_paths: []
source_note: "F18a estado-uma-vez"
created: 2026-12-24T11:34:32Z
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
accepted_at: 2026-12-24T11:37:36Z
evidence_refs: []

tests:
  na: "tests/unit/idioma.spec.ts já existe e está vermelho na base"
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T11:35:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:25b586ecebb67664e0bd56f827191e5dbede490a47bc588cc18b827905ffdec0
accepted_tier: 1
accepted_attempt_id: e353c715-ceaa-42de-9dae-3b38d6b39e8c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:25b586ecebb67664e0bd56f827191e5dbede490a47bc588cc18b827905ffdec0
acceptance_record_digest: sha256:a759314c3e14e303b2ba1589ee51499793e5f32e8f6f3ae96060cc0220597277
---
Papel: worker Lia | especialista-telas.

# "Estado" uma vez só nas tabelas de texto

## Pedido do dono
"faça uma nova versão que seja clara em comunicar o que está apresentado ali" (23/12).

## Behavior
- **B-1** — A chave "Estado" existe em uma tabela só, `src/i18n/listas.json`, com `["Estado", "Status"]` [pedido: "clara em comunicar o que está apresentado ali"]

## Onde mexer
`src/i18n/listas.json`: a linha de "Estado" passa a `["Estado", "Status"]`. `src/i18n/fontes.json`: sai a linha de "Estado". Mais nada.

## Context
`tests/unit/idioma.spec.ts` (ID-1) está vermelho na base porque "Estado" aparece nos dois arquivos.

## Goal
ID-1 verde.

## Bordas
- entrada: n/a — só tabela de texto
- legado: n/a — a chave não muda
- colisao: chave repetida entre arquivos (tests/unit/idioma.spec.ts, eval_1)
- tempo: n/a — sem tempo
- falha: n/a — só tabela de texto
- real: n/a — sem dado

## Success Criteria

```bash
# eval_1: tipos e as duas tabelas
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, idioma e idioma-principal verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: Elisa | agentspec:architect:genai-architect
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
