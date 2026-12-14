---
id: T-20261214-linha-rotulo-juiz
title: "Linha do tempo: rótulo do juiz sem repetir o papel"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-linha-r2]
supersedes: (none)

touches_paths:
  - src/components/Timeline.tsx
creates_paths:
  - tests/unit/timeline-rotulo.spec.ts
tests:
  paths:
    - tests/unit/timeline-rotulo.spec.ts
source_note: "(none)"
created: 2026-12-14T17:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T16:55:01Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:e9c3891224469341bc45bed7b6ad7a984f093aad348fa43d7fb73b197cdbf28e
---

# "Linha do tempo: rótulo do juiz sem repetir o papel"

> **Why:** a faixa de juiz cujo nome é "judge" aparece como "juiz judge"; o rótulo repete o papel.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: tabela-a | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na aba "Linha do tempo", o rótulo de juiz mostra o papel "juiz" e o nome só quando o nome é outro. Pronto quando `eval_1` e `eval_2` passam.

---

## Context

`src/components/Timeline.tsx` monta a faixa: para juiz, a parte em negrito é "juiz" e, depois, ` ${firstLine(l.name)} · tipo: …`. Com nome "judge", sai "juiz judge". A folha ganha a função pura `nomeDoJuiz` exportada desse mesmo arquivo (um só arquivo de código, como manda o tamanho XS); a tela a usa. Não mude `lanesOf` (em `src/lib/timeline.ts`), a barra, o eixo nem o texto de tipo: só o nome do juiz. Os testes de `tests/e2e/linha-r1.spec.ts` (E-R1-2) continuam valendo.

---

## Pedido do dono

"a faixa de juiz cujo nome é "judge" aparece como "juiz judge". O rótulo não pode repetir o papel."

---

## Behavior

- **B-1** [pedido: "O rótulo não pode repetir o papel."] — GIVEN um juiz cujo nome é o próprio papel ("juiz" ou "judge", em qualquer caixa e com espaços ao redor) WHEN a linha do tempo é mostrada THEN a faixa diz "juiz" e não repete o nome; o resto ("· tipo: …", estado) fica igual. Casos R1, R2, R5 de `tests/unit/timeline-rotulo.spec.ts`.
- **B-2** [pedido: "O rótulo não pode repetir o papel."] — GIVEN um juiz com outro nome WHEN a faixa é mostrada THEN diz "juiz <nome>", com só a primeira linha do nome. Casos R3, R6 de `tests/unit/timeline-rotulo.spec.ts`.
- **B-3** [pedido: "O rótulo não pode repetir o papel."] — GIVEN um juiz sem nome (vazio, só espaços ou ausente) WHEN a faixa é mostrada THEN diz só "juiz". Caso R4.

---

## Bordas

- entrada: nome vazio, só espaços ou ausente (tests/unit/timeline-rotulo.spec.ts R4)
- legado: n/a — sem campo novo; a árvore antiga é lida igual, só muda o texto
- colisao: papel e nome iguais em outra caixa ou com espaços (tests/unit/timeline-rotulo.spec.ts R5)
- tempo: n/a — o rótulo não depende de horário
- falha: n/a — sem I/O nem gravação nova
- real: n/a — a tela só chama `nomeDoJuiz`; E-R1-2 de tests/e2e/linha-r1.spec.ts segue verde

---

## Success Criteria

```bash
# eval_1: nomeDoJuiz por combinação de papel e nome, e tipo de tela (B-1 a B-3)
eval_1() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run typecheck && npx vitest run tests/unit/timeline.spec.ts tests/unit/timeline-rotulo.spec.ts)
}

# eval_2: build e e2e da linha sem regressão (E-R1-2 continua vendo o juiz com tipo)
eval_2() {
  local top
  top="$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib
  (cd "$top" && npm run build && npx playwright test linha-r1.spec.ts --max-failures=3)
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: nomeDoJuiz por combinação de papel e nome e lanesOf inalterado (unit)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: build e e2e da linha sem regressão (E-R1-2)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 420

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata: {}
```

---

## Exit Check

```bash
# Final proof-of-done. Returns 0 only when ALL evals pass.
eval_1 && eval_2
```

---

## Rollback Plan

1. `git revert --no-commit HEAD` se houve commit da folha
2. `git checkout -- src/lib/timeline.ts src/components/Timeline.tsx` para o que não foi commitado
3. marcar a folha como `parked` com `blocked_reason`

---

## Observability Hooks

(none — no runtime observability required)

---

## Anti-Patterns

- **Don't alterar `lanesOf`** (src/lib/timeline.ts) — a barra, o eixo e o fim já estão cobertos por `timeline.spec.ts` e `timeline-bordas.spec.ts`. Só o rótulo muda.
- **Don't trocar o texto "juiz" por outro** — o papel continua "juiz" em negrito; o que muda é só o nome repetido.
- **Don't mudar os testes para passar** — `tests/unit/timeline-rotulo.spec.ts` é o contrato.

---

## Do-Not-Touch

- tests/unit/timeline.spec.ts
- tests/unit/timeline-bordas.spec.ts
- tests/fixtures/linha-cases.ts
- tests/e2e/linha-r1.spec.ts
- src/lib/timeline.ts
- src/components/AgentCard.tsx
- src/components/Finops.tsx
- cvg/
- .cvg/

---

## Open Questions

(none — this task is fully specified)
