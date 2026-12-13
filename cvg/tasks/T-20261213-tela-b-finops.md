---
id: T-20261213-tela-b-finops
title: "Telas FinOps e Ingestão com reconexão ao vivo"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261213-tela-a-servidor]
supersedes: (none)
touches_paths:
  - src/app/layout.tsx
  - src/app/finops/page.tsx
  - src/app/ingestao/page.tsx
creates_paths:
  - src/app/globals.css
  - src/components/Finops.tsx
  - src/components/Ingest.tsx
  - src/components/data.ts
  - src/components/format.ts
  - src/components/Provenance.tsx
  - src/components/ThemeButton.tsx
  - src/components/Fields.tsx
  - tests/e2e/reconexao.spec.ts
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
signed_off_at: 2026-12-13T14:53:06Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:8f4388cd19fb9becf9ceefac89c51682cda1453207cf63fb809ea1c6198634bd
---

# "Telas FinOps e Ingestão com reconexão ao vivo"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Telas FinOps e Ingestão com reconexão ao vivo. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Regra estrita do dono: defeito que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este é um leaf de três (cerca de 12 arquivos): julgue o diff deste leaf contra as propriedades abaixo; a falta do que é de outro leaf não refuta. Escopo deste leaf (tudo isto é pedido, não é mudança fora do escopo): as telas FinOps (períodos, intervalo, filtro de projeto, totais, gráficos com tabela, quebras por cobrança, modelo, agente e projeto) e Ingestão, conforme CONTRACT e DESIGN; o layout com navegação e botão de tema; os estilos globais de todas as telas; a procedência de cada número e os componentes compartilhados que o leaf de execuções usa (Fields, format, Provenance, data). Propriedades: P4 o FinOps informa a qualidade do dado, inclusive chamadas sem instante fora dos totais. P8 depois de o SSE cair e reconectar, a tela busca o que perdeu; tests/e2e/reconexao.spec.ts insere a chamada entre o erro e a reconexão. P9 (tela) o FinOps mostra o tempo de parede somado e abre a fonte dele. A página de execuções é de outro leaf. P8b se a busca falha (inclusive a que segue a reconexão), a tela avisa que os dados estão desatualizados e repete a busca sozinha, sem esperar outro aviso; o aviso some quando a busca volta a funcionar; vale para toda tela que usa a busca (tests/e2e/reconexao.spec.ts). F a fonte mostrada é sempre a do último número clicado: resposta antiga, falha ou fechamento nunca deixam a fonte de outro número na tela (tests/e2e/reconexao.spec.ts).

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test tests/e2e/reconexao.spec.ts )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de tela-b-finops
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
