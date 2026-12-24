---
id: T-20261222-factory-nas-listas
title: "A factory de cada tarefa e os números por factory no servidor, sem mudar tela"
titulo: "Factory nas listas"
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
  - src/server/factories.ts
  - src/server/recorte.ts
  - src/server/quadro.ts
  - src/server/desempenho.ts
  - src/server/agile/arvore.ts
  - src/app/api/finops/route.ts
  - src/app/api/provenance/route.ts
  - src/app/api/tarefas/route.ts
  - src/server/respostas-worker.ts
creates_paths:
  - src/server/faixa.ts
  - src/app/api/faixa/route.ts
  - tests/unit/factory-nas-listas.spec.ts
source_note: "F18a factory-nas-listas"
created: 2026-12-24T13:13:32Z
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
accepted_at: 2026-12-24T13:22:52Z
evidence_refs: []

tests:
  paths:
    - tests/unit/factory-nas-listas.spec.ts
signed_off: true
signed_off_by: supervisor:Renata
signed_off_at: 2026-12-24T13:16:40Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b21d9833da8613ff46ffd12245a0170f3717d818aa38d301c19b585d6470fb62
accepted_tier: 1
accepted_attempt_id: 0bf4cfb2-0f90-4f89-90d4-5d3361c10858
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b21d9833da8613ff46ffd12245a0170f3717d818aa38d301c19b585d6470fb62
acceptance_record_digest: sha256:6c9244d2e65ddd3a34394f60edcc5b6a35e1e6d9741f65d91bca0b46df4f800a
---
Papel: worker Nina | especialista-dados-ts.

# A factory de cada tarefa e os números por factory no servidor, sem mudar tela

## Pedido do dono
- P1, 23/12/2026 15:54: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão".
- P2, 23/12/2026 16:47: "A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)".

Esta folha é a primeira das cinco da tarefa 243 e não muda nenhuma tela. Ela deixa pronto, no servidor, o que as abas precisam para filtrar e contar por factory: a factory de cada tarefa, a conta das donas guardada, o número por factory em `/api/tarefas` e `/api/quadro`, o caminho rápido em `/api/caminho` e a rota `/api/faixa`.

## Goal
Uma só conta de donas por banco, guardada, e uma só regra de factory de tarefa (épico, depois quem trabalhou, depois a spec registrada, senão "Sem factory"). Com isso, `/api/caminho` responde sem refazer a conta, `/api/tarefas` e `/api/quadro` trazem a factory de cada linha e o número por factory, e `/api/faixa` entrega as listas e quem trabalha agora. Nenhuma tela muda e nenhuma tabela do banco muda.

## Context
Lido no código de hoje (`painel-v1`, `a67bba5a`), antes do contrato:
- `factoryDaTarefa(t, dona)` em `src/server/factories.ts` já olha o épico primeiro e depois o último supervisor. Falta só o passo da spec.
- `donasPeloProjeto(db, declaradas, repos?)` e `factoryDasExecucoes(db, declaradas, repos?)` existem e são exportadas (folha 275). `seguemATarefa(base, tarefas)` também.
- `fichaDaSpec(numero)` em `src/server/spec.ts` é a função que a 264 deixou. A `Ficha` traz `factory` como nome (ex.: "Loja Aurora"), não como id.
- `donaDe` em `src/server/quadro.ts` é um cache local que chama `donasPeloProjeto` e guarda por banco. Ele sai, porque `donasDe` o substitui.
- `caminho()` em `src/server/recorte.ts` chama `donasPeloProjeto`, `tarefasDoOrca` e `seguemATarefa` a cada pedido.
- `tabelaDeTraces` (folha traces-na-hora) já existe em `src/server/traces.ts` e segue na folha 2; esta folha não a toca.
- `respostas-worker.ts` tem a lista de rotas que a linha à parte atende. `/api/faixa` entra nela.

## Desvios do anexo A (o que mudou)
1. `donasDe(db)` devolve `{ peloProjeto, dona, declaradas, tarefas }`. O anexo cita três campos. Acrescentei `tarefas`, porque `caminho()` ainda leria `tarefasDoOrca` (0,4 s medidos no anexo) a cada pedido e não cabe nos 200 ms de R-21.
2. `dona` sai de `seguemATarefa(peloProjeto, tarefas)`, e não de `factoryDasExecucoes(...)`, porque esta refaria `donasPeloProjeto` (0,2 s a mais). É a mesma regra: `factoryDasExecucoes` é `seguemATarefa(donasPeloProjeto(…), tarefasDoOrca(db))`. `FL-1` confere que as duas dão o mesmo mapa.
3. A spec da factory casa pelo nome declarado (`nome` do `factories.yaml`) ou pelo id. Nome sem declaração vira `sem-factory`. O anexo não dizia como casar nome e id.
4. "Quem trabalhou" é haver supervisor (uma execução no primeiro lugar de um despacho). Se o supervisor existe mas não está na base, vale `sem-factory`, e a spec não entra. A spec só vale quando ninguém trabalhou.
5. `/api/caminho/route.ts` e `/api/quadro/route.ts` não mudam: a rota chama `caminho()` e `quadro()`, e a regra está nelas. O anexo H listava as duas.
6. `desempenho.ts`, `agile/arvore.ts`, `api/finops/route.ts` e `api/provenance/route.ts` entram só para a troca de chamada por `donasDe`. O anexo H os atribuía à folha 2 (`desempenho.ts`, `finops`), e a `arvore.ts` e a `provenance` não aparecem em H. A folha 2 ainda mexe nos mesmos arquivos, depois desta.
7. `tarefasComFactory(db, tarefas)` em `recorte.ts` é o nome novo para a factory de cada linha de `/api/tarefas`. O anexo não dava nome.
8. Cartão do quadro: o campo `factory` de cada cartão (folha 263, com a ficha da spec) não muda. O `porFactory` do quadro usa `factoryDaTarefa`. Pode haver divergência: a ficha mostra o nome cru de uma factory não declarada, e o número fica em `sem-factory`. Ver dúvidas.

## Behavior
- **B-1** — `donasDe(db)` faz uma conta só: a base pelo projeto, a factory de cada execução e as tarefas; a factory de cada execução é a de `factoryDasExecucoes` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (FL-1)
- **B-2** — A conta fica guardada por banco. Sem mudança na chave (`total_changes()`, maior `id` de `run`, maior `rowid` de `edge`, caminho, data e tamanho do `factories.yaml`), devolve a mesma; com mudança, refaz [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (FL-2)
- **B-3** — Pelo relógio real, a conta vale 10 s; aos 10 s refaz, mesmo com `OBS_NOW` fixo. Troca de épico aparece em até 10 s [pedido: "A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)"] (FL-3)
- **B-4** — A factory de uma tarefa segue: épico (declarado ou `sem-factory`, que vence a spec); senão, quem trabalhou; senão, a spec registrada; senão `sem-factory` [pedido: "A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)"] (FL-4, FL-5)
- **B-5** — `/api/tarefas` leva `factory` em cada linha, a de `factoryDaTarefa`, e o filtro `?factory=` usa a mesma regra; a soma das linhas é o total [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (FL-6)
- **B-6** — `/api/caminho` de uma tarefa, execução ou trace usa `donasDe`: o passo da factory e a aba de tarefas são as da regra de B-4 [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (FL-7)
- **B-7** — `/api/quadro` traz `porFactory`: para cada declarada e `sem-factory`, `total`, `canceladas`, `concluidasFora` e `concluidasAntes`; a soma de cada campo fecha no total do quadro [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (FL-8)
- **B-8** — `/api/faixa` (sem filtro) traz `trabalhando` (ids de factory com agente agora) e `listas` com `tarefas`, `execucoes` e `traces` de cada factory declarada e de `sem-factory`, mesmo zeradas; a soma das tarefas fecha no total [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (FL-9)
- **B-9** — Com `factory=` ausente, o FinOps não muda: a impressão digital de `finops-leve` segue igual campo por campo [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"] (guarda: `tests/unit/finops-leve.spec.ts`, eval_2)

## Onde mexer (arquivo e função)
Onze arquivos fora de `tests/` (9 existentes, 2 novos), e um teste novo:
1. `src/server/factories.ts`: `donasDe(db)` (novo, exportado; cache por `Db` com `WeakMap`); `factoryDaTarefa` ganha o passo da spec (`fichaDaSpec`, casando pelo nome ou pelo id declarado). A leitura das declaradas do arquivo passa a guardar também nome → id, na mesma chave de `idsDeclarados`.
2. `src/server/recorte.ts`: `tarefasDaFactory`, `sessoesDe` e `caminho()` trocam `donasPeloProjeto`/`factoryDasExecucoes`/`tarefasDoOrca` por `donasDe(db)`. Novo `tarefasComFactory(db, tarefas)`.
3. `src/server/quadro.ts`: sai `donaDe` (com o `WeakMap` `DONAS`) e entra `donasDe(db).peloProjeto`; `quadro()` monta `porFactory` (B-7). O campo `factory` de cada cartão não muda.
4. `src/server/desempenho.ts` (linhas 476-477): `donasPeloProjeto(db, declaradas)` vira `donasDe(db).peloProjeto`.
5. `src/server/agile/arvore.ts` (linhas 232-233): vira `const { peloProjeto: dona, declaradas } = donasDe(db)`. A chamada `tarefasDoOrca(db, agora.getTime())` fica.
6. `src/app/api/finops/route.ts` (linha 26): `porFactory` vira `() => donasDe(db).dona`.
7. `src/app/api/provenance/route.ts` (linha 41): `(repos) => factoryDasExecucoes(...)` vira `() => donasDe(db).dona`.
8. `src/app/api/tarefas/route.ts`: a lista passa por `tarefasComFactory` antes do filtro.
9. `src/server/respostas-worker.ts`: `["/api/faixa", faixa]` entra em `ROTAS`.
10. `src/server/faixa.ts` (novo): `faixa(db, agora)`. `listas` com `tarefas` (pela regra de B-4 sobre a base), `execucoes` e `traces` (com `sessoesDe(db, { tipo: "factory", id })` e `contaListas`). `trabalhando` vem de `factories(db, "dia", agora)`, com `agentesAgora > 0`.
11. `src/app/api/faixa/route.ts` (novo): `GET` sem parâmetros, `reply((db) => faixa(db, now()), request)`.

`factories()`, `horas.ts`, `caminho/route.ts`, `quadro/route.ts`, `sessoesDe` (assinatura) e os filtros de período não mudam.

## Armadilhas
- Não cachear `factoryDaTarefa`: ela lê o registro e a spec a cada chamada (`lerRegistro` já guarda por versão). O cache é só `donasDe`.
- `total_changes()` é por conexão. O servidor abre o banco só para leitura, então ele fica zero lá. Mudança de tarefa, de épico ou de spec, sem `run` novo, cai no TTL de 10 s. Isso é o combinado (B-3), não um defeito.
- Todo teste novo ou antigo que passe por `factoryDaTarefa` precisa de `FACTORY_SPECS_DIR` apontado para uma pasta vazia. Sem isso, a conta lê as specs reais da máquina do dono.
- `src/server/spec.ts` importa `etapas.ts`, que importa `ingest.ts`. Confira no primeiro teste de `factories.ts` que não há ciclo de importação com `factories.ts`.
- Não edite número de teste antigo para caber a regra nova. Se um antigo ficar vermelho, a causa é a spec real (ver a armadilha de `FACTORY_SPECS_DIR`) e a correção é isolar o teste, não trocar o número.
- O `porFactory` do quadro usa `factoryDaTarefa`, não a ficha. O cartão continua com o campo `factory` da ficha (folha 263).
- Não use `Date.now()` dentro de `factoryDaTarefa`: a regra não tem tempo. O relógio do cache é só o de `donasDe`.

## Mensagens esperadas na base
Medidas com `tests/unit/factory-nas-listas.spec.ts` rodado na base (cópia de trabalho, sem alterar o repositório):
- FL-1, FL-2, FL-3: `src/server/factories.ts exporta donasDe: expected 'undefined' to be 'function'`
- FL-4: `expected 'sem-factory' to be 'loja-aurora'`
- FL-5: passa na base (guarda: épico `sem-factory` e spec de factory não declarada já dão `sem-factory`)
- FL-6: `src/server/recorte.ts exporta tarefasComFactory: expected 'undefined' to be 'function'`
- FL-7: `expected { tipo: 'factory', …(2) } to deeply equal { tipo: 'factory', …(2) }` (passo com "Sem factory")
- FL-8: `expected undefined to deeply equal { horta: { total: 2, …(3) }, …(3) }`
- FL-9: `src/server/faixa.ts não carrega: Cannot find module`
- Total na base: 8 vermelhos, 1 verde (FL-5). Os antigos `tests/unit/gasto-na-factory.spec.ts` e `tests/unit/quadro.spec.ts` passam na base e precisam passar depois.

## Rótulos
Nenhum texto de tela muda. Não há entrada nova em `src/i18n`. Os textos de `/api/faixa` são só dados, sem frase.

## Bordas
- entrada: spec com factory que não está no `factories.yaml` vira `sem-factory`, sem erro (tests/unit/factory-nas-listas.spec.ts, FL-5, eval_1); id malformado em `/api/caminho?factory=` continua 400, como hoje (tests/unit/caminho-dados.spec.ts, CD-8, eval_2)
- legado: `/api/caminho` de uma tarefa sem spec e sem épico segue como hoje, com "Sem factory" (tests/unit/caminho-dados.spec.ts, eval_2); `factory=` ausente no FinOps não muda (tests/unit/finops-leve.spec.ts, eval_2)
- colisao: a conta guardada e uma execução nova chegam juntas: a chave muda e a conta refaz (tests/unit/factory-nas-listas.spec.ts, FL-2, eval_1); épico trocado no meio do TTL só aparece aos 10 s (FL-3, eval_1)
- tempo: tarefa planejada com spec que começa, com a execução de outra factory, troca da spec para quem trabalhou (FL-4, eval_1); execução nova aparece na factory dela na conta seguinte (FL-2, eval_1)
- falha: spec ilegível, ausente ou sem ficha vira `sem-factory`, sem erro e sem derrubar a lista (tests/unit/factory-nas-listas.spec.ts, FL-5, eval_1); `faixa` sem registro de épicos devolve listas com zero (FL-9, eval_1)
- real: "Sem factory" com uma tarefa só e factory declarada sem execução no período (Padaria zerada em FL-8 e FL-9, tests/unit/factory-nas-listas.spec.ts, eval_1); o tempo de `/api/caminho` com o banco real se mede na prévia

## Context (testes antigos)
Lidos antes do contrato, os que leem factory e os que sofrem a troca de chamada:
- `tests/unit/gasto-na-factory.spec.ts` (GF-1 a GF-9): passa na base e deve seguir igual; as tarefas são sem spec e com épico.
- `tests/unit/quadro.spec.ts` (QD-8): a ficha continua no cartão; o `null` da tarefa sem spec continua.
- `tests/unit/desempenho-factory.spec.ts`: mocka `lerDeclaracao` e `factoryDaTarefa`; a troca de `donasDe` não muda o resultado mockado. A conta interna de `donasDe` lê o `factories.yaml` do `OBS_FACTORIES`, que este teste não define.
- `tests/unit/caminho-dados.spec.ts`, `tests/unit/factories.spec.ts` (FD-5, FD-6), `tests/unit/factories-periodo.spec.ts` (FP-1), `tests/unit/finops-fabrica.spec.ts`, `tests/unit/finops-leve.spec.ts`, `tests/unit/fonte-por-factory.spec.ts`, `tests/unit/desempenho-acertos.spec.ts`, `tests/unit/desempenho-aprendeu.spec.ts`, `tests/unit/desempenho-na-hora.spec.ts`, `tests/unit/agile-factory-epico.spec.ts`, `tests/unit/tarefas-numeros.spec.ts`, `tests/unit/supervisor-que-volta.spec.ts`: montam tarefas sem spec e leem a factory. A spec entra só com um arquivo em `FACTORY_SPECS_DIR`; sem ele, o resultado é o de hoje.
- Integrações `tests/integration/paths.spec.ts` e `tests/integration/respostas-prontas.spec.ts`: precisam de `npm run build` antes; o `/api/faixa` entra na lista de rotas da linha à parte.

## Goal de arquivos
- Teste novo: `tests/unit/factory-nas-listas.spec.ts`, sem navegador, com dados inventados ("Loja Aurora", "Factory Horta", "Factory Padaria", "Agenda Sol").

## Success Criteria

```bash
# eval_1: tipos e o teste novo, até 2 min
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 240 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/factory-nas-listas.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: os antigos que guardam os números (finops-leve, gasto, quadro, caminho); o resto dos ligados roda no fechamento
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 300 npx vitest run tests/unit/finops-leve.spec.ts tests/unit/gasto-na-factory.spec.ts tests/unit/quadro.spec.ts tests/unit/caminho-dados.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e o teste novo sozinho: a conta de donas (FL-1 a FL-3), a factory de tarefa com spec (FL-4 e FL-5), /api/tarefas (FL-6), /api/caminho (FL-7), porFactory do quadro (FL-8) e a faixa (FL-9)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "os testes antigos que guardam os números: nenhum número antigo muda, e a impressão digital de finops-leve segue igual"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-9]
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
  timeout_minutes: 90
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
- supervisor: Renata | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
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
