---
id: T-20261219-kpis-mesma-altura
title: "FinOps: cinco cartões de KPI com a mesma altura, título em 1 linha e detalhe de tokens abaixo da grade (F7b, item 3 do Designer)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Finops.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T23:00:00Z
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
---

# "FinOps: cinco cartões de KPI com a mesma altura, título em 1 linha e detalhe de tokens abaixo da grade (F7b, item 3 do Designer)"

> **Why:** No FinOps os 5 cartões de KPI têm alturas diferentes (o de Tokens, com 5 linhas, é o mais alto), o alinhamento fica irregular e o título do 1º cartão quebra em 2 linhas (item 3 de `REVISAO_DESIGNER_F7.md`). Protótipo descartável (fora da árvore) provou os testes antes do bind.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Os cinco cartões de KPI do FinOps (Equivalente em API, Tokens, Chamadas, Agentes, Tempo de parede) têm a mesma altura e o valor principal na mesma posição; todo título tem 1 linha. O título do 1º cartão passa a ser "Equivalente em API", com "(estimativa)" numa linha de apoio pequena abaixo do valor. Entrada, saída, escrita e leitura de cache saem do cartão de Tokens e viram uma linha de pares abaixo da grade, com os mesmos números e a mesma proveniência. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Finops.tsx` (a seção `data-testid="finops-kpis"`) e `src/app/globals.css`.
1. Cartão de custo: `<h3>Equivalente em API</h3>`, o `p.big[data-testid="finops-total"]` como hoje e, logo abaixo dele, `<p className="muted">(estimativa)</p>`.
2. Cartão de Tokens (`data-testid="kpi-tokens"`, continua só quando não há "nenhuma execução"): `<h3>Tokens</h3>` e `<p className="big" data-field="total">` com o mesmo `<Num text={value(data.total, "total")} src={src({ field: "total" })} />`. O `<dl className="fields">` sai do cartão.
3. Logo depois do `</section>` da grade, só quando o cartão de Tokens existe, um `<dl className="tokens-detalhe" data-testid="finops-tokens-detalhe" aria-label="Tokens por tipo">` com um `<div data-field={f}>` por campo (`input`, `output`, `cache_write`, `cache_read`, nessa ordem), cada um com `<dt>{LABELS[f]}</dt>` e `<dd><Num text={value(data.total, f)} src={src({ field: f })} /></dd>`: os mesmos números e a mesma proveniência de antes.
4. `globals.css`: `.kpis` troca `align-items: start` por `align-items: stretch` (todos os cartões da fileira têm a altura do mais alto); `.tokens-detalhe { display: flex; flex-wrap: wrap; gap: 4px 24px; margin: 8px 0; }`, `.tokens-detalhe > div { display: flex; gap: 6px; align-items: baseline; padding: 0; }`, `.tokens-detalhe dt { color: var(--color-muted); font-size: 12px; }`, `.tokens-detalhe dd { margin: 0; font-size: 14px; font-variant-numeric: tabular-nums; }`. O CSS de `.kpi [data-field='input'] dd` e afins deixa de ter alvo; deixe-o ou apague-o.
5. Só tokens, nenhuma cor nova. O resto da tela e o cartão de Tempo de parede (com a nota) não mudam. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Os cinco cartões de KPI têm a mesma altura e o valor principal no mesmo top.
Nenhum título de cartão passa de 1 linha; o título do primeiro cartão é Equivalente em API, com (estimativa) numa linha de apoio abaixo do valor.
O detalhe de tokens (entrada, saída, escrita e leitura de cache) sai do cartão e fica numa linha de pares abaixo da grade, com os mesmos números.
A 390 os cartões ficam em 1 ou 2 colunas, sem rolagem horizontal.

## Behavior

- **B-1** [pedido: "têm a mesma altura e o valor principal no mesmo top"] — THEN a 1440 os 5 cartões têm a mesma altura (±1 px) e o valor principal no mesmo top (±1 px).
- **B-2** [pedido: "Nenhum título de cartão passa de 1 linha"] — THEN a 1440 nenhum título de cartão passa de 1 linha (a 390 já cumpre: guarda).
- **B-3** [pedido: "o título do primeiro cartão é Equivalente em API, com (estimativa) numa linha de apoio abaixo do valor"] — THEN o título é exatamente "Equivalente em API" e "(estimativa)" aparece abaixo do valor.
- **B-4** [pedido: "fica numa linha de pares abaixo da grade, com os mesmos números"] — THEN os 4 campos estão em `finops-tokens-detalhe`, abaixo da grade e fora do cartão de Tokens, com os números da API; sem execução, a linha não existe (guarda).
- **B-5** [pedido: "1 ou 2 colunas, sem rolagem horizontal"] — THEN a 390 os cartões ficam em 1 ou 2 colunas e `scrollWidth` ≤ `innerWidth` (guarda: a base já cumpre).

## Testes por comportamento

B-1: `tests/e2e/kpis-mesma-altura.spec.ts` KA-1. B-2: KA-2. B-3: KA-3. B-4: KA-4 e KA-6. B-5: KA-5. Mais `finops-kpis.spec.ts`, `finops-kpis-limpos.spec.ts`, `finops-tabela.spec.ts`, `finops-sobras.spec.ts` e `totais.spec.ts`.

Base (mensagem medida no ponto de partida): KA-1 falha em `toBeLessThanOrEqual` (`Error: mesma altura`, `Expected: <= 1`, `Received: 44.40625`); KA-2 a 1440 em `toBe` (`Error: kpi-custo`, `Expected: 1`, `Received: 2`); KA-3 em `toBeVisible` (`element(s) not found`: o título ainda tem "(estimativa)"); KA-4 em `toBeVisible` (`element(s) not found`: ainda não existe `finops-tokens-detalhe`). KA-2 a 390, KA-5 e KA-6 passam na base: são guardas.

Testes antigos contraditos, migrados no próprio spec antes do bind (sem perder asserção de dado): `finops-kpis.spec.ts` K-1 (título "Equivalente em API"; total de tokens em `[data-field='total']`), K-2 (detalhe na linha abaixo da grade) e K-7 (os bilhões de tokens conferidos em `finops-tokens-detalhe`); `finops-kpis-limpos.spec.ts` KL-2 (com altura igual, só o cartão mais alto da fileira não tem vazio de sobra); `finops-tabela.spec.ts` FT-total (o total no cartão de Tokens). A área inteira (`finops|kpis|qualidade|detalhe|abas|procedencia|controles-tipografia|layout|visual-geral|totais|cartao|grafo-390|tres-zonas|idioma|sem-dado`, com o axe V7) passou no protótipo.

## Bordas

- entrada: total de tokens de 13 dígitos na linha de detalhe a 390 e a 1440 (tests/e2e/finops-kpis.spec.ts, K-7)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere o FinOps na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/kpis-mesma-altura.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/kpis-mesma-altura.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/kpis-mesma-altura.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/kpis-mesma-altura.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-kpis-limpos.spec.ts tests/e2e/finops-tabela.spec.ts tests/e2e/finops-sobras.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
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

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na linha de grupo dos Passos o botão "N passos" vai para a direita da célula do nome, o nome ocupa 1 linha com reticências e `title` completo, e o texto "status não registrado" sai da linha e passa a aparecer no detalhe. O trilho de duração tem 4 px em todas as linhas, `--color-muted` em todas (ink só na linha selecionada) e não existe quando a duração é 0 s. A 1440 e a 390 nada mais muda. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Spans.tsx` e `src/app/globals.css`.
1. Em `Linha`, a célula `td[data-coluna="nome"]` da linha de grupo (`grupo` definido) vira `<div className="nome-grupo">` com um `<span className="nome-txt" title={s.name}>` (nome, status, "(inferida)" e "handoff", como hoje) seguido do `<button className="grupo-btn">` (o mesmo botão de hoje). Linha que não é de grupo não muda.
2. O status só aparece na linha quando existe (`s.status !== null`); quando é `null`, a linha de agente ou ferramenta não mostra "status não registrado" e o detalhe (`span-detalhe`) mostra um parágrafo "status não registrado".
3. O `trilho` só é renderizado com `s.durationMs > 0`.
4. Em `globals.css`: `.passos .nome-grupo { display: flex; align-items: center; gap: 8px; min-width: 0; }`; `.passos .nome-txt { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`; `.passos .grupo-btn` ganha `flex: none` e perde `margin-right`; e `.passos tr[aria-current="true"] .trilho i { background: var(--color-ink); }` antes da regra `.passos .trilho[data-erro] i` (o erro segue em `--color-expense`, TC-2 da F6h).
5. Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Na linha de grupo a 1440, nomes de até 40 caracteres aparecem sem corte; nomes maiores terminam em reticências e têm title igual ao texto completo; os retângulos do botão de grupo e do nome não se sobrepõem.
O texto status não registrado sai da linha e vai para o detalhe.
O trilho de duração tem a mesma altura de 4 px em todas as linhas, em --color-muted com ink só na linha selecionada, e nenhuma barra aparece com duração 0.

## Behavior

- **B-1** [pedido: "nomes de até 40 caracteres aparecem sem corte"] — THEN a 1440 o nome de até 40 caracteres da linha de grupo aparece inteiro, em 1 linha, e o botão "N passos" não o sobrepõe.
- **B-2** [pedido: "nomes maiores terminam em reticências e têm title igual ao texto completo"] — THEN o nome maior que a célula termina em reticências, em 1 linha, com `title` igual ao nome completo, e o botão não encosta nele; a 390 a linha de grupo cabe sem rolagem horizontal (guarda).
- **B-3** [pedido: "O texto status não registrado sai da linha e vai para o detalhe"] — THEN a linha não mostra "status não registrado" e o detalhe mostra.
- **B-4** [pedido: "mesma altura de 4 px em todas as linhas"] — THEN o trilho mede 4 px em todas as linhas (guarda: a base já cumpre).
- **B-5** [pedido: "em --color-muted com ink só na linha selecionada"] — THEN o preenchimento do trilho é `--color-muted` e, na linha selecionada, `--color-ink`.
- **B-6** [pedido: "nenhuma barra aparece com duração 0"] — THEN passo com duração 0 s não tem trilho.

## Testes por comportamento

B-1: `tests/e2e/passos-linha-grupo-trilho.spec.ts` LG-1. B-2: LG-2 e LG-7. B-3: LG-3. B-4: LG-4. B-5: LG-5. B-6: LG-6. Mais os e2e de `passos-trilho-controles.spec.ts` (TC-1 a TC-5) e `passos-tabela.spec.ts`.

Base (mensagem medida no ponto de partida): LG-1 falha em `toBeVisible` (`element(s) not found`: ainda não existe `.nome-txt`); LG-2 em `toHaveAttribute` (`element(s) not found`); LG-3 em `not.toContainText` (recebe "... agente gsem · status não registrado"); LG-5 em `toBe` (`Expected: "rgb(0, 0, 0)"`, `Received: "rgb(63, 63, 70)"`: a selecionada ainda não tem ink); LG-6 em `toHaveCount` (`Expected: 0`, `Received: 1`). LG-4 e LG-7 passam na base: são guardas.

Testes antigos contraditos, migrados no próprio spec antes do bind (sem perder asserção de dado): `passos-tabela.spec.ts` PT-2 e `spans.spec.ts` (o "status não registrado" sai da linha e é conferido no detalhe aberto pela linha). A área inteira (`passos|arvore|spans|traces|detalhe|procedencia|total-handoff|layout|visual-geral|totais|cartao|grafo|tres-zonas`, com o axe V2 e V7) passou no protótipo; `tests/e2e/grupos.ts` não muda.

## Bordas

- entrada: nome de 40 caracteres e nome longo na linha de grupo (tests/e2e/passos-linha-grupo-trilho.spec.ts, LG-1 e LG-2)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere os Passos da execução 77 antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/passos-linha-grupo-trilho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-linha-grupo-trilho.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/passos-linha-grupo-trilho.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/passos-linha-grupo-trilho.spec.ts tests/e2e/passos-tabela.spec.ts tests/e2e/passos-trilho-controles.spec.ts tests/e2e/spans.spec.ts --max-failures=3; }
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
    expected_duration_sec: 120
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
