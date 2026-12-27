---
id: T-20261227-mapa-ajustes-425
title: "anel a 390, Respondida sem traco a mais, balao sem passar por etapa sem registro"
titulo: "Mapa do Teste Simples: anel no celular e balão honesto"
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
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
  - src/components/TesteSimples.tsx
  - tests/unit/percurso-mapa.spec.ts
  - tests/e2e/teste-simples-percurso.spec.ts
  - tests/e2e/teste-simples-percurso-consertos.spec.ts
creates_paths: []
source_note: "tarefa 425, o dono autorizou terminar em 27/12"
created: 2026-12-27T18:25:00Z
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
    - tests/unit/percurso-mapa.spec.ts
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-27T19:11:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:415ba08d5fb2dcf3f812a948cb778268424acbd33c668469fde9dcc1e51730f3
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T19:17:01Z
accepted_tier: 1
accepted_attempt_id: 82d18a7f-252d-46e3-8a49-560ec26cddd5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:415ba08d5fb2dcf3f812a948cb778268424acbd33c668469fde9dcc1e51730f3
acceptance_record_digest: sha256:5fd43ab5781cdd1fb8b08ea89aeeba025c073b33fcbc00f27d432cc3dcb90fab
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
"primeiro, a animação bonita com brilhos e cores que pensamos antes não existe aqui. segundo, eu fiz uma pergunta simples, e ela parou na implementação, e já saiu a Resposta, e a tarefa teste tá presa em implementação."
"sim claro nem deveria ter parado pra perguntar isso"

## Behavior
- **B-1** — Até 599 px, no percurso, o anel fica só na etapa atual: hoje `.fluxo-no` vira `position:static!important` e o `.anel` (absolute) cresce até o palco e contorna o mapa inteiro. Use `position:relative!important` (com left/top auto). [pedido: "a animação bonita com brilhos e cores"]
- **B-2** — Até 599 px, com a resposta, a caixa `percurso-respondida` vem logo abaixo de Implementa com UM só traço entre as duas; o traço Implementa→Verifica não aparece acima dela (nem entre Implementa e a caixa). [pedido: "a tarefa teste tá presa em implementação"]
- **B-3** — O balão não passa por cima de Spec nem de Aprova a spec (não há registro delas; seguem "pulada: sem registro"). Só no percurso e só quando pedido→plano é ligação provada, desenhe um desvio direto `pedido → plano` (pontos "319,95 319,106 689,106 689,116", cor humano, `data-provado="sim"`), que passa no vão entre as duas. O balão só anima por um trecho DIRETO de/para (seta existente ou o desvio): chame `trajeto` só com os trechos cujo `de` e `ate` são os dois do passo; sem trecho direto, só muda de lugar. No celular, pedido→plano também só muda de lugar (a coluna passaria sobre as caixas). Sem a prop `percurso`, nada muda na tela Factories. [pedido: "brilhos e cores que pensamos antes"]
- **B-4** — `TesteSimples.tsx`: durante o envio, escolha o registro do percurso pela pergunta igual, estado diferente de "ocupado" e `id` que NÃO estava no histórico antes do envio (guarde os ids no enviar), em vez de comparar `em` com o relógio. O teste de tela da linha 25 usa data fixa e hoje não acha o registro. [pedido: "já saiu a Resposta"]

## Context
Leia `Fluxo.tsx` (LINHAS, efeito do balão, `ordem`), `fluxo.css` (bloco `max-width:599px`) e `TesteSimples.tsx` (`percursoRegistro`). Acrescente em `tests/unit/percurso-mapa.spec.ts` um caso para B-1 (lê fluxo.css), B-2 e B-3 (chame o desvio pelo nome `desvio` no código). Em `tests/e2e/teste-simples-percurso.spec.ts`, a asserção da linha 82 (`line[data-provado="sim"]` com contagem 1) passa a valer a contagem nova: desvio (3 linhas) + plano→implementa (1) + resposta (1) = 5; confira as outras contagens de linha do mesmo arquivo. Não apague casos. Hoje um caso de percurso-mapa.spec.ts falha: a 424 (já na base) acrescentou FaixaSupervisor, que lê um campo que o dado simulado do teste não tem; complete o dado simulado. Não rode Playwright nem `npm run build`.

## Goal
O mapa mostra com movimento só o que o registro prova, também no celular.

## Bordas
- entrada: tests/unit/percurso-mapa.spec.ts — sem plano não há desvio
- legado: eval_1 — sem a prop percurso o mapa da tela Factories não muda
- colisao: n/a — sem texto novo
- tempo: n/a — B-4 deixa de depender do relógio
- falha: tests/unit/percurso-mapa.spec.ts — parada não brilha
- real: n/a — telas e quadros conferidos uma vez no fim, com dados inventados

## Vermelho na base
`tests/unit/percurso-mapa.spec.ts`: o dado simulado não tem o campo que a faixa do SUPERVISOR (424) lê; esta folha completa o dado.

## Success Criteria

```bash
# eval_1: tipos, unidade e componente
eval_1() {
  grep -q 'desvio' src/components/Fluxo.tsx && grep -q 'desvio' tests/unit/percurso-mapa.spec.ts && npm run typecheck && npx vitest run tests/unit/percurso-mapa.spec.ts tests/unit/percurso.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade e componente do mapa"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Vera | claude-best-practices-specialist

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes para passarem
- marcar etapa sem registro

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
