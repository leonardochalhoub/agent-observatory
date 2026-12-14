---
id: T-20261214-grafo-abertura
title: "Grafo abre enquadrado no supervisor"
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
  - tests/e2e/grafo-abertura.spec.ts
creates_paths: []
source_note: "Pedido do dono, folha grafo-abertura."
created: 2026-12-14T03:11:11Z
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
signed_off_at: 2026-12-14T03:12:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3430985603d45e6c6b7274786db63fab55665d10fcb91ee9d332ed3c46c37bf8
accepted_by: leochalhoub
accepted_at: 2026-12-14T03:25:24Z
accepted_tier: 1
accepted_attempt_id: ec95f332-a01d-4dcf-8dc6-9805b39a1f78
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3430985603d45e6c6b7274786db63fab55665d10fcb91ee9d332ed3c46c37bf8
acceptance_record_digest: sha256:27b4322684a63251571294b8a3f0c02e9635b496a0f1116408b9f5144ffa1792
---

# "Grafo abre enquadrado no supervisor"

> **Why:** com 83 juízes a tela abre só com juízes; supervisor e workers ficam 14 fileiras abaixo.

---

## Goal

O grafo abre no supervisor, com juízes acima e workers abaixo à vista. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

`src/lib/graph-layout.ts` é o layout puro (`layoutGraph`, `openView`); `src/components/Graph.tsx` desenha com @xyflow/react; estilos em `src/app/globals.css`. Os testes já estão escritos (`tests/unit/graph-layout.spec.ts`, `tests/e2e/grafo-abertura.spec.ts`).

---

## Pedido do dono

"Pedido do dono: juízes em cima, supervisor, workers, sub-workers; um nó por agente, nada agrupado nem escondido; botões de zoom e 'centralizar tudo'. Entrega: abre enquadrado no supervisor, vendo a fileira de juízes mais próxima e a primeira de workers; muitos juízes usam mais colunas e cartão mais compacto (menos fileiras), detalhe no hover ou foco; botão para ir ao supervisor. 'Centralizar tudo' continua mostrando tudo. Juiz sem papel legível: o rótulo 'judge' vira algo em português com o modelo."

---

## Behavior

- **B-1** [pedido: "muitos juízes usam mais colunas e cartão mais compacto (menos fileiras)"] — `layoutGraph` devolve também `compact` (verdadeiro com mais de 6 juízes). Compacto: fileiras de juízes com 12 nós, passo x 120, cartão de 112 de largura (nó com `style` width 112), x deslocado em +19 para o centro da fileira cair no centro do supervisor; passo y 70 entre fileiras de juízes e 90 da última até o supervisor. O cartão compacto mostra só "juiz", veredito (se houver) e o nome, com altura que não passa de 60px. Com até 6 juízes nada muda (6 por fileira, cartão completo, 340). Workers e sub-workers seguem 6 por fileira, 200 e 260.
- **B-2** [pedido: "detalhe no hover ou foco"] — no modo compacto, passar o mouse ou focar (teclado) o nó do juiz mostra, num `Panel` do @xyflow/react (embaixo à esquerda, `data-testid="judge-detail"`, fora da escala do zoom), tudo que o cartão completo mostraria; some ao sair ou desfocar. O cartão compacto mantém o mesmo texto completo no DOM, escondido visualmente (leitor de tela).
- **B-3** [pedido: "abre enquadrado no supervisor, vendo a fileira de juízes mais próxima e a primeira de workers"] — `openView(nós, largura, altura)` (nós com `layer`, `x`, `y`): janela do topo da fileira de juízes mais próxima (maior y da camada 0; sem juízes, o supervisor) até a primeira fileira de camada >= 2 mais 200 (sem workers, supervisor mais 200); zoom = min(1, max(0.7, min((altura-32)/alturaDaJanela, largura/(larguraDaPrimeiraFileiraDeWorkers+32)))), largura da fileira = extensão em x mais 150; x = largura/2 - 75*zoom; y = 16 - topo*zoom. O supervisor é o nó da camada 1 (sem ele, o primeiro nó).
- **B-4** [pedido: "botão para ir ao supervisor"] — botão `type="button"` com texto "Ir ao supervisor" no mesmo painel, que reaplica `openView` no grafo atual. Os botões "Aproximar", "Afastar" e "Centralizar tudo" continuam iguais; "Centralizar tudo" mostra todos os nós.
- **B-5** [pedido: "o rótulo 'judge' vira algo em português com o modelo"] — nó da camada 0 cujo nome é "judge" (qualquer caixa) mostra "avaliador <modelo>", ou "avaliador sem modelo registrado"; outros nomes ficam como estão.
- **B-6** [pedido: "um nó por agente, nada agrupado nem escondido"] — todos os nós continuam desenhados, sem sobreposição; camadas e arestas não mudam.

---

## Bordas

- entrada: `?run` inexistente ou não listado segue em "Execução não encontrada" (tests/e2e/grafo-tela.spec.ts)
- legado: n/a — sem mudança de banco nem de arquivo
- colisao: juízes com o mesmo nome "judge" têm posição e detalhe pelo id (eval_1)
- tempo: ordem das fileiras é a de entrada; atualização ao vivo não reenquadra (eval_1)
- falha: n/a — sem I/O novo
- real: prévia com a execução 37 (83 juízes), vista do Windows (tests/e2e/grafo-abertura.spec.ts e conferência da prévia)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4 B-5 B-6
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run tests/unit/graph-layout.spec.ts && npx playwright test grafo-abertura grafo-zoom grafo-tela cartao-agente juiz-tela --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de grafo-abertura
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
