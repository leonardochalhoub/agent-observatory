---
id: T-20261215-execucoes-lista-cartoes
title: "Execuções: lista em cartões compactos, filtros num bloco e estados"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Runs.tsx
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/execucoes-lista.spec.ts
    - tests/e2e/visual-geral.spec.ts
    - tests/e2e/exec-lista.spec.ts
source_note: "(none)"
created: 2026-12-15T23:47:09Z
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
signed_off_at: 2026-12-15T23:48:49Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T00:15:11Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:5339d779d5cfbd414075cdad10671a3ab587d01902aa535c676bb548130514ca
accepted_tier: 1
accepted_attempt_id: 1b472a99-0672-4e47-9ca0-c85542215fe3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5339d779d5cfbd414075cdad10671a3ab587d01902aa535c676bb548130514ca
acceptance_record_digest: sha256:2f5774a16823f8fa4e41eb92817f102097cbab4cdb39497dad287d74fa6a781f
---

# "Execuções: lista em cartões compactos, filtros num bloco e estados"

> **Why:** Hoje a lista é uma ul com marcadores e links sublinhados, sem cartões nem status.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A lista de Execuções vira cartões compactos de 3 linhas (nome; projeto e fonte; selos de workers, acima de 200k e status) com data e custo à direita, o item aberto com borda strong, busca e filtros num bloco acima, 30 à vista e o resto em details, estados vazio e carregando, toque de 44 px a 390. Pronto quando eval_1 passa.

## Context

- `src/components/Runs.tsx` e `src/app/globals.css` (CSS simples, só `var(--...)`, sem animação, sem cor fixa). `Estado` (vazio/carregando/erro) e `Capped` (30 + details) já existem: reuse.
- Estrutura exigida pelos testes: o bloco de filtros é um cartão `data-testid="run-filtros"` (com o contador `run-count`); a lista segue `data-testid="run-list"`; cada item `run-item` (com `data-run-id`) é um cartão com borda, com `data-testid` `run-nome` (link `/?run=<id>`), `run-projeto` (`repo · fonte`), `run-selos`, `run-data` e `run-custo`. Data e custo ficam na coluna da direita.
- O item cujo id é o `?run=` da URL leva `aria-current="true"` e borda `var(--color-strong)`.
- Selos (`.badge`): cada um com um ícone `aria-hidden="true"` e texto: workers, juízes, `N acima de 200k` e o status (`STATUS` de `./format`): falhou ✕ em `var(--color-expense)`, em andamento ▶ em `var(--color-income)`, concluído ●, outros com ícone e texto.
- Custo: campo `nanoUsd` de `ListedRun` formatado com `usd()` de `./format` (`sem dado` quando null, nunca 0), `tabular-nums`. A palavra custo, gasto ou mensalidade não pode aparecer em nenhum texto da tela (teste E-LABEL).
- Vazio filtrado: `Estado` tipo vazio com texto `Nenhuma execução neste filtro` e botão `Limpar filtros` (zera busca e caixa). Sem execução nenhuma: texto atual. Carregando: 6 esqueletos (já é).
- A 390 px os alvos (nome, busca, caixa com rótulo, botões, summary) têm 44 px de altura ou mais; a 1440, 24. Nada estoura a largura com nomes sem espaço e custos enormes (`overflow-wrap: anywhere`). Todo controle dos blocos `run-filtros` e `run-list` mostra anel de foco (visual-geral V8, V9).
- Os testes `tests/e2e/execucoes-lista.spec.ts`, `visual-geral.spec.ts` e `exec-lista.spec.ts` já existem; não os edite. Não mexa no grafo nem no cabeçalho da execução.
- Hoje a lista não é desenhada na página `?run=` (as três zonas são da F5): não mude page.tsx; só deixe o item aberto marcado e estilizado.

## Pedido do dono

"Vira cartões compactos de 3 linhas"
"selos de workers, acima de 200k e status, com ícone e texto."
"Data e custo ficam à direita. O item aberto tem borda strong."
"Busca e filtros num bloco acima."
"Mostra 30 itens; o resto fica em"
"Nenhuma execução neste filtro"
"carregando: 6 linhas de esqueleto"
"Toque ≥ 44 px a 390."

## Behavior

- **B-1** [pedido: "Vira cartões compactos de 3 linhas"] — GIVEN 45 execuções com nomes e custos enormes WHEN a lista abre a 1440 e 390 THEN cada item é um cartão com nome, projeto e fonte, selos em 3 linhas, data e custo à direita, sem estourar (L-1).
- **B-2** [pedido: "selos de workers, acima de 200k e status, com ícone e texto"] — GIVEN execuções com status variados e workers WHEN a lista abre THEN os selos têm ícone decorativo e texto, o status é dito por forma e texto, custo com 2 casas e sem dado nunca 0 (L-2).
- **B-3** [pedido: "Data e custo ficam à direita. O item aberto tem borda strong."] — GIVEN um item com aria-current WHEN a lista é vista THEN só ele tem borda var(--color-strong); `Runs` marca aria-current no item cujo id é o `?run=` da URL (L-3).
- **B-4** [pedido: "Mostra 30 itens; o resto fica em"] — GIVEN 45 execuções WHEN a lista abre THEN 30 à vista e 15 em details (L-4).
- **B-5** [pedido: "Nenhuma execução neste filtro"] — GIVEN um filtro sem resultado WHEN aplicado THEN texto e botão Limpar filtros que volta a lista (L-5).
- **B-6** [pedido: "carregando: 6 linhas de esqueleto"] — GIVEN a API lenta WHEN a tela abre THEN há 6 esqueletos (L-6).
- **B-7** [pedido: "Toque ≥ 44 px a 390."] — GIVEN a tela a 390 px WHEN medida THEN nome, busca e filtro têm 44 px ou mais (L-7, V7 a V9).

## Testes por comportamento

B-1: L-1; B-2: L-2; B-3: L-3; B-4: L-4; B-5: L-5; B-6: L-6; B-7: L-7 e visual-geral V7 a V9.

## Bordas

- entrada: nomes de 260 letras sem espaço e custo de centenas de milhares por mock (tests/e2e/execucoes-lista.spec.ts L-1)
- legado: busca, só com workers e ordem mais recente (tests/e2e/exec-lista.spec.ts)
- colisao: n/a — o nome repetido vem da API
- tempo: sem data vai para o fim (tests/e2e/exec-lista.spec.ts)
- falha: erro da API mostra Tentar de novo (tests/e2e/estado.spec.ts)
- real: tests/e2e/execucoes-lista.spec.ts (servidor de produção real com a fixture)

## Rótulos

- Só com workers
- Buscar

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/execucoes-lista.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucoes-lista.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/exec-lista.spec.ts tests/e2e/lista-contrato.spec.ts tests/e2e/estado.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: L-1 a L-7, visual-geral e regressão da lista
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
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

- Screenshots da prévia (1440 e 390, claro e escuro).

## Anti-Patterns

- Não use a palavra custo, gasto ou mensalidade em texto de tela.
- Não crie cor fixa nem animação.
- Não esconda dado (overflow hidden, reticências).

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
