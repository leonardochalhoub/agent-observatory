---
id: T-20261214-grafo-status-c2
title: "Status nos nós e tipo nas ligações do grafo"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
creates_paths: []
source_note: "(none)"
created: 2026-12-14T08:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T08:22:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:94e2c18f3adfb387de64a22e3d53b3a8876960cca688325c0d263f1749dc787f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T08:24:26Z
accepted_tier: 1
accepted_attempt_id: 03146733-4e36-454f-b8ac-75c44a4585f4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:94e2c18f3adfb387de64a22e3d53b3a8876960cca688325c0d263f1749dc787f
acceptance_record_digest: sha256:936866f5821c8254da4e4fc01d9de3ec55442c26a06cb0094386df52c2078c46
---

# "Status nos nós e tipo nas ligações do grafo"

> **Why:** o nó não diz o estado do agente, a ligação não é identificável e sobra um vão antes dos Passos.

---

## Goal

Fatia b do e2e verde. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Só `src/components/Graph.tsx`. `runTree` já devolve `status` e `statusInferred` por nó. Ligações via `domAttributes` do React Flow. Teste já escrito: `tests/e2e/grafo-status.spec.ts`.

---

## Ciclo anterior

- causa: B-3 pedia mínimo de 360px e máximo de 70vh sem dizer qual vale em janela baixa, e mudar o spec depois do bind obrigou a refazer o histórico até o limite duro.
- correcao: B-3 declara a precedência e o ciclo novo nasce com um só bind.
- skill: fabrica-licoes, "Antes de assinar o spec": dois limites numéricos declaram qual vence.

---

## Pedido do dono

"b = `data-status`/`edge` no grafo" e "grande espaço em branco entre o grafo e a lista Passos: corrija se couber"

---

## Behavior

- **B-1** [pedido: "`data-status`"] — cada `data-testid="node"` tem `data-status` igual a `status` do run e escreve `estado: concluído|falhou|em andamento|ocioso|desconhecido`, com ` (inferido)` se `statusInferred`.
- **B-2** [pedido: "`edge` no grafo"] — cada ligação desenhada tem `data-testid="edge"`, `data-from` e `data-to` (externalId) e `data-kind` (spawn, handoff, participated ou evaluation). O desenho das ligações não muda.
- **B-3** [pedido: "grande espaço em branco entre o grafo e a lista Passos"] — a altura da caixa do grafo é a do conteúdo, com mínimo de 360px e máximo de 70vh; em janela baixa, onde 70vh é menor que 360px, o máximo de 70vh vale e o mínimo cede.

---

## Bordas

- entrada: n/a — nenhuma entrada nova
- legado: n/a — sem coluna nova
- colisao: n/a — ids vêm da árvore
- tempo: status inferido (tests/e2e/grafo-status.spec.ts)
- falha: n/a — a leitura já existe
- real: prévia em :4400 (tests/e2e/grafo-status.spec.ts)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test grafo-status.spec.ts grafo-tela.spec.ts grafo-abertura.spec.ts grafo-zoom.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de grafo-status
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

Descartar as mudanças nos caminhos declarados.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha.

---

## Anti-Patterns

- **Não apague nem afrouxe teste.**
- **Não mude os testes já escritos; corrija o código.**
- **Só dado sintético em fixtures.**
- **Não faça commit, push nem remoto.**

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
