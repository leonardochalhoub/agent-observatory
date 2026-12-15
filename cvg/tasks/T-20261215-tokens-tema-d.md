---
id: T-20261215-tokens-tema-d
title: "Tokens do Caixa Forte, fonte Geist e tema no globals.css (d)"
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
  - src/app/layout.tsx
  - tests/e2e/tokens-tema.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/tokens-tema.spec.ts
source_note: "(none)"
created: 2026-12-15T15:19:27Z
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
signed_off_at: 2026-12-15T15:20:15Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-15T15:30:05Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:16e854d97f440efe256c67d22a534cb72c6e932259d4a603650f1bd3fe541363
accepted_tier: 1
accepted_attempt_id: ed1aa933-4cc3-444d-8f39-271f5bc04d39
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:16e854d97f440efe256c67d22a534cb72c6e932259d4a603650f1bd3fe541363
acceptance_record_digest: sha256:5f8c5c1e9b5e6cc76d08bc6448c5fb5d8f472ba4d6db29c285a31d0d41926488
---

# "Tokens do Caixa Forte, fonte Geist e tema no globals.css (d)"

> **Why:** o painel usa system-ui, fundo branco chapado e cores soltas; a F1 do front-end (SPEC_FRONTEND_PAINEL_V1, seção 2) leva a linguagem visual do Caixa Forte, e tudo que vem depois (casca, estados, telas) usa estes tokens.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o c2 do executor (Haiku 5.5 high) deixou o código verde, mas o teste T1 que escrevi comparava `#000000` com o valor computado, que o minificador do CSS encurta para `#000`: erro de teste meu
- correcao: teste T1 compara cor na forma longa (commit anterior); o patch do c2 fica de referência fora do repositório e o executor refaz o código
- skill: lição em `factory/LESSONS.md` (valor computado de CSS custom property vem minificado) e a do comentário inline no frontmatter

## Goal

`src/app/globals.css` define, nos temas claro e escuro, as CSS variables do Caixa Forte (`--color-canvas`, `--color-subtle`, `--color-border`, `--color-muted`, `--color-body`, `--color-strong`, `--color-ink`, `--color-income`, `--color-expense`, `--color-warn`, `--chart-1` a `--chart-8`, `--radius-sm|md|lg`); os nomes antigos (`--bg`, `--panel`, `--fg`, `--muted`, `--border`, `--accent`, `--bad`, `--good`) viram alias deles, para nenhum componente mudar. `layout.tsx` carrega Geist Sans e Geist Mono por `next/font/google`. Números em `tabular-nums`; nenhuma animação nem transição. Pronto quando `eval_1` passa.

## Context

- Referência só de leitura: `/home/leochalhoub/caixa-forte-app/app/globals.css` (valores) e `app/layout.tsx` (fonte). Copiar valores, não classes: o painel usa CSS simples, sem Tailwind.
- Valores exatos estão em `tests/e2e/tokens-tema.spec.ts` (constantes LIGHT e DARK). O raio é 4, 6 e 8 px.
- Os dois mecanismos de tema que já existem ficam: `prefers-color-scheme: dark` com `:root:not([data-theme="light"])`, e `:root[data-theme="dark"]`. O botão Tema não muda.
- Alias sugerido: `--bg` = `--color-subtle`, `--panel` = `--color-canvas`, `--fg` = `--color-body`, `--muted` = `--color-muted`, `--border` = `--color-border`, `--accent` = `--color-strong`, `--bad` = `--color-expense`, `--good` = `--color-income`. `body` usa `background: var(--color-canvas)`.
- Fonte: `Geist({ subsets: ["latin"], variable: "--font-geist-sans" })` e `Geist_Mono({ ..., variable: "--font-geist-mono" })` de `next/font/google`, classes no `<html>`; `body` usa `var(--font-geist-sans)` com system-ui de reserva; `pre`, `code` e `.mono` usam `var(--font-geist-mono)`. O build baixa a fonte e a serve local (a CSP `default-src 'self'` já basta); não alargue a CSP.
- `body` leva `font-variant-numeric: tabular-nums`.
- A animação `pulse` do grafo (`.link.active`) é da F4: não mexa nela. Fora dela, nenhuma animação nem transição nova.

## Pedido do dono

"deixar todo o site bonito, profissional e funcional, nos moldes do Caixa Forte. Do jeito que está agora está muito feio, muito mal feito."
"CSS variables do Caixa Forte em globals.css, nos temas claro e escuro"
"Geist Sans e Geist Mono com next/font/google"
"tabular-nums para números; nenhuma animação nem transição"

## Behavior

- **B-1** [pedido: "CSS variables do Caixa Forte em globals.css, nos temas claro e escuro"] — GIVEN o tema claro (sistema ou `data-theme="light"`) WHEN a página abre THEN as variables de cor, `--chart-1..8` e raios do tema claro têm os valores do Caixa Forte; os nomes antigos continuam definidos como alias.
- **B-2** [pedido: "CSS variables do Caixa Forte em globals.css, nos temas claro e escuro"] — GIVEN o tema escuro (sistema sem `data-theme`, ou `data-theme="dark"`) WHEN a página abre THEN as mesmas variables têm os valores escuros; `data-theme` vence o tema do sistema nos dois sentidos; o fundo do body é o canvas do tema.
- **B-3** [pedido: "Geist Sans e Geist Mono com next/font/google"] — GIVEN qualquer tela WHEN renderiza THEN a fonte computada do body é Geist e a Geist Mono está disponível em `--font-geist-mono`; ambas carregadas.
- **B-4** [pedido: "tabular-nums para números; nenhuma animação nem transição"] — GIVEN qualquer tela da casca WHEN medida THEN o body tem `tabular-nums` e nenhum elemento tem `animation-name` diferente de none nem `transition-duration` maior que 0.

## Testes por comportamento

B-1: T1, T3, T6; B-2: T2, T3, T4, T6; B-3: T4; B-4: T5. Todos em `tests/e2e/tokens-tema.spec.ts`.

## Bordas

- entrada: n/a — não há entrada do usuário nem URL nova
- legado: `tests/e2e/tokens-tema.spec.ts` (T6, nomes antigos como alias) e a conferência dos e2e existentes (tema, layout)
- colisao: `tests/e2e/tokens-tema.spec.ts` (T3, `data-theme` contra o tema do sistema)
- tempo: n/a — sem estado assíncrono
- falha: n/a — a fonte tem reserva system-ui; só CSS
- real: `tests/e2e/tokens-tema.spec.ts` (servidor de produção real com a fixture)

## Rótulos

- Tema

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/tokens-tema.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokens-tema.spec.ts tests/e2e/tema.spec.ts --max-failures=2; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: T1 a T6 de tokens-tema mais a regressão do tema
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 25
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
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só CSS e layout.

## Observability Hooks

- Screenshot da prévia nos dois temas.

## Anti-Patterns

- Não use Tailwind nem `@import "tailwindcss"`: o painel segue em CSS simples.
- Não renomeie classes nem mexa em componentes: os nomes antigos viram alias.
- Não alargue a CSP nem baixe fonte à mão: use `next/font/google`.

## Do-Not-Touch

- Os testes já escritos: o código é que muda para eles.
- src/components
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
