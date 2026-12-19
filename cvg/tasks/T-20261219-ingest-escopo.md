---
id: T-20261219-ingest-escopo
title: "Ingestão: escopo nos KPIs, zero explicado e vazio com ✓"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Ingest.tsx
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
signed_off_at: 2026-12-19T08:58:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8cb6cf3a57a30ebbf314151d861640c8829b25d34a26553f46adbba57b3ac2bb
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T09:28:42Z
accepted_tier: 1
accepted_attempt_id: c5d5a985-1996-4b6c-a5c6-27cfe91e2f78
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8cb6cf3a57a30ebbf314151d861640c8829b25d34a26553f46adbba57b3ac2bb
acceptance_record_digest: sha256:50345ca859ce082576465c687ce76be000cce516bd8659169a1ec5f5612728f9
---

# "A Ingestão diz o escopo de cada número, explica o zero e mostra o vazio com ✓"

> **Why:** A revisão do Designer (F6, item 7) achou na Ingestão: "Linhas lidas 0" ao lado de "Arquivos lidos 2626" parece contradição (um número é desta leitura, o outro é o total) e o zero não se explica. Decisão do coordenador: cada KPI diz o escopo no rótulo ("nesta leitura" ou "no total"); o zero aparece em muted com uma explicação curta ao lado e no `title`; sem problemas, a tabela dá lugar ao estado vazio com ✓. O caminho dos arquivos fica para a F6g.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na tela Ingestão, os quatro rótulos dos KPIs são "Arquivos lidos (no total)", "Linhas lidas (nesta leitura)", "Linhas ignoradas (no total)" e "Última leitura (nesta leitura)"; um KPI de valor 0 (arquivos, linhas ou ignoradas) mostra o número na cor muted, uma frase de explicação logo abaixo e a mesma frase no `title` do cartão; sem problemas, o cartão de problemas mostra o estado vazio "✓ Nenhum problema na última leitura" e nenhuma tabela; com problemas, a tabela fica igual. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Ingest.tsx` (o componente `Kpi`, os quatro usos dele e o texto do estado vazio) e `src/app/globals.css` (uma regra, ao lado de `[data-testid="kpi-ultima"] dd`).

1. `Kpi` ganha a prop opcional `zero?: string`. Com `valor === 0` e `zero` presente: o `<article>` ganha `title={zero}`, o `<dd>` ganha `className="zero"` e, depois do `<dl>`, entra `<p className="muted">{zero}</p>`. Sem zero, o cartão fica como está (o `dt` `sr-only` e o `dd` seguem). O `dd` guarda só o valor.
2. Os usos: `titulo="Arquivos lidos (no total)"` com `zero="Arquivos lidos (no total): 0 — nada encontrado"`; `titulo="Linhas lidas (nesta leitura)"` com `zero="Linhas lidas (nesta leitura): 0 — nada novo desde a última"`; `titulo="Linhas ignoradas (no total)"` com `zero="Linhas ignoradas (no total): 0 — nenhuma com problema"`; `titulo="Última leitura (nesta leitura)"` sem `zero`. O escopo fica entre parênteses de propósito: a varredura de proveniência (E-PROV) reprova "total" seguido de número, e as frases de zero não podem ter "total: 0".
3. `<Estado tipo="vazio" texto="✓ Nenhuma linha ignorada" />` passa a `texto="✓ Nenhum problema na última leitura"`.
4. `globals.css`: `[data-testid="ingest-kpis"] dd.zero { color: var(--color-muted); }`, logo depois da regra de `kpi-ultima` (a especificidade é maior que a de `[data-testid="ingest-kpis"] dd`, que põe a cor ink). Nenhuma cor nova (só tokens).
5. Nenhum outro componente, nenhum teste, nem o caminho dos arquivos da tabela (F6g); não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 7 (só o escopo e o zero), e a tarefa F6f:
Cada KPI diz o escopo no rótulo: "nesta leitura" ou "no total".
Zero aparece em muted, com uma explicação curta ao lado ou no `title` (por exemplo, "Linhas lidas nesta leitura: 0 — nada novo desde a última").
Sem problemas, a tabela de problemas dá lugar a um estado vazio com ✓ ("✓ Nenhum problema na última leitura").
Não mexa no caminho dos arquivos (fica para a F6g).
todo rótulo de KPI da Ingestão contém "nesta leitura" ou "no total"
todo KPI de valor 0 tem a cor muted e uma explicação visível ou no `title`
com a fixture sem problemas, aparece o estado vazio com ✓ e nenhuma tabela vazia
com a fixture com problemas, a tabela continua igual

## Behavior

- **B-1** [pedido: "todo rótulo de KPI da Ingestão contém"] — THEN todo rótulo (título) de KPI da Ingestão contém "nesta leitura" ou "no total".
- **B-2** [pedido: "todo KPI de valor 0 tem a cor muted e uma explicação visível ou no `title`"] — THEN todo KPI de valor 0 mostra o número na cor muted e uma explicação visível e no `title`; o KPI de valor maior que 0 segue na cor ink; a explicação das linhas lidas inclui "nada novo desde a última".
- **B-3** [pedido: "com a fixture sem problemas, aparece o estado vazio com ✓ e nenhuma tabela vazia"] — THEN sem problemas o cartão de problemas mostra o estado vazio "✓ Nenhum problema na última leitura" e nenhuma tabela.
- **B-4** [pedido: "com a fixture com problemas, a tabela continua igual"] — THEN com problemas a tabela tem as colunas Arquivo, Linha e Motivo, 30 linhas à vista e o resto recolhido em "Mais N itens", sem estado vazio.
- **B-5** [pedido: "Não mexa no caminho dos arquivos (fica para a F6g)"] — THEN as células de arquivo da tabela seguem com o caminho completo, como antes, e a proveniência (E-PROV) segue verde.

## Testes por comportamento

B-1: `tests/e2e/ingest-escopo.spec.ts` (IE-1). B-2: IE-2. B-3: IE-3 e `tests/e2e/ingestao.spec.ts` (I-3, migrado). B-4: IE-4 (guarda) e `tests/e2e/ingestao.spec.ts` (I-2). B-5: `tests/e2e/ingestao.spec.ts` (I-2) e, na conferência, `tests/e2e/procedencia.spec.ts`. Conferência (fora do eval, por peso): `finops*`, `ingest*`, `qualidade*`, `procedencia*`, `controles-tipografia`, `layout*`, `reconexao`, `estado`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas): IE-1 recebeu os quatro rótulos sem escopo (`kpi-arquivos: "arquivos lidos"`, `kpi-linhas: "linhas lidas"`, `kpi-ignoradas: "linhas ignoradas"`, `kpi-ultima: "última leitura"`); IE-2 esperava a cor muted (`rgb(63, 63, 70)`) no número zero e recebeu `rgb(0, 0, 0)`; IE-3 e `ingestao` I-3 esperavam "✓ Nenhum problema na última leitura" e receberam "✓ Nenhuma linha ignorada". IE-4 passa na base, como guarda (a tabela já é assim).

Migração dos e2e antigos: a suíte da área (cerca de 160 testes) rodou contra um protótipo descartável fora da árvore com esta mudança e as das outras folhas; contradisseram esta folha três testes, migrados no spec antes do bind, sem perder asserção de dado: `ingestao` I-3 (o texto do vazio passa a "Nenhum problema na última leitura") e o `getByText` de I-2 que garante que o vazio não aparece com problemas (mesmo texto novo), além do `procedencia` E-PROV (o primeiro desenho do rótulo "Arquivos lidos no total" seguido do número casava a regex de número rotulado; os rótulos entre parênteses resolvem sem mudar o teste).

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — a hora da última leitura é a mesma, só muda o rótulo
- falha: n/a — sem I/O novo (o erro e o carregando da Ingestão seguem como em `tests/e2e/ingestao.spec.ts` I-4)
- real: n/a — dados fictícios nos testes; o supervisor confere a Ingestão com os dados reais da prévia (onde "Linhas lidas" é 0)

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/ingest-escopo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ingest-escopo.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/ingest-escopo.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ingest-escopo.spec.ts tests/e2e/ingestao.spec.ts tests/e2e/estado.spec.ts --max-failures=3; }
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
