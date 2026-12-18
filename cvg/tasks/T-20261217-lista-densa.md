---
id: T-20261217-lista-densa
title: "Lista de execuções densa, com a linha toda como alvo único"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T22:00:00Z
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
signed_off_at: 2026-12-18T16:31:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2b40dd15898b5fab940eeabef2f7fee43115c627a7f9e2e265035210bf78a195
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-18T17:25:10Z
accepted_tier: 1
accepted_attempt_id: aa6019de-04af-401a-a602-51d18a562870
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2b40dd15898b5fab940eeabef2f7fee43115c627a7f9e2e265035210bf78a195
acceptance_record_digest: sha256:078a7b3d7f45ba7b1c59fa54495fd8cfec8c282c896cc2c344850465d0758e86
---

# "Lista de execuções densa, com a linha toda como alvo único"

> **Why:** A revisão do Designer (F6, item 8) achou que na lista de Execuções o título fica em negrito e sublinhado em todas as linhas, como link de página, e cada item tem 90 px (6 itens por tela a 900 px de altura; o Caixa Forte mostra mais linhas). Protótipo descartável provou que a linha em 2 linhas com o link esticado resolve.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Cada linha da lista tem 72 px ou menos a 1440 (9 ou mais à vista a 1440x900), o título não tem sublinhado em repouso e a linha inteira é um alvo único de clique, com foco visível. Pronto quando eval_1 e eval_2 passam.

## Context

Só `src/app/globals.css`: o `Runs.tsx` já entrega o `<a class="run-nome">` dentro de `<li class="run-item">` e não precisa mudar (o caminho principal da tarefa é a linha; o estilo dela vive na regra `.run-item` e vizinhas, depois de `.run-custo`).

1. Depois da regra `.run-custo { grid-column: 2; grid-row: 2; ... }`, acrescente:
   - `.run-item { position: relative; }`
   - `.run-nome { text-decoration: none; font-weight: 500; }`
   - `.run-nome::after { content: ""; position: absolute; inset: 0; }` (o link se estica sobre o item: um clique em qualquer ponto abre a execução, Enter no título também)
   - `.run-item:hover .run-nome { text-decoration: underline; text-underline-offset: 3px; }`
   - `.run-nome:focus-visible { outline: none; }` e `.run-item:has(.run-nome:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }` (o anel vai na linha inteira)
   - `.run-custo { position: relative; z-index: 1; }` (o número de custo com procedência fica clicável por cima do link esticado)
2. Em seguida, `@media (min-width: 901px)`: `.run-item { grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; margin-top: 4px; padding: 6px 12px; }`, `.run-nome { grid-column: 1 / 3; grid-row: 1; }` (o `min-height: 24px` do título fica: alvo de 24 px a 1440), `.run-data { grid-column: 3; grid-row: 1; }`, `.run-projeto { grid-column: 1; grid-row: 2; }`, `.run-selos { grid-column: 2; grid-row: 2; }`, `.run-custo { grid-column: 3; grid-row: 2; }`. Abaixo de 901 px a linha segue em 3 linhas com o nome de 44 px.
3. Nenhuma cor nova: só tokens (`--accent` já existe). Nada mais muda: nenhum componente, nenhum teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 8, e a tarefa F6b:
O título de cada execução fica sem sublinhado fora de hover e foco. A linha toda é um único alvo de clique, com foco visível.
cada linha tem ≤ 72 px a 1440
≥ 9 itens visíveis a 1440x900
o título não tem text-decoration em repouso
um clique em qualquer ponto da linha abre a execução, e Enter também

## Behavior

- **B-1** [pedido: "cada linha tem ≤ 72 px a 1440"] — THEN a 1440 nenhuma linha da lista tem mais de 72 px de altura.
- **B-2** [pedido: "≥ 9 itens visíveis a 1440x900"] — THEN a 1440x900 pelo menos 9 linhas ficam inteiras à vista.
- **B-3** [pedido: "o título não tem text-decoration em repouso"] — THEN o título não tem sublinhado em repouso nem com o foco, e a linha sublinha o título no hover.
- **B-4** [pedido: "um clique em qualquer ponto da linha abre a execução, e Enter também"] — THEN um clique em qualquer ponto da linha (fora do número de custo, que abre a procedência) abre a execução, e Enter no título também, a 1440 e a 390.
- **B-5** [pedido: "com foco visível"] — THEN com o foco do teclado no título a linha inteira mostra anel de 2 px, e só ela.
- **B-6** [pedido: "a linha toda é um único alvo de clique"] — THEN a 390 o título segue com 44 px de altura e a linha empilhada em 3 linhas (nome; projeto e fonte; selos), e o `execucoes-lista` L-1 (migrado) vale; `visual-geral` V8 (migrado) e V9 seguem verdes, na conferência.

## Testes por comportamento

B-1: `tests/e2e/lista-densa.spec.ts` (LD-1). B-2: LD-2. B-3: LD-3. B-4: LD-4 e LD-6. B-5: LD-5. B-6: LD-6 e `tests/e2e/execucoes-lista.spec.ts` L-1 (migrado); V8 e V9 de `visual-geral.spec.ts` na conferência (fora do eval, por peso).

Base (mensagens medidas): LD-1 `maior linha 84.390625 px`; LD-2 `7 linhas inteiras à vista`; LD-3 `repouso 0` (recebeu "underline"); LD-4 `clique em 0.02,0.5` (a URL ficou "/"); LD-5 `linha focada` (recebeu 0); LD-6 falha no clique (a URL ficou "/"); `execucoes-lista` L-1 migrado passa na base (guarda).

Migração dos e2e antigos: a suíte completa rodou contra um protótipo descartável fora da árvore com esta mudança de CSS e contradisse o `execucoes-lista` L-1 ("selos abaixo do projeto" a 1440) e o `visual-geral` V8 (anel de foco medido no próprio link, agora no item). Migrados no spec antes do bind: o L-1 exige a 1440 os selos abaixo do nome (a 2ª linha é dividida com o projeto) e a 390 segue exigindo-os abaixo do projeto; o V8 mede o anel do item quando o controle é o título da lista (mesmo 2 px sólido e 3:1); nenhuma asserção de dado se perdeu. O V9 (alvos de 24 px a 1440) passa com o título de 24 px. Resultado no protótipo: a suíte completa (437 e2e) só acusou esses três; com a migração e o título de 24 px, eles e os LD passam.

## Bordas

- entrada: n/a — só CSS; sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O
- real: n/a — dados fictícios nos testes; o supervisor confere as telas no navegador com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/lista-densa.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-densa.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/lista-densa.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-densa.spec.ts tests/e2e/execucoes-lista.spec.ts --max-failures=3; }
eval_1 && eval_2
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
    terminal: true
    expected_duration_sec: 100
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.
- Não mude `Runs.tsx` nem `layout.tsx`; a lista abaixo de 901 px segue em 3 linhas.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
