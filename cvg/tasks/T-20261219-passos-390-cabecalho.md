---
id: T-20261219-passos-390-cabecalho
title: "Passos a 390 px: cabeçalho oculto e células rotuladas (F7a, item 1 do Designer)"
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
  - src/components/Spans.tsx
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
acceptance_record_digest: sha256:c58ee925c7e354e7a10636bed4b23ae7cbaaaca3745477388f2f67a86bb3e3df
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-19T22:25:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1b6634494bf0f4a9a9af05b223e88864c742409e5c15b33c8a413c5b70981329
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T22:58:53Z
accepted_tier: 1
accepted_attempt_id: 22fa4f56-3ef6-40d5-afda-4039ab82ce58
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1b6634494bf0f4a9a9af05b223e88864c742409e5c15b33c8a413c5b70981329
---

# "Passos a 390 px: cabeçalho oculto e células rotuladas (F7a, item 1 do Designer)"

> **Why:** A 390 px cada passo tem o tipo e o nome na 1ª linha e Duração, Tokens e Equivalente na 2ª, mas o cabeçalho de 3 colunas ficava acima da lista e o Designer o leu como títulos que não batem com as células. Saída escolhida (a mais simples das duas do Designer, item 1 de `REVISAO_DESIGNER_F7.md`): a 390 o cabeçalho fica visually-hidden e cada célula numérica com valor leva `aria-label` com o nome da coluna. Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A 390 px o cabeçalho de colunas dos Passos fica visually-hidden (continua no DOM, para leitor de tela) e as células Duração, Tokens e Equivalente com valor têm `aria-label` com o nome da coluna. A 1440 nada muda. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Spans.tsx` e `src/app/globals.css`.
1. Em `Spans.tsx`, na `Linha`: `td[data-coluna="duracao"]` recebe `aria-label="Duração"` quando mostra valor (`!SEM_METRICA.has(s.kind)`), `td[data-coluna="tokens"]` recebe `aria-label="Tokens"` quando `s.kind === "modelo"` e `td[data-coluna="equivalente"]` recebe `aria-label="Equivalente"` quando `s.kind === "modelo"` ou a linha é de grupo com modelos (`grupo.modelos > 0`); célula vazia fica sem `aria-label` (`undefined`).
2. Em `globals.css`, só dentro do `@media (max-width: 599px)` já existente: todo `.passos thead th` (não só o 1º e o 2º) vira visually-hidden (`position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap`); a regra `.passos thead tr { grid-template-columns: repeat(3, ...); background; padding: 6px 8px }` sai, e `.passos thead tr` passa a `padding: 0; border: 0`.
3. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

A 390, uma de duas: o centro de cada th coincide (±4 px) com o centro das células da mesma coluna, ou, com o cabeçalho oculto, cada célula numérica tem aria-label com o nome da coluna.
Altura por passo ≤ 56 px; scrollWidth ≤ innerWidth.
A 1440, nada muda.

## Behavior

- **B-1** [pedido: "com o cabeçalho oculto, cada célula numérica tem aria-label com o nome da coluna"] — THEN a 390 o cabeçalho (5 `th`, com os mesmos textos) está visually-hidden (caixa de no máximo 1 px) e cada célula Duração, Tokens e Equivalente com valor tem `aria-label` que contém o nome da coluna; célula vazia não tem `aria-label`.
- **B-2** [pedido: "Altura por passo ≤ 56 px; scrollWidth ≤ innerWidth"] — THEN a 390 cada passo tem no máximo 56 px e a página não rola na horizontal (guarda: a base já cumpre).
- **B-3** [pedido: "A 1440, nada muda"] — THEN a 1440 o cabeçalho segue visível, com 5 colunas, e a página não rola na horizontal (guarda: a base já cumpre).

## Testes por comportamento

B-1: `tests/e2e/passos-390-cabecalho.spec.ts` PC-1 e PC-2. B-2: PC-3, mais `tests/e2e/passos-390.spec.ts` P3-1 a P3-6. B-3: PC-4, mais `tests/e2e/passos-tabela.spec.ts`.

Base (mensagem medida no ponto de partida): PC-1 falha em `expect(received).toBeLessThanOrEqual(expected)` (`Error: th 114x16.79`, `Expected: <= 1`, `Received: 16.79`); PC-2 falha em `expect(received).toContain(expected)` (`Expected substring: "Duração"`, `Received string: ""`). PC-3 e PC-4 passam na base: são guardas.

Testes antigos contraditos: nenhum. A área inteira (`passos|arvore|spans|traces|detalhe|procedencia|total-handoff|layout|visual-geral|totais`, 117 testes, com o axe V2 e V7) e `cartao|grafo-390|tres-zonas` (43) passaram no protótipo; `tests/e2e/grupos.ts` não muda.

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
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-390-cabecalho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-390-cabecalho.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-390-cabecalho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-390-cabecalho.spec.ts tests/e2e/passos-390.spec.ts tests/e2e/passos-tabela.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
