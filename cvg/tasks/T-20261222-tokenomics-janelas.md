---
id: T-20261222-tokenomics-janelas
title: "Tokenomics: a consulta das janelas de comando usa o índice de ref"
titulo: "Tokenomics: janelas de comando rápidas"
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
  - src/server/tokenomics.ts
creates_paths:
  - tests/unit/tokenomics-janelas-plano.spec.ts
source_note: "F18a tokenomics-janelas"
created: 2026-12-25T00:34:12Z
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
accepted_at: 2026-12-25T00:38:21Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-janelas-plano.spec.ts
signed_off: true
signed_off_by: supervisor:Íris
signed_off_at: 2026-12-25T00:35:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:37775f5537bfb3ea01692f22b5bf882ed0b95399d929c67a29beda5922ea854f
accepted_tier: 1
accepted_attempt_id: 8a37ef52-a960-436a-bead-d9eb6a4921e9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:37775f5537bfb3ea01692f22b5bf882ed0b95399d929c67a29beda5922ea854f
acceptance_record_digest: sha256:1f23a1af2d413fa571dc01776af00c4480fa75de47418fedd5f152e6418d7964
---
Papel: worker Bento | especialista-dados-ts; leia a definição dela e atue como tal.

# Tokenomics, janelas de comando: a consulta do `tool_result` pelo índice certo, e o primeiro resultado decide

## Pedido do dono
"Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos." (24/12, 18h26) e "Trocar de período ou de factory DEVE responder em até 1 segundo." e "você tem os logs todos."

Fonte: Task-Spec `SPEC_F91_TOKENOMICS_TEMPO.md` v3 (fora do repositório), B-1 e R-15. Esta folha é só a consulta de `intervalosDasExecucoes`; a tela não entra.

## Behavior
- **B-1** — As janelas de comando (de um `tool_call` ao primeiro `tool_result` com o mesmo `ref`, na mesma execução, com mais de 10 min) saem de uma consulta só. Essa consulta lê o `tool_result` pelo índice `event_ref`; o banco grande não pode cair no `event_run`, que é quadrático e trava o servidor (> 40 s). O primeiro `tool_result` por chamada decide a janela, mesmo que um segundo, mais longo, exista. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: TK-P1 (plano) e TK-P2 (primeiro resultado) em `tests/unit/tokenomics-janelas-plano.spec.ts`.

## Onde mexer (arquivo e função)
1. `src/server/tokenomics.ts`, função `intervalosDasExecucoes`: na consulta das janelas, `JOIN event tr ON +tr.run_id = tc.run_id AND tr.ref = tc.ref AND tr.type = 'tool_result'` (o `+` tira o índice `event_run` do lado tr). Opcional, no mesmo `SELECT`: agrupar por `tc.id` com `MIN(tr.ts)` e `HAVING` de mais de 600 s entre `tc.ts` e o mínimo, para não gravar janela curta que `contaIntervalos` já descarta. O filtro nunca fica no `WHERE`: ele trocaria o primeiro resultado curto por um segundo longo.

## Não mexer (arquivo a arquivo)
- `src/server/derive.ts` (o `+` lá já é a referência), `src/server/db.ts` (os índices ficam como estão)
- `contaIntervalos`, `intervalosDeAgente` e as constantes de pausa (TK-J1 a TK-J7 e TK-H1 a TK-H3 dependem delas)
- tela, rotas, i18n e `config/`

## Armadilhas
- A regra é `> 10 min` (`j.ate - j.de > pausaMs`); um filtro SQL com `julianday` pode errar o limite exato de 10 min por causa de ponto flutuante. Confira com TK-J5 antes de aceitar.
- O plano só troca com a consulta certa: no banco de teste sem `ANALYZE` o `event_run` aparece na base e o teste fica vermelho; no banco grande (com estatísticas) o planner escolhe `event_ref` por conta própria, por isso a prova é o plano e não o tempo (sem medir tempo aqui).
- Sem `tool_result` para a chamada, não há janela, e o painel nunca grava zero no lugar de falta.

## Context
- Vermelho na base (24/12, só o arquivo novo): TK-P1 falha porque o plano do SQL com `tool_result` usa `SEARCH tr USING INDEX event_run (run_id=?)`. TK-P2 passa na base, por ser guarda: a base já escolhe o primeiro resultado; o laço não pode quebrá-la.

## Goal
A consulta das janelas de comando lê o `tool_result` pelo índice do `ref`, e o primeiro resultado de cada chamada decide a janela, sem trocar o resultado curto por um longo.

## Bordas
- entrada: chamada sem resposta não vira janela (tests/unit/tokenomics-janelas.spec.ts, eval_1)
- legado: banco antigo tem os índices event_run e event_ref; a consulta vale sem migração (tests/unit/tokenomics-janelas-plano.spec.ts, eval_1)
- colisao: dois resultados com o mesmo ref, o primeiro curto: não vira janela (tests/unit/tokenomics-janelas-plano.spec.ts, eval_1)
- tempo: janela de 10 min exatos fica fora (tests/unit/tokenomics-janelas.spec.ts, eval_1)
- falha: n/a — leitura só, sem gravação
- real: a consulta medida na cópia do banco, fora do eval, pela supervisora (eval_1 prova o índice)

## Success Criteria

```bash
# eval_1: tipos, o plano da consulta e as janelas de comando (unidade, até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 120 npx vitest run tests/unit/tokenomics-janelas-plano.spec.ts tests/unit/tokenomics-janelas.spec.ts tests/unit/tokenomics.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o SQL das janelas de comando lê tool_result pelo event_ref (TK-P1) e o primeiro resultado decide a janela (TK-P2); as suítes de janelas e de tokenomics seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: Íris | agentspec:architect:genai-architect
- worker: Bento | especialista-dados-ts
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
