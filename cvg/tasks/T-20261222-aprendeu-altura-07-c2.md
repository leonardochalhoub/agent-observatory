---
id: T-20261222-aprendeu-altura-07-c2
title: "Altura de Aprendeu"
titulo: "Preserva o conteúdo e a altura da tela"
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
  - src/components/desempenho.css
  - tests/e2e/aprendeu-tela.spec.ts
  - tests/e2e/aprendeu-acabamento.spec.ts
  - tests/e2e/aprendeu-causas.spec.ts
creates_paths: []
source_note: "F18a aprendeu-altura-07-c2"
created: 2026-12-27T07:13:49Z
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
accepted_at: 2026-12-27T07:46:23Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/aprendeu-tela.spec.ts
    - tests/e2e/aprendeu-acabamento.spec.ts
    - tests/e2e/aprendeu-causas.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T07:22:13Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1ede681ddd015c7ce641729a22db707b36b890495c6f8a4bc5e434780588f6fa
accepted_tier: 1
accepted_attempt_id: 8cafd7e3-6fab-4766-844d-ae4b0c194f6b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1ede681ddd015c7ce641729a22db707b36b890495c6f8a4bc5e434780588f6fa
acceptance_record_digest: sha256:071ae8bca853bfec73cca472acc9494bedb1989ea5c65346bee65e41217d942d
---
Papel: worker Eva | especialista-telas.

## Pedido do dono
> conserte os defeitos de tela confirmados no corte da versão 0.7

## Context
AA-1 reproduz 29 px de rolagem em 1272×649. O título e a pílula estão na faixa comum, mas .desempenho-cab ainda reserva 36 px mesmo vazio. A amostra isolada a 1272×649 comprovou AA-1, PG-1 e AT-7a ao recuperar os 32 px do cabeçalho interno vazio. No layout medido, faixa acaba em y88, contêiner vazio começa em y96 e tem 4 px, ciclo começa em y110, caixa em y314 e rodapé em y600. AT-7a mantém a geometria da composição e checa título e pílula na faixa, conforme desempenho-na-factory-d e r1-barra-f. O recorte menor é uma investigação separada.

## Ciclo anterior

- causa: a regra proposta reduzia a altura mínima de todos os cabeçalhos.
- correcao: restringir ao cabeçalho sem controle, como na amostra verde de AA-1, PG-1 e AT-7a.
- skill: especialista-telas

## Goal
Fazer Aprendeu caber em 1272×649 nas visões Lições e Causas, preservando os controles e alturas das peças.

## Behavior
- **B-1** — A 1272×649 com dados da prova, as três líções e o rodapé aparecem inteiros nos três idiomas. [pedido: "conserte os defeitos de tela confirmados"]
- **B-2** — A altura da faixa de Desempenho, ciclo, trilho, linhas e rodapé continua conforme o anexo D. O respiro da caixa interna vazia substitui a altura antiga do título. [pedido: "conserte os defeitos de tela confirmados"]
- **B-3** — Preservar o único h1 na faixa, o controle Ao vivo e o RecorteDaLista onde houver recorte visível. O ajuste de altura fica restrito ao cabeçalho interno vazio no desktop. [pedido: "conserte os defeitos de tela confirmados"]
O seletor deve excluir cabeçalho com .filtro-tarefa-pilula ou .ao-vivo. Amostra validada: :not(:has(.filtro-tarefa-pilula,.ao-vivo)).

## Bordas
- entrada: fixture com nome longo em pt, es e en. (eval_2)
- legado: os controles continuam disponíveis com conteúdo na caixa interna. (eval_2)
- colisao: em desktop a faixa comum contém título e pílula únicos. (eval_2)
- tempo: troca de idioma preserva altura e largura da página. (eval_2)
- falha: preserve a medição de posição das causas e o rodapé sem rolagem. (eval_2)
- real: medidas de caixa e fonte nas fixtures aprovadas. (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aprendeu-tela.spec.ts tests/e2e/aprendeu-acabamento.spec.ts tests/e2e/aprendeu-causas.spec.ts -g "AT-7a:|AA-1:|PG-1:" --workers=1 2>&1 | tail -40
}
```
## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Altura e geometria de Aprendeu em 1272 por 649
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 240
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
