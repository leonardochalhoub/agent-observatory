---
id: T-20261222-tipos-servidor
title: "Contar tempo, custo e testes por tipo de tarefa"
titulo: "tipos no servidor"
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
  - src/server/respostas-worker.ts
creates_paths:
  - src/server/tipos.ts
  - src/app/api/tipos/route.ts
  - tests/unit/tipos.spec.ts
  - tests/fixtures/tipos/tabela.json
  - tests/fixtures/tipos/casos.json
source_note: "F18a tipos-servidor"
created: 2026-12-25T16:20:31Z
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
accepted_at: 2026-12-25T16:30:22Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tipos.spec.ts
    - tests/fixtures/tipos/tabela.json
    - tests/fixtures/tipos/casos.json
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-25T16:21:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1d0b46217e10fd9c679bcefde35d46fa1bf550980667e57e3021af35ddc08ebd
accepted_tier: 1
accepted_attempt_id: ca359c47-9af6-458d-ac3c-1c206c63893d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1d0b46217e10fd9c679bcefde35d46fa1bf550980667e57e3021af35ddc08ebd
acceptance_record_digest: sha256:450293f84b464d84d94fdcbc3130d8d89bac69eac260e20fc70caf9c8be4113e
---
Papel: worker Caio | especialista-dados-ts.

# Tipos de tarefa: conta por tipo no servidor

## Pedido do dono
- "você fala sobre tipo de tarefa. não temos uma tabela para isso. Crie, já com metadados completos, e adicione uma opção Tipos de Tarefas dentro do menu"
- "não use apenas a mediana, use o p90 e o 99 também para suas comparações"

## Contrato
- Folha de servidor: `src/server/tipos.ts` (tabela, classificação e medidas) e `src/app/api/tipos/route.ts` (a rota, no molde de `src/app/api/desempenho/route.ts`). Sem tela, sem menu: isso é a folha 3.
- Não grava nada no banco nem na tabela; a tabela é lida de `OBS_TIPOS` (padrão `~/fabrica/tipos/tipos.json`).
- A linha da rota vai em `ROTAS` de `src/server/respostas-worker.ts` (sem ela, `respostas-rotas.spec.ts` reprova).

## Context
- Forma da tabela: `tests/fixtures/tipos/tabela.json` (versão 1, cinco tipos inventados). Campos obrigatórios: id, nivel, nome (pt, es, en), descricao (pt, es, en), reconhecer (texto, papel, especialistas, caminhos), papel, especialista, modelo, esforco, pontos, risco, testes (unidade, tela), licoes, skills, exemplos, mudou_em.
- Classificação (FORMATO): primeira linha da tabela, do mesmo nível, em que todo critério não vazio casa. Papel: entre os papéis dos agentes. Especialista: o do worker, na lista. Caminhos: algum arquivo casa algum regex. Etapa: `touches_paths` + `creates_paths` do contrato em `cvg/tasks/<task_id>.md`. Tarefa: a união das etapas.
- Medidas: tempo (`duration_s`), tokens e custo das sessões (reusar as contas de `src/server/metrics.ts` e `src/server/pricing.ts`), testes (número de `eval_N` do contrato aceito). Etapas XS e S de `src/server/etapas.ts` (`etapasPorTarefa`, `ciclosDoMedidor`): reusar, não reescrever.
- Conta de quantil: `medidas()` de `src/lib/medidas.ts`, a única do painel.

## Behavior
- **B-1** — A tabela é um arquivo só, lido de `OBS_TIPOS` (padrão `~/fabrica/tipos/tipos.json`). Sem arquivo, a resposta traz o aviso `sem-tabela` e nenhum tipo (R-1, D1) [pedido: "não temos uma tabela para isso"]
- **B-2** — Tipo com um campo obrigatório faltando é recusado dizendo qual: `<id>: falta <campo>`, com subcampo em ponto (`testes.tela`); `reconhecer` sem nenhum critério conta como falta. A rota responde 422 com o mesmo texto em `erro` (A-2, R-2) [pedido: "já com metadados completos"]
- **B-3** — Tempo, tokens, custo e testes de cada tipo saem como casos, mediana, p90, p99 e maior, pela `medidas()`. Com menos de dez casos, p90 e p99 são nulos; mediana e maior ficam (R-3, D3) [pedido: "use o p90 e o 99 também"]
- **B-4** — Cada etapa e cada tarefa cai na primeira linha do mesmo nível em que todo critério não vazio casa (AND entre critérios, OU dentro de cada lista). O que não casa é "sem tipo", contado por nível (R-4) [pedido: "você fala sobre tipo de tarefa"]
- **B-5** — Tokens ou custo sem dado (sem contagem, sem preço) saem da conta e são contados em `tokensSemDado` e `custoSemDado`. Zero nunca entra no lugar; sem nenhum valor, a medida é nula (FORMATO: "custo não calculado") [pedido: "para suas comparações"]
- **B-6** — `GET /api/tipos` aceita `periodo` (padrão `semana`, mesmos valores de desempenho) e `factory` (opcional). Valor inválido dá 400. A resposta traz `tipos` na ordem da tabela, `semTipo` por nível e `avisos`. A rota está em `ROTAS` (R-6, D4) [pedido: "Tipos de Tarefas dentro do menu"]

## Bordas
- entrada: período ou factory inválido dá 400; campo faltando na tabela dá 422 dizendo qual (eval_1)
- legado: n/a — tabela nova, não há tipo antigo para migrar
- colisao: tarefa só casa com linha de nível tarefa, e a primeira linha que casa vence (eval_1)
- tempo: com nove casos não há p90 nem p99; com dez há (eval_1)
- falha: tabela ausente dá o aviso sem-tabela (eval_1)
- real: n/a — a conta no registro real é conferida na prévia, depois da entrega

## Goal
O servidor conta, por tipo de tarefa e de etapa, tempo, tokens, custo e testes com mediana, p90, p99 e casos.

## Success Criteria

```bash
# eval_1: tabela lida e recusas por campo (B-1, B-2); medidas à mão com p90 e p99 (B-3); classificação e sem tipo (B-4); falta de dado fora da conta (B-5); rota com 400, 422, sem-tabela e ROTAS (B-6)
eval_1() {
  set -o pipefail
  timeout 120 npx vitest run tests/unit/tipos.spec.ts 2>&1 | tail -40 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tabela lida e recusa por campo; tempo, tokens, custo e testes à mão com mediana, p90, p99 e casos; limite de nove e dez casos; classificação por primeira linha e sem tipo; falta de dado fora da conta; rota com 400, 422, sem-tabela e ROTAS"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [bash]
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
```

## Rollback Plan
- Apagar `src/server/tipos.ts`, `src/app/api/tipos/route.ts` e a linha de `/api/tipos` em `respostas-worker.ts`. Nada no banco muda: a folha não grava.

## Perguntas abertas
- Medidas de tarefa: assumido que a unidade traz as próprias medidas e a rota escolhe a fonte (soma das etapas ou o relógio da tarefa). Não é decidido aqui; fica para a folha 3.
- Papéis e especialistas de tarefa: assumida a união das etapas (o FORMATO não diz).
- Sem eval do registro real nesta folha: a ligação com `etapas.ts` e com o custo das sessões fica sem prova automática. A conta nos dados reais (A-4) é conferida no POST-gate.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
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
