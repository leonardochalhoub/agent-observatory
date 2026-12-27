---
id: T-20261222-cache-por-banco
title: "Separa o cache por banco"
titulo: "Separa o cache por banco"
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
  - src/server/respostas-arquivo.ts
  - tests/unit/prontas-arquivo.spec.ts
creates_paths: []
source_note: "F18a cache-por-banco"
created: 2026-12-26T20:22:50Z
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
accepted_at: 2026-12-26T20:35:59Z
evidence_refs: []

tests:
  paths:
    - tests/unit/prontas-arquivo.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T20:25:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:374b8a0eea7c2570e45c1d9149e4fea46e34357c3e50f987a7210cdc15d01f1d
accepted_tier: 1
accepted_attempt_id: 857c95ba-90e7-466e-a77d-e5cd6a62a250
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:374b8a0eea7c2570e45c1d9149e4fea46e34357c3e50f987a7210cdc15d01f1d
acceptance_record_digest: sha256:47950e8f3da391b6ead8494c033aa52c654a8e97c8838041d298ce56877493e6
---
Papel: worker Otto | especialista-dados-ts.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
Prova unitária benigna da revisão do SHA da suíte.

## Goal
Cada banco tem seu próprio cache de respostas prontas.

## Behavior
- **B-1** — Dois bancos temporários distintos no mesmo diretório têm caminhos de cache distintos, para não compartilhar respostas prontas entre bases. [pedido: "os defeitos confirmados foram corrigidos"]

## Evidência
`caminhoDoArquivo` retorna o mesmo `respostas-prontas.json` para bancos diferentes no mesmo diretório. O teste existente documenta o nome fixo e não testa a separação funcional por base.

## Prova
O patch acrescenta caso a `tests/unit/prontas-arquivo.spec.ts` usando apenas nomes fictícios `aurora-a.db` e `aurora-b.db` no diretório temporário já criado pela fixture; compara os caminhos da API interna. Na base, `PA-P0` falha em `not.toBe`: ambos os caminhos são `respostas-prontas.json` no mesmo diretório.

## Bordas
- entrada: dois nomes inventados dentro do diretório temporário do teste. (eval_1)
- legado: versão, idade, formato e gravação existentes continuam cobertos pelos casos anteriores. (eval_1)
- colisao: bancos diferentes no mesmo diretório devem ser distintos; mesmo banco mantém caminho estável. (eval_1)
- tempo: sem relógio real ou espera; a prova é comparação síncrona de caminhos. (eval_1)
- falha: igualdade dos caminhos reprova a expectativa de isolamento. (eval_1)
- real: n/a — a prova inspeciona apenas objetos sintéticos em memória.

## Implementação permitida
- `src/server/respostas-arquivo.ts`. Preserve o nome histórico do cache para obs.db, o formato e a validade do cache. Não apague ou mova arquivos existentes. Bancos alternativos usam nome estável próprio no diretório do banco.
- O teste da folha já está commitado e deve permanecer intacto.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npx vitest run --maxWorkers=1 tests/unit/prontas-arquivo.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Prova unitária sintética focal do contrato
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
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
eval_1
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Otto | especialista-dados-ts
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
