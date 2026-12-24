---
id: T-20261222-imagem-recolhidos
title: "A imagem traz os workers que estavam recolhidos na tela"
titulo: "A imagem traz os workers recolhidos"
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
  - src/components/foto.ts
creates_paths:
  - tests/e2e/imagem-recolhidos.spec.ts
source_note: "F18a imagem-recolhidos"
created: 2026-12-24T01:22:31Z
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
accepted_at: 2026-12-24T01:52:19Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/imagem-recolhidos.spec.ts
signed_off: true
signed_off_by: supervisor:Vitória
signed_off_at: 2026-12-24T01:34:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:265db647b133b6da2078ae6395ef4bc0f92996be0f4d0bbe46d9b033e86eddc2
accepted_tier: 1
accepted_attempt_id: 3beac2e4-550b-4d06-b72c-c7142a8fd864
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:265db647b133b6da2078ae6395ef4bc0f92996be0f4d0bbe46d9b033e86eddc2
acceptance_record_digest: sha256:30a30cfcbe6346f951aeb59c086fe4b718e6ceebc211057670cf882873ac6a53
---
Papel: worker Nara | especialista-telas; leia a definição dela e atue como tal.

# A imagem traz os workers que estavam recolhidos na tela

## Pedido do dono
"precisa ser uma imagem high resolution que contenha em si toda a arquitetura daquela execução ou tarefa" (23/12). Hoje, com os workers recolhidos ("Recolher os 14 workers"), a imagem sai vazia: medido na prévia em 23/12, as 15 caixas saem com `visibility: hidden` e sem nenhuma ligação.

## Behavior
- **B-1** — Com os workers recolhidos na tela, a imagem traz todas as caixas à vista, com a altura da fileira, e tantas ligações quanto a tela aberta. A tela volta a ficar recolhida [pedido: "que contenha em si toda a arquitetura"]

## Onde mexer
Só a função `inteiro` de `src/components/foto.ts`, uma linha: logo depois de achar o grafo (`g`), antes de qualquer outra conferência:
`if (g.querySelector('.workers-toggle[aria-expanded="false"]')) return false;`

Por quê: o clique que reabre os workers só redesenha a tela depois que a volta de `espera` termina. Na mesma volta o grafo ainda está recolhido, tem as caixas que diz ter e passa por inteiro; a cópia é feita logo depois, com as caixas novas ainda escondidas (`visibility: hidden`, `min-height: 0px`) e sem ligações. Com a linha, a volta do clique nunca passa, e a seguinte confere as caixas já medidas.

## Armadilhas
- A causa é a hora da foto, não a altura das caixas: não refaça altura, posição nem visibilidade no clone.
- `espera` está certa e não muda. Não crie espera fixa maior.
- Não mexa nos testes, em outro arquivo nem em outra função, e não instale nada.

## Context
O teste já está no repositório: `tests/e2e/imagem-recolhidos.spec.ts` (RC-1), com o apoio `tests/e2e/imagem.ts`.

## Goal
Quem baixa a imagem com os workers recolhidos leva a arquitetura inteira, e não uma folha vazia.

## Mensagens esperadas na base
- **eval_1**: passa: o conserto não muda nenhum tipo.
- **eval_2**: RC-1 falha em "todas as caixas à vista, com a altura da fileira", com `hidden` no lugar de `visible`.

## Rótulos
- nenhum texto novo na tela

## Bordas
- entrada: oito workers recolhidos num grupo só (tests/e2e/imagem-recolhidos.spec.ts, eval_2)
- legado: com tudo aberto, a imagem sai como hoje (tests/e2e/imagem-arquitetura.spec.ts, no fechamento)
- colisao: n/a — o segundo aperto durante a geração já é barrado pelo botão
- tempo: a foto é tirada só depois de a tela redesenhar (tests/e2e/imagem-recolhidos.spec.ts, eval_2)
- falha: n/a — o limite de 60 s já existe e não muda
- real: os workers recolhidos pelo botão da barra, como o dono faz (tests/e2e/imagem-recolhidos.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck
}
# eval_2: a imagem tirada com os workers recolhidos, no navegador
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/imagem-recolhidos.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 20
  - id: eval_2
    description: "as caixas recolhidas à vista na imagem, com as ligações (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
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
- supervisor: Vitória | agentspec:architect:genai-architect
- worker: Nara | especialista-telas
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
