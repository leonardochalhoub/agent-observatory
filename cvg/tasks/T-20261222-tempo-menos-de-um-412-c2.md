---
id: T-20261222-tempo-menos-de-um-412-c2
title: "Detalhes: intervalos curtos e resumo recolhido"
titulo: "Detalhes: duração curta e resumo a 390 px"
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
  - src/components/Conversa.tsx
  - src/components/conversa.css
  - tests/fixtures/conversa-desenho/conversa.css
creates_paths:
  - tests/e2e/conversa-tempo-412.spec.ts
source_note: "F18a tempo-menos-de-um-412-c2"
created: 2026-12-28T08:27:37Z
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
accepted_at: 2026-12-28T09:03:22Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/conversa-tempo-412.spec.ts
signed_off: true
signed_off_by: supervisor:Otávio
signed_off_at: 2026-12-28T08:43:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:53f4913f190ba5cb502db37dd44cf2fe49451e37fafe21db5a1e75c736a60280
accepted_tier: 1
accepted_attempt_id: 5204eecd-1ea8-47c0-bab4-633062418e3e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:53f4913f190ba5cb502db37dd44cf2fe49451e37fafe21db5a1e75c736a60280
acceptance_record_digest: sha256:eed9a107529187e480398f4f4821d7f44b0e27faece48148482e9a050b23d7c9
---
Papel: worker Iara | task-architect.

## Pedido do dono
A folha XS cobre dois comportamentos em Detalhes: “Em Detalhes, intervalo positivo inferior a 60 segundos aparece como menos de 1 min depois em PT, ES e EN e linha cresce sem corte” e “A 390 px, Detalhes recolhido mostra Do pedido ao fim · 36 h 39 min dentro do controle abaixo do título, fonte 14 px, entrelinha 20 px, gap 4 px”.
“Exatamente dois casos de navegador, um por ponto, em tests/e2e/conversa-tempo-412.spec.ts, fixtures inventadas”.

## Goal
Mostrar intervalos positivos inferiores a 60 segundos como “menos de 1 min” nos três idiomas, com a linha inteira visível. Em Detalhes recolhido a 390 px, mostrar “Do pedido ao fim · 36 h 39 min” dentro do controle, abaixo do título, com fonte de 14 px, entrelinha de 20 px e gap de 4 px.

## Context
A base é `origin/painel-v1` em `e4e753cf668bae1765adb7c46d1e5db574ea54e2`. O escopo de produto original continua em `src/components/Conversa.tsx` e `src/components/conversa.css`. Repor os dois casos de navegador aprovados de `248ce4bfd`, pois o arquivo está ausente nessa base.

## Ciclo anterior
- causa: No ciclo anterior, a suíte de unidade ficou em 36/37 porque a igualdade ordenada de CSS em `tests/unit/conversa-na-tarefa.spec.ts:253` comparou o desenho aprovado com o gabarito antigo.
- correcao: Autorizar `tests/fixtures/conversa-desenho/conversa.css` exclusivamente para espelhar o diff de `03584a03d` e manter o teste de igualdade intacto. O diff contém quatro regras no bloco móvel de Detalhes, verificadas no desenho a 390 px, e a regra de quebra da linha do passo:

- `.conversa-detalhes-titulo { display: grid; gap: 4px; min-width: 0; }`
- `.conversa-detalhes-titulo:has(.conversa-detalhes-tempo) { padding-block: 8px; }`
- `.conversa-detalhes-tempo { font-size: 14px; line-height: 20px; font-weight: 400; color: var(--color-ink); overflow-wrap: anywhere; }`
- `.conversa-detalhes summary svg { display: block; flex: none; }`, em substituição à regra móvel que só definia `display: block`.
- `.conversa-detalhes [data-passo] { white-space: normal; overflow-wrap: anywhere; }`, para deixar a linha crescer.

- skill: Conferir o gabarito de igualdade de CSS ao atualizar um desenho aprovado e manter a comparação integral.

## Behavior
- **B-1** [pedido: "Em Detalhes, intervalo positivo inferior a 60 segundos aparece como menos de 1 min depois em PT, ES e EN e linha cresce sem corte"] (eval_2) Para um intervalo positivo menor que 60 segundos, Detalhes apresenta o equivalente localizado de “menos de 1 min” nos idiomas PT, ES e EN; a linha acomoda o texto inteiro sem corte.
- **B-2** [pedido: "A 390 px, Detalhes recolhido mostra Do pedido ao fim · 36 h 39 min dentro do controle abaixo do título, fonte 14 px, entrelinha 20 px, gap 4 px"] (eval_2) Em Detalhes recolhido com viewport de 390 px, o controle abaixo do título contém “Do pedido ao fim · 36 h 39 min” com fonte 14 px, line-height 20 px e gap 4 px.

## Bordas
- entrada: [pedido: "intervalo positivo inferior a 60 segundos"] (eval_2) O caso de navegador cobre duração positiva sintética abaixo de 60 segundos; não usa zero nem duração negativa.
- legado: [pedido: "aparece como menos de 1 min depois em PT, ES e EN"] (eval_2) O caso de navegador verifica o rótulo localizado nos três idiomas e deixa os demais valores existentes protegidos pela suíte de unidade em eval_1.
- colisao: [pedido: "linha cresce sem corte"] (eval_2) O texto completo fica visível na linha, sem clip, reticências ou overflow oculto.
- tempo: [pedido: "inferior a 60 segundos"] (eval_2) O caso verifica duração positiva menor que 60 segundos; 60 segundos não pertence ao rótulo “menos de 1 min”.
- falha: [pedido: "controle abaixo do título"] (eval_2) O resumo permanece dentro do controle recolhível e não ultrapassa a largura de 390 px.
- real: [pedido: "Exatamente dois casos de navegador, um por ponto, em tests/e2e/conversa-tempo-412.spec.ts, fixtures inventadas"] (eval_2) O arquivo contém exatamente dois casos de navegador, um por ponto, ambos executados juntos, com fixtures inventadas e sem dados privados.

## eval_1
```bash
eval_1() {
  npm run typecheck && npx vitest run tests/unit/conversa-na-tarefa.spec.ts
}
```
A prova executa tipos e a suíte de unidade existente, incluindo a igualdade das regras de CSS na mesma ordem. A aprovação exige os 37 testes verdes com o teste de igualdade intacto.

## eval_2
```bash
eval_2() {
  npm run build && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && export PATH="$HOME/.local/state/obs-f18a/bin:$PATH" && set -o pipefail && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/conversa-tempo-412.spec.ts 2>&1 | tee /tmp/conversa-tempo-412-e2e.log
}
```
Build ocorre antes da trava. A saída legível fica no terminal e em `/tmp/conversa-tempo-412-e2e.log`; os dois casos do arquivo verificam B-1 e B-2 sem duplicação.

## Success Criteria
```bash
eval_1() {
  npm run typecheck && npx vitest run tests/unit/conversa-na-tarefa.spec.ts
}
eval_2() {
  npm run build && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && export PATH="$HOME/.local/state/obs-f18a/bin:$PATH" && set -o pipefail && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/conversa-tempo-412.spec.ts 2>&1 | tee /tmp/conversa-tempo-412-e2e.log
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos, 37 testes de unidade e igualdade do CSS com o gabarito aprovado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "Build antes da trava e os dois casos de navegador da folha"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [src/components/Conversa.tsx, src/components/conversa.css, tests/fixtures/conversa-desenho/conversa.css, tests/e2e/conversa-tempo-412.spec.ts]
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
- supervisor: Leo | agentspec:architect:genai-architect
- worker: Iara | task-architect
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
