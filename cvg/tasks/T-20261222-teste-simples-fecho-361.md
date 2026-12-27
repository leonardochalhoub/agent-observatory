---
id: T-20261222-teste-simples-fecho-361
title: "Teste Simples: preservar diagnóstico de timeout"
titulo: "Não converter timeout em falha genérica no registro."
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
  - src/components/MaisPaginas.tsx
  - src/i18n/principal.json
  - src/app/api/teste-simples/route.ts
  - src/app/teste-simples/page.tsx
  - src/components/TesteSimples.tsx
  - src/i18n/teste-simples.json
  - src/server/teste-simples.ts
creates_paths: []
source_note: "Factory 361 v1"
created: 2026-12-26T19:49:57Z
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
accepted_at: 2026-12-27T00:05:50Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/teste-simples-desligado.spec.ts
signed_off: true
signed_off_by: dono:item-360:e5211
signed_off_at: 2026-12-26T23:55:40Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f83ca1b81a00a40819eb603fcc655375dfbf5ab4f2c84f2a4080ae8065efd83b
accepted_tier: 1
accepted_attempt_id: 8211be81-91f5-4e0d-9dde-aa5afd6228a9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f83ca1b81a00a40819eb603fcc655375dfbf5ab4f2c84f2a4080ae8065efd83b
acceptance_record_digest: sha256:79556c42b790b2ead84bbd99709c3ae5e24cb626347d80d5c7aced80ff51dd87
---
Papel: worker teste-simples-timeout | agentspec:python:python-developer.

## Pedido do dono
A folha retoma a Factory 360 v2; a causa do laço anterior foi a rota transformar o timeout da execução em uma falha genérica. A correção autorizada se limita à rota e preserva o restante do comportamento, as duas provas atuais e o aceite do risco em item-360:e5211.
§4 R-4, ~/.local/share/factory/specs/360/v2.md: “Falha ou demora DEVE aparecer no registro com o motivo, sem sumir.”
§5 A-4: “Teste: a falha na abertura do agente vira um registro com motivo.”

## Behavior
- **B-1** — GIVEN o executor sintético rejeita por timeout WHEN a rota monta o registro final THEN o registro fica com estado timeout e motivo visível que conserva o diagnóstico do timeout; não é convertido na falha genérica “falha inesperada durante o fluxo”. TSD-U3 existente é a prova principal. [pedido: "Falha ou demora DEVE aparecer no registro com o motivo, sem sumir."]
- **B-2** — GIVEN erro que não é timeout WHEN chega ao catch da rota THEN preserva a falha genérica atual e não faz retry; a resposta/persistência, a trava de origem, a persistência e o UI/history existentes continuam cobertos pelos testes atuais TSD-U1, TSD-U2 e TSD-E1. [pedido: "Falha ou demora DEVE aparecer no registro com o motivo, sem sumir."]

## Context
O laço anterior guardou o código de produto e executou a suíte; só TSD-U3 revelou a causa confirmada. O pacote preservado está em /home/leochalhoub/agent-observatory/.git/folha/guardado/teste-simples-desligado-c2-20261226-164117; foi reaplicado nesta branch e seus arquivos foram verificados por SHA-256. TSD-U3 foi restaurado sem alteração. TSD-E1 aguarda o GET inicial antes de preencher o campo para interagir depois de a página inicializar, conforme autorização do coordenador. A rota atual em src/app/api/teste-simples/route.ts captura toda rejeição e cria registroFalho com mensagem genérica; esta folha autoriza apenas essa rota como arquivo editável. Sem novo caso de teste ou alteração no código da tela e do adaptador. A resposta real mantém os demais requisitos 360 v2 e a prova real A-2 continua condicionada à aceitação e ao PR com risco aprovado.

## Escopo da entrega
A tarefa 361 v1 também pede publicar a aba preservada da tarefa 360 v2. Os caminhos de produto da aba estão no escopo do aceite e da entrega. Seus blobs devem corresponder à versão recuperada no commit d96c1557, salvo a rota corrigida pelo laço. O aceite executa as provas sobre o conjunto entregue.

## Goal
Distinguir timeout de erro inesperado na rota e persistir o motivo correto, mantendo os comportamentos aprovados e os testes atuais intactos.

## Guardrails
- Único arquivo no escopo editável: src/app/api/teste-simples/route.ts. Não criar/alterar outros arquivos.
- Preservar tests/unit/teste-simples-desligado.spec.ts byte a byte. Em TSD-E1, aguardar o GET inicial do histórico antes de preencher e manter todas as verificações.
- Não modificar adaptador, fluxo Orca, menu, página, componente, i18n, config ou política de segurança.
- Timeout reconhecido mantém estado timeout e motivo específico persistido; erro não relacionado a timeout mantém a falha genérica atual. Nenhum retry.
- Risco P2 aprovado pelo dono em item-360:e5211; manter a referência no contrato e no PR que encerra a Factory. Provas automáticas só com executor sintético, sem despacho real.

## Bordas
- entrada: rejeição sintética por timeout confere estado e motivo (tests/unit/teste-simples-desligado.spec.ts, TSD-U3)
- legado: histórico e tempos atuais preservados (tests/unit/teste-simples-desligado.spec.ts, TSD-U1)
- colisao: origem recusada antes do executor e sem gravar (tests/unit/teste-simples-desligado.spec.ts, TSD-U2)
- tempo: tempos sem medição continuam nulos, sem inventar duração (tests/unit/teste-simples-desligado.spec.ts, TSD-U1)
- falha: timeout não vira falha genérica e não repete execução (tests/unit/teste-simples-desligado.spec.ts, TSD-U3)
- real: n/a — somente executor sintético; prova A-2 real fica para o PR aprovado

## Success Criteria
```bash
eval_1() {
  root=$(git rev-parse --show-toplevel) || return
  ( cd "$root" || exit; set -o pipefail; timeout 120 bash -c 'npm run typecheck && nice -n 10 npx vitest run tests/unit/teste-simples-desligado.spec.ts --maxWorkers=2' 2>&1 | tail -40 )
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  ( set -o pipefail; timeout 420 flock /tmp/agent-observatory-e2e.lock npx playwright test --grep "TSD-" tests/e2e/teste-simples-desligado.spec.ts 2>&1 | tail -40 )
}
```

## Vermelho na base guardada
- Antes da correção, a execução preservada registra uma falha genérica no catch de timeout; TSD-U3 existente detecta o estado/motivo incorretos.
- TSD-U1, TSD-U2 e TSD-E1 são provas existentes do mesmo código preservado e devem continuar verdes; não as reescrever para mascarar a regressão.

## Exit Check
```bash
eval_1 && eval_2
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e unitários atuais; TSD-U3 discrimina timeout do catch genérico"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "UI e histórico preservados pelo único ajuste na rota; Playwright serializado só durante o teste"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Risco e PR
Aprovação P2 do dono: item-360:e5211, conforme §1 P2 da Factory 360 v2. O texto literal do aceite foi: “Fluxo de hoje, aceitando que o agente pode mudar ou apagar arquivos”. O laço não abre PR; o PR de encerramento deve conservar essa referência e a aprovação da Factory.

## Observability Hooks
Registro da rota em OBS_TESTE_SIMPLES_REGISTRO; estado/motivo de timeout; Dispatch/transcript já existentes e nenhuma interface nova. Nenhum despacho real é iniciado por estes evals.

## Anti-Patterns
- classificar timeout como falha inesperada genérica
- alterar TSD-U3 ou os outros testes existentes
- editar qualquer arquivo além de src/app/api/teste-simples/route.ts no laço
- retry automático ou despacho de agente real durante eval

## Papéis
- supervisor: Mussel | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Modelos
- supervisor: GPT-6.2 Sol, low
- worker: GPT-6 Luna, high
- juiz permanece metadado obrigatório do preflight e desligado por padrão; não executar nem habilitar.

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- alterar verificações ou remover casos da prova
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- tests/unit/teste-simples-desligado.spec.ts

## Open Questions
(none)
