---
id: T-20261213-spans-spec
title: "DEFINE, DESIGN e EVALS de spans"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - .claude/sdd/features/DEFINE_AGENT_OBSERVATORY.md
  - .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
  - .claude/sdd/features/EVALS_AGENT_OBSERVATORY.md
  - factory/golden/spans-spec.jsonl
creates_paths:
  - factory/golden/spans-spec.jsonl
source_note: "TASKPLAN folha 11."
created: 2026-12-14T00:26:00Z
signed_off: true
accepted: false
evidence_refs: []
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T00:54:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6275a306443f958bc091ead54042412879863774c0360b7e59ff555473bfc56f
---

# "DEFINE, DESIGN e EVALS de spans"

> **Why:** o dono quer ver cada passo dentro de um trace; as especificações não citavam span.

---

## Goal

DEFINE, DESIGN e EVALS de spans prontos para a folha spans-dados. Sem código de produto.

---

## Context

Pedido do dono (item spans do HANDOFF): DEFINE, DESIGN e EVALS antes do código. trace = execução inteira; span = cada passo em árvore: chamada de modelo (modelo, temperatura, effort, tokens entrada/saída/cache, custo, contexto no momento), ferramenta (nome, entrada, saída, erro, duração), delegação a worker (subárvore), julgamento (tipo, veredito), gate, contexto/decisão. Cada span: nome, tipo, início, fim, duração, status, entrada e saída redigidas. Visão: cascata com indentação e barras no tempo, clique abre detalhe, filtro por tipo e erros, 30 visíveis com o resto recolhível, totais iguais à soma dos spans. Tokens e custo só em chamada de modelo, nunca rateados; duração sem início registrado é inferida e marcada; ausente = não registrado; nomes alinhados ao tracing do MLflow e OpenTelemetry GenAI. Julgue só este diff (documentos).

---

## Behavior

- **B-1** — DEFINE, DESIGN e EVALS cobrem todo o pedido do dono acima, sem contradição entre si.
- **B-2** — Nomes de operação, atributos e tipos de span conferem com OTel GenAI e MLflow; o que é só do painel está declarado.
- **B-3** — Nada é inventado quando a fonte não registra, e cada requisito tem eval que reprova uma implementação sabotada.

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && for f in DEFINE DESIGN EVALS; do grep -qi span .claude/sdd/features/${f}_AGENT_OBSERVATORY.md || exit 1; done && grep -q E-SPAN-9 .claude/sdd/features/EVALS_AGENT_OBSERVATORY.md && grep -q execute_tool .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md && test -s factory/golden/spans-spec.jsonl )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de spans-spec
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - docs
  required_tools: [git, bash, node]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados; não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Sem código de produto**.
- **Não grave nem leia dados reais em fixtures** — só sintético.

---

## Do-Not-Touch

- src/, tests/, tasks/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
