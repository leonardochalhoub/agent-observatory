---
id: T-20261219-abas-uma-linha
title: "Abas do detalhe numa linha, com sublinhado e fixas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Detail.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T11:50:00Z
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
signed_off_at: 2026-12-19T11:14:09Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T12:00:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8bc3267a742a11c276449aea243c9a219852aaee386d2b697861b54f3f564ad7
accepted_tier: 1
accepted_attempt_id: 59ad4782-24f7-4cdb-818c-389326035b58
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8bc3267a742a11c276449aea243c9a219852aaee386d2b697861b54f3f564ad7
acceptance_record_digest: sha256:9a919fec06d1794afadd660541d658682645fd29b29c18be6df6fa7711eeb147
---

# "Abas do detalhe numa linha, com sublinhado e fixas"

> **Why:** Revisão do Designer (F6g, seção 2): as 5 abas do detalhe, com padding largo, quebram em 2 linhas e "Tokens" cai sozinha. Decisão do coordenador: só as abas do detalhe deixam o "selecionado com fundo ink" da F6a e passam ao estilo sublinhado. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O tablist do detalhe fica numa linha só, no estilo sublinhado (ativa com 2 px em ink), rótulos curtos (Resumo, Contexto, E/S, Decisões, Tokens), fixo no topo do painel que rola, sem quebra de linha (rola na horizontal se faltar espaço) e com alvo de 44 px a 390. Teclado e papéis ARIA seguem. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Detail.tsx` (função `DetalheAgente`, constante `ABAS`) e `src/app/globals.css`.

1. `Detail.tsx`:
   - O item `io` de `ABAS` passa a `label: "E/S"`, com `nome: "E/S, entrada e saída"` e `dica: "Entrada e saída"`; o botão da aba ganha `aria-label={nome}` e `title={dica}` só quando existem (o nome acessível sempre contém o texto visível). Os outros rótulos não mudam.
   - O `div` que envolve o `role="tablist"` sai: o tablist vira filho direto do corpo rolável (`.detalhe-corpo`), para o `position: sticky` valer. Ele ganha `className="abas-detalhe"`. Teclado (`teclas`), `role`, `id`, `aria-selected`, `aria-controls` e `tabIndex` ficam como estão.
2. `globals.css` (só tokens, nenhuma cor nova), regras novas no fim:
   - `.abas-detalhe`: `position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: nowrap; gap: 0; overflow-x: auto; scroll-snap-type: x proximity; background: var(--color-subtle); border-bottom: 1px solid var(--color-border); margin: 0 -16px; padding: 0 16px;` (o fundo é o do painel; a margem negativa compensa o padding de 16 px do `.detalhe-corpo`).
   - `.abas-detalhe [role="tab"]`: `flex: none; scroll-snap-align: start; white-space: nowrap; font-size: 13px; padding: 8px 10px; min-height: 32px; background: transparent; border: 0; border-bottom: 2px solid transparent; border-radius: 0; color: var(--color-muted); box-shadow: none;`.
   - `.abas-detalhe [role="tab"][aria-selected="true"]`: `background: transparent; color: var(--color-ink); border-bottom-color: var(--color-ink); box-shadow: none;`.
   - `@media (max-width: 899px) { .abas-detalhe [role="tab"] { min-height: 44px; } }`.
3. As outras abas da tela (Arquitetura, Linha do tempo, Tabela, Detalhe da execução) continuam como estão, com fundo ink no selecionado.
4. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Revisão do Designer (F6g, seção 2) e a tarefa F6g, folha 2:
Uma linha só em tablist, sem caixas pretas, no estilo sublinhado.
Rótulos curtos: Resumo, Contexto, E/S, Decisões e Tokens.
Nome acessível do E/S: aria-label E/S, entrada e saída e title Entrada e saída.
Nunca quebra linha.
Setas, Home e End movem o foco entre as abas.
O tablist fica sticky no topo do painel.
A 390, o mesmo componente, com alvo de 44 px de altura.
A aba Resumo continua aberta por padrão.

## Behavior

- **B-1** [pedido: "Uma linha só em tablist, sem caixas pretas, no estilo sublinhado"] — THEN a 1440 (painel de 380 px) e a 390 as 5 abas têm o mesmo `offsetTop`, e a 320 também; a aba ativa tem borda inferior de 2 px em ink, texto ink e fundo sem preenchimento; as inativas, borda inferior transparente e texto muted com contraste ≥ 4,5:1; 13 px e padding 8 × 10.
- **B-2** [pedido: "Rótulos curtos: Resumo, Contexto, E/S, Decisões e Tokens"] — THEN os textos visíveis das abas são exatamente esses, nessa ordem.
- **B-3** [pedido: "Nome acessível do E/S: aria-label E/S, entrada e saída"] — THEN a aba E/S tem `aria-label` "E/S, entrada e saída" e `title` "Entrada e saída"; o nome acessível de toda aba contém o texto visível.
- **B-4** [pedido: "Nunca quebra linha"] — THEN o tablist tem `flex-wrap: nowrap`; a 1440 `scrollWidth` ≤ `clientWidth`.
- **B-5** [pedido: "Setas, Home e End movem o foco entre as abas"] — THEN só a ativa tem `tabindex` 0, setas, Home e End movem foco e seleção, e cada aba liga a um `tabpanel` por `aria-controls` e `aria-labelledby`.
- **B-6** [pedido: "O tablist fica sticky no topo do painel"] — THEN com o painel rolado, o tablist continua no topo do corpo (top = 0), com o fundo do painel e borda inferior de 1 px.
- **B-7** [pedido: "alvo de 44 px de altura"] — THEN a aba tem altura ≥ 32 px a 1440 e ≥ 44 px a 390.
- **B-8** [pedido: "A aba Resumo continua aberta por padrão"] — THEN ao abrir o detalhe, Resumo está com `aria-selected` verdadeiro.

## Testes por comportamento

B-1: `tests/e2e/abas-uma-linha.spec.ts` AU-1, AU-2, AU-3. B-2: AU-1. B-3: AU-7. B-4: AU-2. B-5: AU-4 (e `abas-detalhe` AD-5). B-6: AU-5. B-7: AU-6. B-8: AU-7 (e `abas-detalhe` AD-2). Conferência (fora do eval, por peso): `abas*`, `detalhe*`, `passos*`, `arvore*`, `spans*`, `procedencia*`, `layout*`, `controles-tipografia`, `idioma`, `tres-zonas*`, `totais`, `visual-geral` (axe V7).

Base (mensagens medidas): AU-1 `toHaveText` (recebeu "Entrada e saída"); AU-2 `a 320: offsetTop 87,87,87,112,112` (esperava 1 valor); AU-3 `Expected: 2 / Received: 1`; AU-5 `tablist a -300 px do topo do painel` (esperava ≤ 1); AU-6 `Received: 25.59375` (esperava ≥ 32); AU-7 `aria-label` esperado "E/S, entrada e saída", recebeu "". AU-4 passa na base (guarda: teclado e ARIA já existem).

Migração dos e2e antigos (antes do bind, sem perder asserção): `abas-detalhe` AD-2, `detalhe-c` C-1 e `idioma` trocam "Entrada e saída" por "E/S" (rótulo curto, decisão do coordenador); `controles-tipografia` CT-1 e CT-2 excluem `[data-testid^="detail-tab-"]` do "selecionado com fundo ink" e do "repouso com fundo subtle e borda" (só as abas do detalhe; os outros controles seguem). A suíte da área (100 testes: `abas*`, `detalhe*`, `passos*`, `arvore*`, `spans*`, `procedencia*`, `layout*`, `controles-tipografia`, `idioma`, `tres-zonas*`, `totais`, `visual-geral`) rodou verde contra um protótipo descartável fora da árvore; nenhum outro teste contradisse.

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere o detalhe de um worker da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/abas-uma-linha.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abas-uma-linha.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/abas-uma-linha.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/abas-uma-linha.spec.ts tests/e2e/abas-detalhe.spec.ts tests/e2e/detalhe-c.spec.ts tests/e2e/controles-tipografia.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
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
