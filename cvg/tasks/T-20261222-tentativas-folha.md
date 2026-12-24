---
id: T-20261222-tentativas-folha
title: "As tentativas juntam pela folha do laço, e não só pelo nome"
titulo: "Tentativas juntas pela folha"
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
  - tests/unit/tentativas.spec.ts
  - src/lib/tentativas.ts
creates_paths: []
source_note: "F18a tentativas-folha"
created: 2026-12-24T11:31:48Z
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
accepted_at: 2026-12-24T11:39:42Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tentativas.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-24T11:35:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8c0e3f01b47230bc6e883cce407c9a7835b6fc5680105669c9673c92f72e3083
accepted_tier: 1
accepted_attempt_id: 4a532e6a-3a19-4e80-8a27-8521b5896f92
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8c0e3f01b47230bc6e883cce407c9a7835b6fc5680105669c9673c92f72e3083
acceptance_record_digest: sha256:6637c4954bfce6e5043766cdc5605135fd3fc0d49c5427fda40487654f014e4b
---
Papel: worker Caio | especialista-dados-ts.

# Uma regra junta as tentativas do mesmo trabalho

> **Why:** cada trabalho deve aparecer uma vez no desenho, com a situação de agora, e as tentativas anteriores a um clique.

## Pedido do dono
"No desenho, cada trabalho aparece uma vez, com a situação de agora, e as tentativas de antes ficam a um clique."

## Goal
Quando o mesmo trabalho foi tentado mais de uma vez, a regra devolve um só cartão: com a situação da última tentativa, as contas de todas e a lista das anteriores. Dentro de um laço da Factory (folha), a regra junta pela folha e não pelo nome exato, e uma tentativa substituída por outra que ficou sem resultado vira "Continuou em outro SUPERVISOR", não erro. Nesta folha só nasce a regra, em src/lib/tentativas.ts. **A tela não muda:** Graph.tsx, Detail.tsx e a função tentativas() de caixa.ts ficam como estão; quem os liga é a folha 2.

## Context
Hoje `tentativas(nodes, edges)` em `src/lib/caixa.ts` devolve um texto "tentativa N de M · começou HH:MM" por caixa, e `src/components/Graph.tsx` o usa na linha `node-tentativa` e na chave de `build`. Essa função fica onde está nesta folha; a regra nova fica em `src/lib/tentativas.ts`.

Tipos que a regra usa (já existem):
- `Arv = ReturnType<typeof runTree>` e `No = Arv["nodes"][number]`, exportados de `src/components/Graph.tsx` (use `import type`).
- `No` = `RunSummary` mais `papel`, `kind`, `cwd`, `taskId`, `own: Metric`, `subtree: Metric`, `subtreeRuns: number[]`, `estado: EstadoAgente`, `status`, `role`, `judgment`, `startedAt`/`endedAt` em `own`.
- `Metric` = `{ tokens: {input, output, cacheWriteShort, cacheWriteLong, cacheRead, reasoning, total}, nanoUsd, missing, calls, startedAt, endedAt, durationMs, agents }`.
- `estadoDaCaixa(n)` de `src/lib/caixa.ts` diz a situação de uma caixa; uma tentativa está "concluída" quando `estadoDaCaixa(n).codigo === "concluido"`.
- `resumo()` em `Graph.tsx` já trata sem preço: membro com `nanoUsd` nulo conta `max(1, missing)` em "sem dado", nunca zero.

Assinatura (a ser criada):

```ts
export type Tentativa = { n: number; no: No };                  // n = 1 é a mais antiga
export type Trabalho = No & {
  abre: number;                                                // id da última: é ela que o clique abre
  tentativa: number | null;                                    // null com uma só
  antes: Tentativa[];                                          // da mais nova para a mais antiga; [] com uma só
  continuou?: true;                                            // só quando a última foi substituída por outra (ver abaixo)
};
export function juntaTentativas(tree: Arv): Omit<Arv, "nodes"> & { nodes: Trabalho[]; dono: Map<number, number> };
```

Folha do laço (nova), usada na chave de grupo:

```ts
// a folha do laço: o taskId sem o número do processo e sem o ciclo (-c2, -d, -e); fora do laço é null, e vale o nome
const folhaDe = (no: No): string | null =>
  no.kind === "main" && (no.cwd ?? "").includes("cvg-wt-") && no.taskId
    ? no.taskId.replace(/-\d+$/, "").replace(/(-(c\d+|[d-h]))+$/, "")
    : null;
// chave: [pai, no.papel, folha, folha === null ? no.name : null]
```

Regras (vêm da especificação da folha, copiadas aqui):

| Ponto | Regra |
|---|---|
| Criador e exclusões | criador é a primeira aresta `spawn` que chega ao nó. Juiz (`role === "judge"`) e nó sem criador ou sem `own.startedAt` ficam fora |
| Grupo com folha | a chave acima. Ordem pelo início (não pelo id). Corta depois de cada tentativa com `estadoDaCaixa(n).codigo === "concluido"`: o que vem depois é outro trabalho e outro cartão. Cada pedaço com 2 ou mais vira cartão. **Não** exige fim gravado na anterior, e **não** exige que a seguinte espere a anterior acabar (a trocada fica viva alguns segundos; medido 1, 20 e 42 s) |
| Grupo sem folha (fora do laço) | regra de hoje: só junta se as tentativas estão em sequência (cada uma acaba antes de a próxima começar, com fim gravado) e **nenhuma** das anteriores (não a última) tem `estadoDaCaixa(n).codigo === "concluido"`. Inclui TJ-16: três em sequência com a do meio concluída ficam separadas |
| Nome | o cartão leva o nome da última tentativa |
| Identidade | `id` e `externalId` são os da **primeira** tentativa do pedaço. Todo o resto do nó (`name`, `model`, `especialista`, `papel`, `role`, `status`, `estado`) é da **última** |
| Somas | `own` e `subtree`: `tokens` (cada categoria), `nanoUsd`, `missing`, `calls` e `durationMs` somam todas as tentativas; `startedAt` da primeira; `endedAt` da última (null se a última não acabou); `subtreeRuns` é a união sem repetir. Tentativa com `nanoUsd` nulo entra em `missing` (use `max(1, missing)`, como `resumo()`) e não soma no custo; se nenhuma tiver preço, `nanoUsd` fica null, nunca 0 |
| Continuou | se o `estado.motivo` da **última** tentativa é "a tentativa foi substituída por outra", o cartão não é erro: `estado` = `{ codigo: "sem-resultado", texto: "Continuou em outro SUPERVISOR", motivo: null, prova: <prova da última> }` e `continuou: true`. Vale também com uma tentativa só. Sem esse motivo, `continuou` fica ausente |
| Ligações | todo `from` e `to` passa por `dono` (id de tentativa para o id do cartão); a ligação que sai do cartão para ele mesmo some; ligação repetida do mesmo tipo entra uma vez |
| Filhos | filho de tentativa anterior segue no desenho, ligado ao cartão, sem código especial além do `dono` |
| `total`, `totalRuns`, `root`, `judges`, `groups` | iguais aos da árvore que chegou |
| Pureza | a função não altera a árvore recebida e não lê data de agora nem DOM |

Fica como está: a tela, o servidor (`runTree`, `estados.ts`), o banco, os textos de `src/i18n/`, o cartão e a faixa (folha 2).

## Bordas
- entrada: uma tentativa só, cinco, doze agentes com cinco anteriores (tests/unit/tentativas.spec.ts TJ-1, TJ-3, TJ-15)
- legado: tentativas() de caixa.ts segue igual (tests/unit/caixa-estado.spec.ts)
- colisao: mesmo nome ao mesmo tempo, com anterior concluída, outro papel, nome, criador, juiz, ou folha diferente e laço contra fora (tests/unit/tentativas.spec.ts TJ-6 a TJ-8, TJ-16, TJ-21, TJ-22)
- tempo: última ainda rodando; ordem pelo início e não pelo id; sobreposição de 1, 20 e 42 s e anterior sem fim (tests/unit/tentativas.spec.ts TJ-9, TJ-10, TJ-19, TJ-20)
- falha: tentativa sem preço nunca vira zero; tentativa substituída vira "continuou", não erro (tests/unit/tentativas.spec.ts TJ-13, TJ-23, TJ-24)
- real: n/a — regra pura sem tela; a contagem com dado real é feita fora do repositório depois da entrega

## Behavior
- **B-1** — GIVEN um supervisor e cinco tentativas do mesmo worker, em sequência, quatro trocadas e a quinta rodando WHEN `juntaTentativas` THEN o resultado tem o supervisor mais um cartão; o cartão tem `abre` = id da quinta, `tentativa` = 5, `antes` com `n` [4, 3, 2, 1] da mais nova para a mais antiga (R-1, R-4, D1, D3) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-2** — GIVEN o mesmo trabalho WHEN `juntaTentativas` THEN `id` e `externalId` são os da primeira; `name`, `model`, `especialista`, `status` e `estado` são os da última; uma recusada sem recomeço deixa o cartão com a situação dela, e uma trocada nunca decide a cor (R-2, R-3, D6) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-3** — GIVEN cinco tentativas com preço, uma sem preço e uma sem preço nenhum WHEN `juntaTentativas` THEN `own.nanoUsd` é a soma das com preço; `own.missing` é a soma dos `missing`; sem preço nenhum, `nanoUsd` é null, não 0; `own.startedAt` é o da primeira e `own.endedAt` o da última; `subtree` e `own` somam tokens, calls e durationMs; `subtreeRuns` é a união sem repetir (R-11, D2) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-4** — GIVEN uma ligação de criação por tentativa, uma repetida, uma de uma tentativa para outra e uma do filho da última WHEN `juntaTentativas` THEN `edges` tem uma ligação `1>cartão` do tipo `spawn`, a de tentativa para ela mesma sai, a do filho vira `cartão>filho`, e o filho continua em `nodes` (R-1, anexo A "Filhos") [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-5** — GIVEN uma tentativa só, um juiz, um nó sem criador, sem início, de outro papel, de outro nome, de outro criador, ou que rodou ao mesmo tempo WHEN `juntaTentativas` THEN nada se junta: uma tentativa só fica igual ao nó (`tentativa` null, `antes` vazio, `abre` = id) (R-5, R-6, F5) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-6** — GIVEN duas de mesmo nome, em sequência, e a primeira concluída WHEN `juntaTentativas` THEN são dois cartões; e GIVEN uma recusada seguida de uma aceita WHEN `juntaTentativas` THEN é um cartão só, `tentativa` 2 e situação de aceita (R-6, D1) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-7** — GIVEN qualquer árvore WHEN `juntaTentativas` THEN `total`, `totalRuns`, `root`, `judges` e `groups` são os da árvore que chegou, e a árvore recebida fica igual (R-11, pureza do anexo A) [pedido: "as tentativas de antes ficam a um clique"]
- **B-8** — GIVEN doze agentes (um supervisor e onze workers em seis trabalhos, com 5 anteriores) e um preço com um sem preço WHEN `juntaTentativas` THEN há sete cartões e seis de papel worker; a soma das anteriores é 5; a soma dos cartões (`nanoUsd` com `?? 0`) e de `missing` é a do total da árvore (R-12, D5) [pedido: "as tentativas de antes ficam a um clique"]
- **B-9** — GIVEN três tentativas da mesma folha (taskIds `T-x-111`, `T-x-c2-222` e `T-x-d-333`, dentro de um laço) com nomes diferentes WHEN `juntaTentativas` THEN é um cartão só, com o nome da última e `abre` = id da última (folha, TJ-17) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-10** — GIVEN a mesma folha com a tentativa do meio concluída WHEN `juntaTentativas` THEN são dois cartões: o primeiro fecha na concluída, e a seguinte é outro cartão sozinho (folha, TJ-18) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-11** — GIVEN na mesma folha a seguinte que começa 1, 20 ou 42 s antes de a anterior acabar, ou a anterior sem fim gravado WHEN `juntaTentativas` THEN as duas continuam num cartão só (folha, TJ-19, TJ-20) [pedido: "cada trabalho aparece uma vez"]
- **B-12** — GIVEN duas folhas diferentes com o mesmo nome, ou um de laço e um de fora com o mesmo nome WHEN `juntaTentativas` THEN são dois cartões (chave da folha, TJ-21, TJ-22) [pedido: "cada trabalho aparece uma vez"]
- **B-13** — GIVEN a última tentativa com o motivo "a tentativa foi substituída por outra", sozinha ou com outras anteriores WHEN `juntaTentativas` THEN o cartão tem `estado` = sem-resultado "Continuou em outro SUPERVISOR", motivo null, a prova da última, e `continuou` true (regra Continuou, TJ-23, TJ-24) [pedido: "a situação de agora"]

## Success Criteria

```bash
# eval_1: tipos e unidade, sem tela (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    npm run typecheck &&
    timeout 120 npx vitest run tests/unit/tentativas.spec.ts --maxWorkers=2 &&
    timeout 120 npx vitest run tests/unit/caixa-estado.spec.ts tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade (tentativas.spec.ts TJ-1 a TJ-24), caixa-estado.spec.ts e static.spec.ts"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13]
    terminal: true
    expected_duration_sec: 120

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
eval_1
```

## Papéis
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
