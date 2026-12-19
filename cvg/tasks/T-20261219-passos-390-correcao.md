---
id: T-20261219-passos-390-correcao
title: "Passos a 390 px: a tabela não alarga a página (correção da F6h)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T19:28:28Z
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
signed_off_at: 2026-12-19T19:33:03Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T20:23:32Z
accepted_tier: 1
accepted_attempt_id: fdbd1743-35a7-41d0-a472-af170a7ac0c1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4bb650ffc0bad5c1c7569aaff0c3819ec7c977a3a5bc36b2793ee91ba7beeddb
acceptance_record_digest: sha256:f0cc49b661e976e281d45a98ea1218202d5e514c12f11a42202c12d39d6db161
signed_off_sig: hmac-sha256-v3:705d1b9b:4bb650ffc0bad5c1c7569aaff0c3819ec7c977a3a5bc36b2793ee91ba7beeddb
---

# "Passos a 390 px: a tabela não alarga a página (correção da F6h)"

> **Why:** O e2e completo da F6h achou que a tabela de Passos a 390 px, com `table-layout: auto` e colunas `1fr`, alarga o contêiner para 395 px quando uma célula tem texto longo sem quebra (por exemplo "equivalente não registrado" em 114 px). A página passa de 390 px e quebra `tres-zonas` TZ-2 (folha de 70 vh), `cartao` E-CARD-2 e `grafo-390` T-1. Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No bloco `@media (max-width: 599px)` de `globals.css`, a tabela `.passos` volta a `table-layout: fixed`, as grades de linha usam colunas `minmax(0, 1fr)` e as células da linha 2 cortam o excesso com reticências. Nada muda a 1440 nem fora do bloco. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/app/globals.css`, só dentro do `@media (max-width: 599px)` já existente.
1. `.passos { min-width: 0; table-layout: auto; }` passa a `table-layout: fixed`.
2. `.passos tr { ... grid-template-columns: repeat(6, 1fr); ... }` passa a `repeat(6, minmax(0, 1fr))`; `.passos thead tr { grid-template-columns: repeat(3, 1fr); ... }` passa a `repeat(3, minmax(0, 1fr))`.
3. Nova regra: `.passos td[data-coluna="duracao"], .passos td[data-coluna="tokens"], .passos td[data-coluna="equivalente"] { overflow: hidden; text-overflow: ellipsis; }`.
4. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Sem rolagem horizontal a 390: a 390, o scrollWidth do contêiner da tabela é ≤ o clientWidth dele.
A 390 e a 1440, document.scrollWidth ≤ innerWidth.
A 1440, nada muda em relação à F6g.

## Behavior

- **B-1** [pedido: "a 390, o scrollWidth do contêiner da tabela é ≤ o clientWidth dele"] — THEN a 390, com passos sem tokens nem preço ("equivalente não registrado", "não registrados"), o contêiner e a tabela não passam da largura do contêiner e a página não passa de 390 px.
- **B-2** [pedido: "A 390 e a 1440, document.scrollWidth ≤ innerWidth"] — THEN a 390 a folha de detalhe de 70 vh (`tres-zonas` TZ-2) ocupa 70% da janela e termina no rodapé, e os testes antigos de 390 seguem verdes.

## Testes por comportamento

B-1: `tests/e2e/passos-390.spec.ts` P3-6 (e P3-1 a P3-5). B-2: `tests/e2e/tres-zonas.spec.ts` TZ-2.

Base (mensagem medida, rodada no ponto de partida): P3-6 falha em `expect(received).toBeLessThanOrEqual(expected)` (`Expected: <= 358`, `Received: 395`, o `scrollWidth` do contêiner); TZ-2 falha em `expect(received).toBe(expected)` (`Expected: 844`, `Received: 890`).

## Bordas

- entrada: passo sem tokens nem preço a 390 não alarga a página (tests/e2e/passos-390.spec.ts, P3-6)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere os Passos com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-390.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-390.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-390.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-390.spec.ts tests/e2e/tres-zonas.spec.ts:29 tests/e2e/passos-tabela.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 100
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
  timeout_minutes: 30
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
