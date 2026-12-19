---
id: T-20261218-linhas-densas
title: "As linhas da Tabela são baixas e legíveis"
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
  - src/components/format.ts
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
signed_off_at: 2026-12-19T00:44:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9486501e0f5f2cb8b7a7641ade72a85ad08e39b926bca080c0a1ee22b4c0edc3
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T01:37:10Z
accepted_tier: 1
accepted_attempt_id: fc38e11b-305f-4fac-aa46-ac488101432d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9486501e0f5f2cb8b7a7641ade72a85ad08e39b926bca080c0a1ee22b4c0edc3
acceptance_record_digest: sha256:c8a86ec85cbc3c7bd6019030f5d00ec24bf65cf77e12f14d8968032c2a31a41d
---

# "As linhas da Tabela são baixas e legíveis: nome largo em 2 linhas, o resto numa linha, datas curtas"

> **Why:** A revisão do Designer (F6, itens 4 e seção 2) achou que as linhas da Tabela têm 100 px ou mais: o nome fica numa coluna de 77 px que quebra em 5 linhas e modelo, datas e estado quebram também. O Caixa Forte mostra mais linhas por tela, com texto de 14 px e 8 px de respiro vertical. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Toda linha da Tabela tem no máximo 56 px a 1440 px: o nome tem pelo menos 220 px e no máximo 2 linhas (o nome inteiro no `title`), as demais células ficam numa linha só, início e fim aparecem como "dd/mm hh:mm" (a data e hora completas no `title`) e o texto tem 14 px com 8 px de respiro vertical. Pronto quando eval_1 e eval_2 passam.

## Context

Três arquivos: `src/components/format.ts`, `src/components/Tabela.tsx` e `src/app/globals.css` (bloco `.tabela-rolagem`, perto da linha 312).

1. `format.ts`: exporte `dataCurta(iso: string | null): string`, o `dateTime` sem o ano e sem os segundos, no mesmo fuso ("13/12/2026 14:19:05" vira "13/12 14:19"); `null` devolve `NO_DATA`. Derive do `dateTime` (não reimplemente o fuso).
2. `Tabela.tsx`, função `celulas`: `inicio` passa a `{ texto: dataCurta(m.startedAt), ordem: ms(m.startedAt), completo: dateTime(m.startedAt) }`; `fim` igual com `m.endedAt` (em andamento: texto "em andamento", sem `completo`). O `td` já usa `completo` como `title`. Na célula de nome, o texto fica dentro de `<span className="nome-clamp">`. Nada mais muda no componente (ordenação, `aria-sort`, `Num`, `Capped`).
3. `globals.css`, no bloco `.tabela-rolagem`:
   - `td`: `padding: 8px; vertical-align: middle; font-size: 14px; white-space: nowrap`, mantendo `border-width: 0 1px 1px 0` (no cabeçalho, `th`, nada muda);
   - `td[data-coluna="nome"]`: `min-width: 220px; max-width: 320px`;
   - `.nome-clamp`: `white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere`.
4. Nenhuma cor nova: só tokens. Nenhum outro componente nem teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 4 e seção 2 (densidade), e a tarefa F6d:
Nome com min-width de 220 px e no máximo 2 linhas (line-clamp, com o nome inteiro no title).
Modelo, início, fim e duração numa linha só, sem quebra; datas curtas ("13/12 14:19"), com a data e hora completas no title.
Texto de 14 px e 8 px de respiro vertical, como o Caixa Forte.
toda linha tem altura ≤ 56 px
a célula do nome tem largura ≥ 220 px e no máximo 2 linhas
as datas aparecem no formato "dd/mm hh:mm", e o title traz a completa
os totais da tabela não mudam

## Behavior

- **B-1** [pedido: "toda linha tem altura ≤ 56 px"] — THEN a 1440 px, na tabela do porte da 77 (12 linhas) e na fixture grande (60 linhas), toda linha do `tbody` tem no máximo 56 px.
- **B-2** [pedido: "a célula do nome tem largura ≥ 220 px e no máximo 2 linhas"] — THEN a célula do nome tem pelo menos 220 px de largura e no máximo 2 linhas, com o nome inteiro no `title`, nos dois casos.
- **B-3** [pedido: "Modelo, início, fim e duração numa linha só, sem quebra"] — THEN o texto das células de modelo, início, fim e duração ocupa 1 linha, mesmo com um nome de modelo longo.
- **B-4** [pedido: "e o title traz a completa"] — THEN início e fim mostram "dd/mm hh:mm" e o `title` da célula traz "dd/mm/aaaa hh:mm:ss"; "em andamento" não muda.
- **B-5** [pedido: "Texto de 14 px e 8 px de respiro vertical, como o Caixa Forte."] — THEN toda célula do corpo tem fonte de 14 px e `padding` vertical de 8 px.
- **B-6** [pedido: "os totais da tabela não mudam"] — THEN `totais.spec.ts` e a procedência (`procedencia.spec.ts`, com a data curta migrada) seguem verdes.

## Testes por comportamento

B-1: `tests/e2e/linhas-densas.spec.ts` (LD-1, porte da 77 e fixture grande). B-2: LD-2. B-3: LD-3. B-4: LD-4 e `tests/unit/tabela-a.spec.ts` (migrado). B-5: LD-5. B-6: `tests/e2e/totais.spec.ts` e `tests/e2e/procedencia.spec.ts` (E-PROV, migrado). Conferência (fora do eval, por peso): `tabela*`, `layout*`, `tres-zonas*`, `execucao*`, `detalhe*`, `totais`, `procedencia`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas, a 1440): LD-1 `maior altura de linha` (recebeu 183, esperava ≤ 56); LD-2 `menor largura do nome` (recebeu 77, esperava ≥ 220); LD-3 `modelo: linhas` (recebeu 5, esperava 1); LD-4 `inicio: formato` (recebeu `["12/12/2026 10:00:00", …]`); LD-5 `fonte e respiro das células` (recebeu `["14px 3px 3px"]`); `tabela-a` unit (`inicio` e `fim` com a data curta) vermelho na base, alvo da folha; `totais` passa na base (guarda); `procedencia` E-PROV migrado fica vermelho na base (a aba Tabela ainda mostra a data completa) e verde com a folha: roda na conferência, fora do eval.

Migração dos e2e antigos: a suíte da área (143 testes) rodou contra um protótipo descartável fora da árvore com esta mudança; contradisseram a decisão só `procedencia` E-PROV (solo-main e codex-main: `tab-tabela #0 inicio` esperava a data completa no texto, e a varredura "nenhum instante fora de data-metric" achou a data completa no `title` da célula). Migrados no spec antes do bind, sem perder asserção de dado: o texto do número da aba Tabela é a data curta (a regra `VALUE` aceita "dd/mm hh:mm" e o `explains` compara com a data completa sem ano e segundos nessa aba); a varredura de `title` ignora o `title` das células `td[data-coluna="inicio"]` e `td[data-coluna="fim"]` (a data completa do próprio número da célula). `tests/unit/tabela-a.spec.ts` (T-… · inicio e fim) espera a data curta.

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
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/linhas-densas.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/linhas-densas.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/linhas-densas.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/tabela-a.spec.ts tests/unit/tabela-b.spec.ts tests/unit/tabela-nome.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/linhas-densas.spec.ts tests/e2e/totais.spec.ts tests/e2e/tabela-b.spec.ts tests/e2e/tabela-fixa.spec.ts tests/e2e/tabela-cabecalho.spec.ts --max-failures=3; }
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
