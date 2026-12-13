---
id: T-20261213-tela-c-execucoes
title: "Tela de execuções: grafo, cartão, detalhe, histórico do navegador"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261213-tela-b-finops]
supersedes: (none)
touches_paths:
  - src/server/adapters/claude-code.ts
  - src/app/page.tsx
  - tests/e2e/procedencia.spec.ts
creates_paths:
  - src/components/Runs.tsx
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
  - src/components/Detail.tsx
  - src/components/Views.tsx
  - tests/e2e/tela.spec.ts
  - tests/e2e/historico.spec.ts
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
signed_off_at: 2026-12-13T14:50:45Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:60185b2cad28d5bd2aaae7672e43e4c3a2533e4973bf119d2299f9f8f06b53f7
---

# "Tela de execuções: grafo, cartão, detalhe, histórico do navegador"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Tela de execuções: grafo, cartão, detalhe, histórico do navegador. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Regra estrita do dono: defeito que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este é um leaf de três (cerca de 12 arquivos): julgue o diff deste leaf contra as propriedades abaixo; a falta do que é de outro leaf não refuta. Escopo deste leaf (tudo isto é pedido, não é mudança fora do escopo): a página de execuções conforme CONTRACT e DESIGN (lista com busca e filtro inicial default_project_filter, grafo, grupos, cartões do agente, painel com abas, linha do tempo, tabela, ao vivo); no adapter do Claude Code, pensamento vazio vira evento sem corpo para o detalhe mostrar 'Não registrado pela fonte' (E-HISTUI). A tela inteira passa os e2e menos o da documentação, e: P3 o status e o fim 'em andamento' do cartão valem para o recorte. P5 as suposições do Codex (tarifa Standard, cache de escrita de trinta minutos) ficam visíveis no cartão, no detalhe e na fonte. P6 a aresta ativa distingue delegação (cheia) de retorno (tracejado). P7 (tela) a escrita de cache do Codex não é rotulada como de 5 min; tests/e2e/procedencia.spec.ts muda só para exigir, em número só do Codex, a regra de trinta minutos. H o botão Voltar e o Avançar do navegador mudam a execução mostrada (lista, grafo e totais) junto com a URL, e voltar para '/' não deixa execução antiga na tela (tests/e2e/historico.spec.ts).

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run --exclude '**/docs.spec.ts' && npx playwright test --grep-invert 'E-DOC' --max-failures=5 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de tela-c-execucoes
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
