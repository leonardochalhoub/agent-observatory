---
id: T-20261227-percurso-designer-420
title: "consertar os tres pontos da Designer no percurso"
titulo: "Resposta registrada, passagens numeradas e mapa ligado no celular"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/lib/percurso.ts
  - src/components/PercursoPergunta.tsx
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
  - src/i18n/principal.json
  - tests/unit/percurso.spec.ts
  - tests/e2e/teste-simples-percurso.spec.ts
  - tests/e2e/teste-simples-percurso-consertos.spec.ts
creates_paths: []
source_note: "tarefa 420: nota 7,5 da Designer, três consertos"
created: 2026-12-27T16:45:00Z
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
    - tests/unit/percurso.spec.ts
    - tests/e2e/teste-simples-percurso.spec.ts
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T16:49:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f4f013941452a7967da7d71df5ca051d6ad415a1a0fd7f8ca0464ade6318e295
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T17:01:47Z
accepted_tier: 1
accepted_attempt_id: ab07b537-8f21-4496-a5c8-3ef1d5e50c9c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f4f013941452a7967da7d71df5ca051d6ad415a1a0fd7f8ca0464ade6318e295
acceptance_record_digest: sha256:21881b58a48fa34e2b5bac82fa889e8769abb04bbb816ac5d9fc2d08aac35266
---
Papel: worker Rui | frontend-developer.

## Pedido do dono
"Teste Simples DEVE mostrar o mapa da Factory com a pergunta andando etapa por etapa, pelos registros reais, e a escolha entre ver tudo ou só o teste."

## Behavior
- **B-1** — `respostaMs` não marca mais a etapa `release`: não há registro de release, então Release nunca é marcado. O fim do teste aparece em `data-testid="percurso-resposta"` como "Resposta registrada · HH:MM:SS" (só com `respostaMs` numérico), e `percurso-ultimo` diz "Último registro · Resposta registrada · HH:MM:SS". O balão fica na última etapa provada (ex.: Implementa). [pedido: "pelos registros reais"]
- **B-2** — No computador, cada etapa provada mostra o número da passagem na ordem real (1, 2, 3) num selo redondo com `data-passagem="n"`, sem o ✓ (parece aprovação). Em "Só este teste", só o trecho do mapa que liga duas etapas provadas seguidas fica em destaque (`data-provado="sim"` na linha; hoje só Plano → Implementa pode ter); as demais linhas ficam fracas (opacidade baixa). Não invente trecho por etapas sem registro. [pedido: "a pergunta andando etapa por etapa"]
- **B-3** — A 390 px, nos dois modos, o mapa em pé mostra as ligações entre as etapas (traço vertical entre caixas vizinhas, `data-testid="percurso-ligacao"`) e o marcador "?" (`percurso-balao`) visível na etapa atual, sem rolagem lateral. [pedido: "mostrar o mapa da Factory"]

## Context
`percurso.ts` monta os marcos; `PercursoPergunta.tsx` o cabeçalho; `Fluxo.tsx` as fichas, `LINHAS` (dê a cada linha as etapas de origem e destino) e o balão; `fluxo.css` o modo celular, que hoje esconde as linhas SVG e o balão. Sem a propriedade `percurso` o mapa da tela Factories não muda. Texto novo "Resposta registrada" em `principal.json` com ["Respuesta registrada", "Answer recorded"]. Não use a palavra "Aguardando". Cores só por token. Atualize os três testes citados: eles esperam Release na resposta; passem a esperar B-1, B-2 (`data-passagem`, `data-provado`) e B-3 (balão e `percurso-ligacao` visíveis a 390). Não apague caso de teste.

## Goal
O percurso mostra só o que o registro prova, numerado, e ligado no celular.

## Bordas
- entrada: tests/unit/percurso.spec.ts — tempos nulos não entram
- legado: eval_2 — mapa da tela Factories segue igual
- colisao: eval_1 — chave sem repetição (idioma)
- tempo: tests/e2e/teste-simples-percurso.spec.ts — hora de São Paulo
- falha: tests/e2e/teste-simples-percurso.spec.ts — registro que parou no meio
- real: n/a — GET e POST simulados; prints com registro real depois

## Success Criteria

```bash
# eval_1: peças novas, tipos, percurso e idioma
eval_1() {
  grep -q 'percurso-resposta' src/components/PercursoPergunta.tsx && grep -q 'data-passagem' src/components/Fluxo.tsx && grep -q 'data-provado' src/components/Fluxo.tsx && grep -q 'percurso-resposta' tests/e2e/teste-simples-percurso.spec.ts && grep -q 'data-passagem' tests/e2e/teste-simples-percurso.spec.ts && grep -q 'percurso-ligacao' tests/e2e/teste-simples-percurso.spec.ts && npm run typecheck && npx vitest run tests/unit/percurso.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/numero-na-lista.spec.ts
}

# eval_2: telas do percurso e o mapa antigo, que usa o mesmo componente
eval_2() {
  npm run build && npx playwright test tests/e2e/teste-simples-percurso.spec.ts tests/e2e/teste-simples-percurso-consertos.spec.ts tests/e2e/fluxo.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "telas do percurso"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
  timeout_minutes: 25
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

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Rui | frontend-developer
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes para passarem
- marcar etapa sem registro

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
