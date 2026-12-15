---
id: T-20261215-finops-kpis-rotulo
title: "FinOps: o título do KPI de custo usa o rótulo de estimativa, sem a palavra proibida"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: [T-20261215-finops-grafico]

touches_paths:
  - src/components/Finops.tsx
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/totais.spec.ts
    - tests/e2e/finops-kpis.spec.ts
source_note: "(none)"
created: 2026-12-15T19:26:03Z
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
execution_backend: claude
signed_off: true
accepted: true
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T19:26:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:297843f7cdc8ca84cec47da392e2c2b3eaf22a2b685e5fe4355ac8b7e0a98a22
accepted_by: leochalhoub
accepted_at: 2026-12-15T19:36:10Z
accepted_tier: 1
accepted_attempt_id: 635d5291-6120-40c5-8abb-726ace9c5786
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:297843f7cdc8ca84cec47da392e2c2b3eaf22a2b685e5fe4355ac8b7e0a98a22
acceptance_record_digest: sha256:8b920d61a7235eb0078a636c8a9cb781bb5f35dc65f9ad10520d29673c9d4548
---

# "FinOps: o título do KPI de custo usa o rótulo de estimativa, sem a palavra proibida"

> **Why:** o e2e completo da conferência da folha finops-grafico achou totais.spec E-LABEL vermelho: a folha finops-kpis pôs o título "Custo" no primeiro KPI e a regra do dono proíbe a palavra custo em toda tela (rótulo obrigatório: Equivalente em API (estimativa)).

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O título do cartão `kpi-custo` do FinOps passa a ser "Equivalente em API (estimativa)" e nenhuma tela mostra as palavras custo, gasto ou mensalidade. Pronto quando `eval_1` passa.

## Context

- Em `src/components/Finops.tsx` (linha do `<article data-testid="kpi-custo">`) o `<h3>Custo</h3>` vira `<h3>Equivalente em API (estimativa)</h3>`. Nada mais muda: o valor, o `finops-total`, os testids e os demais títulos (Tokens, Chamadas, Agentes) ficam iguais. Se o título longo quebrar linha no cartão, o CSS atual já aceita (o cartão cresce); não mexa em `globals.css`.
- O teste `tests/e2e/totais.spec.ts` (E-LABEL) está vermelho na base e é o alvo da folha; `tests/e2e/finops-kpis.spec.ts` (K-1) já espera o título novo. Os testes já existem e não se editam.

## Pedido do dono

"Custos em US$ com 2 casas."
"Equivalente em API (estimativa)"
"4 KPIs em cartões (custo, tokens, chamadas, agentes), com número grande tabular."

## Behavior

- **B-1** [pedido: "Equivalente em API (estimativa)"] — GIVEN o FinOps WHEN abre THEN o cartão `kpi-custo` tem o título "Equivalente em API (estimativa)" e nenhuma tela do painel mostra custo, gasto ou mensalidade (E-LABEL).
- **B-2** [pedido: "4 KPIs em cartões (custo, tokens, chamadas, agentes)"] — GIVEN o FinOps WHEN abre THEN os quatro cartões seguem na mesma ordem, com os mesmos números e testids de antes.

## Testes por comportamento

B-1: `totais.spec.ts` (E-LABEL, vermelho na base) e K-1 de `finops-kpis.spec.ts`; B-2: `finops-kpis.spec.ts` K-1 a K-3 e `finops.spec.ts`.

## Bordas

- entrada: todas as telas varridas pelo E-LABEL (tests/e2e/totais.spec.ts)
- legado: testids e números dos KPIs seguem (tests/e2e/finops-kpis.spec.ts)
- colisao: n/a — rótulo de uma tela
- tempo: n/a — só texto
- falha: n/a — só texto
- real: tests/e2e/totais.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Custo
- Equivalente em API

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-kpis.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/totais.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: E-LABEL (totais.spec), K-1 a K-6 e a regressão do FinOps
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 900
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
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshots da prévia (FinOps e Ingestão, 1440 e 390, claro e escuro).

## Anti-Patterns

- Não mude nenhum outro texto, dado ou estilo.
- Não afrouxe o E-LABEL.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/app/globals.css
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
