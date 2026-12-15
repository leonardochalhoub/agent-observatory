---
id: T-20261215-proved-total
title: "A fonte do total dos Passos traz so as execucoes somadas nele"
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
  - src/app/api/runs/[id]/spans/route.ts
  - src/components/Spans.tsx
  - tests/e2e/passos-fonte.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/passos-fonte.spec.ts
source_note: "T3b, SPEC_RESTANTE_PAINEL_V1.md"
created: 2026-12-15T06:03:15Z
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
signed_off_at: 2026-12-15T06:05:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:65a73cf682efc45caf311efe72fdca4b865a182644cc82ef5569252836eb322f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T06:21:08Z
accepted_tier: 1
accepted_attempt_id: d65c54b9-b1fe-4375-863e-4eb0e3cc7893
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:65a73cf682efc45caf311efe72fdca4b865a182644cc82ef5569252836eb322f
acceptance_record_digest: sha256:f9735bc55d01916c5a187a58270392fbe51f0b60a8656f464cdc5de28ba18cfe
---

# "A fonte do total dos Passos traz so as execucoes somadas nele"

> **Why:** Em árvore com handoff, o total não soma a execução recebida por handoff, mas a fonte aponta as linhas dela: a fonte não explica o número.

---

## Goal

A fonte de 'Total das chamadas' aponta exatamente as execuções que entram no número. Pronto quando o Exit Check passa.

---

## Context

- `src/server/metrics.ts`, `runTree`: `total: sum(reach(rootRunId, judges))`. Devolva também `totalRuns` com esses mesmos ids.
- `src/app/api/runs/[id]/spans/route.ts`: devolva `runs: tree.totalRuns` junto de `spans` e `total`.
- `src/components/Spans.tsx`: a fonte de `spans-total` usa `data.runs`, não os ids de todos os passos de agente.
- O número mostrado não muda.

---

## Pedido do dono

- "o servidor precisa expor a fonte (arquivo e linha) por chamada"
- "Arquivo e linha de cada número"

---

## Behavior

- **B-1** [pedido: "Arquivo e linha de cada número"] — a fonte do total dos Passos pede as mesmas execuções que o número soma (`totalRuns`); as linhas apontadas somam o valor mostrado, também com handoff; o número não muda.

---

## Casos (um teste por linha, escritos antes do bind)

| Caso | Teste |
|---|---|
| árvore com handoff | passos-fonte P9 |
| árvore sem handoff | passos-fonte P6 |

---

## Bordas

- entrada: `tests/e2e/passos-fonte.spec.ts`
- legado: n/a — sem migração
- colisao: `tests/e2e/passos-fonte.spec.ts` (P9: execução listada e não somada)
- tempo: n/a — não depende de data
- falha: n/a — sem total não há botão (P7 cobre passo sem valor)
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
  npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-fonte.spec.ts tests/e2e/spans.spec.ts --max-failures=2 && grep -q 'P9 com handoff' tests/e2e/passos-fonte.spec.ts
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
- **Não mude** o valor de nenhum total.

---

## Do-Not-Touch

- `tests/fixtures/`, `factory/`, `cvg/`, `.claude/`, `scripts/`, `~/fabrica`, `~/fabrica-uso`, `~/.claude`.

---

## Open Questions

(none — this task is fully specified)
