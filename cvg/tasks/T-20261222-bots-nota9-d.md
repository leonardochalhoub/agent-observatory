---
id: T-20261222-bots-nota9-d
title: "Aba Bots, nota 9 (parte 3): custo sem ruído, Cancelada com Ver mais, ordem das situações e linhas que não quebram"
titulo: "Aba Bots: custo, situações e linhas curtas"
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
  - src/components/format.ts
  - src/components/BotGaveta.tsx
  - src/components/bots.css
  - tests/unit/bots-nota9.spec.ts
  - tests/e2e/bots-nota9.spec.ts
creates_paths: []
source_note: "F18a bots-nota9-d"
created: 2026-12-26T16:00:00Z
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
accepted: true
evidence_refs: []

tests:
  paths:
    - tests/unit/bots-nota9.spec.ts
    - tests/e2e/bots-nota9.spec.ts
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T14:17:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ed4941e2802db9e39022cb79efb2ea21e931577547857409e641905c844cbd8c
accepted_by: leochalhoub
accepted_at: 2026-12-26T15:07:12Z
accepted_tier: 1
accepted_attempt_id: c865edeb-75d4-4188-bbe0-7a6cdf0f2dd3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ed4941e2802db9e39022cb79efb2ea21e931577547857409e641905c844cbd8c
acceptance_record_digest: sha256:d2470b5ed52535fd1eacc6b185b275f3e5565781aa3ec1d982a336e83da52495
---
Papel: worker Caio | especialista-telas; leia a definição dele e atue como tal.

# Aba Bots, nota 9 (parte 3): custo sem ruído, Cancelada com Ver mais, ordem das situações e linhas que não quebram

## Pedido do dono
Terceira folha curta da tarefa 345, depois da segunda (T-20261222-bots-nota9-b, já no painel-v1). O Designer deu 7,5; com estes três itens a gaveta passa de 9. Itens:
1. DEFEITO: custo das sessões sai com 20 casas (≈ US$ 0,00945823000000000000). Causa vista: casasDaLista em src/components/format.ts usa toFixed(20), que expõe o ruído binário. Use toExponential(1).
2. Cancelada mostra 10 e Ver mais, como Concluída.
3. Ordem das situações: Em andamento, Esperando, Planejada, Concluída, Cancelada (as outras, se houver, depois).
De carona: em Por modelo, Tokens N fica numa linha só (white-space nowrap) sem rolar de lado a 390; a data da sessão não quebra no meio; o rótulo Custo ≈ US$ do alto vira Custo, só se não mudar outras telas, senão fica como está.
Teste de tela que trava o texto do custo da sessão numa linha. Ajuste os testes antigos afetados; espere o elemento antes de .all().

Sem banco, preço, tabela, coluna ou texto de conversa novo. Os textos de situação (Em andamento, Esperando, Planejada, Concluída, Cancelada) e Custo já existem nas tabelas.

## Behavior
- **B-1** — O custo da sessão e o do modelo saem com as casas da lista, sem ruído binário: 9.458.230 nano (0,00945823 US$) vira "≈ US$ 0,0095" numa lista de custos que pede quatro casas, e nenhum custo da gaveta passa de quatro casas nesse caso [pedido: "custo das sessões sai com 20 casas"]
- **B-2** — "Cancelada" mostra 10 tarefas e um botão "Ver mais", como "Concluída"; cada situação tem o seu próprio estado de expandir [pedido: "Cancelada mostra 10 e Ver mais, como Concluída"]
- **B-3** — As situações vêm nesta ordem: Em andamento; Esperando (a "Esperando você" e a "Esperando", na ordem em que aparecem); Planejada; Concluída; Cancelada. Situação de outro nome, se houver, vem depois, na ordem em que aparece [pedido: "Ordem das situações: Em andamento, Esperando, Planejada, Concluída, Cancelada"]
- **B-4** — "Tokens N" em Por modelo fica numa linha só, sem rolar de lado a 390 px [pedido: "Tokens N fica numa linha só (white-space nowrap) sem rolar de lado a 390"]
- **B-5** — A data de cada sessão fica numa linha só, a 390 px e a 1248 px, sem quebrar no meio nem ficar sobre a duração [pedido: "a data da sessão não quebra no meio"]
- **B-6** — O rótulo do custo no alto da gaveta é "Custo"; o valor continua "≈ US$ …". O rótulo muda só na gaveta; a página Bots e a tabela não mudam [pedido: "o rótulo Custo ≈ US$ do alto vira Custo"]
- **B-7** — O custo de cada sessão fica numa linha só (white-space nowrap), a 390 e a 1248 px [pedido: "trava o texto do custo da sessão numa linha"]
- **B-8** — Os testes de tela esperam o elemento aparecer antes de `.all()`, de contar linhas ou de medir [pedido: "espere o elemento antes de .all()"]

## Onde mexer (arquivo e função)
1. `src/components/format.ts`, `casasDaLista(nanos)`: trocar `toFixed(20)` por `toExponential(1)`. Para cada valor pequeno (abaixo de 0,01 US$), com a mantissa e o expoente `e` de `v.toExponential(1)`: casas = `-e` mais 1 quando a mantissa não termina em 0, e mais 0 quando termina. O mínimo da lista continua 2. Conta à mão: 9.458.230 nano = 0,00945823 US$ = "9.5e-3" -> 3 + 1 = 4 casas; 1.234.567 nano = "1.2e-3" -> 4 casas; 7.000.000 nano = 0,007 US$ = "7.0e-3" -> 3 casas; 40.000 nano = "4.0e-5" -> 5 casas. `usdNaLista` não muda.
2. `src/components/BotGaveta.tsx`:
   - Situações: uma função pura `ordemDaSituacao(estado)` dá a faixa: in_progress 0; needs_you e waiting 1; planned 2; done 3; canceled 4; qualquer outro, ou ausente, 5. Os grupos de Tarefas são ordenados por essa faixa; o `sort` é estável, então a ordem de aparição vale dentro da faixa.
   - Expandir: trocar o estado único `todasFeitas` por um conjunto de estados expandidos (`Set`). "Concluída" e "Cancelada" cortam em 10 (`LIMITE`) quando têm mais; o "Ver mais" fica dentro do `div[data-estado]` do grupo e o `h4` segue com a contagem total.
   - Rótulo do custo no `numeros`: "Custo" (a chave já existe em `traces.json`), no lugar de "Custo ≈ US$".
3. `src/components/bots.css`:
   - `white-space: nowrap` em `.bots-modelo > [data-col="tokens"]`, `.bots-sessao > [data-col="inicio"]` e `.bots-sessao > [data-col="custo"]` e `.bots-modelo > [data-col="custo"]`. Atenção: a regra geral `.bots-sessao > [data-col], .bots-modelo > [data-col] { overflow-wrap: anywhere }` quebra o texto; o `nowrap` precisa vencê-la (seletor igual ou mais específico), senão a data quebra.
   - A 390 px, a coluna da data (`7.5rem` hoje) pode ficar estreita para "20/12/2026 14:30" numa linha: medir com o navegador e ajustar a coluna (`max-content` ou largura fixa), sem sobrepor a duração e sem rolar de lado. A medida fica no teste BN-13.
   - Sem cor fixa.

## Testes
- `tests/unit/bots-nota9.spec.ts` (ajustado):
  - BN-U4: acrescenta os casos com ruído binário. `casasDaLista([9_458_230])` = 4; `casasDaLista([1_234_567])` = 4; `casasDaLista([7_000_000])` = 3; `casasDaLista([9_458_230, 30_000_000_000])` = 4; `usdNaLista(9_458_230, 4)` = "≈ US$ 0,0095"; `usdNaLista(1_234_567, 4)` = "≈ US$ 0,0012". Os casos antigos continuam (5 casas para 40.000 nano; "sem dado" para `null`).
  - BN-U1 e BN-U3: sem mudança.
- `tests/e2e/bots-nota9.spec.ts` (ajustado e com novos casos):
  - Mock do Balcão: as tarefas agora têm as cinco situações (12 concluídas, 12 canceladas, 1 planejada, 1 esperando você, 1 em andamento), fora da ordem da tela. A sessão de 18/12 custa 9.458.230 nano; as outras da lista custam 1 US$ (1.000.000.000 nano), e a de 20/12 custa 30 US$.
  - BN-8 (ajustado): a ordem das cinco situações é a do pedido; "Concluída" e "Cancelada" mostram 10 e "Ver mais" mostra as 12 e some.
  - BN-12 (novo, 1248 px): o rótulo do alto é "Custo"; a terceira sessão mostra "≈ US$ 0,0095" numa linha, sem mais de quatro casas.
  - BN-13 (novo, 390 px): "Tokens N" de Opus numa linha, `white-space: nowrap`; a data da primeira sessão é "20/12/2026 14:30" numa linha e termina antes da duração começar; o custo da terceira sessão numa linha; a gaveta não rola de lado.
  - Demais BN-1 a BN-7 e BN-9 a BN-11: sem mudança. BN-3 segue valendo: "≈ US$ 30,0000" contém "≈ US$ 30,00".
- Testes antigos conferidos, sem mudança:
  - `tests/e2e/bots-detalhe.spec.ts` (BD-1, BD-2): não lêem o rótulo do alto da gaveta nem a ordem das situações; "75%" e "25%" seguem contidos.
  - `tests/e2e/bots-tela.spec.ts` e `tests/e2e/bots-ajustes.spec.ts`: leem o "Custo ≈ US$" da página e da tabela, que não mudam.
  - `tests/unit/bots.spec.ts`: não mexe em formato.
- Antes da assinatura, faça o commit dos testes que mudam (`tests/unit/bots-nota9.spec.ts` e `tests/e2e/bots-nota9.spec.ts`), porque o WORKER do laço não mexe em `tests/`.

## Armadilhas
- `toFixed(20)` mostra o ruído binário de `0,0095` (`0,00949999999999999991...`). `toExponential(1)` não mostra. Não volte a `toFixed` nem a `toPrecision` com mais de dois algarismos.
- `white-space: nowrap` sem vencer `overflow-wrap: anywhere` não funciona: confira o computado no teste, não só o CSS.
- Espere o elemento antes de `.all()`, de `evaluateAll` e de medir: o BN-6 caiu assim.
- A ordem é por faixa de estado, não por texto: "Esperando você" e "Esperando" compartilham a faixa 1.
- `usd` continua com "≈" e a nota "parcial"; só `casasDaLista` muda de conta.
- A coluna da data a 390 px é a parte mais estreita: se a data não cabe numa linha, o teste BN-13 reprova e a folha não passa. Não quebre a data para caber.

## Context
A segunda folha (T-20261222-bots-nota9-b) entrou: a gaveta tem cabeçalho fixo, "Ver mais" em Concluída, colunas fixas e as barras explicadas. Esta terceira corrige um defeito visto na prévia (custo com 20 casas), põe Cancelada com o mesmo corte e fixa a ordem das situações, além de duas linhas que quebravam a 390 px.

## Goal
A gaveta do bot mostra o custo com as casas certas, as situações na ordem do pedido, e as linhas de número e data numa linha só, a 390 e a 1248 px.

## Mensagens esperadas na base
- Unidade, rodado nesta escrita: BN-U4 vermelho (`expected 20 to be 4`, o defeito reproduzido). Os outros BN-U passam.
- Tela, não rodada na base (sem `.next`; o build precisa da vaga): esperado vermelho em BN-8 (ordem e Cancelada), BN-12 (rótulo "Custo" e o custo com quatro casas) e BN-13 (nowrap, data e custo numa linha). BN-1 a BN-7 e BN-9 a BN-11 esperados verdes.

## Bordas
- entrada: custo muito pequeno (9.458.230 nano) na lista de sessões (tests/unit/bots-nota9.spec.ts, BN-U4, eval_1)
- legado: a tabela, o cartão e a ordem pelo cabeçalho seguem iguais (tests/e2e/bots-ajustes.spec.ts, BA-1, eval_2)
- colisao: o rótulo "Custo" da gaveta não mexe no "Custo ≈ US$" da página Bots (tests/e2e/bots-tela.spec.ts, eval_2)
- tempo: sessão sem início mostra "sem dado" e não quebra a coluna (tests/e2e/bots-detalhe.spec.ts, BD-2, eval_2)
- falha: data que não cabe numa linha a 390 px reprova a folha (tests/e2e/bots-nota9.spec.ts, BN-13, eval_2)
- real: n/a — o repositório é público e os testes usam resposta inventada; a tela é olhada com o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, unidade (casas do custo, textos, formato) e as varreduras (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots.spec.ts tests/unit/bots-nota9.spec.ts tests/unit/bots-tela.spec.ts tests/unit/medidas.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --testTimeout=60000 --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a gaveta no navegador a 1248 e 390 px (até 3 min de navegador)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bots-nota9.spec.ts tests/e2e/bots-detalhe.spec.ts tests/e2e/bots-ajustes.spec.ts -g "BN-|BD-|BA-1" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: casas do custo sem ruído (BN-U4), textos e formato, varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a gaveta a 1248 e 390 px: ordem e Cancelada com Ver mais, custo numa linha, data e Tokens numa linha; a tabela como estava"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-7, B-8]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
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
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Nina | agentspec:python:code-reviewer

## Rollback Plan

Reverter os três arquivos de produto (`src/components/format.ts`, `src/components/BotGaveta.tsx`, `src/components/bots.css`) e os dois arquivos de teste desta folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- voltar a `toFixed(20)` ou a `toPrecision` com mais de dois algarismos para contar casas
- quebrar a data em duas linhas para caber a 390 px, em vez de ajustar a coluna
- trocar o rótulo "Custo" também na página Bots ou na tabela
- editar os testes desta folha depois da assinatura, para fazer a conta passar

## Do-Not-Touch
- `src/server/bots.ts` (o corte de sessões já foi tirado na segunda folha)
- `src/app/globals.css`, `src/i18n/casca.json`, `src/i18n/principal.json`, `src/i18n/traces.json`, `src/i18n/finops.json`
- `src/components/Bots.tsx`, `src/lib/tarefa.ts`, `src/lib/bots-tela.ts`, `src/lib/medidas.ts`, `src/lib/period.ts`, `src/lib/numero.ts`
- `tests/unit/bots.spec.ts`, `tests/e2e/bots-detalhe.spec.ts`, `tests/e2e/bots-ajustes.spec.ts`, `tests/e2e/bots-tela.spec.ts`, `tests/unit/static.spec.ts`

## Open Questions
- Se o dono quiser "Esperando você" e "Esperando" em grupos separados, a faixa 1 se divide em duas. O pedido diz só "Esperando".
- A coluna da data a 390 px pode ficar apertada com o resto da linha; se não couber sem rolar, o ajuste de largura vira escolha de desenho, e não corte de texto.
- Situações de outro nome (se o Orca criar uma nova) caem na faixa 5, depois das conhecidas. Se o dono preferir outra ordem para elas, a faixa muda.
