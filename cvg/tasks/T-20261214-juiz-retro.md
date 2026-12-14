---
id: T-20261214-juiz-retro
title: "Retroativo do PR 12: juízes no grafo, ligados por resultado registrado"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - config/observatory.json
  - src/components/Graph.tsx
  - src/server/adapters/fabrica.ts
  - src/server/derive.ts
creates_paths:
  - tests/unit/juiz-sessao.spec.ts
source_note: "Retroativo: PR 12 mergeado sem spec assinado, loop nem medidor."
created: 2026-12-14T03:10:00Z
signed_off: true
accepted: true
evidence_refs: []
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T03:23:18Z
signed_off_sig: hmac-sha256-v3:705d1b9b:125e62fed1d72fae43865b474dd66a2e26c551862dd786f6d8c11d9b63b54ec1
accepted_by: leochalhoub
accepted_at: 2026-12-14T03:27:21Z
accepted_tier: 1
accepted_attempt_id: 49666753-16f5-4d9a-b834-2a9943ff2e99
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:125e62fed1d72fae43865b474dd66a2e26c551862dd786f6d8c11d9b63b54ec1
acceptance_record_digest: sha256:af6f8ae8b50e4d35f702d9c57fe53d6f404e35fc7df61b8649073a72d1c7be78
---

# "Retroativo do PR 12: juízes no grafo, ligados por resultado registrado"

> **Why:** o PR 12 entrou sem Task-Spec assinado; este contrato julga o mesmo diff depois.

---

## Goal

O diff do PR 12 cumpre os comportamentos abaixo. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

`src/server/derive.ts` deriva as arestas; `src/server/adapters/fabrica.ts` lê o medidor; `src/components/Graph.tsx` desenha o nó. O código já existe (PR 12).

---

## Pedido do dono

"juízes em cima, nunca sozinhos. provar por registro (ledger factory/runs.jsonl de CADA projeto, diretório cvg-judge-*, resultado registrado), nunca interpretando comando shell; dúvida = sem ligação ou marcado 'inferida'. O ledger do agent-observatory tem de ser lido."

---

## Behavior

- **B-1** [pedido: "provar por registro"] — sessão Codex em pasta `cvg-judge-*` é juiz. O veredito e o parecer vêm só da última resposta, em JSON com `verdict` UPHELD ou REFUTED e `reasoning` não vazio. Candidatas: sessões não juiz com resultado de ferramenta, não anterior ao fim do juiz, contendo `reasoning    <texto do parecer>\nCHECK_VERIFY=<veredito>`. Precedência: (1) entre as que têm chamada iniciada até o início do juiz (quem executou), se houver exatamente uma, liga como provada e leituras de outras sessões são citação; duas ou mais, sem ligação; (2) se nenhuma cobrir, exatamente uma candidata liga como inferida, zero ou várias não ligam. Parecer repetido entre juízes: sem ligação. A ligação é `spawn` do chamador para o juiz. Nenhum comando é lido.
- **B-2** [pedido: "marcado 'inferida'"] — o veredito registrado do juiz fica no nó; ligação inferida aparece escrita "ligação: inferida" no nó do juiz.
- **B-3** [pedido: "O ledger do agent-observatory tem de ser lido"] — `.` está em factory_repos; linha com `task` ou `task_id` é execução; o repositório onde o painel roda tem projeto `agent-observatory`, sem ler arquivo.

---

## Bordas

- entrada: resposta ausente ou fora do formato = sem veredito e sem ligação (tests/unit/juiz-sessao.spec.ts)
- legado: a derivação apaga e refaz o veredito e as arestas (tests/unit/juiz-sessao.spec.ts)
- colisao: mesmo parecer em dois juízes (tests/unit/juiz-sessao.spec.ts)
- tempo: virada de ano, leitura antes do fim (tests/unit/juiz-sessao.spec.ts)
- falha: dois candidatos (tests/unit/juiz-sessao.spec.ts)
- real: banco real conferido localmente no PR 12 (95 de 104 juízes ligados) (tests/unit/juiz-sessao.spec.ts)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npm run build && npx vitest run )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: typecheck, build e vitest inteiro
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Reverter o merge do PR 12.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl`, marcada retroativa.

---

## Anti-Patterns

- **Só dado sintético em fixtures.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
