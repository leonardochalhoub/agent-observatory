---
id: T-20261215-finops-eixos
title: "FinOps: eixos y dos gráficos com escala redonda e ticks em pt-BR"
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
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/finops-eixos.spec.ts
    - tests/e2e/finops-grafico.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-15T20:51:32Z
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
signed_off_at: 2026-12-15T20:52:26Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T21:15:29Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:3bd84d607d34efe58a302e5c667aa29f163ec09a76f349f6152ea57122ec68df
accepted_tier: 1
accepted_attempt_id: 93b49edf-145b-4fa8-a20d-cbec75c0fc90
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3bd84d607d34efe58a302e5c667aa29f163ec09a76f349f6152ea57122ec68df
acceptance_record_digest: sha256:ff2205c7155978e9b65264a7377cd436264edc94c43b0c7abd7fcaab66082b5c
---

# "FinOps: eixos y dos gráficos com escala redonda e ticks em pt-BR"

> **Why:** Na prévia com dados reais o eixo do gráfico em US$ mostrava 397,31 solto no topo sobre ticks 30000, 20000 e 10000, e o gráfico de tokens mostrava ticks crus como 1600000000.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Os dois gráficos do FinOps têm eixo y de 0 até um valor redondo maior ou igual ao maior valor, com ticks igualmente espaçados: em US$ pt-BR no gráfico de custo e em formato compacto pt-BR (mi, bi) no de tokens. Pronto quando eval_1 passa.

## Context

- A causa: `domain` do `YAxis` em `src/components/Finops.tsx` (função `Chart`) usa `[0, (max) => Math.max(max, 0.04)]` e deixa o Recharts escolher os ticks; o topo do domínio vira um rótulo solto e `tickLabel` imprime o número cru.
- A correção é só de apresentação, no `Chart`: calcule um topo redondo (passo de 1, 2, 2,5 ou 5 vezes uma potência de 10; 4 a 6 ticks; topo mínimo 0,04 em US$) e passe `domain={[0, topo]}` e `ticks` explícitos ao `YAxis`. O topo é calculado sobre o maior valor empilhado das séries ligadas.
- Formato: US$ como `US$ 400,00` (milhar com ponto, 2 casas); tokens com `Intl.NumberFormat('pt-BR', {notation:'compact'})` (`1,6 bi`, `400 mi`; 0 vira `0`). Ajuste a largura do `YAxis` se o rótulo não couber.
- Os testes `tests/e2e/finops-eixos.spec.ts` (X-1 a X-3) já existem e estão vermelhos na base; são o alvo, não os edite. O G-2 de `finops-grafico.spec.ts` (base em 0) continua verde. Nenhum dado, API ou texto fora do eixo muda.

## Pedido do dono

"ticks em US$ no formato pt-BR, começando em 0"
"o maior tick ≥ o maior valor"
"sem rótulo solto no topo"
"Use formato compacto pt-BR (por exemplo, "1,6 bi" e "400 mi")"

## Behavior

- **B-1** [pedido: "ticks em US$ no formato pt-BR, começando em 0"] — GIVEN o gráfico Equivalente em API com maior valor US$ 397,31 WHEN o FinOps abre THEN os ticks do eixo y são `US$ 0,00` até um valor redondo >= 397,31 e < 2x, igualmente espaçados (3 a 7 ticks), e 397,31 não aparece como rótulo solto (X-1).
- **B-2** [pedido: "Use formato compacto pt-BR"] — GIVEN o gráfico de tokens com maior valor 1,6 bilhão WHEN o FinOps abre THEN os ticks começam em 0, usam mi e bi em pt-BR, sem número cru de 5 ou mais dígitos, e o topo é >= 1,6 bi e < 2x (X-2).
- **B-3** [pedido: "o maior tick ≥ o maior valor"] — GIVEN os números pequenos da fixture WHEN o FinOps abre THEN os dois eixos começam em 0 e o topo cobre o maior valor da API (X-3, G-2).

## Testes por comportamento

B-1: X-1; B-2: X-2; B-3: X-3 e G-2 (`finops-grafico.spec.ts`).

## Bordas

- entrada: maior valor 397,31 e 1,6 bilhão por mock da API (tests/e2e/finops-eixos.spec.ts X-1 e X-2)
- legado: números pequenos da fixture (tests/e2e/finops-eixos.spec.ts X-3)
- colisao: n/a — um eixo por gráfico, sem identidade
- tempo: n/a — sem dado dependente de data
- falha: n/a — só apresentação; série sem dado segue o comportamento atual (tests/e2e/finops-grafico.spec.ts)
- real: tests/e2e/finops-eixos.spec.ts e finops-grafico.spec.ts (servidor de produção com a fixture)

## Rótulos

- Equivalente em API

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-eixos.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-eixos.spec.ts tests/e2e/finops-grafico.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/totais.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: X-1 a X-3, finops-grafico, visual-geral e totais
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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

- Não mude dado, API, texto de legenda ou balão.
- Não crie cor fixa nem animação.
- Não esconda dado para a escala caber.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
