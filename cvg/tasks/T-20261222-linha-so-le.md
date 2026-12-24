---
id: T-20261222-linha-so-le
title: "As contas do painel não caem quando a leitura grava"
titulo: "Contas que não caem"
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
  - src/server/respostas-worker.ts
creates_paths:
  - tests/integration/linha-so-le.spec.ts
source_note: "F18a linha-so-le"
created: 2026-12-24T01:55:06Z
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
accepted_at: 2026-12-24T02:18:00Z
evidence_refs: []

tests:
  paths:
    - tests/integration/linha-so-le.spec.ts
signed_off: true
signed_off_by: supervisor:Júlia
signed_off_at: 2026-12-24T02:00:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e31dd0044ae10cf9b1ae6ff30fc6e1126331953572a464e47c551f9f2fbe8adf
accepted_tier: 1
accepted_attempt_id: fc1d0c4e-64ff-4cae-a1c2-590afb4e3dc9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e31dd0044ae10cf9b1ae6ff30fc6e1126331953572a464e47c551f9f2fbe8adf
acceptance_record_digest: sha256:3401dd2d0d59e69cad2bc4db814641c02ce6c52ed18549d3bc9a3a4d8e131939
---
Papel: worker Ivo | especialista-dados-ts.

# As contas do painel não caem quando a leitura grava

## Pedido do dono
"esse problema de Dados desatualizados está acontecendo toda hora" (23/12)

A linha à parte das contas pesadas abre o banco para gravar (roda o esquema e `PRAGMA user_version`). Se a leitura das fontes está no meio de uma gravação de mais de 5 s (`busy_timeout`), a abertura falha, a linha morre ("linha das contas pesadas falhou; a conta segue na linha de sempre") e a conta vai para a linha do site, que para de responder por segundos. Acontece logo depois de ligar, quando as duas linhas abrem enquanto a primeira leitura grava.

## Behavior
- **B-1** — Com uma gravação em curso no banco, cada linha à parte abre, faz a sua conta e responde 200 na hora, sem cair [pedido: "esse problema de Dados desatualizados está acontecendo toda hora"]
- **B-2** — A linha só lê, e continua enxergando o que for gravado depois. O `runtime()` do site segue abrindo com escrita, porque é ele que cria e migra o banco [pedido: "esse problema de Dados desatualizados está acontecendo toda hora"]

## Onde mexer
Só `src/server/respostas-worker.ts`, uma linha:
```ts
aquiMesmo(openDb(dbPath, { readOnly: true }));
```

## Armadilhas
- Não mude `db.ts`, `runtime.ts`, `ingest-worker.ts`, esquema nem dado: o site e o vigia continuam gravando.
- Nenhuma das nove rotas da linha grava. Se alguma passar a gravar, ela não pode entrar na linha.
- `npm run build` regrava `next-env.d.ts`: não leve essa mudança no commit.

## Context
O teste já está no repositório: `tests/integration/linha-so-le.spec.ts`, contra o servidor compilado. Ele segura `BEGIN IMMEDIATE` por fora e pede uma conta de cada linha (`/api/finops?period=mes` e `/api/desempenho?periodo=mes`). Medido em 23/12 num banco inventado, com a gravação segura: abrir para gravar falha com "database is locked" em 5 s; abrir só para ler passa na hora.

## Goal
Uma gravação demorada da leitura não derruba a linha das contas pesadas nem trava o site.

## Mensagens esperadas na base (previstas sobre `origin/painel-v1` 6efaf5fa, ainda não medidas com o servidor)
- Vermelho em "a linha caiu com a gravação segura".
- Com a mudança: 1 teste verde.

## Bordas
- entrada: nenhum parâmetro novo; só a abertura do banco muda (eval_1)
- legado: banco de versão anterior é migrado pelo site antes de a linha abrir; a linha não migra (eval_1)
- colisao: gravação em curso na hora de abrir a linha (B-1, eval_1)
- tempo: gravação mais longa que o `busy_timeout`; quem só lê não espera por ela (B-1, eval_1)
- falha: se a linha cair por outro motivo, a conta segue na linha do site, como hoje; nada muda ali (eval_1)
- real: servidor compilado, banco em arquivo, gravação segura por outra conexão (B-1 e B-2, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, compila e o teste contra o servidor
eval_1() {
  cd "$(git rev-parse --show-toplevel)" &&
    npm run typecheck &&
    npm run build &&
    npx vitest run tests/integration/linha-so-le.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "com a gravação segura as contas pesadas respondem sem a linha cair; solta, o servidor segue lendo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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

## Papéis
- supervisor: Júlia | agentspec:architect:genai-architect
- worker: Ivo | especialista-dados-ts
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
