---
id: T-20261215-proved-contexto
title: "Contexto maximo abre o arquivo e a linha da chamada no grafo, no detalhe e na Tabela"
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
  - src/components/Graph.tsx
  - src/components/Detail.tsx
  - src/components/Tabela.tsx
  - src/server/metrics.ts
creates_paths:
  - tests/e2e/contexto-fonte.spec.ts
tests:
  paths:
    - tests/e2e/contexto-fonte.spec.ts
source_note: "T3b, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-15T05:40:59Z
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
signed_off_at: 2026-12-15T05:41:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:863bc7eeee34bb05ef2e3160971cfcc599bb66cf8593392785408ad131893625
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T05:50:50Z
accepted_tier: 1
accepted_attempt_id: fce4bead-3852-4dc5-87fe-37cff5b19de0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:863bc7eeee34bb05ef2e3160971cfcc599bb66cf8593392785408ad131893625
acceptance_record_digest: sha256:7d6e21d44b8ede4a82e6aeef8a62e0f003902aea05ff8785db97c3d0f2537ac4
---

# "Contexto maximo abre o arquivo e a linha da chamada no grafo, no detalhe e na Tabela"

> **Why:** O contexto máximo aparece no nó, na aba Contexto e na Tabela como número sem 'ver a fonte' (E-PROV).

---

## Goal

Nos três lugares, o contexto máximo é um botão de fonte que aponta a chamada que o produziu. Pronto quando o Exit Check passa.

---

## Context

- `src/components/Graph.tsx` (linha ~59, `contexto máximo: {n.maxContext...}`), `src/components/Detail.tsx` (aba contexto, `Contexto máximo: {detail.maximo...}`) e `src/components/Tabela.tsx` (coluna `contexto`).
- Use `Num` de `src/components/Provenance.tsx`: `text` = só o número, `src={{ field: "contexto", runs: String(id do agente) }}`, `field="contexto"`. Na Tabela o `data-field` já fica no `td`: não repita no `Num` (veja o comentário em `Tabela.tsx`); o `data-metric` fica no `Num`.
- `src/server/metrics.ts`: `sources` aceita `field=contexto`: acha, entre as chamadas dos `runs` pedidos, a de maior contexto (mesma soma de `maxContext`), e devolve só as linhas dela (`origins`). Regra em `FIELD_RULES.contexto`: "Maior contexto de uma chamada: entrada, escrita e leitura de cache".
- Sem contexto (null), continua o texto atual, sem botão.

---

## Pedido do dono

- "Arquivo e linha de cada número"
- "o servidor precisa expor a fonte (arquivo e linha) por chamada"

---

## Behavior

- **B-1** [pedido: "Arquivo e linha de cada número"] — no nó do grafo, o contexto máximo é botão `data-metric` `data-field="contexto"` com a fonte da chamada de maior contexto.
- **B-2** [pedido: "Arquivo e linha de cada número"] — na aba Contexto do detalhe, idem.
- **B-3** [pedido: "Arquivo e linha de cada número"] — na coluna Contexto da Tabela, o número é botão `data-metric` e o `data-field` continua um só, no `td`.
- **B-4** [pedido: "o servidor precisa expor a fonte (arquivo e linha) por chamada"] — `field=contexto` devolve a regra 'Maior contexto de uma chamada…' e só as linhas daquela chamada; sem contexto não há botão.

---

## Casos (um teste por linha, escritos antes do bind)

| Caso | Teste |
|---|---|
| nó do grafo | contexto-fonte C1 |
| aba Contexto | contexto-fonte C2 |
| coluna da Tabela | contexto-fonte C3 |
| sem contexto | contexto-fonte C4 |

---

## Bordas

- entrada: `tests/e2e/contexto-fonte.spec.ts`
- legado: n/a — sem migração
- colisao: `tests/e2e/contexto-fonte.spec.ts` (C1: várias chamadas, só a maior é apontada)
- tempo: n/a — não depende de data
- falha: `tests/e2e/contexto-fonte.spec.ts` (C4, sem contexto)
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
  test -f tests/e2e/contexto-fonte.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/contexto-fonte.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/detalhe-b.spec.ts tests/e2e/detalhe-abas.spec.ts --max-failures=2 && npx vitest run tests/unit/tabela-b.spec.ts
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
    verifies: [B-1, B-2, B-3, B-4]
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
- **Não mude** o cálculo do contexto máximo.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
