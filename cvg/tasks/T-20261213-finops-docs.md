---
id: T-20261213-finops-docs
title: "README: como rodar e o que falta antes de deploy"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261213-tela-a-servidor]
supersedes: (none)
touches_paths:
  - README.md
  - .gitignore
creates_paths: []
source_note: "Ordem 28. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T16:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T16:13:21Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:a19354cf79121d26e0737a6867a3a52fa133f20f96bdff3ac725fa650e9be439
---

# "README: como rodar e o que falta antes de deploy"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

README com como rodar o painel e o que é obrigatório antes de qualquer deploy. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia `package.json`, `config/observatory.json`, `scripts/` e `src/app/`. Documente só o que existe nesta árvore. Nada de dado real no README.

---

## Behavior

- **B-1** — Regra estrita do dono: afirmação que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este leaf muda só README.md e .gitignore (que passa a ignorar também os arquivos auxiliares do SQLite, como *.db-wal e *.db-shm, sem deixar de ignorar o que já ignora). O README tem a seção 'Como rodar' (instalar, `npm run ingest`, `npm run build`, `npm run start`, `npm run dev`, `npm test`, `npm run e2e`, `npm run reconcile`, o que config/observatory.json aponta, escuta só em 127.0.0.1) e a seção 'Antes de qualquer deploy' (não há autenticação; os dados são transcripts locais). Todo comando, caminho, porta e variável citados existem no repositório e fazem o que o texto diz. Valores em dólar são descritos como estimativa em equivalente de API, não cobrança. O estado das telas é dito como é nesta árvore: /finops e /ingestao são provisórias e as telas de execuções não estão nela. E-DOC (tests/unit/docs.spec.ts) passa sem mudar o teste.

---

## Success Criteria

```bash
# eval_1: B-1
# task-spec:allow-existence-only (o produto é um documento; o juiz confere o texto)
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && npx vitest run tests/unit/docs.spec.ts )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de finops-docs
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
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

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude testes, gates ou specs**. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
