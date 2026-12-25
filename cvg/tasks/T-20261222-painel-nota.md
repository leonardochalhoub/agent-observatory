---
id: T-20261222-painel-nota
title: "Cinco retoques no painel do agente na página da tarefa"
titulo: "Painel da tarefa sem cortes"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/globals.css
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/Detail.tsx
  - src/components/AgentCard.tsx
  - src/lib/graph-layout.ts
  - tests/e2e/painel-nota.spec.ts
  - tests/unit/painel-nota-grafo.spec.ts
creates_paths: []
source_note: "F18a painel-nota"
created: 2026-12-25T02:15:05Z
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
accepted_at: 2026-12-25T02:45:48Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/painel-nota.spec.ts
    - tests/unit/painel-nota-grafo.spec.ts
signed_off: true
signed_off_by: supervisor:Simone
signed_off_at: 2026-12-25T02:18:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:521e85dc7924a5503831089a9351861ff41fbe0566619c80846e3173ec4e52ea
accepted_tier: 1
accepted_attempt_id: 9df74e3e-d49a-4793-8075-c42eec6f764f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:521e85dc7924a5503831089a9351861ff41fbe0566619c80846e3173ec4e52ea
acceptance_record_digest: sha256:ca5181a207ce95e684fb48f0b726fae7314d2dd8fd3137c932a227f6a43b1eb8
---
Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# Cinco retoques na página da tarefa com o painel do agente

## Pedido do dono
Nota 8,3 do Designer: "Título do painel do agente em linha própria, largura toda, no máximo 2 linhas"; "a primeira linha não pode terminar em reticências"; "nenhum cartão fique cortado embaixo"; "Uma rolagem só por área: o painel rola por dentro, com sinal claro de que há mais conteúdo"; "Abas do painel: sublinhado da ativa com 3 px, alvo de 24 px no mínimo".

## Goal
A página /tarefas/<n> com o painel aberto, a 1272 x 649, sem esses cinco defeitos.

## Context
CSS em src/app/globals.css e src/app/tarefas/[numero]/tarefa.css; painel em src/components/Detail.tsx (função Casca) e AgentCard.tsx; abertura do grafo em openView (src/lib/graph-layout.ts).

## Behavior
- **B-1** — globals.css: `.detalhe-cab h2` passa a `flex: 0 0 100%; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden` (tira o `flex: 1 1 200px` e o `break-word`). Em Detail.tsx o h2 ganha `title={titulo}`. [pedido: "linha própria, largura toda, no máximo 2 linhas"]
- **B-2** — AgentCard.tsx: o `<p>` do nome troca `className="one-line"` por `className="agente-nome"` e ganha `data-testid="agente-nome"` (mantém data-operacao); o `<p>` da fonte da temperatura ganha `className="muted fonte-temperatura"`. globals.css: `.agent-card .agente-nome { overflow-wrap: anywhere; }` e `.agent-card .fonte-temperatura { font-size: 12px; }`. [pedido: "não pode terminar em reticências"]
- **B-3** — graph-layout.ts, openView, só no caso largo (o retorno final): a folga de cima deixa de ser sempre PAD e vira `Math.max(4, Math.min(PAD, height - (bottom - top) * zoom - 6))`, usada em `y: folga - top * zoom`. tarefa.css: `@media (min-width: 900px) and (max-height: 700px) { .supervisor-botao { height: 28px; min-height: 28px; } }`, logo depois da regra `.supervisor-botao`. [pedido: "nenhum cartão fique cortado embaixo"]
- **B-4** — globals.css: `.detalhe-corpo` ganha `position: relative` (sem isso, texto só de leitor de tela escapa da rolagem e a página rola), e `.detalhe-corpo::after { content: ""; display: block; position: sticky; bottom: 0; height: 24px; pointer-events: none; background: linear-gradient(transparent, var(--color-subtle)); }`. [pedido: "Uma rolagem só por área"]
- **B-5** — globals.css: em `.abas-detalhe [role="tab"]`, `border-bottom: 3px solid transparent`. [pedido: "sublinhado da ativa com 3 px"]

## Bordas
- entrada: nome comprido quebra em linhas (tests/e2e/painel-nota.spec.ts, eval_2)
- legado: com espaço, o grafo abre como antes (tests/unit/painel-nota-grafo.spec.ts e graph-layout.spec.ts, eval_1)
- colisao: a classe .one-line não muda, porque a linha do tempo a usa (eval_1)
- tempo: n/a — sem relógio
- falha: nó sem fonte de temperatura não mostra a linha (eval_1)
- real: 1272 x 649 (eval_2)

## Success Criteria

```bash
# eval_1: tipos e conta do grafo
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -15 && timeout 200 npx vitest run tests/unit/painel-nota-grafo.spec.ts tests/unit/graph-layout.spec.ts tests/unit/reenquadra-supervisor.spec.ts tests/unit/static.spec.ts 2>&1 | tail -30
}
# eval_2: o painel na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build >/dev/null 2>&1 && timeout 300 npx playwright test tests/e2e/painel-nota.spec.ts tests/e2e/detalhe-titulo.spec.ts 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade (vitest)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "painel do agente (playwright)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
