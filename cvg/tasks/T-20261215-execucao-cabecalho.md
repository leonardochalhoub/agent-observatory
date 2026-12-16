---
id: T-20261215-execucao-cabecalho
title: "Execução: cabeçalho num cartão com contagem, total, voltar e abas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/RunTabs.tsx
  - src/app/page.tsx
  - src/app/globals.css
  - tests/e2e/
creates_paths: []
tests:
  paths:
    - tests/e2e/execucao-cabecalho.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-16T00:21:34Z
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
signed_off_at: 2026-12-16T00:23:28Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T00:46:16Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:d418cde9dd0582f783e5c07b88c443022595cbc65cecdc727f37c8d75530b379
accepted_tier: 1
accepted_attempt_id: 1fdb3926-d825-4eed-a322-3a7d017bed95
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d418cde9dd0582f783e5c07b88c443022595cbc65cecdc727f37c8d75530b379
acceptance_record_digest: sha256:66d97a6e6bfc78a21cd212e98cd967177e80cbe4de5f02b432291aa019fa85f7
---

# "Execução: cabeçalho num cartão com contagem, total, voltar e abas"

> **Why:** A tela da execução não tem cabeçalho: só um link sublinhado e abas soltas, sem título, projeto, tempo nem total.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A tela `?run=` ganha um cartão de cabeçalho com título, projeto, tempo, `1 supervisor · N workers · N juízes`, total de tokens e equivalente, `← Execuções` ghost e as três abas como grupo de botões com a atual marcada. Pronto quando eval_1 passa.

## Context

- `src/components/RunTabs.tsx`, `src/app/page.tsx` e `src/app/globals.css` (CSS simples, só `var(--...)`, sem animação nem cor fixa). Não mexa em `Graph.tsx` nem em nada do grafo (é da F4): o `graph-header` e o total do grafo continuam como estão.
- Estrutura exigida pelos testes: cartão `data-testid="run-cabecalho"` (classe `card`, raio 8, borda 1) sempre presente na tela da execução, contendo o link `← Execuções` (sai do `page.tsx`, classe de botão ghost: fundo transparente, sem sublinhado) e o `role="tablist"` `Detalhe da execução` (mantenha os ids, roles, setas e testids das abas; vire grupo de botões, a selecionada com fundo diferente). Quando a execução é conhecida (está em `/api/runs` e é `openable`), o cartão mostra: `cab-titulo` (o `label` da lista), `cab-projeto` (`repo`), `cab-tempo` (início com `dateTime` e duração com `duration` de `./format`, `sem dado` se não houver fim), `cab-contagem` (`1 supervisor · N workers · N juízes`, singular quando 1, com `workers` e `judges` do item da lista) e `cab-total` (`<tokens.total em pt-BR> tokens` e `usd(total.nanoUsd)` do `/api/runs/<id>/tree`). Use `useBusca`; enquanto carrega, `Estado` de carregando dentro do cartão; erro, `Estado` erro com Tentar de novo; execução inexistente não mostra `cab-titulo` (o painel já diz não encontrada).
- A palavra custo, gasto ou mensalidade não pode aparecer em texto novo (teste E-LABEL). Sem dado nunca vira 0. Textos longos sem espaço quebram (`overflow-wrap: anywhere`). A 390 px o voltar e as abas têm 44 px de altura; a 1440, 24. Foco visível (visual-geral V8).
- Os testes `tests/e2e/execucao-cabecalho.spec.ts` e `visual-geral.spec.ts` já existem; não os edite.

## Pedido do dono

"Cabeçalho num cartão:"
"título, projeto e tempo;"
"1 supervisor · N workers · N juízes"
"total e custo;"
"abas Arquitetura, Linha do tempo e Tabela como grupo de botões com a atual marcada;"
"← Execuções"
"como botão ghost."
"Não mexa no grafo: ele é da F4."

## Behavior

- **B-1** [pedido: "título, projeto e tempo;"] — GIVEN uma execução aberta WHEN o cabeçalho carrega THEN mostra título, projeto, tempo, a contagem e o total de tokens e equivalente num cartão (H-1).
- **B-2** [pedido: "como botão ghost."] — GIVEN o cabeçalho WHEN clicado `← Execuções` THEN é um link ghost dentro do cartão que volta à lista (H-2).
- **B-3** [pedido: "abas Arquitetura, Linha do tempo e Tabela como grupo de botões com a atual marcada;"] — GIVEN o cabeçalho WHEN as abas são usadas THEN são um grupo com a atual marcada e as setas trocam (H-3).
- **B-4** [pedido: "Cabeçalho num cartão:"] — GIVEN títulos sem espaço e totais enormes a 390 e 1440 px WHEN o cartão é medido THEN nada passa da borda (H-4).
- **B-5** [pedido: "total e custo;"] — GIVEN API lenta ou execução inexistente WHEN a tela abre THEN há esqueleto, e a inexistente não mostra título (H-5).
- **B-6** [pedido: "abas Arquitetura, Linha do tempo e Tabela como grupo de botões com a atual marcada;"] — GIVEN a tela a 390 px WHEN medida THEN voltar e abas têm 44 px de altura ou mais (H-6, V7 a V9).

## Testes por comportamento

B-1: H-1; B-2: H-2; B-3: H-3; B-4: H-4; B-5: H-5; B-6: H-6 e visual-geral V7 a V9.

## Bordas

- entrada: id inexistente em ?run= (tests/e2e/execucao-cabecalho.spec.ts H-5)
- legado: abas, setas e painel por aba seguem iguais (tests/e2e/execucao-cabecalho.spec.ts H-3)
- colisao: n/a — o título vem da lista
- tempo: sem fim registrado a duração diz sem dado (tests/e2e/execucao-cabecalho.spec.ts H-1)
- falha: erro da API mostra Tentar de novo (tests/e2e/estado.spec.ts)
- real: tests/e2e/execucao-cabecalho.spec.ts (servidor de produção com a fixture)

## Rótulos

- Arquitetura
- Linha do tempo
- Tabela
- Execuções

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/execucao-cabecalho.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucao-cabecalho.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/casca.spec.ts tests/e2e/estado.spec.ts tests/e2e/totais.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: H-1 a H-6, visual-geral e regressão
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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

- Não toque no grafo nem em Graph.tsx.
- Não use a palavra custo, gasto ou mensalidade em texto de tela.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/server
- src/components/Graph.tsx
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
