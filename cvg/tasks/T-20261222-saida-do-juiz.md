---
id: T-20261222-saida-do-juiz
title: "Saída do juiz: entrada e saída das chamadas do Codex"
titulo: "Saída do juiz"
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
  - src/server/spans.ts
  - tests/unit/spans-io.spec.ts
  - tests/unit/span-io-codex.spec.ts
creates_paths: []
source_note: "F15b saida-do-juiz"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T15:11:20Z
evidence_refs: []

tests:
  paths:
    - tests/unit/span-io-codex.spec.ts
    - tests/unit/spans-io.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T15:07:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:87587bb821fee8293102d80195d95df536c99e08b23f15d0069a247532b4fd3f
accepted_tier: 1
accepted_attempt_id: aee5bcac-4cc3-408d-b9f6-46d749d3e5cf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:87587bb821fee8293102d80195d95df536c99e08b23f15d0069a247532b4fd3f
acceptance_record_digest: sha256:6f82784a9f1df6db118bf651b7ee69b2c782fc5cd79465686ce1a7dd4122a031
---
Papel: worker Fio | claude-best-practices-specialist; leia a definição dela e atue como tal.

# Saída do juiz: ligar as chamadas do Codex à entrada e à saída

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — Em `spanIo` (`src/server/spans.ts`), a chamada ao modelo de uma execução do Codex (o juiz) deixa de ser sempre `semLigacao` e passa a receber entrada e saída pelo instante, como a do Claude, com a janela virada: no Codex o registro de uso vem **depois** da resposta, então a chamada `i` pega os eventos em `(instante da chamada anterior, instante de i]` (a primeira vai desde o começo): a Entrada é o que for `context`, `tool_result` ou mensagem `user`, e a Saída é o que for `tool_call` ou mensagem `assistant`/`thinking`, ambos em ordem cronológica e com o texto literal de sempre. O Claude continua com a janela `[anterior, i)` para a Entrada e `[i, próxima)` para a Saída, sem mudar [pedido: "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes"]
- **B-2** — `semLigacao: true` continua nos casos sem prova: instante da chamada nulo, ou o mesmo instante em mais de uma chamada da execução, e fonte que não seja Claude nem Codex. Janela sem mensagem dá lista vazia, nunca texto inventado [pedido: "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes"]

## Context
Na prévia, 48 traces de juiz do Codex mostram as chamadas ao modelo "sem ligação", embora o arquivo de origem tenha a resposta. `tests/unit/span-io-codex.spec.ts` (SJ-1 a SJ-4) e `tests/unit/spans-io.spec.ts` SIO-7 (migrado: o Codex agora acha a Entrada) falham na base. `spanDetail` (outra função) não muda.

## Goal
O trace do juiz mostra a Entrada e a Saída de cada chamada ao modelo.

## Mensagens esperadas na base (medidas antes do bind)
- `span-io-codex.spec.ts` SJ-1, SJ-2 e SJ-4 falham com `AssertionError: expected true to be undefined` e `expected [] to deeply equal [ 'Pedido do juiz sintético' ]`; `spans-io.spec.ts` SIO-7 falha com `expected [ [], [], true ] to deeply equal [ [ 'pedido do codex sintetico' ], [], undefined ]`

## Rótulos
- o aviso "Sem ligação com a conversa registrada…" só aparece nos casos sem prova (B-2)

## Bordas
- entrada: execução sem chamada, sem mensagem na janela e chamadas no mesmo instante (span-io-codex.spec.ts SJ-3, SJ-4)
- legado: Claude não muda (spans-io.spec.ts SIO-1..6, 8; span-detail-run.spec.ts)
- colisao: n/a — função de leitura
- tempo: instante nulo ou repetido segue sem ligação (span-io-codex.spec.ts SJ-3)
- falha: n/a — sem I/O novo
- real: n/a — fixtures sintéticas; a prévia confere em contagem quantos traces de juiz mostram Saída depois do merge

## Success Criteria

```bash
# eval_1: ligação do Codex e legado do Claude
eval_1() { cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/span-io-codex.spec.ts tests/unit/spans-io.spec.ts tests/unit/span-detail-run.spec.ts tests/unit/static.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "ligação do Codex pelo instante e legado do Claude, só unidade e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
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

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
