---
id: T-20261222-vigia-quadro-revisao-356
title: "Aviso discreto junto ao Vigia e Dashboard enquadrado"
titulo: "Retentativa na linha do olho"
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
  - src/components/Quadro.tsx
  - src/components/Vigia.tsx
  - src/components/quadro.css
  - src/components/vigia.css
  - src/components/Dashboard.tsx
  - src/components/dashboard.css
  - src/i18n/principal.json
  - tests/e2e/quadro-tela.spec.ts
creates_paths:
  - tests/e2e/vigia-quadro-contrato.spec.ts
source_note: "F18a vigia-quadro-revisao-356"
created: 2026-12-26T17:07:22Z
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
accepted_at: 2026-12-26T17:24:38Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/vigia-quadro-contrato.spec.ts
    - tests/e2e/quadro-tela.spec.ts
signed_off: true
signed_off_by: supervisor:vigia-guia
signed_off_at: 2026-12-26T17:11:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ed2782d2d7ff7ed7bb5066587bc6305929065037802a3c46a57bb80ca3577509
accepted_tier: 1
accepted_attempt_id: f6322b22-f3d2-4b40-b43b-7dec0d4c00d5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ed2782d2d7ff7ed7bb5066587bc6305929065037802a3c46a57bb80ca3577509
acceptance_record_digest: sha256:0049d692d934588b9e71582d8f95912e5d3a21aadf73a8bcb7d98c36ae68d83d
---
Papel: worker vigia-quadro | especialista-telas.

## Context

O aviso mostrado perto do Vigia vem da consulta GET do quadro. O hook useBusca já retenta falhas transitórias e conserva a última resposta da mesma URL. O Dashboard inclui a faixa de período, os indicadores, o quadro e o rodapé. A cena sintética de altura passou na base com o quadro saudável; mantenha essa condição e confira a altura também durante a falha transitória que empurrava o quadro.

A primeira implementação colocou o aviso abaixo do olho. A nova prova mede os limites dos dois no navegador e exige a mesma linha sem sobreposição entre os controles. Use o espaço disponível junto ao olho. Em larguras reduzidas um ícone compacto pode disponibilizar o mesmo texto por nome acessível, sem esconder os controles existentes.
Com indicadores completos, a primeira tarefa alta de uma coluna fechada pode superar o espaço disponível e empurrar o rodapé. A prova de altura usa um cartão sintético longo. Preserve a leitura e o acesso à tarefa. Se a coluna fechada precisar de rolagem interna em desktop, o conteúdo permanece alcançável. Ao expandir a coluna, preserve a leitura aberta no fluxo da página e a volta ao fechar. Não prenda a altura do documento globalmente.

## Pedido do dono

sobre o vigia, isso ficou feio

a página do dashboard não está enquadrada corretamente na janela

## Goal

Exibir falhas de leitura do quadro perto do olho do Vigia e manter o Dashboard enquadrado com o aviso de custo aberto.

## Behavior

- **B-1** [pedido: "sobre o vigia, isso ficou feio"] Uma falha transitória de GET /api/quadro exibe um status discreto junto ao olho do Vigia, identificado como atualização do quadro. Tire o bloco solto e seu botão. Preserve os dados que já chegaram e a posição do quadro. Use a retentativa automática existente e retire o status ao recuperar. O olho segue operável. A prova localiza o status acessível junto ao controle em data-testid=vigia. Preserve as mensagens das demais fontes e das ações do Vigia.
- **B-2** [pedido: "a página do dashboard não está enquadrada corretamente na janela"] Em 1272 × 649 com Hoje selecionado e o aviso de custo aberto, o rodapé inteiro fica dentro da janela e o documento não tem rolagem vertical. Preserve os controles, indicadores, o aviso, e o acesso aos cartões. A rolagem interna do quadro pode acomodar suas listas. Nos tamanhos menores, preserve o acesso pelo fluxo responsivo normal.

## Bordas

- entrada: leitura do quadro com sucesso, falha temporária e recuperação; Hoje com aviso de custo aberto (eval_2).
- legado: manter dados da última leitura enquanto retenta, aviso acessível, olho utilizável, rodapé, período e aviso de custo (eval_2).
- colisao: n/a — o estado de cada consulta continua independente.
- tempo: retentativa automática de falhas transitórias pela cadência existente de 2 s, com o aviso removido após a resposta válida (eval_2).
- falha: o status de leitura do quadro fica no cabeçalho, com dados anteriores preservados e sem empurrar o quadro (eval_2).
- real: provas gravadas usam fixtures sintéticas; o supervisor confere a prévia em ambiente privado (eval_2).

A seleção preserva a prova QT-9R de recuperação inicial e de quadro vazio. O axe de QT-9 é um caso separado que já cai na base pelo nome acessível do controle de detalhes. CB-3 está registrado como vermelho da base.

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40
  local rc=$?
  git restore -- next-env.d.ts
  [ "$rc" = 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/vigia-quadro-contrato.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/quadro-tela.spec.ts -g 'VQ-|QT-9R:|CB-1:|CB-2:|CB-5:|CB-6:'
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "Tipos do Dashboard e das provas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 45
  - id: eval_2
    description: "Retentativa e medida do Dashboard em navegador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 160
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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
- supervisor: vigia-guia | agentspec:architect:genai-architect
- worker: vigia-quadro | especialista-telas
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
