---
id: T-20261222-idioma-encaixe-d
title: "Encaixe em espanhol e nome acessível do Vigia"
titulo: "Corrige os três desvios reproduzidos por IP-1 sem alterar os números."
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
  - src/i18n/principal.json
  - src/components/Vigia.tsx
creates_paths: []
source_note: "F18a idioma-encaixe"
created: 2026-12-26T20:14:22Z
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
accepted_at: 2026-12-26T21:22:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T21:00:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:23f15c7eeb4adf87401d484078651f26cb561c9d7bf427ba3975a6cf29cdf5f4
accepted_tier: 1
accepted_attempt_id: ff20a5b3-4a17-4542-925f-e92e072ecc30
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:23f15c7eeb4adf87401d484078651f26cb561c9d7bf427ba3975a6cf29cdf5f4
acceptance_record_digest: sha256:aec75acec59a022df570ba1475b06b7406dec9083e2322c4d0c8a4f802b7764a
---
Papel: worker Eva | especialista-telas.

## Pedido do dono

“Conserto sem teste que ficava vermelho não entra.”

## Context
Com três cartões concluídos na cena sintética, IP-1 chega à prova de encaixe e reproduz duas linhas em espanhol a 1248 px. A forma “11 te esperan · 6 otra cosa” passou pelo ponto da falha; o axe seguinte encontrou o nome acessível do botão do Vigia. Em 984 px, dois indicadores espanhóis também ocupavam mais linhas que em português. A amostra nos três idiomas e janelas passou em 39,3 s com as substituições temporárias no navegador e com o nome do botão derivado do próprio texto.

## Ciclo anterior

- causa: dois comparativos da mesma tradução ainda fixavam a redação antiga
- correcao: conferir as três variantes que compartilham a chave de idioma antes de assinar
- skill: especialista-telas

## Goal
O resumo de espera cabe em uma linha a 1248 px em espanhol e não perde os números ou a categoria. O nome acessível do Vigia contém o rótulo visível em cada idioma.

## Behavior
- **B-1** — Na cena IP-1, espanhol a 1248 px mostra “11 te esperan · 6 otra cosa” em uma linha, sem corte nem rolagem lateral. [pedido: "Conserto sem teste que ficava vermelho não entra."]
- **B-2** — A comparação mantém o conteúdo operacional igual e os valores, categorias e textos dos usuários continuam intactos. O comparativo espanhol em 984 px usa “vs. la semana anterior” com o mesmo período e valor, e cabe na mesma quantidade de linhas que em português. A asserção IP-3 verifica a forma espanhola completa. [pedido: "Conserto sem teste que ficava vermelho não entra."]
- **B-3** — O nome acessível de `.vg-dados` começa pelo conteúdo visível na mesma ordem, inclusive quando faltam dados. Use o texto do próprio botão como nome, mantendo a indicação da ação de detalhes em descrição acessível. A finalidade de abrir detalhes continua clara e o axe existente passa. [pedido: "Conserto sem teste que ficava vermelho não entra."]

## Bordas
- entrada: IP-1 compara a mesma cena de três cartões nos três idiomas. (eval_2)
- legado: Preservar a tradução inglesa e a portuguesa e o texto de operação intacto. (eval_1, eval_2)
- colisao: Não forçar nowrap nem reduzir a fonte. Preservar as medições em 984 e 390. (eval_2)
- tempo: Sem novas esperas nem alterações de atualização, polling ou temporizadores. (eval_2)
- falha: Sem dados, o estado disponível no rótulo visível também aparece no nome acessível. (eval_2)
- real: Fixtures sintéticas dos idiomas e navegador nas janelas originais. (eval_1, eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return
  npx vitest run --maxWorkers=2 tests/unit/idioma-principal.spec.ts tests/unit/revisao-idioma-aplicada.spec.ts 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/idioma-principal.spec.ts -g 'IP-[13]:' --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos e tabela de traduções
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: IP-1 e IP-3 nos tamanhos e idiomas existentes
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Eva | especialista-telas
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
