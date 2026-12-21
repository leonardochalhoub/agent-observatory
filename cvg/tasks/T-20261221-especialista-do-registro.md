---
id: T-20261221-especialista-do-registro
title: "O executor mostra o especialista que o registro de nascimento e o runs.jsonl já sabem"
titulo: "O executor mostra o especialista que o registro já sabe"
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
  - src/lib/papel.ts
  - src/server/papel.ts
  - src/server/derive.ts
  - tests/unit/especialista-do-registro.spec.ts
creates_paths: []
source_note: "F10b: 226 de 501 executores e 636 de 858 juízes mostram especialista não declarado, e o registro já sabe parte deles"
created: 2026-12-21T12:18:39Z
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
signed_off_at: 2026-12-21T12:19:56Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T12:26:45Z
evidence_refs: []


tests:
  paths:
    - tests/unit/especialista-do-registro.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:d4459f970673f59d5f9082226a0101a7984b131b2ca37619dd5c9c145f063a5f
accepted_tier: 1
accepted_attempt_id: 2ff0ea89-2466-41c3-83ff-dcbc69da8e62
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d4459f970673f59d5f9082226a0101a7984b131b2ca37619dd5c9c145f063a5f
acceptance_record_digest: sha256:a7ba57d62cf65e3e62a8f106c6e0a3dc7ab1540a654b1ec1ab5d1f488f7cc25c
---

Papel: worker Eva | agentspec:python:python-developer; leia a definição dela e atue como tal.

# O executor mostra o especialista que o registro já sabe

## Pedido do dono
nenhum agente fica sem nome e sem papel; do jeito que está é linguagem de máquina, não dá pra entender o que é cada execução; se for preciso que outras fontes ajustem seus textos, use a /fabrica, monte spec e faça atualização global

## Behavior
- **B-1** — Executor `cvg-wt-*` sem outra fonte de especialista recebe o `especialista` da linha de papel `executor` do registro de nascimento da pasta dele (`nascimentos`), como fonte `5` [pedido: "nenhum agente fica sem nome e sem papel"]
- **B-2** — O mesmo vale para o `especialista` de `executores[]` do `runs.jsonl`, casado pela `sessao` (id da execução) ou, sem sessão, pela pasta única [pedido: "faça atualização global"]
- **B-3** — Dois valores diferentes para a mesma execução, valor vazio ou sem fonte: o especialista segue nulo; nenhum valor é inventado [pedido: "nenhum agente fica sem nome e sem papel"]
- **B-4** — A fonte `5` entra depois das fontes 1 a 4 e antes de "não declarado"; a janela "ver a fonte" tem o texto dela; o catálogo sai do nome como nas outras fontes; sessão que não é executor `cvg-wt-*` não recebe valor do nascimento [pedido: "não dá pra entender o que é cada execução"]

## Context
`lerNascimentos` (derive.ts) ganha `especialista`; `derive()` monta um mapa execução → especialista (nascimento por pasta `cvg-wt-*`, `executores` do evento `registro` por sessão ou pasta única) e passa a `deriveAgentes(db, registrados)`; `candidatos` (src/lib/papel.ts) põe o valor em `especialista["5"]`. Juiz e modelo: as linhas de papel `juiz` entram pela mesma regra quando têm `especialista` e a pasta da execução; modelo fica como está (a execução já o traz do transcript).

## Goal
Os executores das rodadas recentes mostram o especialista que o registro já declara, sem "não declarado" onde há registro.

## Mensagens esperadas na base (medidas antes do bind)
- `especialista-do-registro` teste 1: `AssertionError: expected { especialista: null, …(2) } to deeply equal { …(3) }` (a fonte 5 não existe). Teste 2 é guarda (já passa).

## Bordas
- entrada: especialista vazio ou só espaços (tests/unit/especialista-do-registro.spec.ts, eval_1)
- legado: nascimentos ausente ou linha quebrada não derruba a derivação (especialista-do-registro.spec.ts, eval_1; ligar-por-nascimento.spec.ts, eval_2)
- colisao: dois valores para a mesma pasta não escolhem (especialista-do-registro.spec.ts, eval_1)
- tempo: n/a — a derivação lê o registro inteiro a cada ingestão
- falha: n/a — sem fonte o valor segue nulo (especialista-do-registro.spec.ts, eval_1)
- real: n/a — conferido pelo supervisor na prévia, contando "não declarado" antes e depois

## Success Criteria

```bash
# eval_1: especialista do registro
eval_1() {
  test -f tests/unit/especialista-do-registro.spec.ts && npx vitest run tests/unit/especialista-do-registro.spec.ts
}
# eval_2: guarda do papel, do especialista e do nascimento (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/papel.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/papel-estrutural-r.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/ligar-por-nascimento.spec.ts tests/unit/ligar-executores.spec.ts tests/unit/soltos-explicados.spec.ts tests/unit/projeto-e-papel.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o executor leva o especialista do nascimento ou do runs.jsonl; sem fonte ou em dúvida, nulo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "guarda: papel, especialista e nascimento seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 30
  - id: eval_3
    description: "tipos fecham"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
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
- worker: Eva | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter papel.ts (lib e server) e derive.ts; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar `tests/unit/especialista-do-registro.spec.ts` ou os testes de papel e de nascimento já existentes
- inventar especialista de texto livre, de nome de pasta ou de papel
- mudar a ligação dos executores (arestas), a prioridade das fontes 1 a 4, custos ou ids

## Do-Not-Touch
- `src/server/ingest.ts`, `src/server/metrics.ts`, os testes e2e antigos

## Open Questions
(none)
