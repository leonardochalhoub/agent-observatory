---
id: T-20261222-desempenho-linha-alheia
title: "Desempenho não chama de ilegível a lição dos especialistas"
titulo: "Linha de outro módulo"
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
  - src/server/desempenho.ts
creates_paths:
  - tests/unit/desempenho-linha-alheia.spec.ts
source_note: "F18a desempenho-linha-alheia"
created: 2026-12-24T03:51:51Z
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
accepted_at: 2026-12-24T03:56:09Z
evidence_refs: []

tests:
  paths:
    - tests/unit/desempenho-linha-alheia.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T03:52:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fb01fe78605c05572073d0389a1d21ccd5d6de53041a775a31fe7262a105be9e
accepted_tier: 1
accepted_attempt_id: ee22bd70-05be-49a0-afea-bce0814d7cd2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fb01fe78605c05572073d0389a1d21ccd5d6de53041a775a31fe7262a105be9e
acceptance_record_digest: sha256:15b910a164dd205478b6e5af9714b85083264403b5e82989cdf34f28cf801b90
---
Papel: worker Davi | especialista-dados-ts.

# Desempenho não chama de ilegível a lição dos especialistas

## Pedido do dono
"A factory precisa internalizar isso" (23/12, 18h33). "vamos analisar todas as tarefas e as causas das demoras".

## Behavior
- **B-1** — Linha inteira (objeto JSON com `fato` em texto) de um tipo que esta aba não usa é pulada em `lerFatos`: não vira fato e não conta em `ilegiveis`. Os tipos da aba são seis: `estimativa`, `revisao`, `assume`, `causa`, `licao`, `sem-licao` [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-2** — Continua contada como ilegível a linha quebrada, a que não é objeto, a sem `fato` em texto, e a de um dos seis tipos sem `tarefa` numérica ou sem `hora` válida [pedido: "A factory precisa internalizar isso"]

## Context
O `desempenho.jsonl` é da Factory inteira. Desde 24/12 outro módulo grava nele o seu próprio fato, `licao_especialista`, com o id da tarefa em texto. `lerFatos` só aceita `tarefa` numérica e conta o resto como ilegível, e a página mostra "Linhas do registro de estimativas que não puderam ser lidas". A linha está inteira; só não é desta aba.

## Onde mexer
- `src/server/desempenho.ts`: `lerFatos`, com a lista `FATOS_DA_ABA` logo acima dela. Nada mais.

## Não faça nesta folha
- mudar a resposta, os avisos ou o texto da tela
- criar arquivo além do teste novo
- tocar em `src/server/desempenho.ts` fora de `lerFatos` e da lista

## Goal
A página Desempenho não mostra "linha ilegível" por causa de linhas de outro módulo, e continua avisando das linhas que de fato estão quebradas.

## Rótulos
Nenhum texto novo.

## Bordas
- entrada: linha quebrada, `[1]` e linha sem `fato` em texto continuam ilegíveis (`tests/unit/desempenho-linha-alheia.spec.ts`, DL-2; `eval_1`)
- legado: estimativa boa continua sendo lida igual (`tests/unit/desempenho-linha-alheia.spec.ts`, DL-1; `eval_1`)
- colisao: a linha de outro módulo com `tarefa` em texto não conta como ilegível (`tests/unit/desempenho-linha-alheia.spec.ts`, DL-1; `eval_1`)
- tempo: a linha de um dos seis tipos sem `tarefa` numérica segue ilegível (`tests/unit/desempenho-linha-alheia.spec.ts`, DL-2; `eval_1`)
- falha: `{"fato":"causa"}` segue ilegível e conta no aviso (`tests/unit/desempenho-linha-alheia.spec.ts`, DL-2; `eval_1`)
- real: o aviso `linha-ilegivel` some quando só há linhas de outro módulo (`tests/unit/desempenho-linha-alheia.spec.ts`, DL-1; `eval_1`)

## Mensagens esperadas na base
- DL-1 falha com `expected 1 to be +0` (conta uma linha de outro módulo como ilegível).
- DL-2 falha com `expected 5 to be 4`.

## Success Criteria

```bash
# eval_1: a regra nova, os casos de unidade e os vizinhos da aba
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/desempenho-linha-alheia.spec.ts && npm run typecheck && npx vitest run tests/unit/desempenho-linha-alheia.spec.ts tests/unit/desempenho.spec.ts tests/unit/desempenho-rota.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a linha de outro módulo é pulada; as ruins seguem contadas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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
  timeout_minutes: 20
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

## Não faça nesta folha
- contar a linha alheia como ilegível para "ser seguro"; mudar a resposta ou o texto da tela; editar os testes
- tocar em `src/server/*` (menos `lerFatos` e `FATOS_DA_ABA` em `desempenho.ts`), os testes existentes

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
