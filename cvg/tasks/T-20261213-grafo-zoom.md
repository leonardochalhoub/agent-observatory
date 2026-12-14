---
id: T-20261213-grafo-zoom
title: "Grafo legível com fileiras e zoom"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/lib/graph-layout.ts
  - src/components/Graph.tsx
  - src/app/globals.css
  - tests/unit/graph-layout.spec.ts
  - tests/e2e/grafo-zoom.spec.ts
creates_paths: []
source_note: "Pedido do dono, folha grafo-zoom (R11) mais legibilidade."
created: 2026-12-13T23:30:00Z
signed_off: true
accepted: true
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
signed_off_at: 2026-12-14T02:21:18Z
signed_off_sig: hmac-sha256-v3:705d1b9b:88618d56a88e367db8fc4ab0bb8b4783d1466bae1874eb082dc0638e1a99aa29
accepted_by: leochalhoub
accepted_at: 2026-12-14T02:22:15Z
accepted_tier: 1
accepted_attempt_id: 195afd81-c240-41e6-aef2-d3d33044ecc4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:88618d56a88e367db8fc4ab0bb8b4783d1466bae1874eb082dc0638e1a99aa29
acceptance_record_digest: sha256:e42b85c9b0fd267a68c2c26f01e11097e4d6415aab220695402ec3eb29bec916
---

# "Grafo legível com fileiras e zoom"

> **Why:** com 51 workers numa única fileira os cartões ficam ilegíveis.

---

## Goal

O grafo abre legível e se navega por botões, arraste e rolagem. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

`src/lib/graph-layout.ts` é o layout puro; `src/components/Graph.tsx` desenha com @xyflow/react. Os testes já estão escritos (`tests/unit/graph-layout.spec.ts`, `tests/e2e/grafo-zoom.spec.ts`).

---

## Pedido do dono

"camada com muitos nós quebra em várias fileiras mantendo a ordem de camadas (juízes em cima, supervisor centralizado, workers, sub-workers abaixo de todas as fileiras de workers); botões acessíveis aproximar, afastar e 'centralizar tudo'; abre enquadrado e com texto legível (rolar/arrastar para ver o resto). Um nó por agente, nada agrupado nem escondido."

---

## Behavior

- **B-1** [pedido: "camada com muitos nós quebra em várias fileiras mantendo a ordem de camadas"] — `layoutGraph` quebra cada camada em fileiras de no máximo 6 nós, na ordem de entrada; x = (posição na fileira - (nós na fileira - 1)/2) * 200, então toda fileira é centrada em x=0 (supervisor centralizado); y já é o valor final em pixels: as fileiras se empilham de cima para baixo (camada 0, 1, 2, 3+), avançando 340 depois de uma fileira de juízes e 260 depois das outras. `Graph.tsx` usa x e y sem multiplicar nem deslocar (saem `SPREAD` e `JUDGE_LIFT`). As camadas, as arestas e um nó por agente não mudam.
- **B-2** [pedido: "botões acessíveis aproximar, afastar e 'centralizar tudo'"] — três `<button type="button">` dentro do grafo (`Panel` do @xyflow/react), com nomes acessíveis exatos "Aproximar", "Afastar" e "Centralizar tudo" (este com o texto visível), que chamam zoomIn, zoomOut e fitView (todos os nós visíveis; `minZoom` 0.05), legíveis no tema claro e no escuro.
- **B-3** [pedido: "abre enquadrado e com texto legível (rolar/arrastar para ver o resto)"] — `openView(posicoes, largura, altura)`, exportada de `graph-layout.ts`, devolve `{x, y, zoom}`: caixa do grafo = posições mais um cartão de 150x260; fit = min(largura/(larguraDaCaixa+32), altura/(alturaDaCaixa+32)); zoom = min(1, max(0.85, fit)); x = largura/2 - 75*zoom (coluna do supervisor no centro); y = 16 - menorY*zoom. `Graph.tsx` aplica isso com `setViewport` no `onInit` (no lugar de `fitView`), medindo o contêiner; o `ReactFlow` leva `key={run}` para outra execução reenquadrar; `panOnScroll` faz a roda mover (ctrl+roda ou pinça aproximam) e arrastar move. Atualização ao vivo não reenquadra.
- **B-4** [pedido: "Um nó por agente, nada agrupado nem escondido"] — todos os nós continuam desenhados (sem `onlyRenderVisibleElements`, sem agrupar).

---

## Bordas

- entrada: `?run` inexistente ou não listado segue em "Execução não encontrada" (tests/e2e/grafo-tela.spec.ts)
- legado: n/a — sem mudança de banco nem de arquivo
- colisao: nomes repetidos não mudam a posição, que vem do id e da ordem (eval_1)
- tempo: ordem das fileiras é a ordem de entrada (eval_1)
- falha: n/a — sem I/O novo
- real: prévia com a execução de mais workers, vista do Windows (tests/e2e/grafo-zoom.spec.ts e conferência da prévia)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run tests/unit/graph-layout.spec.ts && npx playwright test grafo-zoom grafo-tela cartao-agente juiz-tela --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de grafo-zoom
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120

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
  timeout_minutes: 20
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

Descartar as mudanças nos caminhos declarados.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha.

---

## Anti-Patterns

- **Não mude os testes já escritos; corrija o código.**
- **Só dado sintético em fixtures.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
