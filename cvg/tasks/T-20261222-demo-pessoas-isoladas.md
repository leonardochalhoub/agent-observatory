---
id: T-20261222-demo-pessoas-isoladas
title: "Isola Pessoas na demonstração"
titulo: "Pastas da amostra nos três guias"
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
  - README.md
  - README.es.md
  - README.pt-BR.md
creates_paths: []
source_note: "F18a demo-pessoas-isoladas"
created: 2026-12-26T21:20:09Z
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
accepted_at: 2026-12-26T21:28:18Z
evidence_refs: []

tests:
  na: "prova textual no eval_1 da folha"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:22:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1b7445769f821add6828063917d5263d504462fe47f09a76c0707e230fd3e3f3
accepted_tier: 1
accepted_attempt_id: 994b060b-6d0b-4be8-953b-1fe31809309b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1b7445769f821add6828063917d5263d504462fe47f09a76c0707e230fd3e3f3
acceptance_record_digest: sha256:8c9858d9e5d3197842c08b42824244565bedbf817f0801977e539219cda0beea
---
Papel: worker Otto | especialista-dados-ts.

## Pedido do dono

> os defeitos confirmados foram corrigidos

## Context

A demonstração nos três README isola registros e banco, mas as instruções deixam sem definição a pasta usada pelo cadastro de Pessoas.

## Goal

Executar a demonstração com pasta de Pessoas própria da amostra.

## Behavior

- **B-1** — O exemplo de demonstração nos três idiomas inclui OBS_AGILE com uma pasta sob o diretório da amostra no comando de ingestão. O texto manda repetir OBS_AGILE junto de OBS_CONFIG e OBS_DB ao iniciar o painel. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — O exemplo padrão de instalação mantém as instruções existentes. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas

- entrada: comandos de demonstração nos três idiomas. (eval_1)
- legado: instrução normal segue separada da demonstração. (eval_1)
- colisao: cadastro da demonstração usa o diretório dedicado da amostra. (eval_1)
- tempo: n/a — verificação textual local sem serviços.
- falha: a prova acusa ausência da variável tanto no comando quanto nas instruções de início. (eval_1)
- real: n/a — somente texto e caminhos de exemplo.

## Success Criteria

```bash
eval_1() {
  local doc
  for doc in README.md README.es.md README.pt-BR.md; do
    grep -Eq '^OBS_CONFIG=/tmp/loja-aurora/observatory.json OBS_DB=/tmp/loja-aurora/obs.db OBS_AGILE=/tmp/loja-aurora/agile npm run ingest$' "$doc" ||
      { echo "$doc: falta OBS_AGILE no comando de demonstração"; return 1; }
    grep -Eq 'OBS_CONFIG.*OBS_DB.*OBS_AGILE|OBS_AGILE.*OBS_CONFIG.*OBS_DB' <(grep -Fv 'npm run ingest' "$doc") ||
      { echo "$doc: falta repetir OBS_AGILE ao iniciar"; return 1; }
    grep -Fx 'npm run start' "$doc" || return 1
  done
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Isolamento da demonstração nos três guias
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 5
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
