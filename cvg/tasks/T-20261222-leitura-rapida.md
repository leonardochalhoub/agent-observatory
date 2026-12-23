---
id: T-20261222-leitura-rapida
title: "A leitura volta a levar segundos com sessões grandes"
titulo: "Leitura rápida com sessões grandes"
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
  - src/server/derive.ts
creates_paths:
  - tests/unit/quem-chamou-rapido.spec.ts
source_note: "F18a leitura-rapida"
created: 2026-12-23T02:41:36Z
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
accepted_at: 2026-12-23T02:49:53Z
evidence_refs: []

tests:
  paths:
    - tests/unit/quem-chamou-rapido.spec.ts
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-23T02:42:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bcbde5c0b53b0f4713b68ee345485c34f9902b5ca8d6bf1b3963603334ea02e4
accepted_tier: 1
accepted_attempt_id: 59863b41-d15a-4d74-970a-b6415b004bc8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bcbde5c0b53b0f4713b68ee345485c34f9902b5ca8d6bf1b3963603334ea02e4
acceptance_record_digest: sha256:65bd408cda85416464a73464828877ec2c34e75435a0a51932f282fe21b96a9e
---
Papel: worker Rosa | especialista-dados-ts; leia a definição dele e atue como tal.

# A leitura volta a levar segundos com sessões grandes

## Pedido do dono
"ainda há muitas atividades assim, não chamou supervisor, não mostra qual especialista foi chamado" (22/12, 21h01). A resposta a isso entrou no PR 268 e saiu da prévia no mesmo dia: com o banco real, uma leitura passou de 38 s para mais de 5 min, e o painel parou de se atualizar.

## O que os dados mostram (coordenador, 22/12, cópia do banco real)
- `READY_RESULTS` ganhou uma segunda condição de texto, e o SQLite inverteu a ordem da junção: lê todas as chamadas (`SCAN tc`) e, para cada uma, a sessão inteira (`SEARCH tr USING INDEX event_run`). O custo cresce com o quadrado do tamanho da sessão
- `BASH_CALLS` faz a mesma busca pela sessão inteira (11,6 s numa sessão de 8.848 eventos) e roda de novo para cada worker
- Com as três mudanças abaixo, a mesma leitura leva 38,5 s; antes do PR 268 levava 37,9 s

## Behavior
- **B-1** — As duas consultas de `quem-chamou` acham o par de cada linha pelo índice do `ref` (`event_ref`), nunca pelo da sessão (`event_run`), seja qual for o tamanho da sessão [pedido: "não chamou supervisor"]
- **B-2** — Os comandos de uma sessão são lidos no máximo uma vez por leitura, mesmo com muitos workers para ligar [pedido: "não chamou supervisor"]
- **B-3** — Quem chamou cada agente, o papel e o especialista continuam exatamente os mesmos [pedido: "não mostra qual especialista foi chamado"]

## Onde mexer (só `src/server/derive.ts`)
- `READY_RESULTS`: a junção passa a `CROSS JOIN`, que no SQLite fixa a ordem (primeiro o resultado, depois a chamada), e a comparação da sessão na chamada leva um `+` na frente da coluna de `tc` (`+tc.run_id = tr.run_id`), que tira o índice da sessão da escolha
- `BASH_CALLS`: o mesmo `+` na coluna `run_id` do resultado (`+tr.run_id = tc.run_id`); o `LEFT JOIN` fica
- `deriveDispatch`: guarde os comandos já lidos num `Map` por id de sessão, com a consulta preparada uma vez só, e passe a `sessaoDoBot` a função que lê desse mapa, no lugar do `db`

Nenhuma outra consulta muda, nem o esquema do banco. Um comentário curto ao lado de cada uma das duas consultas diz por que a ordem é fixa e o `+` existe: quem vier depois não pode tirá-los sem saber.

## Context
O teste já está no repositório: `tests/unit/quem-chamou-rapido.spec.ts` (QR-1 e QR-2). As regras de ligação estão em `tests/unit/quem-chamou.spec.ts` e `tests/unit/dispatch.spec.ts`, que hoje passam e precisam continuar passando. O painel lê só ids e horas dos comandos, nunca o texto deles.

## Goal
Uma sessão de bot com milhares de comandos não atrasa mais a leitura do painel.

## Mensagens esperadas na base (medidas antes do bind)
- QR-1: `expected 'SEARCH tr USING INDEX event_run (run_…' to contain 'event_ref (ref=?)'`
- QR-2: `milissegundos: expected 14515.79 to be less than 3000`
- `quem-chamou.spec.ts` e `dispatch.spec.ts`: todos passam

## Bordas
- entrada: n/a — nenhuma entrada nova; as consultas leem as mesmas linhas (tests/unit/quem-chamou.spec.ts, eval_1)
- legado: n/a — o banco e as colunas não mudam
- colisao: duas sessões do mesmo bot com comando em curso continuam sem se escolher (tests/unit/quem-chamou.spec.ts, eval_1)
- tempo: 12 mil eventos numa sessão só, em menos de 3 s (tests/unit/quem-chamou-rapido.spec.ts, eval_1)
- falha: sem os dados da Orca, valem só o anúncio e o `aberto_por` (tests/unit/dispatch.spec.ts, eval_1)
- real: o coordenador mede uma leitura inteira numa cópia do banco real antes de levar à prévia (tests/unit/quem-chamou-rapido.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: tipos, o caso da sessão grande e as regras de quem chamou
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/quem-chamou-rapido.spec.ts && npm run typecheck && npx vitest run tests/unit/quem-chamou-rapido.spec.ts tests/unit/quem-chamou.spec.ts tests/unit/dispatch.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "sessão grande lida em segundos, com as mesmas ligações (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 45
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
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
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Rosa | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, os testes

## Open Questions
(none)
