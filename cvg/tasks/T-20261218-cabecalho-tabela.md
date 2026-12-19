---
id: T-20261218-cabecalho-tabela
title: "O cabeçalho da Tabela parece cabeçalho, não botão"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Tabela.tsx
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
signed_off_at: 2026-12-18T23:58:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:da66eb33651d7e73dd73ea7c513ff1d96402e265c6ec6c9dc435c63166a37c20
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T00:31:09Z
accepted_tier: 1
accepted_attempt_id: 06855baf-6d34-4f0b-940a-bf6cbd6b541f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:da66eb33651d7e73dd73ea7c513ff1d96402e265c6ec6c9dc435c63166a37c20
acceptance_record_digest: sha256:97f66e6b589183389ce44723e0ea01599988d6f92dc90478d5dc134fb058fcf6
---

# "O cabeçalho da Tabela parece cabeçalho de tabela, não botão"

> **Why:** A revisão do Designer (F6, item 4) achou que os cabeçalhos da Tabela da execução têm borda de botão (o `th` e o `button` dentro dele levam a borda e o fundo do botão global) e rótulos de 14 px que quebram em 2 linhas. A ordenação e o `aria-sort` já existem; falta tirar a cara de botão, marcar a coluna ordenada com uma seta discreta e manter o cabeçalho fixo. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O cabeçalho da Tabela (`th` e o botão dentro dele) não tem borda nem fundo próprio, o rótulo tem 12 px na cor `muted`, uma seta discreta marca a coluna ordenada, o `aria-sort` e a ordenação por clique, Enter e Espaço seguem como estão e o cabeçalho continua fixo ao rolar. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Tabela.tsx` e `src/app/globals.css` (bloco `.tabela-rolagem`, perto da linha 312).

1. `Tabela.tsx`: dentro do `button` do cabeçalho, depois do rótulo, quando `ordem?.coluna === c.id`, um `<span className="seta" aria-hidden="true">` com "▲" (asc) ou "▼" (desc). Só a coluna ordenada tem a seta. O nome acessível do botão não muda (o span é `aria-hidden`). Nada mais muda no componente: `aria-sort` (`ariaSort`), `proximaOrdem` e as células ficam como estão.
2. `globals.css`, no bloco `.tabela-rolagem`:
   - `th`: `border: 0`; `padding: 6px 8px`; fonte de 12 px, peso 500, cor `var(--color-muted)`, `white-space: nowrap`; a divisória de baixo vira `box-shadow: inset 0 -1px 0 var(--color-border)` (continua `position: sticky; top: 0` com o fundo `var(--color-subtle)`). A regra `:is(th, td)` com `border-width: 0 1px 1px 0` passa a valer só para `td`.
   - `th button`: `border: 0; background: transparent; padding: 0; min-height: 0; border-radius: 0; font: inherit; color: inherit` (fonte e cor herdadas do `th`).
   - `th button .seta`: `margin-left: 4px; font-size: 10px`.
   - O anel de foco global (`:focus-visible`, 2 px) continua valendo no botão: não o remova.
3. Nenhuma cor nova: só tokens (`--color-muted`, `--color-border`, `--color-subtle`). Nenhum outro componente nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 4, e a tarefa F6d:
O cabeçalho deixa de parecer botão: sem borda nem fundo de botão, texto de rótulo (12 px, muted), seta de ordenação discreta.
A coluna ordenada tem aria-sort no th; a ordenação continua pelo teclado (Enter e Espaço) com foco visível.
O cabeçalho fica fixo ao rolar a tabela.
nenhum th (nem o botão dentro dele) tem borda computada nem fundo diferente do cabeçalho
clicar ou apertar Enter num cabeçalho troca o aria-sort e a ordem das linhas

## Behavior

- **B-1** [pedido: "nenhum th (nem o botão dentro dele) tem borda computada nem fundo diferente do cabeçalho"] — THEN nenhum `th` do cabeçalho nem o botão dentro dele tem borda computada (as quatro larguras são 0) e o botão não tem fundo diferente do `th`, a 1440 nos dois temas.
- **B-2** [pedido: "texto de rótulo (12 px, muted), seta de ordenação discreta"] — THEN o botão de todo cabeçalho tem fonte de 12 px na cor do token `--color-muted` e o rótulo cabe numa linha; só a coluna ordenada tem a seta.
- **B-3** [pedido: "clicar ou apertar Enter num cabeçalho troca o aria-sort e a ordem das linhas"] — THEN clique e Enter trocam o `aria-sort` do `th` (ascendente, descendente) e a ordem das linhas; as outras colunas ficam `none`.
- **B-4** [pedido: "a ordenação continua pelo teclado (Enter e Espaço) com foco visível"] — THEN o botão focado por teclado tem anel de 2 px visível e Espaço também ordena.
- **B-5** [pedido: "O cabeçalho fica fixo ao rolar a tabela"] — THEN rolada a tabela, o `th` continua no topo do contêiner (distância ≤ 2 px).

## Testes por comportamento

B-1: `tests/e2e/tabela-cabecalho.spec.ts` (CH-1, claro e escuro). B-2: CH-2 e CH-3 (a seta). B-3: CH-3 e `tests/e2e/tabela-b.spec.ts` (TB-1). B-4: CH-4. B-5: CH-5 e `tests/e2e/tabela-fixa.spec.ts` (TF-1). Guarda da migração: `tests/e2e/controles-tipografia.spec.ts` (CT-1). Conferência (fora do eval, por peso): `tabela*`, `layout*`, `tres-zonas*`, `execucao*`, `detalhe*`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas): CH-1 `elementos do cabeçalho com borda` (recebeu `["TH","BUTTON"]`, esperava `[]`); CH-2 `tamanho do rótulo` (recebeu `["14px"]`); CH-3 `toHaveCount` do `.seta` (esperava 1, recebeu 0); CH-4, CH-5, TB-1 e TF-1 passam na base (guardas).

Migração dos e2e antigos: a suíte da área (143 testes: `tabela*`, `layout*`, `tres-zonas*`, `execucao*`, `detalhe*`, `totais`, `visual-geral`, `procedencia`, `controles-tipografia` e outros) rodou contra um protótipo descartável fora da árvore com esta mudança; contradisse só `controles-tipografia` CT-1 (`Tabela 1440 light: fundo diferente de --color-subtle`: o botão do cabeçalho agora é transparente), migrado no spec antes do bind: o seletor `REPOUSO` ganhou `:not(thead th button)` (o rótulo do cabeçalho da Tabela deixa de ser "botão secundário"); CT-1 passa na base com a migração (guarda). Nenhuma asserção de dado mudou.

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere a Tabela da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/tabela-cabecalho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tabela-cabecalho.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/tabela-cabecalho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tabela-cabecalho.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/tabela-fixa.spec.ts tests/e2e/controles-tipografia.spec.ts --max-failures=3; }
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

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
