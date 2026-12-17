---
id: T-20261217-finops-sobras
title: "FinOps: filtro Projeto agrupado e KPIs alinhados"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Finops.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram depois do bind (finops-sobras.spec.ts)"
source_note: "(none)"
created: 2026-12-17T04:30:00Z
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
signed_off_at: 2026-12-17T05:07:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dbc600811906a94567f10a32d28f35fd63f51d89a7546f4edfaf6eb2da246d26
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T05:30:47Z
accepted_tier: 1
accepted_attempt_id: cb800e21-c9d0-4c61-b1cb-e157788df7d2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dbc600811906a94567f10a32d28f35fd63f51d89a7546f4edfaf6eb2da246d26
acceptance_record_digest: sha256:164b7e2c34c77bed85a3d93e395d525f0df563121c6b4803f5843b4b78deed50
---

# "FinOps: filtro Projeto agrupado e KPIs alinhados"

> **Why:** Com a base real o filtro "Projeto" do FinOps lista 1.333 nomes crus (centenas de pastas temporárias) onde há 45 projetos, e o primeiro cartão de KPI fica mais alto que os outros.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O filtro "Projeto" lista o projeto curto de cada execução (`repo` de `/api/runs`, a mesma regra do "Por projeto" da F3, em que as cópias temporárias viram um só item), e os quatro cartões de KPI ficam alinhados: sem o respiro de `.card + .card` no primeiro, e o número na mesma linha em todos. Pronto quando eval_1 passa.

## Context

Não edite testes. Não rode npm nem npx. Feito e medido num protótipo:

1. `src/components/Finops.tsx` (o servidor já aceita o nome curto em `/api/finops?project=`):
   - `type Snapshot`: `runs?: { project: string | null }[]` vira `runs?: { repo: string | null }[]`;
   - na lista `projects`, `(snapshot?.runs ?? []).map((r) => r.project)` vira `.map((r) => r.repo)`.
2. `src/app/globals.css`, no fim:
```css
.kpis > .card { margin-top: 0; }
.kpi p.big { margin: 20px 0 0; }
.kpi dt { line-height: 16px; }
.kpi .fields > div { padding: 0; }
```
(o rótulo dos outros cartões passa a ter 16 px e o primeiro ganha o mesmo vão: 4 px do `h3` mais 16 px.)

## Pedido do dono

"O filtro 'Projeto' agrupa as cópias temporárias (worktrees em /tmp e afins) sob o projeto de origem; não aparecem centenas de itens soltos. O primeiro cartão de KPI fica alinhado com os outros três: mesmo topo, mesma altura e o número na mesma linha de base, a 1440 e a 390."

## Behavior

- **B-1** [pedido: "não aparecem centenas de itens soltos"] — GIVEN a lista de execuções com 300 pastas temporárias de nomes diferentes THEN o filtro Projeto tem um item por projeto curto e um só "cópia temporária" (FS-1).
- **B-2** [pedido: "mesmo topo, mesma altura e o número na mesma linha de base"] — THEN a 1440 os 4 cartões têm topo e altura iguais (≤ 1 px) e o número na mesma altura dentro do cartão (FS-2).
- **B-3** [pedido: "a 1440 e a 390"] — DESVIO ACEITO pelo coordenador: THEN a 390 (coluna única) o vão entre cartões vizinhos é igual (≤ 1 px) e o número fica na mesma altura dentro do cartão (FS-2). Cartões empilhados não têm o mesmo topo: a condição é o vão igual.

## Testes por comportamento

Base (mensagem medida): FS-1 "expect(locator).toHaveCount(expected) failed — Expected: 1 Received: 0" (o filtro lista os nomes crus); FS-2 a 1440 e a 390 "número na mesma linha dentro do cartão — Expected: <= 1 Received: 7.609375". Verdes no protótipo: finops-kpis, finops-filtros, finops-nomes, finops, finops-tabelas, visual-geral, totais.

## Bordas

- entrada: projeto escolhido que a lista não traz continua como opção (tests/e2e/finops-filtros.spec.ts)
- legado: rótulos únicos e "Todos (projeto)" continuam (tests/e2e/reconexao.spec.ts)
- colisao: os números enormes dos KPIs não estouram a largura (tests/e2e/finops-kpis.spec.ts)
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/finops-sobras.spec.ts

## Rótulos

- finops-project
- kpi-custo

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/finops-sobras.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-sobras.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-filtros.spec.ts tests/e2e/finops-nomes.spec.ts --max-failures=3 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops.spec.ts tests/e2e/finops-tabelas.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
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
  required_tools: [git, bash, node]
  timeout_minutes: 30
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

- Screenshots da prévia (FinOps a 1440 e a 390, filtro Projeto aberto).

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
