---
id: T-20261216-grafo-legivel
title: "Grafo: texto de 12 px ou mais na abertura"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/lib/graph-layout.ts
  - src/app/globals.css
  - src/components/Graph.tsx
creates_paths: []
tests:
  na: "testes do supervisor, entram depois do bind (grafo-face e migrados)"
source_note: "(none)"
created: 2026-12-16T18:30:00Z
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
signed_off_at: 2026-12-16T23:45:30Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T00:18:56Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:4bc8c5d4900c205989bc7f32e6ea89448e80720d2eb34b7d1872eb0d9911ebbd
accepted_tier: 1
accepted_attempt_id: 24452557-ce85-40b5-b934-9eb50160be92
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4bc8c5d4900c205989bc7f32e6ea89448e80720d2eb34b7d1872eb0d9911ebbd
acceptance_record_digest: sha256:9ceca6a5869b122d7650580d18a16324ae749af414cdf5ff7d7ddb59bfc5c29d
---




# "Grafo: texto de 12 px ou mais na abertura"

> **Why:** O texto do grafo fica abaixo de 12 px na tela quando há muitos nós.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na abertura nenhum texto do grafo fica abaixo de 12 px (fonte × zoom) e os sub-workers aparecem a 1440x900 quando couberem. Pronto quando eval_1 passa.

## Context

Faça exatamente estas edições (já medidas no navegador). Não edite testes. Sem npm: não tente rodar testes.

1. `src/app/globals.css`, no fim:
```css
/* 17,5 px x o zoom mínimo de abertura (0,7) = 12,25 px na tela */
.grafo-no { font-size: 17.5px; line-height: 1.2; }
.graph .react-flow__edge-text { font-size: 17.5px; }
```
2. `src/components/Graph.tsx`: no `style` de cada nó, `lineHeight: 1.3` vira `lineHeight: 1.2`; em `SETA`, `width: 28, height: 28` vira `width: 32, height: 32`.
3. `src/lib/graph-layout.ts`, em `openView`, troque a linha `const fit = Math.min((height - 2 * PAD) / (bottom - top), width / (rowWidth + 2 * PAD));` por:
```ts
  // todas as fileiras (sub-workers inclusive) entram quando cabem sem encolher abaixo do mínimo
  const fundo = Math.max(...positions.map((p) => p.y + (heights?.get(p.id ?? -1) ?? DEFAULT_H)));
  const largura = 2 * Math.max(...positions.map((p) => Math.max(-p.x, p.x + CARD_W))) - CARD_W;
  const tudo = Math.min((height - 2 * PAD) / (fundo - top), width / (largura + 2 * PAD));
  const fit = tudo >= MIN_ZOOM ? tudo : Math.min((height - 2 * PAD) / (bottom - top), width / (rowWidth + 2 * PAD));
```
Mantenha `MIN_ZOOM`, `MIN_ZOOM_JUDGES` e `ROW_GAP` como estão. O reenquadramento depois de expandir um grupo já existe.

## Pedido do dono

"na abertura, o tamanho computado × zoom de nenhum texto do grafo fica abaixo de 12 px; reenquadre depois de expandir um grupo; os sub-workers aparecem sem rolar a 1440x900 quando couberem"

## Behavior

- **B-1** [pedido: "nenhum texto do grafo fica abaixo de 12 px"] — GIVEN o mock com 8 juízes e 53 workers na abertura THEN todo texto tem 12 px ou mais na tela (F-6).
- **B-2** [pedido: "os sub-workers aparecem sem rolar"] — GIVEN 1440x900 e a execução com sub-worker THEN ele aparece inteiro na caixa (F-8).

## Testes por comportamento

Base: F-6 falha listando textos abaixo de 12 px; F-8 falha com o sub-worker abaixo do fundo da caixa.

## Bordas

- entrada: grupo de juízes expandido mantém o zoom menor para mostrar as fileiras (tests/e2e/grafo-enquadramento.spec.ts)
- legado: pontas das setas continuam com a forma (tests/e2e/grafo.spec.ts)
- colisao: nós não se cruzam (tests/e2e/grafo-layout.spec.ts)
- tempo: n/a — sem estado novo
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-face.spec.ts

## Rótulos

- react-flow__viewport

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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

- Screenshots da prévia.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- tests/
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
