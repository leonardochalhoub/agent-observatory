---
id: T-20261215-effort-ingestao
title: "Ler o effort por chamada e guardar no banco"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/server/db.ts
  - src/server/ingest.ts
  - src/server/adapters/claude-code.ts
  - src/server/adapters/codex.ts
  - src/server/adapters/types.ts
creates_paths:
  - tests/unit/effort-ingestao.spec.ts
tests:
  paths:
    - tests/unit/effort-ingestao.spec.ts
source_note: "(none)"
created: 2026-12-15T08:50:00Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-15T08:50:41Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T09:12:55Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:e7c229a2f4da8a2d17b47c03f5e549e7c7d277c5cbdcbf2844f7248b50c83081
accepted_tier: 1
accepted_attempt_id: 19e9a4b7-fc3a-45dc-b3ca-73757919d066
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e7c229a2f4da8a2d17b47c03f5e549e7c7d277c5cbdcbf2844f7248b50c83081
acceptance_record_digest: sha256:b881922c9166b7214af14ed565740458d2780c35d615c956092cfa36ed3fb696
---

# "Ler o effort por chamada e guardar no banco"

> **Why:** o cartão, a Tabela e as chamadas dizem "esforço não registrado" porque a ingestão nunca leu o effort que a fonte registra.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Cada chamada de uso (`usage`) guarda o `effort` lido da fonte: no Claude Code, o campo `effort` do registro `assistant`; no Codex, o `effort` do `turn_context` vigente. Sem o campo, a coluna fica `NULL` (nunca um padrão). Um banco antigo, relido, preenche o effort onde está nulo sem duplicar nenhuma linha. Pronto quando `eval_1` passa.

## Context

- Claude Code: o registro `assistant` traz `effort` no nível do registro (ex. `"low"`, `"high"`, `"xhigh"`, `"max"`), ao lado de `message`. Em `src/server/adapters/claude-code.ts` a linha `out.push({ kind: "usage", ... })` do case `assistant` ganha `effort: text(r.effort) ?? null`.
- Codex: `turn_context` já é lido em `codex.ts` (`s.model = ...`). O `effort` do turno fica em `s.effort = text(p.effort) ?? null` (turno sem o campo NÃO herda o do turno anterior), e a chamada de uso de `usage(...)` leva `effort: s.effort ?? null`. O fallback `count:` (versões antigas) usa a mesma função.
- `Row` do tipo `usage` em `adapters/types.ts` ganha `effort?: string | null`.
- `db.ts`: coluna `effort TEXT` em `usage` (SCHEMA e migração por existência da coluna, como `FROM_V2`); `VERSION` passa a 5. Banco com `user_version < 5` invalida os cursores (`UPDATE cursor SET size = -1, tail = ''`) para as fontes serem relidas e o effort preencher.
- `ingest.ts`: `FIELDS` ganha `"effort"`, e o `next` de `writer` leva `effort: opt(row.effort)`. A regra existente de chamada repetida (valor não nulo anterior fica; nulo é preenchido) vale para o texto.
- A leitura (metrics, detail, telas) NÃO muda nesta folha.

## Pedido do dono

"effort: ler o effort do registro `assistant` no Claude Code e do `turn_context` no Codex, por chamada"
"guardar no banco sem duplicar ao reler um banco antigo"
"sem dado mostra não registrado, nunca um padrão presumido"

## Behavior

- **B-1** [pedido: "ler o effort do registro `assistant` no Claude Code"] — a chamada do Claude Code leva o `effort` do registro `assistant`; sem o campo (ou vazio) leva `null`.
- **B-2** [pedido: "do `turn_context` no Codex, por chamada"] — a chamada do Codex leva o `effort` do último `turn_context`; sem `turn_context` ou com `turn_context` sem o campo leva `null`, e um turno sem o campo não herda o anterior; se o effort muda no meio, cada chamada leva o do seu turno.
- **B-3** [pedido: "guardar no banco"] — `usage.effort` guarda o valor por chamada; um effort que muda no meio da sessão fica diferente em cada linha; chamada repetida em duas linhas fica um registro só.
- **B-4** [pedido: "sem duplicar ao reler um banco antigo"] — banco sem a coluna é migrado, relido, e o effort é preenchido onde era nulo; as contagens de todas as tabelas ficam iguais e uma segunda releitura não muda nada.
- **B-5** [pedido: "nunca um padrão presumido"] — nenhum caminho grava um effort que a fonte não trouxe.

## Testes por comportamento

B-1: C1, C2; B-2: C3, C4, C5, C7; B-3: C5, C6, C9; B-4: C8; B-5: C2, C4, C7 (tests/unit/effort-ingestao.spec.ts).

## Bordas

- entrada: `tests/unit/effort-ingestao.spec.ts` (C2 campo ausente e vazio, C4 e C7 Codex sem campo)
- legado: `tests/unit/effort-ingestao.spec.ts` (C8, banco da versão 4 relido)
- colisao: `tests/unit/effort-ingestao.spec.ts` (C9, mesma chamada em duas linhas)
- tempo: `tests/unit/effort-ingestao.spec.ts` (C5 e C6, effort que muda no meio)
- falha: n/a — campo ausente já vira null; não há gravação nova que possa falhar
- real: `tests/unit/effort-ingestao.spec.ts` (C8 usa a ingestão inteira sobre arquivos reais em disco)

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/effort-ingestao.spec.ts && npx vitest run tests/unit/effort-ingestao.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npm test; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: C1 a C9 da ingestão do effort e a suíte unitária inteira
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. A coluna nova fica no banco sem uso.

## Observability Hooks

- `SELECT effort, count(*) FROM usage GROUP BY effort` no banco local depois da releitura.

## Anti-Patterns

- Não editar os testes.
- Não presumir um effort quando a fonte não traz.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components/
- src/app/
- src/server/metrics.ts
- src/server/detail.ts
- .cvg/
- factory/

## Open Questions

(none)
