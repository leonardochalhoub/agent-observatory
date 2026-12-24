---
id: T-20261222-factories-selos
title: "Selos e total da aba Factories nos três idiomas"
titulo: "Selos em três idiomas"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Factories.tsx
  - src/lib/factories.ts
  - src/i18n/principal.json
  - tests/fixtures/idioma/principal.json
creates_paths:
  - tests/unit/factories-selos.spec.ts
source_note: "F18a factories-selos"
created: 2026-12-24T05:40:03Z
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
accepted_at: 2026-12-24T05:46:48Z
evidence_refs: []

tests:
  paths:
    - tests/unit/factories-selos.spec.ts
signed_off: true
signed_off_by: supervisor:Manuela
signed_off_at: 2026-12-24T05:41:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:54f6d7dc1f391084bb51a4caed159f2d5e39ff527af4904360251e9a6f016642
accepted_tier: 1
accepted_attempt_id: 2c4367dc-b718-4469-91e1-412369fd18d1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:54f6d7dc1f391084bb51a4caed159f2d5e39ff527af4904360251e9a6f016642
acceptance_record_digest: sha256:4d2923ea554c2b4d4365ad87ce3117d7ac2c66b433acdc4b5851cfe00586af5a
---
Papel: worker Nina | especialista-telas.

# Na aba Factories, o que sobrou em português sai no idioma escolhido

## Pedido do dono
"a aba hoje só fala português, e 'nesta semana' precisa das três formas" (23/12, item 6 do pedido da aba Factories). Na prévia em inglês e espanhol sobraram textos em português: o "3 de 7" da faixa do topo de `/factories` e os selos de estado das tarefas em `/factories/[id]` ("Planejada", "Concluída" e os demais).

## Behavior
- **B-1** — O número de factories trabalhando na faixa do topo sai no idioma: "1 of 3" em inglês, "1 de 3" em espanhol e português [pedido: "a aba hoje só fala português"]
- **B-2** — Os selos de estado das tarefas (`seloDaTarefa` em `src/lib/factories.ts`) saem da tabela com `t("…")`, nos seis estados [pedido: "a aba hoje só fala português"]
- **B-3** — O `aria-label` do grupo de período e o botão "Tentar de novo" (lista e página) passam por `t("…")` [pedido: "a aba hoje só fala português"]
- **B-4** — Os textos fixos que o servidor manda para "Sem factory" (o resumo e os nomes das três partes) passam por `traduz`. Nome e resumo das factories do `factories.yaml` não se traduzem [pedido: "a aba hoje só fala português"]

## Bordas
- colisao: não criar chave só de lugares e " de ", como "{n} de {total}": `traduz` a casaria com qualquer texto do servidor que tenha " de ". Para o B-1, use a chave exata "de" (eval_1, tests/unit/idioma.spec.ts, ID-6)
- entrada: estado nulo ou desconhecido segue "Estado desconhecido" (tests/unit/factories-tela.spec.ts, FL-2, eval_1)
- legado: em português a tela mostra o que mostra hoje (tests/unit/factories-selos.spec.ts, FS-5, e tests/unit/factories-tela.spec.ts, eval_1)
- tempo: não muda; datas e "há N" já saem da tabela (tests/unit/idioma-principal.spec.ts, eval_1)
- falha: a tela de erro mostra o botão no idioma (tests/unit/factories-selos.spec.ts, FS-3, eval_1)
- real: a lista, a página de uma factory e "Sem factory" renderizadas em inglês e espanhol, com dados inventados (tests/unit/factories-selos.spec.ts, FS-1 a FS-4, eval_1)

## Textos da tabela
Entram em `src/i18n/principal.json` e em `tests/fixtures/idioma/principal.json` (chave: [espanhol, inglês]). Os selos e "Tentar de novo" e "Período" já estão na tabela.

```json
"de": ["de", "of"],
"O que não é de nenhuma factory declarada.": ["Lo que no es de ninguna factory declarada.", "Not part of any declared factory."],
"Conversas com os bots": ["Conversaciones con los bots", "Conversations with the bots"],
"Agentes sem supervisor conhecido": ["Agentes sin supervisor conocido", "Agents with no known supervisor"],
"Outras pastas": ["Otras carpetas", "Other folders"]
```

## Fora desta folha
Os avisos de `factories.yaml` malformado (`src/server/factories.ts`) já passam por `traduz`, mas não estão na tabela e seguem em português.

## Goal
A lista, a página de uma factory e "Sem factory" não mostram texto de tela em português quando o idioma é inglês ou espanhol.

## Context
A folha factories-idioma levou a aba para a tabela. A varredura ID-4 não pega literal que já é chave mas não passa por `t()`, nem texto montado cujo pedaço fixo é curto, nem texto que vem do servidor.

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/factories-selos.spec.ts tests/unit/factories-tela.spec.ts tests/unit/factories.spec.ts tests/unit/factories-idioma.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; faixa, selos, período, botão de erro e textos de Sem factory em inglês e espanhol; português igual; tabela de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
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
