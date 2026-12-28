---
id: T-20261222-concluidas-hora-c2-20s
title: "Hora da conclusão nos cartões c2"
titulo: "Mostra a data e a hora real, com segundos nos empates de minuto"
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
  - src/components/Quadro.tsx
  - src/components/QuadroAgile.tsx
  - src/i18n/quadro-agile.json

creates_paths:
  - tests/e2e/quadro-concluidas-hora.spec.ts
source_note: "F18a concluidas-hora"
created: 2026-12-27T22:00:00Z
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
accepted_at: 2026-12-28T05:38:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/quadro-concluidas-hora.spec.ts
signed_off: true
signed_off_by: supervisor:Aline
signed_off_at: 2026-12-28T05:28:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7bec2cf8e77c074a9379001b2c69af0ab80ab6ee731b5c9cbe7be324d176447d
accepted_tier: 1
accepted_attempt_id: 6693463b-3ff0-4a00-b37e-e50f58c44011
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7bec2cf8e77c074a9379001b2c69af0ab80ab6ee731b5c9cbe7be324d176447d
acceptance_record_digest: sha256:1e36de276851b25bf6ac13e7a45ece6f59e5039aea10eb956fa97c3f195f4cf0
---
Papel: worker Fio | especialista-dados-ts.

## Pedido do dono
Leo pediu:
- "na aba Agile, o cartão concluído mostra a data e a hora da conclusão junto do status"
- "no Dashboard, a linha de conclusão ganha a hora"
- "quando duas da mesma coluna caem no mesmo minuto, as duas mostram os segundos"
- "sem data registrada, ‘sem data de conclusão’, nunca data inventada"
- "Horário de São Paulo, formato de cada idioma (pt, es, en)"
- "O cartão não cresce no Dashboard a 1272 x 649; a página continua sem rolagem. Se a linha não couber, o tempo relativo é o que sai."
- "não mude a ordem nem o servidor, salvo se o campo não chegar ao Agile"

## Goal
Exibir data e hora reais de conclusão no Agile e no Dashboard, formatadas para São Paulo e pt/es/en, aplicar segundos quando houver colisão no mesmo minuto e coluna, e preservar o layout no viewport especificado. O tempo relativo é obrigatório somente no Dashboard.

## Context
O Agile recebe `terminadaEm`; quando ela não existe, mantém o cartão visível com o rótulo localizado de ausência de data de conclusão e conserva as regras de filtro, ordem e comportamento do servidor. O cartão sem data não recebe tempo relativo baseado em `updatedAt`. O Dashboard já recebe `marco.em` derivado de `closedAt` para marco concluído; essa é sua fonte da data/hora de conclusão. Nunca usar `desde`, `atualizadaEm` ou `updatedAt` como substituto da conclusão. O tempo relativo é requerido apenas no Dashboard. Restrições: alterações ficam limitadas a `src/components/Quadro.tsx`, `src/components/QuadroAgile.tsx`, `src/i18n/quadro-agile.json`, `src/components/quadro.css` e, se necessário, `src/components/quadro-epico.css`. `tests/e2e/quadro-concluidas-hora.spec.ts` é autorizado somente no escopo de testes. Não editar `src/components/Dashboard.tsx`, o servidor inteiro nem testes durante o laço de implementação, exceto o teste E2E autorizado. Nunca criar timestamp ou data substituta quando faltar a data de conclusão.

## Behavior
- **B-1** [pedido: "na aba Agile, o cartão concluído mostra a data e a hora da conclusão junto do status"] Exibir data e hora reais de conclusão no status do Agile usando `terminadaEm` e na linha de conclusão do Dashboard usando `marco.em` derivado de `closedAt`.
- **B-2** [pedido: "no Dashboard, a linha de conclusão ganha a hora"] No Dashboard, apresentar data/hora e tempo relativo localizado; no Agile, apresentar data/hora localizada junto do status, sem exigir tempo relativo.
- **B-3** [pedido: "quando duas da mesma coluna caem no mesmo minuto, as duas mostram os segundos"] Na mesma coluna, se duas conclusões ocorrerem no mesmo minuto, incluir segundos em ambas; sem colisão de minuto, omitir segundos.
- **B-4** [pedido: "Horário de São Paulo, formato de cada idioma (pt, es, en)"] Formatar o horário no fuso `America/Sao_Paulo` e localizar os textos para pt, es e en. Para ausência de data, mostrar “sem data de conclusão” em português, “sin fecha de finalización” em espanhol e “no completion date” em inglês.
- **B-5** [pedido: "O cartão não cresce no Dashboard a 1272 x 649; a página continua sem rolagem. Se a linha não couber, o tempo relativo é o que sai."] No viewport 1272 x 649, manter altura do cartão e ausência de rolagem; quando faltar espaço, remover primeiro o tempo relativo.
- **B-6** [pedido: "não mude a ordem nem o servidor, salvo se o campo não chegar ao Agile"] Sem `terminadaEm`, o Agile mantém o cartão concluído visível com a indicação localizada de ausência de data, sem mudar as regras de filtro, ordenação ou servidor e sem tempo relativo baseado em `updatedAt`.

## Bordas
- entrada: (eval_2) Teste T376-H verifica data/hora real de conclusão no Agile e no Dashboard, com fixture isolada.
- legado: n/a — não há migração nem compatibilidade de dados legados neste escopo; ausência de `terminadaEm` é coberta em falha.
- colisao: (eval_2) Teste T376-H verifica segundos em ambas as conclusões da mesma coluna quando caem no mesmo minuto, e omissão de segundos quando os minutos diferem.
- tempo: (eval_2) Teste T376-H verifica data/hora no fuso America/Sao_Paulo em pt, es e en; sem data, mostra o rótulo localizado e não inventa data nem tempo relativo.
- falha: (eval_2) Teste T376-H verifica que cartão sem `terminadaEm` continua visível no Agile com rótulo localizado e que o Dashboard não usa data substituta; DP-E1, DP-E3 e CB-1 são guardas de regressão.
- real: (eval_2) Teste T376-H avalia viewport 1272 x 649 com fixture E2E isolada em OBS_AGILE temporário e verifica ausência de rolagem e remoção prioritária do tempo relativo quando faltar espaço.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/quadro.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2 --testTimeout=20000
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-concluidas-hora.spec.ts tests/e2e/datas-dos-passos.spec.ts tests/e2e/quadro-cabe.spec.ts --grep 'T376-H|DP-E1|DP-E3|CB-1:' --workers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Guarda unitária focada de quadro preserva os tipos e comportamentos existentes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "Build e E2E focado validam data/hora, layout e regressões nomeadas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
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
  output_artifacts: [src/components/Quadro.tsx, src/components/QuadroAgile.tsx, src/i18n/quadro-agile.json, src/components/quadro.css, src/components/quadro-epico.css]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Aline | agentspec:architect:genai-architect
- worker: Fio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Ciclo anterior
- causa: o relógio do ciclo anterior já havia fechado antes da cópia do contrato c2.
- correcao: retomada do contrato existente como c2; limitar o laço a `horaDaConclusao` em `Quadro.tsx` e preservar os testes.
- skill: task-architect.

## Implementação c2

Depois de repor o patch candidato, o laço deve corrigir somente `horaDaConclusao` em `src/components/Quadro.tsx`: usar `Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true })`, incluir segundos de forma condicional conforme o contrato e preservar exatamente a saída atual nos demais casos. Não alterar a tela, os testes nem os outros arquivos.

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)

DOD=COMPLETE
