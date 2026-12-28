---
id: T-20261222-tempos-sem-vinculo
title: "Tempos sem vínculo"
titulo: "faixa de horas sem vínculo"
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
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/i18n/tempos.json
  - tests/e2e/dashboard-tres-tempos.spec.ts
creates_paths:
  - tests/e2e/tempos-sem-vinculo.spec.ts
  - tests/e2e/dashboard-tres-tempos.spec.ts
source_note: "F18a tempos-sem-vinculo"
created: 2026-12-28T14:33:56Z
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
accepted_at: 2026-12-28T15:23:24Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tempos-sem-vinculo.spec.ts
    - tests/e2e/dashboard-tres-tempos.spec.ts
    - tests/e2e/dashboard-tres-tempos.spec.ts
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-28T14:48:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7ee33fd8c0ffc0691f7766ba22f0fd50f6b88daf38b0fdc1264bbef47e14fb0b
accepted_tier: 1
accepted_attempt_id: f22be1cc-5334-4a67-83c7-dc30ac3d0d5a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7ee33fd8c0ffc0691f7766ba22f0fd50f6b88daf38b0fdc1264bbef47e14fb0b
acceptance_record_digest: sha256:769e1596356ee258b32d3ca790361d173ac97fb0c262d11fa9d06ef5ca5220a2
---
Papel: worker tempos-sem-vinculo | especialista-telas.

## Pedido do dono
Em Todas as factories, a linha passa a Dessas conversas, [n] h sem vínculo · [custo], porque essas horas já entram no total. Com uma factory escolhida, elas ficam fora do total dela: o texto de hoje fica. Em 390 px essa linha ocupa as duas colunas, antes do total, com altura mínima de 44 px, texto de 12 px e entrelinha de 16 px. Marcadores alinhados às durações das duas origens; 4 px entre o número e h; moeda e valor nunca se separam na quebra. PT, EN e ES; a página inicial continua em 649 px ou menos a 1272 × 649, e sem rolagem lateral em 390.

## Goal
Exibir na faixa de tempos da página inicial as horas sem vínculo como parte do total geral, mantendo o texto atual quando uma factory é escolhida e cumprindo encaixe, alinhamento e traduções nos três idiomas.

## Context
A mudança de produto fica restrita a `src/components/TempoDosAgentes.tsx`, `src/components/dashboard.css` e `src/i18n/tempos.json`. O teste E2E `tests/e2e/tempos-sem-vinculo.spec.ts` está em preparação fora deste checkout; não movê-lo nem o protótipo para esta pasta. A prova usa dados sintéticos inventados, confere PT/EN/ES, tema claro e escuro em PT, largura 390 e home 1272 × 649. Com factory selecionada, a cópia deve permanecer a atual.

## Behavior
- **B-1** [pedido: "Em Todas as factories, a linha passa a Dessas conversas, [n] h sem vínculo · [custo], porque essas horas já entram no total."] (eval_2) Na visão geral sem factory, renderizar uma linha de horas sem vínculo com a cópia traduzida; seu valor/custo vem da origem sem vínculo e ela explica horas já incluídas no total geral.
- **B-2** [pedido: "Com uma factory escolhida, elas ficam fora do total dela: o texto de hoje fica."] (eval_2) Quando houver factory selecionada, manter a cópia atual de fora da factory e não somar sem vínculo no total dela.
- **B-3** [pedido: "Em 390 px essa linha ocupa as duas colunas, antes do total, com altura mínima de 44 px, texto de 12 px e entrelinha de 16 px."] (eval_2) Em 390 px, linha e alvo ocupam as duas colunas antes do total; alvo tem pelo menos 44 px de altura e largura, com fonte 12 px e line-height 16 px.
- **B-4** [pedido: "Marcadores alinhados às durações das duas origens; 4 px entre o número e h; moeda e valor nunca se separam na quebra."] (eval_2) Alinhar os marcadores das duas origens; manter exatamente 4 px entre número e unidade e impedir quebra entre moeda e valor.
- **B-5** [pedido: "PT, EN e ES; a página inicial continua em 649 px ou menos a 1272 × 649, e sem rolagem lateral em 390."] (eval_2) Fornecer cópia PT/EN/ES e manter a altura da home até 649 px em viewport 1272 × 649, sem largura de documento acima de 390 px em viewport 390.

## Bordas
- entrada: [pedido: "Dessas conversas, [n] h sem vínculo · [custo]"] (eval_2) Com origem sem vínculo sintética, mostrar número de horas e custo formatados na linha geral nos três idiomas.
- legado: [pedido: "Com uma factory escolhida, elas ficam fora do total dela: o texto de hoje fica."] (eval_2) Com uma factory escolhida, texto atual permanece e total da factory continua excluindo horas sem vínculo.
- colisao: [pedido: "essa linha ocupa as duas colunas, antes do total"] (eval_2) Em 390 px a faixa atravessa as colunas e vem antes do total.
- tempo: [pedido: "a página inicial continua em 649 px ou menos a 1272 × 649"] (eval_2) Altura do documento não excede 649 px nessa viewport.
- falha: [pedido: "sem rolagem lateral em 390"] (eval_2) Largura do documento não excede viewport 390 px.
- real: [pedido: "PT, EN e ES"] (eval_2) Teste usa fixtures sintéticas, sem fontes reais, e valida strings em português, inglês e espanhol.

## Success Criteria
```bash
eval_1() {
  npm run typecheck && timeout 120s npx vitest run tests/unit/idioma.spec.ts --maxWorkers=1
}
eval_2() {
  npm run build || return $?
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  set -o pipefail
  timeout 180s flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempos-sem-vinculo.spec.ts tests/e2e/dashboard-tres-tempos.spec.ts --workers=1 --grep '(TSV-1|TD-6|TD-4|TD-1) '
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e testes unitários"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Linha de horas sem vínculo traduzida, encaixada e sem alteração do total da factory"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/TempoDosAgentes.tsx, src/components/dashboard.css, src/i18n/tempos.json]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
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
