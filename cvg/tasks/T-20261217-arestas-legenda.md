---
id: T-20261217-arestas-legenda
title: "Arestas sem rótulo e legenda de traços"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind"
source_note: "(none)"
created: 2026-12-17T07:00:00Z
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
signed_off_at: 2026-12-17T06:57:23Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T07:12:06Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:0a1b04f4c2e9bad7840a2cc2bd28c6dbd7f91ff6b582df385f7d41375564f8b0
accepted_tier: 1
accepted_attempt_id: fe01cc74-579e-4596-849c-7f5fe9d5220e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0a1b04f4c2e9bad7840a2cc2bd28c6dbd7f91ff6b582df385f7d41375564f8b0
acceptance_record_digest: sha256:c3cd297fd19a5fb0bbb4977cbc41ee9b47500133662e18c9fd184c0938ccd7e2
---

# "Arestas sem rótulo e legenda de traços"

> **Why:** As arestas do grafo carregam texto ("delegou", "avalia") que cobre nós e polui o desenho; o Designer quer arestas limpas e uma legenda única com a amostra de cada traço.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Nenhuma aresta tem texto. Uma legenda única, dentro da caixa do grafo no canto inferior esquerdo, mostra a amostra de cada traço (cheia = delegou; tracejada = retorno; pontilhada = avaliação; handoff e participação só quando existirem na execução) e substitui a frase "Linha cheia: delegou…" acima do grafo. O tipo da ligação vai no `aria-label` da aresta. Pronto quando eval_1 passa.

## Context

Leia `src/components/Graph.tsx` (`LABEL`, `Criacao`, `flowEdges`, o bloco `graph-bar`/`graph-legend`) e `src/app/globals.css` (`.graph`, `.graph .react-flow__edge-text`). Não edite testes; não rode npm nem npx.

1. **Sem texto na aresta**: `Criacao` e as arestas comuns não passam mais `label`/`labelX`/`labelY` ao `BaseEdge`; cada aresta ganha `ariaLabel` com o rótulo do tipo: `spawn` "delegou", `handoff` "passou a tarefa", `participated` "participou", `evaluation` "avaliação" (mais " · em andamento" quando o destino está rodando, como hoje). Apague a regra `.graph .react-flow__edge-text` do CSS.
2. **Um traço por tipo, o mesmo na aresta e na legenda** (constante única `TRACO`): spawn (ida) sem tracejado (`none`); retorno `6 4`; evaluation `2 3`; handoff `10 3 2 3`; participated `1 4`. A aresta de delegação continua com ida cheia e retorno ao lado; a espessura da aresta ativa não muda.
3. **Legenda**: fora o `<p data-testid="graph-legend">` que está acima do grafo. A caixa `.graph` vira coluna (`display:flex; flex-direction:column`): dentro dela o React Flow fica numa `<div className="grafo-area">` (`flex:1; min-height:0; position:relative`) e, abaixo, um `<ul className="legenda" data-testid="graph-legend">` (`flex:none`, itens em linha com quebra, fonte 14 px, borda superior, fundo da caixa). Assim a legenda fica dentro da caixa, no canto inferior esquerdo, e nunca cobre nó (o React Flow só pinta na área acima dela).
   - Cada item: `<li data-testid="legenda-item" data-kind="K">` com um `<svg width=32 height=8 aria-hidden>` que traz `<line x1=0 x2=32 y1=4 y2=4 stroke="var(--muted)" strokeWidth=2 strokeDasharray={TRACO[K]}/>` e o nome: `spawn` "delegou", `retorno` "retorno", `evaluation` "avaliação", `handoff` "passou a tarefa", `participated` "participou".
   - Só os tipos presentes nas arestas desenhadas, nesta ordem: spawn e retorno (juntos, quando há alguma delegação), evaluation, handoff, participated.
   - O enquadramento de abertura (`openView`) e `open()` medem a `.grafo-area` (`clientWidth`/`clientHeight`), não a caixa inteira; guarde isso numa função `area()`.

## Pedido do dono

"Nenhum rótulo de texto nas arestas, nem 'avalia' nem 'delegou'. Uma legenda única, com a amostra de cada traço: cheia = delegou; tracejada = retorno; pontilhada = avaliação. Handoff e participação entram só quando existirem na execução. A legenda fica dentro da caixa do grafo, no canto inferior esquerdo. Ela substitui a frase 'Linha cheia: delegou. Linha tracejada: ...' acima do grafo. O tipo da ligação vai no aria-label da aresta."

## Behavior

- **B-1** [pedido: "Nenhum rótulo de texto nas arestas, nem 'avalia' nem 'delegou'"] — THEN nenhuma aresta tem texto e a frase antiga some (R-1).
- **B-2** [pedido: "O tipo da ligação vai no aria-label da aresta"] — THEN cada aresta tem o `aria-label` do seu tipo (R-2).
- **B-3** [pedido: "Handoff e participação entram só quando existirem na execução"] — THEN a legenda lista só os tipos presentes, cada um com `stroke-dasharray` diferente (R-3).
- **B-4** [pedido: "uma legenda única, com a amostra de cada traço"] — THEN a amostra de cada item é o traço da aresta do mesmo tipo (R-4).
- **B-5** [pedido: "dentro da caixa do grafo, no canto inferior esquerdo"] — THEN a 1440 e a 390 px a legenda está dentro da caixa, no canto inferior esquerdo, sem cruzar nó (R-5, grafo-arestas A-2).

## Testes por comportamento

Base (mensagem medida): R-1 "expect(received).toEqual(expected) — Expected: [] Received: [\"delegou\", \"avalia\", …]" (a aresta tem texto); R-2 "spawn=Edge from 23 to 35 — Expected: \"delegou\" Received: \"Edge from 23 to 35\""; R-3 e R-4 "toEqual — a legenda não tem itens (`legenda-item`)"; R-5 "expect(received).toBeLessThan(expected) — Expected: < 40 Received: 508.875" (a 1440; 364 a 390: a legenda está acima do grafo); A-3 "toHaveAttribute aria-label /em andamento/ Received: \"Edge from 23 to 35\""; grafo-tela "toBeAttached: element(s) not found" nas duas arestas. Verdes no protótipo: arestas-legenda (6), grafo-arestas, grafo-tela, grafo, grafo-layout, grafo-face, grupo-lista.

Migração dos e2e antigos (feita nos testes do bind, sem perder asserção de dado): `grafo-arestas.spec.ts` A-2 (a legenda diz delegou e retorno) e A-3 (o estado "em andamento" passa a ser lido no `aria-label`), `grafo-tela.spec.ts` (o rótulo "delegou" e "avalia" passa a ser o `aria-label` da aresta), `grafo.spec.ts` e `app.ts` (o desenho da legenda fica fora da contagem de traços do grafo).

## Bordas

- entrada: execução só com participação (codex-exec) lista só "participou" (tests/e2e/arestas-legenda.spec.ts)
- legado: seta em toda aresta e retorno tracejado continuam (tests/e2e/grafo.spec.ts)
- colisao: a legenda não cobre nenhum nó a 1440 nem a 390 (tests/e2e/arestas-legenda.spec.ts)
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/arestas-legenda.spec.ts

## Rótulos

- graph-legend
- legenda-item
- edge

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/arestas-legenda.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/arestas-legenda.spec.ts tests/e2e/grafo-arestas.spec.ts tests/e2e/grafo-tela.spec.ts tests/e2e/grafo.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 240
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

- Screenshot do grafo da execução 77 a 1440 com a legenda.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.
- Não deixe texto dentro de aresta.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)

