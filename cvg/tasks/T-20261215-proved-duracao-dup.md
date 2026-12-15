---
id: T-20261215-proved-duracao-dup
title: "Chamada repetida: a fonte da duracao do passo aponta a linha do horario da chamada"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/metrics.ts
  - tests/e2e/passos-fonte.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/passos-fonte.spec.ts
source_note: "T3b, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-15T06:34:04Z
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
execution_backend: claude
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T06:36:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9bc3990e60a5ec794b1646d8674ca8bd070b5e5f0e9e302c5901f89d9b022e19
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T06:53:24Z
accepted_tier: 1
accepted_attempt_id: 53a66767-c0a7-4dc4-8746-dfc4607ff6e1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9bc3990e60a5ec794b1646d8674ca8bd070b5e5f0e9e302c5901f89d9b022e19
acceptance_record_digest: sha256:ff5928cda0a937ec94e2fe787ae193da628c32dd6ee34185125bae69890ba3e9
---

# "Chamada repetida: a fonte da duracao do passo aponta a linha do horario da chamada"

> **Why:** Com message.id repetido, a duração do passo vem do horário da primeira linha, mas a fonte apontava a linha do maior valor, de outro horário.

---

## Goal

A fonte da duração de um passo de modelo aponta o registro anterior e a linha cujo horário é o da chamada. Pronto quando o Exit Check passa.

---

## Context

- `src/server/metrics.ts`, `sources`, ramo `q.step` de modelo (`m<id>`): hoje faz `put(c.src_path, c.src_line, ...)`; `usage.src_line` é a linha do maior valor (`origins.output`), de outro horário quando o id se repete.
- `usage.origins` (JSON, por campo: [arquivo, linha, lido em]) tem `call`: a linha em que a chamada apareceu primeiro, a do horário `usage.ts`. Use `origins.call` quando existir; senão o que já existe. Linha negativa (origem removida) continua valendo como hoje.
- Nada muda no valor mostrado.

---

## Pedido do dono

- "o servidor precisa expor a fonte (arquivo e linha) por chamada"
- "Arquivo e linha de cada número"

---

## Behavior

- **B-1** [pedido: "Arquivo e linha de cada número"] — a fonte da duração de um passo de modelo com message.id repetido aponta a linha do horário da chamada (`origins.call`) e a do registro anterior; a diferença dos horários dá a duração mostrada; sem repetição nada muda.

---

## Casos (um teste por linha, escritos antes do bind)

| Caso | Teste |
|---|---|
| id repetido | passos-fonte P10 |
| sem repetição | passos-fonte P3 |

---

## Bordas

- entrada: `tests/e2e/passos-fonte.spec.ts`
- legado: n/a — sem migração; linha de `origins` sem `call` usa a de hoje
- colisao: `tests/e2e/passos-fonte.spec.ts` (P10: três linhas com o mesmo message.id)
- tempo: `tests/e2e/passos-fonte.spec.ts` (P10: diferença dos horários)
- falha: n/a — sem horário não há duração nem botão
- real: n/a — conferência na prévia depois do merge

---

## Papéis

- supervisor: Lia | agentspec:test:test-generator
- worker: Nuno | claude-best-practices-specialist
- juiz: Argos | agentspec:python:code-reviewer

## Success Criteria

Checkout limpo precisa de `npm ci` antes. Os evals rodam `npm run build` antes dos testes.

```bash
# eval_1
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-fonte.spec.ts --max-failures=2 && grep -q 'P10 chamada repetida' tests/e2e/passos-fonte.spec.ts
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: typecheck, build e e2e da folha
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 600

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: claude-haiku-5-5
    effort: high
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` pelo `folha.py fim`.

- **Key metric:** evals verdes na conferência limpa; vermelhos não passam da base.
- **Alert condition:** mesmo achado depois de corrigido, 10 min sem commit ou veredito, ou o teto do `folha.py progresso`.
- **Log tail:** saída de `npx playwright test` no worktree do loop.

---

## Anti-Patterns

- **Não edite** os testes.
- **Não mude** nenhum valor mostrado.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
