---
id: T-20261213-tela-a-servidor
title: "Dados da tela no servidor: grupos, fontes e regras"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/metrics.ts
  - src/server/adapters/claude-code.ts
  - src/app/api/provenance/route.ts
creates_paths:
  - tests/unit/tela.spec.ts
source_note: "Ordem 28. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T06:00:00Z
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
signed_off_at: 2026-12-13T05:59:22Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-13T14:37:34Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:5dcc86958cb174c7c25a40ba0c9c495d955f330f26ddb1ae4809179f1cbb2107
accepted_tier: 1
accepted_attempt_id: 2afad5b3-a5a5-4eba-95a5-94cd6a373b26
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5dcc86958cb174c7c25a40ba0c9c495d955f330f26ddb1ae4809179f1cbb2107
acceptance_record_digest: sha256:dc5b2f8b850d4264a8de7777e1d7cea16bc319f7aedeedefa4917ba971789b93
---

# "Dados da tela no servidor: grupos, fontes e regras"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Dados da tela no servidor: grupos, fontes e regras. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Regra estrita do dono: defeito que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este é um leaf de três (cerca de 12 arquivos): julgue o diff deste leaf contra as propriedades abaixo; a falta do que é de outro leaf não refuta. Propriedades, provadas em tests/unit/tela.spec.ts: P1 só workers do mesmo papel declarado viram grupo; filho sem papel declarado nunca é agrupado, nem por tipo. P2 a contagem do grupo é provada pelas linhas, também a do membro sem chamadas. P7 em número só do Codex, nenhuma regra de escrita de cache fala em 5 min ou 1 h: 'cache_write' diz '(trinta min, suposição)' e 'cache_write_short' diz 'de trinta min (suposição)'. P9 (servidor) a fonte do tempo de parede do FinOps aponta início e fim de cada execução somada e, quando o período corta alguma execução (mesmo uma só), a regra diz 'cortado nos limites do período' e quais são os limites; sem corte, uma execução só mantém 'Fim − início (tempo de parede, inclui esperas)'.

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run --exclude '**/docs.spec.ts' )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de tela-a-servidor
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300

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

- **Não mude os testes já escritos para os cinco achados; corrija o código**. Fora isso, não mude testes, gates, fixtures ou specs fora do seu escopo — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
