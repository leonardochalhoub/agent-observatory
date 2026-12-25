---
id: T-20261222-tokenomics-horas-c2
title: "Tokenomics: a conta das horas hora a hora e datas à escolha na cena e no quadro"
titulo: "Tokenomics: horas por hora e datas à escolha"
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
  - src/i18n/principal.json
  - src/components/Quadro.tsx
  - src/app/api/tokenomics/route.ts
  - src/server/tokenomics.ts
  - src/lib/tokenomics.ts
  - src/server/factories.ts
  - src/app/api/factories/route.ts
  - src/server/quadro.ts
  - src/app/api/quadro/route.ts
creates_paths: []
source_note: "F18a tokenomics-horas"
created: 2026-12-24T23:04:42Z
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
accepted_at: 2026-12-24T23:46:08Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Íris
signed_off_at: 2026-12-24T23:32:27Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b716b384ffaff0f0ff0de0d205637b4d0df88ace2716dc64bc96918898f8db90
accepted_tier: 1
accepted_attempt_id: bb76e98e-5840-430d-9bbd-6bbfc6ae2e84
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b716b384ffaff0f0ff0de0d205637b4d0df88ace2716dc64bc96918898f8db90
acceptance_record_digest: sha256:be7a600b80e9ae9b8337e6adf62ffbaa7d8267fd9f1145881c0e5d843a04eb60
---
Papel: worker Bento | especialista-dados-ts; leia a definição dela e atue como tal.

# Tokenomics, folha 1: a conta das horas hora a hora, e as datas à escolha na cena e no quadro

## Pedido do dono
"aqui está a quantidade de minutos e o período em date time para você comparar número de horas." (24/12, 18h26) e "essa parte foca numa média de dias calmos. Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos." (24/12, 18h26). "aqui eu quero o quadro kanban atualizado como no dashboard." (24/12, 18h26). "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo" (24/12, 18h26). "você falou na tarefa do tokenomics que destas milhares de horas apenas 400~ eram dos agentes. Se isso é verdade, o dashboard está levando ao erro." (24/12, 19h33).

Fonte: Task-Spec `SPEC_F91_TOKENOMICS_TEMPO.md` v3 (fora do repositório), R-7 a R-10, R-12, R-15, anexo A, B e C. Esta folha é só dados: a tela (`tokenomics-filtros`, `tokenomics-24h`) vem depois. Números de referência do banco do dono ficam fora dos testes; os testes usam dados inventados (Loja Aurora) e contas escritas ao lado de cada número.

## Behavior
- **B-1** — Uma pausa entre dois instantes vizinhos de uma execução conta como hora trabalhando quando tem até 10 min, ou quando está inteira (folga de 1 s) dentro de uma janela de comando: de um `tool_call` ao primeiro `tool_result` com o mesmo `ref`, na mesma execução, com mais de 10 min. Uma pausa de mais de 10 min coberta por alguma janela `AskUserQuestion` ou `ScheduleWakeup` não conta (até 10 min conta sempre, como o script que mediu). Comando sem resposta não gera janela. [pedido: "Dias como os dessa semana estão sendo 24h factories rodando. você tem os logs todos."] Prova: TK-J1 a TK-J7 (eval_1).
- **B-2** — `minutosPorHora(intervalos)` devolve, por dia de São Paulo, uma lista de 24 inteiros com os minutos de agente de cada hora. O intervalo que cruza a hora ou a meia-noite é repartido. Dia sem trabalho não sai; sem intervalo, `{}`. [pedido: "aqui está a quantidade de minutos e o período em date time para você comparar número de horas."] Prova: TK-D1 a TK-D3 (eval_1).
- **B-3** — `horasAbertasPorDia(inicioMs, fimMs)` corta a execução na meia-noite de São Paulo e devolve horas por dia; `horasQuePassaram(inicioMs, fimMs, agoraMs)` devolve as horas do período a partir de 12/12 (ou do início, se for depois) até o agora ou o fim, nunca negativo. [pedido: "essa parte foca numa média de dias calmos."] Prova: TK-D4 a TK-D7 (eval_1).
- **B-4** — `/api/factories` aceita `periodo=intervalo&from=aaaa-mm-dd&to=aaaa-mm-dd`, com os dias de São Paulo incluídos nas duas pontas, como `/api/finops`. `periodo.chave` é `intervalo` e `periodo.rotulo` é o rótulo de `periodRange`. Sem `from` ou `to`, data que não existe ou `from` depois de `to`: 400. Sem comparação com o período anterior. [pedido: "Adicione nesta página os mesmos filtros que temos nas demais"] Prova: TK-R5, TK-R7 e TK-R8 (eval_1).
- **B-5** — `/api/quadro` aceita o mesmo intervalo, com as mesmas regras de B-4. `periodo=ano` e `periodo=intervalo` sem datas continuam 400. Os quatro períodos de hoje respondem como antes. [pedido: "aqui eu quero o quadro kanban atualizado como no dashboard."] Prova: TK-R6, TK-R7, TK-R8 e TK-R9 (eval_1).
- **B-6** — A resposta de `/api/tokenomics` ganha `horasDoDia: { [factory]: { [dia]: number[24] } }` (sem a linha "todas"; a soma é feita no navegador), `horasAbertas` em cada linha de `dias` e `janela.horasPassadas`. Os totais de horas de agente da rota passam a usar a regra de B-1. A rota sem parâmetro não muda. [pedido: "destas milhares de horas apenas 400~ eram dos agentes"] Prova: TK-I1 a TK-I3 (eval_2).

## Onde mexer (arquivo e função)
1. `src/server/tokenomics.ts`:
   - Função nova exportada `contaIntervalos(instantesMs: number[], janelas: { de: number; ate: number; ferramenta: string }[], pausaMs = 600_000): Intervalo[]`. Só entram janelas com mais de 10 min. Usa a folga de 1 s. A regra de B-1 fica aqui; `intervalosDeAgente` continua igual, porque TK-H1 a TK-H3 dependem dela.
   - `intervalosDasExecucoes(db)` passa a ler, numa consulta só com `json_each`, as janelas de comando (`event` com `name` e `ref`, de `tool_call` a `tool_result`) e chama `contaIntervalos`. Sem a janela, o comportamento é o de hoje.
   - Função nova `minutosPorHora`, `horasAbertasPorDia` e `horasQuePassaram`, exportadas (assinaturas nos testes).
   - `montaContas`: `horasDoDia` a partir de `celulas` (sem a linha "todas"), `horasAbertas` em cada linha de `dias` (a partir de `started_at` e `ended_at` de `run`, só execuções com uso, como `clippedRuns` de `metrics.ts`, sem importar o arquivo), e `janela.horasPassadas`.
2. `src/lib/tokenomics.ts`: só os tipos novos (`horasDoDia`, `horasAbertas`, `horasPassadas`). Nenhuma função de cálculo muda aqui.
3. `src/server/factories.ts`: `factories(db, periodo: Periodo | "intervalo", agora, declaracao = lerDeclaracao(), custom?: { from: string; to: string })`, repassando `custom` a `periodRange`. `Resposta.periodo.chave` aceita `intervalo`. `PERIODOS` de `src/lib/period.ts` não muda.
4. `src/app/api/factories/route.ts`: aceita `intervalo`, valida `from` e `to` (formato, data existente, `from` não depois de `to`), e devolve 400 pelo `badRequest()` de `runtime.ts`.
5. `src/server/quadro.ts`: `quadro(db, periodo: Periodo | "intervalo", agora, custom?)`. Em intervalo, `trechoAnterior` não entra: o campo de comparação fica `null` (como na primeira tarefa mais nova que o trecho).
6. `src/app/api/quadro/route.ts`: mesma validação de B-4; sem `periodo`, continua semana.

7. `src/components/Quadro.tsx`: só o registro de períodos (`Record<Periodo, Chave>`, linha 41) ganha a chave `intervalo`, para o `typecheck` passar com o tipo novo com o texto "no período", que entra em `src/i18n/principal.json` como `"no período": ["en el período", "in the period"]`. Nada mais nele.
8. `src/app/api/tokenomics/route.ts`: troca `new Date()` por `now()` de `runtime.ts`, para `OBS_NOW` valer (TK-I3).

## Não mexer (arquivo a arquivo)
- `src/server/metrics.ts` (aqui `clippedRuns` só serve de referência; copie a regra, não importe nada novo)
- `src/server/dashboard.ts`, `src/lib/period.ts`, `src/server/runtime.ts`, `src/server/db.ts`
- `src/app/api/finops/route.ts`, `src/server/desempenho.ts`
- `src/app/tokenomics/page.tsx`, `src/components/tokenomics/filtro.ts`, `src/components/tokenomics/cena.tsx`, `src/components/tokenomics/saiu.tsx`, `src/components/tokenomics/dia.tsx`, `src/components/tokenomics.css`, `src/components/quadro.css`, `src/components/Dashboard.tsx`
- `src/i18n/tokenomics.json`, `src/i18n/casca.json`
- `tests/unit/tokenomics-horas.spec.ts` (TK-H1 a TK-H3 precisam ficar verdes sem mudança)
- `factories.yaml`, `config/observatory.json`, `config/tokenomics.json`

## Armadilhas
- `agora` e `now` vêm de fora. Não chame `Date.now()` nas funções novas; a rota usa `now()` de `runtime.ts`, e os testes fixam a hora.
- Hora de São Paulo, não da máquina: 24/12 às 18h é 21:00Z. Dia = `diaBR` de `tokenomics.ts`.
- O intervalo do `factories` e do `quadro` é de dias inteiros: `to` entra inteiro (`periodRange` soma um dia).
- Cada janela de comando depende de um `tool_call` e de um `tool_result` com o mesmo `ref` na mesma execução. Janela sem resposta não entra (B-1), e o painel nunca grava zero no lugar de falta.
- Em `intervalosDasExecucoes`, a leitura das janelas é uma consulta só: 128 mil chamadas na cópia do dono. Não faça uma consulta por execução.
- `OBS_NOW` é o relógio do teste de integração; sem ele, TK-I3 não é estável. O tempo de resposta (R-15) é medido fora do eval, na cópia do banco.
- `npm run build` antes de qualquer teste de integração; sem ele, o erro é "servidor não subiu".

## Context
Testes novos (em `~/.local/state/obs-293/horas/`, copiados para o repositório só na hora do teste):
- `unit/tokenomics-janelas.spec.ts` (TK-J1 a TK-J7): regra de B-1.
- `unit/tokenomics-dia.spec.ts` (TK-D1 a TK-D7): minutos por hora, horas abertas e horas que passaram.
- `unit/tokenomics-datas.spec.ts` (TK-R5 a TK-R9): rotas de factories e quadro com intervalo.
- `integration/tokenomics-horas-rota.spec.ts` (TK-I1 a TK-I3): `/api/tokenomics` e o tempo de resposta.

Testes antigos: `testes.patch` sai vazio. Nenhum teste antigo precisa mudar pelo que este contrato pede: `quadro.spec.ts` (`intervalo` sem datas segue 400) e `tokenomics-horas.spec.ts` (TK-H1 a TK-H3 usam funções que não mudam). Quem confere o resto é a rodada completa de `tokenomics.spec.ts`, `tokenomics-aquecimento.spec.ts` e `desempenho-na-hora.spec.ts`: se algum número mudar por causa de janela de comando, vai para `testes.patch` com a conta ao lado.

Vermelho na base (rodado em 24/12, só os unitários novos):
- TK-R5: `expected 400 to be 200`; TK-R6: `expected 400 to be 200`.
- TK-D1 a TK-D3: `minutosPorHora is not a function`; TK-D4: `horasAbertasPorDia is not a function`; TK-D5 a TK-D7: `horasQuePassaram is not a function`.
- TK-J1 a TK-J7: `contaIntervalos is not a function`.
- TK-R7, TK-R8 e TK-R9 passam na base por serem guarda (400 e os quatro períodos já funcionam).

## Ciclo anterior

- causa: contrato nao liberava Quadro.tsx, rota tokenomics e tabela de idioma; um teste somava 1 min a mais
- correcao: tres arquivos liberados e dois testes corrigidos, provados com o codigo do worker
- skill: factory-licoes

## Goal
A conta das horas do painel diz o que o agente trabalhou, hora a hora e por factory, e as rotas da cena e do quadro aceitam o mesmo intervalo que as outras abas.

## Mensagens esperadas na base
Ver a seção Context: as falhas estão listadas com a mensagem que aparece no vitest.

## Bordas
- entrada: execução sem `tool_call` nem `tool_result` (tests/unit/tokenomics-janelas.spec.ts, eval_1)
- legado: execução antiga sem janelas, com só instantes de mensagens (tests/unit/tokenomics-horas.spec.ts, eval_1)
- colisao: duas janelas que se cobrem, uma Bash e uma AskUserQuestion, sobre a mesma pausa (tests/unit/tokenomics-janelas.spec.ts, eval_1)
- tempo: pausa de 10 min exatos e de 10 min e 1 s; comando de 25 min; pergunta de 3 h; meia-noite de São Paulo (tests/unit/tokenomics-janelas.spec.ts e tests/unit/tokenomics-dia.spec.ts, eval_1)
- falha: `from` depois de `to`, mês 13, `to` faltando e `periodo=ano` (tests/unit/tokenomics-datas.spec.ts, eval_1)
- real: a rota compilada com `OBS_NOW` fixo, com um comando de 25 min e uma pergunta de 3 h (tests/integration/tokenomics-horas-rota.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: tipos, a conta das horas, as datas nas rotas e as suítes antigas que a conta toca (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 120 npx vitest run tests/unit/tokenomics-janelas.spec.ts tests/unit/tokenomics-dia.spec.ts tests/unit/tokenomics-datas.spec.ts tests/unit/tokenomics-horas.spec.ts tests/unit/quadro.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: servidor compilado e a rota de integração com OBS_NOW fixo
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run build 2>&1 | tail -40 && timeout 300 npx vitest run tests/integration/tokenomics-horas-rota.spec.ts tests/integration/tokenomics-rota.spec.ts tests/integration/respostas-prontas.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, minutos por hora, horas abertas e que passaram, janelas de comando e as rotas de factories e quadro com intervalo (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a rota /api/tokenomics compilada: 25 min contam, a pergunta de 3 h não, horasDoDia tem 24 horas, horasPassadas é 306"
    runnable: bash
    check_type: deterministic
    verifies: [B-6]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
  required_tools: [git, bash, node]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Íris | agentspec:architect:genai-architect
- worker: Bento | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
