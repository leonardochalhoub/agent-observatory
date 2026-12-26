---
id: T-20261226-executor-historico-355
title: "Executor histórico da tarefa 355 por comando"
titulo: "Executor histórico concluído na tarefa 355"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)
source_note: "Tarefa 355; RELATORIO_355: executor antigo sem nascimento global, atribuído antes à 320 por sobreposição de horários"
created: 2026-12-26T18:03:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
touches_paths:
  - src/server/derive.ts
  - src/server/estados.ts
  - src/server/estado.ts
  - src/server/papel.ts
  - src/app/tarefas/[numero]/page.tsx
  - src/i18n/arquitetura.json
  - tests/unit/executor-historico-355.spec.ts
  - tests/unit/executor-cvg.spec.ts
  - tests/e2e/executor-historico-355.spec.ts
creates_paths: []
tests:
  paths:
    - tests/unit/executor-historico-355.spec.ts
    - tests/unit/executor-cvg.spec.ts
    - tests/e2e/executor-historico-355.spec.ts
signed_off: true
signed_off_by: supervisor:Loggerhead
signed_off_at: 2026-12-26T18:46:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ad158b28f003aa357702bc3294fae960bdef85a028b3befc0690ae95abdd457e
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T18:39:54Z
accepted_tier: 1
accepted_attempt_id: 2cff55ff-8600-4463-8599-396cb3edb849
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7aebe69af7466c1751fde8d91cb6a6ed8c364105413bb62e1879e1122df43a29
acceptance_record_digest: sha256:1bc7400880224ed08871e8fcf00450713f2f0891ab543a1e0206159d031ea6ee
---

Papel: worker Bento | task-architect.

# Executor histórico concluído na tarefa 355

## Pedido do dono
"A prova por comando do executor antigo e o rótulo de término seguem em recorte próprio. Remoção da 320 já entregue é apenas uma precondição." A sessão histórica do executor não tem nascimento global. Mostre-a na tarefa 355 usando a prova local do comando que lançou o laço, com um rótulo explícito de término e localização nas três línguas. Não a atribua por mera sobreposição de horários.

## Behavior
- **B-1** — DADO um executor Codex sem nascimento global e uma chamada `exec` de um supervisor Codex pareada por `call_id` ao resultado que contém `isolation: worktree <pasta exata>`, com o primeiro resultado até 10 s após o início do executor, QUANDO o painel deriva as sessões, ENTÃO liga ao único supervisor que provou a pasta e a registra como evidência [pedido: "A prova por comando do executor antigo"].
- **B-2** — DADO apenas texto genérico de script shell com loop, uma pasta parecida, resultado de isolamento sem chamada pareada ou dois supervisores candidatos, QUANDO o painel deriva as sessões, ENTÃO não inventa ligação nem escolhe pela sobreposição temporal [pedido: "por comando"].
- **B-3** — DADO executor ligado pela prova `exec` e resultado terminal do mesmo supervisor, pareado por `call_id`, contendo `accept-task: <pasta exata>/cvg/tasks/<folha>.md`, `TASK_LOOP=LOCAL_SETTLED` e `worktree removed` no campo `output`, QUANDO a página mostra o estado, ENTÃO exibe rótulo de término explícito em pt-BR, es e en [pedido: "rótulo de término"].
- **B-4** — DADO o executor histórico da folha 355, QUANDO consultadas as páginas 355 e 320, ENTÃO aparece na 355 com sua prova e não aparece na 320 por inferência temporal [pedido: "Remoção da 320 já entregue é apenas uma precondição"].

## Goal
O supervisor identifica a origem do executor histórico pelo comando comprovado, e quem consulta a tarefa 355 vê que o executor terminou, com rótulo localizado e sem atribuição temporal à tarefa 320.

## Context
`src/server/derive.ts` precisa considerar executor Codex e ligar chamadas `exec` aos resultados pelo `call_id` no mesmo run Codex do supervisor. O corpo da chamada é texto simples; a prova vem do campo `output` da resposta Codex: cabeçalho `Output:` seguido de uma ou mais linhas JSON independentes com `output` textual decodificado. O primeiro resultado de isolamento pode chegar até 10 s depois do início do executor; confirmações repetidas do mesmo supervisor não mudam a pasta provada. Supervisores concorrentes são ambíguos. `src/server/estados.ts` e `src/server/estado.ts` calculam o término apenas quando o resultado do mesmo supervisor, pareado por `call_id`, contém no campo `output` a linha estruturada `accept-task: <pasta exata>/cvg/tasks/<folha>.md`, além de `TASK_LOOP=LOCAL_SETTLED` e `worktree removed`; o texto de remoção pode estar separado da linha da pasta. Término de outra pasta não vale. Não basta um comando genérico de script shell com loop. `src/server/papel.ts` mantém o executor ligado como worker; `src/app/tarefas/[numero]/page.tsx` apresenta o estado. A página usa o catálogo `src/i18n/arquitetura.json`; o rótulo-base `Concluído` tem traduções `Completado` e `Done`. As fixtures são sintéticas e usam Codex para supervisor e executor.

## Bordas
- entrada: primeiro resultado de isolamento Codex pareado a `exec` pelo mesmo `call_id` chega até 10 s após início, sem nascimento global (eval_1, tests/unit/executor-historico-355.spec.ts);
- legado: nascimento global não é requisito quando o `output` decodificado comprova a pasta exata (eval_1, tests/unit/executor-historico-355.spec.ts);
- colisao: dois supervisores com resultados que isolam a mesma pasta são recusados (eval_1, tests/unit/executor-historico-355.spec.ts);
- tempo: fixture prova isolamento inicial em +9 s, confirmações repetidas durante a sessão e término em +29 s após o fim; só o resultado inicial dentro da janela curta decide atribuição (eval_1, tests/unit/executor-historico-355.spec.ts);
- falha: comando genérico de script shell não substitui o par exec; término apontando outra pasta não conclui (eval_1, tests/unit/executor-historico-355.spec.ts);
- formato: fixture Codex usa corpo textual em `function_call.arguments` e resultado `function_call_output` com cabeçalho `Output:` e linhas JSON independentes (eval_1, tests/unit/executor-historico-355.spec.ts);
- real: página sintética exibe o estado concluído do executor nos três idiomas (eval_2, tests/e2e/executor-historico-355.spec.ts: `EH-1`); atribuição à tarefa errada não é inferida por horário (eval_1).

## Do-Not-Touch
- arquivos de origem fora da regra que atribui executor por comando;
- ligações e dados das tarefas 356 e 360;
- `main` do painel;
- dados reais em fixtures, snapshots, logs, testes ou relatórios.

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npx vitest run tests/unit/executor-historico-355.spec.ts tests/unit/executor-cvg.spec.ts --maxWorkers=2
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && npm run build && LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/executor-historico-355.spec.ts -g "EH-1"
}
```

## Anti-Patterns
- atribuir por sobreposição de horário sem comando comprovado;
- incluir dados reais da sessão histórica na fixture;
- traduzir o rótulo fora do catálogo compartilhado da tela.

## Open Questions
(none)

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "atribuição histórica inequívoca, recusas ambíguas e estado concluído"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "nó sintético do executor apresenta rótulo explícito de conclusão nos três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4]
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
eval_1 && eval_2
```

## Papéis
- supervisor: Loggerhead | agentspec:architect:genai-architect
- worker: Bento | task-architect
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de produto alterados neste recorte, preservando os dados e ligações das tarefas 356 e 360.

## Observability Hooks
Na prévia, consultar `/api/tarefas/355` e `/api/tarefas/320`; confirmar somente presença/ausência, prova e estado, sem copiar dados pessoais.
