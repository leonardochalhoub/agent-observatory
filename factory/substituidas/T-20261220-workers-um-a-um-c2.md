---
id: T-20261220-workers-um-a-um-c2
title: "Um retângulo por worker no grafo, com a especialidade, em contêiner recolhível (F9a-2, ciclo c2)"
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
  - src/components/Graph.tsx
creates_paths: []
source_note: "(none)"
created: 2026-12-20T23:50:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T01:34:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c8a49cd04a2134413a5583936178879e94eb282144583b45fb7e8ca93b59d179
---

# Um retângulo por worker no grafo, com a especialidade, em contêiner recolhível (F9a-2, ciclo c2)

> **Why:** O dono quer a arquitetura com um retângulo para cada worker e a especialidade dele, hoje escondidos num grupo "9 workers · Ver os 9". O contêiner pode ser recolhido, mas começa aberto. Protótipo descartável, fora da árvore, provou os testes e a suíte da área.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- (evals do c2 enxutos: eval_2 e eval_3 rodam só os testes migrados mais curtos; a suíte inteira da área roda na conferência)
- causa: o c1 não chegou a rodar o loop: o `gate --stamp` esperou o cadeado atrás da suíte do protótipo (cerca de 15 min) e o `cvg bind` rodou os 3 evals e2e (cerca de 10 min), então o relógio do c1 (limite duro de 44,6 min, ligado com `--ha 30`) estava a 3 min do fim quando o loop podia começar
- correcao: nenhuma suíte do supervisor roda junto do stamp nem do bind; c2 sai direto, com relógio novo e um degrau acima (Sonnet 5.5 low), mesmo contrato
- skill: fabrica-licoes, "Painel": folha com eval e2e pesado gasta 25 min só em `gate --stamp` e `bind` (cada um roda os evals); nunca rode e2e em paralelo a eles, e conte o tempo de stamp e bind no `--ha`

## Goal

No grafo, mais de 4 workers do mesmo criador e papel aparecem um a um (nome, especialidade, modelo · esforço, estado, custo), com um botão que recolhe e abre o contêiner "N workers", aberto por padrão. Recolhido, volta o grupo "Ver os N" de antes. Juízes, Tabela e o painel de grupo não mudam. Pronto quando eval_1, eval_2 e eval_3 passam.

## Context

Um arquivo: `src/components/Graph.tsx`. Sem cor nova; só tokens e as classes que já existem.
(a) `agrupar(tree, recolhidos?: ReadonlySet<string>)`: sem o 2º argumento tudo igual a hoje (Tabela e Detail chamam assim). Com ele, só grupos de juízes e grupos de workers cuja `chave` está em `recolhidos` viram nó de grupo; os outros workers ficam soltos. O retorno ganha `contêineres: { chave: string; n: number; aberto: boolean }[]`, um por grupo de workers com mais de 4 membros (aberto = a chave não está em `recolhidos`).
(b) `build(...)` ganha o conjunto `recolhidos` e passa a `agrupar`; o `useMemo` do grafo depende dele; o `graph` devolve `conteineres`.
(c) `Graph`: estado `recolhidos` (começa vazio = tudo aberto); no topo de `.grafo-caixa`, um botão por contêiner: `<button type="button" className="workers-toggle" data-testid="workers-toggle" aria-expanded={aberto}>` com o texto `Recolher os N workers` (aberto) ou `Abrir os N workers` (recolhido); o clique alterna a chave em `recolhidos` e zera `fixas.current` (as posições fixas são do outro layout). Teclado: é um `button`, então Enter e Espaço já valem.
(d) Face do nó: depois do nome e antes de `modelo · esforço`, só para quem não é juiz nem supervisor, `<div data-testid="node-especialista">`: o último trecho depois de `:` do `especialista` mais ` · ` e o `catalogo` (ex.: `sql-optimizer · AgentSpec`), ou `não declarado` quando `especialista` é nulo.
Não rode npm nem npx; não toque em testes.

## Pedido do dono

Quero a arquitetura mostrando um retângulo para cada Worker, sua especialidade.
Eu até permito que seja recolhível.
Se um worker chamou outro worker, quero que apareça.
Os totais não mudam.

## Behavior

- **B-1** [pedido: "um retângulo para cada Worker"] — THEN THEN com mais de 4 workers o grafo tem um nó por worker e nenhum grupo de workers (e2e `tests/e2e/workers-um-a-um.spec.ts` WU-1, WU-7).
- **B-2** [pedido: "sua especialidade"] — THEN THEN cada retângulo de worker mostra nome, especialidade curta ou "não declarado", modelo · esforço, estado e custo; o supervisor não ganha a linha (WU-2).
- **B-3** [pedido: "permito que seja recolhível"] — THEN THEN o contêiner "N workers" começa aberto, recolhe e abre por Enter e Espaço, e recolhido volta o grupo "Ver os N" (WU-1, WU-3).
- **B-4** [pedido: "um retângulo para cada Worker"] — THEN THEN clicar no retângulo abre o detalhe do worker direto, sem a lista de grupo (WU-4).
- **B-5** [pedido: "Se um worker chamou outro worker, quero que apareça"] — THEN THEN o sub-worker aparece abaixo do worker que o chamou, com a aresta delegou, e quem não delegou não ganha nó vazio (WU-7).
- **B-6** [pedido: "Os totais não mudam"] — THEN THEN a 390 px não há rolagem horizontal fora do grafo e os totais da raiz e do FinOps não mudam (WU-5, WU-6; `totais.spec.ts`, `procedencia.spec.ts`).

## Testes por comportamento

B-1: WU-1, WU-7. B-2: WU-2. B-3: WU-1, WU-3 e os testes migrados. B-4: WU-4. B-5: WU-7. B-6: WU-5, WU-6, `totais.spec.ts`, `procedencia.spec.ts`.

Mensagem esperada de cada teste na base (medida): WU-1 `expect(locator).toHaveCount(expected)` Expected 7, Received 1; WU-2 `toHaveText` Expected "worker · outro"; WU-3 e WU-4 `toBeVisible()` do `workers-toggle`/do nó (não achado); WU-5 `toBeVisible()` do `workers-toggle`; WU-7 `toHaveCount` Expected 9, Received 1. WU-6 passa na base: é guarda.

Testes antigos contraditos, migrados antes do bind (nenhuma asserção de dado perdida): os que esperam o grupo de workers no grafo (`cartao.spec.ts` E-CARD-3, `grafo.spec.ts` E-ARCH, `grafo-zoom.spec.ts`, `grafo-face.spec.ts` F-4 e F-6, `grupo-lista.spec.ts` G-2 a G-5, `grafo-um-no.spec.ts`, `procedencia.spec.ts` E-PROV) chamam o helper novo `recolher(page)` de `tests/e2e/app.ts` (fecha o contêiner pelo botão) antes de medir o grupo, e `abrirGrupo` o chama sozinho; `grafo-um-no` conta 7 nós para a `six-main` aberta (era 1, o grupo); `procedencia` isenta o rótulo `workers-toggle` da varredura de número fora de `data-metric`, como já isenta `grupo-resumo`. Os demais e2e e unit da área passaram no protótipo.

## Bordas

- entrada: 4 workers ou menos não ganham botão nem grupo (tests/e2e/grafo-face.spec.ts, guarda dos 4 irmãos)
- legado: n/a — Tabela, painel de grupo e juízes não mudam (tests/e2e/grupo-como-lista.spec.ts, detalhe-390-respiro.spec.ts)
- colisao: n/a — a chave do grupo é a mesma de antes (criador:papel)
- tempo: n/a — sem relógio; o ao-vivo não troca o estado do contêiner
- falha: n/a — sem I/O novo
- real: n/a — fixtures sintéticas; o supervisor mede a 3500 (9 workers, 3 especialidades) na prévia antes de fechar a tarefa

## Rótulos

- Recolher os
- Abrir os

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/e2e/workers-um-a-um.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/workers-um-a-um.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/workers-um-a-um.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-um-no.spec.ts tests/e2e/grupo-lista.spec.ts -g "cada agente aparece|total não repete|G-4:|G-5"; }
eval_3() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/workers-um-a-um.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao.spec.ts tests/e2e/totais.spec.ts -g "E-CARD-3|total"; }
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 200
  - id: eval_3
    description: eval_3
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
