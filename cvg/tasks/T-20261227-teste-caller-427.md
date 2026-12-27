---
id: T-20261227-teste-caller-427
title: "Pergunta do Teste Simples funciona depois de reiniciar"
titulo: "A pergunta do Teste Simples volta a rodar na prévia"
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
  - src/server/teste-simples.ts
  - src/server/teste-simples.md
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
  na: "tests/unit/teste-simples-caller.spec.ts é pré-fornecido antes do bind"
signed_off_by: supervisor:Gil
signed_off_at: 2026-12-27T22:01:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f79336ae4f9f277c9fc9b38d3d76a3b6af222bb1a47a71e1453861fe6a0fdf29
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T22:11:19Z
accepted_tier: 1
accepted_attempt_id: ce4e22a5-e10e-4df6-b612-ac0dc30a04a0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f79336ae4f9f277c9fc9b38d3d76a3b6af222bb1a47a71e1453861fe6a0fdf29
acceptance_record_digest: sha256:55186af4321bbe81307e5cd5b8971e940bf6755ad1288c013da56368f72a63b4
---
Papel: worker Dora | react-specialist.

## Pedido do dono
"conserte a pergunta na prévia e publique"
"a solução não pode depender de um identificador que morre no reinício"

## Goal
A pergunta do Teste Simples roda num servidor iniciado fora de um workspace do Orca e continua rodando depois de reiniciar a máquina. Quando o Orca recusa, o Histórico mostra o código da recusa.

## Context
`src/server/teste-simples.ts`: `executaPergunta` chama `worker-start --from $OBS_TESTE_SIMPLES_FROM --worktree current`. Numa cópia sem git, `current` falha com `selector_not_found`; depois de reiniciar, o terminal do FROM não existe mais (`terminal_handle_stale`). Com saída não zero, o `execFile` dá `erro.code` numérico e o motivo vem no stdout, em `{ok:false,error:{code}}`. O teste `tests/unit/teste-simples-caller.spec.ts` é a interface.

## Behavior
- **B-1** — Com `OBS_TESTE_SIMPLES_WORKTREE` (caminho absoluto de uma pasta que o Orca conhece), o `--worktree` é `path:<pasta>` e o caller é um terminal dessa pasta com o título "Teste Simples · prévia": reaproveita o que está `connected` e `writable` (`orca terminal list --worktree path:<pasta> --json`), senão cria (`orca terminal create --worktree path:<pasta> --title "Teste Simples · prévia" --json`, handle em `result.terminal.handle`). `OBS_TESTE_SIMPLES_FROM` é ignorado. Falha aqui encerra antes do worker-start, com a fase "terminal do chamador". [pedido: "a solução não pode depender de um identificador que morre no reinício"]
- **B-2** — Sem a variável, tudo como hoje (FROM e `current`). [pedido: "conserte a pergunta na prévia e publique"]
- **B-3** — No erro do Orca com saída não zero, o motivo leva `error.code` do stdout só quando casa com `^[a-z0-9_]{1,60}$`; nunca a mensagem, caminho ou outro campo. [pedido: "conserte a pergunta na prévia e publique"]
- **B-4** — Em `teste-simples.md`, a frase sobre o caller inicial diz que ele vem de `OBS_TESTE_SIMPLES_WORKTREE` (terminal da pasta) ou de `OBS_TESTE_SIMPLES_FROM`, e que nenhum dos dois serve de `--from` do worker. [pedido: "conserte a pergunta na prévia e publique"]

## Guardrails
- Só os arquivos de touches_paths. Mudança curta, sem abstração nova. Só `execFile`, sem shell.
- O texto da pergunta continua só no stdin.

## Bordas
- entrada: variável com caminho relativo falha com motivo, sem chamar o Orca (eval_1).
- legado: os testes do Teste Simples seguem passando (eval_1).
- colisao: n/a — a rota já recusa duas perguntas ao mesmo tempo.
- tempo: n/a — sem janela nem data; os comandos novos usam o teto de 12 s já existente.
- falha: recusa do Orca vira motivo com código (eval_1).
- real: n/a — o supervisor confere na prévia com chamada só de leitura e uma pergunta num servidor próprio.

## Success Criteria
```bash
eval_1() {
  root=$(git rev-parse --show-toplevel) || return
  ( cd "$root" || exit; set -o pipefail; timeout 180 bash -c 'npx vitest run tests/unit/teste-simples-caller.spec.ts && npx vitest run tests/unit/teste-simples tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts && npm run typecheck' 2>&1 | tail -60 )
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
    description: "caller pela pasta, código do erro, testes do Teste Simples e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, guardrails]
  produce: [code]
  required_tools: [git, bash, node, npm]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts:
    - path: src/server/teste-simples.ts
      type: code
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Gil | agentspec:architect:genai-architect
- worker: Dora | react-specialist
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os dois arquivos.

## Observability Hooks
(none)

## Anti-Patterns
- guardar o handle do terminal em arquivo

## Do-Not-Touch
- `tests/unit/teste-simples-caller.spec.ts`

## Open Questions
(none)
