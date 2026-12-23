---
id: T-20261222-orca-ritmo
title: "O quadro acompanha o Orca em segundos, sem perguntar à toa"
titulo: "Quadro ao vivo em segundos"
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
  - src/server/config.ts
  - src/server/adapters/orca.ts
  - src/server/ingest.ts
  - src/server/watch.ts
  - src/app/api/stream/route.ts
creates_paths:
  - tests/unit/orca-ritmo.spec.ts
source_note: "F18a orca-ritmo"
created: 2026-12-23T05:15:00Z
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
accepted_at: 2026-12-23T05:45:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/orca-ritmo.spec.ts
signed_off: true
signed_off_by: supervisor:Olga
signed_off_at: 2026-12-23T05:18:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:202fc4f88ae84af3186cff88a9a8219c51005a792be465b8f80fda5442189985
accepted_tier: 1
accepted_attempt_id: 71e15841-c27f-427e-a6ca-a7a23fe6cf4b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:202fc4f88ae84af3186cff88a9a8219c51005a792be465b8f80fda5442189985
acceptance_record_digest: sha256:5448b78df8e7974460b4c5298e834452387f0d02b51b1630077bc933ead070a3
---
Papel: worker Tito | especialista-dados-ts; leia a definição dela e atue como tal.

# O quadro acompanha o Orca em segundos, sem perguntar à toa

## Pedido do dono
"na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo, que mostre Tarefas em diferentes status, com cores, bonito. A tarefa pode estar planejada por exemplo, em andamento ou Concluída ou talvez com erro?" (22/12). Esta folha faz o "ao vivo": a mudança feita no Orca chega ao painel em segundos.

Hoje o painel pergunta tudo ao Orca a cada dez segundos: mais de 30 chamadas da CLI, cada uma com 0,37 s de processador, e a volta leva cerca de meio minuto. O Orca grava as tarefas num arquivo; o horário dele diz quando vale perguntar.

## Behavior
- **B-1** — `src/server/adapters/orca.ts` exporta `avisoDoOrca(pasta)`: um texto que muda quando muda o tamanho ou o horário de um destes quatro arquivos da pasta: `bot-items.sqlite`, `bot-items.sqlite-wal`, `bot-work.sqlite`, `bot-work.sqlite-wal`. Com `null`, pasta que não existe ou nenhum dos quatro, devolve `""`. Só `statSync`: nenhum arquivo é aberto [pedido: "ao vivo"]
- **B-2** — A configuração ganha `orca_dados` (texto ou `null`), por padrão `~/.orca`, com o `~` expandido; `null` desliga o aviso [pedido: "ao vivo"]
- **B-3** — `watch` olha o aviso a cada segundo (`every.aviso`). Quando ele muda, lê só as últimas tarefas (`bot item list --bot <bot> --all --json --limit 100`, uma página) dos bots com tarefa aberta (nem `done` nem `canceled`, e que o Orca ainda mostra) ou mudada nas últimas 24 horas, todos ao mesmo tempo, e junta ao estado guardado: a tarefa lida vale, e a que não veio fica como estava. Depois de uma leitura, espera quatro vezes o intervalo antes de olhar de novo [pedido: "um quadro kanban ao vivo, que mostre Tarefas em diferentes status"]
- **B-4** — Sem mudança no aviso, nenhuma chamada à CLI entre duas leituras completas. Leitura sem novidade não avisa a tela [pedido: "ao vivo"]
- **B-5** — `src/server/watch.ts` exporta `esperaDoOrca(aviso, foraDoAr)`, a espera até a próxima leitura completa: 60.000 ms com aviso; 10.000 ms com o aviso vazio ou com o Orca fora do ar (`orca_error_since` no `meta`). `every.orca`, quando dado, vale no lugar dela [pedido: "ao vivo"]
- **B-6** — A leitura completa que começou antes de uma leitura leve não desfaz o que a leve trouxe: para os bots que a leve leu depois do começo da completa, ficam as tarefas já guardadas. O cartão nunca volta para a coluna antiga [pedido: "em andamento ou Concluída"]
- **B-7** — Só conversas e pastas do Orca (`chats`, `worktrees`, `goneChats`) pedem o `derive`. Mudança de tarefa grava o estado e avisa a tela, sem refazer as ligações das execuções [pedido: "ao vivo"]
- **B-8** — Mudança só do Orca, numa leitura leve ou completa, chama `changed([])`. Em `/api/stream`, com a lista vazia, o evento `change` sai sem `runIds`; com ids, sai como hoje. O cliente já avisa todas as telas quando falta `runIds` [pedido: "ao vivo"]
- **B-9** — Se a CLI falha na leitura leve, o que já se sabia fica, e a próxima mudança tenta de novo [pedido: "ao vivo"]

## Onde mexer (arquivo e função)
- `src/server/config.ts`: `Config.orca_dados` e `optional("orca_dados", "~/.orca")`
- `src/server/adapters/orca.ts`: `avisoDoOrca`; uma função que lê uma página de tarefas de um bot (`run` e `itemDoOrca` já existem); uma que escolhe os bots da leitura leve
- `src/server/ingest.ts`: `IngestReport` ganha `orca: boolean` (o estado do Orca mudou); uma função exportada faz a leitura leve; em `ingestAll`, `orcaChanged` compara só `chats`, `worktrees` e `goneChats`. Passe as tarefas lidas por `redactJson`, como a leitura completa faz. Guarde por banco (`WeakMap`) quando começou a última leitura leve de cada bot
- `src/server/watch.ts`: um terceiro laço, ao lado dos dois que existem. `every` passa a `{ scan: number; orca?: number; aviso?: number }`, com `{ scan: 1_000 }` por padrão
- `src/app/api/stream/route.ts`: só o texto do evento

A escrita no banco é síncrona, e é ela que evita conflito entre os laços: releia o estado guardado depois do `await` da CLI, nunca antes.

## Context
Os testes já estão no repositório: `tests/unit/orca-ritmo.spec.ts` e os que já cobriam o vigia, o Orca e o aviso ao vivo. Rode-os primeiro. As configurações sintéticas dos testes já trazem `orca_dados: null`, para nenhum teste olhar o Orca de verdade.

## Goal
Uma tarefa muda no Orca e o painel sabe em até cinco segundos; parado, o Orca não é perguntado.

## Mensagens esperadas na base (medidas em 22/12)
- OR-1: `a situação nova chegou ao banco: expected false to be true`
- OR-2: `gravou: pergunta de novo: expected false to be true`
- OR-3: `a leve não espera a completa: expected false to be true`
- OR-4: `tarefa não pede derive: expected 9 to be 8`
- OR-5: `volta sozinho: expected false to be true`
- OR-6: `expected { Object (ts, runIds) } to deeply equal { ts: Any<String> }`
- OR-7: `orca.ts exporta avisoDoOrca e watch.ts exporta esperaDoOrca`
- OR-8: `expected [ undefined, undefined, undefined ] to deeply equal`

## Rótulos
- texto novo: nenhum; nada muda na tela

## Bordas
- entrada: pasta de dados ausente, `null` ou sem os arquivos: segue como hoje, a cada dez segundos (tests/unit/orca-ritmo.spec.ts, eval_1)
- legado: configuração antiga, sem `orca_dados`, usa o padrão (tests/unit/orca-ritmo.spec.ts, eval_1)
- colisao: leitura completa e leve ao mesmo tempo, a mais nova vale (tests/unit/orca-ritmo.spec.ts, eval_1)
- tempo: rajada de mudanças não deixa a CLI rodando sem parar (tests/unit/orca-ritmo.spec.ts, eval_1)
- falha: CLI travada ou com erro não atrasa a leitura dos arquivos nem apaga tarefa (tests/unit/watch.spec.ts, eval_1)
- real: em dois minutos com a máquina em uso, o arquivo de tarefas do Orca mudou três vezes (tests/unit/orca-ritmo.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes da folha e os do vigia, do Orca e do aviso ao vivo
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/orca-ritmo.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/orca-ritmo.spec.ts tests/unit/watch.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/ao-vivo-watchdog.spec.ts tests/unit/dados.spec.ts tests/unit/nascimentos-til.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a mudança do Orca chega em segundos, sem pergunta à toa, sem voltar atrás e sem refazer as ligações (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 100
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: Olga | agentspec:architect:genai-architect
- worker: Tito | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
