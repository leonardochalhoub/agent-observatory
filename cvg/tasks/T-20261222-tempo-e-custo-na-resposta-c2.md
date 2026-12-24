---
id: T-20261222-tempo-e-custo-na-resposta-c2
title: "O FinOps diz quanto tempo leva e quanto custa cada tarefa, na resposta do servidor"
titulo: "Tempo e custo na resposta"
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
  - src/server/metrics.ts
  - src/app/api/finops/route.ts
creates_paths:
  - src/server/contas-tarefas.ts
  - src/app/api/finops/tarefas/route.ts

source_note: "F77 SPEC_F77_FINOPS_TEMPO (partes 1 e 2, servidor); amostra e tela ficam fora desta folha"
created: 2026-12-24T15:30:00Z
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

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Celina
signed_off_at: 2026-12-24T15:50:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:aaa03f4b6413c0fada4caf2acba9e09698ed08a217fcdde4940d6e5f79843125
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T16:10:39Z
accepted_tier: 1
accepted_attempt_id: 13f4ffc0-39fe-435d-8f5f-aa6c8f4f2c81
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:aaa03f4b6413c0fada4caf2acba9e09698ed08a217fcdde4940d6e5f79843125
acceptance_record_digest: sha256:8c9e54e843496389b0a62e2a752cc56cb4aa44ff786037162c647983e53b16e8
---
Papel: worker Olga | especialista-dados-ts.

# O FinOps diz quanto tempo leva e quanto custa cada tarefa, na resposta do servidor

> **Why:** o dono quer saber, na aba FinOps, quanto tempo leva e quanto custa uma tarefa, por factory e por período, com a conta fechando no total do FinOps.

## 1. Formato da resposta (a tela é escrita em cima disto)

Campo novo `tarefas` na resposta de `GET /api/finops`. A rota (`src/app/api/finops/route.ts`) junta `tarefas: blocoDasTarefas(db, params)` à resposta de `paginaFinops`; `finops()` não muda (ver seção 2). Tipos exatos, em TypeScript. Valores do exemplo são inventados ("Loja Aurora").

```ts
/** Medida de uma lista. Com n < 10 (`poucas`), `p90` e `media` são null: não se mostra o 9 em cada 10 de poucas tarefas. */
type Medida = { tipico: number | null; p90: number | null; media: number | null; n: number; poucas: boolean };

type Recorte = {
  factory: string | null;   // id ("loja-aurora"); null = Todas
  nome: string | null;      // "Loja Aurora" (sem o prefixo "Factory "); "Sem factory" para sem-factory; null = Todas
  tempo: Medida;            // MINUTOS de trabalho, por tarefa concluída no período que tem registro de tempo
  custo: Medida;            // NANODÓLARES (US$ 1 = 1e9), por tarefa concluída no período que tem custo
  top10: { fracao: number | null; nano: number | null; totalNano: number | null };  // as 10 mais caras (ver B-10)
  papeis: { supervisor: Medida; worker: Medida; "sub-worker": Medida };  // MINUTOS, por execução que termina no período
  semRegistro: number;      // tarefas concluídas no período sem registro de tempo (nunca zero no lugar de falta)
  abertas: { n: number; maisAntigaDias: number | null };   // agora, sem período; dias inteiros desde criadaEm
  soma: {
    tarefasNano: number | null;   // custo das tarefas do recorte no período (concluídas ou não)
    concluidasNano: number | null; // parte de tarefasNano que é de tarefa concluída no período
    outrasNano: number | null;     // parte de tarefasNano que é de tarefa aberta ou concluída fora do período
    foraNano: number | null;       // custo do período que não é de tarefa nenhuma
    totalNano: number | null;      // total do FinOps no mesmo recorte (Todas: total.nanoUsd; factory: byFactory)
    diferencaNano: number | null;  // (tarefasNano ?? 0) + (foraNano ?? 0) - (totalNano ?? 0); deve ser 0
  };
};

type BlocoTarefas = {
  periodo: { de: string; ate: string };  // dias de São Paulo, AAAA-MM-DD; "ate" incluso
  atual: Recorte;                         // a factory pedida, ou Todas
  porFactory: Recorte[];                  // uma linha por factory declarada, na ordem do factories.yaml; "sem-factory" por último; sempre todas
};

/** Exemplo inventado (Loja Aurora, dezembro). Só a forma importa; os números são de mentira. */
const exemplo: BlocoTarefas = {
  periodo: { de: "2026-12-01", ate: "2026-12-31" },
  atual: {
    factory: null, nome: null,
    tempo: { tipico: 39, p90: 221.5, media: 74.2, n: 188, poucas: false },
    custo: { tipico: 3470000000, p90: 17630000000, media: 10120000000, n: 188, poucas: false },
    top10: { fracao: 0.49, nano: 9900000000000, totalNano: 20200000000000 },
    papeis: {
      supervisor: { tipico: 12, p90: 95, media: 30, n: 200, poucas: false },
      worker: { tipico: 8, p90: 60, media: 19, n: 310, poucas: false },
      "sub-worker": { tipico: 2, p90: null, media: null, n: 4, poucas: true },
    },
    semRegistro: 26,
    abertas: { n: 32, maisAntigaDias: 11 },
    soma: { tarefasNano: 20200000000000, concluidasNano: 18000000000000, outrasNano: 2200000000000, foraNano: 3100000000000, totalNano: 23300000000000, diferencaNano: 0 },
  },
  porFactory: [
    { factory: "horta", nome: "Horta", tempo: { tipico: null, p90: null, media: null, n: 0, poucas: true }, custo: { tipico: null, p90: null, media: null, n: 0, poucas: true }, top10: { fracao: null, nano: null, totalNano: null }, papeis: { supervisor: { tipico: null, p90: null, media: null, n: 0, poucas: true }, worker: { tipico: null, p90: null, media: null, n: 0, poucas: true }, "sub-worker": { tipico: null, p90: null, media: null, n: 0, poucas: true } }, semRegistro: 0, abertas: { n: 0, maisAntigaDias: null }, soma: { tarefasNano: null, concluidasNano: null, outrasNano: null, foraNano: null, totalNano: null, diferencaNano: null } },
    // "loja-aurora" e "padaria" têm o mesmo formato; "sem-factory" (nome "Sem factory") vem por último
  ],
};
```

**Lista que cada número abre (rota própria, sob pedido):** `GET /api/finops/tarefas?period=mes&from=&to=&factory=&medida=`. Resposta `200`:

```ts
type Linha = {
  tarefa: number | null;     // número da tarefa; null quando a execução não é de tarefa
  titulo: string;            // título da tarefa; sem tarefa, o título da execução ou "sem título"
  factory: string;           // id da factory da linha
  minutos: number | null;    // para tempo, papeis e sem-registro
  nanoUsd: number | null;    // para custo e top10
  estado: string | null;     // estado da tarefa no Orca ("done", "in_progress", ...)
  idadeDias: number | null;  // para abertas
  execucao: number | null;   // para papeis: a execução; para o resto, null
  parcial: boolean;          // true se alguma chamada da tarefa não tem preço (o custo soma só o que tem preço)
};
type ListaDoBloco = { medida: "tempo" | "custo" | "top10" | "sem-registro" | "abertas" | "supervisor" | "worker" | "sub-worker"; linhas: Linha[] };
```

Ordem: tempo, custo, top10, papeis, do maior para o menor (empate: número menor primeiro); abertas, da mais antiga (`idadeDias` maior) para a mais nova; sem-registro, pelo número, maior primeiro. Tamanho: `linhas.length` é a quantidade que o número mostra (`tempo.n`, `custo.n`, 10 em top10, `semRegistro`, `abertas.n`, `papeis.<papel>.n`). Medida que não existe: `400`. Período ou `from`/`to` inválidos: `400`, como em `/api/finops`. Factory que não existe: `200` com `linhas: []`.

## 2. Contexto (o que já existe no `painel-v1` de hoje)

- **Factory das tarefas e das execuções (parte 2 da F77): já entrou.** `src/server/factories.ts` tem `donasPeloProjeto`, `seguemATarefa`, `factoryDasExecucoes` e `donasDe` (`peloProjeto` e `dona`). `factoryDaTarefa(t, base)` usa a base. Testes: `tests/unit/gasto-na-factory.spec.ts` (GF-1 a GF-6). Esta folha **usa** isso e não muda `factories.ts`.
- **O tempo de trabalho com pausa de 10 min NÃO está em `src/server/horas.ts`.** O que está lá é `horasDaFactory`, que faz `ended_at - started_at` e serve ao total de horas do README; não usar. A regra da conta de referência está em `contas-275.mts` (script fora do repositório): por execução, os registros `usage.ts` e `event.ts` (execução com `usage`, sem `kind = 'fabrica_role'`), juntados quando a pausa entre dois registros seguidos é de até 10 min (`<= 600000` ms). O trecho é do primeiro ao último registro de cada grupo; o tempo de uma tarefa é a união dos trechos das execuções dela, sem contar duas vezes o que se sobrepõe. `src/server/relogio.ts` (Tokenomics) usa outra junção (registros de todas as execuções juntos e chamadas); não é a mesma conta. Ver dúvida 1.
- **Papel** (`SUPERVISOR`, `WORKER`, `SUB-WORKER`): o mesmo de `papeisDoGrafo` (`src/server/papeis.ts`), o que a lista de Operações já usa. `agente` e `juiz` ficam fora das três linhas.
- **Preço:** `src/server/pricing.ts` dá `nanoUsd` por chamada (`tokens x preço x 1000`). `config/prices.json` não muda. `claude-sonnet-5-5`: US$ 2 de entrada e US$ 10 de saída por milhão, ou seja 2000 e 10000 nanodólares por token.
- **Cache:** `/api/finops?period=mes` já está na lista de aquecidas (`src/server/runtime.ts`, `OITO`) e passa pela fila `prontas`. O bloco entra na mesma resposta e não muda a fila.
- **`finops()` não muda.** `tests/unit/finops-leve.spec.ts` fixa as chaves dele. O bloco é calculado por uma função nova, `blocoDasTarefas`, que a rota junta à resposta.

## 3. Regras de cálculo

- **Tarefa concluída no período:** `estado === "done"` e o dia de São Paulo de `terminadaEm ?? atualizadaEm` está entre `periodo.de` e `periodo.ate`. (Fallback para `atualizadaEm` é o que a conta de referência faz; dúvida 4.)
- **Tempo da tarefa:** união dos trechos de todas as execuções dela (qualquer data), pela regra acima. Sem trecho de duração maior que zero: sem registro.
- **Custo da tarefa:** soma de `nanoUsd` de todas as chamadas de todas as execuções dela, sem recorte de período. Chamada sem preço não soma; sem nenhuma chamada com preço, o custo é null.
- **Execução compartilhada:** conta no custo de cada tarefa que a lista (B-5), mas na soma (`soma.tarefasNano`) vale uma vez: a do despacho mais novo (`inicio`; sem `inicio` perde; empate, número de tarefa maior). Igual a `seguemATarefa`.
- **Factory:** da tarefa, `factoryDaTarefa(t, donasDe(db).peloProjeto)`; da execução sem tarefa, `donasDe(db).dona`. Execução de tarefa, na soma, sai com a factory da tarefa dela.
- **Soma** (por recorte, por período): `tarefasNano` = chamadas com preço do período de execuções que são de tarefa (com a execução compartilhada na tarefa da soma), por factory da tarefa; `foraNano` = chamadas com preço do período de execuções sem tarefa, pela factory da execução; `totalNano` = total do FinOps do mesmo recorte. Nada disso usa `ended_at - started_at`.
- **Decisões da supervisora:** as dúvidas 1 a 7 e 10 da lista no fim ficam como a folha propõe, menos a 6: o papel de cada execução segue a ordem da conta de referência (primeiro as árvores de `runTree` dos supervisores despachados, a primeira execução de cada despacho; depois as raízes sem `spawn` que as chame; depois o resto; vale o primeiro papel dado). Chamada sem preço não entra nem no total nem nas parcelas.
- **Abertas:** `estado` em `planned`, `waiting`, `in_progress`, `needs_you`, agora, sem período. Não entram em tempo nem em custo de concluídas; a idade vem de `criadaEm` com `now`.
- **Papéis:** por execução com `usage` e `papel` em supervisor, worker ou sub-worker, que termina (último registro) no período; factory pela regra da execução.
- **Top 10:** entre as concluídas no período com custo, as 10 de maior `custo` (todas as execuções, qualquer data). `fracao = soma das 10 / soma de todas as concluídas com custo`.
- **Medida:** `tipico` é a mediana com interpolação linear (posição `(n-1) x p`); `p90` a posição `0,9`; `media` a média. Com `n < 10`: `poucas = true`, `p90 = null`, `media = null`. Sem valor: `tipico = null`, `n = 0`.
- **Período:** o do `periodRange` de `src/lib/period.ts` (semana começa na segunda; "intervalo" inclui `to`). Agora é o `now` da rota (`clock()` / `OBS_NOW`), nunca a data real.
- **Factories:** todas as declaradas, na ordem do `factories.yaml`, e `sem-factory` por último, mesmo sem dado.

## Ciclo anterior

- causa: a cena do teste gravava o épico com chave que o registro recusa, e um teste antigo não previa o campo novo da rota
- correcao: testes corrigidos pela supervisora; o código do primeiro ciclo é reaproveitado
- skill: dado inventado de teste segue o formato que o leitor do produto aceita

## Goal

Um bloco `tarefas` na resposta de `/api/finops` e uma rota de lista, com as contas acima. Só servidor: a tela e a amostra são outras folhas. Números em nanodólares e minutos, como acima.

## Context

Ver a seção 2. Os testes desta folha usam tarefas do Orca e chamadas **inventadas** ("Loja Aurora", "Horta", "Padaria"), com a mesma forma de `tests/unit/gasto-na-factory.spec.ts`: `tarefasDoOrca` mockado, `run` e `usage` gravados no banco de teste.

## Pedido do dono

"na aba finops, eu quero métricas sobre Factories e Tarefas e Execuções, como tempo médio de execução e outras que [...] achem relevantes"

"onde o dinheiro se concentra"

## Behavior

Cada B-n tem o teste que o prova entre parênteses. A conta de cada número está nos comentários de `tests/unit/finops-tarefas.spec.ts` e `tests/unit/contas-tarefas.spec.ts`.

- **B-1** — GIVEN uma tarefa com uma execução e registros WHEN o bloco é calculado THEN `tarefas` tem exatamente as chaves `periodo`, `atual` e `porFactory`, e cada recorte tem as chaves do formato da seção 1 (FT-1, IT-1) [pedido: "métricas sobre Factories e Tarefas e Execuções"]
- **B-2** — GIVEN uma tarefa de dois trechos com pausa de 22 min entre eles (registros 10:00, 10:05, 10:08 e 10:30, 10:33) WHEN o bloco é calculado THEN o tempo é 11 min (8 + 3), não os 33 min do começo ao fim (FT-2) [pedido: "tempo médio de execução"]
- **B-3** — GIVEN registros a cada 10 min (pausa de exatos 10 min) WHEN calculado THEN a pausa conta como trabalho; uma tarefa aberta com 300 h de registros não entra no tempo, e `abertas.maisAntigaDias` é 14 para criada em 10/12 às 09:00 com `now` em 24/12 às 12:00 (FT-3) [pedido: "achem relevantes"]
- **B-4** — GIVEN uma tarefa concluída sem nenhum registro e outra com um só registro WHEN calculado THEN `semRegistro` é 2, `tempo.n` é 0 e `tempo.tipico` é null; o custo só tem a que tem chamada (FT-4) [pedido: "achem relevantes"]
- **B-5** — GIVEN uma execução de SUPERVISOR de uma tarefa (530) que também está no despacho de outra mais nova (531) WHEN calculado THEN o custo de 530 e o de 531 incluem a execução; a soma (`soma.tarefasNano`) conta ela só na 531 (FT-5) [pedido: "achem relevantes"]
- **B-6** — GIVEN tarefas, uma execução sem tarefa na padaria e chamadas em 21/12, 22/12 e 23/12 WHEN calculado para semana, mês e intervalo 22/12 a 24/12, para Todas e para cada factory THEN `tarefasNano + foraNano = totalNano` com `diferencaNano` 0 em cada um; a soma das factories é o total de Todas (FT-6) [pedido: "métricas sobre Factories e Tarefas e Execuções"]
- **B-7** — GIVEN uma tarefa de épico da horta, supervisionada por uma execução do projeto da loja WHEN calculado THEN o custo e o tempo estão na horta, e a loja fica sem dado (null, n 0) (FT-7) [pedido: "métricas sobre Factories"]
- **B-8** — GIVEN quatro tarefas da padaria (10, 20, 30, 40 min) WHEN calculado THEN a linha é `{tipico: 25, p90: null, media: null, n: 4, poucas: true}`; `contas-tarefas.spec.ts` CT-1 a CT-4 fixam a interpolação, a fronteira de 10 e o caso vazio (FT-8, CT-1 a CT-4) [pedido: "tempo médio de execução"]
- **B-9** — GIVEN execuções com papel supervisor, worker e sub-worker (30, 10 e 2 min) WHEN calculado THEN `papeis` tem cada uma com a sua duração (FT-9) [pedido: "Execuções"]
- **B-10** — GIVEN onze tarefas de custo 2 000 000 x k + 100 000 (k de 1 a 11) WHEN calculado THEN `top10.nano` é 131 000 000, `top10.totalNano` é 133 100 000, `fracao` é 131/133,1; a lista do top 10 tem 10 linhas, da 611 (22 100 000) à 602 (4 100 000) (FT-10, FT-12) [pedido: "onde o dinheiro se concentra"]
- **B-11** — GIVEN o `factories.yaml` com horta, loja-aurora e padaria WHEN calculado, sem tarefa nenhuma THEN `porFactory` tem as quatro linhas, na ordem do yaml, "Sem factory" por último, cada uma com `n` 0 e nulls (FT-11) [pedido: "Factories"]
- **B-12** — GIVEN uma medida conhecida (tempo, custo, top10, sem-registro, abertas, supervisor, worker, sub-worker) WHEN `listaDoBloco` THEN `linhas` tem `n` linhas (ou 10, ou `semRegistro`), na ordem da seção 1; medida desconhecida é null (FT-12, IT-2) [pedido: "achem relevantes"]
- **B-13** — GIVEN `/api/finops?period=mes` e a rota `/api/finops/tarefas` WHEN chamadas THEN `/api/finops` traz `tarefas`; `/api/finops/tarefas` responde 200 para medida conhecida, 400 para medida desconhecida, e 200 com `linhas: []` para factory que não existe (IT-1, IT-2, IT-3) [pedido: "achem relevantes"]

## Bordas

- entrada: período, datas ou medida inválidos dão 400; factory inexistente dá 200 com linhas vazias (tests/integration/finops-tarefas.spec.ts)
- legado: sem Orca não há tarefa; o bloco sai com n 0 e nulls (tests/unit/finops-tarefas.spec.ts)
- colisao: execução compartilhada entre duas tarefas conta uma vez na soma (tests/unit/finops-tarefas.spec.ts)
- tempo: pausa de exatos 10 min, registro isolado e tarefa aberta (tests/unit/finops-tarefas.spec.ts)
- falha: tarefa sem registro vira semRegistro e factory sem dado vira null, nunca zero (tests/unit/finops-tarefas.spec.ts)
- real: n/a — o repositório é público; a supervisora confere com a cópia do banco, fora dele, depois da entrega

## Success Criteria

```bash
# eval_1: tipos e unidade, sem build e sem tela (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 npm run typecheck &&
    timeout 120 npx vitest run tests/unit/contas-tarefas.spec.ts tests/unit/finops-tarefas.spec.ts --maxWorkers=2 &&
    timeout 120 npx vitest run tests/unit/finops-leve.spec.ts tests/unit/finops-fabrica.spec.ts tests/unit/gasto-na-factory.spec.ts tests/unit/factories.spec.ts tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40
}

# eval_2: a rota, contra o servidor compilado (precisa de build; fora do prazo do eval_1)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    npm run build &&
    timeout 300 npx vitest run tests/integration/finops-tarefas.spec.ts tests/integration/finops.spec.ts tests/integration/respostas-prontas.spec.ts --maxWorkers=1; } 2>&1 | tail -40
}
```

**Prova manual, não é teste:** `/api/finops?period=mes` com a cópia do banco (fora do repositório, `curl -m 30`, cinco pedidos antes e cinco depois): a diferença da mediana tem de ser de até 0,2 s. Se passar, o bloco sai da resposta direta e vai para uma conta pronta própria (`src/server/prontas.ts`), em folha nova. **Não conferido** até lá.

**Conta à parte (A-2 e A-3 da SPEC_F77):** feita fora do repositório, com a cópia do banco e a regra da seção 3, depois da entrega. Ver dúvida 2 sobre a conta de referência de hoje.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; unidade de contas-tarefas e finops-tarefas; finops-leve, finops-fabrica, gasto-na-factory, factories e static continuam verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "rota: /api/finops traz tarefas; /api/finops/tarefas responde 200, 400 e lista vazia (servidor compilado)"
    runnable: bash
    check_type: deterministic
    verifies: [B-13]
    terminal: false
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
  timeout_minutes: 60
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
- supervisor: Celina | agentspec:architect:genai-architect
- worker: Olga | especialista-dados-ts
- juiz: desligado | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha (os dois existentes e os dois criados); a resposta de `/api/finops` volta a ser a de sempre.

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes antigos listados abaixo, ou os três testes desta folha, para fazê-los passar
- mudar `finops()` e as chaves dele (quebra `tests/unit/finops-leve.spec.ts`)
- usar `ended_at - started_at` no tempo (`horasDaFactory` faz isso e não entra aqui)
- calcular papel, factory ou preço de outro jeito que não seja o desta folha
- zero no lugar de dado que falta
- dado real, nome de projeto ou título de tarefa em teste, commit ou log

## Do-Not-Touch
- `src/server/horas.ts`, `src/server/relogio.ts`, `src/server/factories.ts`, `src/server/tarefas.ts`, `src/server/papeis.ts`, `src/server/db.ts`, `src/server/pricing.ts`, `src/server/runtime.ts`
- `config/prices.json` (preço não muda); esquema do banco (`src/server/db.ts`) não muda
- `src/components/` e `src/i18n/` (tela é outra folha)
- os testes existentes: `tests/unit/finops-leve.spec.ts`, `tests/unit/finops-fabrica.spec.ts`, `tests/unit/gasto-na-factory.spec.ts`, `tests/unit/factories.spec.ts`, `tests/unit/dashboard.spec.ts`, `tests/integration/finops.spec.ts`, `tests/integration/finops-nomes.spec.ts`, `tests/integration/finops-operacoes.spec.ts`, `tests/integration/respostas-prontas.spec.ts`

## Testes antigos a conferir (verdes depois da entrega)

Os que chamam `finops()` ou `/api/finops`, ou fixam o que esta folha toca (lista de `conferencia.py` e busca por `finops(` em `tests/`):

- unit: `finops-leve` (chaves de `finops()`, linha 93), `finops-fabrica` (nomes por factory), `gasto-na-factory` (GF-1 a GF-6), `factories`, `factory-nas-contas-finops`, `factory-nas-contas-dashboard`, `finops-projetos`, `dashboard`, `desempenho-na-hora`, `billing`, `custo-acabamento`, `dados`, `rotulos-residuais`, `tela`.
- integração: `finops`, `finops-nomes`, `finops-operacoes`, `respostas-prontas` (`/api/finops?period=mes` na lista das aquecidas), `metrics`, `oracle`, `guard`, `linha-so-le`, `paths`.
- e2e (`tests/e2e/`, com build): os que abrem `/api/finops` pela tela (`finops-*`, `kpis-mesma-altura`, `pagina-inicial`, `qualidade-filtros`, `reconexao`, `tempo`, `totais`, `ultimas-operacoes`, `estado`). Esta folha não muda a tela; rodar só se a folha de tela pedir.

## Open Questions

(nenhuma em aberto: a supervisora decidiu as da lista abaixo, ver seção 3)

## Dúvidas levantadas pelo worker

1. **Regra do tempo.** A pausa de 10 min de D1 existe só em `contas-275.mts` (fora do repositório) e em `relogio.ts` com outra junção. `horas.ts` não a tem. A folha usa a de `contas-275`. Confirmar, ou pedir para unificar com o Tokenomics (`relogio.ts`).
2. **Conta de referência desatualizada.** `contas-275.mts` chama `factoryDaTarefa(t, dona)` com o mapa de `seguemATarefa`. A parte 2 manda `factoryDaTarefa(t, base)` (a base sem as tarefas). Pode dar factory diferente de uma tarefa. A conta à parte (A-2, A-3) precisa ser refeita com a base antes de comparar.
3. **Um registro só.** Tarefa com um único registro (duração zero) conta como "sem registro". Confirmar.
4. **Fim da tarefa.** `terminadaEm ?? atualizadaEm` decide o período. Confirmar o fallback.
5. **Com menos de 10.** `p90` e `media` vêm null na resposta (não só escondidos na tela). A-2 só compara com `n >= 10`. Confirmar.
6. **Papel "agente".** Sessão sem papel (nem supervisor, nem worker) não entra nas três linhas. `contas-275` marcava papel por `runTree`, o que pode dar número diferente de `papeisDoGrafo`. Usar `papeisDoGrafo` é a proposta.
7. **Chamada sem preço.** Não há teste nesta folha. A regra escrita: a chamada não soma, a tarefa sai com `parcial: true`, e sem preço nenhum o custo é null. O total do FinOps já ignora essa chamada, então `diferencaNano` pode não fechar nesse caso. Decidir antes da tela.
8. **Tempo de resposta.** Os 0,2 s não estão medidos (nem na conta de referência). Medir antes do merge (prova manual acima).
9. **Factory inexistente.** IT-3 pede 200 com lista vazia (de `parte 2`, E). `lerRecorte` pode responder 400 para factory desconhecida; se for o caso, ajustar IT-3 e a rota, por decisão.
10. **Projeto.** O bloco ignora `project`. Só período e factory, como na SPEC.

## Não conferido

- o tempo do servidor com o bloco (acima);
- os números de dezembro com a cópia do banco (A-2, A-3) — fora do repositório, depois da entrega;
- `npm run typecheck` e a suíte de integração não foram rodados nesta folha (só os dois arquivos unitários novos, na base).
