---
id: T-20261227-giro-esperando-427
title: "Teste Simples diz Esperando, como o quadro"
titulo: "A espera da resposta diz Esperando, como no quadro"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/components/TesteSimples.tsx
  - src/i18n/teste-simples.json
creates_paths: []
source_note: "item 427; teste que já falha na painel-v1"
created: 2026-12-27T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: bug
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
evidence_refs: []
tests:
  na: "tests/unit/numero-na-lista.spec.ts já existe e falha na base"
signed_off_by: supervisor:Gil
signed_off_at: 2026-12-27T19:57:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:576feb96c9577bf2236e1568c66ef5d0966ffa4a89041de87f46020fa496e9ad
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T19:59:35Z
accepted_tier: 1
accepted_attempt_id: 923f67ea-d582-4e48-a6cc-bd700b298bc8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:576feb96c9577bf2236e1568c66ef5d0966ffa4a89041de87f46020fa496e9ad
acceptance_record_digest: sha256:86d17d90cf8582137d7d9b354537b00473530b6538ce6c75050ec26316c0a038
---
Papel: worker Rui | agentspec:python:code-cleaner.

## Pedido do dono
"o teste que já falha na painel-v1 é defeito conhecido: conserte numa folha pequena antes de mesclar"

## Goal
Trocar a chave "Aguardando a resposta." por "Esperando a resposta." em `src/components/TesteSimples.tsx` e em `src/i18n/teste-simples.json`.

## Context
`tests/unit/numero-na-lista.spec.ts` (NU-2) proíbe a palavra "Aguardando" nas tabelas de texto: o nome do estado é "Esperando".

## Behavior
- **B-1** — GIVEN uma pergunta sem resposta WHEN a tela a mostra THEN diz "Esperando a resposta.", com as mesmas traduções de antes. [pedido: "o teste que já falha na painel-v1 é defeito conhecido"]

## Guardrails
- Só essas duas linhas. Nada mais muda.

## Vermelho na base
`tests/unit/numero-na-lista.spec.ts`: é o defeito que a folha conserta.

## Bordas
- entrada: n/a — só o texto de um rótulo.
- legado: as traduções ficam iguais (eval_1).
- colisao: n/a — chave nova sem repetição (eval_1).
- tempo: n/a — sem medida.
- falha: n/a — sem caminho de erro.
- real: n/a — texto fixo.

## Success Criteria
```bash
eval_1() {
  root=$(git rev-parse --show-toplevel) || return
  ( cd "$root" || exit; set -o pipefail; timeout 120 bash -c 'npx vitest run tests/unit/numero-na-lista.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts && npm run typecheck' 2>&1 | tail -30 )
}
```

## Exit Check
```bash
eval_1
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "NU-2, idioma e tipos"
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
  read: [intent, behavior, guardrails]
  produce: [code]
  required_tools: [git, bash, node, npm]
  timeout_minutes: 10
  sandbox_type: host
  output_artifacts:
    - path: src/i18n/teste-simples.json
      type: code
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Gil | agentspec:architect:genai-architect
- worker: Rui | agentspec:python:code-cleaner
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter as duas linhas.

## Observability Hooks
(none)

## Anti-Patterns
- mudar o teste

## Do-Not-Touch
- `tests/unit/numero-na-lista.spec.ts`

## Open Questions
(none)
