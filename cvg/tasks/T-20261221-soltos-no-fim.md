---
id: T-20261221-soltos-no-fim
title: "Os workers soltos de antes do registro de nascimento saem do topo e vão para o fim da lista, num grupo só"
titulo: "Soltos de antes do registro vão para o fim da lista"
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
  - src/server/metrics.ts
  - src/components/Runs.tsx
creates_paths:
  - tests/unit/soltos-no-fim.spec.ts
  - tests/e2e/soltos-no-fim.spec.ts
source_note: "F11 ajuste do coordenador na folha 2: soltos pré-registro num grupo recolhido no fim; solto novo segue no topo"
created: 2026-12-21T14:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T19:56:45Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T20:20:38Z
evidence_refs: []

tests:
  paths:
    - tests/unit/soltos-no-fim.spec.ts
    - tests/e2e/soltos-no-fim.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:0f3fd2f064bdbe6f26e3df4e16b5b16700d62fbbd6ec354c0d798992823746eb
accepted_tier: 1
accepted_attempt_id: 0178f96d-79c1-441f-936e-3daa2000db62
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0f3fd2f064bdbe6f26e3df4e16b5b16700d62fbbd6ec354c0d798992823746eb
acceptance_record_digest: sha256:a0bb3c184c26e1bcbf177e699d9a2ee3fce0e694320145907793d44c4cfda599
---

Papel: worker Ivo | agentspec:python:python-developer; leia a definição dela e atue como tal.

# Soltos de antes do registro vão para o fim da lista

## Pedido do dono
o dono vê os grupos de workers soltos no topo da lista de Execuções e lê como agentes sem supervisor; os de antes do registro de nascimento saem do topo e vão para o fim, num grupo só, recolhido; um solto nascido depois do registro continua no topo, como alarme

## Behavior
- **B-1** — `listRuns` (página) separa os soltos pelo motivo: os de motivo "lançado por script, antes do registro de nascimento" vão para `antigos` (grupos por projeto e dia, como os de `grupos`); os demais ficam em `grupos`. Nenhuma execução some: `grupos` e `antigos` juntos têm os mesmos soltos de antes; `count`, `all` e os totais não mudam; a busca vale para os dois [pedido: "saem do topo e vão para o fim"]
- **B-2** — Na lista de Execuções, `grupos` segue no topo (alarme); `antigos`, quando existe, vira um só `<details data-testid="run-grupo-antigos">` no fim da lista, recolhido, com `run-grupo-antigos-titulo` "Antes do registro de nascimento (21/12): N workers sem supervisor conhecido" e, dentro, os grupos por dia como hoje (`run-grupo`) [pedido: "vão para o fim, num grupo só, recolhido"]
- **B-3** — Sem `antigos` na resposta (API antiga ou lista sem soltos), a lista e os testes e2e antigos dos soltos seguem como estavam [pedido: "continua no topo, como alarme"]

## Context
`listRuns` com página (metrics.ts, perto de `const soltos`) monta `grupos` a partir da meta `soltos` (id da execução → motivo); o texto do motivo anterior ao registro é o de `tests/unit/soltos-explicados.spec.ts`. `Runs.tsx` renderiza `grupos` antes da lista. O teste unitário antigo `soltos-explicados.spec.ts` (primeiro teste) esperava os 3 soltos no mesmo `grupos`; ele é migrado no spec: passa a esperar só o `c` em `grupos` e os outros dois em `antigos`.

## Goal
O topo da lista de Execuções só alerta o que é novo; o passado sem pai fica no fim, recolhido.

## Mensagens esperadas na base (medidas antes do bind)
- `soltos-no-fim` SF-1: `a página traz antigos: expected undefined to be defined`; SF-2: `expected [ 'a', 'b', 'c' ] to deeply equal ...` não chega a falhar antes do `toBeDefined`; SF-3 e SF-4 (e2e): `run-grupo-antigos` não existe (`element(s) not found`).
- Migrado antes do bind: `soltos-explicados.spec.ts` (1º teste) falha na base com `expected [ 'a', 'b', 'c' ] to deeply equal [ 'c' ]`; nenhuma asserção de dado saiu.

## Rótulos
- nenhum rótulo existente muda

## Bordas
- entrada: lista sem soltos e lista só com soltos novos (tests/unit/soltos-no-fim.spec.ts, eval_1)
- legado: resposta sem `antigos` mantém a tela como era (tests/e2e/soltos-grupo.spec.ts, eval_2)
- colisao: n/a — a separação é por motivo, sem empate
- tempo: n/a — texto fixo do registro de 21/12
- falha: n/a — só reorganiza grupos já calculados
- real: n/a — conferido pelo supervisor na prévia contando os soltos antes e depois

## Success Criteria

```bash
# eval_1: separação no servidor
eval_1() {
  test -f tests/unit/soltos-no-fim.spec.ts && npx vitest run tests/unit/soltos-no-fim.spec.ts tests/unit/soltos-explicados.spec.ts
}
# eval_2: tela do grupo no fim e a dos soltos de antes (a base já cumpre a de antes)
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/soltos-no-fim.spec.ts && npm run build >/dev/null 2>&1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/soltos-no-fim.spec.ts tests/e2e/soltos-grupo.spec.ts; }
# eval_3: tipos
eval_3() { npm run typecheck; }
eval_1 && eval_2 && eval_3
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "antigos separados dos novos, sem perder nenhum"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "grupo dos antigos no fim, recolhido; soltos antigos de tela seguem"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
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
eval_2
eval_3
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Ivo | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/soltos-no-fim.spec.ts`, `tests/e2e/soltos-no-fim.spec.ts`, `soltos-explicados.spec.ts` ou `soltos-grupo.spec.ts`
- mudar `all`, `count`, custo ou tokens; apagar ou esconder worker

## Do-Not-Touch
- `src/server/derive.ts`, `src/server/ingest.ts`, os testes e2e antigos

## Open Questions
(none)
