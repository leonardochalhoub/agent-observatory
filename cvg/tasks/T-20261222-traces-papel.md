---
id: T-20261222-traces-papel
title: "Aba Traces: o papel e o projeto de cada agente como no resto do painel"
titulo: "Papel e projeto certos nos traces"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/traces.ts
creates_paths:
  - tests/unit/traces-papel.spec.ts
source_note: "F18a traces-papel"
created: 2026-12-23T08:35:19Z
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
accepted_at: 2026-12-23T08:39:27Z
evidence_refs: []

tests:
  paths:
    - tests/unit/traces-papel.spec.ts
signed_off: true
signed_off_by: supervisor:Alma
signed_off_at: 2026-12-23T08:35:40Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3305ef84da5bde62b301a282206c4c4b34950ef05b1a725227c09690205cfbb1
accepted_tier: 1
accepted_attempt_id: 8ce8d827-f347-47a5-9586-8ce2bddd02b1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3305ef84da5bde62b301a282206c4c4b34950ef05b1a725227c09690205cfbb1
acceptance_record_digest: sha256:f8b297026456cce9142d50cd69c0210966f0927b42d8c868360f1489665a3ee7
---

Papel: worker Lino | especialista-dados-ts; leia a definição dela e atue como tal.

# Aba Traces: o papel e o projeto de cada agente como no resto do painel

## Pedido do dono
"eu consigo ver o trace de dentro dos workers, mas não tem a opção do supervisor e juízes possivelmente não também" (22/12). E: "eu quero a parte de traces e spans como uma aba, filtrável, útil" (22/12). Os supervisores estão na aba, mas com o papel de "worker", e os executores deles com o de "sub-worker": quem filtra por supervisor quase não acha ninguém. No projeto aparece a pasta crua ("-tmp-cvg-wt-x"), e o filtro de projeto tem 556 opções, quase todas assim.

## Behavior
- **B-1** — É supervisor quem a ingestão gravou como tal (`run.papel = 'supervisor'`), ainda que uma conversa o tenha chamado. Quem um supervisor chama é worker; quem um worker chama é sub-worker. Juiz e agente sem ninguém ficam como hoje [pedido: "não tem a opção do supervisor"]
- **B-2** — O papel de um agente é o mesmo na lista, no filtro, na página do trace e no desenho da arquitetura (onde o executor aparece como worker) [pedido: "não tem a opção do supervisor"]
- **B-3** — O projeto é o nome curto que a lista de Execuções mostra (`repoOf`), nunca a pasta crua. Na cópia temporária, vale o repositório da tarefa; sem a tarefa, "tarefa não identificada" com o motivo, como já é [pedido: "filtrável, útil"]
- **B-4** — O filtro de projeto oferece esses nomes, sem repetir, e escolher um traz todas as linhas dele [pedido: "filtrável, útil"]

## Onde mexer (arquivo e função)
Só `src/server/traces.ts`:
- `papeisDoGrafo` (a lista) e `papelDaSessao` (a página de um trace): a mesma regra nas duas. A gravação está na coluna `papel` da tabela `run`; leia de uma vez só na lista (uma consulta), nunca uma por linha
- `identidadeDe`: o projeto passa por `repoOf(node.cwd, node.project)`, de `./label`. Ela devolve "cópia temporária" para as pastas `cvg-wt-*` e `cvg-judge-*`; a expressão `TEMPORARIA` continua valendo para o nome já curto

## Context
O teste já está no repositório: `tests/unit/traces-papel.spec.ts` (novo). Ele grava as pastas como a ingestão grava: "-tmp-cvg-wt-Ab12Cd", com um hífen na frente. É por isso que a expressão `TEMPORARIA` de hoje nunca casava com dado real. Os testes antigos usam nomes já curtos e devem continuar passando.

## Goal
Quem filtra por supervisor vê todos os supervisores, e o projeto de cada linha é um nome que a pessoa reconhece.

## Mensagens esperadas na base (medidas em 23/12)
Falham os 5 testes de `traces-papel.spec.ts`; os outros 32 já passam e devem continuar passando.
- TP-1: `expected [ 'supervisor', 'worker', …(7) ] to deeply equal [ 'supervisor', 'supervisor', …(7) ]`
- TP-2: `agente 2: expected 'worker' to be 'supervisor'`
- TP-3: o projeto vem como pasta crua, e não "loja" e "agenda"
- TP-4: `expected [ '-tmp-cvg-wt-Ab12Cd', …(1) ] to deeply equal [ 'loja', 'Mostrar o custo' ]`
- TP-5: o filtro oferece 6 pastas cruas

## Rótulos
- texto novo: nenhum

## Bordas
- entrada: agente sem ninguém que o chamou e sem ninguém que ele chamou continua "agente" (tests/unit/traces-papel.spec.ts, eval_1)
- legado: nome de projeto já curto não muda (tests/unit/traces-nomes.spec.ts, eval_1)
- colisao: pasta crua e nome curto do mesmo projeto viram uma opção só no filtro (tests/unit/traces-papel.spec.ts, eval_1)
- tempo: n/a — nenhuma conta de tempo muda
- falha: cópia temporária sem tarefa diz o motivo (tests/unit/traces-papel.spec.ts, eval_1)
- real: os casos usam o formato que a ingestão grava: pasta crua ("-tmp-cvg-wt-x"), supervisor gravado e um chat que chamou todos (tests/unit/traces-papel.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, o papel e o projeto, e o que já cobria a aba no servidor
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/traces-papel.spec.ts && npm run typecheck && npx vitest run tests/unit/traces-papel.spec.ts tests/unit/traces-api.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/traces-opcoes.spec.ts tests/unit/traces-detalhe.spec.ts tests/unit/traces-rapida.spec.ts tests/unit/caminho-dados.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "papel igual ao do desenho, projeto com nome curto, filtro e a guarda dos testes antigos (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 40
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
- supervisor: Alma | agentspec:architect:genai-architect
- worker: Lino | especialista-dados-ts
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
