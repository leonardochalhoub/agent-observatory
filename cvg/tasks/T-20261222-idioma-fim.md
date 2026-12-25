---
id: T-20261222-idioma-fim
title: "Correções da tradução e título do painel do agente"
titulo: "Tradução revisada e título inteiro"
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
  - src/i18n/agile-muda.json
  - src/i18n/arquitetura.json
  - src/i18n/casca.json
  - src/i18n/conversa.json
  - src/i18n/desempenho.json
  - src/i18n/detalhe.json
  - src/i18n/finops.json
  - src/i18n/fontes.json
  - src/i18n/principal.json
  - src/i18n/tokenomics.json
  - src/i18n/traces.json
  - src/app/globals.css
  - tests/e2e/listas-idioma.spec.ts
  - tests/e2e/rodape.spec.ts
  - tests/fixtures/aprendeu-textos.json
  - tests/fixtures/conversa-desenho/textos.json
  - tests/fixtures/idioma/197-arquitetura.json
  - tests/fixtures/idioma/197-detalhe.json
  - tests/fixtures/idioma/casca.json
  - tests/fixtures/idioma/detalhe.json
  - tests/fixtures/idioma/finops.json
  - tests/fixtures/idioma/principal.json
  - tests/fixtures/idioma/traces.json
  - tests/unit/factories-selos.spec.ts
  - tests/unit/idioma-principal.spec.ts
  - tests/e2e/detalhe-titulo.spec.ts
  - tests/fixtures/revisao-idioma-aplicada.json
  - tests/unit/revisao-idioma-aplicada.spec.ts
creates_paths: []
source_note: "F18a idioma-fim"
created: 2026-12-25T00:56:13Z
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
accepted_at: 2026-12-25T01:13:56Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/listas-idioma.spec.ts
    - tests/e2e/rodape.spec.ts
    - tests/fixtures/aprendeu-textos.json
    - tests/fixtures/conversa-desenho/textos.json
    - tests/fixtures/idioma/197-arquitetura.json
    - tests/fixtures/idioma/197-detalhe.json
    - tests/fixtures/idioma/casca.json
    - tests/fixtures/idioma/detalhe.json
    - tests/fixtures/idioma/finops.json
    - tests/fixtures/idioma/principal.json
    - tests/fixtures/idioma/traces.json
    - tests/unit/factories-selos.spec.ts
    - tests/unit/idioma-principal.spec.ts
    - tests/e2e/detalhe-titulo.spec.ts
    - tests/fixtures/revisao-idioma-aplicada.json
    - tests/unit/revisao-idioma-aplicada.spec.ts
signed_off: true
signed_off_by: supervisor:Simone
signed_off_at: 2026-12-25T01:05:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2dff1ad204961d4d7cf8f53aa05ab9679cddcc81ec650df1031c63795cf30ca6
accepted_tier: 1
accepted_attempt_id: 56635470-070c-47b9-8932-44d9dbf18901
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2dff1ad204961d4d7cf8f53aa05ab9679cddcc81ec650df1031c63795cf30ca6
acceptance_record_digest: sha256:63e2b8fc884c6c967a968bb55d522533d6955117c47a39941f2cceed7f2e5733
---
Papel: worker Sol | translator-es; leia a definição dela e atue como tal.

# Correções da revisão de espanhol e inglês, e o título do painel do agente

## Pedido do dono
"Avalie com um worker translator a qualidade das traduções" (24/12). Coordenador: "com a revisão e as correções de src/i18n" e "O título do painel do agente que parte a palavra a 1272 em inglês".

## Goal
As correções apontadas entram nas tabelas, e o título do painel do agente não parte palavra.

## Context
As tabelas de tradução são src/i18n/*.json, {"português": ["espanhol", "inglês"]}. A lista de correções já está em tests/fixtures/revisao-idioma-aplicada.json: cada item tem arquivo, chave, coluna (0 = espanhol, 1 = inglês) e sugerida. O título é a regra `.detalhe-cab` em src/app/globals.css.

## Behavior
- **B-1** — Para cada item de tests/fixtures/revisao-idioma-aplicada.json, trocar em `arquivo`, na `chave`, só a posição `coluna` pelo valor `sugerida`, mantendo o formato das linhas. São 62 itens: um script curto em python que edita linha a linha serve. Não mudar chaves nem outras frases. [pedido: "correções de src/i18n"]
- **B-2** — Em src/app/globals.css: `.detalhe-cab` ganha `flex-wrap: wrap`; `.detalhe-cab h2` passa a `flex: 1 1 200px` e `overflow-wrap: break-word`. [pedido: "parte a palavra a 1272 em inglês"]

## Bordas
- entrada: frase com {lugares} mantém os lugares (tests/unit/idioma.spec.ts, eval_1)
- legado: o português (as chaves) não muda (eval_1)
- colisao: a mesma chave em um só arquivo (eval_1)
- tempo: n/a — sem relógio
- falha: item não aplicado reprova (tests/unit/revisao-idioma-aplicada.spec.ts, eval_1)
- real: o título mede 200 px ou mais a 1272 em inglês (tests/e2e/detalhe-titulo.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: correções aplicadas, tabelas íntegras, tipos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && timeout 200 npx vitest run tests/unit/revisao-idioma-aplicada.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/factories-selos.spec.ts tests/unit/conversa-na-tarefa.spec.ts tests/unit/desempenho-aprendeu.spec.ts tests/unit/agora-texto.spec.ts 2>&1 | tail -30
}
# eval_2: o título do painel do agente na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build >/dev/null 2>&1 && timeout 300 npx playwright test tests/e2e/detalhe-titulo.spec.ts 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "correções aplicadas e tabelas íntegras (vitest)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "título do painel do agente (playwright)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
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
eval_1 && eval_2
```

## Papéis
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Sol | translator-es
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
