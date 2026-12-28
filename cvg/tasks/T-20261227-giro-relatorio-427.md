---
id: T-20261227-giro-relatorio-427
title: "Relatório do giro com título, gates automáticos e todas as etapas"
titulo: "Relatório de cada rodada do giro, legível"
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
  na: "G-16 a G-21b são pré-fornecidos antes do bind"
signed_off_by: supervisor:Gil
signed_off_at: 2026-12-28T01:01:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:df770946b3ad8ece06ba6f4db08a50ddde33c30844040ce1afad6f258553a96e
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-28T01:07:16Z
accepted_tier: 1
accepted_attempt_id: 2413412b-4349-46b6-b5f8-8250072a59db
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:df770946b3ad8ece06ba6f4db08a50ddde33c30844040ce1afad6f258553a96e
acceptance_record_digest: sha256:3ff91d3f7bd0834eed76a215a665aa5413ed57092942124db3668be69c7bdc54
---
Papel: worker Iris | react-specialist.

## Pedido do dono
"Ponha o logo do próprio app (o da barra do painel, não um desenho novo) no HTML, embutido no arquivo para abrir sozinho"
"gasta o que precisar pra ficar bom"
"adicione um botão elegante para gerar o resultado do html que eu quero, a cada rodada passa por todas as etapas, tem um relatório html no final com os metadados da rodada, falando que esse é uma spec mínima e única, que passou pelos gates humanos automaticamente, com o logo nmo header do agent-observatory bonito e título legal"

## Goal
Passar G-16 a G-21b em `tests/unit/giro.spec.ts`: o relatório HTML que `htmlDoGiro` gera. Uma Designer vai dar nota: mire 9 de 10.

## Context
Leia os testes primeiro e não os edite. Tokens de cor em `src/app/globals.css`. Texto de tela novo em `src/i18n/giro.json` sem repetir chave de outro JSON.

## Behavior
- **B-1** — Relatório: estado escrito "concluído" (com acento) para quem lê; células numéricas (tempo, chamadas, custo) com classe `num` e `white-space: nowrap`, sem número quebrado no meio; a 390 px as células sem valor de agente (classe `vazio`) ficam escondidas, para o relatório não repetir traços. A tabela a 1184 px de largura não espreme cabeçalho em letra por letra (alargue o corpo se precisar). Mantenha o que os testes anteriores conferem. [pedido: "gasta o que precisar pra ficar bom"]
- **B-2** — Relatório: cabeçalho com o logo do app e "Agent Observatory" bem apresentados; `<h1>` "Giro completo: uma palavra pela Factory"; `<section class="sobre">` dizendo que é uma spec mínima e única (mostrando `SPEC_DO_GIRO.texto`), que os gates humanos (aprovação da spec e pull request) foram passados automaticamente, sem pessoa aprovando, e que PR e release são simulados. [pedido: "adicione um botão elegante para gerar o resultado do html que eu quero"]
- **B-3** — Relatório: uma linha para cada uma das nove etapas, com as colunas "Início" (`<td class="quando">`, o `em` registrado) e "Registro" (`<td class="registro">`, chaves e valores da `prova`, escapados); o que não houver diz "sem registro". A 390 px nada rola na horizontal. [pedido: "adicione um botão elegante para gerar o resultado do html que eu quero"]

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
  ( cd "$root" || exit; set -o pipefail; export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"; timeout 1500 bash -c 'npx vitest run --testTimeout=60000 tests/unit/giro.spec.ts tests/unit/static.spec.ts && npm run typecheck' 2>&1 | tail -60 )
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
    description: "Relatório de cada rodada do giro, legível"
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
    - path: src/server/giro.ts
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
- `tests/unit/giro.spec.ts`

## Open Questions
(none)
