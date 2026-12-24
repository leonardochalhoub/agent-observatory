---
id: T-20261222-historico-do-item
title: "O histórico de estados de cada item: a espera pelo dono deixa de contar como trabalho"
titulo: "Histórico do item"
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
  - src/server/adapters/orca.ts
  - src/server/ingest.ts
creates_paths:
  - tests/unit/historico-do-item.spec.ts
source_note: "F18a historico-do-item"
created: 2026-12-23T23:32:38Z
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
accepted_at: 2026-12-23T23:57:46Z
evidence_refs: []

tests:
  paths:
    - tests/unit/historico-do-item.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-23T23:35:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e9b8a6e960e2d886adb386353e69c2c5059a35a7971856d1189653dea0a59658
accepted_tier: 1
accepted_attempt_id: 8eb615f0-557a-44d8-a495-a23baaee5f3b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e9b8a6e960e2d886adb386353e69c2c5059a35a7971856d1189653dea0a59658
acceptance_record_digest: sha256:fcac1e2347eb9b069f87ac040e7383eba91501aad0f87cd564b805e99fdbc5ef
---
Papel: worker Davi | especialista-dados-ts.

# O histórico de estados de cada item do Orca

## Pedido do dono
"precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas. para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim, tempo ocioso, testes demais desnecessários, juízes desnecessários para certos processos ou pressa. daí o fluxo é: você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras." (23/12, 18h33)

Hoje a espera pelo dono aparece como trabalho além do previsto. O `relogio.ts` já desconta essa espera quando o item traz `historico: { em, para }[]` (`needs_you` = espera pelo dono, `waiting` = pausa). Falta o adaptador trazer. Só dados, sem tela. Só leitura do Orca.

## Behavior
- **B-1** — O item ganha `historico`: tipo do acontecimento (`made` ou `status`), estado e hora, em ordem, de todas as páginas. Nenhum texto de evento é guardado [pedido: "tempo ocioso"]
- **B-2** — Só item com despacho, e só quando falta o histórico ou o `updatedAt` mudou desde a última leitura dele [pedido: "para cada tarefa"]
- **B-3** — Leitura que falhou mantém o anterior e tenta de novo na próxima; nunca vira lista vazia [pedido: "vamos analisar todas as tarefas"]
- **B-4** — Sem pesar: só na leitura completa, até 20 itens por leitura, os de mudança mais nova primeiro, um de cada vez [pedido: "para cada tarefa"]
- **B-5** — O histórico guardado fica: no `mergeOrca`, no item que sumiu (`gone`), na leitura leve e na completa que cruzou com uma leve [pedido: "daí o fluxo é: você compara a sua estimativa com a realidade"]
- **B-6** — O banco não muda: o estado do Orca já é um JSON em `meta` (chave `orca`), e o histórico vai dentro dele [pedido: "Isso deve ficar escrito em tabelas"]

## Onde mexer
### `src/server/adapters/orca.ts`
```ts
export interface Mudanca { tipo: "made" | "status"; em: string; para: string }
// em OrcaItem:  historico?: Mudanca[];  historicoDe?: string | null;   // historicoDe = o updatedAt do item na leitura
export function conservaHistorico(de: OrcaItem[] | undefined, para: OrcaItem[]): OrcaItem[];
export function comHistorico(bin: string, itens: OrcaItem[], guardados: OrcaItem[] | undefined): Promise<OrcaItem[]>;
```
- `conservaHistorico`: cada item de `para` recebe `historico` e `historicoDe` do mesmo `uid` em `de`, salvo se `para` já tem um com `historicoDe` igual ou mais novo.
- Leitura de um item: `run(bin, ["bot","item","show", String(numero), ...(cursor ? ["--after", cursor] : []), "--json"])` (o mesmo `run`, sem shell, 10 s). A resposta traz `events` e, se há mais, `nextCursor`: siga até acabar. Itens longos vêm em várias páginas (10 de 196; um com 7), e sem seguir o fim do histórico some.
  - `kind: "status"` → `{ tipo: "status", para: data.to }`; `kind: "made"` → `{ tipo: "made", para: data.status }`; `em` = `instante(e.at)`. Os outros tipos não entram. Sem estado ou sem hora: não entra.
  - `data` traz `note`, `title`, `text`: nada disso sai da função. Monte o objeto campo a campo, nunca espalhando o evento.
  - É falha (lança): `events` que não é lista, cursor repetido, ou nenhuma mudança no fim (todo item tem a criação).
- `comHistorico`: parte de `conservaHistorico(guardados, itens)`; escolhe os com despacho e (sem `historico` ou `historicoDe !== updatedAt`); ordena por `updatedAt` mais novo, empate pelo número maior; corta em 20; lê **um de cada vez**; sucesso grava `historico` e `historicoDe = updatedAt`; falha deixa como está, sem log com a mensagem.
- `mergeItems`: aplique `conservaHistorico(prev, now)` antes de juntar. O sumido segue como está (já vai inteiro, com `gone`).
- Ajuste o comentário "os três únicos subcomandos".

### `src/server/ingest.ts`
1. `ingestAll`: logo depois de `readOrca`, se há `seen.items`, `seen.items = await comHistorico(config.orca_bin, seen.items, <itens guardados em meta>)`. O `const antes = getMeta(...)` que já existe fica **depois** desse `await`: a leve pode ter escrito no meio.
2. `tarefasDaCompleta`: os itens que ficam do guardado (bot que a leve leu depois) passam por `conservaHistorico(seen.items, …)`, senão o que a completa leu se perde.
3. `leituraLeveDoOrca`: `lidos = conservaHistorico(state.items, …)`. A leve não pede histórico.

## Por que `updatedAt` e não `lastEventId`
Medido nos 196 itens com despacho (23/12, 20h18): `updatedAt` é igual à hora do último evento em 196 de 196, nenhum evento é mais novo que ele, e ele já está guardado no `OrcaItem`. `lastEventId` diria o mesmo e pediria campo novo.

## Peso (medido em 23/12)
- Primeira carga de verdade, com o protótipo sobre os itens da cópia: 196 de 196, 10 grupos, 108 s de `orca` no total (grupo médio 11 s; o maior, 27 s, com a máquina ocupada), 67 KB a mais em `meta`.
- A leitura completa roda no laço próprio, fora do pedido da página, a cada 60 s depois da anterior com o aviso do Orca (10 s sem aviso ou com o Orca fora). Com 20 por leitura são 10 leituras: cerca de 11 min de relógio para completar, somando uns 7 a 11 s a cada uma dessas 10 (conversas e pastas daquela leitura também esperam esse tanto). Depois, só os itens que mudaram.
- Leitura leve: 0 s a mais. Arquivos: outro laço, não esperam.

## Armadilhas
- Não mude `db.ts`, `relogio.ts`, `watch.ts` nem o que vai ao Orca fora `item show`. Nenhuma tabela nem coluna. Se precisar, pare e diga: só com o ok do dono.
- Um `orca` travado em `item show` seguraria a leitura completa em até 20 x 10 s; aceito, porque os outros comandos já teriam falhado antes.
- `historico: []` faria o `relogio.ts` dizer que a espera foi medida e é zero: nunca grave lista vazia.

## Context
O teste já está no repositório: `tests/unit/historico-do-item.spec.ts` (H-1 a H-10), com um `orca` de mentira e tudo inventado. `tests/unit/orca-ritmo.spec.ts` tem de continuar verde.

## Goal
Cada item com despacho traz os estados por onde passou, sem texto, para o relógio separar a espera pelo dono.

## Mensagens esperadas na base (medidas em 23/12, sobre o `painel-v1` 30c0635c)
- `historico-do-item.spec.ts`: 10 de 10 vermelhos; nenhum por importação (usa só `ingestAll`, `leituraLeveDoOrca` e `mergeOrca`, que já existem).
- Com o protótipo (`prototipo.patch`): 10 verdes, `orca-ritmo` 8 verdes, e uma sabotagem por regra derruba o teste da regra.

## Bordas
- entrada: resposta sem eventos, recusada, cursor repetido (H-4); evento com texto (H-1); item sem despacho (H-2), eval_1
- legado: estado guardado sem histórico completa em grupos (H-5); item que sumiu (H-7), eval_1
- colisao: leitura leve no meio da completa (H-9); leve conserva (H-8); merge (H-10), eval_1
- tempo: só relê quando mudou (H-3); um de cada vez (H-6), eval_1
- falha: `orca` que sai com erro mantém o anterior (H-4), eval_1
- real: histórico em várias páginas e o ritmo do Orca com processo de verdade (H-1, orca-ritmo), eval_1

## Success Criteria

```bash
# eval_1: typecheck, o teste novo (tem de existir), o ritmo e os vizinhos; o banco não muda
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && git diff --quiet "$(git merge-base HEAD origin/painel-v1)" -- src/server/db.ts && npm run typecheck && npx vitest run tests/unit/historico-do-item.spec.ts && npx vitest run tests/unit/orca-ritmo.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/relogio.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "histórico de estados com orca de mentira: páginas, sem texto, só o que mudou, falha, teto, conservação; ritmo verde e banco igual"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
