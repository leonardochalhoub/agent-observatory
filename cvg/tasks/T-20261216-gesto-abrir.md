---
id: T-20261216-gesto-abrir
title: "Gesto: o nó abre o painel de detalhe com o cartão dentro"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/AgentCard.tsx
  - src/components/Detail.tsx
  - src/components/Graph.tsx
  - src/components/RunTabs.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram depois do bind (gesto-abrir e migrados)"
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
signed_off_at: 2026-12-17T01:11:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7f63a84558aa21f9c0b1b9794a6d0a2c951c1176b6005c94b345e75e9f68949f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T01:38:04Z
accepted_tier: 1
accepted_attempt_id: 553c954a-ee46-4b5e-9613-879503a5539d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7f63a84558aa21f9c0b1b9794a6d0a2c951c1176b6005c94b345e75e9f68949f
acceptance_record_digest: sha256:77fcdc844ef391e5c3b8dc0e2637f2ce0a6ea13dc0a57dc59c8167100c6797ae
---


# "Gesto: o nó abre o painel de detalhe com o cartão dentro"

> **Why:** O cartão flutuante sai; o que ele mostra passa a morar no painel de detalhe.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Clique, Enter, Espaço ou um toque no nó (e um toque na linha da árvore) abrem o painel de detalhe, que passa a conter o cartão do agente. Pronto quando eval_1 passa.

## Context

Não edite testes. Não rode npm nem npx. Faça estas edições:

1. `src/components/AgentCard.tsx`: apague `useAgentCard` e o que só ele usa (`CARD`, `KEEP`, `within`, `nodeElement`, `NODE`, imports de hooks e `flushSync`). `AgentCard` perde a prop `state`, o `ref`, o `id` e o `style`; mantém `data-testid="agent-card"`, `className="agent-card"`, `role="group"`, o `aria-label` e todo o conteúdo. Mantenha o tipo `Props`, `NONE`, `EspecialistaLinha`, `withSubtree`, `ESTIMATIVA`.
2. `src/components/Detail.tsx`: `Abrir` vira `(agente: string, voltar: HTMLElement) => void`. A prop `quieto` vira `vez: number`. Ache o nó: `const node = tree?.nodes.find((n) => String(n.id) === agente)`. No topo da `<section>`, antes das abas: `<h2 tabIndex={-1}>{node ? firstLine(node.name) : "Agente"}</h2>` e, se `node && tree`, `<AgentCard node={node} subtreeRunning={tree.nodes.some((n) => n.status === "running" && node.subtreeRuns.includes(n.id))} inferida={tree.edges.some((e) => e.inferred && e.to === node.id)} />`. Ao abrir (efeito em `[agente, vez]`): foque o `h2` com `preventScroll` e role a seção (`scrollIntoView({ block: "start" })`); mantenha o efeito que rola de novo quando os dados chegam. O Esc continua como está.
3. `src/components/RunTabs.tsx`: o estado guarda `vez`, somado a cada `abrir`, e passa `vez` ao `Detail`; some `quieto`.
4. `src/components/Graph.tsx`: tire todo uso de `useAgentCard`/`AgentCard` (inclusive `onFocus`, `onNodeMouseEnter`, `onMove={agent.place}`, `carded`). `onKeyDown`: Enter ou Espaço no próprio `.react-flow__node` expande o grupo como hoje; senão `preventDefault()` e `abrir(id, no)`. `onNodeClick`: expande o grupo como hoje; senão `abrir(node.id, <elemento .react-flow__node do id>)`. `Arvore` recebe `abrir` e cada `tree-item` põe o título e o estado dentro de `<button type="button" className="tree-abrir" onClick={(e) => abrir(String(l.id), e.currentTarget)}>` (dentro da `div` `tree-nome`, que fica).
5. `src/app/globals.css`: apague as regras `.agent-card` com `position: fixed` e com `width`; fique com `.agent-card p` e `.agent-card .fields`; some `.tree-abrir { width: 100%; min-height: 44px; text-align: left; overflow-wrap: anywhere; }`.

O balão do mouse e o layout em três zonas são de folhas seguintes: não os faça.

## Pedido do dono

"Clique, Enter, Espaço ou um toque no nó abrem o painel de detalhe, uma vez só. Um toque numa linha da árvore a 390 também abre. O foco vai para o título do painel (tabindex=-1). Esc fecha e devolve o foco ao nó. O conteúdo atual do AgentCard, com as fontes por número, vira uma seção do painel de detalhe e mantém data-testid=\"agent-card\". O botão card-open deixa de existir."

## Behavior

- **B-1** [pedido: "Clique, Enter, Espaço ou um toque no nó abrem o painel de detalhe"] — GIVEN um nó WHEN clique, Enter, Espaço ou toque THEN um só painel `detail` aberto (GA-1, GA-2, GA-4).
- **B-2** [pedido: "O foco vai para o título do painel"] — THEN o `h2` com `tabindex=-1` está focado; Esc fecha e o foco volta ao nó (GA-1, GA-2, L-1, L-2).
- **B-3** [pedido: "vira uma seção do painel de detalhe e mantém"] — THEN existe um só `agent-card`, dentro do painel, com os mesmos valores e fontes (GA-1, cartao*, procedencia).
- **B-4** [pedido: "Um toque numa linha da árvore a 390 também abre"] — GIVEN 390 WHEN toque na linha THEN painel aberto; Fechar devolve o foco à linha (GA-3).

## Testes por comportamento

Base: GA-1 falha em `painel.getByTestId("agent-card")` toHaveCount(1), recebe 0; GA-2 (Enter e Espaço) falha no toBeFocused do `h2`; GA-3 falha em toHaveCount(1) do botão da linha, recebe 0; GA-4 falha no toBeVisible do agent-card dentro do painel.

## Bordas

- entrada: grupo de irmãos só expande, não abre painel (tests/e2e/grafo-face.spec.ts)
- legado: os valores do cartão não mudam (tests/e2e/cartao.spec.ts)
- colisao: clicar num número da face abre a fonte, não o painel (tests/e2e/cartao-b.spec.ts)
- tempo: abrir de novo o mesmo nó foca o título outra vez (tests/e2e/gesto-abrir.spec.ts)
- falha: n/a — só ids que a árvore tem abrem o painel; não há E/S nova
- real: tests/e2e/gesto-abrir.spec.ts

## Rótulos

- agent-card
- tree-item

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/gesto-abrir.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/gesto-abrir.spec.ts --max-failures=3 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao tests/e2e/contexto-fonte.spec.ts tests/e2e/effort-telas.spec.ts tests/e2e/juiz-tela.spec.ts tests/e2e/papel-estrutural-r.spec.ts tests/e2e/detalhe-layout.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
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
