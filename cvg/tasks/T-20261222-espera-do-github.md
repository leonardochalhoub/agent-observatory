---
id: T-20261222-espera-do-github
title: "Quem espera o teste do GitHub diz isso, com a hora"
titulo: "Espera do GitHub: texto e hora no lugar de ocioso"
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
  - src/server/estado.ts
  - src/server/estados.ts
  - src/server/quadro.ts
  - src/components/Quadro.tsx
  - src/i18n/principal.json
creates_paths:
  - src/server/espera-github.ts
  - tests/unit/espera-do-github.spec.ts
source_note: "F18a espera-do-github"
created: 2026-12-24T02:55:01Z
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
accepted_at: 2026-12-24T03:09:51Z
evidence_refs: []

tests:
  paths:
    - tests/unit/espera-do-github.spec.ts
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T02:58:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:87189ac27eed782a17434a2ae13e6aac55ca65b8abbee94ba3c44530c1088a04
accepted_tier: 1
accepted_attempt_id: 5927e5d0-d3c4-4070-b6b7-211c905d46f7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:87189ac27eed782a17434a2ae13e6aac55ca65b8abbee94ba3c44530c1088a04
acceptance_record_digest: sha256:6bdc47120e63693c7f60baac3953078e4ba17b7074ba410fb88db8352c081886
---
Papel: worker Davi | especialista-dados-ts; leia a definição dela e atue como tal.

# Quem espera o teste do GitHub diz isso, com a hora, no lugar de "Ocioso"

## Pedido do dono
Em 23/12, 19h12, sobre a tarefa 246: "essa esta como ocioso , no kanban em andamento". Aprovado em 23/12, 23h16: "Quem espera o teste do GitHub aparece como Esperando o teste do GitHub, com a hora em que começou a esperar, no lugar de Ocioso". E: "0 esperam você some da coluna Esperando quando for zero, como já é em Em andamento". Medido em 23/12: o SUPERVISOR deixou em segundo plano um comando que espera o GitHub, encerrou o turno, e a leitura caiu na regra do "Ocioso".

## Behavior
- **B-1** — SUPERVISOR com despacho `working`, turno encerrado e um comando em segundo plano que espera o GitHub, sem aviso de fim, lê "Esperando o teste do GitHub desde 19:12": a hora em que o comando começou, em São Paulo, com o código `esperando` [pedido: "aparece como Esperando o teste do GitHub, com a hora em que começou a esperar"]
- **B-2** — Chegou o aviso de fim, ou o comando tem mais de 60 min: volta a leitura de antes ("Ocioso") [pedido: "no lugar de Ocioso"]
- **B-3** — Com WORKER ativo continua "Esperando worker"; com o turno aberto continua "Em andamento" [pedido: "no lugar de Ocioso"]
- **B-4** — No Quadro, o cartão da tarefa com SUPERVISOR nessa espera e nenhum WORKER ativo mostra "Esperando o teste do GitHub" e, em `desde`, o começo da espera; continua na coluna Em andamento e conta em "com alguém" [pedido: "essa esta como ocioso , no kanban em andamento"]
- **B-5** — O resumo da coluna Esperando escreve só as partes maiores que zero [pedido: "0 esperam você some da coluna Esperando quando for zero"]
- **B-6** — Uma consulta para todos os SUPERVISORES em condição, e nenhuma quando não há [pedido: "no lugar de Ocioso"]

## Onde mexer (arquivo e função)
1. `src/server/espera-github.ts` (novo): `esperasDoGithub(db, ids, agora)` devolve `Map<id, instante em que o comando começou>`. Lê os `event` `tool_call` `Bash` dessas execuções com `ts` nos últimos 60 min, `run_in_background` verdadeiro e um destes no comando: `--espera-checks`, `gh pr checks` com `--watch`, `gh run watch`. Tira os que têm aviso de fim: `event` da mesma execução com `<tool-use-id>` igual ao `ref` do comando, em `context`/`blob` ou em `message`/`user`. Havendo mais de um aberto, vale o mais antigo.
2. `src/server/estado.ts`: `EntradaEstado.githubDesde?: number | null`; regra nova logo antes da 7: `monta("esperando", e.origem, null, "Esperando o teste do GitHub desde 19:12")`.
3. `src/server/estados.ts`: em `estadosDe`, uma chamada a `esperasDoGithub` com os ids de despacho `working` e turno encerrado; o valor entra na montagem de `entrada`. Não mexa em `estadosDoOrca` nem em `despachoDe`: outra folha escreve ali ao mesmo tempo.
4. `src/server/quadro.ts`: `quemTrabalha` devolve também `github: number | null` (o começo da espera do SUPERVISOR de um despacho `working`, com `workers === 0`); a montagem do cartão usa `{ codigo: "andamento", texto: "Esperando o teste do GitHub" }` e `desde`. Não mexa em `colunaDe`, `desdeDe` nem no filtro dos despachos.
5. `src/components/Quadro.tsx`: a linha `quadro-agora` aparece também quando `c.estado.texto` é o texto novo; `resumo` exportada, com o caso `esperando` no molde do `andamento`.
6. `src/i18n/principal.json`: `"Esperando o teste do GitHub": ["Esperando la prueba de GitHub", "Waiting for the GitHub test"]`, igual ao de `tests/fixtures/idioma/principal.json`.

## Armadilhas
- `agora` vem de fora; nada de `Date.now()`. A hora sai no fuso de São Paulo: use o mesmo formato HH:MM de `src/lib/caixa.ts` ("começou 22:11").
- O corpo do `tool_call` é JSON em texto e pode vir cortado: procure no texto, sem exigir `JSON.parse`.
- Metade dos avisos de fim chega como `context`/`blob` e a outra metade como `message`/`user`.
- O mesmo comando em primeiro plano não conta: o turno está aberto.
- Não mexa em `tarefas.ts`, `adapters`, nem nos testes.
- EG-6 conta as consultas cujo SQL contém `run_in_background`: a consulta nova tem de trazer essa palavra no SQL (por exemplo, no LIKE do corpo do `tool_call`). Nenhuma outra consulta traz.

## Context
Testes já no repositório: `tests/unit/espera-do-github.spec.ts` (EG-1 a EG-6) e `tests/e2e/quadro-espera.spec.ts` (roda no fechamento, não no laço).

## Goal
O dono sabe, olhando o painel, que a demora é o teste do GitHub e desde quando.

## Mensagens esperadas na base
Medido na base (`npx vitest run tests/unit/espera-do-github.spec.ts`): 6 vermelhos, 1 verde.
- EG-1 vermelho: primeiro caso (`python entrega.py --espera-checks 1800`) lê `ocioso` "Ocioso", esperado "Esperando o teste do GitHub desde 18:40". O laço para no primeiro caso.
- EG-2 verdes (6 casos): aviso em context/blob, aviso em message/user, 60 min e 1 s, `gh pr checks` sem `--watch`, primeiro plano e `npm test` já dão "Ocioso". Vermelho: 60 min cravados, esperado "Esperando o teste do GitHub desde 18:00", recebido "Ocioso".
- EG-3 verdes: WORKER ativo "Esperando worker", turno aberto "Em andamento", despacho concluído "Concluído". Vermelho: dois comandos, esperado "desde 18:10", recebido "Ocioso".
- EG-4 vermelho: cartão com `estado` "Em andamento" e `desde` 20:30Z (início do despacho); esperado "Esperando o teste do GitHub" e 21:40Z.
- EG-4b verde: com WORKER ativo, "Em andamento", `workers` 1, `desde` do início do despacho.
- EG-5 vermelho: `resumo` não exportada, "expected undefined to be function". As asserções de texto só rodam depois de exportar.
- EG-6 vermelho: sem SUPERVISOR em condição, 0 (verde); com três, esperado 1, recebido 0.

## Rótulos
- texto novo: "Esperando o teste do GitHub" (três idiomas no Quadro; na caixa e na página da tarefa os estados só existem em português)

## Bordas
- entrada: comando cortado, sem `ref`, com texto que só cita `gh pr checks` sem `--watch` (tests/unit/espera-do-github.spec.ts, eval_1)
- legado: conversa sem comando em segundo plano continua como antes (tests/unit/estados-ligacao.spec.ts, eval_1)
- colisao: dois comandos abertos; WORKER ativo e comando ao mesmo tempo (tests/unit/espera-do-github.spec.ts, eval_1)
- tempo: 60 min cravados e um segundo depois (tests/unit/espera-do-github.spec.ts, eval_1)
- falha: n/a — só leitura do banco; não há erro novo a tratar
- real: n/a — medido à mão numa cópia do banco real, no branch da folha, antes de fechar

## Success Criteria

```bash
# eval_1: typecheck, a espera do GitHub, o resumo da coluna e o que lê as mesmas funções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/espera-do-github.spec.ts && npm run typecheck && npx vitest run tests/unit/espera-do-github.spec.ts tests/unit/estado-verdadeiro.spec.ts tests/unit/estados-ligacao.spec.ts tests/unit/quadro.spec.ts tests/unit/factories.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a espera do GitHub na caixa e no cartão, e o resumo sem zero (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
- supervisor: Elisa | agentspec:architect:genai-architect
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
