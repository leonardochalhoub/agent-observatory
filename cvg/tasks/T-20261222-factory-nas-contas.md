---
id: T-20261222-factory-nas-contas
title: "Os números de cada factory no Dashboard, em Execuções, Traces, Desempenho e FinOps, no servidor"
titulo: "Factory nas contas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/metrics.ts
  - src/server/dashboard.ts
  - src/server/traces.ts
  - src/server/desempenho.ts
  - src/app/api/dashboard/route.ts
  - src/app/api/runs/route.ts
  - src/app/api/traces/route.ts
  - src/app/api/desempenho/route.ts
  - src/app/api/finops/route.ts
creates_paths:
  - tests/unit/factory-nas-contas-cena.ts
  - tests/unit/factory-nas-contas-dashboard.spec.ts
  - tests/unit/factory-nas-contas-rotas.spec.ts
  - tests/unit/factory-nas-contas-finops.spec.ts
  - tests/unit/factory-nas-contas-entrega.spec.ts
source_note: "F18a factory-nas-contas"
created: 2026-12-24T13:49:27Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/factory-nas-contas-dashboard.spec.ts
    - tests/unit/factory-nas-contas-rotas.spec.ts
    - tests/unit/factory-nas-contas-finops.spec.ts
    - tests/unit/factory-nas-contas-entrega.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Iara | especialista-dados-ts.

# Factory nas contas: cada número por factory bate com a aba, no servidor

## Pedido do dono
Resumo dos R-7, R-10, R-16 e R-20 da SPEC_F70 (o texto literal de cada um está em [pedido] abaixo). Escolher uma factory muda os números da aba na hora; a soma das factories com "Sem factory" é o total; "Do pedido à entrega" conta só tarefa que teve trabalho. Nenhuma tela muda nesta folha.

## Ciclo anterior
- Sem ciclo anterior.

## Goal
Os números que a lista de cada aba mostra (porFactory) saem da mesma conta que a aba aberta usa, em /api/dashboard, /api/runs (com limit), /api/traces, /api/desempenho (sem factory) e /api/finops (com factory=). A soma das factories com "Sem factory" é o total, e nenhuma tabela do banco muda.

## Context
Medido no código de hoje:
- `dashboard(db, periodo, agora)` chama `resumoDoPeriodo` (metrics.ts) duas vezes (atual e anterior) e não tem recorte por factory.
- `finops(db, q, factoriaDe, nomes)` (metrics.ts) já devolve `byFactory` com todas as factories; `factoriaDe` é a conta de factory, passada pela rota.
- `/api/traces` tem tabela pronta (`naHora`, `/interno/traces`) com `factory` em cada linha (`LinhaDaTabela`); o caminho sem tabela (`deAntes`) usa `listTraces` e não tem factory por linha.
- `/api/runs` usa `listRuns` com `page`; a linha `ListedRun.id` é a execução raiz da linha.
- `/api/desempenho` tem `tarefas` com `factory` (null = sem factory); `pedidoAEntrega` conta toda tarefa de `doRecorte`, com ou sem trabalho.

Desenho (não redesenhe):
- `donasDe(db)` (folha A, factories.ts) devolve `{ peloProjeto, dona, declaradas }`. Esta folha usa `dona` (factory de cada execução, seguindo a tarefa) para execuções e `declaradas` para as entradas. Não chama `factoryDasExecucoes` direto.
- Em metrics.ts, uma função nova `resumoPorFactory(db, range, dona, declaradas)` lê `calls` e `clippedRuns` uma vez e agrupa por `dona.get(runId) ?? "sem-factory"`. Com `dashboard` pedindo atual e anterior, são duas leituras, não uma por factory.
- Em metrics.ts, `entradasDasFactories(declaradas)` devolve um Record com todas as factories declaradas e `sem-factory`, todas com zero (`null` para custo e tempo). É a regra das entradas para todas as rotas.
- Em traces.ts, o corpo de `paginaDeTraces` vira `filtraLinhas(tabela, f, now)`, puro, e `porFactoryDas(linhas, declaradas)` conta as linhas filtradas. Sem `factory=`, `/api/traces` devolve `porFactory`; a rota usa a tabela pronta quando ela existe e `tabelaDeTraces(db, true)` quando não existe.
- `pedidoAEntrega` conta só o item com pelo menos um despacho começado (`dispatches.some((d) => d.startedAt)`): é o trabalho que houve. Item criado já pronto não tem despacho e não entra. NÃO use o relógio para isso: despacho sem sessão legível continua contando (tests/unit/desempenho-aprendeu.spec.ts).

## Behavior
- **B-1** — O Dashboard tem `porFactory` com uma entrada por factory declarada e por `sem-factory`: `custo`, `execucoes`, `tempo` e `aceite`, cada um com o mesmo formato dos campos de cima. As execuções somam o total [pedido: "A soma das factories com "Sem factory" DEVE ser igual ao total de "Todas as factories"." (R-10)] (NC-1)
- **B-2** — O custo de cada factory é o `byFactory` do FinOps com a mesma conta; sem preço, o custo é `null` e conta a chamada sem preço; aurora + horta = total [pedido: "A soma das factories com "Sem factory" DEVE ser igual ao total de "Todas as factories." (R-10)] (NC-2)
- **B-3** — O tempo de parede por factory soma o total; factory sem uso no período tem `null`, não zero [pedido: "Cada linha DEVE mostrar um número, e ele DEVE ser o mesmo que a aba aberta mostra depois da escolha" (R-7)] (NC-3)
- **B-4** — Cada folha do aceite vai para a factory da execução da sua primeira linha de gate; a soma do aceite é o total [pedido: "Cada linha DEVE mostrar um número, e ele DEVE ser o mesmo que a aba aberta mostra depois da escolha" (R-7)] (NC-4)
- **B-5** — Sem comparação possível, o `antes` de cada factory é `null`, como no total [pedido: "Cada linha DEVE mostrar um número, e ele DEVE ser o mesmo que a aba aberta mostra depois da escolha" (R-7)] (NC-5)
- **B-6** — Sem `factories.yaml`, só `sem-factory` aparece, com as quatro execuções [pedido: "A soma das factories com "Sem factory" DEVE ser igual ao total de "Todas as factories"." (R-10)] (NC-6)
- **B-7** — O segundo pedido seguido ao Dashboard não lê os repositórios de novo; a conta das donas fica guardada por conexão [pedido: "o servidor NÃO DEVE ficar mais lento do que hoje" (R-16)] (NC-7)
- **B-8** — `/api/runs` com `limit` tem `porFactory` que conta a lista filtrada inteira, não a página; sem `limit`, e com `factory=`, não tem [pedido: "Cada linha DEVE mostrar um número, e ele DEVE ser o mesmo que a aba aberta mostra depois da escolha" (R-7)] (NC-8, NC-9)
- **B-9** — `/api/traces` tem `porFactory` das sessões filtradas, `sem-factory` para quem não tem factory; com `factory=`, não tem [pedido: "Cada linha DEVE mostrar um número, e ele DEVE ser o mesmo que a aba aberta mostra depois da escolha" (R-7)] (NC-10)
- **B-10** — `/api/desempenho` sem `factory` tem `porFactory` com as tarefas da resposta; com `factory`, não tem [pedido: "A soma das factories com "Sem factory" DEVE ser igual ao total de "Todas as factories"." (R-10)] (NC-15)
- **B-11** — `/api/finops?factory=` corta o total, os agentes, os projetos e a lista de operações (também pela foto); `byFactory` segue com todas as factories [pedido: "Cada linha DEVE mostrar um número, e ele DEVE ser o mesmo que a aba aberta mostra depois da escolha" (R-7: "custo no FinOps")] (NC-12, NC-13)
- **B-12** — Factory desconhecida dá 200 com zeros; id malformado dá 400 em /api/runs, /api/traces e /api/finops [pedido: "Aba sem nada daquela factory DEVE dizer isso ... NÃO DEVE ficar em branco." (R-14)] (NC-11, NC-14)
- **B-13** — "Do pedido à entrega" conta só tarefa que teve trabalho, com e sem factory escolhida: 90 min com as tarefas 1 e 2 (60 e 120), não 60; com a factory horta, 120 [pedido: 'Do pedido à entrega' DEVE contar só tarefa que teve trabalho, com ou sem factory escolhida. (R-20)] (NC-16, NC-17)

## Onde mexer (arquivo e função)
Nove arquivos, todos fora de `tests/`:
1. `src/server/metrics.ts`: `resumoPorFactory`, `entradasDasFactories`; `finops` recebe `factory?` e corta `calls`, `clippedRuns` e as chamadas que dependem deles. O `repos` e o `factoriaDe` são lidos antes de `calls`.
2. `src/server/dashboard.ts`: `dashboard(db, periodo, agora, declaracao = lerDeclaracao())` acrescenta `porFactory`; `primeiraTentativa` passa a trazer `r.id` (execução da primeira linha de gate).
3. `src/server/traces.ts`: `filtraLinhas`, `porFactoryDas`; `paginaDeTraces` usa `filtraLinhas` (saída igual).
4. `src/server/desempenho.ts`: `porFactory` (só quando a rota não tem factory) e `pedidoAEntrega` com as tarefas que tiveram trabalho.
5. `src/app/api/dashboard/route.ts`: passa `donasDe(db)` e a declaração.
6. `src/app/api/runs/route.ts`: `porFactory` com `limit`, sem `factory`; a conta vem de `donasDe(db).dona`.
7. `src/app/api/traces/route.ts`: `porFactory` (tabela pronta ou `tabelaDeTraces(db, true)`), sem `factory`.
8. `src/app/api/desempenho/route.ts`: `porFactory` só quando o pedido não tem `factory`.
9. `src/app/api/finops/route.ts`: `factory` lido com `lerRecorte`; 400 se malformado; cortado nas três chamadas e na foto.

Não tocar: `src/server/factories.ts` (é da folha A), `recorte.ts`, `tarefas.ts`, `quadro.ts`, `horas.ts`, `provenance`, nenhum componente de tela, nenhuma tabela do banco.

## Armadilhas
- Não chame `resumoDoPeriodo` uma vez por factory: agrupe a leitura de `calls` e `clippedRuns`.
- Custo e execuções somam o total; `modelosSemPreco` e a porcentagem do aceite não entram na soma nem nos testes.
- `factory=` ausente não muda nada: a impressão digital de `finops-leve.spec.ts` é a guarda.
- O `byFactory` do FinOps segue com todas as factories, mesmo com `factory=`.
- Na foto de `/api/finops`, a primeira carga com `factory=` guarda a lista cortada; a carga sem o parâmetro guarda a inteira. Não misture.
- `/api/traces` deve olhar `factory` na linha da tabela pronta (já existe), e não refazer a conta.
- Mudança do formato da resposta de `/api/desempenho` e `/api/runs`: só acrescenta `porFactory`, e só quando a rota não recebe `factory`.
- O repositório é público: factories inventadas ("Factory Aurora", "Factory Horta", "Factory Padaria") nos testes, sem dado real.

## Mensagens esperadas na base
Medidas com os testes novos rodados na base (árvore de trabalho, sem mudar src):
- NC-1 a NC-6: `TypeError: Cannot convert undefined or null to object` (sem `porFactory`).
- NC-7: `expected 0 to be greater than 0` (a base não lê os repositórios no Dashboard).
- NC-8 e NC-10: `expected undefined to deeply equal { aurora: 1, horta: 2, …(2) }`.
- NC-12: `expected [ 4, 4 ] to deeply equal [ 4, 2 ]`.
- NC-13: `expected [ 'r1', 'r2', 'r3', 'r4' ] to deeply equal [ 'r2', 'r3' ]`.
- NC-14: `expected 4 to be +0` (factory=ghost ignorado na base).
- NC-15: `expected undefined to deeply equal { aurora: 1, horta: 1, …(2) }`.
- NC-16: `expected 60 to be 90`; NC-17: `expected 1 to be null`.
- Guardas que passam na base (não podem mudar): NC-9 (sem limit e com factory não têm porFactory), NC-11 (400 de id malformado nas rotas de runs e traces, e 200 vazio no runs com factory fantasma).
- Total na base: 15 vermelhos de 17 (NC-1 a NC-8, NC-10, NC-12 a NC-17) e 2 verdes de guarda (NC-9, NC-11).

## Rótulos
Nenhum texto de tela muda. Nenhuma entrada nova em `src/i18n`.

## Goal de arquivos
- Testes novos: `tests/unit/factory-nas-contas-cena.ts` (cena inventada e helpers), `tests/unit/factory-nas-contas-dashboard.spec.ts` (NC-1 a NC-7), `tests/unit/factory-nas-contas-rotas.spec.ts` (NC-8 a NC-11), `tests/unit/factory-nas-contas-finops.spec.ts` (NC-12 a NC-14), `tests/unit/factory-nas-contas-entrega.spec.ts` (NC-15 a NC-17).
- Antigo a ajustar, com a conta no `testes.patch`: `tests/unit/desempenho-rota.spec.ts`, R-2 (linha 60): o `Object.keys` do corpo de `/api/desempenho?periodo=mes` passa a ter `porFactory`.

## Success Criteria

```bash
# eval_1: tipos e os quatro arquivos novos, um por vez (um vizinho que existe não passa por este)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  for f in tests/unit/factory-nas-contas-dashboard.spec.ts tests/unit/factory-nas-contas-rotas.spec.ts tests/unit/factory-nas-contas-finops.spec.ts tests/unit/factory-nas-contas-entrega.spec.ts; do
    [ -f "$f" ] || { echo "falta $f"; return 1; }
    npx vitest run "$f" 2>&1 | tail -40 || return 1
  done
  n=$(git diff --name-only HEAD | grep -v '^tests/' | wc -l); [ "$n" -le 12 ] || { echo "arquivos fora de tests/: $n"; return 1; }
}
# eval_2: os antigos que leem estas contas; integração e o resto dos ligados rodam no fechamento
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 300 npx vitest run tests/unit/desempenho-rota.spec.ts tests/unit/desempenho-aprendeu.spec.ts tests/unit/finops-leve.spec.ts tests/unit/traces-na-hora.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e os quatro arquivos novos, um por vez: B-1 a B-13 (NC-1 a NC-17); a contagem de arquivos fora de tests/ é no máximo 12"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "os testes antigos destas contas: só o R-2 de desempenho-rota muda, no commit da spec"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-8, B-10, B-11]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Bordas
- entrada: factory malformada dá 400 em runs, traces e finops (tests/unit/factory-nas-contas-rotas.spec.ts NC-11, tests/unit/factory-nas-contas-finops.spec.ts NC-14, eval_1); factory fantasma dá 200 com zero (NC-11 e NC-14)
- legado: sem `factories.yaml`, só `sem-factory` (tests/unit/factory-nas-contas-dashboard.spec.ts NC-6, eval_1); `/api/runs` sem `limit` e `/api/desempenho` com `factory=` não têm `porFactory` (NC-9, NC-15)
- colisao: dois pedidos seguidos ao Dashboard leem os repositórios uma vez (NC-7, eval_1); o `factory=` e a foto do FinOps saem do mesmo corte (NC-13, eval_1)
- tempo: a execução que chega entra na factory dela no pedido seguinte, pela conta guardada que muda com o `total_changes` (`donasDe` de A); coberto pela prévia com o banco real, não aqui
- falha: nenhuma entrega com trabalho dá `null`, e nunca um zero inventado (NC-17, eval_1)
- real: n/a — dado real não entra no repositório público; a conta por factory e a velocidade (A-8) se conferem na prévia, só leitura

## Context (testes antigos)
Lidos antes do contrato, com o que pode mudar:
- `tests/unit/desempenho-rota.spec.ts` R-2 (linha 60): `Object.keys` do corpo sem factory ganha `porFactory`. Entra no `testes.patch` com comentário.
- `tests/unit/desempenho-aprendeu.spec.ts` linha 214: `pedidoEntrega` `{ atual: 300, passada: 1440 }`. Não muda: todas as tarefas dele têm despacho começado. Não edite o teste.
- `tests/unit/dashboard.spec.ts`, `finops-leve.spec.ts` (impressão digital de `finops()`, não muda: `finops()` não ganha campo), `runs-pagina.spec.ts`, `traces-api.spec.ts`, `traces-na-hora.spec.ts`, `finops-fabrica.spec.ts`, `finops-projetos.spec.ts`: comparam campos, não o corpo inteiro; não mudam.
- E2E de Desempenho (`tests/e2e/desempenho-*`, `aprendeu-*`) usam `pedidoEntrega` em cena mockada: não dependem desta folha; se mudarem, o motivo vai no relatório da folha.
- `tests/integration/finops.spec.ts` e `respostas-prontas.spec.ts`: rodam depois do build.

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Renata | agentspec:architect:genai-architect
- worker: Iara | especialista-dados-ts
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
