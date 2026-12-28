---
id: T-20261222-tempos-toque-celular
title: "Toque em Conversas e Sem vínculo no celular"
titulo: "Separar os alvos de toque a 390 px"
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
  - src/components/dashboard.css
  - tests/e2e/tempos-toque-celular.spec.ts
creates_paths:
  - tests/e2e/tempos-toque-celular.spec.ts
source_note: "F18a tempos-toque-celular"
created: 2026-12-28T07:01:06Z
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
accepted_at: 2026-12-28T10:52:05Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tempos-toque-celular.spec.ts
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-28T10:15:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d0cd159a558b756461fc0ab9114fb9b6228f4875f9599e3612d62db43ca09c29
accepted_tier: 1
accepted_attempt_id: 9e05bdfb-3509-4785-8ba1-cdb51aa0e3a7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d0cd159a558b756461fc0ab9114fb9b6228f4875f9599e3612d62db43ca09c29
acceptance_record_digest: sha256:0382f3fbba21bbe66afaf5516b6240e197b803ec5d5763bdd0987e175e171d62
---
Papel: worker Toque | especialista-telas.

## Pedido do dono
"a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"

## Ciclo anterior
A folha ampla tempos-acabamento estaciona após c2 vermelho. A prova anterior mediu interseção de 42×20px entre as áreas de Conversas e Sem vínculo em 390px. O pedido e a prova mudaram para esta entrega independente: manter o foco somente nesses dois itens em 390px, substituir a cobertura ampla pela prova específica `tests/e2e/tempos-toque-celular.spec.ts` e verificar hit testing real dos alvos de 44×44px.

## Goal
Na tela em 390px, apresentar Conversas como medida e Sem vínculo como seu subitem, cada um em sua própria linha, com alvos de pelo menos 44×44px e áreas de toque reais que não se cruzam.

## Context
A folha ampla tempos-acabamento estaciona após c2 vermelho. Na medição anterior, em 390px, os retângulos de Conversas (215,478,44,44) e Sem vínculo (213,502,44,44) se intersectavam em 42×20px. A prova desta folha deve reproduzir a hit testing no navegador e verificar qual destino recebe pontos da área, além de conferir geometria e alvos. O escopo de implementação é somente `src/components/dashboard.css`; `tests/e2e/tempos-toque-celular.spec.ts` é apenas a prova, não deve ser alterado. O escopo de comportamento é somente a viewport de 390px; não inferir comportamento de outras larguras.

## Behavior
- **B-1** — A 390px, Conversas aparece como medida e Sem vínculo aparece como subitem, em linhas distintas [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"].
- **B-2** — Os alvos de Conversas e Sem vínculo têm no mínimo 44×44px [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"].
- **B-3** — As áreas de toque reais de Conversas e Sem vínculo não se cruzam: pontos dentro de cada alvo ativam somente o link correspondente [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"].

## Bordas
- entrada: [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"] (eval_1) verificar os dois itens e sua semântica visual na viewport 390px.
- legado: [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"] (eval_2) manter links e destinos atuais, sem mudar sua semântica.
- colisao: [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"] (eval_2) retângulos de alvo distintos e hit testing real confirma que nenhum ponto da área de um ativa o outro.
- tempo: [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"] (eval_2) cada alvo mede pelo menos 44×44px na viewport 390px.
- falha: [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"] (eval_2) prova falha se pseudo-elementos, overlays ou ancestrais posicionados capturam o hit de outro link.
- real: [pedido: "a 390 px, conversas e sem vínculo devem ler-se como medida e subitem, cada uma na sua linha, sem cruzar área de toque"] (eval_2) usar navegador real na rota integrada e testar pontos nos alvos, sem dados privados.

## eval_1
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck
}
```

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck
}
eval_2() {
  set -e
  cd "$(git rev-parse --show-toplevel)"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempos-toque-celular.spec.ts
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "typecheck do projeto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "hit testing real e alvos de Conversas e Sem vínculo a 390px"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: [src/components/dashboard.css]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Toque | especialista-telas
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
