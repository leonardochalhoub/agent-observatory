---
id: T-20261220-detalhe-390-respiro
title: "Detalhe: respiro de 12 px entre o tablist sticky e o conteúdo da aba (F7b, item 4 do Designer)"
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
signed_off_at: 2026-12-20T03:54:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:05e20b4a3c71b4b7dac6365276e5083d0cf0a15795a215d39a5a55f00976e66f
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T05:06:37Z
accepted_tier: 1
accepted_attempt_id: 1c47c186-9214-4f10-8423-37dfcbaeef81
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:05e20b4a3c71b4b7dac6365276e5083d0cf0a15795a215d39a5a55f00976e66f
acceptance_record_digest: sha256:2c01fa660fcaf6b629152b0128f2bd6e9aee893b994a47a05ef7269977ad85b5
---

# "Detalhe: respiro de 12 px entre o tablist sticky e o conteúdo da aba (F7b, item 4 do Designer)"

> **Why:** Na folha do Detalhe a 390 o tablist sticky encosta no conteúdo: a 1ª linha do painel fica a 2 px da borda das abas e parece cortada (item 4 de `REVISAO_DESIGNER_F7.md`). Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No detalhe (worker e juiz do grupo, a 390 e a 1440) o painel da aba tem `padding-top` de 12 px ou mais, de modo que o topo do 1º filho do tabpanel fica pelo menos 12 px abaixo da borda de baixo do tablist. O tablist sticky mantém o fundo opaco e, com a folha rolada, nenhum texto do conteúdo aparece por cima dele. Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/app/globals.css`, perto da regra `.abas-detalhe` (o tablist do detalhe, renderizado em `src/components/Detail.tsx`, que não muda).
1. Acrescente `.zona-detalhe [role="tabpanel"] { padding-top: 12px; }` (o painel é o `div[role="tabpanel"]` dentro de `section.zona-detalhe`).
2. O tablist já tem `position: sticky; top: 0; z-index: 5; background: var(--color-subtle)` (opaco): não mude.
3. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

O painel de conteúdo do detalhe tem padding-top de 12 px ou mais abaixo da borda do tablist.
O topo do primeiro filho do tabpanel fica pelo menos 12 px abaixo da borda de baixo do tablist.
Com a folha rolada, nenhum texto do conteúdo aparece por cima do tablist, que tem fundo opaco.

## Behavior

- **B-1** [pedido: "O painel de conteúdo do detalhe tem padding-top de 12 px ou mais"] — THEN o `padding-top` do tabpanel visível é ≥ 12 px, a 390 e a 1440, num worker e num juiz do grupo.
- **B-2** [pedido: "O topo do primeiro filho do tabpanel fica pelo menos 12 px abaixo da borda de baixo do tablist"] — THEN o top do 1º filho do tabpanel é ≥ o bottom do tablist + 12, nas abas que têm painel.
- **B-3** [pedido: "nenhum texto do conteúdo aparece por cima do tablist, que tem fundo opaco"] — THEN o fundo do tablist tem alfa 1 e, com a folha rolada a 300 px, `elementFromPoint` no meio do tablist é o próprio tablist ou um filho dele (guarda: a base já cumpre).

## Testes por comportamento

B-1: `tests/e2e/detalhe-390-respiro.spec.ts` DR-2. B-2: DR-1. B-3: DR-3. Mais `abas-uma-linha.spec.ts`, `abas-detalhe.spec.ts` e `detalhe-libera-centro.spec.ts`.

Base (mensagem medida no ponto de partida): DR-1 falha em `toBeGreaterThanOrEqual` (`Error: aba resumo`, `Expected: >= 12`, `Received: 2`); DR-2 em `toBeGreaterThanOrEqual` (`Expected: >= 12`, `Received: 0`). DR-3 passa na base: é guarda.

Testes antigos contraditos: nenhum. A área inteira (`finops|kpis|qualidade|detalhe|abas|procedencia|controles-tipografia|layout|visual-geral|totais|cartao|grafo|tres-zonas|idioma|sem-dado|grupo|passos`, com o axe V7) passou no protótipo: 305 verdes.

## Bordas

- entrada: worker e juiz do grupo, a 390 e a 1440 (tests/e2e/detalhe-390-respiro.spec.ts, DR-1 e DR-2)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere o detalhe da execução 77 a 390 antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/detalhe-390-respiro.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/detalhe-390-respiro.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/detalhe-390-respiro.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/detalhe-390-respiro.spec.ts tests/e2e/abas-uma-linha.spec.ts tests/e2e/abas-detalhe.spec.ts tests/e2e/detalhe-libera-centro.spec.ts --max-failures=3; }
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
