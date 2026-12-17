---
id: T-20261217-controles-tipografia-c2
title: "Controles com cara de ativos e escala tipográfica de 3 níveis"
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
  - src/components/Finops.tsx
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
signed_off_at: 2026-12-17T22:07:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:30160c71e321800605545c5bfd412438aed1182fd95eb0d460ec1cbe071871ed
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T22:44:33Z
accepted_tier: 1
accepted_attempt_id: 85806f8f-b17f-4433-a94c-589f87ab4736
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:30160c71e321800605545c5bfd412438aed1182fd95eb0d460ec1cbe071871ed
acceptance_record_digest: sha256:b20b552d472edf72ed4f0b4918e5e81aece6e813a58e5fbba2cbf3a41e248da3
---


# "Controles com cara de ativos e escala tipográfica de 3 níveis"

> **Why:** A revisão do Designer (F6, itens 2, 10 e 12 da seção "Tipografia") achou que input, select e botões usam o cinza da página sobre fundo branco e parecem desabilitados, que o item selecionado não se destaca, que a escala é plana (quase tudo em 14 px) e que há texto de 11 px (legendas de campo do detalhe, eixos dos gráficos do FinOps) e de 10 px (atribuição do React Flow). Protótipo descartável e e2e completo do protótipo (423 verdes) provam que só `globals.css` e dois números em `Finops.tsx` bastam.

---

## Ciclo anterior

- causa: o ciclo 1 (Haiku 5.5 high) ficou verde na 1ª iteração (2f4da69), mas a folha passou do limite duro (46 min de 22,4): os evals (eval_1 190 s e eval_2 216 s, rodados no loop, na liquidação e no aceite) pesavam mais de 7 min por rodada, contra o teto de cerca de 4 min, porque o eval_2 juntava 9 arquivos e2e (visual-geral, totais etc.)
- correcao: eval_1 e eval_2 mais leves (eval_1 com typecheck, build e o arquivo novo; eval_2 com o arquivo novo mais 3 guardas curtas); as guardas pesadas (`visual-geral`, `totais`, `detalhe-abas`, `finops-filtros`, `execucoes-filtros`) rodam na conferência
- skill: eval do loop soma até cerca de 4 min no total, porque roda 3 vezes (loop, liquidação, aceite); guarda pesada vai para a conferência (lição F6a em `fabrica-licoes`)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Deixar os controles com fundo `--color-subtle` e borda de contraste ≥ 3:1, o item selecionado em ink com texto canvas, a escala de 3 níveis aplicada e nenhum texto visível abaixo de 12 px, nas 7 telas, a 1440 e a 390, nos dois temas. Pronto quando eval_1 e eval_2 passam.

## Context

Só `src/app/globals.css` e `src/components/Finops.tsx`. Nenhuma cor fixa: só tokens (`var(--...)`); o único token novo reusa valores já existentes, por referência. Aplique, em `globals.css`:

1. Token `--color-control-border`: no `:root` claro vale `var(--color-border)`; nos dois blocos escuros (o de `prefers-color-scheme` e o de `data-theme="dark"`) vale `var(--color-muted)`, porque a borda escura (`#27272a`) não chega a 3:1 sobre o fundo do controle.
2. A regra `button, input, select`: o fundo passa de `var(--panel)` para `var(--color-subtle)` e a borda para `1px solid var(--color-control-border)`. O ghost (`.ghost`) segue transparente e `button.num` não muda.
3. Logo depois, uma regra `button[aria-pressed="true"], button[aria-selected="true"]` com fundo `var(--color-ink)`, texto `var(--color-canvas)` e borda `var(--color-ink)`. Tire o `background` das regras `.run-cabecalho .tabs [role="tab"]` e `.run-cabecalho .tabs [role="tab"][aria-selected="true"]` (a segunda fica só com `font-weight: 600`), senão elas vencem a nova por especificidade e a aba atual do cabeçalho continua clara.
4. Escala: `h1` com 20 px e peso 600 (e `.cab-titulo` com 20 px); `h2, h3` com 14 px, peso 500 e cor `var(--color-muted)` (o `h3` mantém a margem); remova o `.kpi h3 { font-size: 13px ... }`, que o 14 px global substitui; o título do painel de detalhe (`.detalhe-cab h2`) segue como está. Os números dos KPIs (24 a 28 px) já existem e não mudam.
5. Mínimo de 12 px: `.fields dt` passa de 11 para 12 px; nova regra `.react-flow__attribution { font-size: 12px; }`; em `Finops.tsx`, os dois `fontSize: 11` dos eixos X e Y do gráfico passam a `12`.
6. Geist Mono: o seletor `pre, code, .mono` ganha `[data-testid="cab-projeto"]`.
7. Não edite testes; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), itens 2 e 10 e seção 2:
o fundo computado de input, select e botão secundário é --color-subtle (branco no claro), com borda
o item selecionado (aria-pressed ou aria-selected) tem fundo ink e texto canvas
a borda dos controles tem contraste ≥ 3:1 nos dois temas
título da tela 20/600
título de cartão 14/500 muted
número de 24 a 28 px, tabular-nums
IDs, caminhos e branches em Geist Mono. Mínimo de 12 px.
As legendas de campo (Início, Fim...) têm 11 px.
Nenhum texto abaixo de 12 px nas 7 telas, a 1440 e a 390, nos dois temas.

## Behavior

- **B-1** [pedido: "o fundo computado de input, select e botão secundário é --color-subtle (branco no claro), com borda"] — THEN em repouso, todo input, select e botão secundário visível das 7 telas tem o fundo computado igual ao de `--color-subtle` e borda de pelo menos 1 px, nos dois tamanhos e nos dois temas.
- **B-2** [pedido: "a borda dos controles tem contraste ≥ 3:1 nos dois temas"] — THEN a razão entre a cor da borda e o fundo do controle é ≥ 3:1 no claro e no escuro.
- **B-3** [pedido: "o item selecionado (aria-pressed ou aria-selected) tem fundo ink e texto canvas"] — THEN todo botão com `aria-pressed="true"` ou `aria-selected="true"` visível tem fundo `--color-ink` e texto `--color-canvas`.
- **B-4** [pedido: "título de cartão 14/500 muted"] — THEN o título da tela (`h1`) tem 20 px e peso 600; título de cartão (`h2`/`h3` fora do cabeçalho do detalhe) tem 14 px, peso 500 e a cor muted; o número de KPI tem de 24 a 28 px em tabular-nums; o nome do projeto do cabeçalho da execução e `code`/`pre` usam Geist Mono.
- **B-5** [pedido: "Nenhum texto abaixo de 12 px nas 7 telas, a 1440 e a 390, nos dois temas."] — THEN nenhum nó de texto visível das 7 telas tem fonte computada abaixo de 12 px (legendas de campo do detalhe, eixos do gráfico do FinOps e atribuição do React Flow incluídos).
- **B-6** [pedido: "As legendas de campo (Início, Fim...) têm 11 px."] — THEN as telas já cobertas seguem como estavam: axe `color-contrast` com 0 violações, `visual-geral`, `totais` e os e2e das telas que a folha toca continuam verdes.

## Testes por comportamento

B-1 e B-2: `tests/e2e/controles-tipografia.spec.ts` (CT-1). B-3: CT-2. B-4: CT-4. B-5: CT-3. B-6: no eval, `tokens-tema`, `tema` e `casca`; na conferência (fora do eval, por peso), `visual-geral` (V2, V7, V9), `totais`, `detalhe-abas`, `finops-filtros` e `execucoes-filtros`.

Base (mensagens medidas na base, 68f1d5d): CT-1 `Execuções 1440 light: fundo diferente de --color-subtle` (button[tema], input); CT-2 `Execução 1440 light: selecionado sem fundo ink` (button[tab-arquitetura] fundo rgb(220, 220, 224)); CT-3 `Execuções 1440 light: texto abaixo de 12 px` (10px "React Flow"); CT-4 `Execuções 1440 light: título da tela 20/600` (h1 20/700). Os testes de B-6 passam na base (guardas).

Migração dos e2e antigos: nenhuma contradição achada. A suíte completa (423 e2e) rodou verde contra um protótipo descartável fora da árvore, com esta mesma mudança de CSS; nenhum teste antigo precisou mudar.

## Bordas

- entrada: n/a — só CSS e dois tamanhos de fonte; sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O
- real: n/a — dados fictícios nos testes; o supervisor confere as telas no navegador com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/controles-tipografia.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/controles-tipografia.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/controles-tipografia.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/controles-tipografia.spec.ts tests/e2e/tokens-tema.spec.ts tests/e2e/tema.spec.ts tests/e2e/casca.spec.ts --max-failures=3; }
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
    expected_duration_sec: 120
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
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

- Medida: os quatro testes novos e o `visual-geral` verdes; screenshots da conferência (Execuções, FinOps e execução 77, a 1440 e a 390, no claro).

## Anti-Patterns

- Nenhuma cor fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos dois blocos escuros.
- Não mude `button.num` nem a regra do número de proveniência (é a folha seguinte).
- Não mexa na moldura da página (`.shell > main`): é a terceira folha.

## Do-Not-Touch

- tests/
- src/app/layout.tsx
- .cvg/
- factory/

## Open Questions

(none)
