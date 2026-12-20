---
id: T-20261220-foco-teclado
title: "Foco visível pelo teclado em todas as telas e Mostrar mais com 36 px (F7c, item 9 do Designer)"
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
created: 2026-12-20T00:10:00Z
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
signed_off_at: 2026-12-20T06:44:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:26511381d472dd30a0460295178794dca894e4817a8cacc9c090440e7fafdc58
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T07:14:21Z
accepted_tier: 1
accepted_attempt_id: 85a50235-1a2d-4796-bc4a-1815eefda71e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:26511381d472dd30a0460295178794dca894e4817a8cacc9c090440e7fafdc58
acceptance_record_digest: sha256:30e3bbf46ed62c55a213db6d767f18ec670f1db7f2a387d4879f8e4ca026393c
---

# "Foco visível pelo teclado em todas as telas e Mostrar mais com 36 px (F7c, item 9 do Designer)"

> **Why:** O Designer pediu (item 9 de `REVISAO_DESIGNER_F7.md`) confirmar nas 8 telas o foco como anel de 2 px e o botão "Mostrar mais N" com a altura de botão dos outros, 36 px. O teste de teclado novo achou que os campos de data do FinOps não mostram anel (o foco cai nos segmentos internos do campo). Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em cada parada do Tab, nas 8 telas (Execuções, grafo, detalhe de um worker, Linha do tempo, Tabela, FinOps, Ingestão e Passos), a 1440 nos temas claro e escuro, o elemento focado mostra um anel de pelo menos 2 px, com contraste de pelo menos 3:1 contra o fundo, e nunca está escondido nem fora da tela; a 390 vale o mesmo nos Passos. O botão "Mostrar mais N" dos Passos tem 36 px de altura (±1) e segue alinhado à esquerda, sob a tabela. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/app/globals.css`. Só tokens, nenhuma cor nova.
1. A regra global `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` (linha ~26) é o token de foco da F6a. O campo `input[type="date"]` (FinOps `period-from` e `period-to`) recebe o foco em um segmento interno e o próprio campo não casa `:focus-visible`: some o anel. Acrescente `input[type="date"]:focus-within` ao seletor da regra global (mesma declaração, mesmo token).
2. `.passos-mais { margin: 8px 0; }` (linha ~391) ganha `height: 36px` (a altura de botão dos controles dos Passos, `.controles-passos`); o alinhamento à esquerda não muda.
3. Não mude o anel do título da lista de Execuções (`.run-nome` / `.run-item:has(...)`): o anel na linha inteira é decisão da F6b e os testes `lista-densa` LD-5 e `visual-geral` V8 o exigem.
4. Não rode npm nem npx; não toque em testes.

## Pedido do dono

O foco aparece como um anel de 2 px nas 8 telas, em cada parada do Tab.
O botão "Mostrar mais N" tem a mesma altura de botão dos outros, 36 px; o alinhamento à esquerda, sob a tabela, está aceito.

## Behavior

- **B-1** [pedido: "O foco aparece como um anel de 2 px nas 8 telas"] — THEN em cada parada do Tab (até 60 por tela) nas 8 telas a 1440, claro e escuro, o elemento focado (ou a linha da lista, no título das Execuções) tem `outline` ou `box-shadow` de largura ≥ 2 px com contraste ≥ 3:1 contra o fundo.
- **B-2** [pedido: "em cada parada do Tab"] — THEN o foco nunca fica em elemento escondido (display, visibility ou opacity) nem fora da tela.
- **B-3** [pedido: "O foco aparece como um anel de 2 px nas 8 telas"] — THEN a 390 os Passos também cumprem B-1 e B-2 (guarda: a base já cumpre).
- **B-4** [pedido: "tem a mesma altura de botão dos outros, 36 px"] — THEN o botão "Mostrar mais N" tem 36 px de altura (±1), alinhado à esquerda da tabela.

## Testes por comportamento

B-1: `tests/e2e/foco-teclado.spec.ts` FT-1 (claro e escuro). B-2: FT-1. B-3: FT-2. B-4: FT-3. Mais `lista-densa.spec.ts`, `visual-geral.spec.ts` (V8 anel de foco; V7 axe) e `passos-trilho-controles.spec.ts`.

Base (mensagem medida no ponto de partida): FT-1 falha em `toEqual([])` (recebe `FinOps light | input[period-from]` e `input[period-to]`, "nenhum 0px contraste 0.00"; igual no escuro); FT-2 passa na base: é guarda; FT-3 falha em `toBeLessThanOrEqual` ("altura do Mostrar mais 25.59375", diferença de 10.4 contra 1).

Testes antigos contraditos: nenhum para migrar (a suíte da área, 345 testes com `passos|controles-tipografia|numeros|detalhe|finops|ingest|layout|visual-geral|totais|foco|casca|grupo|tabela|lista|exec|tema|cabecalho|tres-zonas|arvore|menu|grafo`, passou no protótipo; o axe V7 está no `visual-geral`). O axe geral acusa `aria-conditional-attr` nos Passos já na base: não é regressão desta folha (pendência).

## Bordas

- entrada: teclado percorrendo as 8 telas (tests/e2e/foco-teclado.spec.ts, FT-1)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem relógio novo
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere as telas na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/foco-teclado.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/foco-teclado.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/foco-teclado.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/foco-teclado.spec.ts tests/e2e/lista-densa.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/passos-trilho-controles.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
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
