---
id: T-20261222-traces-na-hora-c2
title: "A lista de Traces sai de uma tabela pronta"
titulo: "A lista de Traces responde na hora"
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
  - src/server/traces.ts
  - src/server/runtime.ts
  - src/server/respostas-worker.ts
  - src/app/api/traces/route.ts
creates_paths: []
source_note: "F78 R-15, anexo D"
created: 2026-12-24T11:30:00Z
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
accepted_at: 2026-12-24T12:10:36Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Débora
signed_off_at: 2026-12-24T12:01:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:523a3d01a67403e4e829621dee6740a6fa53460f39f76618e4b161c6296cf008
accepted_tier: 1
accepted_attempt_id: 1338c146-fdd4-49af-b37f-dc31cbeca90f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:523a3d01a67403e4e829621dee6740a6fa53460f39f76618e4b161c6296cf008
acceptance_record_digest: sha256:f32ad6a9e8bf5cde0a918c4ceadde28d14fc44498150c8b537f4b21e939ea735
---
Papel: worker Davi | especialista-dados-ts.

# A lista de Traces responde na hora, com qualquer filtro

> **Why:** hoje cada filtro novo refaz a conta de todos os traces e a tela fica vazia enquanto espera.

## Pedido do dono
"acontece bastante isso no site, já te pedi para resolver" (23/12, 13h26, sobre tela que abre sem os dados). Medido em 24/12, numa cópia dos dados: montar a lista leva 2,3 s; filtrar, somar e ordenar a lista montada leva menos de 1 ms.

## Ciclo anterior

- causa: listTraces passou a pagar tarefasDoOrca e factoryDasExecucoes, que so os recortes da tabela usam: a comparacao com os dados reais mediu 2,6 s contra 2,0 s
- correcao: Parta do codigo pronto do primeiro ciclo (git show task/traces-na-hora:<arquivo> para os quatro arquivos de src) e mude so isto: tabelaDeTraces(db, recortes = true); com recortes=false nao chama tarefasDoOrca, lerDeclaracao nem factoryDasExecucoes (tarefas [] e factory null), e listTraces chama tabelaDeTraces(db, false). Nada mais muda
- skill: factory-licoes

## Goal
Trocar filtro, ordem ou página não refaz a conta: a resposta sai da última tabela pronta, com a hora dela, e as linhas são as mesmas de antes. Sem mudança de tela (`Traces.tsx` é de outra folha).

## Behavior
- **B-1** — GIVEN o mesmo banco WHEN a página é montada por `paginaDeTraces(tabelaDeTraces(db), filtro, agora)` THEN linhas, somas, contagens e opções são as que `listTraces` dava antes, em doze combinações de filtro, ordem e página e nos recortes por execução, tarefa e factory; `listTraces` continua existindo e responde o mesmo [pedido: "já te pedi para resolver"]
- **B-2** — GIVEN a tabela pronta WHEN chegam pedidos com filtros diferentes THEN nenhuma conta é feita, o JSON da tabela é lido uma vez só e `x-dados-de` é a hora da tabela; o filtro por período usa a hora do pedido; valor inválido continua 400 sem conta [pedido: "acontece bastante isso no site"]
- **B-3** — GIVEN o site ligando WHEN o aquecimento roda THEN a tabela é a segunda conta, logo depois do Dashboard, na fila `naHora`, a mesma que a rota usa [pedido: "acontece bastante isso no site"]
- **B-4** — GIVEN um trace novo no banco WHEN a lista é pedida THEN sai na hora a tabela anterior com a hora dela; depois da conta, o pedido seguinte traz o trace novo [pedido: "já te pedi para resolver"]
- **B-5** — GIVEN a conta da tabela que falha (promessa rejeitada ou status diferente de 200) WHEN a lista é pedida THEN a rota responde 200 pelo caminho de antes, `reply(make, request)` com `listTraces` [pedido: "acontece bastante isso no site"]
- **B-6** — GIVEN o servidor de produção WHEN alguém pede `/api/interno/traces` ou `/interno/traces` THEN 404; e dois filtros diferentes saem da mesma tabela, feita na linha à parte [pedido: "já te pedi para resolver"]

## Onde mexer (arquivo e função)
1. **`src/server/traces.ts`**: `listTraces` vira duas funções exportadas e continua sendo a soma delas.
   - `tabelaDeTraces(db)`: a parte cara, sem filtro nenhum. Devolve `total`, `opcoes` e, por trace, a linha de hoje mais `modelos` (todos os de `node.models`), `tarefas` (números das tarefas cujo `execucoes` tem a sessão, de `tarefasDoOrca(db)`, lida uma vez) e `factory` (de `factoryDasExecucoes(db, lerDeclaracao().declaradas)`, uma vez). **Só tipos que passam por JSON** (sem `Set` nem `Map`): ela viaja como texto entre as linhas.
   - `paginaDeTraces(tabela, filtro, agora)`: a parte barata, sem banco. O filtro é o `TraceFilter` mais `tarefaNumero?: number` e `factory?: string`; `dentro` continua valendo (recorte por execução). Filtra, soma, ordena e corta. Não altera a tabela recebida (o `sort` é numa cópia) e as linhas saem sem os três campos extras.
2. **`src/app/api/traces/route.ts`**: valida como hoje. Com `runtime().naHora`, pede `BASE + "/interno/traces"` nessa fila, lê o JSON **uma vez por tabela** (guarde ao lado, pela hora `em`) e responde `paginaDeTraces(..., now())` com `x-dados-de` = `em` da tabela. Recorte por tarefa e factory vira `tarefaNumero` e `factory`; o por execução continua em `sessoesDe`. Sem `naHora`, com `pede` rejeitando ou com `status` diferente de 200, vale o `reply(..., request)` de hoje com `listTraces`.
3. **`src/server/respostas-worker.ts`**: o mapa ganha `"/interno/traces"`, que responde `reply(tabelaDeTraces)`. Nenhuma rota nova em `src/app`.
4. **`src/server/runtime.ts`**: a lista do aquecimento ganha `/interno/traces` logo depois do Dashboard, na fila `naHora` (hoje só o Desempenho vai para ela).

## Armadilhas
- A tabela muda a cada conta (há sempre um agente gastando tokens), e resposta que muda avisa todas as telas. A conta só pode nascer de um pedido da lista ou da volta do aquecimento, nunca do próprio aviso.
- A fábrica sintética (`fabrica_role`) fica fora da tabela, como hoje fica fora da lista.
- O recorte é um só: execução ganha de tarefa, que ganha de factory (`lerRecorte`). `tarefa` com texto continua sendo o título.
- A tarefa 197 também muda `traces.ts` (nomes de JUIZ): se entrar antes, junte o `painel-v1` antes de assinar; se o gravado da TNH-1 mudar por ela, o supervisor regrava e assina de novo.

## Context
Testes já no repositório: `tests/unit/traces-na-hora.spec.ts` (TNH-1 a TNH-4), o banco inventado em `tests/unit/traces-na-hora-banco.ts`, o gravado em `tests/fixtures/traces-na-hora.json` (saiu do `listTraces` de `099d019e`) e `tests/integration/traces-na-hora.spec.ts` (TNH-5). Em `tests/integration/respostas-prontas.spec.ts` a lista das abas aquecidas já ganhou a de Traces. **O executor não edita teste nenhum.** Antes do aceite, o supervisor compara com os dados reais, só leitura (`bash ~/.local/state/obs-f26/mede-traces.sh <pasta>`, quer `TRACES=OK`).

## Mensagens esperadas na base (medidas em 24/12, `099d019e`)
- Typecheck: passa.
- `traces-na-hora.spec.ts`: 9 vermelhos e 2 verdes (TNH-1a, o gravado; TNH-2c, o 400). Vermelhos: `tabelaDeTraces exportada: expected 'undefined' to be 'function'`; `expected [] to deeply equal [ 'http://painel/interno/traces' ]`; `expected [ null, 14, null, 14 ] to deeply equal [...]`; no aquecimento, `quadro` onde se espera `/interno/traces`.
- Integração: não rodada na base (pede `next build`). Previsto: TNH-5a passa (guarda) e TNH-5b falha, porque cada endereço tem a sua hora.

## Bordas
- entrada: valor fora da lista continua 400, sem conta (tests/unit/traces-na-hora.spec.ts, TNH-2c, eval_1)
- legado: `listTraces` e o endereço sem filtro respondem o mesmo de antes (TNH-1a e TNH-1d, traces-api, traces-nomes, traces-opcoes, traces-papel, traces-rapida, trace-da-tarefa, caminho-dados e supervisor-na-hora, eval_1)
- colisao: dois filtros ao mesmo tempo com a tabela sendo refeita saem da mesma tabela (TNH-3, eval_1)
- tempo: o período usa a hora do pedido (TNH-2b, eval_1)
- falha: linha que cai ou responde 500 (TNH-4, eval_1)
- real: servidor de produção com conversas inventadas (TNH-5 e respostas-prontas, eval_2); a comparação com os dados reais é do supervisor, fora do repositório

## Success Criteria

```bash
# eval_1: tipos e unidade, sem tela (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    npm run typecheck &&
    timeout 120 nice -n 10 npx vitest run tests/unit/traces-na-hora.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/traces-opcoes.spec.ts tests/unit/traces-papel.spec.ts tests/unit/traces-rapida.spec.ts tests/unit/trace-da-tarefa.spec.ts tests/unit/caminho-dados.spec.ts tests/unit/supervisor-na-hora.spec.ts tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40
}
# eval_2: o servidor de produção: endereço interno fechado, tabela feita na linha à parte, abas aquecidas
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    npm run build 2>&1 | tail -40
    rc=$?
    git checkout -q -- next-env.d.ts || true
    [ "$rc" -eq 0 ] && timeout 420 nice -n 10 npx vitest run tests/integration/traces-na-hora.spec.ts tests/integration/respostas-prontas.spec.ts --maxWorkers=2 2>&1 | tail -40; }
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, TNH-1 a TNH-4 e os testes antigos de traces, caminho e supervisor, sem mudança"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "servidor de produção: TNH-5 e respostas-prontas"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-6]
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
  timeout_minutes: 70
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
- supervisor: Débora | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste, o gravado ou o banco inventado
- publicar a tabela numa rota do site
- mexer em tela ou estilo

## Do-Not-Touch
- `src/components/`, `src/server/prontas.ts`, `src/server/recorte.ts`, os testes

## Open Questions
(none)
