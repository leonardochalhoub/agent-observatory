---
id: T-20261227-giro-designer-427
title: "Mapa do giro diz que os gates são automáticos e relatório sem colunas estreitas"
titulo: "Giro com gates automáticos à vista e relatório legível"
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
  - src/components/Fluxo.tsx
  - src/components/GiroCompleto.tsx
  - src/components/giro.css
  - src/i18n/giro.json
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
  na: "G-21 a G-22 e tests/e2e/giro-automatico.spec.ts são pré-fornecidos antes do bind"
signed_off_by: supervisor:Gil
signed_off_at: 2026-12-28T01:53:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:06b8115da0ae39fe088ec3b345110cb0a9246804e35af5dc876add8460498a72
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-28T02:05:17Z
accepted_tier: 1
accepted_attempt_id: dc2917bc-bcce-48a5-8a96-2eee69721699
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:06b8115da0ae39fe088ec3b345110cb0a9246804e35af5dc876add8460498a72
acceptance_record_digest: sha256:5b4c76d68477cbeaa26b23395666117a6ca6b9452149433d9e7fa38601f67508
---
Papel: worker Iris | react-specialist.

## Pedido do dono
"Ponha o logo do próprio app (o da barra do painel, não um desenho novo) no HTML, embutido no arquivo para abrir sozinho"
"gasta o que precisar pra ficar bom"
"adicione um botão elegante para gerar o resultado do html que eu quero, a cada rodada passa por todas as etapas, tem um relatório html no final com os metadados da rodada, falando que esse é uma spec mínima e única, que passou pelos gates humanos automaticamente, com o logo nmo header do agent-observatory bonito e título legal"

## Goal
Passar `tests/e2e/giro-automatico.spec.ts` e G-21 a G-22 de `tests/unit/giro.spec.ts`: os dois defeitos que a Designer apontou (nota 8,6; a meta é 9 ou mais).

## Context
Leia os testes primeiro e não os edite. Tokens de cor em `src/app/globals.css`. Texto de tela novo em `src/i18n/giro.json` sem repetir chave de outro JSON.

## Behavior
- **B-1** — No mapa, só no modo giro (`percurso.etapas` presente): "Aprova a spec" diz "automática neste giro", "Pull request" diz "simulado, aprovação automática", "Release" diz "simulado"; os selos dizem "Gate 1 automático" e "Gate 2 automático". No modo Pergunta e na página da factory nada muda. [pedido: "falando que esse é uma spec mínima e única, que passou pelos gates humanos automaticamente"]
- **B-2** — Antes do botão "Rodar giro", um texto visível `data-testid="giro-aviso"`: "Neste giro ninguém aprova: a spec é aprovada automaticamente, e o PR e o release são simulados." [pedido: "falando que esse é uma spec mínima e única, que passou pelos gates humanos automaticamente"]
- **B-3** — Relatório: nove colunas sem "Registro"; a coluna "Tokens" mostra só o total do agente; cada etapa ganha logo abaixo uma linha `<tr class="detalhe">` com `colspan="9"`, larga, com a composição dos tokens (`div.composicao`) e o registro (`div.registro`), sem perder dado e sem quebrar nome de arquivo no meio; a 390 px nada rola na horizontal. [pedido: "gasta o que precisar pra ficar bom"]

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
    verifies: [B-1, B-2, B-3]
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
- `tests/e2e/giro-automatico.spec.ts`

## Open Questions
(none)
