---
id: T-20261222-r2-maquina-servidor-383-c2
title: "Uso da máquina na resposta do quadro"
titulo: "CPU e RAM na leitura periódica do quadro"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 1
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/api/quadro/route.ts
  - src/server/uso-maquina.ts
creates_paths:
  - src/server/uso-maquina.ts
source_note: "F18a r2-maquina-servidor-383"
created: 2026-12-28T11:58:25Z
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
accepted_at: 2026-12-28T13:49:51Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marcos
signed_off_at: 2026-12-28T13:11:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:77d94bf53c9dc7f398b337bbd51a59fb6b14c93b7b0bb07742ccac14be467872
accepted_tier: 1
accepted_attempt_id: b82f877a-f548-4064-9df6-ac211b8b7fbc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:77d94bf53c9dc7f398b337bbd51a59fb6b14c93b7b0bb07742ccac14be467872
acceptance_record_digest: sha256:71bbd9d3fdb9566fa23466b247b9e571b9c7964cbb6d8fb38489665c8c9c9d40
---
Papel: worker Caio | especialista-dados-ts.

## Pedido do dono
Na resposta periódica do quadro, medir CPU por delta de `os.cpus()` e RAM por `MemAvailable` no Linux ou `os.freemem` fora dele; expor só percentuais e total em GB, deixando ausente o que não estiver disponível. A medição deve custar até 5 ms e ocorrer fora da linha principal, sem timer, conexão, rota, cache persistente, pacote ou comando novo. Pedido sintético publicável: “Na atualização já existente do painel Loja Aurora, mostre CPU e memória em percentuais e RAM total em GB; omita medidas indisponíveis, sem adicionar infraestrutura.”

## Ciclo anterior

- causa: O RI-1 falhou por frescor de uma rota fora da folha. O Vitest terminou dentro do prazo.
- correcao: Selecionar A-1/A-2 e RI-5 no eval_2 com 300 s para o Vitest. Rodar RI-1 e RI-6 no fechamento.
- skill: factory-licoes

## Goal
Adicionar leitura de uso de máquina à resposta de sucesso de `/api/quadro`, somente dentro do worker existente. `leUsoMaquina` retorna um objeto com `cpuPct?`, `ramPct?` e `ramTotalGb?`; retorna `undefined` quando todos os campos estão ausentes.

## Context
A tarefa cobre somente a medição de sistema e a decoração da resposta periódica existente. A implementação de produto fica limitada a `src/server/uso-maquina.ts` e `src/app/api/quadro/route.ts`. Os testes pertencem a outro worker: `tests/unit/uso-maquina.spec.ts` e `tests/integration/respostas-prontas.spec.ts`; considerar também os testes unitários de quadro e ordem como regressão. A comparação integral `toEqual` da integração é responsabilidade de FinOps e não deve mudar. A folha B aguarda a amostra do Designer.

## Behavior
- **B-1** [pedido: "medir CPU por delta de `os.cpus()`"] (eval_1) `leUsoMaquina` calcula CPU por delta de `os.cpus()` e opera fora da linha principal.
- **B-2** [pedido: "RAM por `MemAvailable` no Linux ou `os.freemem` fora dele"] (eval_1) A RAM disponível usa a fonte determinada pela plataforma.
- **B-3** [pedido: "expor só percentuais e total em GB, deixando ausente o que não estiver disponível"] (eval_1) Resultado contém apenas `cpuPct?`, `ramPct?` e `ramTotalGb?`; se todos estiverem ausentes, retorna `undefined`, sem substituir ausência por zero.
- **B-4** [pedido: "Na resposta periódica do quadro"] (eval_2) A rota usa `reply` para incluir `maquina` no sucesso de `/api/quadro` dentro do callback, com guarda `isMainThread` para omitir a leitura no fallback; preserve `x-dados-de` do cache existente.
- **B-5** [pedido: "até 5 ms e ocorrer fora da linha principal, sem timer, conexão, rota, cache persistente, pacote ou comando novo"] (eval_1) Medição e formatação respeitam o teto de 5 ms sem adicionar timer, conexão, rota, cache persistente, pacote ou comando.

## Bordas
- entrada: [pedido: "medir CPU por delta de `os.cpus()` e RAM por `MemAvailable` no Linux ou `os.freemem` fora dele"] (eval_1) Cobrir deltas de CPU e fonte de memória por plataforma.
- legado: [pedido: "Na resposta periódica do quadro"] (eval_2) Campos atuais do payload permanecem preservados; o `toEqual` integral de FinOps não muda.
- colisao: [pedido: "Na resposta periódica do quadro"] (eval_2) A decoração não altera outros resultados nem caminhos fora do sucesso do quadro.
- tempo: [pedido: "até 5 ms e ocorrer fora da linha principal"] (eval_1) A prova verifica limite e execução sem trocar asserts funcionais por tempo de parede.
- falha: [pedido: "deixando ausente o que não estiver disponível"] (eval_1) Campo ausente não recebe zero ou estimativa; se tudo estiver indisponível, o retorno é `undefined`.
- real: [pedido: "Na resposta periódica do quadro"] (eval_2) Exercitar resposta e worker com fixture sintética; não usar dados privados.

## Success Criteria
```bash
eval_1() {
  timeout 120s npx vitest run tests/unit/uso-maquina.spec.ts tests/unit/quadro.spec.ts tests/unit/ordem-quadro.spec.ts --maxWorkers=1 && npm run typecheck
}
eval_2() {
  npm run build && timeout 300s npx vitest run tests/integration/respostas-prontas.spec.ts --maxWorkers=1 -t "A-1/A-2 |RI-5 "
}
```
- A-1: Prova contém cinco comparações de CPU contra `top`, com diferença máxima de 5 pontos percentuais em cada uma; comprova cálculo por delta de `os.cpus()`.
- A-2: Prova contém cinco comparações de memória contra `free`, com diferença máxima de 5 pontos percentuais em cada uma; comprova `MemAvailable` no Linux, `os.freemem` fora dele, total em GB e ausência quando indisponível.
- A-3: Medição confirma custo máximo de 5 ms e execução fora da linha principal.
- A-4: Inspeção confirma que não foram adicionados timer, conexão, rota, cache persistente, pacote ou comando.
- A-5: Pendência da folha B: manter bloqueada até a chegada da amostra do Designer; nenhum trabalho visual precede essa amostra.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Unidade, regressões do quadro e tipos; falha se qualquer teste ou typecheck falhar"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Build serial e casos A-1/A-2 e RI-5 da integração de respostas prontas. O fechamento executa RI-1 e RI-6 na suíte de integração."
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 1
  circuit_breaker_no_progress: 1
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation]
  required_tools: [git, bash]
  timeout_minutes: 180
  sandbox_type: host
  output_artifacts: [src/server/uso-maquina.ts, src/app/api/quadro/route.ts]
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
- supervisor: Marcos | agentspec:architect:genai-architect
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
