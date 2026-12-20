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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-20T02:49:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0708ca23ada8973802f5c23a57512b6626a5bc63583cf8ad90af62128ba0c28c
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T03:29:55Z
accepted_tier: 1
accepted_attempt_id: 38055f18-fc21-497c-b4bd-e348256c7b9a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0708ca23ada8973802f5c23a57512b6626a5bc63583cf8ad90af62128ba0c28c
acceptance_record_digest: sha256:2e6e2c6983f8a1362e6bf50e4927a07362abd094b0545e5c468b1e310293824e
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
