---
id: T-20261222-tempo-real-dados-359-c2
title: "Dados e intervalo da arquitetura"
titulo: "início, trabalho, espera, pausas e comparação"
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
  - src/components/RunTabs.tsx
  - src/server/metrics.ts
  - src/server/contas-tarefas.ts
  - src/lib/medidas.ts
  - src/server/tarefas.ts
  - src/app/tarefas/[numero]/page.tsx
creates_paths: []
source_note: "F18a tempo-real-dados-359"
created: 2026-12-26T17:43:45Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-26T18:08:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:38459ab38dd7046f469181cffe676bb8db9816116b0dbcc2b8a56e43c0e042cd
---
Papel: worker dados | task-architect.

# Dados e intervalo

## Bordas
- entrada: `runTree` recebe chamada posterior ao invólucro; fixture unitária confirma início real (eval_1)
- legado: `Node.startedAt` continua com `run.started_at`; despacho mantém `d.inicio`/`d.total` separados (eval_1)
- colisao: `trechosDe` + `duracaoUnida` une registros paralelos; amostra de Desempenho usa `medidas` (eval_1)
- tempo: hiato maior que 10 min separa trechos, retomada gera novo trecho; amostras n=8, 19, 20 (eval_1)
- falha: sem chamadas deixa início do grupo nulo e despacho com `motivo: null` não ganha causa inventada (eval_1)
- real: n/a — dados reais não são usados; cobertura histórica descrita em F1–F3

## Provas sintéticas

- **A-1** Com fixture em `runTree`, invólucro 17:00–20:00Z e usos 18:15, 18:20, 18:40 e 18:45Z, a base falha porque o `tempo` próprio do grupo está ausente. Após correção, `tempo` mostra início 18:15Z, fim 20:00Z e decorrido 105 min; `Node.startedAt` e `total` continuam com semântica de sessão.
- **A-2** A entrada de produção espera grupo com 105 min decorridos, 10 min de trabalho, 95 min de espera, pausas 18:20–18:40 e 18:45–20:00 sem causa e retomada 18:40; com sessões sem uso, `tempo` fica nulo. `trechosDe`/`duracaoUnida` cobrem paralelismo e a chamada de até 10 min sem corte.
- **A-3** Com `medidas` de produção, confere amostras de 8, 19 e 20 casos e os valores de mediana/p90/p99 compartilhados; regra de apresentação de comparação fica para a interface de dados.
- **A-4** Com `tarefaArquitetura`, pré-condição: despacho de 11 s e execuções de 230 s; `d.tempo` deve ter janela/decorrido 11 s enquanto `d.total.durationMs` continua 230 s. `d.motivo` nulo não ganha motivo inventado.

## Pedido do dono
Na página da execução e na imagem exportada, o dono pediu "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"; também "tempo em espera, tempo de processamento/trabalho" e "data do último reinício, com outro i pequeniniho ao lado, com as datas e horários utc-3 dos reinícios". Também pediu "interligando isso com a questão da Perfomance". Exemplo sintético: início 26/12/2026 14:18:47 e duração 13 h 43 min.

## Behavior
- **Interface `tempo`** — `runTree` e cada despacho de `tarefaArquitetura` retornam `{ inicio, fim, decorridoMs, trabalhoMs, esperaMs, pausas, reinicios }`; `pausas` é null sem cobertura ou lista de `{ inicio, fim, duracaoMs, motivo }`, `reinicios` é null sem cobertura ou lista de timestamps. `Node.startedAt`, `runTree.total` e `DespachoArquitetura.total` conservam a semântica atual.
- **B-1** — Dado um grupo com mais de um turno, quando a página calcula o cabeçalho, então início é o primeiro registro de trabalho do grupo, fim é do mesmo grupo (ou atualização atual se ativo), e decorrido é a diferença entre eles [pedido: "eu quero saber início real"]
- **B-2** — Dado atividade concorrente e comando longo, quando calcula trabalho, então une intervalos de todos os agentes e inclui chamada–resultado [pedido: "tempo em espera, tempo de processamento/trabalho"]
- **B-3** — Dado hiato coberto entre eventos, quando não há agente ativo, então conta pausa; pergunta aberta indica espera pelo dono, causa ausente indica “sem registro”; sem cobertura temporal suficiente, pausas também ficam “sem registro” [pedido: "eu quero saber início real, quantidade de pausas, com um i pequeniniho ao lado, que quando o mouse passa por cima, mostra um card com motivos"]
- **B-4** — Dada comparação com Desempenho, quando calcula medidas, então reutiliza `medidas` e as mesmas linhas elegíveis; limiares de apresentação/visibilidade ficam para a folha visual [pedido: "interligando isso com a questão da Perfomance"]
- **B-5** — Dado um despacho e sessões associadas, quando o resumo temporal é exibido na arquitetura da tarefa/PNG, então início e decorrido pertencem ao intervalo do despacho e `d.total.durationMs` segue disponível separado [pedido: "eu quero saber início real"]

## Context
A exportação PNG captura a mesma arquitetura e metadados renderizados pela UI. O cabeçalho lê `/api/runs/:id/tree`, cujo `runTree` agrega os nós de `totalRuns`. Conservar `Node.startedAt` como início do invólucro para consumidores legados e criar um resumo temporal próprio do grupo com primeiro registro de trabalho, último fim, trabalho, espera e duração. Reutilizar `trechosDe` e `duracaoUnida` de `src/server/contas-tarefas.ts` e `medidas` de `src/lib/medidas.ts`. A página `/tarefas/[numero]` usa `d.inicio` do despacho e `d.total.durationMs` das execuções: expor resumo correspondente no despacho sem confundir a janela do despacho com a vida das sessões. Evidência F4: despacho 11 min 31,941 s, execuções 13 h 54 min 57,448 s. Sessão sem eventos não tem cobertura para inferir pausas.

## Ciclo anterior

- causa: A prova inicial cobria apenas o início.
- correcao: Exigir resumo de grupo, hiatos e despacho com fixture.
- skill: task-architect

## Goal
Mostrar extremos e distribuição de tempo coerentes, com ausências de evidência explícitas.

## Bordas
- entrada: turnos sucessivos e sessão ativa; teste sintético tests/unit/tempo-real-dados359.spec.ts (eval_1)
- legado: intervalo de sessão sem eventos de atividade permanece sem cobertura (eval_1)
- colisao: agentes paralelos e novo WORKER paralelo não criam pausa (eval_1)
- tempo: hiato/retomada e limite 7, 8, 19, 20 (eval_1)
- falha: motivo e cobertura ausentes mostram “sem registro” (eval_1)
- real: n/a — dados reais não são usados; cobertura histórica descrita em F1–F4

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "runTree, trechos de atividade, medidas compartilhadas e tarefaArquitetura com dados sintéticos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 30
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [tests/unit/tempo-real-dados359.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
```

## Papéis
- supervisor: Leonardo | agentspec:architect:genai-architect
- worker: dados | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- duplicar `trechosDe`, `duracaoUnida` ou `medidas` em vez de reutilizar as funções compartilhadas
- mudar semântica de `Node.startedAt` ou o escopo legado de `d.total.durationMs`
- mexer em dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- Preserve `src/server/label.ts`, `src/server/derive.ts` e os testes existentes fora desta folha.

## Open Questions
(none)
