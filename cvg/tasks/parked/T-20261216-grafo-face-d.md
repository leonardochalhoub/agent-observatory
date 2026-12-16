---
id: T-20261216-grafo-face-d
title: "Grafo: face do nó enxuta, grupo de irmãos e texto legível na abertura"
status: parked
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
  - src/app/globals.css
  - src/lib/graph-layout.ts
creates_paths: []
tests:
  na: "testes já escritos no commit base (grafo-face e os migrados para a face enxuta)"
source_note: "(none)"
created: 2026-12-16T14:00:00Z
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
signed_off_at: 2026-12-16T16:50:30Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
accepted_tier: 1
accepted_attempt_id: 2267671e-8924-40c9-9bca-58b13e9c504b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e77ba83d074aaab07808b8dd94ad003c3eedaf3469cd01953cc32b8932ea5b90
acceptance_record_digest: sha256:3dbd87d52460be8f42d6c855acf0ba6d989c83d2fb8a3218a7e51b4698e601a9
signed_off_sig: hmac-sha256-v3:705d1b9b:3395b00f9c90b27150e46d2d79680e7ccd4b7b866f8a6140f52b9817c7b30e6a
---

# "Grafo: face do nó enxuta, grupo de irmãos e texto legível na abertura"

> **Why:** O texto do grafo fica em cerca de 7 px a 1440 com 8 juízes: ilegível.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: 53 de 61 testes passavam; faltavam dois testes meus e as pontas das arestas depois de expandir um grupo
- correcao: testes corrigidos; o desenho das arestas e o reenquadramento foram medidos no navegador e vão no Context
- skill: fabrica-licoes, "o próximo ciclo nasce com o desenho medido"

## Goal

A face do nó mostra só o essencial, mais de 4 irmãos do mesmo papel viram um grupo que expande e nenhum texto do grafo fica abaixo de 12 px na abertura. Pronto quando eval_1 passa.

## Context

`src/components/Graph.tsx` (função `build`) desenha a face; `src/components/AgentCard.tsx` é o cartão do mouse; `src/lib/graph-layout.ts` faz as fileiras e o `openView`. Os testes prontos são `tests/e2e/grafo-face.spec.ts` (leia-o primeiro) e `tests/e2e/grafo.spec.ts` (E-ARCH: 6 irmãos viram um `data-testid="node-group"`; os filhos só aparecem depois do clique, com as arestas de cada um). Não edite testes.

Desenho:
1. Face (`data-testid="node"`): papel (juiz: "Juiz · tipo"; supervisor com `rotulo-supervisor`), título (com a hora quando repete), "modelo · esforço" (esforço: `esforcoTexto(n.effort)`; sem modelo, "não registrado"), "ícone estado: texto" (mantenha o trecho "estado: concluído" e "(inferido)") e o custo como hoje (`node-own-usd`, `node-subtree-usd`, linha "sem workers"). Sai da face: especialista, temperatura, contexto máximo, veredito, passes, início, duração, tipo, ligação.
2. Nada se perde: `AgentCard` ganha "contexto máximo:" (com o `Num` de fonte `contexto` e o selo >200k; sem valor, "não registrado" sem botão) para todos e, no juiz, veredito, passes, tipo, início, duração e "ligação: inferida".
3. Grupo: irmãos (mesmo criador por spawn; juízes: mesma fileira de juízes) com o mesmo papel, mais de 4, viram um só nó com `data-testid="node-group"` (sem `data-testid="node"`): juízes "8 juízes · 6 UPHELD · 2 REFUTED" (veredito = primeira palavra; sem veredito, "sem veredito"), outros "N workers" (o papel no plural); custo somado dos membros com `usd()` (membros sem preço contam como "sem dado", nunca 0). Juízes continuam acima do supervisor. Clique, Enter, Espaço ou toque no grupo expandem (os membros entram, o grupo sai). O grupo não abre o painel de detalhe nem o cartão. Guarde o expandido em estado do componente por execução. Sub-workers de um membro ficam ocultos enquanto o grupo dele está recolhido e aparecem ao expandir. Enter no grupo é tratado no `onKeyDown` do contêiner (o foco fica em `.react-flow__node`), e precisa funcionar com o nó fora da caixa. "Ir ao supervisor" e o layout usam os nós visíveis no momento (os testes expandem e clicam nele). A árvore a 390 continua listando todos.
4. Legibilidade: na abertura, fonte computada × zoom >= 12 px em todo texto dentro de `.react-flow__viewport` (face, grupo, rótulos das arestas). Aumente a fonte e/ou o zoom mínimo do `openView` (hoje 0,48 e 0,7). Sub-workers devem aparecer na abertura quando couberem.

CSS só `var(--...)`, sem animação.

Ponto de partida: aplique o diff de `factory/patches/grafo-face-c2.patch` (leia o arquivo e faça as mesmas edições). Depois, o que falta, já medido no navegador:

a. Arestas de delegação e retorno com `getSmoothStepPath` (no lugar de `getBezierPath`): o trecho final reto deixa a ponta igual em todas; assim o grupo de 6 passa no E-ARCH. Mantenha a ponta 28.
b. Cada retorno chega num ponto próprio: `RETORNOS` com pelo menos 8 valores distintos, todos dentro da largura do cartão (ex.: 40, -40, 64, -64, 88, -88, 104, -104).
c. Depois de expandir um grupo, reenquadre uma vez (com as alturas já medidas) para os membros não ficarem fora da caixa.
d. Em `tree-main` a 1280x720 a fileira do sub-worker fica fora da caixa (E-ARCH: "ponta sem área visível"). Faça a abertura caber todas as fileiras quando possível sem texto abaixo de 12 px: reduza a fonte do nó e dos rótulos (hoje 18px) e/ou o vão entre fileiras, com zoom mínimo suficiente para fonte x zoom >= 12.

## Pedido do dono

"a face do nó mostra só: título (nome legível, com a hora quando repete), papel, \"modelo · esforço\", estado (ícone e texto) e custo;"
"irmãos do mesmo papel acima de 4 viram um nó de grupo recolhido"
"que expande com clique, Enter ou toque. Regra do dono mantida: juízes acima do supervisor;"
"na abertura, nenhum texto do grafo fica abaixo de 12 px computados × zoom."

## Behavior

- **B-1** [pedido: "a face do nó mostra só"] — GIVEN um nó THEN a face traz só papel, título, modelo · esforço, estado e custo (F-1).
- **B-2** [pedido: "e custo"] — GIVEN o que saiu da face THEN continua no cartão do agente (F-2, contexto-fonte).
- **B-3** [pedido: "viram um nó de grupo recolhido"] — GIVEN mais de 4 irmãos THEN um grupo com contagem, vereditos e custo somado (F-3, F-5, E-ARCH).
- **B-4** [pedido: "que expande com clique, Enter ou toque"] — GIVEN o grupo WHEN clique, Enter ou toque THEN os membros aparecem (F-3, F-4, F-7).
- **B-5** [pedido: "nenhum texto do grafo fica abaixo de 12 px"] — GIVEN o mock grande na abertura THEN todo texto >= 12 px na tela (F-6).

## Testes por comportamento

Base: F-1 (a face contém "especialista"), F-2 (cartão sem "contexto máximo"), F-3/F-4/F-6/F-7 (node-group inexistente), F-5 passa já (guarda).

## Bordas

- entrada: até 4 irmãos não agrupam (tests/e2e/grafo-face.spec.ts)
- legado: agente sem contexto não tem botão (tests/e2e/contexto-fonte.spec.ts)
- colisao: nós e grupos nunca se cruzam (tests/e2e/grafo-layout.spec.ts)
- tempo: atualização ao vivo não recolhe o grupo nem move nós (tests/e2e/ao-vivo.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-face.spec.ts

## Rótulos

- workers
- juízes
- contexto máximo

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-face.spec.ts tests/e2e/grafo.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-enquadramento.spec.ts tests/e2e/grafo-um-no.spec.ts tests/e2e/grafo-arestas.spec.ts tests/e2e/grafo-status.spec.ts tests/e2e/contexto-fonte.spec.ts tests/e2e/cartao.spec.ts tests/e2e/cartao-c.spec.ts tests/e2e/cartao-agente.spec.ts tests/e2e/cartao-temperatura.spec.ts tests/e2e/cartao-papel.spec.ts --max-failures=3; }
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
