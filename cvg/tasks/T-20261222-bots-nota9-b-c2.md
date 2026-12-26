---
id: T-20261222-bots-nota9-b-c2
title: "Aba Bots, nota 9 (parte 2): cabeçalho fixo, ordem das tarefas, barras explicadas e colunas fixas"
titulo: "Aba Bots: a gaveta a 9"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-bots-nota9]
supersedes: (none)

touches_paths:
  - src/server/bots.ts
  - src/components/BotGaveta.tsx
  - src/components/bots.css
  - src/app/globals.css
  - src/components/format.ts
  - src/i18n/casca.json
creates_paths: []
source_note: "F18a bots-nota9-b"
created: 2026-12-26T14:00:00Z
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
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T13:15:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:110314fa316116a3d6428845f54813beb0ca0887ab240599acde96bf43d23738
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:31:44Z
accepted_tier: 1
accepted_attempt_id: 8b884b35-7aa1-4b41-b2c1-0255aa1a83bb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:110314fa316116a3d6428845f54813beb0ca0887ab240599acde96bf43d23738
acceptance_record_digest: sha256:73065e2e4817dcdd1686e148dc9a67282c01d93ccd88e94d731099f01913a169
---
Papel: worker Caio | especialista-telas; leia a definição dele e atue como tal.

# Aba Bots, nota 9 (parte 2): cabeçalho fixo, ordem das tarefas, barras explicadas e colunas fixas

## Pedido do dono
Pedido da tarefa 345, 26/12, segunda folha (a primeira, T-20261222-bots-nota9, já entrou no painel-v1). O Designer deu 7,8; a meta é 9. Itens, na ordem:
1. "Cabeçalho da gaveta (nome e Fechar) fixo (sticky) ao rolar, 1248 e 390."
2. "Tarefas: 'Em andamento' primeiro; concluídas mostram 10 e um botão 'Ver mais' (44 px a 390)."
3. "'e mais N' das sessões vira botão que mostra as outras (o servidor devolve todas as sessões próprias do período; a tela mostra 10 e expande)."
4. "Por modelo: '94% do custo'."
5. "o título de Onde e de Como diz que a barra é relativa ao maior, e o de Por modelo que é parte do custo."
6. "Trilho da barra mais claro no tema claro, com contraste >= 3:1 entre preenchido e trilho nos dois temas (token)."
7. "Sessões e modelos em colunas fixas (duração, modelo, custo), tabular-nums, custo com as mesmas casas na mesma lista (use format.ts; se precisar mexer nele, inclua), e rótulo dizendo que a data é o início."
De carona: "a duração diz 'do primeiro ao último registro'."

Textos nos três idiomas; números por format.ts. Sem banco, preço ou texto de conversa novo. O servidor só deixa de cortar as sessões em 10; a conta do período é a mesma.

## Behavior
- **B-1** — O cabeçalho da gaveta (nome e botão Fechar) fica no alto ao rolar, a 1248 e a 390 px: depois de descer até o fim, a linha do cabeçalho está no topo da gaveta (até 1 px de diferença) e o Fechar e o nome seguem visíveis [pedido: "Cabeçalho da gaveta (nome e Fechar) fixo (sticky) ao rolar, 1248 e 390."]
- **B-2** — Em "Tarefas", a situação "Em andamento" vem primeiro; as outras seguem a ordem de hoje. A situação "Concluída" mostra 10 tarefas e, se tem mais, um botão "Ver mais" dentro do próprio bloco; o botão mostra todas e some [pedido: "'Em andamento' primeiro; concluídas mostram 10 e um botão 'Ver mais'"]
- **B-3** — O "e mais N" das sessões é um botão: mostra as sessões que faltam (a tela começa com 10) e some. O servidor devolve todas as sessões próprias do período, a mais nova primeiro [pedido: "'e mais N' das sessões vira botão que mostra as outras (o servidor devolve todas as sessões próprias do período; a tela mostra 10 e expande)."]
- **B-4** — "Por modelo" mostra a parte de cada modelo no custo do bot escrita como "94% do custo" (ou "menos de 1% do custo" abaixo de 0,5%); o modelo sem custo não tem parte [pedido: "Por modelo: '94% do custo'."]
- **B-5** — O título de "Onde" e o de "Como" dizem "· barra relativa ao maior"; o de "Por modelo" diz "· barra é parte do custo do bot". Os títulos são o próprio `h3`, com o texto da escala no mesmo título [pedido: "o título de Onde e de Como diz que a barra é relativa ao maior, e o de Por modelo que é parte do custo."]
- **B-6** — O trilho da barra (`.bots-barra`) usa o token `--color-trilho`. No tema claro ele é mais claro que o de hoje, e em cada tema o preenchido (`--color-muted`) tem contraste de pelo menos 3:1 com o trilho [pedido: "Trilho da barra mais claro no tema claro, com contraste >= 3:1 entre preenchido e trilho nos dois temas (token)."]
- **B-7** — "Sessões" e "Por modelo" são listas de colunas fixas: as sessões têm, nesta ordem, Início (a data, com o rótulo "Início" no cabeçalho), Duração, Modelo e Custo; o Por modelo tem modelo, "Tokens N" (como hoje, `span[data-col="tokens"]`), custo e "% do custo" (os tokens não saem da tela). Os números são `font-variant-numeric: tabular-nums`, e o custo tem as mesmas casas decimais em toda a lista [pedido: "Sessões e modelos em colunas fixas (duração, modelo, custo), tabular-nums, custo com as mesmas casas na mesma lista (use format.ts; se precisar mexer nele, inclua), e rótulo dizendo que a data é o início."]
- **B-8** — A duração do bloco de cima diz "do primeiro ao último registro" depois da medida [pedido: "a duração diz 'do primeiro ao último registro'."]
- **B-9** — A 390 px, "Ver mais" e "e mais N" têm 44 × 44 px no mínimo e a gaveta não rola de lado [pedido: "(44 px a 390)"]
- **B-10** — Textos novos nos três idiomas em `src/i18n/casca.json`, com `t(...)` no JSX. Números só por `src/components/format.ts`; se o custo de lista precisa de uma função nova, ela entra no próprio `format.ts`. Em `BotGaveta.tsx` e `bots.css`, sem `toLocaleString`, `Intl`, cor fixa nem `rgba(` [pedido: "Textos nos três idiomas; números por format.ts"]

## Onde mexer (arquivo e função)
1. `src/server/bots.ts`, em `contaDosBots`: tirar o `.slice(0, 10)` de `recentes`. Só isso; a ordem (a mais nova primeiro) e o conteúdo de cada sessão ficam como estão.
2. `src/components/format.ts`: duas funções novas, sem mudar `usd`:
   - `casasDaLista(nanos)`: quantas casas decimais a lista pede. São 2, ou mais quando um valor pequeno (abaixo de 0,01 US$) precisa delas para ter dois algarismos significativos. Valores `null` não contam.
   - `usdNaLista(nano, casas, missing = 0)`: o mesmo texto de `usd` ("≈ US$ …", a nota "parcial (N sem dado)"), com `casas` decimais; `null` vira "sem dado".
3. `src/components/BotGaveta.tsx`:
   - O `header` é sticky no topo da gaveta, com fundo `var(--color-canvas)` e a margem negativa que cobre o padding da gaveta.
   - "Em andamento" é o primeiro grupo de Tarefas; os outros seguem a ordem atual.
   - "Concluída" mostra 10 e o botão "Ver mais" (dentro do `div[data-estado="done"]`); o `h4` segue com a contagem total ("Concluída 12").
   - As sessões: cabeçalho `div[data-cabecalho="sessoes"]` com "Início", "Duração", "Modelo", "Custo"; cada linha `li[data-sessao]` com `span[data-col="inicio|duracao|modelo|custo"]` em grade de colunas fixas; a data é a de `dataComAno`. Mostra as 10 primeiras; "e mais N" vira botão (com `N` = total de `recentes` menos 10) que mostra o resto.
   - "Por modelo": cada `li` com `span[data-col="modelo|tokens|custo|parte"] (tokens como hoje: "Tokens N")`; a parte é `porcento` com "do custo" (ou "menos de 1% do custo"); o custo usa `usdNaLista` com as casas da lista (`casasDaLista`).
   - Os títulos (`h3`) de Por modelo, Onde e Como ganham o `span` da escala ao lado do título.
   - A linha de duração (`p[data-duracao]`) ganha, depois da medida, o texto "do primeiro ao último registro".
   - Os botões "Ver mais" e "e mais N" têm estado (`useState`) próprio; nenhum dos dois muda a conta.
4. `src/components/bots.css`: sticky do `header`, trilho `background: var(--color-trilho)`, colunas fixas e `tabular-nums` das listas, `.bots-escala`, e os botões "Ver mais" e "e mais N" com `min-height: 44px; min-width: 44px` (valem em todas as larguras). Sem cor fixa.
5. `src/app/globals.css`: o token `--color-trilho` nos três blocos de tema: `:root` (claro), `:root:not([data-theme="light"])` (escuro pelo sistema) e `:root[data-theme="dark"]`. Valor sugerido: claro `#a1a1aa` (contraste de 4,1:1 com `--color-muted` `#3f3f46`), escuro `#27272a` (contraste de 5,8:1 com `#a1a1aa`). O teste confere o contraste; o valor pode mudar se ficar dentro do teste.
6. `src/i18n/casca.json`: chaves novas, cada uma com espanhol e inglês (lugares iguais):
   - "Ver mais" (en "Show more", es "Ver más")
   - "do primeiro ao último registro" (en "from the first to the last record", es "del primer al último registro")
   - "{p} do custo" (en "{p} of cost", es "{p} del costo")
   - "menos de 1% do custo" (en "less than 1% of cost", es "menos de 1% del costo")
   - "· barra relativa ao maior" (en "· bar relative to the largest", es "· barra relativa al mayor")
   - "· barra é parte do custo do bot" (en "· bar is part of the bot's cost", es "· la barra es parte del costo del bot")
   - Já existem em outros JSON e não se repetem: "Início", "Duração", "Modelo", "Custo", "e mais {n}", "Fechar", "Concluída", "Em andamento".

## Testes
- `tests/unit/bots-nota9.spec.ts` (ajustado e com novos casos):
  - BN-U1: também exige `usdNaLista(` na gaveta.
  - BN-U3: a lista de textos novos recebe as seis chaves acima; a regra "sem texto solto no JSX" cobre "Ver mais".
  - BN-U4 (novo): `casasDaLista` e `usdNaLista` em `format.ts`. Conta à mão: 30 US$ = 30.000.000.000 nano; 0,04 US$ = 40.000.000 nano; 0,00004 US$ = 40.000 nano. Uma lista com 30 e 0,00004 pede 5 casas, e sai "≈ US$ 30,00000", "≈ US$ 0,04000", "≈ US$ 0,00004".
  - BN-U5 (novo): o token `--color-trilho` existe nos três blocos e tem contraste de 3:1 ou mais com `--color-muted`, nos dois temas; no claro, é mais claro que `#71717a`; `.bots-barra` usa o trilho e `.bots-barra > i` o preenchido.
  - BN-U6 (novo): banco temporário com 11 sessões do mesmo bot no período; o servidor devolve as 11, a mais nova primeiro, com a duração mediana de 10 min.
- `tests/e2e/bots-nota9.spec.ts` (ajustado e com novos casos):
  - Mock do Balcão ganha 12 sessões (2 como antes e 10 de 18/12 para trás) e 13 tarefas (12 concluídas e a 13 em andamento, por último no mock).
  - BN-3 (ajustado): a tela mostra 10 sessões; "e mais 2" é um botão, que mostra as 12 e some.
  - BN-7 (novo): cabeçalho sticky, a 1248 e a 390 (rola até o fim, o topo do cabeçalho cola, Fechar e o nome seguem visíveis).
  - BN-8 (novo): "Em andamento" é o primeiro grupo; "Concluída 12" mostra 10 e "Ver mais" mostra as 12 e some.
  - BN-9 (novo): a 390 px, "Ver mais" e "e mais 2" têm 44 px e a gaveta não rola de lado.
  - BN-10 (novo): "75% do custo" e "25% do custo"; os títulos de Onde e Como dizem "barra relativa ao maior"; o de Por modelo, "barra é parte do custo do bot".
  - BN-11 (novo): cabeçalho com Início, Duração, Modelo e Custo; a duração e o custo de cada linha começam e terminam no mesmo x; `tabular-nums`; o custo de Por modelo termina no mesmo x.
  - BN-1, BN-2, BN-4, BN-5 e BN-6 continuam como estão; BN-1 e BN-4 ainda acham a medida, com o texto novo depois dela.
- Testes antigos que citam o que muda, checados:
  - `tests/e2e/bots-detalhe.spec.ts` (BD-1 e BD-2): não mudam. BD-1 acha "75%" e "25%" dentro de "75% do custo" e "25% do custo"; BD-2 acha "no data" nos blocos, e a gaveta de Vitrine continua sem "Sem dado".
  - `tests/e2e/bots-ajustes.spec.ts` (BA-1): não muda. A tabela, a legenda e as células curtas não mudam, e o mock não passa pela gaveta.
  - `tests/unit/bots.spec.ts`: não muda. BT-13 tem duas sessões no banco, então o fim do corte de 10 não muda o resultado.
  - `tests/unit/bots-tela.spec.ts` (BU-4): não muda; lê só `Bots.tsx` e `bots.css`.
  - `tests/unit/idioma.spec.ts` (ID-1 a ID-4): roda no eval_1 com `--testTimeout=60000`, como antes.
- Antes da assinatura, faça o commit dos testes que mudam (`tests/unit/bots-nota9.spec.ts` e `tests/e2e/bots-nota9.spec.ts`), porque o WORKER do laço não mexe em `tests/`.

## Armadilhas
- Todo teste de tela espera o elemento antes de `.all()`, de contar ou de medir: `await expect(...).toHaveCount(...)` ou `toBeVisible()` antes. Foi o que derrubou o BN-6.
- A 390 px, o `dialog` tem `max-width` e `max-height` do navegador (já zerados em `.bots-gaveta`); o `header` sticky precisa de fundo opaco, senão o texto rola por trás.
- "e mais N" é só o botão: o texto continua `t("e mais {n}", …)`, que já existe.
- As casas de `usdNaLista` valem para a lista inteira: um valor pequeno faz todos os valores da lista mudarem de casas. Isso é o pedido.
- `formatDuration` sai "1 h 00 min" a partir de uma hora; o teste espera esse formato.
- `porcento` vem de `src/lib/numero.ts` e sai como "75%" em pt; não escreva o percentual à mão.
- `Duração`, `Início`, `Modelo` e `Custo` já existem: não repita a chave em outro JSON.

## Context
A primeira folha (T-20261222-bots-nota9) entrou no painel-v1: a gaveta tem a duração, as últimas sessões, o Sem dado e o Onde com barra. A segunda folha pede o que faltou para a nota 9 do Designer (7,8). A conta do servidor é a mesma; só deixa de cortar as sessões em 10.

## Ciclo anterior

- causa: contrato sem os tokens no Por modelo
- correcao: Por modelo mantem os tokens
- skill: nenhuma

## Goal
A gaveta do bot fica com cabeçalho fixo, tarefas em ordem de importância, sessões e modelos em colunas que se leem, barras que dizem o que medem e um tema claro com contraste suficiente, a 1248 e a 390 px.

## Mensagens esperadas na base
- Unidade, rodado nesta escrita: BN-U1, BN-U3, BN-U4, BN-U5 e BN-U6 vermelhos pelo motivo previsto (sem `usdNaLista`, `casasDaLista`, as chaves novas, o token `--color-trilho` e o corte de 10 no servidor). BN-U2 verde (o servidor já importa `medidas`).
- Typecheck, rodado nesta escrita: passa com os testes novos.
- Tela, não rodada na base (o worktree não tem `.next`; o build precisa da vaga): esperado vermelho em BN-3 (10 sessões e o botão), BN-7, BN-8, BN-9, BN-10 e BN-11. BN-1, BN-2, BN-4, BN-5 e BN-6 esperados verdes.

## Bordas
- entrada: bot com mais sessões que o corte de 10 mostra 10 e o botão "e mais N" com o resto (tests/e2e/bots-nota9.spec.ts, BN-3, eval_2)
- legado: a tabela, o cartão e a ordem pelo cabeçalho seguem iguais (tests/e2e/bots-ajustes.spec.ts, BA-1, eval_2)
- colisao: um valor de custo pequeno muda as casas de toda a lista e nada mais (tests/unit/bots-nota9.spec.ts, BN-U4, eval_1)
- tempo: sessão sem início mostra "sem dado" na data, sem zero (tests/e2e/bots-detalhe.spec.ts, BD-2, eval_2)
- falha: trilho com pouco contraste no tema claro reprova a folha (tests/unit/bots-nota9.spec.ts, BN-U5, eval_1)
- real: n/a — o repositório é público e os testes usam resposta inventada; a tela é olhada com o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, unidade (contraste, textos, formato e servidor) e as varreduras (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots.spec.ts tests/unit/bots-nota9.spec.ts tests/unit/bots-tela.spec.ts tests/unit/medidas.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --testTimeout=60000 --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a gaveta no navegador a 1248 e 390 px, e a tabela como estava (até 3 min de navegador)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bots-nota9.spec.ts tests/e2e/bots-detalhe.spec.ts tests/e2e/bots-ajustes.spec.ts -g "BN-|BD-|BA-1" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade (contraste do trilho, casas do custo, textos nos três idiomas, servidor com todas as sessões) e varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-6, B-7, B-10]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a gaveta a 1248 e 390 px: cabeçalho fixo, tarefas em ordem, Ver mais e e mais com 44 px, títulos das barras, colunas fixas; a tabela como estava"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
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

Reverter os seis arquivos de produto (`src/server/bots.ts`, `src/components/format.ts`, `src/components/BotGaveta.tsx`, `src/components/bots.css`, `src/app/globals.css`, `src/i18n/casca.json`) e os dois arquivos de teste desta folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes desta folha depois da assinatura, para fazer a conta passar
- cortar as sessões no servidor de novo, ou pôr o botão "e mais N" para buscar dados no servidor
- formatar custo, percentual ou data na mão, fora de `format.ts` e `porcento`
- cor fixa nova no trilho, na hachura ou no cabeçalho sticky

## Do-Not-Touch
- `src/lib/medidas.ts`, `src/lib/period.ts`, `src/lib/numero.ts`, `src/lib/bots-tela.ts`
- `src/components/Bots.tsx`, `src/components/ThemeButton.tsx`
- `src/server/db.ts`, `src/server/metrics.ts`, `src/server/contas-tarefas.ts`, `src/app/api/bots`
- `config/prices.json`, `src/i18n/finops.json`, `src/i18n/principal.json`
- `tests/unit/static.spec.ts`, `tests/unit/medidas.spec.ts`, `tests/unit/bots.spec.ts`, `tests/e2e/bots-detalhe.spec.ts`, `tests/e2e/bots-ajustes.spec.ts`

## Open Questions
- "Ver mais" só nas concluídas, como o pedido diz. Se as outras situações também precisarem, a regra muda para qualquer grupo com mais de 10.
- Sem limite no servidor: um bot com muitas sessões no período manda todas no JSON. Se o tamanho virar problema, o corte volta para o servidor com o mesmo botão, e isso é outra folha.
- Em 390 px, a coluna Modelo pode quebrar em duas linhas; a data e a duração ficam fixas. Se o dono preferir outro arranjo, é escolha de desenho.
- O valor do trilho claro (`#a1a1aa`) é sugestão; o teste fixa só o contraste e a ordem.
- Tamanho: esta folha é S com seis caminhos de produto. O validador aponta "mal dimensionado (máximo 2)", como apontou na primeira folha. Decisão do dono antes da assinatura: manter S, reclassificar, ou dividir.
