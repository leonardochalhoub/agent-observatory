---
id: T-20261218-tabela-viewport
title: "A Tabela termina na tela"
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
signed_off_at: 2026-12-19T01:54:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0ba291f48742adee7696140eea546129bf0149493e6475122bcc0d9a6c56b054
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T02:31:46Z
accepted_tier: 1
accepted_attempt_id: 04a8c00b-f7eb-4ad0-bb23-cd021dc3d04c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0ba291f48742adee7696140eea546129bf0149493e6475122bcc0d9a6c56b054
acceptance_record_digest: sha256:d468c06b1000bc621e2ffc59de69b29314eb4b9b36338d4b9a58770f25c1dd72
---

# "A Tabela termina na tela: rola dentro do contêiner e a última linha aparece inteira"

> **Why:** A revisão do Designer (F6, item 4) achou que a área de rolagem da Tabela corta a última linha ao meio e que a tabela convive com a rolagem da página. Hoje o contêiner tem `max-height: 70vh`, sem relação com o que fica acima dele: a 1440×900 sobram 113 px de tela vazios abaixo da tabela e a 1280×720, 82 px. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

O contêiner de rolagem da Tabela termina dentro da janela (sem sobra grande abaixo e sem passar da borda), a 1440×900 e a 1280×720; rolado até o fim, a última linha aparece inteira; a 390 a tabela rola na horizontal dentro do contêiner e a página não estoura; a paginação (30 à vista) segue. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Tabela.tsx` e `src/app/globals.css` (regra `.tabela-rolagem`, perto da linha 312).

1. `Tabela.tsx`: `useRef<HTMLDivElement>` no `div.tabela-rolagem` (mantendo `data-testid`). Um `useLayoutEffect` (sem dependências, ao montar) mede `ref.current.getBoundingClientRect().top + window.scrollY` e grava em `ref.current.style.setProperty("--tabela-topo", `${valor}px`)`; refaz a medida no evento `resize` da janela e remove o ouvinte na saída. Nada mais muda no componente.
2. `globals.css`: `.tabela-rolagem { overflow: auto; max-width: 100%; max-height: max(240px, calc(100svh - var(--tabela-topo, 160px) - 16px)); }` (troca o `max-height: 70vh`). O piso de 240 px vale para janelas baixas e para o 390, em que o cabeçalho da execução ocupa boa parte da tela.
3. Nenhuma cor nova: só tokens. Nenhum outro componente nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 4, e a tarefa F6d:
O contêiner da tabela termina dentro da viewport (sem rolagem dupla da página e da tabela) e, rolado até o fim, a última linha aparece inteira.
A 390, a tabela rola na horizontal dentro do contêiner, sem estourar a página.
a 1440x900 e a 1280x720, o getBoundingClientRect().bottom do contêiner é ≤ innerHeight
rolado até o fim, o bottom da última linha é ≤ o bottom do contêiner
a 390, document.documentElement.scrollWidth ≤ 390
a paginação da F5b continua funcionando

## Behavior

- **B-1** [pedido: "O contêiner da tabela termina dentro da viewport"] — THEN a 1440×900 e a 1280×720, o `bottom` do contêiner é ≤ `innerHeight` e a sobra abaixo dele é de no máximo 40 px, com a tabela rolando dentro do contêiner (fixture com 28 linhas).
- **B-2** [pedido: "rolado até o fim, o bottom da última linha é ≤ o bottom do contêiner"] — THEN rolado até o fim, o `bottom` da última linha é ≤ o `bottom` útil do contêiner (nos dois tamanhos).
- **B-3** [pedido: "a 390, document.documentElement.scrollWidth ≤ 390"] — THEN a 390 a página não estoura e a tabela rola na horizontal dentro do contêiner.
- **B-4** [pedido: "a paginação da F5b continua funcionando"] — THEN com 60 linhas, 30 ficam à vista, "Mais 30 itens" abre as outras 30 e a última fica visível.

## Testes por comportamento

B-1: `tests/e2e/tabela-viewport.spec.ts` (TV-1, 1440×900 e 1280×720). B-2: TV-2. B-3: TV-3 e `tests/e2e/tabela-fixa.spec.ts` (TF-1). B-4: TV-4. Conferência (fora do eval, por peso): `tabela*`, `layout*`, `tres-zonas*`, `execucao*`, `detalhe*`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas): TV-1 `sobra de tela abaixo do contêiner` (recebeu 136,4 a 1440×900 e 82,4 a 1280×720, esperava ≤ 40); TV-2, TV-3, TV-4 e TF-1 passam na base (guardas: a última linha já cabe no contêiner; a regra nova não pode piorar).

Migração dos e2e antigos: a suíte da área (143 testes) rodou contra um protótipo descartável fora da árvore com esta mudança (somada às folhas anteriores); nenhum teste antigo contradisse a decisão (`tabela-fixa` TF-1 a 1440 e 390, `layout`, `tres-zonas`, `execucao*`, `detalhe*`, `totais`, `visual-geral` verdes). Sem migração.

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
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/tabela-viewport.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tabela-viewport.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/tabela-viewport.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tabela-viewport.spec.ts tests/e2e/tabela-fixa.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/linhas-densas.spec.ts --max-failures=3; }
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
