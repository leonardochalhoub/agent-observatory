---
id: T-20261222-epico-edicao-pendente-c2
title: "Novo épico protege edição durante a gravação"
titulo: "Preserva a entrada no diálogo de épico"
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
  - src/components/NovoEpico.tsx
creates_paths: []
source_note: "F18a epico-edicao-pendente"
created: 2026-12-26T21:09:37Z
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
accepted_at: 2026-12-26T21:40:42Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:28:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8521da9d847443004236bfca52f9d7ad45c07d1ef692f9d78de4a17df29b8b90
accepted_tier: 1
accepted_attempt_id: 26eaa7ed-0516-4b3e-91f1-152729523de4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8521da9d847443004236bfca52f9d7ad45c07d1ef692f9d78de4a17df29b8b90
acceptance_record_digest: sha256:e5fa98c84bbc727fb32078ac4da151a31e4d9fc8b97925dbf22966712c14d419
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
O teste AM-10 reproduziu o fechamento do diálogo com texto digitado enquanto a primeira criação estava em andamento. A prova suspende a resposta de um POST da fixture fictícia.

## Ciclo anterior

- causa: O eval de navegador exportava um caminho com 042 literal e Chromium não encontrava a biblioteca
- correcao: Corrigir a string do ambiente e recuperar o patch do primeiro laço
- skill: factory-licoes

## Goal
O diálogo de novo épico protege o texto durante a gravação.

## Behavior
- **B-1** — Durante a gravação, nome e objetivo ficam disponíveis para leitura. Se também continuarem editáveis, texto posterior permanece após a confirmação da primeira gravação. Se ficarem bloqueados, permanecem acessíveis até a conclusão. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — O primeiro POST conserva nome, objetivo e factory capturados no envio e grava uma vez. A recuperação de falha conserva a ação e os campos do diálogo. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas
- entrada: nome e objetivo válidos e fictícios em um único POST (eval_2).
- legado: diálogo e foco seguem o fluxo já aceito de criação (eval_2).
- colisao: não perder texto digitado depois de começar uma ação diferente (eval_2).
- tempo: aguardar o começo do POST, editar se permitido, liberar resposta (eval_2).
- falha: resposta 500 mantém conteúdo e permite tentar novamente (eval_2).
- real: n/a — o teste intercepta a gravação e usa apenas dados fictícios.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx tsc --noEmit 2>&1 | tail -40
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-muda-arvore.spec.ts -g 'AM-10 \(A-4, gravação|AM-6b' --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos da aplicação
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: Edição de épico durante a gravação e recuperação de erro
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
  timeout_minutes: 15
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
- worker: Eva | especialista-telas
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
