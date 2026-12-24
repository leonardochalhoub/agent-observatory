---
id: T-20261222-listas-na-linha-c2
title: "Abrir uma lista do FinOps não trava mais o site"
titulo: "Listas do FinOps na linha à parte"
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
  - src/app/api/finops/tarefas/route.ts
  - src/server/respostas-worker.ts
  - src/server/metrics.ts
creates_paths: []
source_note: "F18a listas-na-linha"
created: 2026-12-24T18:41:40Z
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
accepted_at: 2026-12-24T19:06:13Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Celina
signed_off_at: 2026-12-24T18:55:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:be0da3411f8e116d95e08f9db7fe3c0757487d9ae848bbaa2ec5b9f9c350e8b4
accepted_tier: 1
accepted_attempt_id: 6714835c-3292-4933-957f-aa7662209826
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:be0da3411f8e116d95e08f9db7fe3c0757487d9ae848bbaa2ec5b9f9c350e8b4
acceptance_record_digest: sha256:c951a2b3f8793743ec2b71e8edc3e3fbbad5609856f94a22b10b2d9645178142
---
Papel: worker Bia | especialista-dados-ts.

# FinOps: a lista de cada número abre do cartão guardado, sem refazer a conta (listas-na-linha)

## Pedido do dono

"No FinOps, o dono escolhe o período e a factory e vê quanto tempo leva uma tarefa, quanto custa, onde o dinheiro se concentra e o que está aberto há tempo demais; e abre a lista por trás de cada número."

## Behavior
- **B-1** — Uma lista de período que o cartão já calculou sai do guardado, sem ler o banco, e é igual à conta de `listaDoBloco` nas oito medidas (tempo, custo, top10, sem-registro, abertas, supervisor, worker, sub-worker) [pedido: "abre a lista por trás de cada número"].
- **B-2** — `/api/finops/tarefas` sai pela linha à parte: 200 com `x-dados-de`, e uma rota leve responde em até 1 s enquanto a lista é calculada. Hoje a conta roda no processo do servidor e trava o site por até 8 s [pedido: "abre a lista por trás de cada número"].
- **B-3** — Sem nada guardado para o período, a lista é a conta de sempre e não guarda. Um período diferente do guardado lê o banco e dá a lista dele; com factory, sai só a factory pedida. Um banco nunca usa o guardado de outro [pedido: "o dono escolhe o período e a factory"].
- **B-4** — O cartão guarda até 4 períodos por banco; o quinto expulsa o mais antigo, que volta a ler o banco [pedido: "o dono escolhe o período e a factory"].
- **B-5** — Um cartão novo troca o guardado do período: tarefa concluída depois entra na lista seguinte. Sem cartão novo, a lista segue a do cartão guardado [pedido: "vê quanto tempo leva uma tarefa"].
- **B-6** — A idade das abertas conta até a hora do pedido, não a hora do cartão [pedido: "o que está aberto há tempo demais"].

## Decisões
- **Chave do período**: `from` e `to` do `range` que `periodRange` devolve, em milissegundos. `mes` e `intervalo` com as datas do mês dão a mesma chave, de propósito: é o que o cartão e a lista pedem.
- **Chave do banco**: a guarda é um `WeakMap` por objeto de banco. A suíte unitária abre um banco novo por teste, no mesmo processo; com a chave só pelo período, a lista de um teste leria o cartão de outro. Em produção há um banco por processo, então nada muda.
- **Idade**: `idadeDias` depende da hora do pedido. A chave não leva a hora (nunca acertaria). Cada item de `porTarefa` guarda `criada` (ms, ou NaN), e a lista guardada recalcula a idade com `q.now`.
- **Frescor**: a lista é tão nova quanto o último cartão que a linha calculou para aquele período. A tela pede o cartão a cada mudança, então a lista acompanha. Cartão e lista usam o mesmo guardado, então batem entre si.

## Onde mexer (arquivo e função)
Três arquivos de produto:
1. `src/app/api/finops/tarefas/route.ts`: `GET` importa `listaGuardada` (sai `listaDoBloco`) e passa a Request: `return reply((db) => listaGuardada(db, params, medida), request);`. Validação e 400 ficam como estão.
2. `src/server/respostas-worker.ts`: `import { GET as finopsTarefas } from "@/app/api/finops/tarefas/route";` logo depois do import de `finops`; em `ROTAS`, `["/api/finops/tarefas", finopsTarefas],` logo depois de `["/api/finops", finops],`.
3. `src/server/metrics.ts`:
   - `dadosDoBloco`: cada item de `porTarefa` ganha `criada` (`Date.parse(t.criadaEm ?? "")`). O `idadeDias` do item passa a ser `idadeEm(criada, q.now)`, com `idadeEm` privada: `Number.isNaN(criada) ? null : Math.floor((agora.getTime() - criada) / 86_400_000)`. Mesma conta de hoje.
   - Guarda privada: `const CARTOES = new WeakMap<Db, Map<string, DadosDoBloco>>()`, chave `` `${range.from.getTime()}-${range.to.getTime()}` ``, até `PERIODOS_GUARDADOS = 4`. `guardaCartao(db, d)` (privada) apaga e põe a chave (a mais nova fica no fim) e tira a mais antiga quando passa de 4.
   - `blocoDasTarefas(db, q)`: `const d = dadosDoBloco(db, q); guardaCartao(db, d);`, o resto igual.
   - Função nova, exportada, com esta assinatura exata:
     `export function listaGuardada(db: Db, q: ConsultaDoBloco, medida: string): { medida: MedidaDoBloco; linhas: LinhaDoBloco[] } | null`
     Passos: medida fora de `MEDIDAS` devolve `null` sem ler nada; a chave vem de `periodRange(q.period, q.now, q.from && q.to ? { from: q.from, to: q.to } : undefined)`; com o cartão guardado, devolve `linhasDoBloco` sobre uma cópia de `d` com `idadeDias` recalculada com `q.now` e `q.factory`, sem tocar no banco; sem o cartão, devolve `listaDoBloco(db, q, medida)` e não guarda.
   - `listaDoBloco` fica como está. Os testes de finops-tarefas e de finops-leve não mudam.

## Armadilhas
1. Sem cartão guardado, a lista não pode guardar a conta: LN-5 prova que o segundo pedido lê o banco de novo.
2. A idade das abertas não pode vir do cartão: LN-7 pede às 26/12 e espera 16 dias, onde o cartão de 24/12 diria 14.
3. LN-1 troca `prepare` do próprio objeto de banco. Por a guarda ser por banco, trocar o objeto faria o teste falhar por outro motivo.
4. `listaDoBloco` e `listaGuardada` têm de dar a mesma lista para o mesmo período: LN-1 e LN-7 comparam as duas.
5. Pausa de mais de 10 min separa os registros em trechos de zero minuto, e a tarefa fica sem tempo. Por isso a cena de LN-3 grava de 10 em 10 min.
6. Os testes novos usam `(metrics as any)`, como finops-tarefas. Na base, `listaGuardada` não existe, e é esse o erro previsto.
7. Aberto, a confirmar no build: a guarda é do processo. A linha (`respostas-worker.ts`) importa as duas rotas no mesmo módulo, então o cartão e a lista compartilham a guarda. Next empacota cada rota à parte (`runtime.ts` avisa disso), e se a lista cair na linha sem o cartão do mesmo processo, ela faz a conta de sempre e continua certa, só mais lenta. Confirmar com o tempo de `/api/finops/tarefas` depois de `/api/finops?period=mes` no build.

## Contexto
- O defeito: `/api/finops/tarefas` leva 8 s e trava o site. Causa 1: `reply((db) => listaDoBloco(db, params, medida))` na rota, sem a Request, então a conta roda no processo do servidor e não na linha à parte. Causa 2: `listaDoBloco` refaz `dadosDoBloco` do zero, que o cartão `/api/finops` já fez. A rota também não está em `ROTAS` de `respostas-worker.ts`.
- `reply` com Request (`runtime.ts`) usa a resposta pronta da linha e põe `x-dados-de`. A rota `/api/finops` já faz isso (`src/app/api/finops/route.ts`, `reply(..., request)`).
- Cena dos testes (inventada): Loja Aurora (`loja-aurora-site`) e Padaria (`padaria-site`), dezembro, agora = 24/12 12:00 de SP. Tarefas 561 a 564 (padaria), 701 (tempo 30 min, custo 16 800 000), 702 (concluída sem registro), 703 (aberta desde 10/12 09:00, 14 dias), 704 só em LN-3 (20 min, 23/12).
- Os números esperados estão nos comentários dos testes, com a conta. As listas reais foram conferidas numa cópia (ver Testes).

## Testes (o que cada arquivo prova)
Unitário, `tests/unit/listas-na-linha.spec.ts`:
- LN-1 (B-1): depois de `blocoDasTarefas(db, mes)`, cada uma das oito medidas, pedida por `intervalo` com as datas do mês, é igual a `listaDoBloco` e sai sem nenhuma leitura do banco (`db.raw.prepare` lança). Contagens: tempo 5, custo 5, top10 5, sem-registro 1, abertas 1, supervisor 5, worker 1, sub-worker 1.
- LN-2 (B-3): `intervalo` de 23 a 24/12 não usa o guardado: lê o banco (conta de leituras) e dá a lista dele (vazia, nada concluído nesses dias). Com `factory: "padaria"`: `[564, 40] [563, 30] [562, 20] [561, 10]`, sem a 701.
- LN-3 (B-5): tempo de mês = `[564,40] [563,30] [701,30] [562,20] [561,10]`. Tarefa 704 concluída depois: sem cartão novo, a lista não muda; com o cartão novo, `[564,40] [563,30] [701,30] [562,20] [704,20] [561,10]` (empate de 20 min: 562 antes de 704).
- LN-5 (B-3): sem cartão, a lista é a conta e cada pedido lê o banco de novo. Com cartão no banco A, o banco B (mesmo período) dá lista vazia e lê o banco.
- LN-6 (B-4): cinco cartões de dois dias (01/12 a 10/12). Os quatro mais novos não leem o banco; o 01/12 a 02/12 foi expulso e lê.
- LN-7 (B-6): com cartão de 24/12, abertas com `now` de 26/12 12:00 dão `idadeDias` 16 (10/12 09:00 a 26/12 12:00 = 16 dias e 3 h); com `now` de 24/12, dá 14 (14 dias e 3 h).

Integração, `tests/integration/listas-na-linha.spec.ts`:
- LN-4 (B-2): com 300 sessões fictícias (molde de `respostas-prontas.spec.ts`), a lista de `tempo` sai em 200 com `x-dados-de` (hora válida), e a rota leve (`medida=nada`, 400, antes de qualquer conta) responde em até 1 s com a lista em andamento.

Nota: LN-5, LN-6 e LN-7 não estavam na lista pedida; entram porque cobrem B-3, B-4 e B-6 do contrato.

Conferido numa cópia de `origin/painel-v1` fora do repositório, só o unitário (`timeout 120 nice -n 10 npx vitest run ... --maxWorkers=2`): na base, os seis testes falham com `listaGuardada is not a function`. Com o desenho acima aplicado na cópia, os seis passam, e `finops-tarefas` (12), `finops-leve` (9), `static` (1) e `desempenho-rota` (4) continuam passando. Não rodados: typecheck, build e a integração (LN-4 e os demais de eval_2).

## Ciclo anterior

- causa: um teste antigo mede tempo de resposta e caiu com a máquina carregada
- correcao: o caso de tempo sai do eval da folha e fica para a rodada inteira
- skill: eval de folha não carrega caso que mede tempo de parede

## Goal
Abrir uma lista de um período que o cartão já calculou sai do guardado, em vez de refazer a conta; a rota responde pela linha à parte com `x-dados-de`; cada número tem a mesma lista de antes.

## Rótulos
- Nenhum rótulo novo. A lista e a rota usam os textos que já existem.

## Bordas
- entrada: medida que não existe devolve 400 (tests/integration/finops-tarefas.spec.ts, IT-2)
- legado: sem cartão guardado no processo, a lista é a conta de sempre e não guarda (tests/unit/listas-na-linha.spec.ts, LN-5)
- colisao: outro período ou outro banco não usa o guardado (tests/unit/listas-na-linha.spec.ts, LN-2 e LN-5)
- tempo: a idade das abertas sai na hora do pedido, não na do cartão (tests/unit/listas-na-linha.spec.ts, LN-7)
- falha: n/a — a queda da linha e a volta à conta no processo são do contrato respostas-prontas (runtime.ts), que esta folha não muda
- real: n/a — nenhum dado real: a cena usa "Loja Aurora", "Padaria" e pastas de mentira

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 npm run typecheck &&
    timeout 120 nice -n 10 npx vitest run tests/unit/listas-na-linha.spec.ts --maxWorkers=2 &&
    timeout 120 nice -n 10 npx vitest run tests/unit/finops-tarefas.spec.ts --maxWorkers=2 &&
    timeout 120 nice -n 10 npx vitest run tests/unit/finops-leve.spec.ts --maxWorkers=2 -t 'FLE-[13-9]' &&
    timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    npm run build &&
    timeout 300 npx vitest run tests/integration/listas-na-linha.spec.ts --maxWorkers=1 &&
    timeout 300 npx vitest run tests/integration/finops-tarefas.spec.ts --maxWorkers=1 &&
    timeout 300 npx vitest run tests/integration/respostas-prontas.spec.ts --maxWorkers=1; } 2>&1 | tail -40
}
```

Cada arquivo roda sozinho, de propósito: com vários arquivos no mesmo comando, um arquivo que não existe pode passar sem ser visto.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, e os unitários da lista guardada, do cartão, do FinOps leve e a varredura estática; LN-1 a LN-3 e LN-5 a LN-7 provam B-1, B-3 a B-6"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 240
  - id: eval_2
    description: "o servidor compilado: a lista sai pela linha com x-dados-de e a rota leve responde em até 1 s (LN-4); respostas-prontas e finops-tarefas continuam verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 900

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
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
- supervisor: Celina | agentspec:architect:genai-architect
- worker: Bia | especialista-dados-ts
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
