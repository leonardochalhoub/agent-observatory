---
id: T-20261222-desempenho-relogio
title: "O relógio de cada tarefa: para onde foi o tempo"
titulo: "Relógio por tarefa"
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
  - tests/unit/relogio.spec.ts
creates_paths:
  - src/server/relogio.ts
source_note: "F18a desempenho-relogio"
created: 2026-12-23T22:46:33Z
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
accepted_at: 2026-12-23T22:56:20Z
evidence_refs: []

tests:
  paths:
    - tests/unit/relogio.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-23T22:50:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8a6559604f091a682f9ddced8b13fd35a36011d109a4f3b0e035355db3fe0d58
accepted_tier: 1
accepted_attempt_id: c3852741-ec56-4d70-a9a4-e8310c1eec5e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8a6559604f091a682f9ddced8b13fd35a36011d109a4f3b0e035355db3fe0d58
acceptance_record_digest: sha256:8ba385d12468633ecd9661321d9ee5897a9a46fb56bd0a3544e835c8323989a1
---
Papel: worker Davi | especialista-dados-ts.

# O relógio de cada tarefa: quanto foi escrevendo, conferindo, esperando, preparando e parada

## Pedido do dono
"precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas. para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim [...] e vamos analisar todas as tarefas e as causas das demoras." (23/12, 18h33)

Esta folha entrega só o relógio (dados, sem tela e sem rota). A folha `desempenho-rota` chama `relogioPorTarefa`: nomes e assinatura não mudam.

## Behavior
- **B-1** — `relogioPorTarefa(db, agora)` devolve, por número de tarefa, início, fim e faixas em ordem, sem buraco e sem sobreposição: a soma é o relógio, e o trabalho em paralelo conta uma vez [pedido: "data e time início e fim"]
- **B-2** — O relógio de uma tarefa só conta dentro das janelas dos despachos dela; sessão que serviu várias tarefas não soma o tempo das outras [pedido: "para cada tarefa"]
- **B-3** — Cada trecho diz o que se fez: escrevendo, conferindo, esperando o dono, preparando ou parada; e à parte saem a espera por vaga, a atividade dos juízes e a conferência repetida sem nada mudado [pedido: "as causas das demoras"]
- **B-4** — Sem registro, a tarefa não aparece; sem histórico do item, "esperando" não é medido (`esperaRegistrada: false`). Nunca zero no lugar do que falta [pedido: "Isso deve ficar escrito em tabelas"]

## Onde mexer (arquivo e função)
**`src/server/relogio.ts`** (novo; nenhum outro arquivo de `src` muda):

```ts
export type Parte = "escrevendo" | "conferindo" | "esperando" | "preparando" | "parada";
export interface Faixa { parte: Parte; de: number; ate: number }      // ms; em ordem, sem buraco e sem sobreposição
export interface Relogio {
  inicio: number; fim: number;          // ms; tarefa aberta: fim = agora
  aberta: boolean;
  faixas: Faixa[];                      // cobrem [inicio, fim] inteiro
  esperaRegistrada: boolean;            // o item tem `historico`
  vaga: [number, number][];             // comando que respondeu ESPERANDO VAGA ou SEM_VAGA
  juizes: [number, number][];           // atividade das sessões de juiz
  repetidas: [number, number][];        // a mesma conferência de novo, sem nada mudado no meio
}
export function relogioPorTarefa(db: Db, agora: number): Map<number, Relogio>;
```

- **Sessões:** SUPERVISORAS são as execuções cujo 1º pedido (`primeiroPedido` + `idDoDespacho`) traz o `ref` ou o `latest` do despacho. Alcançadas: pela tabela `edge`, sem entrar em outra SUPERVISORA e sem `kind = 'fabrica_role'`. Juiz: `role` ou `papel` igual a `judge`. Alcançada cujo 1º registro é mais de 60 s anterior ao início fica de fora inteira.
- **Dois itens com o mesmo `ref`** (regra de `donoDasSessoes`, `tarefas.ts`): vale o de `startedAt` mais novo; empate, o número maior. O outro não leva esse despacho.
- **Janela de um despacho:** do 1º registro de uma SUPERVISORA a partir de `startedAt` ao último registro das sessões até `settledAt`. Sem `settledAt` e item fora de `done`/`canceled`: aberta, até `agora`. Item fechado sem `settledAt`: até o último registro. `inicio` é o da 1ª janela e `fim` o da última; entre janelas nada da sessão conta.
- **Registro:** `ts` de `event` e de `usage`. **Atividade de uma sessão:** registros a até 10 min um do outro, ou uma chamada aberta no meio.
- **Conferência** (só das SUPERVISORAS): `tool_call`/`tool_result` de Bash, Monitor, exec, exec_command ou shell, se o comando casa com a lista `PROVA` de baixo ou durou 60 s ou mais. Comando de fundo: da chamada (Bash ou Monitor, com `PROVA` ou `sleep`) até a mensagem `<task-notification>` que cita o `<tool-use-id>` dela.
- **Ordem de cada trecho:** escrevendo (atividade de alcançada que não é SUPERVISORA nem juiz) → conferindo (conferência ou juiz) → esperando (item em `needs_you` e nenhum registro da SUPERVISORA a até 60 s) → preparando (atividade da SUPERVISORA) → parada. Parada de até 10 min vira preparando.
- **`historico`** (campo opcional de cada item de `meta.orca`): `{ em: string; para: string }[]`, em ordem; cada estado vale até o seguinte. Item em `waiting`: comando de fundo aberto não é conferência nem atividade.
- **Repetida:** por SUPERVISORA, em ordem de início: comando que casa com `CHK`, durou 20 s ou mais, com o mesmo conjunto de trechos casados de um anterior e sem mudança no meio. Mudança: chamada de Edit, Write, MultiEdit, NotebookEdit, Agent, Task ou apply_patch, ou comando que casa com `MUDA`. Resposta que casa com `RODA` não conta.

```ts
const PROVA = /folha\.py\\?"? (fundo|aceite)|cvg loop|(ciclo|folha|fatia|fechar|fecha)[\w-]*\.sh|entrega\.py|vaga\.py|vitest|playwright|npm (run )?(test|build|typecheck|lint|ci)\b|\btsc\b|next build|pytest|bin\/test_|gh (pr checks|run )|statusCheck|db (reset|push|lint)|supabase (start|db)/i;
const CHK = [/playwright test[^|;&>\n]*/g, /vitest(?: run)?[^|;&>\n]*/g, /\bnpm (?:run )?test\b[^|;&>\n]*/g, /npm run typecheck|\btsc\b[^|;&>\n]*/g, /npm run build|next build/g, /npm run lint|eslint[^|;&>\n]*/g, /(?:fechar\d?|fecha[\w-]*|retoma[\w-]*)\.sh[^|;&>\n]*/g, /folha\.py\\?"? aceite[^|;&>\n]*|(?:fatia\d?|ciclo|folha)\.sh\\?"? aceite[^|;&>\n]*/g, /pytest[^|;&>\n]*|bin\/test_\w+\.py/g];
const MUDA = /git (commit|merge|apply|cherry-pick|rebase|switch|checkout|pull|reset|revert)|sed -i|cat >|tee |cp |mv |python3? - <<|perl -|entrega\.py|cvg loop|(ciclo|fatia\d?|folha)\.sh\\?"? (loop|c2|assina|bind)|npm (ci|install)|--update-snapshots/;
const RODA = /FUNDO=RODANDO|AINDA_RODANDO|rode de novo|ESPERANDO VAGA|SEM_VAGA|rc=75/;
```

## Velocidade (a conta roda na linha das respostas prontas, que serve as outras telas)
- Memória por banco (`WeakMap`) do resumo de cada sessão, com chave (sessão, último registro): releia só o que mudou. As chaves saem de uma consulta só; `edge` é lida uma vez.
- Leia o corpo (até 6000 letras) só de comando que pode ser conferência ou que durou 60 s ou mais.
- Meta: 2ª chamada até 100 ms no banco real. Não está nos testes: meça e diga o número.

## Armadilhas
- Não mude o esquema, o adaptador do Orca nem `config/prices.json`; só leitura.
- O que a função devolve não tem caminho, conversa nem comando.

## Context
O teste já está no repositório: `tests/unit/relogio.spec.ts` (R-1 a R-13), com banco inventado montado no próprio teste.

## Goal
Para cada tarefa, o relógio dela dividido em faixas que somam o total, sem contar duas vezes e sem o tempo de outra tarefa.

## Mensagens esperadas na base (não medidas)
- Typecheck: `Cannot find module '../../src/server/relogio'`.
- `relogio.spec.ts`: o arquivo inteiro cai no import; nenhum teste roda.

## Bordas
- entrada: item sem sessão, janela sem registro, banco sem Orca (tests/unit/relogio.spec.ts, R-13, eval_1)
- legado: item sem `historico` (R-9, eval_1)
- colisao: paralelo, sessão de duas tarefas, dois itens no mesmo despacho (R-1, R-5, R-6, R-7, eval_1)
- tempo: parada de exatos 10 min, tarefa aberta, fundo durante waiting, sessão que começou antes (R-3, R-8, R-10, R-4, eval_1)
- falha: registro novo entre duas chamadas e dois bancos com os mesmos ids (R-12, eval_1)
- real: dois bancos SQLite de verdade, com registro novo entre as chamadas (tests/unit/relogio.spec.ts, R-12, eval_1); o banco do dono foi medido à mão e fica fora do repositório

## Success Criteria

```bash
# eval_1: tipos e o teste do relógio; a folha só cria arquivo novo
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/relogio.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "relógio por tarefa com banco inventado: soma, janelas, conferência, parada, espera, repetidas e memória"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
