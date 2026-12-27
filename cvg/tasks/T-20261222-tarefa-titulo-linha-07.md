---
id: T-20261222-tarefa-titulo-linha-07
title: "Título da tarefa cabe com acesso ao Quadro"
titulo: "título da tarefa em uma linha na janela compacta"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - tests/e2e/um-supervisor.spec.ts
  - tests/e2e/agile-quadro-sprint.spec.ts
creates_paths: []
source_note: "F18a tarefa-titulo-linha-07"
created: 2026-12-27T08:43:04Z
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
accepted_at: 2026-12-27T09:27:50Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/um-supervisor.spec.ts
    - tests/e2e/agile-quadro-sprint.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T08:58:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dfb98c6c7be3d37f155e68a533b7a74378b2f6a5ef9c591a1f7892fe06891d89
accepted_tier: 1
accepted_attempt_id: 87c17cca-a778-46b9-9891-011caf3ba24f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dfb98c6c7be3d37f155e68a533b7a74378b2f6a5ef9c591a1f7892fe06891d89
acceptance_record_digest: sha256:8ba76fc5793ae8189821d85dac2cc69cb33f3bba318f2d357d351f28088ab73b
---
Papel: worker Luana | especialista-telas.

## Pedido do dono
> os defeitos confirmados foram corrigidos

## Goal
Preservar o título de 18 px em uma linha no recorte 984 × 662 e manter o caminho de volta ao Quadro.

## Contexto
US-15 verde a 1272 × 649, vermelho a 984 × 662. Nessa largura o título precisa de aproximadamente 577 px, mas recebe 470,65625 px quando Ver no quadro ocupa 100 px, além do vão, ao lado da situação e do trilho. O título chega a 56 px de altura. O link deve continuar visível conforme quadro-por-papel, requisito 8. Não faça servidor de prova na porta 4400. Os dois arquivos de teste declarados são provas existentes somente para leitura.

## Behavior
- **B-1** [pedido: "os defeitos confirmados foram corrigidos"] — A 984 × 662, o título da cena US-15 fica íntegro, com 18 px numa linha de 28 px, e a página cabe com o rodapé. Referência literal em seletor-sem-corte, requisito 5: “o título da tarefa tem 18 px, na mesma linha de 28”.
- **B-2** [pedido: "os defeitos confirmados foram corrigidos"] — O link Ver no quadro continua visível junto do topo, com o mesmo destino e foco no cartão ao voltar. Referência literal em quadro-por-papel, requisito 8: “tem o link ‘Ver no quadro ›’ para /agile?visao=quadro&historia=<número>”.
- **B-3** [pedido: "os defeitos confirmados foram corrigidos"] — A 1272 × 649, o título da mesma cena continua numa linha de 28 px com letra de 22 px. Na janela estreita, manter todos os controles disponíveis e o título completo, sem rolagem lateral.
- **B-4** [pedido: "os defeitos confirmados foram corrigidos"] — A solução não reduz a fonte nem oculta controles, e preserva a linha dos números e seu seletor, as abas e a altura útil da arquitetura.

## Bordas
- entrada: US-15 a 984 × 662 com o título sintético comprido. (eval_2)
- legado: US-15 a 1272 × 649 com o mesmo título e sua fonte desktop. (eval_2)
- colisao: US-16 com números largos, seletor inteiro e a página sem rolagem. (eval_2)
- tempo: sem mudança de dados, período ou carregamento. (eval_2)
- falha: o link permanece disponível enquanto a tarefa carrega e quando a consulta falha, conforme quadro-por-papel. (eval_2)
- real: SQ-8 usa a rota da tarefa e confirma o foco no cartão do Quadro. (eval_2)

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" &&
    npm run typecheck
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" &&
    export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" &&
    npm run build &&
    npx playwright test tests/e2e/um-supervisor.spec.ts tests/e2e/agile-quadro-sprint.spec.ts -g 'US-(15|16):|SQ-8 ' --workers=1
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
    description: Título e acesso ao Quadro nos recortes aprovados
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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
- worker: Luana | especialista-telas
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
