---
id: T-20261222-sigla-listas
title: "Sigla antes do nome da tarefa em Tarefas, Execuções, Traces, FinOps e Desempenho"
titulo: "O nome da tarefa começa pela sigla nas outras listas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-sigla-base-c2]
supersedes: (none)

touches_paths:
  - src/components/Tarefas.tsx
  - src/components/tarefas.css
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/Runs.tsx
  - src/components/Traces.tsx
  - src/server/traces.ts
  - src/components/TempoECusto.tsx
  - src/components/Desempenho.tsx
  - src/components/DesempenhoCausas.tsx
  - src/components/DesempenhoLicoes.tsx
  - src/components/sigla.css
  - tests/unit/csv.spec.ts
creates_paths:
  - tests/unit/sigla-listas.spec.ts
  - tests/e2e/sigla-listas.spec.ts
source_note: "tarefa 333, folha sigla-listas"
created: 2026-12-26T00:00:00Z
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
execution_backend: any
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/sigla-listas.spec.ts
    - tests/unit/csv.spec.ts
    - tests/e2e/sigla-listas.spec.ts
signed_off_by: supervisor:Clarice
signed_off_at: 2026-12-26T11:19:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8ae836af53954d1fa3c289d8d4cb864a9a7bccb53fa04ce1d5a59cd7dca60cd2
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T11:54:20Z
accepted_tier: 1
accepted_attempt_id: d4c99fe1-3256-4197-b6b5-a53856e4a689
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8ae836af53954d1fa3c289d8d4cb864a9a7bccb53fa04ce1d5a59cd7dca60cd2
acceptance_record_digest: sha256:7c0c0a088cebf5aed02ea0ab8723b28240f84b6f49e39ca99bb8d0a6556bbf69
---

# O nome da tarefa começa pela sigla nas outras listas

## Pedido do dono
Spec 333, versão 2 (`~/.local/share/agent-observatory-specs/SPEC_333_SIGLA_E_DOIS_QUADROS.md`), palavras copiadas:
- "A sigla no começo do nome em Dashboard, Factories, Tarefas, Execuções, Traces, FinOps, Desempenho e Agile."
- "O nome de toda tarefa e de todo épico **DEVE** começar pela sigla, em toda tela que os lista."
- "A sigla **DEVE** sair de um lugar só. Tarefa sem factory **DEVE** mostrar só o número."
- "Tudo **DEVE** funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."

## Behavior
- **B-1** — GIVEN a lista de Tarefas e a página de uma tarefa WHEN desenhadas THEN `<Sigla>` é o irmão logo antes do título (no cartão, linha própria) e o texto do título não muda [pedido: "A sigla no começo do nome em Dashboard, Factories, Tarefas"]
- **B-2** — GIVEN a aba Execuções WHEN uma execução tem tarefa THEN a sigla é o irmão logo antes do atalho da tarefa, e cada opção do filtro Tarefa é "chave título" [pedido: "em toda tela que os lista"]
- **B-3** — GIVEN a lista de Traces (tabela e cartão) WHEN a tarefa da linha é a do dono THEN a linha traz `tarefaNumero` e a sigla vem antes do título; título de folha ou linha sem tarefa (`tarefaNumero: null`) fica como hoje [pedido: "A sigla **DEVE** sair de um lugar só"]
- **B-4** — GIVEN a lista aberta pelo bloco de tempo e custo do FinOps WHEN a linha tem número de tarefa THEN a sigla é o primeiro filho da célula do nome [pedido: "FinOps, Desempenho e Agile"]
- **B-5** — GIVEN o Desempenho (tabela, causas e lições) WHEN a tarefa tem chave THEN a sigla vem antes do título no lugar do número solto (`.numero` e o prefixo "N · " saem); sem chave, fica como hoje [pedido: "em toda tela que os lista"]
- **B-6** — GIVEN tarefa sem factory THEN só o número, com o nome falado "tarefa N, sem factory"; sem chave (rota sem o número ou com erro), nada é acrescentado nem inventado [pedido: "Tarefa sem factory **DEVE** mostrar só o número"]
- **B-7** — GIVEN 1272, 984 e 390 px WHEN a tela abre THEN não há rolagem lateral [pedido: "a 1272 × 649, 984 e 390 px"]

## Context
`src/server/sigla.ts`, `GET /api/siglas`, `components/Sigla.tsx` (`useSiglas`, `<Sigla numero chave />`) e `sigla.css` já existem (folha sigla-base-c2). O número já vem no dado em Tarefas, Execuções (`tarefaDeCadaExecucao`), FinOps (`LinhaDoBloco.tarefa`) e Desempenho (`l.tarefa`, `v.tarefa`). Só Traces não o tem: `TraceRow.tarefa` é o título; o número está em `dono.tarefa.numero` (`identidadeDe`).

## Goal
`tests/unit/sigla-listas.spec.ts` e `tests/e2e/sigla-listas.spec.ts` passam (já estão escritos; o WORKER não mexe em `tests/`).

## Onde mexer
- `server/traces.ts`: `TraceRow.tarefaNumero: number | null` (`dono.tarefa?.numero ?? null`, na `Identidade` e em `linhaDe`). Título de folha: `null`.
- `Traces.tsx`: `useSiglas()` uma vez; `<Sigla>` antes de `[data-testid=trace-tarefa]` na `Linha` e no `Cartao`, só com número.
- `Tarefas.tsx`: `useSiglas()` uma vez; `<Sigla>` antes de `.tarefa-titulo`.
- `tarefas/[numero]/page.tsx`: `<Sigla>` antes do `h1`; a 390 px ela não pode ficar depois do título (o `h1` usa `order: 3`).
- `Runs.tsx`: `<Sigla>` antes de `[data-testid=run-tarefa]`; na `option`, texto `chave título` (sem chave, só o título). O atalho segue escondido em lista estreita, como hoje.
- `TempoECusto.tsx`: `useSiglas()` onde a lista é montada; `<Sigla>` é o primeiro filho do `th` quando `l.tarefa !== null`.
- `Desempenho.tsx` chama `useSiglas()` uma vez e passa as chaves a `DesempenhoCausas` e `DesempenhoLicoes`. Com chave, a sigla substitui o número; na lista de causas e na de voltas é irmã do `a`, que fica só com o título.
- `sigla.css`: concentrar aqui o ajuste de layout (a grade de `.dc-lista li` tem 3 colunas; a sigla é um 4º filho). Não crescer a linha onde couber na mesma linha.

## Bordas
- entrada: chave igual ao número (sem factory) e número que a rota não conhece (eval_2, SL-E1, SL-E5, SL-E6)
- legado: sem resposta de `/api/siglas` ou sem chave as telas ficam como hoje, com os casos antigos (eval_2: LT-2, TP-1, L-1, TNM-4, DC-2, DT-4, AT-3); o CSV de Traces segue igual (eval_1, csv.spec.ts)
- colisao: sigla na grade de 3 colunas da lista de causas e no topo da página da tarefa a 390 (eval_2, SL-E2 e SL-E6)
- tempo: n/a — sem data; tarefa nova recebe a sigla na próxima busca ao vivo
- falha: falha da rota já coberta em `useSiglas` (SG-E5 da folha anterior); título de folha sem número (eval_1, SL-U1; eval_2, SL-E4)
- real: 1272 e 390 px (eval_2); 984 px, temas e es/en não são medidos aqui; com sigla real o cartão de Tarefas cresce uma linha (teto 124 px no SL-E1)

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/sigla-listas.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 100 nice -n 10 npx vitest run tests/unit/sigla-listas.spec.ts tests/unit/csv.spec.ts tests/unit/traces-nomes.spec.ts tests/unit/trace-da-tarefa.spec.ts tests/unit/sigla.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/sigla-listas.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "SL-E|TNM-4:|LT-2:|TP-1:|L-1:|DC-2:|DT-4:|AT-3:" tests/e2e/sigla-listas.spec.ts tests/e2e/traces-nomes.spec.ts tests/e2e/lista-de-tarefas.spec.ts tests/e2e/tarefa-pagina.spec.ts tests/e2e/execucoes-lista.spec.ts tests/e2e/desempenho-causas.spec.ts tests/e2e/desempenho-tela.spec.ts tests/e2e/aprendeu-tela.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, o número da tarefa na linha de Traces, CSV, idioma e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a sigla antes do título em Tarefas, página da tarefa, Execuções, Traces, FinOps e Desempenho, com as telas de antes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Vermelho na base
- `tests/unit/sigla-listas.spec.ts` e `tests/unit/csv.spec.ts`: `TraceRow` não tem `tarefaNumero` (o typecheck e o build falham).
- `tests/e2e/sigla-listas.spec.ts`: SL-E1 a SL-E6 não acham a sigla.
- Casos antigos do eval_2 (TNM-4, LT-2, TP-1, L-1, DC-2, DT-4, AT-3) rodados verdes na base. `LI-1` de `tempo-e-custo-listas.spec.ts` é vermelho na base e ficou fora.

## Papéis
- supervisor: Clarice | claude-best-practices-specialist
- worker: Lia | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` e apagar os de `creates_paths`. Nenhum dado é gravado.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- pôr a sigla dentro do elemento do título, ou calcular a sigla na tela
- buscar `/api/siglas` por linha ou por cartão
- tirar o número da sigla de um título (adivinhar) quando `tarefaNumero` é nulo

## Do-Not-Touch
- `src/server/sigla.ts`, `src/app/api/siglas/route.ts`, `src/components/Sigla.tsx`, `src/components/Agile.tsx`, `src/components/QuadroAgile.tsx`, `src/components/Backlog.tsx`, `src/components/PaginaDoEpico.tsx`, `package.json`

## Open Questions
- O filtro e a pílula "Tarefa" de Traces usam só o título (`opcoes.tarefas`, sem número): ficam sem sigla nesta folha.
