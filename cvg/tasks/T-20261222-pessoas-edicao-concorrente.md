---
id: T-20261222-pessoas-edicao-concorrente
title: "Preserva a edição mais recente de Pessoas"
titulo: "Recusa a edição obsoleta sem perder o rascunho"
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
  - src/app/api/agile/pessoas/route.ts
  - src/components/Pessoas.tsx
creates_paths: []
source_note: "F18a pessoas-edicao-concorrente"
created: 2026-12-26T21:56:03Z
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
accepted_at: 2026-12-26T22:06:55Z
evidence_refs: []

tests:
  na: "provas do supervisor já commitadas antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:59:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dbcdac7f7fdcb8b429e7a360d3bbdfb219ee6c8eacb83dcd0196fad5e2908e1e
accepted_tier: 1
accepted_attempt_id: 1dfa5193-f242-42d4-8152-cd92e76e66dc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dbcdac7f7fdcb8b429e7a360d3bbdfb219ee6c8eacb83dcd0196fad5e2908e1e
acceptance_record_digest: sha256:370af8c3dcbdfe7c38bace3b919e871264edca08d145f3d52b115c8bf093e872
---
Papel: worker Ana | especialista-dados-ts.

## Pedido do dono

> os defeitos confirmados foram corrigidos

Impedir que uma edição aberta antes de outra gravação sobrescreva o cadastro mais recente.

## Context

A ação mudar envia todos os campos, mesmo os que ficaram sem edição. A rota relê o cadastro e hoje substitui esses campos sem comparar com os valores da abertura. O teste de unidade usa dois envios com a mesma cópia inicial em um cadastro fictício.

## Goal

Preservar a gravação mais recente e o rascunho de uma edição concorrente.

## Behavior

- **B-1** — Ao abrir a edição, a tela guarda nome, papel e contato daquele cadastro. Envia os três no campo esperado do POST mudar. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — A rota valida esperado quando fornecido e compara com a pessoa relida antes de gravar, sem await entre leitura, comparação e gravação. Em conflito, devolve 409 com motivo conflito-edicao, sem mudar bytes nem publicar aviso. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-3** — Em conflito, o diálogo fica aberto com os campos digitados e o aviso de falha já traduzido. Uma edição com esperado atual e clientes antigos sem esse campo continuam aceitos. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas

- entrada: esperado inválido recebe 400 pelo mesmo validador dos três campos. (eval_1)
- legado: mudar sem esperado mantém o contrato atual. (eval_1)
- colisao: dois envios usam a mesma cópia inicial, o segundo recebe conflito. (eval_1)
- tempo: compare com o cadastro relido na mesma operação síncrona. (eval_1)
- falha: após 409 o formulário mantém os campos e o aviso. (eval_2)
- real: PT-1 e PT-CONFLITO executam o aplicativo com pasta temporária. (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/pessoas-e-subtarefas.spec.ts --maxWorkers=2 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/pessoas-tela.spec.ts -g 'PT-1 |PT-CONFLITO' --workers=1 2>&1 | tail -40
}
```

Do-Not-Touch

Preserve as operações de criação e apagar, o formato do cadastro e os registros do usuário.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Rota de cadastro com armazenamento isolado
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Prova de tela e guardas diretamente ligados ao comportamento
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 480
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Ana | especialista-dados-ts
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
