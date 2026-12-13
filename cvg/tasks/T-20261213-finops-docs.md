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
signed_off_at: 2026-12-13T16:15:32Z
accepted: true
accepted_by: converge-loop
accepted_at: 2026-12-13T16:17:23Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:1eb6e3906fdba2bd02dc5c6edc6d99728604f9c6dcd321c0a3350b18cf23f4bd
accepted_tier: 1
accepted_attempt_id: 9867cb2a-79bd-4c25-89d6-41a49c389deb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1eb6e3906fdba2bd02dc5c6edc6d99728604f9c6dcd321c0a3350b18cf23f4bd
acceptance_record_digest: sha256:07068c284dd7f3aa2c931fc237ab5d38815c377d4eab32cbf2b43a187f67b652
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

- **B-1** — Regra estrita do dono: afirmação que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este leaf muda só README.md e .gitignore (que passa a ignorar também os arquivos auxiliares do SQLite, como *.db-wal e *.db-shm, sem deixar de ignorar o que já ignora). O README tem a seção 'Como rodar' (instalar, `npm run ingest`, `npm run build`, `npm run start`, `npm run dev`, `npm test`, `npm run e2e`, `npm run reconcile`, o que config/observatory.json aponta, escuta só em 127.0.0.1) e a seção 'Antes de qualquer deploy' (não há autenticação; os dados são transcripts locais). Todo comando, caminho, porta e variável citados existem no repositório e fazem o que o texto diz. Valores em dólar são descritos como estimativa em equivalente de API, não cobrança. O estado das telas é dito como é nesta árvore: /finops e /ingestao são provisórias e as telas de execuções não estão nela. O texto de `npm run reconcile` diz exatamente o que decide o código de saída (só divergências com o segundo leitor), que TODAS as comparações externas (cost-state do Claude Code e state_5 do Codex, este pelo campo codex_state da configuração) vão só para o relatório e que sair com 0 não confirma valores nem custos. E-DOC (tests/unit/docs.spec.ts) passa sem mudar o teste.

---

## Success Criteria

```bash
# eval_1: B-1
# task-spec:allow-existence-only (o produto é um documento; o juiz confere o texto)
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && grep -q 'state_5' README.md && npx vitest run tests/unit/docs.spec.ts )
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
