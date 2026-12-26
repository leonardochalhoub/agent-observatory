---
id: T-20261222-bots-dados-c2
title: "Aba Bots, parte 1: a conta dos bots no servidor"
titulo: "Aba Bots: a conta dos bots"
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
  - CLAUDE.md
  - src/server/respostas-worker.ts
creates_paths:
  - src/server/bots.ts
  - src/app/api/bots/route.ts
source_note: "F18a bots-dados"
created: 2026-12-26T07:28:25Z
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
accepted_at: 2026-12-26T08:09:54Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Bruno
signed_off_at: 2026-12-26T08:02:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:531444e1947238355ed2428cf2dac31857035fd0ee165113f791d62437f9bf88
accepted_tier: 1
accepted_attempt_id: 2158b330-7a39-4e25-9039-17d1380ac154
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:531444e1947238355ed2428cf2dac31857035fd0ee165113f791d62437f9bf88
acceptance_record_digest: sha256:07e2edf56c86ff00824fc806d71f1d2a74f3c9001bb38c3ce545aae188f08ef9
---
Papel: worker Caio | especialista-dados-ts; leia a definição dele e atue como tal.

# Aba Bots, parte 1: a conta dos bots no servidor

## Pedido do dono
"No menu de 3 pontos, acima ou abaixo de 'agentes', aba 'Bots' com tudo: quais usamos, onde, como, tokens, custos, modelos." Esta folha faz só a conta e a rota; a tela vem nas folhas seguintes. O painel já sabe quais sessões são de bot (`run.kind = 'bot'`, `run.role` = nome) e os nomes do cadastro (`meta.orca`, campo `bots`). Só leitura: nada de tabela, coluna, preço ou campo novo na ingestão.

## Behavior
- **B-1** — Um bot por linha: os do cadastro do Orca, os das sessões e os donos de tarefa. O gasto próprio soma as sessões dele e os subagentes delas, no período: sessões, chamadas, tokens por tipo, custo, chamadas sem preço, última vez [pedido: "quais usamos"]
- **B-2** — O que o bot chamou (o alcance pelas arestas `spawn`, sem as sessões próprias nem as de outro bot) fica à parte, com as execuções sem caminho provado contadas em `inferidas`. No total, cada execução entra uma vez [pedido: "tokens, custos"]
- **B-3** — Por modelo: chamadas, tokens, custo e chamadas sem preço do gasto próprio [pedido: "modelos"]
- **B-4** — Onde: o projeto dos agentes que as sessões do bot chamaram direto, com quantos são provados e quantos inferidos [pedido: "onde"]
- **B-5** — Como: as ferramentas chamadas nas sessões próprias e as tarefas do bot no período (número, título, situação, quantos despachos) [pedido: "como"]
- **B-6** — Falta de dado é `null` ou lista vazia, nunca custo ou token zero; sem o cadastro, `orcaLido` é `false` [pedido: "aba 'Bots' com tudo"]
- **B-7** — Nenhum texto de conversa sai na resposta: nem corpo de evento, nem nome ou título de execução, nem resumo, pergunta ou espera de tarefa [pedido: "aba 'Bots' com tudo"]

## Onde mexer (arquivo e função)
0. `src/server/respostas-worker.ts`: importe o `GET` de `@/app/api/bots/route` e acrescente `["/api/bots", …]` em `ROTAS`, como as outras rotas (o teste `respostas-rotas.spec.ts` RW-1 exige).
1. `src/server/bots.ts` (novo), função `contaDosBots(db, q, apoio): ContaDosBots`, sem gravar nada:

```ts
export interface GastoDosBots { sessoes: number; chamadasModelo: number; tokens: TokensDaLinha | null; nanoUsd: number | null; semPreco: number }
export interface Chamado extends GastoDosBots { inferidas: number }
export interface LinhaDoBot {
  nome: string;
  proprio: GastoDosBots;
  chamou: Chamado;
  modelos: { modelo: string | null; chamadas: number; tokens: TokensDaLinha; nanoUsd: number | null; semPreco: number }[];
  ultimaVez: string | null;
  onde: { projeto: string; agentes: number; provados: number; inferidos: number }[];
  ferramentas: { nome: string; chamadas: number }[];
  tarefas: { numero: number; titulo: string; estado: string | null; despachos: number }[];
}
export interface ContaDosBots { linhas: LinhaDoBot[]; total: { proprio: GastoDosBots; chamou: Chamado }; orcaLido: boolean }
export interface ApoioDosBots {
  dona: Map<number, string>;      // execução → factory; sem ela, SEM_FACTORY
  projetos: Map<number, string>;  // execução → repositório (`repositorios(db)`)
  tarefas: { numero: number; titulo: string; estado: string | null; bot: string; criadaEm: string | null; atualizadaEm: string | null; despachos: unknown[] }[];
}
```
   - `q` é a `PerguntaDaConta` de `agentes.ts`; `TokensDaLinha` também vem de lá. Período por `periodRange`, como lá.
   - Chamadas: `calls(db, "ts >= ? AND ts < ?", …)`; somas por `metric` (os mesmos do FinOps). Não refaça preço.
   - Sessões próprias de um bot: `kind = 'bot'` e `role = nome`, mais as execuções `kind = 'subagent'` cujo `parent_ext` é o `external_id` de uma delas. Uma execução **entra** quando começou no período ou tem chamada nele. `proprio.sessoes` conta só as `kind = 'bot'` que entram. `tokens` é `null` sem chamada; `nanoUsd` é `null` sem chamada com preço. `ultimaVez` é o maior entre o `ts` das chamadas e o `started_at` das execuções próprias que entram.
   - `chamou`: tudo o que as sessões próprias alcançam por arestas `spawn`, em qualquer profundidade, menos as próprias e qualquer `kind = 'bot'`. `chamou.sessoes` conta as que entram. É inferida a que nenhum caminho só de arestas `inferred = 0` alcança. Em `total.chamou`, a união: cada execução uma vez, inferida só se nenhum bot a alcança por caminho provado. `total.proprio` soma os próprios.
   - Com `q.factory`, contam só as execuções dessa factory (pela `dona`); o caminho das arestas continua no grafo inteiro. A linha sem execução que entra e sem tarefa sai. Sem `factory`, todo bot do cadastro aparece. As tarefas já chegam filtradas pela factory.
   - `modelos`: chamadas do maior para o menor, empate pelo nome. `onde`: filhos diretos (`spawn`) das sessões próprias que entram, que não sejam próprios, subagente nem bot; um agente conta uma vez, e é provado se alguma aresta direta dele é `inferred = 0`; do maior `agentes` para o menor, empate pelo projeto.
   - `ferramentas`: `event` com `type = 'tool_call'`, `name` preenchido e `ts` no período, só das execuções próprias; do maior para o menor, empate pelo nome. Leia só `run_id`, `name` e a contagem: nunca `body`.
   - `tarefas`: as de `apoio.tarefas` com `bot === nome` e `atualizadaEm ?? criadaEm` no período, número maior primeiro. Só os quatro campos do tipo.
   - `linhas`: maior `proprio.nanoUsd` primeiro, sem custo no fim; empate por `proprio.sessoes` (maior primeiro) e nome.
   - `orcaLido`: há `meta` de chave `orca` com o campo `bots`.
2. `src/app/api/bots/route.ts` (novo): `GET` com `period` (padrão `mes`), `from`, `to` e `factory`, com as mesmas validações de `src/app/api/agentes/route.ts`. `dona` de `donasDe(db).dona`, `projetos` de `repositorios(db)`, `tarefas` de `tarefasDoOrca(db)`, passadas por `tarefasDaFactory` (`recorte.ts`) quando há factory. Responda com `reply(..., request)`.
3. `CLAUDE.md`: acrescente `bots` na tabela "Rotas de `src/app/api`" e a linha de `bots.ts` na tabela "Onde cada conta mora".

## Armadilhas
- Não há mediana nesta conta. Não crie média nem mediana.
- A mesma execução pode ser alcançada por dois bots: entra nas duas linhas e uma vez no total.
- A relação de subagente também está em `edge`: exclua as próprias antes de contar `chamou`.
- O grafo pode ter ciclo: marque o que já visitou.

## Context
Teste novo já no repositório: `tests/unit/bots.spec.ts` (BT-1 a BT-11).

## Ciclo anterior

- causa: contrato não liberava respostas-worker.ts, que o teste RW-1 exige para rota nova
- correcao: incluir src/server/respostas-worker.ts no escopo e respostas-rotas no eval
- skill: factory-licoes

## Goal
A rota diz, para cada bot, o que ele gastou, o que mandou fazer, onde e com o quê, sem inventar número e sem mostrar conversa.

## Mensagens esperadas na base
- todos os BT: `src/server/bots.ts não carrega: …`.

## Bordas
- entrada: período inválido ou intervalo sem datas dá 400 (tests/unit/bots.spec.ts, eval_1)
- legado: banco sem a leitura do Orca (tests/unit/bots.spec.ts, eval_1)
- colisao: execução alcançada por dois bots, provada por um e inferida pelo outro (tests/unit/bots.spec.ts, eval_1)
- tempo: sessão e tarefa de antes do período ficam de fora (tests/unit/bots.spec.ts, eval_1)
- falha: modelo sem preço fica sem custo; bot sem nada no período fica `null` (tests/unit/bots.spec.ts, eval_1)
- real: n/a — o repositório é público; as formas foram contadas na prévia em 26/12 (14 bots, 450 sessões de bot, arestas diretas provadas e inferidas), e a rota roda sobre o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, a conta e a rota dos bots, e as varreduras do repositório
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts tests/unit/docs.spec.ts tests/unit/respostas-rotas.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conta dos bots e a rota, sem texto de conversa (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
- supervisor: Bruno | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
- juiz: Nina | agentspec:python:code-reviewer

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
