---
id: T-20261222-tentativas-juntas
title: "Uma regra junta as tentativas do mesmo trabalho"
titulo: "Tentativas juntas: a regra"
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
creates_paths:
  - src/lib/tentativas.ts
source_note: "F18a tentativas-juntas"
created: 2026-12-24T11:02:05Z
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
accepted_at: 2026-12-24T11:08:40Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tentativas.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-24T11:04:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:89d93a84127a44beab59e579b10b729179446f6db01c56949da6a26509f83a2a
accepted_tier: 1
accepted_attempt_id: 11e69b78-d7c6-43df-abce-45b25a17d989
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:89d93a84127a44beab59e579b10b729179446f6db01c56949da6a26509f83a2a
acceptance_record_digest: sha256:c0502865d87ac24027a2dc057b92ba3065386bd70e4c04c9ec3f709db3c0b7f5
---
Papel: worker Caio | especialista-dados-ts.

# Uma regra junta as tentativas do mesmo trabalho

> **Why:** cada trabalho deve aparecer uma vez no desenho, com a situação de agora, e as tentativas anteriores a um clique.

## Pedido do dono
"No desenho, cada trabalho aparece uma vez, com a situação de agora, e as tentativas de antes ficam a um clique."

## Goal
Quando o mesmo trabalho foi tentado mais de uma vez, a regra devolve um só cartão: com a situação da última tentativa, as contas de todas e a lista das anteriores. Nesta folha só nasce a regra, em src/lib/tentativas.ts. **A tela não muda:** Graph.tsx, Detail.tsx e a função tentativas() de caixa.ts ficam como estão; quem os liga é a folha 2.

## Context
Hoje `tentativas(nodes, edges)` em `src/lib/caixa.ts` devolve um texto "tentativa N de M · começou HH:MM" por caixa, e `src/components/Graph.tsx` o usa na linha `node-tentativa` e na chave de `build`. Essa função fica onde está nesta folha; a regra nova, com a mesma chave de grupo, fica em `src/lib/tentativas.ts`.

Tipos que a regra usa (já existem):
- `Arv = ReturnType<typeof runTree>` e `No = Arv["nodes"][number]`, exportados de `src/components/Graph.tsx` (use `import type`).
- `No` = `RunSummary` mais `papel`, `own: Metric`, `subtree: Metric`, `subtreeRuns: number[]`, `estado: EstadoAgente`, `status`, `role`, `judgment`, `startedAt`/`endedAt` em `own`.
- `Metric` = `{ tokens: {input, output, cacheWriteShort, cacheWriteLong, cacheRead, reasoning, total}, nanoUsd, missing, calls, startedAt, endedAt, durationMs, agents }`.
- `estadoDaCaixa(n)` de `src/lib/caixa.ts` diz a situação de uma caixa; uma tentativa está "concluída" quando `estadoDaCaixa(n).codigo === "concluido"`.
- `resumo()` em `Graph.tsx` já trata sem preço: membro com `nanoUsd` nulo conta `max(1, missing)` em "sem dado", nunca zero.

Assinatura nova (a ser criada):

```ts
export type Tentativa = { n: number; no: No };                  // n = 1 é a mais antiga
export type Trabalho = No & {
  abre: number;                                                // id da última: é ela que o clique abre
  tentativa: number | null;                                    // null com uma só
  antes: Tentativa[];                                          // da mais nova para a mais antiga; [] com uma só
};
export function juntaTentativas(tree: Arv): Omit<Arv, "nodes"> & { nodes: Trabalho[]; dono: Map<number, number> };
```

Regras (vêm da especificação da folha, copiadas aqui):

| Ponto | Regra |
|---|---|
| Grupo | a chave de hoje: criador pela primeira aresta `spawn` que chega ao nó, `papel` e `name`. Juiz (`role === "judge"`) e nó sem criador ou sem `own.startedAt` ficam fora. Nenhuma começa antes de a anterior terminar (a ordem é pelo início, não pelo id). Só junta se **nenhuma** das anteriores (não a última) tem `estadoDaCaixa(n).codigo === "concluido"`. Leitura adotada: se uma anterior terminou com sucesso, o grupo inteiro fica como está, um cartão por nó |
| Identidade | `id` e `externalId` são os da **primeira** tentativa. Todo o resto do nó (`name`, `model`, `especialista`, `papel`, `role`, `status`, `estado`) é da **última** |
| Somas | `own` e `subtree`: `tokens` (cada categoria), `nanoUsd`, `missing`, `calls` e `durationMs` somam todas as tentativas; `startedAt` da primeira; `endedAt` da última (null se a última não acabou); `subtreeRuns` é a união sem repetir. Tentativa com `nanoUsd` nulo entra em `missing` (use `max(1, missing)`, como `resumo()`) e não soma no custo; se nenhuma tiver preço, `nanoUsd` fica null, nunca 0 |
| Ligações | todo `from` e `to` passa por `dono` (id de tentativa para o id do cartão); a ligação que sai do cartão para ele mesmo some; ligação repetida do mesmo tipo entra uma vez |
| Filhos | filho de tentativa anterior segue no desenho, ligado ao cartão, sem código especial além do `dono` |
| `total`, `totalRuns`, `root`, `judges`, `groups` | iguais aos da árvore que chegou |
| Pureza | a função não altera a árvore recebida e não lê data de agora nem DOM |

Fica como está: a tela, o servidor (`runTree`, `estados.ts`), o banco, os textos de `src/i18n/`, o cartão e a faixa (folha 2).

## Bordas
- entrada: uma tentativa só, cinco, doze agentes com cinco anteriores (tests/unit/tentativas.spec.ts)
- legado: tentativas() de caixa.ts segue igual (tests/unit/caixa-estado.spec.ts)
- colisao: mesmo nome ao mesmo tempo ou com anterior concluída, outro papel, nome, criador, juiz (tests/unit/tentativas.spec.ts)
- tempo: última ainda rodando; ordem pelo início e não pelo id (tests/unit/tentativas.spec.ts)
- falha: tentativa sem preço nunca vira zero (tests/unit/tentativas.spec.ts)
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
    description: "tipos, unidade (tentativas.spec.ts TJ-1 a TJ-16), caixa-estado.spec.ts e static.spec.ts"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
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
