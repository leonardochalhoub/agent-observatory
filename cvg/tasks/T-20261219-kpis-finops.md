---
id: T-20261219-kpis-finops
title: "KPIs do FinOps limpos: sem rótulo repetido, cada um no seu cartão"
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
signed_off_at: 2026-12-19T07:41:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:accf877069ef7e36299f8dd9a318bb94a23cb9133533b8a7bd03a0248b72fafc
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T08:00:04Z
accepted_tier: 1
accepted_attempt_id: 3b20a147-6d75-4387-9949-c544e552db54
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:accf877069ef7e36299f8dd9a318bb94a23cb9133533b8a7bd03a0248b72fafc
acceptance_record_digest: sha256:f12525bf7d0f3df08aae2d05046a91ed73f527d153f106c1423d851837199812
---

# "Os KPIs do FinOps ficam limpos: sem rótulo repetido, cada um no seu cartão e com a própria altura"

> **Why:** A revisão do Designer (F6, item 6) achou nos KPIs do FinOps: os quatro cartões têm a altura do maior (Tokens), com vazio embaixo dos outros três; "Chamadas" e "Agentes" aparecem no título e na legenda do campo; o tempo de parede fica solto, fora dos cartões. Decisão do coordenador: cada cartão com a própria altura, sem rótulo repetido e o tempo de parede num cartão como os outros. Os valores e a proveniência não mudam.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na tela FinOps, os cinco KPIs (custo, tokens, chamadas, agentes e tempo de parede) são cinco cartões, cada um com o título (`h3`) como único rótulo e a própria altura (sem vazio abaixo do conteúdo além do respiro de 16 px do cartão); o tempo de parede deixa de ser um bloco solto e vira o cartão `kpi-parede`. Os valores e as fontes (proveniência) são os de antes. Pronto quando eval_1 e eval_2 passam.

## Context

Dois arquivos: `src/components/Finops.tsx` (o bloco `<section className="kpis">` e o `<dl className="fields wide">` que vem logo depois dele) e `src/app/globals.css` (as regras de `.kpis` e `.kpi`).

1. `Finops.tsx`, cartões `kpi-chamadas` e `kpi-agentes`: o título `h3` continua; o `<dl className="fields">` (com `dt` repetindo o rótulo) é trocado por `<p className="big" data-field="calls">` (e `data-field="agents"`) com o mesmo `<Num ... />` de antes dentro, no mesmo molde do cartão `kpi-custo`.
2. Novo cartão `<article className="card kpi" data-testid="kpi-parede">` logo depois de `kpi-agentes`, dentro do mesmo `<section className="kpis">`: `<h3>Tempo de parede</h3>`, `<p className="big" data-field="duracao">` com o `<Num text={value(data.total, "duracao")} src={src({ field: "duracao" })} />` que hoje está no bloco solto, e `<p className="muted">Soma das execuções; as em paralelo contam cada uma.</p>`. O bloco solto `<dl className="fields wide">` (e o comentário que diz que a duração fica fora dos cartões) sai.
3. `globals.css`:
   - `.kpis` passa a `grid-template-columns: repeat(auto-fit, minmax(290px, 1fr))` e ganha `align-items: start`; a regra de 900 px ou menos (uma coluna) fica como está;
   - `.kpi dd, .kpi button.num` ganha `.kpi .big` na lista (número enorme quebra em vez de estourar);
   - nova regra `.kpi p.muted { margin: 8px 0 0; }`.
4. Nenhuma cor nova (só tokens), nenhum outro componente, nenhum teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), item 6, e a tarefa F6f:
Nenhum rótulo repetido dentro de um cartão ("Chamadas" e "Agentes" aparecem no título e na legenda do campo).
Cada cartão tem a própria altura (`align-items: start`), sem vazio embaixo dos menores.
O tempo de parede entra num cartão, como os outros KPIs.
em nenhum cartão de KPI o mesmo texto de rótulo aparece duas vezes
a 1440, nenhum cartão de KPI tem mais de 16 px de espaço vazio abaixo do conteúdo
todo número de KPI da página (inclusive o tempo de parede) tem um `.card` como ancestral
os valores não mudam

## Behavior

- **B-1** [pedido: "em nenhum cartão de KPI o mesmo texto de rótulo aparece duas vezes"] — THEN em nenhum cartão de KPI do FinOps o mesmo texto de rótulo (título ou legenda) aparece duas vezes.
- **B-2** [pedido: "a 1440, nenhum cartão de KPI tem mais de 16 px de espaço vazio abaixo do conteúdo"] — THEN a 1440 nenhum cartão de KPI tem mais de 16 px (mais 1 px de arredondamento) entre o fim do conteúdo e a borda de baixo.
- **B-3** [pedido: "todo número de KPI da página (inclusive o tempo de parede) tem um `.card` como ancestral"] — THEN o custo, o total de tokens, as chamadas, os agentes e o tempo de parede estão cada um dentro de um cartão `kpi-*`; o tempo de parede é o cartão `kpi-parede`, com título "Tempo de parede".
- **B-4** [pedido: "os valores não mudam"] — THEN os valores e as fontes dos números são os de antes (`totais.spec.ts` e a proveniência seguem verdes; as chamadas batem com a API a 1440 e a 390, sem rolagem horizontal).

## Testes por comportamento

B-1: `tests/e2e/finops-kpis-limpos.spec.ts` (KL-1). B-2: KL-2. B-3: KL-3 e `tests/e2e/finops-kpis.spec.ts` (K-1, migrado: 5 cartões). B-4: KL-4 (guarda), `tests/e2e/finops-kpis.spec.ts` (K-2, migrado), `tests/e2e/finops-sobras.spec.ts` (FS-2, migrado), `tests/e2e/totais.spec.ts` e `tests/e2e/procedencia.spec.ts` (conferência). Conferência (fora do eval, por peso): `finops*`, `ingest*`, `qualidade*`, `procedencia*`, `controles-tipografia`, `layout*`, `reconexao`, `estado`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas, a 1440): KL-1 `kpi-chamadas: "chamadas" repetido` e `kpi-agentes: "agentes" repetido`; KL-2 `kpi-custo: 120 px`, `kpi-chamadas: 159 px`, `kpi-agentes: 159 px` de vazio; KL-3 `duracao: sem cartão`; K-1 `toHaveCount` esperava 5 e recebeu 4. KL-4, K-2 e FS-2 passam na base (guardas; a base já tem os valores e a 390 o vão igual).

Migração dos e2e antigos: a suíte da área (cerca de 160 testes, `finops*`, `ingest*`, `qualidade*`, `procedencia*`, `controles-tipografia`, `layout*`, `reconexao`, `estado`, `totais`, `visual-geral`, tabelas e execuções) rodou contra um protótipo descartável fora da árvore com esta mudança e as da folha seguinte; contradisseram esta folha três testes, migrados no spec antes do bind, sem perder asserção de dado: `finops-kpis` K-1 (cinco cartões em vez de quatro, `kpi-parede` na lista) e K-2 (o tempo de parede é lido por `[data-metric]`, não por `dd`; o número de chamadas e agentes por `[data-field]`, não por `dd`), `finops-sobras` FS-2 (a 1440 só o topo dos cartões é igual; a altura passa a ser própria).

## Bordas

- entrada: n/a — sem entrada de dados
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — o tempo de parede é o mesmo valor, só muda de lugar
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor mede o FinOps com os dados reais da prévia a 1440 e a 390 antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/finops-kpis-limpos.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-kpis-limpos.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/finops-kpis-limpos.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-kpis-limpos.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-sobras.spec.ts tests/e2e/totais.spec.ts --max-failures=3; }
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
