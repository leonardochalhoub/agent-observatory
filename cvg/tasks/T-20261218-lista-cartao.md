---
id: T-20261218-lista-cartao
title: "O item da lista de execuções cabe em 72 px, sem texto quebrado em coluna estreita"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Runs.tsx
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
signed_off_at: 2026-12-19T03:43:33Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2fd538d0901d235833acdd3e325acedc31a25a3c12aeaa8bd288752c0b8bd166
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T04:57:26Z
accepted_tier: 1
accepted_attempt_id: 4bc5046a-1170-43cf-9df5-26eec2ecab42
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2fd538d0901d235833acdd3e325acedc31a25a3c12aeaa8bd288752c0b8bd166
acceptance_record_digest: sha256:0dfb809434002d30ab4ae1cad3e5c3079bdad1e35ef86b2569eb0c7c25e31f2b
---

# "O item da lista de execuções cabe em ≤ 72 px, sem texto quebrado em coluna estreita"

> **Why:** A revisão do Designer (F6, item 8) e os screenshots da F6d mostraram que, com título longo, a coluna do projeto e dos selos fica estreita na coluna de 280 a 320 px da execução aberta (três zonas a 1440): o texto quebra uma letra por linha e um item chegou a cerca de 400 px (1740 px com a fixture de nomes longos). Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Todo item da lista de execuções tem no máximo 72 px a 1440, na página Execuções (lista larga) e na coluna estreita da execução aberta: o título numa linha com reticências, o projeto e o harness numa linha com reticências, a data curta ("dd/mm hh:mm") à direita, os selos e o custo sem quebra, e a linha toda segue como alvo único de clique. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Runs.tsx` (função `items` e `Selo`) e `src/app/globals.css` (bloco `.run-item`, perto da linha 193 a 231). A coluna estreita é `.zona-lista` (RunTabs), que renderiza o mesmo `Runs`.

1. `Runs.tsx`: importe `dataCurta` de `./format` (já existe: "dd/mm hh:mm"). O link `.run-nome` ganha `title={r.label}`; o span do projeto ganha `title` igual ao seu texto (`${r.repo} · ${SOURCE[r.source]}`); o span da data mostra `dataCurta(r.startedAt)` e leva `title={dateTime(r.startedAt)}`. `Selo` ganha a prop opcional `num` e o `title` com o texto inteiro; com `num`, o selo renderiza `<span>{num}</span><span className="selo-palavra"> {resto do texto sem o número}</span>` (worker, juiz e acima de 200k passam `num`; o selo de estado não). O texto completo continua no DOM (nome acessível).
2. `globals.css`: `.run-lista { container-type: inline-size; }` e o item vira linha de lista por container query, sem `@media (min-width: 901px)` (o `@media (max-width: 900px)` dos filtros e do alvo de 44 px a 390 fica):
   - base (coluna estreita): `.run-item` em grid de 2 colunas `minmax(0,1fr) auto`, `gap: 0 12px`, `align-items: center`, `padding: 0 12px`, `margin-top: 4px`, borda e raio como hoje, `position: relative`; linha 1: `.run-nome` (display block, `min-height: 24px`, `line-height: 24px`, `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`) e `.run-data` (`white-space: nowrap`, à direita); linha 2: `.run-projeto` (mesmas reticências, `line-height: 18px`) e `.run-custo` (`white-space: nowrap`); linha 3: `.run-selos` ocupa as 2 colunas, `display: flex; flex-wrap: nowrap; gap: 4px; overflow: hidden`, cada `.badge` com `min-width: 48px; text-align: center; white-space: nowrap; line-height: 18px`, e `.selo-palavra { font-size: 0 }` (só o número à vista);
   - `@container (min-width: 600px)`: 3 colunas `minmax(0,1fr) auto auto`, `padding: 6px 12px`; título nas colunas 1 e 2, data na 3; linha 2: projeto, selos (coluna 2, linha 2) e custo (coluna 3); `.selo-palavra { font-size: inherit }` e `.badge` com `min-width: 0`;
   - mantenha o que a F6b fez: alvo único (`.run-nome::after` com `inset: 0`), título sem sublinhado fora do hover da linha, anel de foco na linha (`:has(.run-nome:focus-visible)`), o custo por cima com `z-index: 1`.
3. Nenhuma cor nova: só tokens. Nenhum outro componente nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 8, e a tarefa F6e:
Título em 1 linha com reticências, o título inteiro no title; a data à direita, curta, sem quebrar, com a completa no title.
Projeto e harness numa linha com reticências, o texto inteiro no title; os selos e o custo à direita, sem quebrar.
a 1440, na lista real e na fixture de nomes longos, todo item tem altura ≤ 72 px
nenhum elemento de texto do item tem mais de 1 linha (medido com Range)
nenhum elemento de texto do item tem largura menor que 48 px
≥ 9 itens visíveis a 1440x900
a 390, o item cabe na largura, sem rolagem horizontal da página

## Behavior

- **B-1** [pedido: "todo item tem altura ≤ 72 px"] — THEN a 1440, com 30 execuções de título e projeto longos, todo item tem no máximo 72 px, na página Execuções e na coluna estreita da execução aberta.
- **B-2** [pedido: "nenhum elemento de texto do item tem mais de 1 linha"] — THEN nenhum texto do item (título, projeto, data, custo, selos) tem mais de 1 linha (Range) nem menos de 48 px de largura, nos dois lugares.
- **B-3** [pedido: "≥ 9 itens visíveis a 1440x900"] — THEN pelo menos 9 itens ficam inteiros à vista a 1440×900, nos dois lugares.
- **B-4** [pedido: "o título inteiro no title"] — THEN o título leva o texto inteiro no `title`, o projeto também, e a data mostra "dd/mm hh:mm" com a completa no `title`.
- **B-5** [pedido: "a 390, o item cabe na largura, sem rolagem horizontal da página"] — THEN a 390 a página não rola na horizontal e nenhum item passa da largura.
- **B-6** [pedido: "na lista real"] — THEN na lista real o item segue com 72 px ou menos a 1440, a linha toda abre a execução e os selos mantêm o texto completo no nome acessível.

## Testes por comportamento

B-1: `tests/e2e/lista-cartao.spec.ts` (LC-1, lista e zona). B-2: LC-2. B-3: LC-3. B-4: LC-4. B-5: LC-5 (guarda). B-6: LC-6 e LC-7 (guardas). Conferência (fora do eval, por peso): `lista*`, `execucoes*`, `detalhe*`, `grupo*`, `juiz*`, `procedencia*`, `layout*`, `tres-zonas*`, `detalhe-libera-centro*`, `controles-tipografia`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas): LC-1 (zona) `maior item` (recebeu 1740 px, esperava ≤ 72); LC-2 (zona) `textos com mais de 1 linha` (recebeu 80, com título em 6 linhas e projeto em 81); LC-3 (zona) `itens inteiros à vista` (recebeu 0, esperava ≥ 9); LC-4 `title` do título vazio (esperava o título inteiro). Passam na base, como guardas: LC-1, LC-2 e LC-3 na página Execuções (a lista larga já cabe), LC-5, LC-6 e LC-7.

Migração dos e2e antigos: a suíte da área (cerca de 70 arquivos: `lista*`, `execucoes*`, `exec-lista`, `detalhe*`, `grupo*`, `juiz*`, `procedencia*`, `layout*`, `tres-zonas*`, `controles-tipografia`, `totais`, `visual-geral` com o axe V7, `cartao*`, `execucao*`) rodou contra um protótipo descartável fora da árvore com esta mudança, somada às outras duas folhas da F6e; nenhum teste de lista, de execuções ou de layout contradisse a decisão (`lista-densa`, `lista-contrato`, `execucoes-lista`, `visual-geral` V8 e V9 verdes). Sem migração nesta folha.

## Bordas

- entrada: tests/e2e/lista-cartao.spec.ts (LC-2; título sem espaço e projeto com mais de 70 caracteres)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: tests/e2e/lista-cartao.spec.ts (LC-4; a data curta usa o `dataCurta` existente, no mesmo fuso do `dateTime`)
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere a lista real e a execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/lista-cartao.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-cartao.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/lista-cartao.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-cartao.spec.ts tests/e2e/lista-densa.spec.ts tests/e2e/execucoes-lista.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
