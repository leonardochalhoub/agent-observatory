---
id: T-20261220-abrir-filho-c2
title: "Abrir por link a execução despachada, com a linha Parte de (F8b-1, ciclo c2)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []
tests:
  na: "testes do supervisor, commitados antes do bind"

touches_paths:
  - src/components/openable.ts
  - src/server/metrics.ts
  - src/components/RunTabs.tsx
  - src/components/Graph.tsx
  - src/components/Timeline.tsx
  - src/app/globals.css
creates_paths: []
source_note: "(none)"
created: 2026-12-20T21:14:44Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T21:38:11Z
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-20T21:15:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:68ac139897b3296f0a4fc2a03da7dc30da4256ce08ff8185964357eb25d41105
accepted_tier: 1
accepted_attempt_id: 09da1494-cbc1-472e-ad12-dabf4fc21180
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:68ac139897b3296f0a4fc2a03da7dc30da4256ce08ff8185964357eb25d41105
acceptance_record_digest: sha256:1d36360cd039dbda1ab661e962a25bc9066521eff15753d27d35beea1edadc43
---

# "Abrir por link a execução despachada, com a linha Parte de (F8b-1, ciclo c2)"

> **Why:** O link do exemplo do mirante (/?run=3500) mostra Execução não encontrada: a 3500 é filha (aresta spawn de origem dispatch) da sessão coordenadora e a tela só abre raízes (`openable` recusa `child`). O dono precisa abri-lo pelo Windows. Protótipo descartável, fora da árvore, provou os testes e a suíte da área (215 e2e verdes e 479 unit).

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o c1 (Haiku 5.5 high) chegou a GREEN na 1ª iteração, mas o relógio já tinha 25 min de spec e 8 min perdidos no bind (flock externo em volta de `cvg bind` travou nos evals, que pegam o mesmo cadeado), e o gate parou a folha no limite duro (45,8 min) durante o settlement
- correcao: bind sem flock externo; `inicio --ha` só com o tempo real de spec e testes; c2 reabre com o mesmo contrato e o eval_2 sem `npm run build` repetido no loop
- skill: fabrica-licoes, "Painel": `cvg bind` nunca dentro de flock (os evals já travam o cadeado)

## Goal

`/?run=<id>` de uma execução despachada (filha por spawn, tipo abrível, não juiz) abre a subárvore dela como um trace próprio, de cima para baixo, com a linha `Parte de <coordenadora>` e link para `/?run=<raiz>`. A busca por id (`/api/runs?id=N&limit=1`) também acha a filha. Pronto quando eval_1, eval_2 e eval_3 passam.

## Context

Seis arquivos, sem tipo novo de aresta.
`src/components/openable.ts`: (a) separe o tipo abrível numa função interna `tipoAbrivel(r)` (kind main ou bot, ou fabrica supervisor) e mantenha `openable = !child && tipoAbrivel`; (b) exporte `despachada(r)` = `r.child && r.role !== "judge" && tipoAbrivel(r)`; (c) exporte `abre(r)` = `openable(r) || !!r.parte` (r com `parte?: unknown`).
`src/server/metrics.ts`: (d) `ListedRun` ganha `parte?: { id: number; root: number; label: string }`; (e) função `coordenadora(db, id)`: `id` da 1ª aresta `spawn` que chega na execução (ORDER BY rowid), `root` = o topo subindo as arestas `spawn` sem repetir nó (ciclo não trava) e `label` = o nome da coordenadora imediata pelo mesmo `nomeDaExecucao`/`primeiroPedido` da lista; devolve `undefined` sem aresta; (f) em `runPorId`: `parte = despachada(row) ? coordenadora(db, id) : undefined`; a linha só vale se `openable(row) || parte`, e quando há `parte` ela vai na linha devolvida. A lista paginada (`listRuns` sem id) não muda: só raízes.
`src/components/RunTabs.tsx`, `Graph.tsx` e `Timeline.tsx`: onde a tela decide se o id abre (`known`), troque `openable(r)` por `abre(r)` e tipe a resposta de `/api/runs?id=` como `ListedRun`. No `Cabecalho` (RunTabs), como primeiro `<span data-testid="parte-de">` da `.cab-linha`, quando `known.parte`: o texto `Parte de ` e um `<a href={`/?run=${parte.root}`}>` com o `label`.
`src/app/globals.css`: dentro de `@media (max-width: 900px)`, `.cab-linha a { display: inline-flex; align-items: center; min-height: 44px; }`.
Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

O dono precisa abrir o exemplo por link: /?run=3500 deve abrir a execução despachada.
A filha abre como um trace próprio, de cima para baixo, com a linha Parte de <coordenadora> e link para a raiz.
Os totais da raiz e do FinOps não mudam; a filha mostra a soma da subárvore dela.
Um id que não existe continua Execução não encontrada.

## Behavior

- **B-1** [pedido: "abrir o exemplo por link"] — THEN THEN a linha de `?id=<filha>&limit=1` (execução despachada: spawn, main/bot/supervisor, não juiz) volta com `parte {id, root, label}`; a raiz, a execução sem pai, o juiz, o subagente e o id inexistente não ganham `parte` nem linha nova (unit: `tests/unit/abrir-filho.spec.ts`, AF-1).
- **B-2** [pedido: "como um trace próprio"] — THEN THEN `runTree` da filha tem só a subárvore dela (sem a coordenadora) e a neta aponta a mãe em `parte.id` e a raiz em `parte.root` (unit AF-1, AF-3; e2e `abrir-filho.spec.ts`, AF-E1).
- **B-3** [pedido: "link para a raiz"] — THEN THEN a tela da filha mostra `Parte de <label>` com link `/?run=<raiz>` e a da raiz não mostra a linha (e2e AF-E1, AF-E2).
- **B-4** [pedido: "Os totais da raiz e do FinOps não mudam"] — THEN THEN a lista paginada segue só com as raízes e o total da raiz é o mesmo, com a soma da filha dentro dele (unit AF-2, AF-3; guarda: `totais.spec.ts` e a proveniência).
- **B-5** [pedido: "continua Execução não encontrada"] — THEN THEN id inexistente e juiz seguem em `Execução não encontrada` (unit AF-1; e2e AF-E2; `grafo-tela.spec.ts`).

## Testes por comportamento

B-1: `tests/unit/abrir-filho.spec.ts`, teste AF-1. B-2: AF-1, AF-3 e o e2e AF-E1 (`tests/e2e/abrir-filho.spec.ts`). B-3: AF-E1 e AF-E2. B-4: AF-2, AF-3 e os e2e `totais.spec.ts`/`procedencia.spec.ts`. B-5: AF-1, AF-E2 e `grafo-tela.spec.ts`.

Mensagem esperada de cada teste na base (medida): AF-1 falha em `expected [] to deeply equal [ 3 ]` (a filha não abre por id); AF-E1 falha em `expect(locator).toBeVisible()` do grafo (a tela diz Execução não encontrada); o teste migrado de `grafo-tela.spec.ts` falha no `parte-de` visível. AF-2, AF-3 e AF-E2 já passam na base: são guardas.

Teste antigo contradito, migrado antes do bind (sem perder asserção): `tests/e2e/grafo-tela.spec.ts`, teste `id que a lista não mostra (juiz, executor, filho) não abre grafo`. Antes esperava `Execução não encontrada` para todo tipo escondido pela lista; agora a execução despachada (filha main/bot/supervisor, não juiz) abre com a linha `parte-de`, e juiz, executor e subagente seguem sem grafo (mesmas asserções). Os demais e2e e unit da área (`grafo*`, `arvore*`, `execuc*`, `lista*`, `ingestao*`, `casca*`, `visual-geral`, `totais`, `procedencia`, `passos*`, `total-handoff`; unit de derive, runs-por-id, runs-id-rapido, dispatch) passaram no protótipo.

## Bordas

- entrada: id inexistente, malformado, juiz e subagente (tests/unit/abrir-filho.spec.ts AF-1; tests/unit/runs-por-id.spec.ts RI-3)
- legado: n/a — a lista e o `?run=` da raiz não mudam (tests/unit/abrir-filho.spec.ts AF-2; grafo-tela.spec.ts)
- colisao: execução com 2 pais ou ciclo de spawn: a 1ª aresta e a subida sem repetir nó (função `coordenadora`, eval_1)
- tempo: n/a — sem relógio; o ao-vivo da tela da filha usa o mesmo caminho da raiz
- falha: n/a — sem I/O novo; só uma consulta de leitura ao banco
- real: n/a — fixtures sintéticas; o supervisor mede `/?run=3500` na cópia dos dados reais e na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/abrir-filho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/abrir-filho.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/abrir-filho.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abrir-filho.spec.ts tests/e2e/grafo-tela.spec.ts; }
eval_3() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/abrir-filho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/abrir-filho.spec.ts tests/unit/runs-por-id.spec.ts tests/unit/runs-id-rapido.spec.ts tests/unit/dispatch.spec.ts tests/unit/exec-lista.spec.ts tests/unit/tree.spec.ts; }
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 200
  - id: eval_3
    description: eval_3
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 150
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
eval_1 && eval_2 && eval_3
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
