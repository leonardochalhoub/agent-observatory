---
id: T-20261218-detalhe-libera-centro
title: "Com o detalhe aberto, a lista de execuções some e o centro ganha espaço"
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
signed_off_at: 2026-12-18T19:53:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3dd8996b386d0d1f99f0df023ca4b7a9a82c1310e44f39a117ad26ed1160a850
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-18T20:26:00Z
accepted_tier: 1
accepted_attempt_id: 193d4341-ce66-44f4-8746-32133f714842
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3dd8996b386d0d1f99f0df023ca4b7a9a82c1310e44f39a117ad26ed1160a850
acceptance_record_digest: sha256:d9227947b7adc1d9f5979e5d586f65789fc90dede599ba1c045698d878d6096e
---

# "Com o detalhe aberto, a lista de execuções some e o centro ganha espaço"

> **Why:** A revisão do Designer (F6, item 3) mostrou que a 1440, com o detalhe aberto, as três zonas (lista de 280 a 320 px, centro, detalhe de 380 px) deixam o centro com cerca de 550 px: a coluna do título do cabeçalho fica com 42 px ("Termi…") e o grafo encolhe. Decisão do coordenador: com o detalhe aberto a lista some (o Voltar já existe) e ficam duas zonas. Protótipo descartável fora da árvore provou os testes.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A 1440 px, com o detalhe aberto num agente, a lista de execuções fica oculta, o centro tem pelo menos 780 px, o detalhe tem 380 px e o título da execução aparece inteiro (até 2 linhas, sem reticências). Fechando o detalhe, a lista volta e as três zonas seguem. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo só: `src/app/globals.css`. Os componentes não mudam (`RunTabs.tsx` já marca `.zonas.com-detalhe` e `.zona-lista`).

1. No `@media (min-width: 1400px)`, a regra `.zonas.com-detalhe { grid-template-columns: minmax(280px, 320px) minmax(0, 1fr) 380px; }` passa a `.zonas.com-detalhe { grid-template-columns: minmax(0, 1fr) 380px; }`, e vem logo depois a regra nova `.zonas.com-detalhe .zona-lista { display: none; }`. A regra `.zonas` sem detalhe (duas colunas, lista e centro) e `.zona-lista` (display block, sticky) não mudam.
2. Na regra `@media (min-width: 900px)` do cabeçalho, `.run-cabecalho > .cab-titulo` perde `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` e fica só `{ grid-area: titulo; }`: o título quebra em até 2 linhas (o `overflow-wrap: anywhere` da regra base `.cab-titulo` continua).
3. Nenhuma cor nova: só tokens. Nada mais muda: nenhum outro componente nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 3, e a tarefa F6c:
Com o detalhe aberto a 1440, a lista de execuções some (o Voltar já existe) e ficam duas zonas, o centro e o detalhe de 380 px.
a 1440, com o detalhe aberto, o centro tem pelo menos 780 px
o título da execução aparece inteiro, ou em 2 linhas, sem reticências
o tamanho da fonte vezes o zoom é de pelo menos 12 px em todo nó
ao fechar o detalhe, a lista volta

## Behavior

- **B-1** [pedido: "a lista de execuções some (o Voltar já existe) e ficam duas zonas"] — THEN a 1440, com o detalhe aberto num agente, `run-list` fica oculto, o grafo termina antes do detalhe e o detalhe tem 380 px.
- **B-2** [pedido: "o centro tem pelo menos 780 px"] — THEN a 1440, com o detalhe aberto, a caixa do grafo tem pelo menos 780 px de largura.
- **B-3** [pedido: "o título da execução aparece inteiro, ou em 2 linhas, sem reticências"] — THEN a 1440, com o detalhe aberto e um título de 60 caracteres, o título não é cortado e ocupa até 2 linhas.
- **B-4** [pedido: "o tamanho da fonte vezes o zoom é de pelo menos 12 px em todo nó"] — THEN a 1440, com o detalhe aberto, todo nó tem fonte × escala de 12 px ou mais.
- **B-5** [pedido: "ao fechar o detalhe, a lista volta"] — THEN fechado o detalhe a 1440, `run-list` fica visível à esquerda do grafo (três zonas).

## Testes por comportamento

B-1: `tests/e2e/detalhe-libera-centro.spec.ts` (DL-1), `tests/e2e/layout.spec.ts` (E-UI migrado) e `tests/e2e/tres-zonas.spec.ts` (TZ-1 migrado). B-2: DL-2 e E-UI. B-3: DL-3. B-4: DL-4. B-5: DL-5 e E-UI. A conferência (fora do eval, por peso): `grafo*`, `cartao*`, `balao*`, `juiz*`, `arvore*`, `procedencia*`, `detalhe*`, `execucao*`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas): DL-1 `lista visível com o detalhe aberto` (esperava oculto); DL-2 `largura do centro: 548` (esperava ≥ 780); DL-3 `título cortado: {"cortado":true,"linhas":1,"largura":42}`; DL-4 e DL-5 passam na base (guardas). E-UI e TZ-1 (migrados) falham na base com `toBeHidden`/`toBeVisible` sobre `run-list`.

Migração dos e2e antigos: a suíte da área (grafo, cartão, detalhe, layout, execução, totais, visual-geral) rodou contra um protótipo descartável com esta mudança. Contradisseram a decisão só `layout.spec.ts` (E-UI, "três zonas com o detalhe aberto") e `tres-zonas.spec.ts` (TZ-1, "lista de 280 a 320 px com o detalhe aberto"); foram migrados no spec antes do bind: com o detalhe aberto a lista fica oculta, o centro tem ≥ 780 px e o detalhe 380 px; sem o detalhe a lista tem 280 a 320 px; as outras asserções (folha inferior a 390, sem animação, Tabela pelo teclado, cabeçalho fixo e corpo que rola, role dialog, setas das abas) seguem intactas.

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere a execução 77 no navegador com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/detalhe-libera-centro.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/detalhe-libera-centro.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/detalhe-libera-centro.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/detalhe-libera-centro.spec.ts tests/e2e/layout.spec.ts tests/e2e/tres-zonas.spec.ts tests/e2e/ao-vivo-titulo.spec.ts --max-failures=3; }
eval_1 && eval_2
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

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
