---
id: T-20261217-sem-moldura
title: "Cartões direto no canvas, sem a moldura externa da página"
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
created: 2026-12-17T22:00:00Z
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
signed_off_at: 2026-12-18T01:11:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b48727e370cdfb07cde5655585800b092cf7f372f5db882aa1e2745be28360ff
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-18T01:47:13Z
accepted_tier: 1
accepted_attempt_id: ab4f381f-108a-4392-9557-f0969856d7b6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b48727e370cdfb07cde5655585800b092cf7f372f5db882aa1e2745be28360ff
acceptance_record_digest: sha256:47975b817c283957b626d3f1dd1499b71e2d0269de01976e7e1e6296f92a3b8a
---


# "Cartões direto no canvas, sem a moldura externa da página"

> **Why:** A revisão do Designer (F6, item 1) achou que um cartão branco envolve a página inteira (`.shell > main`) e os outros cartões ficam dentro dele: cartão dentro de cartão em todas as telas, e a 390 sobram cerca de 310 dos 390 px para o conteúdo. No Caixa Forte os cartões ficam direto no canvas cinza, com `shadow-sm` e raio 8. Protótipo descartável provou que tirar a moldura do `main` e dar sombra ao `.card` bastam.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Tirar o cartão que envolve a página inteira: o `main` fica sem fundo, borda, raio nem preenchimento, e os `.card` ficam direto no canvas com sombra `shadow-sm` e raio 8. Pronto quando eval_1 e eval_2 passam.

## Context

Só `src/app/globals.css`.

1. Remova a regra `.shell > main { ... }` inteira (fundo, borda, raio e `padding: 16px`). O `.shell` (largura máxima 1280, margem lateral de 16 px a 390 e de 24 px a partir de 900 px) não muda; atualize o comentário acima dele, que fala do "cartão (main)".
2. Token novo no `:root`, junto dos raios: `--shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);` (é uma sombra, não uma cor de texto nem de fundo; vale nos dois temas). A regra `.card` ganha `box-shadow: var(--shadow-sm);` e segue com fundo `--color-subtle`, borda e raio `var(--radius-lg)` (8 px).
3. A regra `.page { padding: 8px 16px; }` (o `main` de FinOps e Ingestão) passa a `.page { padding: 0; }`; sem isso o conteúdo dessas duas telas fica com 326 px a 390.
4. Nada mais muda: nenhum componente, nenhum teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 1 e seção 2:
nenhum .card tem ancestral .card, e o contêiner da página não tem borda nem fundo de cartão
A 390, o conteúdo tem ≥ 358 px de largura.
Cartões direto no canvas cinza. Sombra só shadow-sm; raio 8.
scrollWidth ≤ largura da janela nas 7 telas.

## Behavior

- **B-1** [pedido: "nenhum .card tem ancestral .card"] — THEN nas 7 telas, a 1440 e a 390, nos dois temas, nenhum `.card` visível tem ancestral `.card`.
- **B-2** [pedido: "o contêiner da página não tem borda nem fundo de cartão"] — THEN o `main` da página e o `.shell` têm fundo transparente, borda 0 e sombra nenhuma.
- **B-3** [pedido: "Sombra só shadow-sm; raio 8."] — THEN todo `.card` visível tem fundo `--color-subtle`, raio de 8 px e sombra diferente de `none`.
- **B-4** [pedido: "A 390, o conteúdo tem ≥ 358 px de largura."] — THEN a 390 a largura útil do `main` é de pelo menos 358 px, e `scrollWidth` não passa da janela nas 7 telas.
- **B-5** [pedido: "scrollWidth ≤ largura da janela nas 7 telas."] — THEN o axe `color-contrast` segue com 0 violações (o texto solto agora fica sobre o canvas) e os e2e `visual-geral`, `totais` e das telas seguem verdes.

## Testes por comportamento

B-1: `tests/e2e/sem-moldura.spec.ts` (SM-1). B-2: SM-2 e `tests/e2e/casca.spec.ts` (C5 e C6, migrado). B-3: SM-3. B-4: SM-4. B-5: `tests/e2e/visual-geral.spec.ts` (V2, V7), na conferência (fora do eval, por peso: o eval soma cerca de 4 min no total); no eval, `casca` e `tokens-tema`.

Base (mensagens medidas): SM-2 `Execuções 1440 light: main sem fundo (rgb(255, 255, 255))` (nome do campo `main`); SM-3 `Execuções 1440 light: cartão fora do padrão` (div[run-filtros] ... 8px none, sem sombra); SM-4 `Execuções 390 light: largura do conteúdo` (cerca de 310); SM-1 passa na base (guarda: o `main` não era `.card`); o `casca` C5 e C6 migrado falha na base (`Expected: "rgba(0, 0, 0, 0)"`, recebeu o fundo branco do `main`).

Migração dos e2e antigos: a suíte completa (430 e2e) rodou contra um protótipo descartável fora da árvore com esta mudança de CSS e só o `casca` C5 e C6 contradisse ("conteúdo num cartão sobre o canvas": esperava o `main` com fundo subtle, raio 8 e borda de 1 px). Foi migrado no spec antes do bind: C5 e C6 agora esperam o `main` transparente e sem borda (a largura máxima 1280, a margem de 16 a 24 e o canvas do `body` seguem iguais), sem perder nenhuma asserção de dado; a asserção de cartão passou para o SM-2 e o SM-3. Os demais 429 passaram sem mudança.

## Bordas

- entrada: n/a — só CSS; sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O
- real: n/a — dados fictícios nos testes; o supervisor confere as telas no navegador com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/sem-moldura.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sem-moldura.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/sem-moldura.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sem-moldura.spec.ts tests/e2e/casca.spec.ts tests/e2e/tokens-tema.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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

- Medida: SM-1 a SM-4 verdes; screenshots da conferência (Execuções, FinOps e execução 77, a 1440 e a 390, no claro).

## Anti-Patterns

- Nenhuma cor fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos dois blocos escuros.
- Nenhuma cor nova fixa: a sombra é o único `rgb(` novo e vive no token do `:root`.
- Não mude `.shell` nem os cartões internos além da sombra.

## Do-Not-Touch

- tests/
- src/app/layout.tsx
- src/components/
- .cvg/
- factory/

## Open Questions

(none)
