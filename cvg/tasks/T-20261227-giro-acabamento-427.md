---
id: T-20261227-giro-acabamento-427
title: "Relatório sem texto quebrado e botão do giro sempre visível"
titulo: "Acabamento da tela e do relatório do giro"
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
  - src/server/giro.ts
  - src/components/giro.css
creates_paths: []
source_note: "item 427; testes pré-fornecidos antes do bind"
created: 2026-12-27T00:00:00Z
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
  na: "tests/e2e/giro-acabamento.spec.ts é pré-fornecido antes do bind"
signed_off_by: supervisor:Gil
signed_off_at: 2026-12-28T01:33:07Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0fa71d2bafce6f32c2221f15ebc5c70f2e542c9cc5655bf709dad715bc9e55e9
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-28T01:44:20Z
accepted_tier: 1
accepted_attempt_id: 443787a1-919e-45ee-9e4f-eb681c2296d5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0fa71d2bafce6f32c2221f15ebc5c70f2e542c9cc5655bf709dad715bc9e55e9
acceptance_record_digest: sha256:a947e1e324c838b7dda22ab455ac9936f6774aa157df0a068a9aaa58fe898ae4
---
Papel: worker Iris | react-specialist.

## Pedido do dono
"Ponha o logo do próprio app (o da barra do painel, não um desenho novo) no HTML, embutido no arquivo para abrir sozinho"
"gasta o que precisar pra ficar bom"
"adicione um botão elegante para gerar o resultado do html que eu quero, a cada rodada passa por todas as etapas, tem um relatório html no final com os metadados da rodada, falando que esse é uma spec mínima e única, que passou pelos gates humanos automaticamente, com o logo nmo header do agent-observatory bonito e título legal"

## Goal
Passar `tests/e2e/giro-acabamento.spec.ts`. Uma Designer vai dar nota: mire 9 de 10.

## Context
Leia os testes primeiro e não os edite. Tokens de cor em `src/app/globals.css`. Texto de tela novo em `src/i18n/giro.json` sem repetir chave de outro JSON.

## Behavior
- **B-1** — Relatório: horário (`td.quando`) e estado (classe `estado-etapa`, nas etapas e no Total) ficam em uma linha só; o corpo pode ficar mais largo no computador e a fonte do horário menor; nada rola na horizontal a 1440 nem a 390 px. [pedido: "gasta o que precisar pra ficar bom"]
- **B-2** — Tela: o botão "Rodar giro" continua com cara de botão principal mesmo desativado (fundo próprio, opacidade de 0,7 ou mais); o `summary` das etapas com agente mostra um marcador de abrir e fechar por `::before`. [pedido: "adicione um botão elegante para gerar o resultado do html que eu quero"]

## Guardrails
- Só os arquivos de touches_paths. Só número medido. Sem `dangerouslySetInnerHTML`, sem recurso externo, sem animação. Alvos de toque de 44 px abaixo de 900 px.

## Bordas
- entrada: palavra de 40 caracteres não estoura a largura (eval_1).
- legado: os testes anteriores do giro passam (eval_1).
- colisao: n/a — só apresentação.
- tempo: n/a — mostra os horários registrados, sem janela.
- falha: sem registro nunca vira zero (eval_1).
- real: n/a — o supervisor confere em quadros e num giro real.

## Success Criteria
```bash
eval_1() {
  root=$(git rev-parse --show-toplevel) || return
  ( cd "$root" || exit; set -o pipefail; export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"; timeout 1500 bash -c 'npm run typecheck && npm run build && npx playwright test tests/e2e/giro*.spec.ts && npx vitest run --testTimeout=60000 tests/unit/giro.spec.ts tests/unit/static.spec.ts' 2>&1 | tail -60 )
}
```

## Exit Check
```bash
eval_1
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Botão do giro e resumo de cada rodada"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, guardrails]
  produce: [code]
  required_tools: [git, bash, node, npm]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts:
    - path: src/components/GiroCompleto.tsx
      type: code
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Gil | agentspec:architect:genai-architect
- worker: Iris | react-specialist
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos da folha.

## Observability Hooks
(none)

## Anti-Patterns
- enfeite sem informação

## Do-Not-Touch
- `tests/e2e/giro-tela2.spec.ts`
- `tests/e2e/giro-botao.spec.ts`
- `tests/e2e/giro-acabamento.spec.ts`

## Open Questions
(none)
