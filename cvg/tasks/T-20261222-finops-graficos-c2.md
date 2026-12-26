---
id: T-20261222-finops-graficos-c2
title: "FinOps: gráficos mais limpos, com os mesmos números"
titulo: "Gráficos do FinOps mais limpos, com os mesmos números"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/DiaADia.tsx
  - src/components/Barras.tsx
  - src/components/barras.css
  - src/app/globals.css
creates_paths: []
source_note: "F18a finops-graficos"
created: 2026-12-26T06:12:10Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T07:12:25Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T07:04:47Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d6ec08f6b92234a83a5d9c0b964f14b79f6cd8fc5d1f91e1b3bce5d7a490959e
accepted_tier: 1
accepted_attempt_id: 2c3b15b8-fa51-4d45-bb2e-5b41a8eab31e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d6ec08f6b92234a83a5d9c0b964f14b79f6cd8fc5d1f91e1b3bce5d7a490959e
acceptance_record_digest: sha256:2ccca88858fd5f2d8883f99ca0e97461f6b33a61a4a125657348658814b92cc1
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# Gráficos do dia a dia e das barras do FinOps: mais limpos, com valor acima e cor neutra

## Pedido do dono
"Os gráficos estão nota 7 e podem ficar melhores. Hoje aparece um retângulo nos itens e, ao clicar, os metadados (equivalente a API, chamada, tokens de entrada e de saída, cache, total). Os metadados estão bons como estão; o que melhora é o gráfico."

## Behavior
- **B-1** — o realce da coluna sob o ponteiro deixa de ser o retângulo cinza: o cursor do `Tooltip` passa a ser uma faixa de 6 % de `--color-ink` (atributo `fill` citando `--color-ink`), com raio 6; as outras colunas ficam com `fillOpacity` 0.55. Sem transição com movimento reduzido. Não há seleção nova nem atalho de teclado. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]
- **B-2** — barras de US$ e de chamadas neutras: `color-mix` de `--color-ink` a 78 % (US$) e a 52 % (chamadas). Nada de azul (`--serie-custo`) nem mostarda (`--serie-chamadas`). Tokens mantêm as cores da legenda. O dia em curso continua hachurado, na cor nova. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]
- **B-3** — `barSize` 22 px; 18 px em largura até 984 px. Raio 4 no topo da barra. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]
- **B-4** — os três painéis com a mesma altura de plotagem, perto de 168 px. Conferir o D-8: o painel de custo cabe em 1248×790. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]
- **B-5** — valor escrito acima das barras de US$ e de chamadas, quando há até 12 baldes. Usa o mesmo formatador que o balão (`custoDoDia` e `int`), para o número bater com o balão. 12 px, `tabular-nums`, `--color-body`. Nenhum rótulo acima de 12 baldes. O balão não muda. [pedido: "Os metadados estão bons como estão"]
- **B-6** — barras por modelo, projeto e factory: trilho e preenchimento de 6 px, raio 3, preenchimento em `color-mix` de `--color-ink` a 75 %, trilho em `--color-border`. "Sem factory" continua hachurada. [pedido: "Os gráficos estão nota 7 e podem ficar melhores"]

## Context
- `src/components/DiaADia.tsx`: `COR` (usd e calls com azul e mostarda), `Grafico` (`Tooltip cursor`, `Bar maxBarSize 36`, `YAxis`), `balao` (o balão, que não muda) e `custoDoDia`.
- `src/components/Barras.tsx` e `src/components/barras.css`: trilha `.barras-trilha` de 8 px e barra `.barras-barra` em `--serie-custo`.
- `src/app/globals.css`: tokens `--serie-*` (claro e escuro), `.dias .chart-tip`, `.dias .recharts-cartesian-grid`.
- Tokens novos nas duas temas, feitos com `color-mix` a partir de `--color-ink` (78 %, 52 %, 75 %, 6 %). Nenhuma cor fixa em `.ts` ou `.tsx`.
- Não há texto novo: o rótulo acima da barra usa o formatador já existente. Se surgir texto, vai para `src/i18n/finops.json` nos três idiomas.

## Ciclo anterior

- causa: o teste apontava o mouse fora da janela e lia o parâmetro errado
- correcao: rola o painel, confere de e ate, tolera pedido tardio
- skill: factory-licoes: rodar o teste contra um código antes de assinar

## Goal
Os gráficos do FinOps ficam legíveis em uma olhada: uma coluna em destaque, cores neutras, valor escrito quando cabe, e as barras de modelo, projeto e factory mais finas. Os números, os preços, os dados do clique e o comportamento do clique não mudam.

## Mensagens esperadas na base
- `tests/e2e/finops-desenho.spec.ts` DS-1 a DS-6 falham na base (o cursor do Recharts é cinza, as cores são azul e mostarda, as barras têm 18/36 px, as alturas diferem, não há rótulo, a trilha tem 8 px). DS-7 passa na base e na nova: é guarda do clique.
- `tests/e2e/finops-barras.spec.ts` BA-3 passa na base (trava a trilha de 8 px) e precisa do ajuste de "Testes antigos" para 6 px; sem o ajuste, falha depois do desenho.

## Testes antigos
Já ajustados e no commit (BA-3: trilha de 6 px; D-2: área de plotagem 168 px em 1248 e 130 px em 390, a mesma nos três; só o último com datas). D-4 não muda: o cursor novo continua sendo o `.recharts-tooltip-cursor`. Não mexa em `tests/`.

## Bordas
- entrada: valores ausentes (`nanoUsd` null, `calls` 0) não ganham rótulo nem coluna, e a coluna de dia sem execução segue o texto "nenhuma execução" do balão (DS-5, eval_2).
- legado: o balão, a fonte e o clique não mudam (tests/e2e/finops-desenho.spec.ts, DS-7)
- colisao: n/a — nenhuma escrita em `src/server`, `config/prices.json` ou banco.
- tempo: o gráfico segue na mesma leitura de `/api/finops`, sem consulta nova (`tests/unit/finops-leve.spec.ts`, FLE-1 a FLE-9, não muda).
- falha: período sem dado não desenha barra nem rótulo (tests/e2e/finops-desenho.spec.ts)
- real: n/a — conferido pela SUPERVISORA na prévia com dado real, depois da entrega

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min); a unidade já cobre as funções puras dos gráficos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/dias.spec.ts tests/unit/barras.spec.ts
}
# eval_2: build fora da trava; depois, só os casos que medem o desenho, sob a trava compartilhada
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-desenho.spec.ts tests/e2e/finops-barras.spec.ts tests/e2e/finops-dias.spec.ts -g "DS-|BA-3|D-2|D-4|D-8"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade das funções puras dos gráficos (dias, barras), sem regressão"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "DS-1 a DS-7 e os testes antigos ajustados (BA-3, D-2, D-4, D-8), claro e escuro, em 390, 984 e 1248"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
