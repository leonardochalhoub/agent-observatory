---
id: T-20261222-datas-em-colunas
title: "Datas em colunas: dia em cima e hora embaixo em /tarefas e factory"
titulo: "Datas em colunas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: claude
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Tarefas.tsx
  - src/components/Factories.tsx
  - src/components/tarefas.css
  - src/components/factories.css
  - tests/e2e/datas-em-colunas.spec.ts
creates_paths: []
source_note: "Defeito do PR 529: em /tarefas as três datas saem coladas; amostra ~/.local/state/obs-232/amostra/datas.css"
created: 2026-12-25T23:50:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T03:21:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/datas-em-colunas.spec.ts
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T03:11:19Z
signed_off_sig: hmac-sha256-v3:705d1b9b:479822a85b06e46518dcca0491429929289a65b8a585cfecda7b92ef1e51b009
accepted_tier: 1
accepted_attempt_id: b645672c-44d3-4ca6-94b3-726511f4d517
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:479822a85b06e46518dcca0491429929289a65b8a585cfecda7b92ef1e51b009
acceptance_record_digest: sha256:33b12834341ae73b7165540c58e04955f5fb5ed62729292a6b2956a2a82a91b0
---
Papel: worker Davi | especialista-telas.

# Datas em colunas: o dia em cima e a hora embaixo, em três colunas que não se tocam, em /tarefas e na página da factory

## Pedido do dono
"no kanban e nas tarefas tanto em factories quanto em tarefas, quero que apareça date times utc-3 dos milestones importantes" (23/12).
No /tarefas as três datas dos passos (Pedida, Começou, Concluída) saem coladas, "25/12 23:2625/12 23:28–", porque a lista não tem CSS para elas. A página da factory tem o mesmo padrão.

## Goal
Em /tarefas e na página da factory, cada data mostra o dia em cima e a hora embaixo, em três colunas de 92 px com vão de 12 px, alinhadas de cartão para cartão, sem estourar o cartão em 390, 984 e 1272 px.

## Context
- `Tarefas.tsx` (função `Cartao`) e `Factories.tsx` (função `colunaDoPasso`) recebem o texto pronto de `dataDoPasso` ("25/12 23:26" ou "–"). Não há classe de coluna no CSS.
- Amostra de CSS (colada abaixo, só o que o painel ainda não tem). Desta folha entram só as regras de `.d-dia`, `.d-hora`, do `.tarefa-datas` e do `.factory-tarefa-datas` que o teste mede; o resto da amostra não se aplica a estas duas telas.

## Behavior
- **B-1** — Em /tarefas, cada data é um bloco com o dia (`.d-dia`) e, quando há, a hora (`.d-hora`) embaixo do dia. (DE-1) [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-2** — As três datas de um cartão ficam em colunas de 92 px, com pelo menos 4 px de vão, na mesma linha, e cada coluna cai no mesmo x em todos os cartões. (DE-1, DE-2) [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-3** — Na página da factory, as mesmas três colunas, com o mesmo formato. (DE-2) [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-4** — O cartão de /tarefas e a linha da factory não estouram: a rolagem horizontal do cartão é zero em 390, 984 e 1272 px, e a última coluna cabe dentro do cartão. (DE-1, DE-2) [pedido: "quero que apareça date times utc-3 dos milestones importantes"]
- **B-5** — O texto do passo não muda: `textContent` segue "23/12 14:07" (o espaço fica no DOM), e o traço "–" segue sem hora. (DE-1) [pedido: "quero que apareça date times utc-3 dos milestones importantes"]

## Guardrails
- Não mudar o texto de `dataDoPasso`, nem as classes `data-testid` e `aria-label` que os testes de datas já usam.
- Só os quatro arquivos do `touches_paths`. Não tocar em `format.ts`.
- Dados de teste inventados ("Loja Aurora").

## Open Questions
(nenhuma)

## Bordas
- entrada: passo sem data mostra o traço na coluna dele (eval_2)
- legado: o texto das datas continua o mesmo de DP-E4 e DP-E5 (eval_2)
- colisao: n/a — nenhum nome ou chave novo
- tempo: n/a — a conta das datas não muda
- falha: cartão a 390 px não estoura nem rola de lado (eval_2)
- real: n/a — dados inventados; o supervisor olha a prévia

## Success Criteria

```bash
# eval_1: tipos (as duas telas compilam com o componente de dia e hora).
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40
}
# eval_2: a tela: build pela fila de vagas, e o teste de caixas numa só entrada na fila de telas (flock), com LD_LIBRARY_PATH.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  # shellcheck disable=SC1090,SC1091
  source "$HOME/miniconda3/etc/profile.d/conda.sh" && conda activate dev-env || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8
  python3 ~/fabrica-uso/bin/vaga.py --sem-vaga datas-em-colunas -- npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/datas-em-colunas.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as duas telas compilam com o componente de dia e hora"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-5]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "/tarefas e a página da factory a 390, 984 e 1272 px: dia em cima, hora embaixo, três colunas que não se tocam, alinhadas, sem estourar o cartão"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Ciclo anterior

(nenhum: primeiro ciclo desta folha)

## Papéis
- supervisor: Teo | agentspec:architect:the-planner
- worker: Mauro | task-architect
- worker: Davi | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter as quatro arquivos com `git checkout --` e remover o teste novo. Nenhum dado é gravado.

## Observability Hooks

Nenhum: a folha só muda a apresentação.

## Anti-Patterns

- Trocar o texto de `dataDoPasso` ou o `textContent` (os testes de datas leem "23/12 14:07").
- Medir com `toBeVisible` no lugar das caixas.

## Do-Not-Touch

- src/components/format.ts
- tests/e2e/datas-dos-passos.spec.ts
- cvg/tasks/

## Amostra de CSS (ensaio 232)

```css
/* datas (amostra 232): só o que o painel ainda não tem; o resto vem de globals.css, tarefas.css e tarefa.css */
.d-tela { display: flex; flex-direction: column; min-width: 0; }
.d-tela > .shell { flex: 1 0 auto; min-height: 0; }
@media (min-width: 900px) {
  .d-tela.d-cabe { height: var(--d-alto); overflow: hidden; }
  .d-cabe > .shell { display: flex; flex: 1 1 0; flex-direction: column; }
  .d-cabe .tarefa-topo, .d-cabe .tarefa-faixa-linha { flex: none; }
  .d-cabe .despacho { flex: 1 1 0; min-height: 0; overflow: hidden; }
}
.d-grafo { display: flex; align-items: center; justify-content: center; height: 100%; min-height: 160px; margin: 0; padding: 12px; text-align: center; }
.d-fuso { font-size: 12px; line-height: 16px; color: var(--muted); }
.d-tela .cab-lista { justify-content: flex-start; align-items: center; }
.d-tela .cab-lista .d-pilula { margin-left: auto; }
.d-marco { display: inline; font-size: 12px; line-height: 16px; font-variant-numeric: tabular-nums; }
.d-marco time, .d-data { color: var(--color-ink); font-weight: 400; }
.d-rot { color: var(--color-ink); font-weight: 600; }
/* o passo cabe numa linha do cartão do quadro, por estreito que ele fique */
.quadro-cartao .ao-linha-b { container-type: inline-size; }
.quadro-cartao .d-marco { white-space: nowrap; }
@container (max-width: 199px) {
  .d-marco .d-curto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .d-marco .d-rot:has(.d-curto) { display: inline-block; }
  .d-marco .d-curto + .d-voce { display: inline-block; white-space: pre; }
  .d-marco .d-rot:has(.d-curto)::first-letter, .d-marco .d-curto + .d-voce::first-letter { text-transform: uppercase; }
  .d-marco .d-h, .d-marco:has(.d-h) .d-oc { display: none; }
}
/* o rótulo pode quebrar; a data nunca se parte */
.d-marco time { white-space: nowrap; }
.d-zero { color: var(--muted); }

/* lista: colunas fixas, para as bordas esquerdas baterem em todas as linhas */
.d-cel { position: relative; min-width: 0; text-align: left; font-size: 13px; line-height: 20px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.d-col time { display: inline-block; }
.d-dia, .d-hora { display: block; }
.d-dia { font-size: 13px; line-height: 18px; }
.d-hora { font-size: 12px; line-height: 16px; color: var(--muted); }
.d-meio .d-rot { display: block; }
.d-nota, .d-so-cel { display: none; }
.d-tela .tarefa-estado, .d-tela .tarefa-topo .pilula { gap: 4px; height: 24px; min-height: 24px; font-size: 12px; }
.d-meio, .d-sob, .d-cab { display: none; }
.tarefa-cartao.d-linha { cursor: pointer; }
@media (min-width: 600px) and (max-width: 1099px) {
  .tarefa-cartao.d-linha { grid-template-columns: minmax(0, 1fr) 150px; }
  .d-meio { display: block; }
  .d-linha .tarefa-numeros { grid-column: 1 / -1; justify-content: flex-start; }
}
@media (min-width: 800px) and (max-width: 1099px) {
  .tarefa-cartao.d-linha { grid-template-columns: minmax(0, 1fr) 150px 260px; }
  .d-linha .tarefa-numeros { grid-column: auto; justify-content: flex-end; }
}
@media (min-width: 1100px) {
  .tarefa-cartao.d-linha, .d-cab { grid-template-columns: minmax(0, 1fr) repeat(3, 92px) 100px 300px; gap: 4px 8px; }
  .d-linha .tarefa-numeros { flex-wrap: nowrap; justify-content: flex-end; white-space: nowrap; }
  .d-nota { display: block; margin: 8px 0 0; font-size: 12px; line-height: 16px; color: var(--muted); }
  .d-cab { display: grid; align-items: end; height: 28px; padding: 0 13px; font-size: 12px; line-height: 16px; color: var(--muted); white-space: nowrap; }
  .d-cab + .tarefa-cartoes > :first-child { margin-top: 4px; }
}
/* janela mais estreita: os selos cedem para o título não ficar abaixo de 360 px */
@media (min-width: 1100px) and (max-width: 1199px) {
  .tarefa-cartao.d-linha, .d-cab { grid-template-columns: minmax(0, 1fr) repeat(3, 92px) 100px 264px; gap: 4px; }
  .d-linha .tarefa-numeros { gap: 4px; font-size: 12px; }
}
@media (max-width: 599px) {
  .d-col { display: none; }
  .d-sob { display: block; min-height: 16px; }
  .d-linha .tarefa-link { min-height: 44px; }
  .d-linha .tarefa-numeros > * { min-height: 28px; }
  .d-tela .cab-lista .d-fuso { display: none; }
  .d-so-cel { display: inline; }
}
@media (min-width: 600px) { .d-meio.d-cel { white-space: normal; } }
@media (min-width: 1100px) { .d-meio, .d-meio.d-cel { display: none; } }
@media (max-width: 1099px) { .d-col { display: none; } }

/* página da tarefa: etiqueta "Pedida ▾" e a linha do tempo por cima */
.tarefa-faixa li.d-pedida { padding: 0; }
.d-pedida button { position: relative; display: inline-flex; align-items: center; gap: 4px; min-height: 26px; padding: 0 10px; border: 0; border-radius: 999px; background: none; font-size: 13px; }
.d-pedida button:focus-visible { outline: 2px solid var(--color-strong); outline-offset: 2px; }
@media (max-width: 1199px) { .d-pedida button::after { content: ""; position: absolute; inset: -9px 0; } }
/* a pílula ao vivo fica na linha da etiqueta de situação */
.tarefa-topo .d-pilula { flex: none; margin-left: auto; }
.d-tela .tarefa-topo .d-pilula ~ .tarefa-trilho { margin-left: 0; }
.d-tempo { position: fixed; inset: auto; box-sizing: border-box; width: min(360px, calc(100vw - 16px)); max-height: calc(100vh - 96px); margin: 0; padding: 12px; overflow-y: auto; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-subtle); color: var(--color-body); box-shadow: 0 8px 24px rgb(0 0 0 / .25); }
/* o foco vai ao título ao abrir: sem anel, só nele */
.d-tempo h2:focus, .d-tempo h2:focus-visible { outline: none; }
.d-tempo h2 { margin: 0 0 8px; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--color-ink); }
.d-tempo ol { margin: 0; padding: 0; list-style: none; }
.d-tempo li { position: relative; display: grid; grid-template-columns: 12px minmax(0, 1fr); column-gap: 8px; min-height: 44px; }
.d-tempo li:not(:last-child)::before { content: ""; position: absolute; left: 5px; top: 16px; bottom: -4px; width: 2px; background: var(--color-border); }
.d-ponto { font-size: 12px; line-height: 20px; text-align: center; color: #71717a; }
.d-tempo li[data-atual] .d-ponto { color: var(--cor-texto); }
.d-tempo .d-quando { font-size: 14px; line-height: 20px; margin-left: 6px; }
.d-tempo .d-rot { font-size: 13px; line-height: 20px; }
.d-depois { display: block; font-size: 12px; line-height: 16px; color: var(--muted); }
.d-soma { margin: 8px 0 0; padding-top: 8px; border-top: 1px solid var(--color-border); font-size: 13px; line-height: 20px; }
```
