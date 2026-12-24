---
id: T-20261222-factories-idioma
title: "Aba Factories nos três idiomas"
titulo: "Factories em três idiomas"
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
  - src/components/Factories.tsx
  - src/lib/factories.ts
  - src/app/factories/[id]/page.tsx
  - src/app/factories/page.tsx
  - src/i18n/principal.json
  - tests/fixtures/idioma/principal.json
creates_paths:
  - tests/fixtures/idioma/factories.arquivos
  - tests/unit/factories-idioma.spec.ts
  - tests/e2e/factories-idioma.spec.ts
source_note: "F18a factories-idioma"
created: 2026-12-24T04:45:55Z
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
accepted_at: 2026-12-24T05:16:04Z
evidence_refs: []

tests:
  paths:
    - tests/fixtures/idioma/factories.arquivos
    - tests/unit/factories-idioma.spec.ts
    - tests/e2e/factories-idioma.spec.ts
signed_off: true
signed_off_by: supervisor:Manuela
signed_off_at: 2026-12-24T04:49:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ad043007d26002bba1604c51ca4d975e0b2a0ae3aea2df07a9311d6477646b92
accepted_tier: 1
accepted_attempt_id: 62fdb765-18bd-425d-8e38-e651e1eb2b43
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ad043007d26002bba1604c51ca4d975e0b2a0ae3aea2df07a9311d6477646b92
acceptance_record_digest: sha256:933f37fe58a949bf12816f150071a67c13e273d3f9e737367e36ad9ceaba3492
---
Papel: worker Nina | especialista-telas.

# A aba Factories e a página de uma factory falam o idioma escolhido, inclusive o inglês

## Pedido do dono
"a aba hoje só fala português, e 'nesta semana' precisa das três formas" (23/12, item 6 do pedido da aba Factories). Na prévia em inglês, a aba continua quase toda em português: rótulos da faixa do topo e dos cartões, botões "N tarefas/execuções/traces", selo "Trabalhando agora" e "Parada há N h", "Última atividade em", resumo de agentes e custo, e a página `/factories/[id]`.

## Behavior
- **B-1** — Todo texto da aba e da página de uma factory sai da tabela de idioma, com `t("…")`, nos três idiomas: rótulos da faixa, dos cartões e da página, selos de estado, "Agora", "De onde vem", "Ver todas as factories" [pedido: "a aba hoje só fala português"]
- **B-2** — Os botões de contagem ("N tarefas", "N execuções", "N traces") e o resumo de agentes e custo usam `{lugares}` na tabela, para o número e a palavra saírem na ordem e no plural do idioma escolhido [pedido: "a aba hoje só fala português, e 'nesta semana' precisa das três formas"]
- **B-3** — Os números passam pelas funções de `src/components/format.ts` no idioma escolhido. `plural()` de `src/lib/factories.ts` não força pt-BR: em inglês "1,188 tasks" e "1 task"; em espanhol "1188 tareas"; em português, "1.188 tarefas" como hoje [pedido: "a aba hoje só fala português"]
- **B-4** — Estado e datas relativas ("Parada há N h", "há 5 min", "Última atividade em …") saem da tabela, com o número no lugar certo, e a data na ordem do idioma pela função de `format.ts` [pedido: "Última atividade em"]
- **B-5** — Nome e resumo de cada factory vêm do `factories.yaml` e não se traduzem; "Sem factory" é o único nome de factory que sai da tabela [pedido: "a aba hoje só fala português"]

## Bordas
- colisao: chave repetida entre tabelas de idioma (eval_1, tests/unit/idioma-principal.spec.ts)
- entrada: período desconhecido segue 400, e o idioma guardado fora de en/es/pt cai em português (tests/unit/idioma.spec.ts, ID-3, eval_1)
- legado: a aba em português mostra exatamente o que mostra hoje, com os números em pt-BR (tests/unit/factories-idioma.spec.ts FI-1, e tests/e2e/factories.spec.ts, eval_2)
- colisao: nome de factory ou resumo que tem palavra igual à da tabela não é trocado (lacuna: sem teste ainda)
- tempo: "há N min", "há N h", "há N dias" e as datas no formato do idioma, com o relógio do teste (tests/unit/idioma-principal.spec.ts, IU-2 e IU-3, eval_1)
- falha: texto que ficou fora da tabela aparece no teste de varredura, com arquivo e linha (tests/unit/idioma.spec.ts, ID-4, eval_1)
- real: a página em inglês de uma factory e a lista, com dados inventados (tests/e2e/factories-idioma.spec.ts FIE-1 e FIE-2, eval_2)

## Arquivos do teste que já estão na base desta folha
- `tests/fixtures/idioma/factories.arquivos`: lista `src/components/Factories.tsx`, `src/lib/factories.ts`, `src/app/factories/[id]/page.tsx` e `src/app/factories/page.tsx`. Com ela, ID-4 de `tests/unit/idioma.spec.ts` aponta cada texto solto (42 achados hoje).
- `tests/unit/factories-idioma.spec.ts` (FI-1): vermelho na base, `expected '1.188 tarefas' to be '1,188 tasks'`.
- `tests/e2e/factories-idioma.spec.ts` (FIE-1, FIE-2): abre `/factories` e `/factories/horta` com o cookie `obs-idioma-escolhido=en`, dados inventados; não rodado nesta preparação.

## Goal
A aba Factories e a página de uma factory aparecem inteiras no idioma escolhido, com os números no padrão dele.

## Context
A folha anterior levou à tabela só os textos novos do período; o resto da aba segue em português. A tabela mora em `src/i18n/*.json` e o código chama `t("...")`.

## Success Criteria

```bash
# eval_1: tipos, a varredura de texto solto (ID-4) e o plural por idioma
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/factories-idioma.spec.ts tests/unit/factories.spec.ts --maxWorkers=2
}
# eval_2: a aba e a página de uma factory em inglês, com o build feito
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/factories-idioma.spec.ts tests/e2e/factories.spec.ts -g "FIE-|FT-2:|FT-6:"
}
```

Limite de navegador: 3 minutos para o eval_2.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "varredura de texto solto nos arquivos da aba (ID-4), plural e número por idioma (FI-1), e a tabela de idioma (ID-1, IU-2, IU-3)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a aba e a página de uma factory em inglês, sem texto em português, com o número no formato inglês (E2E)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 150
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
eval_1
eval_2
```

## Papéis
- supervisor: Manuela | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
