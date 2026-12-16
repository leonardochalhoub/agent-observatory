---
id: T-20261216-grupo-irmaos-c2
title: "Grafo: irmãos do mesmo papel viram grupo"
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
signed_off_at: 2026-12-16T22:32:30Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T23:16:13Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:2f9d77b56778445f20eb7a6ba6ac14dcbe52e8a82d922381fa88f09040690cf7
accepted_tier: 1
accepted_attempt_id: 8c1ffa9b-83d6-4fe1-9d33-9709cf696a53
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2f9d77b56778445f20eb7a6ba6ac14dcbe52e8a82d922381fa88f09040690cf7
acceptance_record_digest: sha256:c9888fe1547c1735409420dbc5d5c747aefdc424e14256fb408903be1fa8b0b4
---



# "Grafo: irmãos do mesmo papel viram grupo"

> **Why:** 8 juízes e 53 workers abrem como 61 nós ilegíveis.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o código ficou verde, mas um apoio de teste do supervisor (expandirGrupos) apertava Enter uma vez só, durante a remedição, e o aceite falhou até o limite duro
- correcao: o apoio repete o Enter até o grupo expandir (30/30 em grafo-layout)
- skill: fabrica-licoes, "teste espera o evento, nunca um disparo único"

## Goal

Mais de 4 irmãos do mesmo papel viram um nó de grupo que expande. Pronto quando eval_1 passa (inclui o E-ARCH, `grafo.spec.ts`).

## Context

O código já foi escrito e passou no eval no ciclo anterior: `factory/patches/grupo-irmaos-c1.patch` é o diff exato de `src/components/Graph.tsx` contra este branch. Leia-o e faça as mesmas edições (com Edit; não precisa de git). Não mude mais nada. O texto abaixo descreve o que o diff faz.

Só `src/components/Graph.tsx`. Não edite testes. Sem npm: não tente rodar testes. O diff traz os tipos `Arv/No/Item`, as funções `agrupar` e `resumo`, o `data-testid="node-group"`, `expandir`, `useAgentCard((id) => Number(id) > 0)`. A face do nó já foi feita: não mexa nela, nem em fonte ou CSS.

1. `build` recebe os grupos abertos; layout e arestas usam os itens visíveis; títulos com hora usam `tree.nodes`.
2. A lista em árvore (tela estreita: `arvore.supervisor/juizes/trabalhadores`) continua com TODOS os agentes: calcule-a sobre `layoutGraph(tree.root, tree.nodes, tree.edges)`, não sobre os itens agrupados.
3. Estado dos grupos abertos por execução (`Record<run, Set<chave>>`), para a atualização ao vivo não recolher.
4. Clique, toque, Enter e Espaço no grupo expandem; o grupo não abre cartão nem detalhe. Enter/Espaço são tratados no `onKeyDown` do contêiner (foco em `.react-flow__node`) com `preventDefault`.
5. Depois de expandir, reenquadre uma vez, já com as alturas medidas (zere `enquadradaEm.current` no `expandir` e inclua o que for preciso nas dependências do efeito para ele rodar quando as novas alturas chegarem).
6. Arestas de delegação e retorno com `getSmoothStepPath` no lugar de `getBezierPath`; `const RETORNOS = [40, -40, 64, -64, 88, -88, 104, -104];`.
7. O `subtreeRunning` do cartão usa `tree.nodes`.

## Pedido do dono

"irmãos do mesmo papel acima de 4 viram um nó de grupo recolhido, por exemplo \"8 juízes · 6 UPHELD · 2 REFUTED\", com o custo somado; o grupo expande com clique, Enter ou toque; os juízes continuam acima do supervisor"

## Behavior

- **B-1** [pedido: "viram um nó de grupo recolhido"] — GIVEN mais de 4 irmãos do mesmo papel THEN um grupo com contagem, vereditos e custo somado, juízes acima do supervisor (F-3, F-5, E-ARCH).
- **B-2** [pedido: "o grupo expande com clique, Enter ou toque"] — GIVEN o grupo WHEN clique, Enter ou toque THEN os membros aparecem, com as arestas e as pontas (F-3, F-4, F-7, E-ARCH).

## Testes por comportamento

Base: F-3, F-4, F-7 falham porque `node-group` não existe; E-ARCH falha em `toHaveCount(1)` de `node-group`; F-5 passa (guarda).

## Bordas

- entrada: até 4 irmãos não agrupam (tests/e2e/grafo-face.spec.ts)
- legado: a árvore a 390 lista todos (tests/e2e/arvore-390.spec.ts)
- colisao: nós e grupos não se cruzam (tests/e2e/grafo-layout.spec.ts)
- tempo: atualização ao vivo não recolhe o grupo (tests/e2e/ao-vivo.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-face.spec.ts

## Rótulos

- node-group

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/{grafo,grafo-face,grafo-layout,grafo-abertura,grafo-enquadramento,grafo-um-no,grafo-zoom,cartao,procedencia,arvore-390}.spec.ts --max-failures=3; }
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
