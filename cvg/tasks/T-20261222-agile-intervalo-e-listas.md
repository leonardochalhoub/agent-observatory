---
id: T-20261222-agile-intervalo-e-listas
title: "Intervalo e listas do Agile"
titulo: "Ajustar intervalo, abas e listas do Agile"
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
  - src/components/LinhaDoTempo.tsx
  - src/components/agile.css
  - src/components/quadro-epico.css
creates_paths: []
source_note: "F18a agile-intervalo-e-listas"
created: 2026-12-26T20:41:47Z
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
accepted_at: 2026-12-26T21:08:02Z
evidence_refs: []

tests:
  na: "provas do supervisor já commitadas antes da assinatura"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T20:47:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:db406245b676503227dd06df0bbe6dfd03fb45e106fdcbe9602f983243c402ec
accepted_tier: 1
accepted_attempt_id: d3142d02-7541-4a5f-958d-2060f08c605b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:db406245b676503227dd06df0bbe6dfd03fb45e106fdcbe9602f983243c402ec
acceptance_record_digest: sha256:d6f29ae8cddf2f27f6b100890f006d765f8c8ffcf597ea46fc5d321b430e1fa1
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Context
Conferência da versão 0.7 no commit da suíte. Os testes usam dados fictícios e já entram commitados na folha.

## Goal
Preservar a tela e as interações confirmadas pelas provas de regressão.

## Behavior

- **B-1** — A Linha do tempo no celular continua exibindo seus cartões quando uma história concluída tem início e não tem fim conhecido. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — No Backlog, a aba selecionada mantém o realce de Agile, as demais não ganham fundo próprio e a lista de épicos não herda borda e sombra de botão padrão. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-3** — Os botões e a navegação continuam selecionáveis e a lista lateral existe só no Backlog. [pedido: "os defeitos confirmados foram corrigidos"]

- **B-4** — A 390 px no Quadro, as listas de Visão e Épico dividem a linha com pelo menos 120 px cada. O título aprovado cabe numa linha sem rolagem horizontal. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas

- entrada: história concluída com começo e sem data final; Backlog escuro e celular. (eval_2)
- legado: histórias com data final e outros modos ficam representados como antes. (eval_2)
- colisao: tarefa antiga no mesmo épico e regras CSS compartilhadas. (eval_2)
- tempo: período e relógio da fixture sem mudança. (eval_2)
- falha: um fim ausente não produz data inválida nem derruba a tela. (eval_2)
- real: duas cenas sintéticas em navegador; 1272 para Backlog e 390 para Linha do tempo. (eval_2)

## Evidência
LT-P0 falha antes do título Agile renderizar quando o épico tem uma história concluída sem fim registrado. Em `periodoDe`, `Math.max` recebe a data ausente e devolve `NaN`, que chega à formatação ISO no cartão. Preserve o fim desconhecido e mostre “hoje” no intervalo sem inventar uma conclusão.
BL-E5252 está verde na amostra isolada. Ajuste a exclusão do estilo-base do botão usando `:where(:not(.quadro *), .agile-visoes *, .bl-lado *)` no seletor atual para deixar os estilos de abas e lista do Agile valerem.
AQ-13 mede uma das listas em 18 px a 390. Preserve a linha e os dois pisos definidos no teste. A amostra confirmou duas colunas de mesmo tamanho nas listas, com o título usando as duas colunas.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-tempo.spec.ts tests/e2e/agile-backlog.spec.ts tests/e2e/agile-quadro.spec.ts -g "LT-P0:|BL-E5252:|AQ-13 " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos da folha
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Prova de tela e guardas diretamente ligados ao comportamento
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 480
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
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Eva | especialista-telas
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
