---
id: T-20261222-derive-leve
title: "O painel deixa de usar um processador inteiro para reler as sessões"
titulo: "Painel mais leve"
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
  - src/server/derive.ts
  - src/server/ingest.ts
creates_paths:
  - tests/unit/derive-leve.spec.ts
  - tests/unit/derive-folga.spec.ts
source_note: "F18a derive-leve"
created: 2026-12-23T03:36:21Z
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
accepted_at: 2026-12-23T04:03:08Z
evidence_refs: []

tests:
  paths:
    - tests/unit/derive-leve.spec.ts
    - tests/unit/derive-folga.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-23T03:37:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0cc19779ea1b7cd385f0cb90a872dcf10d150411d9b1607c29afdd427fd41c3e
accepted_tier: 1
accepted_attempt_id: 47700c4d-1b3f-4433-8c9d-28be31fce96f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0cc19779ea1b7cd385f0cb90a872dcf10d150411d9b1607c29afdd427fd41c3e
acceptance_record_digest: sha256:7ffb6f2410593b1ec1e7fc02bf8563764bd17922b4f4afc7f8eecae4343710a9
---
Papel: worker Fio | especialista-dados-ts; leia a definição dela e atue como tal.

# O painel deixa de usar um processador inteiro para reler as sessões

## Pedido do dono
"na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo" (22/12). O quadro só fica ao vivo se o servidor tiver folga.

## O que foi medido (23/12, cópia do banco real: mais de 1.500 executores e 16 mil resultados de ferramenta)
A função `derive` ocupa a thread de leitura o tempo todo. Uma volta custa cerca de 40 s de CPU, e quase tudo é procurar quem abriu cada executor e cada juiz:
- `proveExecutor` e `proveByLoop` testam expressões regulares em todos os resultados, para cada execução: o custo é execuções × resultados;
- quatro junções `ON tc.ref = tr.ref AND tc.run_id = tr.run_id` usam o índice `event_run` e varrem a sessão inteira a cada linha, em vez do índice `event_ref`;
- uma volta começa logo depois da outra, porque quase sempre há algo novo.

## Behavior
- **B-1** — As ligações não mudam: as mesmas linhas em `edge` (de, para, tipo, origem, prova, inferida), os mesmos nomes, papéis, projetos e julgamentos, na mesma ordem de provas. Nenhuma regra de prova muda [pedido: "quadro kanban ao vivo"]
- **B-2** — Quem procura uma pasta `cvg-wt-*` ou uma folha `T-AAAAMMDD-*` lê só os resultados que citam aquele nome. O nome é o trecho até o primeiro caractere que não é letra, número, `_` ou `-` (a pasta `cvg-wt-T-20261213-x.hNz` entra pelo pedaço antes do ponto). As expressões de hoje continuam decidindo, só que sobre esses poucos. Folha com id fora do formato `T-AAAAMMDD-` continua procurando em todos [pedido: "quadro kanban ao vivo"]
- **B-3** — O mesmo vale para as chamadas de `cvg loop` (`proveByComando`): as datas são lidas uma vez, e só se testam as chamadas cujo comando cita a folha. E o parecer do juiz só se procura em resultados com `CHECK_VERIFY=` [pedido: "quadro kanban ao vivo"]
- **B-4** — As junções entre chamada e resultado usam o índice de `ref`: basta um `+` antes do `run_id` da tabela que a junção traz (`+tc.run_id = tr.run_id` ou `+tr.run_id = tc.run_id`). `READY_RESULTS` e `BASH_CALLS` já estão assim; faltam `CALLER_RESULTS`, `EXECUTOR_RESULTS`, `LOOP_CALLS` e a dos `codex-exec`, perto da linha 704. O tipo da junção (`LEFT JOIN`, `JOIN`) não muda [pedido: "quadro kanban ao vivo"]
- **B-5** — Função exportada em `src/server/ingest.ts`: `esperaDoDerive(duracaoMs, pedida)` devolve o maior entre `pedida` e, se a última volta durou 250 ms ou mais, quatro vezes a duração dela. Assim a thread usa no máximo um quinto do tempo em `derive` [pedido: "quadro kanban ao vivo"]
- **B-6** — `ingestAll` com `deriveEvery` maior que zero espera `esperaDoDerive(duração da última, deriveEvery)` quando só há linhas novas em sessões que já existiam, e `esperaDoDerive(duração da última, 0)` quando há qualquer outra novidade (execução nova, Codex, Fábrica, Orca, configuração ou nascimento). A novidade que esperou fica pendente e deriva sozinha quando a espera passa. As linhas entram no banco na hora, como hoje. Sem `deriveEvery`, nada espera [pedido: "quadro kanban ao vivo"]

## Onde mexer (arquivo e função)
- `src/server/derive.ts`: `deriveExecutors`, `proveExecutor`, `proveByComando`, `deriveJudges`, `proveByLoop`, `proveByCorte` e os SQL `CALLER_RESULTS`, `EXECUTOR_RESULTS`, `LOOP_CALLS` e o dos `codex-exec`. O índice é um `Map` do nome para os resultados, montado uma vez por volta
- `src/server/ingest.ts`: `derivados` guarda também a duração da última volta; `ingestAll`; `esperaDoDerive`

Não crie tabela, coluna nem índice no banco, e não guarde resultado entre voltas: sessão reescrita troca as linhas, e um cache velho ligaria errado.

## Context
Os testes já estão no repositório: `tests/unit/derive-leve.spec.ts`, `tests/unit/derive-folga.spec.ts` e os de ligação que já existiam. Rode-os primeiro. Nenhum total muda.

## Goal
Uma volta custa pelo menos dez vezes menos no caso grande, a thread fica folgada, e nenhuma ligação muda.

## Mensagens esperadas na base (medidas antes do bind)
- DL-1: `ms de CPU de uma volta com 300 executores e 2.000 resultados: expected 6833 to be less than 1000` (o número varia)
- DL-3: `esperaDoDerive existe: expected 'undefined' to be 'function'`
- DL-4: `volta logo depois de uma volta de 300 ms: expected 2 to be 1`
- DL-2 passa na base: é guarda.

## Rótulos
- texto novo: n/a — nada muda na tela

## Bordas
- entrada: pasta com ponto no nome, folha fora do formato, corpo vazio e chamada sem instante seguem como hoje (tests/unit/ligar-executores.spec.ts e tests/unit/ligar-por-comando.spec.ts, eval_1)
- legado: o banco não muda (tests/unit/derive-leve.spec.ts, eval_1)
- colisao: `-c2` não casa com `-c1`, e uma pasta cujo nome começa igual não se mistura (tests/unit/ligar-por-comando.spec.ts, eval_1)
- tempo: volta cara e volta barata (tests/unit/derive-folga.spec.ts, eval_1)
- falha: n/a — erro numa volta desfaz a transação e tenta de novo, como já era
- real: na cópia do banco real, as mesmas ligações, nomes e julgamentos antes e depois (tests/unit/derive-leve.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes da folha e todos os de ligação
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/derive-leve.spec.ts && npm run typecheck && npx vitest run --maxWorkers=3 tests/unit/derive-leve.spec.ts tests/unit/derive-folga.spec.ts tests/unit/derive-espacado.spec.ts tests/unit/ligar-executores.spec.ts tests/unit/ligar-por-comando.spec.ts tests/unit/ligar-por-nascimento.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/juiz-faltando.spec.ts tests/unit/juiz-ledger.spec.ts tests/unit/juiz-por-id.spec.ts tests/unit/juiz-sessao.spec.ts tests/unit/grafo-raiz-juiz.spec.ts tests/unit/ingest.spec.ts tests/unit/watch.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "mesmas ligações, volta barata e folga entre voltas (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
  timeout_minutes: 75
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
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Fio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, os testes

## Open Questions
(none)
