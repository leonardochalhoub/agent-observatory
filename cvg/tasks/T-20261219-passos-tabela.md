---
id: T-20261219-passos-tabela
title: "Passos da execução em tabela densa, com a linha clicável"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Spans.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T13:20:00Z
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
signed_off_at: 2026-12-19T12:30:10Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T13:21:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:057b4189acc44336875e676d4d7c42303f96629514e64bd0a8e45157f3cdc107
accepted_tier: 1
accepted_attempt_id: b4519d01-b340-4a5b-a5a9-a5b06d33d9f6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:057b4189acc44336875e676d4d7c42303f96629514e64bd0a8e45157f3cdc107
acceptance_record_digest: sha256:d3cb27a923a5a8ae81554cebe104cb94728841d8c6d1d8da0e080e232464f1e7
---

# "Passos da execução em tabela densa, com a linha clicável"

> **Why:** Revisão do Designer (F6g, seção 1): a lista de Passos abaixo do grafo é uma lista aninhada com bolinha, "Detalhe" repetido em cada linha, barras pretas e traços soltos. Esta folha troca a lista por uma tabela densa; o trilho de duração e os grupos recolhíveis ficam para a F6h. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Em `Spans.tsx`, a lista de Passos vira uma tabela (Tipo, Nome ou modelo, Duração, Tokens, Equivalente), a linha inteira é o alvo (teclado e mouse) e o botão "Detalhe", as barras e as bolinhas saem. Nenhum passo, duração, token ou valor some. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Spans.tsx` e `src/app/globals.css`. Em `Spans.tsx` ficam como estão: `onlyCalls`, `timeBars` (exportada; o trilho volta na F6h; um teste de unidade a usa), `filterSpans`, `Detail` (entrada e saída) e a parte de cima de `Spans` (título, total, handoff, filtros "Tipo de passo" e "Só erros", mensagem "Nenhum passo com este filtro."). Saem `text`, `Track`, `ToolDetail` e `list`.

1. **Tabela** (`list`, usada por `Capped`, que chama `render` duas vezes):
   - Cada chamada devolve `<div className="passos-rolagem"><table className="passos">`. A tabela com a 1ª linha dos passos mostrados leva `<caption className="sr-only">Passos da execução</caption>` e `<thead>` com cinco `<th scope="col">`: "Tipo", "Nome ou modelo", "Duração", "Tokens", "Equivalente" (nunca "Custo": a regra E-LABEL de `totais.spec.ts` proíbe a palavra em toda tela). A tabela de "Mais N itens" tem só `<caption className="sr-only">Mais passos, nas mesmas colunas</caption>` e `<tbody>`.
   - Uma `<tr>` por passo: `data-testid="span"`, `data-span-id`, `data-depth`, `data-handoff` (como hoje). Detalhe aberto = outra `<tr data-testid="span-detalhe">` logo depois, com uma `<td colSpan={5}>`; ela não tem `data-testid="span"`.
2. **Células** (cada uma com `data-coluna`):
   - `tipo`: `<span className="badge">{kind}</span>`.
   - `nome`: `title` com o nome completo; texto do nome; para `ferramenta` e `agente`, depois dele ` · ` e o status (ou "status não registrado"); se `inferred`, ` · (inferida)`; se `handoff`, ` · handoff` (os acréscimos em `<span className="muted">`). Recuo: `paddingLeft` de `8 + min(depth, 2) * 16` px, em estilo inline.
   - `duracao`: o `Num` da duração (mesmas fontes de antes: agente por `runs`, os outros por `step`), ou "não registrada"; vazia em julgamento, gate, contexto e decisão.
   - `tokens`: só em `modelo`: o `Num` do total (`src={{ field: "total", call: s.call }} field="total"`) com o número em pt-BR, ou "não registrados".
   - `equivalente`: só em `modelo`: sem preço, o texto "equivalente não registrado"; com preço, o `Num` de `usd(nano, 0)` (`field: "usd", call: s.call`), exceto nas chamadas de `onlyCalls` (única do agente: o valor já está no cartão), que ficam vazias.
3. **Linha clicável:** só `agente`, `modelo` e `ferramenta` abrem detalhe (os outros tipos não têm `tabIndex` nem clique). Estado `aberto: string | null` em `Spans` (um por vez); clicar ou Enter/Espaço (com o foco na própria linha, `preventDefault`) alterna. Clique em `button`, `a` ou `input` dentro da linha não alterna (os números de procedência continuam abrindo a fonte). A linha tem `tabIndex={0}`, `aria-expanded` e, aberta, `aria-current="true"`. O detalhe é o de antes: temperatura e fonte (só `modelo`, via `temperature(s.name)`) e `Detail` (Entrada e Saída).
4. **CSS** (`globals.css`, só tokens, nenhuma cor nova): tabela `.passos` com `width: 100%; min-width: 640px; table-layout: fixed; border-collapse: collapse; font-size: 13px`; `th` e `td` sem borda, só `border-bottom: 1px solid var(--color-border)`, padding vertical 7 px e horizontal 8 px (a 899 px ou menos, vertical 14 px); `th` com fundo `--color-subtle`, 12 px, peso 500, `--color-muted`; larguras de coluna 96, flexível, 90, 120 e 190 px; `td { white-space: nowrap }` e o nome com `overflow: hidden; text-overflow: ellipsis`; colunas 3 a 5 à direita com `tabular-nums`; `.passos-rolagem { overflow-x: auto; max-width: 100% }`. Primeira `td` com `border-left: 3px solid transparent`, e `var(--color-ink)` quando `tr[aria-current="true"]`. `tr[tabindex]`: cursor pointer, hover com fundo `--color-subtle`, `:focus-visible` com `outline: 2px solid var(--color-strong); outline-offset: -2px`. `.badge` dentro da tabela sem margem. Linha de detalhe com texto normal (quebra), fundo `--color-subtle` e alinhada à esquerda.
5. Sem lista (`ul`/`li`), sem barras, sem `<button>Detalhe`. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Revisão do Designer (F6g, seção 1) e a tarefa F6g, folha 3:
Tabela densa com role table, não lista: colunas Tipo, Nome ou modelo, Duração, Tokens e Custo, sem coluna Detalhe.
A linha inteira é clicável e o Detalhe sai.
A linha é um único alvo com tabindex 0, Enter e Espaço abrem o detalhe.
Foco visível com anel de 2 px, hover com fundo subtle.
Selecionada: borda esquerda de 3 px na cor ink e aria-current.
Cabeçalho com th scope col, caption oculta Passos da execução, números à direita com tabular-nums.
Nenhum elemento da lista tem fundo preto ou ink, exceto o estado selecionado. Nenhum li tem list-style diferente de none.
Zero botões Detalhe dentro da lista.
A hierarquia aparece só pelo recuo de 16 px por nível, até 2 níveis.
A 1440, cada linha tem altura de 32 a 44 px e não há rolagem horizontal.
Todo passo que existia antes está na tabela, com a mesma duração, os mesmos tokens e o mesmo custo.
Abrir um passo pelo teclado mostra o mesmo detalhe que o antigo botão Detalhe abria.
Os controles Tipo de passo e Só erros continuam como estão nesta folha.

## Behavior

- **B-1** [pedido: "Tabela densa com role table, não lista"] — THEN Passos é um `table` com nome "Passos da execução", cabeçalhos "Tipo", "Nome ou modelo", "Duração", "Tokens" e "Equivalente" com `scope="col"`; não há `li` na seção.
- **B-2** [pedido: "Zero botões Detalhe dentro da lista"] — THEN nenhum `button` da seção tem o texto "Detalhe" e não há `span-track` nem `span-bar`.
- **B-3** [pedido: "Todo passo que existia antes está na tabela, com a mesma duração, os mesmos tokens e o mesmo custo"] — THEN as linhas da tabela têm os `data-span-id` da API, na ordem, e as células de duração, tokens e equivalente mostram os valores de antes (inferida, handoff, status, "não registrados", "equivalente não registrado").
- **B-4** [pedido: "Enter e Espaço abrem o detalhe"] — THEN Enter e Espaço na linha de ferramenta, agente ou modelo abrem o mesmo Entrada e Saída (e a temperatura, no modelo) que o botão abria; só um aberto por vez.
- **B-5** [pedido: "Selecionada: borda esquerda de 3 px na cor ink e aria-current"] — THEN a linha aberta tem `aria-current="true"` e `aria-expanded="true"`, a primeira célula com borda esquerda de 3 px em ink; nenhum fundo ink na lista.
- **B-6** [pedido: "Foco visível com anel de 2 px, hover com fundo subtle"] — THEN a linha focada tem outline de ao menos 2 px.
- **B-7** [pedido: "A 1440, cada linha tem altura de 32 a 44 px e não há rolagem horizontal"] — THEN a 1440 as 30 linhas à vista medem de 32 a 44 px e `scrollWidth` ≤ `innerWidth`; números à direita com `tabular-nums`.
- **B-8** [pedido: "A hierarquia aparece só pelo recuo de 16 px por nível, até 2 níveis"] — THEN a célula de nome recua 16 px por nível até o nível 2; a 390 cada linha tem ao menos 44 px e a página não estoura.
- **B-9** [pedido: "Os controles Tipo de passo e Só erros continuam como estão nesta folha"] — THEN o filtro por tipo e "Só erros" mantêm os ancestrais, "Nenhum passo com este filtro." aparece sem resultado, 30 linhas à vista e "Mais N itens" mostra o resto.

## Testes por comportamento

B-1 a B-3: `tests/e2e/passos-tabela.spec.ts` PT-1, PT-2 (e `spans` S1, `span-kinds`, `passos-fonte` P1 a P10, `total-handoff` E1 a E4, `rotulos-grafo` R3, `detalhe-abas`). B-4, B-5: PT-3 (e `spans` "ferramenta, agente e modelo abrem entrada e saída", `cartao-temperatura`). B-6, B-7: PT-4. B-8: PT-5. B-9: PT-6 (e `spans` filtro). Conferência (fora do eval, por peso): `passos*`, `arvore*`, `spans*`, `traces*`, `procedencia*`, `detalhe*`, `abas*`, `layout*`, `controles-tipografia`, `totais`, `visual-geral` (axe V7).

Base (mensagem medida, rodada no ponto de partida): PT-1 a PT-6 falham em `expect(locator).toBeVisible()` (`element(s) not found`: não existe `table` com o nome "Passos da execução").

Migração dos e2e antigos (antes do bind, sem perder asserção de dado): `spans.spec` (passos, filtro, detalhe, e a barra no mesmo eixo, que vira guarda "sem barras": o trilho com a mesma proporção volta na F6h), `passos-fonte` (P1 a P10: o texto da linha vira o texto das células e o seletor `/^modelo/`, `/^ferramenta/`, `/^agente/`), `procedencia` E-PROV (o tipo do passo vem da célula `tipo`), `span-kinds`, `detalhe-abas` (tipo e nome por célula; "10 tokens" vira a célula de tokens "10"), `rotulos-grafo` R3, `total-handoff` E1 a E3 (soma das células de tokens), `cartao-temperatura` (clique na linha; a temperatura aparece na linha de detalhe). A suíte da área (94 testes: `passos*`, `arvore*`, `spans*`, `traces*`, `procedencia*`, `detalhe-abas`, `rotulos-grafo`, `total-handoff`, `span-kinds`, `grafo-um-no`, `cartao-temperatura`, `layout*`, `controles-tipografia`, `totais`, `visual-geral`, `abas*`) rodou verde contra um protótipo descartável fora da árvore. Medido no protótipo com a execução 77 (18 passos): linhas de 33 a 34 px a 1440 e 47 px a 390, sem rolagem horizontal, sem "Detalhe".

## Bordas

- entrada: passo sem duração, sem tokens ou sem preço mostra "não registrada", "não registrados" e "equivalente não registrado" (tests/e2e/passos-tabela.spec.ts, PT-2)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere os Passos da execução 77 com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-tabela.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-tabela.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-tabela.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-tabela.spec.ts tests/e2e/spans.spec.ts tests/e2e/passos-fonte.spec.ts tests/e2e/total-handoff.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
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
