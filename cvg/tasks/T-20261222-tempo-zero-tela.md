---
id: T-20261222-tempo-zero-tela
title: "Tempo registrado e pontos tardios na tarefa"
titulo: "Tempo registrado da tarefa"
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
  - src/components/PainelPontos.tsx
  - src/components/Conversa.tsx
  - src/i18n/agile-tempo.json
  - tests/e2e/tempo-zero.spec.ts
  - tests/e2e/agile-escala.spec.ts
  - tests/e2e/conversa-na-tarefa.spec.ts
  - tests/unit/tempo-zero.spec.ts
creates_paths: []
source_note: "F18a tempo-zero-tela"
created: 2026-12-27T14:16:12Z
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
accepted_at: 2026-12-27T20:41:00Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tempo-zero.spec.ts
    - tests/e2e/agile-escala.spec.ts
    - tests/e2e/conversa-na-tarefa.spec.ts
    - tests/unit/tempo-zero.spec.ts
signed_off: true
signed_off_by: supervisor:Otávio
signed_off_at: 2026-12-27T14:54:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ec46c1fff1e90967b4b7777375c5aeef79d39b02dd9eb8c098577fca9d7cdb84
accepted_tier: 1
accepted_attempt_id: f75c1a2f-5c76-44c1-8d84-8841a7b42449
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ec46c1fff1e90967b4b7777375c5aeef79d39b02dd9eb8c098577fca9d7cdb84
acceptance_record_digest: sha256:534d7c2c59aaf04c4606c8469dfa6cd3dc75973727afa312db540241d544a877
---
Papel: worker Fio | especialista-telas.

## Pedido do dono
> Corrigir 0 min somando tempo e custo das filhas sem duplicação, com indicação de soma. Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação. Marcar ponto inserido após o fim como dado depois e excluir da comparação.

## Goal
Definir a apresentação, em PainelPontos e Conversa, da conta de execução assinada: ausência de execução explícita, indicação quando a conta é agregada, e estimativa inserida depois do fecho identificada e fora da comparação. Preservar marcos administrativos e o comportamento existente da conta da 359.

## Context
A história expõe `contaExecucao`, `medidoMin`, `comparacao`, `terminadaEm` e pontos com `depoisDoFecho`; os campos são definidos pela conta assinada. `null` em medidas/comparação representa ausência e não deve ser convertido em zero. Execução agregada tem origem declarada no modelo; conversa e espera/inatividade não provam execução. Ponto estritamente posterior ao fecho conserva valor e timestamp, mas não participa da comparação; ponto no fecho continua elegível.

A entrega desta tela limita-se a `PainelPontos`, `Conversa` e `src/i18n/agile-tempo.json`, com mensagens em português, espanhol e inglês. Factory monta ficha e papéis via `spec2.sh`. Não criar controles, destinos ou divisão de escopo da 413. O executor altera somente a apresentação nos arquivos citados; os testes estão selados.

## Behavior
- **B-1** [pedido: "Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação."] Quando não houver execução comprovada, PainelPontos informa "sem execução registrada"; não apresenta duração/custo como zero nem comparação. Mantém começo, fecho e demais marcos administrativos disponíveis.
- **B-2** [pedido: "somando tempo e custo das filhas sem duplicação, com indicação de soma."] Quando a conta assinada indicar agregação, identificar claramente que o tempo/custo mostrado é agregado. Exibir apenas valores e procedência fornecidos pela conta; preservar nulos para custo ausente.
- **B-3** [pedido: "Marcar ponto inserido após o fim como dado depois e excluir da comparação."] Para `depoisDoFecho`, preservar e exibir valor e timestamp com indicação de dado posterior, sem mostrar comparação. Ponto no fecho não recebe essa indicação e permanece elegível.
- **B-4** [pedido: "Sem filhas ou agentes, mostrar sem execução registrada em vez de zero ou comparação."] Conversa preserva a conversa e os marcos administrativos disponíveis, sem inferir execução ou duração a partir de mensagens.
- **B-5** [pedido: "indicação de soma."] Apresentar os dados nos três idiomas configurados em `agile-tempo.json`, com textos equivalentes e interpolação consistente.
- **B-6** [pedido: "somando tempo e custo das filhas sem duplicação, com indicação de soma."] Não alterar números, intervalos, valores ou elegibilidade produzidos pela conta assinada; limitar a mudança à apresentação dos dados citados.

## Bordas
- entrada: `contaExecucao` ausente e `medidoMin`/`comparacao` nulos mostram ausência de execução, nunca zero ou comparação (eval_2).
- legado: conta própria mantém os valores assinados; conta agregada informa a procedência e preserva marcos administrativos (eval_2).
- colisao: valores/custos já agregados pela conta aparecem uma vez, sem recomputação ou duplicação na tela (eval_2).
- tempo: estimativa posterior mantém valor e timestamp, mostra indicação de dado posterior e não tem comparação; estimativa exatamente no fecho segue elegível (eval_2).
- falha: conversa, espera ou inatividade sem execução comprovada não é apresentada como execução (eval_2).
- real: textos e estados equivalentes em português, espanhol e inglês nos dois componentes (eval_2).

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run typecheck || return $?
  npx vitest run tests/unit/tempo-zero.spec.ts --maxWorkers=1
}

eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return $?
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-zero.spec.ts tests/e2e/agile-escala.spec.ts tests/e2e/conversa-na-tarefa.spec.ts -g "TZ-|AE-2|A-8: pontos com a conta" --workers=2
}
```
eval_1 confere tipos e a unidade curta tempo-zero. eval_2 constrói o projeto e, depois do build, executa os testes E2E sob lock; as bordas visuais são verificadas por eval_2. Os testes recebem o identificador A-1 no nome. Preserve a saída de erro dos comandos.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "A-1: Confere typecheck e unidade curta tempo-zero para ausência, conta agregada e estimativa posterior sem recontar valores"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "A-1: Executa build e E2E de tempo zero, escala e conversa, incluindo as bordas visuais"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-5, B-6]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/PainelPontos.tsx, src/components/Conversa.tsx, src/i18n/agile-tempo.json]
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
- supervisor: Otávio | agentspec:architect:genai-architect
- worker: Fio | especialista-telas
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
