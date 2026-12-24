---
id: T-20261222-fonte-por-factory
title: "A fonte de cada valor do cartão Por factory abre a janela"
titulo: "Fonte do número por factory"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/metrics.ts
  - src/app/api/provenance/route.ts
  - src/components/Finops.tsx
  - tests/e2e/finops-tres-cartoes.spec.ts
creates_paths:
  - tests/unit/fonte-por-factory.spec.ts
source_note: "F18a fonte-por-factory"
created: 2026-12-24T07:08:34Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T07:36:07Z
evidence_refs: []

tests:
  paths:
    - tests/unit/fonte-por-factory.spec.ts
    - tests/e2e/finops-tres-cartoes.spec.ts
signed_off: true
signed_off_by: supervisor:Lívia
signed_off_at: 2026-12-24T07:10:39Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9dbe2f5c8b55617176784f3f4f979af4734996ab5dafe38aea93e9421e4b1192
accepted_tier: 1
accepted_attempt_id: 4fbfc418-30b1-4dc0-9188-e936e9c37d6f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9dbe2f5c8b55617176784f3f4f979af4734996ab5dafe38aea93e9421e4b1192
acceptance_record_digest: sha256:0a7a43aaa30588cea98931e9ef202eaa174f61887c29eee354c4d17fe1b45c23
---
Papel: worker Bento | especialista-dados-ts.

# A fonte de cada valor do cartão "Por factory" abre a janela, como nos outros dois cartões

## Pedido do dono
"Um por consumo por fábrica" (23/12, chat do Professor, cartões "Por modelo" e "Por projeto") e "quero que tenha o link das origens da fonte da verdade" (23/12, 14h22). Regra R-15 e A-8 da spec v2: cada valor do cartão novo abre a fonte, como os outros dois.

## Behavior
- **B-1** — `/api/provenance` aceita `factory=<id>` junto do recorte do FinOps (`period`, `from`, `to`, `project`, `bucket`, `model`, `agent`, `billing`). Vale também `sem-factory`. Id que não existe devolve `items: []`, sem erro. Id com caracteres fora de `^[\w-]{1,64}$` é pedido inválido [pedido: "Um por consumo por fábrica"]
- **B-2** — `sources()` filtra as chamadas do recorte depois da consulta, como já faz com `bucket`: a factory de cada chamada vem de `factoryDasExecucoes` (a mesma que soma o cartão), e não há `run_id IN (…)`. A rota passa a função `(repos) => factoryDasExecucoes(db, lerDeclaracao().declaradas, repos)`, sem ciclo de importação [pedido: "Um por consumo por fábrica"]
- **B-3** — Para o recorte de uma factory, a fonte traz as mesmas linhas de origem que a soma das chamadas dela: as fontes de todas as factories declaradas mais as de `sem-factory` são exatamente as do total do período, sem sobra e sem repetição, em dia, semana, mês e 6 meses [pedido: "quero que tenha o link das origens da fonte da verdade"]
- **B-4** — Na tela (`src/components/Finops.tsx`), o cartão "Por factory" passa `source={(k) => src({ factory: k })}`, como "Por modelo" e "Por projeto". A tabela "Rows" do cartão também passa, se ficou sem `source`. Um clique no valor de uma factory e um no de "Sem factory" abrem a janela (`data-testid="provenance"`) com pelo menos uma linha [pedido: "quero que tenha o link das origens da fonte da verdade"]

## Bordas
- colisao: execução de uma factory que chamou a de outra (worker em pasta temporária) entra na fonte da factory de quem chamou, como na soma (tests/unit/fonte-por-factory.spec.ts, FPF-1)
- entrada: id que não existe, ou `factory` vazio, devolve lista vazia ou pedido inválido, nunca erro (tests/unit/fonte-por-factory.spec.ts, FPF-2; rota, eval_1)
- legado: sem `factory` no pedido, a fonte do total e dos outros cartões é a de hoje (tests/unit/fonte-por-factory.spec.ts, FPF-3; tests/e2e/finops-tres-cartoes.spec.ts, eval_2)
- tempo: a fonte respeita o período e o `bucket` junto com a factory (tests/unit/fonte-por-factory.spec.ts, FPF-1)
- falha: sem a função de factoria, toda chamada conta como `sem-factory`, sem erro (tests/unit/fonte-por-factory.spec.ts, FPF-3)
- real: servidor real com `OBS_FACTORIES` inventado ("Factory Aurora", repositório f-tree) e clique em "Aurora" e em "Sem factory" (tests/e2e/finops-tres-cartoes.spec.ts, FT-1, eval_2)

## Goal
Cada valor do cartão "Por factory" abre uma fonte que soma exatamente ao valor clicado, e a soma das factories mais "Sem factory" é a fonte do total.

## Context
- Soma do cartão: `metrics.ts` `finops()` (folha `gasto-por-factory`), com `factoryDasExecucoes(db, declaradas, repos)`. A fonte usa a mesma função.
- `sources(db, q)` em `metrics.ts`: o ramo do FinOps (`q.finops`) já filtra por `bucket`. O filtro de `factory` entra ali, depois da consulta de `usage`, e também no filtro de `summed` (duração).
- `SourceQuery.finops` ganha `factory?: string`. `sources(db, q, factoriaDe?)` recebe a função como 3º argumento opcional; a rota de `src/app/api/provenance/route.ts` lê `factory` e passa a função.
- A base desta folha já tem `byFactory`, o cartão "Por factory" em `src/components/Finops.tsx` (sem `source`) e a tabela `Rows` dele, também sem `source`.
- Repositório PÚBLICO: as factories da prova são inventadas ("Factory Aurora").

Além do Do-Not-Touch abaixo, não mudam: `src/lib/operacoes.ts`, `src/server/factories.ts`, `config/prices.json`, `src/server/adapters/**`, `src/i18n/**`, os testes da folha de tela

## Open Questions
- Nenhuma.

## Success Criteria

```bash
# eval_1: tipos e a prova de unidade: a soma das fontes por factory é a fonte do total, sem sobra e sem repetição
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck && npx vitest run tests/unit/fonte-por-factory.spec.ts --maxWorkers=2
}
# eval_2: o cartão abre a fonte de uma factory e de Sem factory no servidor real (build e servidor, um por vez)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-tres-cartoes.spec.ts -g "FT-1" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; fonte por factory somada igual à do total em dia, semana, mês e 6 meses, sem sobra e sem repetição; id desconhecido vazio; sem função, sem-factory"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "clique no valor de uma factory e no de Sem factory abre a janela com pelo menos uma linha, no servidor real"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Lívia | agentspec:architect:genai-architect
- worker: Bento | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
