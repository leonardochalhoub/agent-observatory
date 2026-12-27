---
id: T-20261222-tempo-real-traducao-359
title: "Traduções de tempo real para 359"
titulo: "Tempo real em três idiomas"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/i18n/detalhe.json
creates_paths:
  - tests/unit/tempo-real-traducao359.spec.ts
source_note: "item 359; /home/leochalhoub/.local/share/factory/specs/359/v3.md, R-5"
created: 2026-12-27T03:09:07Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: 359
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T03:19:22Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tempo-real-traducao359.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-27T03:16:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f22d28fd3bd78065ed56ec3992003d08200deab0132824e4dec213708d804cff
accepted_tier: 1
accepted_attempt_id: 5f029d86-97cf-4f3c-aa93-fda1cca759c1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f22d28fd3bd78065ed56ec3992003d08200deab0132824e4dec213708d804cff
acceptance_record_digest: sha256:1a0728f4371948622071f5a564c14fc14ec147da17122976e8a4bc23671e057d
---
Papel: worker traducao | agentspec:architect:genai-architect.

## Pedido do dono
O dono pediu: "inverta exclusivamente a adição de Início real/Decorrido nesse catálogo para obter base sem as duas chaves" e "escreva prova focal que usa a entrada real de i18n e exige traduções em ES e EN para ambos". A instrução também diz: "Não modifique outras traduções nem publique". O item 359 cita a spec v3, cujo R-5 requer que a tela e a exportação usem os rótulos de tempo real nos três idiomas.

## Goal
Restaurar no catálogo `src/i18n/detalhe.json` as traduções ES e EN dos rótulos `Início real` e `Decorrido`, com prova focal que percorre a entrada real de i18n.

## Context
A base desta folha é `ed0000c0`. As duas entradas foram removidas isoladamente em um commit anterior desta worktree para reproduzir o estado vermelho sem alterar outras traduções. O teste focal já chama `traduz` e espera os valores da entrada anterior: `Inicio real` / `Real start` e `Transcurrido` / `Elapsed`. Como as chaves estão ausentes, a implementação atual devolve o texto original em ES e EN. A rodada oficial deve repor somente essas duas entradas no catálogo; não há mudança de comportamento nem alteração de registro de aceite.

## Behavior
- **B-1** [pedido: "exige traduções em ES e EN para ambos"] `src/i18n/detalhe.json` contém `Início real` com `Inicio real` em ES e `Real start` em EN, e `Decorrido` com `Transcurrido` em ES e `Elapsed` em EN.
- **B-2** [pedido: "usa a entrada real de i18n"] `tests/unit/tempo-real-traducao359.spec.ts` define os idiomas ES e EN e chama `traduz` para cada um dos dois rótulos; os quatro resultados são valores literais exatos, não asserts de presença.
- **B-3** [pedido: "Não modifique outras traduções nem publique"] A alteração de catálogo se limita às duas entradas e o teste não cria catálogo alternativo, fixture de tradução ou fallback que passe sem o catálogo real.

## Bordas
- entrada: [pedido: "usa a entrada real de i18n"] (eval_1) testar `traduz` com ES e EN sobre os rótulos reais do detalhe.
- legado: [pedido: "exige traduções em ES e EN para ambos"] (eval_1) preservar exatamente os quatro valores esperados já existentes no candidato.
- colisao: [pedido: "para ambos"] (eval_1) os dois rótulos devem permanecer chaves distintas com sua própria tradução.
- tempo: [pedido: "Início real/Decorrido"] (eval_1) não alterar formatação ou cálculo de tempos; validar somente os textos.
- falha: [pedido: "A base deve ficar vermelha"] (eval_1) a base sem as chaves falha nas expectativas de ES e EN, e adicionar somente as duas entradas torna a prova verde.
- real: [pedido: "Não modifique outras traduções nem publique"] (eval_1) usar o catálogo da aplicação e limitar a escrita ao catálogo autorizado, sem dados reais.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-traducao359.spec.ts --maxWorkers=1
}
```
Na base, a prova deve falhar porque `traduz` devolve as chaves originais sem os pares no catálogo. Com as duas entradas repostas, os dois casos e quatro valores devem passar.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Rótulos reais de tempo traduzidos nos dois idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 20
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
  output_artifacts: [src/i18n/detalhe.json, tests/unit/tempo-real-traducao359.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```
`eval_1` passa com duas entradas de catálogo exatas; `git diff -- src/i18n/detalhe.json` não contém alterações a outras chaves e a prova usa `traduz` da aplicação.

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: traducao | agentspec:architect:genai-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- alterar testes existentes ou qualquer tradução além das duas entradas do contrato
- criar fixture ou fallback de tradução que não use o catálogo real

## Do-Not-Touch
- nenhum outro arquivo de tradução, código de produto fora do catálogo autorizado, outros testes e nenhum registro de aceite

## Open Questions
(none)
