---
id: T-20261227-quadro-supervisor-424b
title: "links das tarefas na faixa do SUPERVISOR"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
creates_paths:
  - tests/unit/fluxo-supervisor-links.spec.ts
source_note: "tarefa 424"
created: 2026-12-27T18:25:00Z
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
signed_off: true
signed_off_by: supervisor:Gael
signed_off_at: 2026-12-27T18:25:41Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T18:29:36Z
evidence_refs: []

titulo: "Abrir da faixa cada tarefa que está com o SUPERVISOR"
tests:
  paths:
    - tests/unit/fluxo-supervisor-links.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:9cbb1a53229fddfdf3cf259cb007b2ad2464d1a015c9d414c6d617df02fa4a5c
accepted_tier: 1
accepted_attempt_id: a8922308-d625-4da0-82a7-3c875e7e2b1f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9cbb1a53229fddfdf3cf259cb007b2ad2464d1a015c9d414c6d617df02fa4a5c
acceptance_record_digest: sha256:a78b0b13a9548fc2cb16a6f3787c91f2cb48cb62783cba7fcc4d44cf0dcf1edb
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
"a tarefa estã em andamento supervisor, mas sumiu do quadro em factories" (27/12). Pedido da Designer (nota 8,0): "a sigla e o número de cada tarefa como links sublinhados, com quebra de linha no celular".

## Behavior
- **B-1** — Em `src/components/Fluxo.tsx`, exporte `FaixaSupervisor({ etapa, siglas, botao })` (`etapa: Etapa`, `siglas: Chaves`, `botao`: as props que `botao("supervisor")` devolve hoje) e use-a no lugar do botão atual, na mesma posição e condição. Ela é um `<div className="fluxo-supervisor">` com: o `<button {...botao} className="fluxo-supervisor-abre">` (o mesmo conteúdo de hoje) e, FORA do botão, um `<a className="fluxo-supervisor-tarefa">` por item de `etapa.itens`, `href={item.href}`, texto `siglas[numero] ?? numero` (número tirado de `/tarefas/N`), `aria-label` e `title` = texto do link + ": " + `item.texto`. Item sem `href` não vira link. [pedido: "a sigla e o número de cada tarefa como links sublinhados"]
- **B-2** — Em `src/components/fluxo.css`: a moldura de hoje fica no `div.fluxo-supervisor` (flex com `flex-wrap:wrap`, mantém largura, borda e margem); o botão perde borda e fundo e mantém `min-height:44px`, `flex-wrap` e texto que quebra; aberto (`:has([aria-expanded="true"])`) a borda do bloco engrossa como hoje. Links: `text-decoration:underline`, `color:inherit`, fonte mono 12px (`var(--font-geist-mono)`), `white-space:nowrap`, `display:inline-flex`, `align-items:center`, `min-height:44px`, `padding:0 4px`. [pedido: "com quebra de linha no celular"]

## Context
Só tokens de cor. Teste novo `tests/unit/fluxo-supervisor-links.spec.ts` (vitest, sem JSX: `createElement`; `renderToStaticMarkup` de `react-dom/server`; dados inventados): com dois itens há dois `<a>` com `href="/tarefas/7"` e `href="/tarefas/8"` e as siglas `LAU-7` e `8`; nenhum `<a>` dentro do `<button>`; o botão mantém `data-testid="fluxo-etapa-supervisor"`; sem itens não há `<a>`. Sem texto novo de tela. NÃO rode Playwright nem `npm run build`; não mude mais nada.

## Goal
Da faixa se abre cada tarefa que está com o SUPERVISOR.

## Bordas
- entrada: tests/unit/fluxo-supervisor-links.spec.ts — sem item, sem link
- legado: eval_1 — a conta das etapas não muda
- colisao: n/a — sem chave de idioma nova
- tempo: n/a — sem hora nova
- falha: tests/unit/fluxo-supervisor-links.spec.ts — sem sigla, mostra o número
- real: n/a — conferido uma vez no fim, em cópia temporária dos dados

## Success Criteria

```bash
# eval_1: tipos, componente e idioma
eval_1() {
  test -f tests/unit/fluxo-supervisor-links.spec.ts && grep -q 'FaixaSupervisor' src/components/Fluxo.tsx && npm run typecheck && npx vitest run tests/unit/fluxo-supervisor-links.spec.ts tests/unit/fluxo-supervisor.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 12
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Gael | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- link dentro de botão

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
