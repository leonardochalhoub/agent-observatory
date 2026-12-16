---
id: T-20261216-grafo-enquadramento-c2
title: "Grafo: sem cabeçalho repetido, controles numa barra própria e abertura sem cortar nó"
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
  - src/lib/graph-layout.ts
creates_paths: []
tests:
  na: "testes já escritos no commit base (grafo-enquadramento e os ajustados)"
source_note: "(none)"
created: 2026-12-16T10:26:59Z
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
signed_off_at: 2026-12-16T10:29:06Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T10:59:00Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:226421a66ce7afb6023ba3cbd9a2e2474240456a21f8e2d7dcac1d453a7c508c
accepted_tier: 1
accepted_attempt_id: 20070543-70a5-469f-856d-e26737470adc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:226421a66ce7afb6023ba3cbd9a2e2474240456a21f8e2d7dcac1d453a7c508c
acceptance_record_digest: sha256:08bb59592cf82f805f0a9e512492b2454c1d532bb307c906238d028d52f945d9
---

# "Grafo: sem cabeçalho repetido, controles numa barra própria e abertura sem cortar nó"

> **Why:** As linhas antigas acima da caixa repetem o cabeçalho, os botões cobrem juízes e os juízes das pontas abrem cortados.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O grafo perde as linhas repetidas acima da caixa, os botões saem de cima dos nós e a abertura não corta nó na borda. Pronto quando eval_1 passa.

## Context

- Um ciclo anterior deixou o código verde em todos os testes; o diff está em `/home/leochalhoub/.local/share/agent-observatory-specs/enquadramento-c1.patch` (só `src/`). Leia-o e aplique as mesmas mudanças com Edit.
- Em `src/components/Graph.tsx`: remova o `div.grafo-resumo` inteiro (`graph-header`, `ESTIMATIVA` se ela já aparecer em outro lugar da tela, `graph-total`, `graph-judges`) e o código que só servia a ele. O total fica só no cabeçalho (`cab-total` em `RunTabs.tsx`, não mude). Se `tests/e2e/procedencia.spec.ts` ou `totais.spec.ts` exigirem o texto da estimativa, mantenha só a linha `ESTIMATIVA`.
- Os botões "Aproximar", "Afastar", "Centralizar tudo" e "Ir ao supervisor" saem do `Panel` para uma barra `data-testid="graph-controls"` acima da caixa `data-testid="graph"`, fora dela. A altura da caixa continua sendo a janela menos o que está acima dela.
- Abertura (`openView` e o layout em `src/lib/graph-layout.ts`, fileiras próprias, sem dagre): mostrar inteiros o supervisor, a fileira de juízes (8 no caso real) e a primeira fileira de workers, e nenhum nó que apareça na horizontal pode ficar cortado pela borda. Com até 12 juízes, fileira de 6 resolve; `tests/e2e/grafo-abertura.spec.ts` (83 juízes) exige no máximo 7 fileiras de juízes e continua verde. O zoom mínimo de abertura pode baixar, desde que o cartão do supervisor fique com 104 px ou mais na tela. Sub-workers ficam abaixo de todas as fileiras de workers: para eles vale só não cortar na horizontal.
- `tests/unit/graph-layout.spec.ts`, `ao-vivo` e `grafo-layout` continuam verdes. Não edite testes.

## Ciclo anterior

- causa: um teste ajustado pelo supervisor terminava antes da resposta simulada (rotulos-grafo).
- correcao: o teste espera o nó; o executor parte do diff anterior.
- skill: fabrica-licoes, Painel (teste espera o elemento).

## Pedido do dono

"remover as linhas antigas acima da caixa"
"Os totais ficam só no cabeçalho, com a mesma procedência"
"zoom, centralizar e \"Ir ao supervisor\" numa barra própria, fora da área dos nós; nunca cobrem um nó;"
"na abertura, enquadrar o supervisor e a primeira fileira de cada nível, sem cortar nó na borda."

## Behavior

- **B-1** [pedido: "Os totais ficam só no cabeçalho, com a mesma procedência"] — GIVEN uma execução THEN não há graph-header, graph-total nem graph-judges (Q-1).
- **B-2** [pedido: "fora da área dos nós; nunca cobrem um nó;"] — GIVEN o grafo THEN a barra de controles não cruza a caixa do grafo (Q-2).
- **B-3** [pedido: "sem cortar nó na borda."] — GIVEN o grafo grande WHEN abre THEN supervisor, juízes e a primeira fileira de workers estão inteiros (Q-3, grafo-abertura).

## Testes por comportamento

B-1: Q-1, juiz-tela, grafo-um-no, grafo-tela, rotulos-grafo, papel-estrutural-r; B-2: Q-2; B-3: Q-3 e grafo-abertura.

## Bordas

- entrada: execução de um nó só (tests/e2e/grafo-um-no.spec.ts)
- legado: totais do cabeçalho com procedência (tests/e2e/totais.spec.ts)
- colisao: nenhum par se sobrepõe (tests/e2e/grafo-layout.spec.ts)
- tempo: ao vivo não move nós (tests/e2e/ao-vivo.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-enquadramento.spec.ts

## Rótulos

- Total (com juízes)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-enquadramento.spec.ts && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-enquadramento.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/ao-vivo.spec.ts tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-um-no.spec.ts tests/e2e/grafo-tela.spec.ts tests/e2e/rotulos-grafo.spec.ts tests/e2e/papel-estrutural-r.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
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

- Os testes já escritos.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
