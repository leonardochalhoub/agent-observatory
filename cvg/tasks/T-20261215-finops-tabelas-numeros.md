---
id: T-20261215-finops-tabelas-numeros
title: "FinOps: números à direita e tabulares em todas as tabelas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/finops-tabelas.spec.ts
    - tests/e2e/finops-kpis.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T22:26:14Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T22:29:37Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T22:49:02Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:dc3ab8a1db6387793aa2e38239e3c091a35876f6bb47f2c1b555411235d80404
accepted_tier: 1
accepted_attempt_id: 17212a64-491f-41b7-a5e5-24ab82b85f84
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dc3ab8a1db6387793aa2e38239e3c091a35876f6bb47f2c1b555411235d80404
acceptance_record_digest: sha256:21a23d4a70c6823d8dfbaae8dbd32e1bc8940b76be0a72a55e74eb29ce6ca1be
---

# "FinOps: números à direita e tabulares em todas as tabelas"

> **Why:** Os números das tabelas do FinOps ficam à esquerda e sem alinhamento tabular, o que dificulta comparar valores.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em todas as tabelas do FinOps (gráficos de custo e de tokens, cobrança, modelo, agente e projeto) as células numéricas e o cabeçalho das colunas numéricas ficam alinhados à direita, com `tabular-nums`, sem estourar a largura com números enormes. Pronto quando eval_1 passa.

## Context

- Só CSS em `src/app/globals.css`, com seletores de `section[data-testid^="finops-"] table`: `td` e `th` fora da primeira coluna com `text-align: right` e `font-variant-numeric: tabular-nums`; a primeira coluna (`th[scope=row]` e o primeiro `th` do cabeçalho) segue à esquerda; célula com `colspan` (linha sem execução) segue à esquerda. O botão `button.num` tem `text-align: left` global: dentro dessas células o conteúdo precisa ficar rente à borda direita.
- O teste `tests/e2e/finops-tabelas.spec.ts` (N-3) já existe e está vermelho na base; não o edite. Nenhum texto ou componente muda.

## Pedido do dono

"Números à direita"
"tabular-nums"
"em todas as tabelas do FinOps"

## Behavior

- **B-1** [pedido: "Números à direita"] — GIVEN qualquer tabela do FinOps, com a fixture ou com números enormes WHEN a tela abre a 1440 px THEN toda célula numérica (sem colspan) tem `text-align` à direita, o conteúdo fica a no máximo 14 px da borda direita da célula, e o cabeçalho das colunas numéricas também fica à direita (N-3).
- **B-2** [pedido: "tabular-nums"] — GIVEN essas células WHEN medidas THEN `font-variant-numeric` inclui `tabular-nums` (N-3); os KPIs e a Ingestão seguem como estão (K-1, V6 a V9).

## Testes por comportamento

B-1 e B-2: N-3 (`finops-tabelas.spec.ts`). Regressão: `finops-kpis.spec.ts`, `finops-filtros.spec.ts`, `visual-geral.spec.ts`, `totais.spec.ts`.

## Bordas

- entrada: fixture e números enormes por mock (tests/e2e/finops-tabelas.spec.ts N-3)
- legado: a primeira coluna e as linhas sem execução seguem à esquerda (tests/e2e/finops-tabelas.spec.ts N-3)
- colisao: n/a — só CSS
- tempo: n/a — só CSS
- falha: n/a — só CSS
- real: tests/e2e/finops-tabelas.spec.ts e visual-geral.spec.ts (servidor de produção)

## Rótulos

- (nenhum)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-tabelas.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-tabelas.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-filtros.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/totais.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: N-3 e regressão do FinOps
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

- Screenshots da prévia (1440 e 390, claro e escuro).

## Anti-Patterns

- Não mude número, API ou texto de cabeçalho.
- Não crie cor fixa nem animação.
- Não esconda dado.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
