---
id: T-20261222-especialidade-so-nome
title: "Especialidade da lista contém só o identificador"
titulo: "Identidade declarada sem texto do pedido"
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
  - src/server/agentes.ts
  - tests/unit/lista-agentes388.spec.ts
creates_paths: []
source_note: "F18a especialidade-so-nome"
created: 2026-12-27T13:58:46Z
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
accepted_at: 2026-12-27T14:21:51Z
evidence_refs: []

tests:
  paths:
    - tests/unit/lista-agentes388.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-27T14:02:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c591c57a64e30cc6a23a6e71f307ca76a729cce2a40aa47afa1034eecf030d11
accepted_tier: 1
accepted_attempt_id: fd4c6734-851a-4344-9dfa-f7276010482f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c591c57a64e30cc6a23a6e71f307ca76a729cce2a40aa47afa1034eecf030d11
acceptance_record_digest: sha256:bbc83239e8de274fa47594829de295c5f908bbfc0d5f6dc5cbcb0c4c05e49e2a
---
Papel: worker Lia | especialista-dados-ts.

## Pedido do dono
Na lista de agentes, a especialidade é só o identificador. Extraia em `src/server/agentes.ts` o primeiro termo depois de `|` em `linhaPapel`; aceite o termo opcionalmente entre `< >`, removendo pontuação terminal. O identificador é formado só por letras, dígitos, `:`, `_`, `-` e `.`; descarte texto posterior sem tentar usá-lo como parte do identificador. Não emita pedido nem pule termo inválido. Um termo genérico que não identifica ninguém fica ausente com motivo, sem descartar um nome válido. Nome inválido fica ausente sem descartar especialidade válida existente; de e outras preposições no começo não são nome, inclusive `de parte`. Especialidade, modelo e esforço permanecem independentes. Provas E2 continua valendo.

## Goal
Ajustar a extração da especialidade ao identificador inicial válido de `linhaPapel`, descartando o texto posterior, termos genéricos e nomes iniciados por preposição sem apagar campos válidos independentes.

## Context
O único arquivo de produto permitido é `src/server/agentes.ts`. `derive.ts` deve ser somente auditado e relatado, sem alteração. `especialista` e `agentspec` ficam isolados e ausentes, com o motivo no resultado. Evals: tipos e somente `tests/unit/lista-agentes388.spec.ts`; sem navegador no laço. Uma iteração. Na cópia real externa anterior, a janela tinha 3445 linhas, 1997 especialidades, 301 especialidades com espaço (uma de origem Factory) e máximo de 2164. Aplicar a mesma extração ao valor de especialidade vindo do vínculo Factory na projeção de identidade, preservando precedência de fontes e registrando motivos. Não mudar catálogos, ingestão nem derive.

## Behavior
- **B-1** [pedido: "a especialidade é só o identificador"] `linhaPapel` fornece o primeiro termo depois de `|`; aceite-o opcionalmente entre `< >` e retire pontuação terminal.
- **B-2** [pedido: "a especialidade é só o identificador"] O identificador contém somente letras, dígitos, `:`, `_`, `-` e `.`; descarte texto posterior, sem incorporá-lo ao identificador e sem procurar nele um termo substituto. Não emita pedido nem pule termo inválido.
- **B-3** [pedido: "termo genérico que não identifica ninguém"] Termo genérico fica ausente com motivo e não descarta um nome válido.
- **B-4** [pedido: "de e outras preposições no começo não são nome"] Nome começado por preposição portuguesa explícita, inclusive “de parte”, fica ausente; nome inválido não descarta especialidade válida existente.
- **B-5** [pedido: "Provas E2 continua valendo"] Preservar explicitamente Provas E2; especialidade, modelo e esforço permanecem campos independentes.

## Bordas
- entrada: [pedido: "a especialidade é só o identificador"] (eval_1) Primeiro termo pós-`|`, opcionalmente envolto por `< >`, com pontuação terminal retirada e conteúdo limitado aos caracteres permitidos.
- legado: [pedido: "Provas E2 continua valendo"] (eval_1) Preservar Provas E2 e compatibilidade dos campos independentes.
- colisao: [pedido: "não emita pedido nem pule termo inválido"] (eval_1) Termo inválido não gera pedido nem permite aproveitar um termo posterior.
- tempo: [pedido: "Uma iteração"] (eval_1) Uma única execução local funcional reúne os checks de tipos e unitário.
- falha: [pedido: "termo genérico que não identifica ninguém"] (eval_1) Especialidade genérica fica ausente com motivo, preservando nome válido; nome inválido fica ausente, preservando especialidade válida.
- real: [pedido: "Provas E2 continua valendo"] (eval_1) A prova externa já constatou, na mesma janela, 3445 linhas, 1997 especialidades, 301 com espaço (uma de origem Factory) e máximo 2164; aplicar a extração também à especialidade do vínculo Factory na projeção de identidade, preservando precedência de fontes e motivos.

## eval_1
Uma prova local funcional única, sem navegador: `npx tsc --noEmit && npx vitest run tests/unit/lista-agentes388.spec.ts`. A prova real externa anterior na cópia SQLite encontrou 3445 linhas, 1997 especialidades, 301 com espaço (uma de origem Factory) e máximo 2164; aplicar a mesma extração ao valor de especialidade vindo do vínculo Factory na projeção de identidade, preservando precedência de fontes e registrando motivos.

## Success Criteria
```bash
eval_1() {
  npx tsc --noEmit && npx vitest run tests/unit/lista-agentes388.spec.ts
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Verificação de tipos e teste unitário especificado em uma execução local"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/server/agentes.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Lia | especialista-dados-ts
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
