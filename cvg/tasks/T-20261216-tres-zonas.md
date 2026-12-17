---
id: T-20261216-tres-zonas
title: "Três zonas: lista, centro e detalhe em coluna; folha inferior a 390"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/RunTabs.tsx
  - src/components/Detail.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram depois do bind (tres-zonas.spec.ts e migrados)"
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
evidence_refs: []
signed_off_by: leochalhoub
signed_off_at: 2026-12-17T03:06:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1b9fec59c414824fdfd421ca27078c45188530a28c91cad12053940a785c300e
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T03:21:36Z
accepted_tier: 1
accepted_attempt_id: a66a7f0b-42b1-4539-8ea9-b91c20de89d4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1b9fec59c414824fdfd421ca27078c45188530a28c91cad12053940a785c300e
acceptance_record_digest: sha256:3d96bf6c1a68c4bb9901d204cff35da7b7dc721f1e28fad7fe0224e2f7b36203
---


# "Três zonas: lista, centro e detalhe em coluna; folha inferior a 390"

> **Why:** O detalhe abre embaixo da página; o dono quer lista, grafo e detalhe lado a lado a 1440 e uma folha inferior a 390.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A 1440 a execução tem três zonas (lista 280 a 320 px, centro flexível, detalhe de 380 px com cabeçalho fixo e corpo que rola); a 390 o detalhe é uma folha inferior modal de 70 vh. As abas do detalhe mudam com as setas. Pronto quando eval_1 passa (inclui o layout.spec E-UI).

## Context

Não edite testes. Não rode npm nem npx. Faça estas edições (medidas num protótipo):

1. `src/components/RunTabs.tsx`: importe `Runs` de `./Runs`. O que `RunTabs` devolve hoje (cartão do cabeçalho, abas, painéis, e o `Detail`) passa a ficar dentro de `<div className={detalhe ? "zonas com-detalhe" : "zonas"}>`, nesta ordem: `<aside className="zona-lista" aria-label="Execuções"><Runs /></aside>`, depois `<div className="zona-centro">` com tudo o que existe hoje, exceto o `Detail`, depois o `Detail` (irmão direto das duas, fora do `zona-centro`).
2. `src/components/Detail.tsx`:
   - estado `estreito` pelo `window.matchMedia("(max-width: 899px)")`, em `useEffect` (leia ao montar e escute `change`);
   - tire os dois `scrollIntoView` (o painel agora fica na tela por CSS); o foco no título continua;
   - a `<section>` ganha `className="zona-detalhe"`, `role={estreito ? "dialog" : undefined}` e `aria-modal={estreito || undefined}`;
   - só quando `estreito`, o primeiro filho da section é a alça: `<div className="alca" data-testid="detail-alca">` com `onPointerDown` (guarda `clientY` num `useRef<number | null>` e chama `setPointerCapture(e.pointerId)`), `onPointerUp` (se `clientY` menos o guardado passar de 60, chama `onClose`; zera o guardado) e `onPointerCancel` (zera o guardado);
   - depois a alça, `<div className="detalhe-cab" data-testid="detail-cab">` com o `h2` (o mesmo, com `ref` e `tabIndex={-1}`), `{node && <span className="badge">{node.papel}</span>}` e o botão `Fechar` (o que hoje está ao lado das abas sai de lá);
   - o resto (cartão do agente, abas, painéis) vai dentro de `<div className="detalhe-corpo" data-testid="detail-corpo">`;
   - o `div role="tablist"` ganha `onKeyDown`: ArrowLeft, ArrowRight (circulares), Home e End selecionam a aba vizinha (`setAba`), dão `preventDefault` e focam o botão da aba nova (`document.getElementById("detail-tab-<id>")`). Outras teclas passam.
3. `src/app/globals.css`, no fim:
```css
.zonas { display: block; }
.zona-lista { display: none; }
@media (min-width: 900px) {
  .zonas.com-detalhe { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 16px; align-items: start; }
  .zona-detalhe { position: sticky; top: 8px; height: calc(100vh - 16px); display: flex; flex-direction: column; background: var(--color-subtle); border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
}
@media (min-width: 1400px) {
  .zonas { display: grid; grid-template-columns: minmax(280px, 320px) minmax(0, 1fr); gap: 16px; align-items: start; }
  .zonas.com-detalhe { grid-template-columns: minmax(280px, 320px) minmax(0, 1fr) 380px; }
  .zona-lista { display: block; max-height: calc(100vh - 16px); overflow-y: auto; position: sticky; top: 8px; }
}
.detalhe-cab { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-bottom: 1px solid var(--color-border); flex: none; }
.detalhe-cab h2 { margin: 0; flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 16px; }
.detalhe-corpo { overflow-y: auto; padding: 0 16px 16px; flex: 1; min-height: 0; }
@media (max-width: 899px) {
  .zona-detalhe .columns, .zona-detalhe .agent-card .fields { grid-template-columns: minmax(0, 1fr); }
  .zona-detalhe { position: fixed; z-index: 30; left: 0; right: 0; bottom: 0; height: 70vh; display: flex; flex-direction: column; background: var(--color-subtle); border-top: 2px solid var(--color-strong); border-radius: 12px 12px 0 0; }
  .alca { flex: none; width: 48px; height: 44px; margin: 0 auto; touch-action: none; background: linear-gradient(var(--color-border), var(--color-border)) center / 100% 4px no-repeat; }
}
```
Sem animação nem transição.

## Pedido do dono

"A 1440, três zonas: a lista com 280 a 320 px, o centro flexível e o detalhe em coluna de 380 px. O cabeçalho do detalhe fica fixo, com nome, selos e Fechar, e só o corpo rola. A 390, o detalhe é uma folha inferior com role=dialog e aria-modal, alça no topo e 70 vh. Fecha com Esc, com Fechar ou arrastando. Sem animação. As linhas da Tabela recebem o foco pelo Tab, e Enter abre o detalhe. As abas do detalhe mudam com as setas do teclado."

## Behavior

- **B-1** [pedido: "A 1440, três zonas"] — GIVEN 1440 e o detalhe aberto THEN lista de 280 a 320 px, centro e detalhe de 380 px lado a lado (layout.spec E-UI, TZ-1).
- **B-2** [pedido: "O cabeçalho do detalhe fica fixo, com nome, selos e Fechar, e só o corpo rola"] — THEN rolar o corpo não move o cabeçalho nem a página (TZ-1).
- **B-3** [pedido: "A 390, o detalhe é uma folha inferior com role=dialog e aria-modal, alça no topo e 70 vh"] — THEN a folha tem 70 vh, role dialog, aria-modal e alça (TZ-2, layout.spec E-UI).
- **B-4** [pedido: "Fecha com Esc, com Fechar ou arrastando"] — THEN os três fecham (TZ-2).
- **B-5** [pedido: "As abas do detalhe mudam com as setas do teclado"] — THEN setas, Home e End mudam a aba e o foco (TZ-3).
- **B-6** [pedido: "Sem animação. As linhas da Tabela recebem o foco pelo Tab, e Enter abre o detalhe"] — THEN nada anima e Tab e Enter na Tabela abrem o detalhe (layout.spec E-UI).

## Testes por comportamento

Base: layout.spec E-UI falha em toBeVisible do `run-list`; TZ-1 falha em toBeVisible do `run-list`; TZ-2 falha em toHaveAttribute role "dialog" (recebe vazio); TZ-3 falha em toBeFocused da aba `io`.

## Bordas

- entrada: a lista a 1440 também aparece sem o detalhe aberto; abaixo de 1400 px não há zona de lista (tests/e2e/layout.spec.ts)
- legado: o cartão do agente continua inteiro no corpo do detalhe (tests/e2e/cartao.spec.ts)
- colisao: o grafo a 1280 px continua com texto de 12 px ou mais (tests/e2e/grafo-face.spec.ts)
- tempo: arrastar a alça até 60 px não fecha; mais de 60 px fecha (tests/e2e/tres-zonas.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/tres-zonas.spec.ts

## Rótulos

- detail-alca
- run-list

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/tres-zonas.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tres-zonas.spec.ts tests/e2e/layout.spec.ts --max-failures=3 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao.spec.ts tests/e2e/detalhe-layout.spec.ts tests/e2e/execucao-cabecalho.spec.ts tests/e2e/grafo-abertura.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
