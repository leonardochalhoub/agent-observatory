---
id: T-20261222-idioma-tipos
title: "Duas chaves do menu que faltam na tabela de texto"
titulo: "Textos do menu em dia"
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
  - src/i18n/casca.json
creates_paths: []
source_note: "painel-v1 vermelho no idioma.spec"
created: 2026-12-25T17:05:00Z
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
accepted_at: 2026-12-25T17:04:46Z
evidence_refs: []

tests:
  na: "tests/unit/idioma.spec.ts já existe e está vermelho na base"
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-25T17:01:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4a753683ac45a0bbaec197da3df229b195305f1cc0410ed046bc081a8d5e15c3
accepted_tier: 1
accepted_attempt_id: b09c3f7f-66f0-449a-87c8-47af8e73b5e7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4a753683ac45a0bbaec197da3df229b195305f1cc0410ed046bc081a8d5e15c3
acceptance_record_digest: sha256:5005f724660f08c5ffd88b323759be42937ea886bb1d9ce1fddf7942f9d9e2f4
---
Papel: worker Lia | especialista-telas.

# Duas chaves do menu que faltam na tabela de texto

## Pedido do dono
"conserte a chave que falta em src/i18n numa folha mínima, com PR próprio" (25/12).

## Behavior
- **B-1** — `src/i18n/casca.json` tem as duas chaves que `tests/fixtures/idioma/casca.json` já pede, com os mesmos pares [pedido: "conserte a chave que falta em src/i18n"]

## Onde mexer
`src/i18n/casca.json`: acrescentar, logo depois das duas chaves antigas de "Mais páginas", as duas chaves abaixo, com os pares copiados letra por letra de `tests/fixtures/idioma/casca.json`:
- `Mais páginas: Desempenho, Ingestão, Agentes e Tipos de Tarefas`
- `{pagina}. Mais páginas: Desempenho, Ingestão, Agentes e Tipos de Tarefas`

As duas chaves antigas ficam: `src/components/MaisPaginas.tsx` ainda as usa. Mais nada.

## Context
`tests/unit/idioma.spec.ts` (ID-1) está vermelho na base: a tabela de teste do menu já traz o texto novo e `src/i18n/casca.json` não.

## Goal
ID-1 verde.

## Bordas
- entrada: n/a — só tabela de texto
- legado: as chaves antigas ficam, porque a tela ainda as usa (tests/unit/idioma.spec.ts, eval_1)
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
- supervisor: Marina | agentspec:architect:genai-architect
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
