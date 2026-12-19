---
id: T-20261219-sobras-dados
title: "Ingestão e FinOps sem sobras de dados"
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
  - src/components/Finops.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-19T10:03:31Z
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
signed_off_at: 2026-12-19T10:06:27Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T10:52:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e32e5eca72c8db0080548a94c247a4256897c7a60d1e084199bd6b934a7b7224
accepted_tier: 1
accepted_attempt_id: 129510bd-37b6-4c49-835a-c80db317551b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e32e5eca72c8db0080548a94c247a4256897c7a60d1e084199bd6b934a7b7224
acceptance_record_digest: sha256:e59bf81a68d2fdbcddf79fda2e673af191c84bfe126118d698599a6f2a2dea7b
---

# "Ingestão e FinOps sem sobras de dados"

> **Why:** Revisão do Designer (F6, itens 6 e 7) e pendências da F6f: a Ingestão mostra o caminho absoluto com o diretório do usuário, a explicação do zero repete o rótulo, a tabela de problemas tem grade de bordas; o FinOps tem um ponto colado no aviso do cost-state e o 5º cartão de KPI cai para a 2ª fileira a 1440. Protótipo descartável (fora da árvore) provou os testes antes do bind; ele não é entregue ao executor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Na Ingestão: o caminho de cada problema mostra só "projeto/…fim.jsonl" (completo no `title`); a explicação do zero não repete o rótulo; a tabela de problemas fica no estilo da Tabela (cabeçalho de rótulo, sem bordas verticais). No FinOps: o aviso do cost-state tem espaço depois do ponto e os 5 cartões de KPI ficam numa fileira a 1440. Os números não mudam. Pronto quando eval_1 e eval_2 passam.

## Context

Três arquivos: `src/components/Ingest.tsx`, `src/components/Finops.tsx` e `src/app/globals.css`.

1. `Ingest.tsx`, função `curto(caminho: string): string` (módulo, sem export):
   - Parta o caminho em "/"; arquivo = último segmento; diretório = penúltimo (vazio se não houver).
   - Diretório: tire o prefixo `^-home-[^-]+-` (nome codificado de projeto do Claude Code); se ainda passar de 28 caracteres, separe em "-" e tire palavras da esquerda até caber em 28 (nunca menos de uma palavra).
   - Arquivo: se o nome sem extensão passar de 12 caracteres, vira "…" mais os 6 últimos caracteres, mantendo a extensão; senão fica igual.
   - Resultado: `dir/arquivo` (só `arquivo` se não há diretório). Exemplo: `/home/u/.claude/projects/-home-u-orca-workspaces-agent-observatory-pollock/a1b2c3d4-0000-4000-8000-0000000610e8.jsonl` vira `agent-observatory-pollock/…0610e8.jsonl`; `fx/arquivo-1.jsonl` fica `fx/arquivo-1.jsonl`.
   - A célula passa a `<code title={i.path}>{curto(i.path)}</code>` (as duas tabelas, a visível e a de "Mais N itens").
2. `Ingest.tsx`, `zero` dos 3 cartões: "Nada encontrado" (arquivos), "Nada novo desde a última leitura" (linhas lidas), "Nenhuma com problema" (ignoradas). Nenhuma contém o texto do rótulo.
3. `Finops.tsx`, componente `CostState`: ponha `{" "}` depois de "Há diferença para o cost-state do Claude Code." (antes do `<span>` das frases).
4. `globals.css` (só tokens, nenhuma cor nova):
   - `[data-testid="ingest-problemas"] :is(th, td) { border-width: 0 0 1px 0; }`
   - `[data-testid="ingest-problemas"] th { background: var(--color-subtle); border-bottom: 1px solid var(--color-border); font-size: 12px; font-weight: 500; color: var(--color-muted); }`
   - `@media (min-width: 1200px) { [data-testid="finops-kpis"] { grid-template-columns: repeat(5, minmax(0, 1fr)); } }` (a Ingestão tem 4 cartões e fica como está).
5. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Revisão do Designer (F6, itens 6 e 7) e a tarefa F6g, folha 1:
O caminho mostra só o nome do projeto e o arquivo, com início e fim abreviados e o caminho completo no title.
Nenhum caminho absoluto com o diretório do usuário fica visível no texto da página.
A explicação do zero não repete o rótulo.
A tabela de problemas segue o estilo da Tabela da execução: cabeçalho de rótulo, sem grade de bordas verticais.
Falta um espaço depois do ponto no aviso do cost-state.
A 1440, os 5 cartões de KPI ficam numa fileira só.
Os números não mudam.

## Behavior

- **B-1** [pedido: "O caminho mostra só o nome do projeto e o arquivo, com início e fim abreviados e o caminho completo no title"] — THEN cada caminho da tabela de problemas aparece como `projeto/…fim.jsonl` e o `title` da célula tem o caminho completo.
- **B-2** [pedido: "Nenhum caminho absoluto com o diretório do usuário fica visível no texto da página"] — THEN o texto visível da Ingestão não contém "/home/".
- **B-3** [pedido: "A explicação do zero não repete o rótulo"] — THEN com valor 0 a explicação de cada cartão não contém o texto do rótulo e a de "Linhas lidas" é "Nada novo desde a última leitura".
- **B-4** [pedido: "cabeçalho de rótulo, sem grade de bordas verticais"] — THEN o `th` da tabela de problemas tem 12 px em `--color-muted` e nenhuma célula tem borda esquerda ou direita.
- **B-5** [pedido: "Falta um espaço depois do ponto no aviso do cost-state"] — THEN o aviso não tem ponto seguido de letra.
- **B-6** [pedido: "A 1440, os 5 cartões de KPI ficam numa fileira só"] — THEN a 1440 os 5 cartões do FinOps têm o mesmo `offsetTop`.
- **B-7** [pedido: "Os números não mudam"] — THEN `totais.spec.ts` segue verde (conferência) e os KPIs de FinOps e Ingestão mostram os valores da API.

## Testes por comportamento

B-1: `tests/e2e/sobras-dados.spec.ts` SD-1. B-2: SD-1. B-3: SD-2 (e `ingest-escopo` IE-2, migrado). B-4: SD-3. B-5: SD-4 (e `finops-tabela` CR-1). B-6: SD-5 (e `finops-sobras` FS-2, migrado). B-7: `ingestao` I-1, `finops-kpis` K-1 e `totais` (conferência, fora do eval, por peso). Conferência: `ingest*`, `finops*`, `procedencia*`, `layout*`, `controles-tipografia`, `totais`, `visual-geral` (axe V7).

Base (mensagens medidas, rodadas no ponto de partida): SD-1 `toHaveText` (recebeu o caminho absoluto inteiro); SD-2 `kpi-arquivos` (esperava não conter "arquivos lidos (no total)"); SD-3 `Expected: 12 / Received: 14`; SD-4 `expect(received).toEqual(expected)` (acha ".O" colado); SD-5 `offsetTop: 310,310,310,310,586` (esperava 1 valor).

Migração dos e2e antigos (antes do bind, sem perder asserção de dado): `ingest-escopo` IE-2 comparava "nada novo desde a última" com o texto em minúsculas (passa a `.toLowerCase()`); `finops-sobras` FS-2 a 1440 alinhava o número pelo topo do cartão, e com 5 colunas o título longo do 1º cartão quebra em 2 linhas: a 1440 alinha o vão entre título e número (a 390 segue pelo topo). A suíte da área (86 testes: `sobras-dados`, `ingest*`, `finops-kpis*`, `finops-sobras`, `finops-tabela`, `totais`, `visual-geral`, `layout*`, `controles-tipografia`, `procedencia*`) rodou verde contra um protótipo descartável fora da árvore; nenhum outro teste contradisse.

## Bordas

- entrada: caminho curto, sem diretório ou com um só segmento fica como está (tests/e2e/sobras-dados.spec.ts, SD-1)
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves
- tempo: n/a — sem data nem relógio
- falha: n/a — sem I/O novo
- real: n/a — dados fictícios nos testes; o supervisor confere a Ingestão com dados reais antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/sobras-dados.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sobras-dados.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/sobras-dados.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sobras-dados.spec.ts tests/e2e/ingest-escopo.spec.ts tests/e2e/finops-sobras.spec.ts tests/e2e/ingestao.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
