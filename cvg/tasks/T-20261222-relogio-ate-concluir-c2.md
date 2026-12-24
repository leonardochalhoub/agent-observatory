---
id: T-20261222-relogio-ate-concluir-c2
title: "O tempo vai até a conclusão, e as lições aparecem sempre"
titulo: "Conclusão e lições"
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
  - src/server/relogio.ts
  - src/server/desempenho.ts
  - tests/unit/relogio.spec.ts
  - tests/unit/desempenho.spec.ts
creates_paths: []
source_note: "F18a relogio-ate-concluir-c2"
created: 2026-12-24T02:48:28Z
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
accepted_at: 2026-12-24T02:52:52Z
evidence_refs: []

tests:
  paths:
    - tests/unit/relogio.spec.ts
    - tests/unit/desempenho.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T02:49:18Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3d236cf74573c4c43e6185731e2fb929c8cc75fc142f860e8dfc07c2e3ddb3ea
accepted_tier: 1
accepted_attempt_id: 2d12d223-fc6e-4447-bf4f-54d300a7028f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3d236cf74573c4c43e6185731e2fb929c8cc75fc142f860e8dfc07c2e3ddb3ea
acceptance_record_digest: sha256:4ca7aea4a1dbbd078962e1e79838a322e4376c018622989051e68b19d6acb600
---
Papel: worker Davi | especialista-dados-ts.

# O tempo vai até a conclusão, e as lições aparecem sempre

## Pedido do dono
"que as tarefas forneçam de forma rápida essa informação: onde as horas e minutos foram, como, quais motivos" (23/12, 15h53)

"você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras" (23/12, 18h33)

"Isso deve ficar escrito em tabelas" (23/12, 18h33)

"A factory precisa internalizar isso, para que esse aprendizado possa contribuir para criar novas skills" (23/12, 18h33)

Hoje o relógio acaba no último registro do despacho. O que passa dali até a tarefa ser concluída some: há tarefa que dá 49 minutos e ficou três dias em `waiting` até o `done`. Regra: tempo real = do início até `done`, menos a espera pelo dono (`needs_you`); a pausa (`waiting`) fica dentro e aparece como parada.

Dois consertos vão junto, em `montaDesempenho`: a lição escrita sem tarefa, ou de tarefa fora do recorte, some e a tela diz que não há lição; e com `base: "antes"` os quatro números saem de um conjunto e a tabela de causas de outro.

E um terceiro: tarefa com trabalho antigo, estimada só na retomada, conta desde o primeiro despacho, enquanto o `fecha` da Factory conta desde a estimativa; uma tarefa curta aparece com mais de um dia e "muito acima".

## Ciclo anterior
- causa: a folha ficou verde em 19 minutos e depois esperou a vez numa fila de fora do `folha.py fundo`, que não desconta a espera; o aceite foi recusado com 134 minutos, contra o limite de 47,6. O código estava certo.
- correcao: mesmo código, já revisado; preparo, assinatura, laço, aceite e entrega correm numa vaga só, sem fila entre eles.
- skill: lição 082, quem espera vaga: folha verde fecha na mesma vaga em que terminou.

## Behavior
- **B-1** — Item em `done` ou `canceled`, com `historico`: o fim do relógio é a hora da última mudança para o estado em que o item está, se ela for depois do fim do último despacho [pedido: "onde as horas e minutos foram, como, quais motivos"]
- **B-2** — No trecho acrescentado valem as partes que já existem: `needs_you` é `esperando` (sai do real); o resto sem registro é `parada` (até 10 min, `preparando`). Nenhuma regra nova em `emFaixas` [pedido: "onde as horas e minutos foram, como, quais motivos"]
- **B-3** — Sem `historico`, sem mudança para o estado atual, com hora ilegível ou com a conclusão antes do fim do último despacho: como hoje. Reaberta e concluída de novo: a última conclusão. Item que não terminou: como hoje [pedido: "você compara a sua estimativa com a realidade"]
- **B-4** — `vaga`, `juizes` e `repetidas` não mudam, e as faixas continuam somando exatamente `fim - inicio` [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-5** — `licoes` sai de todos os fatos `licao` do arquivo, em qualquer período e factory, inclusive `tarefa: 0` e tarefa que não está na lista; a mais nova primeiro. `antesMin` e `depoisMin` continuam saindo só das comparadas do recorte. Fato sem causa conhecida, sem frase ou sem `onde` continua de fora [pedido: "A factory precisa internalizar isso, para que esse aprendizado possa contribuir para criar novas skills"]
- **B-6** — A tabela `causas` sai do mesmo conjunto dos quatro números (`usadas`): a `parte` de cada causa é da soma que dá `numeros.minutosAcima` [pedido: "Isso deve ficar escrito em tabelas"]
- **B-7** — A primeira estimativa com previsto maior que 0, quando `quando` é "antes" e a hora é legível, diz o começo: despacho encerrado (`settledAt`) antes da hora dela fica de fora, e o relógio começa na hora dela ou no começo do despacho que já estava aberto, o que vier primeiro. Estimativa "depois", sem estimativa, ou nenhum despacho (com sessão) que chegue até ela: como hoje [pedido: "você compara a sua estimativa com a realidade"]

## Onde mexer
O código do 1º ciclo já foi revisado e está no commit `f49459d8`, neste repositório. A base não mudou esses dois arquivos desde então. Traga os dois como estão e rode o teste:
```bash
git show f49459d8:src/server/relogio.ts > src/server/relogio.ts
git show f49459d8:src/server/desempenho.ts > src/server/desempenho.ts
```
Se o comando não for permitido, escreva pelo passo a passo abaixo, que é o que aquele commit faz. Não mude mais nada.

### `src/server/relogio.ts`, em `relogioPorTarefa`

1. Troque `const fim = aberta ? agora : Math.max(...janelas.map((j) => j[1]));` por:
```ts
const ultimo = aberta ? agora : Math.max(...janelas.map((j) => j[1]));
const concluiu = item.status === "done" || item.status === "canceled" ? Date.parse(item.historico?.findLast((h) => h.para === item.status)?.em ?? "") : NaN;
const fim = concluiu > ultimo ? concluiu : ultimo;
```
(`NaN > x` é falso: sem prova, fica `ultimo`.)

2. No laço das repetidas, `recorta([[p.de, p.ate]], inicio, fim)` passa a `recorta([[p.de, p.ate]], inicio, ultimo)`: comando que passou do último despacho não pode crescer com o relógio.

O resto não muda: `marcas` (e com ela a espera pelo dono) e `emFaixas` já usam `fim`.

### `src/server/desempenho.ts`, em `montaDesempenho`
3. `licoes`: parta de `e.fatos.fatos.filter((f) => f.fato === "licao")`, não de `linhas`; o item leva `tarefa: f.tarefa`. O resto da conta e a ordenação ficam.
4. No retorno, `causas: tabelaDeCausas(linhas)` passa a `causas: tabelaDeCausas(usadas)`.
5. `comecosDe(fatos)`: tarefa → `Date.parse(hora)` da primeira estimativa com previsto maior que 0 (por hora), só se ela for "antes". Use o mesmo teste de "estimativa que vale" que `monta` usa, numa função só.
6. Em `desempenho`, leia `lerFatos()` antes do relógio, passe `comecosDe(fatos.fatos)` a `relogioPorTarefa` e entregue os mesmos `fatos` a `montaDesempenho`.

### `src/server/relogio.ts`: o começo (B-7)
7. `relogioPorTarefa(db, agora, comecos: Map<number, number> = new Map())`.
8. O laço dos despachos vira duas passadas: `item.dispatches.flatMap` devolve `{ sups, de, acerto }` só dos que valem hoje (os mesmos `continue` de antes); depois:
```ts
const combinado = comecos.get(item.number);
const chegam = combinado === undefined ? [] : achados.filter((a) => a.acerto === null || a.acerto >= combinado);
for (const { sups, de, acerto } of chegam.length ? chegam : achados) {
```
9. `const inicio = Math.min(...(chegam.length ? [combinado!] : []), ...janelas.map((j) => j[0]));`

## Armadilhas
- A volta ao de hoje olha só despacho com sessão: retomada que ainda não tem registro não pode sumir com a tarefa (F-6).
- Vale a primeira estimativa: uma "antes" posterior a uma "depois" não muda nada (D-22).
- `linha.licao` (a lição da tarefa na lista) não muda.
- Não use a última mudança para `done` de um item que está em `in_progress`: ele foi reaberto.
- `historico` pode ter sido lido antes da conclusão: aí não há a mudança para o estado atual.
- Não mude adaptador, banco, `etapas.ts` nem a rota. Os outros chamadores de `relogioPorTarefa` não passam o terceiro argumento.

## Context
Os testes já estão no repositório: F-1 a F-6 em `tests/unit/relogio.spec.ts` e D-20 a D-22 em `tests/unit/desempenho.spec.ts`. Os anteriores não mudam de valor. A base é `origin/painel-v1`, que já tem o `historico` do item.

## Goal
Tarefa terminada conta do início até a conclusão, com o que veio depois do último trabalho separado em espera pelo dono e parada; toda lição escrita aparece, a tabela de causas fecha com os números do alto, e tarefa estimada antes conta da estimativa.

## Mensagens esperadas na base (medidas em 23/12, sobre `deaed788`; os dois arquivos e os dois testes não mudaram até `490a3a39`)
- 9 vermelhos por asserção (F-1 a F-6, D-20, D-21, D-22) e 32 verdes, nas duas unidades.
- Com a mudança: os 41 verdes, typecheck limpo, `eval_1` em 24 s; `relogio-comeco`, `desempenho-rota`, `historico-do-item` e `desempenho-na-hora` seguem verdes (23), sem mudar de valor.

## Bordas
- entrada: hora ilegível no histórico (F-3); lição sem causa, frase ou `onde` (D-20), eval_1
- legado: estimativa "depois" ou nenhuma, como hoje (F-6, D-22); item sem `historico` (F-3); histórico lido antes de concluir (F-3); lição sem tarefa, `tarefa: 0` (D-20), eval_1
- colisao: reaberta e concluída de novo; reaberta e não terminada (F-3, eval_1)
- tempo: despacho encerrado antes da estimativa (F-5), aberto na hora dela e estimativa depois de tudo (F-6); conclusão antes do fim do despacho (F-3); trecho de até 10 min (F-2); espera depois do último despacho (F-2), eval_1
- falha: comando que passa do último despacho não vira repetição nova (F-4, eval_1)
- real: relógio lido do banco, com sessão, juiz e comandos (F-4, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, o relógio e a conta (os casos novos e os antigos)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/relogio.spec.ts tests/unit/desempenho.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o relógio vai até a conclusão; toda lição aparece; causas e números do mesmo conjunto; estimativa de antes diz o começo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
