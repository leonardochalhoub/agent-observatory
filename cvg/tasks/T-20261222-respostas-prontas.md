---
id: T-20261222-respostas-prontas
title: "Conta pesada nunca para o painel: a resposta já está pronta"
titulo: "O painel não trava enquanto faz uma conta pesada"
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
  - src/server/runtime.ts
  - src/app/api/caminho/route.ts
  - src/app/api/dashboard/route.ts
  - src/app/api/factories/route.ts
  - src/app/api/finops/route.ts
  - src/app/api/quadro/route.ts
  - src/app/api/runs/route.ts
  - src/app/api/tarefas/route.ts
  - src/app/api/traces/route.ts
creates_paths:
  - src/server/prontas.ts
  - src/server/respostas-worker.ts
  - tests/unit/prontas.spec.ts
  - tests/integration/respostas-prontas.spec.ts
source_note: "F18a respostas-prontas"
created: 2026-12-23T18:00:20Z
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
accepted_at: 2026-12-23T19:13:35Z
evidence_refs: []

tests:
  paths:
    - tests/unit/prontas.spec.ts
    - tests/integration/respostas-prontas.spec.ts
signed_off: true
signed_off_by: supervisor:Beatriz
signed_off_at: 2026-12-23T18:03:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0e52edb3aaf2a62b5e993c36f2147bbf77094abfed6a20903bfa013f8324cf94
accepted_tier: 1
accepted_attempt_id: 6afc5c46-6c8b-4d57-a370-bf4c556e1347
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0e52edb3aaf2a62b5e993c36f2147bbf77094abfed6a20903bfa013f8324cf94
acceptance_record_digest: sha256:51a8c4a1ce0da5f58be066a21c92da72b9cd632d6784db38b6ad4e2407ef9a38
---
Papel: worker Lino | especialista-dados-ts.

# A resposta das telas pesadas já está pronta quando a página pede

## Pedido do dono
"acontece bastante isso no site, já te pedi para resolver" (23/12, 13h26, com a foto da aba Factories: "Dados desatualizados: a busca falhou. Tentando de novo…" e "Não foi possível carregar os dados.") e "esse problema de Dados desatualizados está acontecendo toda hora" (23/12, 14h30). Causa medida em 23/12 no painel real: o Next atende tudo numa linha só, e cada conta grande (1 a 5 s com a máquina cheia) para essa linha. A página desiste, pede de novo, e o pedido abandonado continua na fila. Às 14h28 havia 52 pedidos pendurados e o painel ficou 84 segundos sem responder a ninguém; às 13h31 foram 176.

## Behavior
- **B-1** — As contas das telas pesadas (dashboard, quadro, factories, tarefas, execuções, traces, FinOps e caminho) rodam numa linha à parte, com a própria conexão do banco, uma por vez. Enquanto elas rodam, a linha que atende o site está livre: uma página abre na hora [pedido: "esse problema de Dados desatualizados está acontecendo toda hora"]
- **B-2** — Pedidos iguais ao mesmo tempo fazem uma conta só. Sem mudança no banco, a mesma resposta serve por 10 segundos sem refazer a conta [pedido: "acontece bastante isso no site"]
- **B-3** — Já havendo resposta anterior com menos de 10 minutos, quem pede espera a nova no máximo 1 segundo; passou disso, recebe a anterior, com a hora dela, e as telas são avisadas quando a nova fica pronta e é diferente [pedido: "acontece bastante isso no site"]
- **B-4** — Toda resposta dessas traz o cabeçalho `x-dados-de` com a hora, em ISO, em que a conta começou: a tela nunca passa número velho por novo [pedido: "Dados desatualizados: a busca falhou"]
- **B-5** — Depois do aviso de mudança do banco, quem pede recebe o número novo: a resposta anterior deixa de valer antes de o aviso sair [pedido: "Dados desatualizados: a busca falhou"]
- **B-6** — Se a linha à parte cai, a conta é feita na linha de sempre, e a próxima abre outra linha. Pedido inválido continua respondendo 400 na hora, sem conta e sem o cabeçalho [pedido: "já te pedi para resolver"]

## Onde mexer (arquivo e função)
1. **`src/server/prontas.ts`** (novo, sem importar nada): `VALE_MS = 10_000`, `ESPERA_MS = 1_000`, `VELHA_MS = 10 * 60_000`, `GUARDA = 60`; os tipos `Corpo { status: number; corpo: string }` e `Pronta extends Corpo { em: number; versao: number }` (`em` = hora em que a conta começou; `versao` = quantas mudanças do banco já tinham sido avisadas nessa hora); e `criaProntas(calcula: (url: string) => Promise<Corpo>, avisa: () => void, relogio: () => number = Date.now)`, que devolve `{ mudou(): void; pede(url: string): Promise<Pronta> }`, com `export type Prontas = ReturnType<typeof criaProntas>`.
   - Guarda até `GUARDA` respostas por endereço (a mais antiga de uso sai primeiro) e só as de `status` 200. Uma fila, uma conta por vez.
   - `pede`: a guardada serve sem conta se é da `versao` de agora e tem menos de `VALE_MS`. Senão, entra a conta do endereço: a que já está na fila, a que está rodando **se nenhuma mudança chegou depois que ela começou**, ou uma nova. Quem não tem guardada passa na frente da fila; quem tem vai para o fim.
   - Sem guardada, ou com ela mais velha que `VELHA_MS`, espera a conta até o fim (e recebe o erro dela). Com guardada, espera no máximo `ESPERA_MS`; não chegou (ou falhou), devolve a guardada; quando a nova sair, chama `avisa()` uma vez, só se `corpo` mudou **e** o banco não mudou de novo no meio (aí o aviso dessa mudança já saiu).
   - O relógio de espera é `setTimeout` (limpo quando a conta chega antes). Conta que falha nunca deixa promessa rejeitada sem dono.
2. **`src/server/respostas-worker.ts`** (novo): a linha à parte. Importa o `GET` das oito rotas (`@/app/api/<rota>/route`), monta o mapa `pathname → GET`, abre o banco com `openDb(workerData.dbPath)`, entrega a `aquiMesmo(db)` e, em cada mensagem `{ id, url }`, chama a rota com `new Request(url)` e devolve `{ id, status, corpo }` por `parentPort.postMessage`. Rota que lança: devolve `status` 500.
3. **`src/server/runtime.ts`**:
   - `Runtime` ganha `prontas?: Prontas`. Em `runtime()`, no servidor de verdade: `criaProntas(<a linha>, () => <avisar todas as telas, com lista vazia>)`. No `worker.on("message")` do vigia, chame `prontas.mudou()` **antes** de repassar o aviso.
   - A linha: um `Worker` criado na primeira conta com `new Worker(new URL("./respostas-worker.ts", import.meta.url), { workerData: { dbPath } })` (essa forma literal é a que o Next empacota, como a do `ingest-worker.ts`), com `unref()`. Uma conta por mensagem, casada pelo `id`; se a linha sai no meio, a conta falha e a próxima cria outra.
   - `export function aquiMesmo(db: Db): void`: dentro da linha à parte, guarda `{ db, listeners: new Set() }` no `store`, sem `prontas` e sem vigia. Sem isso a linha abriria outro vigia e se chamaria em círculo.
   - `reply(make, pesada?: Request)`: sem `pesada`, ou sem `prontas`, igual a hoje. Com os dois, `prontas.pede(pesada.url)` vira a resposta (`content-type: application/json` e `x-dados-de`); se `pede` falhar, a conta é feita ali mesmo, como hoje. O corpo de hoje do `reply` vira uma função interna.
4. **Oito rotas** em `src/app/api/{caminho,dashboard,factories,finops,quadro,runs,tarefas,traces}/route.ts`: `reply(...)` recebe `request` como segundo argumento (em `runs`, nos dois `reply`; em `tarefas`, `GET` passa a receber `request`, se ainda não recebe). A validação continua antes do `reply`. Nenhuma conta muda.

## Armadilhas
- A foto das operações da FinOps (`daFoto`) mora na memória da linha que fez a conta: por isso a rota `finops` inteira, com `more=operacoes`, vai para a linha à parte.
- As outras rotas (spans, árvore, entrada e saída, ingestão, proveniência, `/api/stream`) ficam como estão.
- `prontas.mudou()` depois do aviso é defeito: a tela pediria na hora e receberia a resposta antiga como se valesse.
- Os testes de unidade que trocam `@/server/runtime` por um `reply(make)` próprio continuam valendo: o segundo argumento é opcional.
- Não mexa em `src/components/data.ts` nem nos testes: outra folha cuida do lado da página, que já lê `x-dados-de`.

## Context
Os testes já estão no repositório: `tests/unit/prontas.spec.ts` (RP-1 a RP-10) e `tests/integration/respostas-prontas.spec.ts` (RI-1 a RI-5, com o servidor de verdade e 300 conversas fictícias).

## Goal
Nenhuma conta grande para mais o painel: a página pede, recebe a última resposta pronta em até 1 segundo, sabe de que hora ela é, e é avisada quando a nova sai.

## Mensagens esperadas na base (medidas em 23/12)
- Typecheck: `Cannot find module '../../src/server/prontas'` e, por consequência, quatro `implicitly has an 'any' type` no mesmo arquivo de teste.
- `prontas.spec.ts`: o arquivo inteiro cai com `Cannot find module '../../src/server/prontas'`; nenhum dos dez testes chega a rodar.
- RI-1: `/api/dashboard?periodo=semana: x-dados-de = undefined`.
- RI-2: `a primeira diz a hora: expected undefined to be truthy`.
- RI-3: `contas que terminaram antes de a página abrir: expected 24 to be less than 12`: hoje a página só abre depois das 24 contas.
- RI-4 e RI-5 já passam na base. São guardas: o número novo depois do aviso (RI-4) e o 400 na hora (RI-5) não podem se perder com a sua mudança.

## Bordas
- entrada: período, limite ou alvo inválido continuam 400, sem conta (tests/integration/respostas-prontas.spec.ts, RI-5, eval_2)
- legado: as rotas respondem o mesmo corpo de hoje (tests/integration/finops-operacoes.spec.ts e tests/unit/quadro.spec.ts, eval_2 e eval_1)
- colisao: pedidos iguais juntos, banco mudando sem parar, 24 contas na fila (tests/unit/prontas.spec.ts, eval_1, e RI-3, eval_2)
- tempo: 10 s de validade, 1 s de espera e 10 minutos de idade, com o relógio do teste (tests/unit/prontas.spec.ts, eval_1)
- falha: a linha à parte cai com e sem resposta anterior; resposta 400 ou 500 não fica guardada (tests/unit/prontas.spec.ts, RP-9 e RP-10, eval_1)
- real: 300 conversas ingeridas pelo servidor de verdade, com aviso de mudança (tests/integration/respostas-prontas.spec.ts, RI-3 e RI-4, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, a fila das respostas prontas e as rotas com o runtime trocado
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/prontas.spec.ts tests/unit/quadro.spec.ts tests/unit/dashboard.spec.ts tests/unit/factories.spec.ts tests/unit/finops-leve.spec.ts tests/unit/runs-pagina.spec.ts tests/unit/caminho-dados.spec.ts
}
# eval_2: o servidor de verdade: a hora dos números, a conta que não se repete, a página livre e o aviso de mudança
eval_2() { cd "$(git rev-parse --show-toplevel)" && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; npx vitest run tests/integration/respostas-prontas.spec.ts tests/integration/finops-operacoes.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a fila das respostas prontas, com relógio de teste, e as rotas com o runtime trocado (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-6]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "o servidor de verdade: hora dos números, conta que não se repete, página livre com 24 contas na fila e número novo depois do aviso (integração)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 150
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
eval_2
```

## Papéis
- supervisor: Beatriz | agentspec:architect:genai-architect
- worker: Lino | especialista-dados-ts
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
