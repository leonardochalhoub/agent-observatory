---
id: T-20261221-juiz-raiz-grafo-b
title: "O juiz aberto por id desenha o próprio grafo, sem quebrar a página"
titulo: "Juiz aberto por id não quebra o grafo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/lib/graph-layout.ts
  - tests/e2e/abrir-trace.spec.ts
  - factory/golden/grafo-layout.jsonl
creates_paths:
  - tests/unit/grafo-raiz-juiz.spec.ts
source_note: "F11 correção: e2e completo achou que abrir o juiz por id (3c) derruba a página com `reading 'y'`"
created: 2026-12-21T14:00:00Z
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
execution_backend: any
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T23:07:54Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T23:55:38Z
evidence_refs: []

tests:
  paths:
    - tests/unit/grafo-raiz-juiz.spec.ts
    - tests/e2e/abrir-trace.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:12dd47a718cb8a6788c0608b20ab6e85a199a399121a7d04b970fe0287a2ffdf
accepted_tier: 1
accepted_attempt_id: 34c60976-a235-4367-b0f9-35d56c3edeaf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:12dd47a718cb8a6788c0608b20ab6e85a199a399121a7d04b970fe0287a2ffdf
acceptance_record_digest: sha256:27dd1bf80d05f5e5c43831eb9c98e10a9436fe297bda8db7fc7b8964db8fdc17
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Juiz aberto por id não quebra o grafo

## Pedido do dono
eu quero ver a nível de task a arquitetura completa. Posso olhar execuções separadas, sim. Mas também quero visão por task

## Behavior
- **B-1** — `layoutGraph(root, nodes, edges)` com a raiz sendo um juiz (`role: "judge"`) devolve a raiz como nó, na camada 1 (a do supervisor), em vez de um grafo vazio; com isso `/?run=<id do juiz>` mostra o `graph` com o juiz e não a tela "This page couldn't load" [pedido: "Posso olhar execuções separadas"]
- **B-2** — Quando a raiz não é juiz nada muda: o juiz que não é a raiz segue na camada 0, acima do supervisor, com a aresta de avaliação como antes (o dataset dourado do layout, com a única mudança do caso "juiz sem supervisor" que passa de grafo vazio a `{9: 1}`, e os e2e do grafo seguem iguais) [pedido: "a arquitetura completa"]

## Context
`layoutGraph` em `src/lib/graph-layout.ts` monta `judges` com todos os nós de `role === "judge"` e `agents` com o resto, e só coloca em camadas quem está em `agents` ou os juízes ligados a uma raiz em `agents`. Quando o trace aberto é o do próprio juiz (a raiz é o juiz), `agents` fica vazio, nenhum nó é posicionado e `openView` lê `positions[0].y` de uma lista vazia. A correção mínima é a raiz não contar como juiz em `judges` (`n.id !== root`), de modo que ela entre em `agents` e ganhe a camada 1. O caso dourado `juiz sem supervisor` (`factory/golden/grafo-layout.jsonl`, linha 4) já foi atualizado de `layers: {}` para `{"9": 1}`: é o mesmo comportamento da raiz juiz, antes fixado como grafo vazio.

## Goal
Abrir um juiz por id mostra o grafo dele em vez de derrubar a página.

## Mensagens esperadas na base (medidas antes do bind)
- `grafo-raiz-juiz` GJ-1 falha na base: `AssertionError: expected [] to deeply equal [ 7 ]`; GJ-2 já passa (guarda). `abrir-trace` ATE-3 falha na base: `getByTestId('graph')` não aparece e a página mostra "This page couldn't load" (`TypeError: Cannot read properties of undefined (reading 'y')`). `graph-layout` (dataset dourado) falha na base em `juiz sem supervisor`: `expected {} to deeply equal { '9': 1 }`.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: raiz juiz sem outros nós e raiz juiz com sub-nós (tests/unit/grafo-raiz-juiz.spec.ts, eval_1)
- legado: o dataset dourado e os e2e do grafo seguem iguais (tests/unit/graph-layout.spec.ts, eval_1)
- colisao: n/a — função pura
- tempo: n/a — função pura
- falha: n/a — função pura, sem I/O
- real: n/a — conferido pelo supervisor na prévia

## Success Criteria

```bash
# eval_1: layout com raiz juiz e guarda do layout
eval_1() {
  test -f tests/unit/grafo-raiz-juiz.spec.ts && npx vitest run tests/unit/grafo-raiz-juiz.spec.ts tests/unit/graph-layout.spec.ts
}
# eval_2: o juiz abre por id no navegador e o grafo segue igual
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/grafo-raiz-juiz.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abrir-trace.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/grafo-face.spec.ts; }
# eval_3: tipos
eval_3() {
  npm run typecheck
}
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a raiz juiz entra no grafo; o layout segue igual"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "o juiz abre por id no navegador; o grafo segue igual"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 240
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
eval_3
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/grafo-raiz-juiz.spec.ts`, `tests/e2e/abrir-trace.spec.ts`, `factory/golden/grafo-layout.jsonl` ou qualquer outro teste
- mudar `Graph.tsx` ou o servidor

## Do-Not-Touch
- `src/components/*.tsx`, `src/server/*`, os testes e o dataset dourado

## Open Questions
(none)
