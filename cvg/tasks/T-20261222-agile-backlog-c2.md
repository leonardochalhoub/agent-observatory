---
id: T-20261222-agile-backlog-c2
title: "Aba Agile: o Backlog por épico, na ordem do Dashboard"
titulo: "Backlog por épico na aba Agile"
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
  - src/components/Agile.tsx
  - src/components/ComoTrabalhamos.tsx
  - src/components/agile.css
  - src/lib/idioma.ts
  - tests/e2e/agile-backlog.spec.ts
creates_paths:
  - src/components/Backlog.tsx
  - src/components/backlog.css
  - src/i18n/backlog.json
source_note: "F18a agile-backlog"
created: 2026-12-25T10:36:50Z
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
accepted_at: 2026-12-25T11:21:24Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-backlog.spec.ts
signed_off: true
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-25T11:06:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2af5215e377c6f5912d7415ad8a12dd069b05bdc38ee6e5daafa13bc88be0ac0
accepted_tier: 1
accepted_attempt_id: 395a2609-8d52-4639-a8fc-5730a70c44c9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2af5215e377c6f5912d7415ad8a12dd069b05bdc38ee6e5daafa13bc88be0ac0
acceptance_record_digest: sha256:c70baa8b8a4fe037155c95b00e83d9d64eee37ba70167e8863be7eeab5b8e79f
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# O backlog por épico, na ordem do Dashboard (folha 4 da tarefa 280)

## Pedido do dono
"quero uma cópia personalizada do Jira. [...] A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)" (23/12). "Quero isso bem completo [...] ser muito bonito é fundamental" (23/12). "eu quero que os cards nos quadros kanban (dashboard e Project Management) possam ser movidos com clique do mouse, para eu poder alterar sua ordem de prioridade se quiiser" (23/12). "eu quero todas ao vivo, com opção de pausar" (23/12). "que traduza tudo, menos os inputs do usuário e os traces etc." (22/12). "toda a UI precisa estar de acordo com o padrão numérico" (23/12).

Trechos do anexo técnico (F84, requisitos R-10 a R-19 e R-21, decisões D1 a D3), que o pedido manda cumprir:
- trocar entre as quatro visões por um botão só
- mostrar só as planejadas, por épico
- O épico com a história mais alta vem primeiro
- uma lista ao lado
- fazer o mesmo sem arrastar
- levar à frente de todos os épicos
- Se não conseguiu guardar, o cartão
- mudar a situação nem o épico
- Com um cartão na mão, nada mais
- uma coluna por vez, sem faixas
- funcionar pelo teclado
- a ordem é uma só
- Para uma história passar à frente das de outro épico, use
- Quando abre uma vaga, entra a primeira que pode começar

## Behavior
- **B-1** — `/agile?visao=backlog` abre o backlog. `VisoesDaAgile` ganha a opção `backlog` entre `quadro` e `como`, e a lista `VISOES` fica em cinco: Épicos, Quadro, Backlog, Como trabalhamos e Agenda. A troca usa `pushState` e só muda `visao`; Voltar volta à visão anterior. [pedido: "trocar entre as quatro visões por um botão só"] Prova: BL-1 (eval_2) e os casos CT-1 e AG-6 (eval_2).
- **B-2** — O backlog mostra só as histórias em `planejada`, fora de Revisão e fora das canceladas, agrupadas por épico. Os grupos vêm na ordem do menor `lugar` de cada um, de modo que o épico com a história mais alta vem primeiro, e "Ainda sem épico" fica por último. Cada linha mostra o `lugar` da coluna inteira (o filtro não muda o número), a chave, o título inteiro, os pontos, o responsável e "pedida {quando}" com `dataCurta(pedidaEm)`. [pedido: "mostrar só as planejadas, por épico"] [pedido: "O épico com a história mais alta vem primeiro"] [pedido: "A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)"] Prova: BL-1 (eval_2), que deve afirmar a ordem dos grupos, o lugar de cada linha e o destino `/tarefas/<número>` do link.
- **B-3** — O cartão se move com o mouse dentro do seu épico (a célula do arrasto é o épico, porque só há Planejada). A tabela do item D roda em `quadro-agile-trecho.spec.ts`, da folha 1, e esta folha só a usa. Mover não muda a situação nem o épico. Os botões de posição fazem o mesmo sem arrastar: "subir", "descer" e "Para o topo". "Para o topo" leva a história à frente de todas da coluna, então o épico dela vai ao começo da página com o lugar 1; o foco segue a linha e a página rola até ela. [pedido: "possam ser movidos com clique do mouse"] [pedido: "fazer o mesmo sem arrastar"] [pedido: "levar à frente de todos os épicos"] [pedido: "mudar a situação nem o épico"] Prova: BL-2 (eval_2).
- **B-4** — O que é movido muda também no Dashboard, porque a ordem é uma só; os cartões dos outros épicos seguem na ordem em que estavam. Se a gravação falha (a rota responde 500 ou não responde), a linha volta ao lugar, com aviso e "Tentar de novo". [pedido: "a ordem é uma só"] [pedido: "Se não conseguiu guardar, o cartão"] Prova: BL-2 (eval_2), que deve afirmar também a ordem de `/api/quadro` depois de mover e a falha da rota de gravar.
- **B-5** — A partir de 1201 px, uma lista ao lado tem "Todos os épicos" e um botão por épico, com `aria-pressed` e a contagem de planejadas; o clique filtra pelo endereço `epico=`. Até 1200 px a lista ao lado some (backlog.css) e a mesma escolha é o `select` de `aria-label` "Épico" em `div.qe-barra.bl-barra`, com "Épico: todos" e um `option` por épico (value = chave). Acima das linhas fica a `p.bl-nota` com o total de histórias e de pontos; sem nenhum ponto na cena, a soma de pontos não aparece (falta de dado não vira zero). [pedido: "uma lista ao lado"] Prova: BL-3 (eval_2).
- **B-6** — A 390 px o backlog fica numa só coluna, sem lista ao lado, com o `select` de épico. [pedido: "uma coluna por vez, sem faixas"] Prova: BL-3 (eval_2) e BL-4 (eval_2).
- **B-7** — Textos novos saem no idioma escolhido, em `backlog.json`, sem chave repetida em outra tabela; os números seguem o padrão da tela; a tela funciona pelo teclado. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."] [pedido: "toda a UI precisa estar de acordo com o padrão numérico"] [pedido: "funcionar pelo teclado"] Prova: `idioma.spec.ts` (eval_1) para as chaves e a tabela; BL-4 (eval_2) nos três idiomas, a 1272, 984 e 390 px, sem corte e sem rolagem para o lado. O teclado tem só checagem manual, ver Sem prova.

## Onde mexer (arquivo e função)
1. `src/components/Backlog.tsx` (novo): o backlog. Siga `src/components/QuadroAgile.tsx`, que já está na base: mesma forma das props (`{ cab, dados, falhou, tentar, factory, q }`), mesmo uso de `useOrdem`, `useFala`, `useArrasto`, `BotaoPosicao`, `FaixaFalha`, `trechoDoArraste`, `trechoDoBotao`, e o mesmo esqueleto e erro. Importa `./quadro.css`, `./quadro-epico.css`, `./backlog.css`, nesta ordem. A raiz é `div.quadro` com `div.agile-cab.qe-cab` (o `cab` recebido) e `.bl`. Marcação da função `monta` de `F84/ensaio.mjs`, ramo `backlog`, copiada abaixo em Context. A linha é `li.quadro-item > a.bl-linha[data-testid="quadro-cartao"]`, sem botão de tirar.
2. `src/components/backlog.css` (novo): `cp tests/fixtures/quadro-agile/backlog.css`. sha256 `a0fe1257eae89ef8a7dcf96b5981f414b473e43a14a8b6c3ca0746592d603287`.
3. `src/i18n/backlog.json` (novo): `cp tests/fixtures/quadro-agile/backlog.json`. sha256 `c14804f222aca9ce1cc0c158b5c8b02bf4ff04daf2241d72325a7a68b40190a4`.
4. `src/components/ComoTrabalhamos.tsx`: em `VISOES`, o par `["backlog", "Backlog"]` logo depois de `["quadro", "Quadro"]`.
5. `src/components/Agile.tsx`: junto do `if (quadro)`, o mesmo para `visao === "backlog"`, entregando ao `Backlog` as mesmas props. O `cab` é o mesmo do quadro, com o rótulo de busca "Buscar".
6. `src/lib/idioma.ts`: importa `backlog.json` e soma na tabela.
7. `src/components/agile.css`: uma regra, para a quinta visão caber na linha do título: `@media (min-width: 701px) { .agile .agile-cab > .agile-busca { flex: 1 1 120px; max-width: 216px; } .agile .agile-cab .agile-busca input { width: 100%; } }`, depois da regra de `.agile-busca` que já existe.

Nenhum outro arquivo muda. Os testes e `tests/fixtures/idioma/backlog.arquivos` já estão commitados: não mexa em `tests/`.

## Armadilhas
1. A raiz leva a classe `quadro`, para `.agile button:where(:not(.quadro *))` não zerar os botões do backlog.
2. `useArrasto` só pega `data-testid="quadro-cartao"`. A célula do arrasto é o épico.
3. Textos que já existem em outras tabelas não se repetem: "{n} histórias", "1 história", "posição {n} de {total}", "Para o topo", "Nada na fila.", "Revisão".
4. A 390 px os nomes de épico têm 50 letras: nada pode alargar a página (use `min-width: 0` no que for grade ou flex).
5. `quadro-epico.css`, `backlog.css` e `visoes.css` têm sha travado. `next-env.d.ts` não vai no commit.
6. Até 1200 px todo botão fora do cartão tem 44 px de altura.

## Context
- Base: `origin/painel-v1` com o Quadro (PR 479) e o conserto a 390.
- Ramo `backlog` do ensaio (marcação de referência; `el(tag, atributos, filhos)`):

```js
const pl = hs.filter((h) => h.coluna === "planejada"), gs = A.epicos.map((e) => ({ e, hs: pl.filter((h) => h.epico === e.chave) })).filter((g) => g.hs.length).sort((a, b) => lugar.get(a.hs[0].numero) - lugar.get(b.hs[0].numero)), soma = (l) => l.reduce((a, h) => a + (h.pontos?.valor ?? 0), 0);
const nota = el("p", { class: "bl-nota" }, el("svg", { viewBox: "0 0 16 16", width: 16, height: 16, fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-linecap": "round", "aria-hidden": "true" }, el("circle", { cx: 8, cy: 8, r: 6.25 }), el("path", { d: "M8 7.2v3.6M8 5v.1" })), el("span", {}, el("b", {}, `${n1(pl.length, "1 história", "{n} histórias")} · ${n1(soma(pl), "1 ponto", "{n} pontos")}`), ". ", t("O número é o lugar de cada uma na fila. Quando abre uma vaga, entra a primeira que pode começar. A lista segue a sua ordem; depois, o que mudou por último.")));
cab.append(el("div", { class: "qe-barra bl-barra" }, nota, el("select", { "aria-label": t("Épico") }, el("option", {}, t("Épico: todos")))));
pag.append(el("div", { class: "bl" }, el("div", {}, gs.map((g) => el("section", { class: "bl-grupo", "data-cor-epico": g.e.cor }, el("div", { class: "bl-cab" }, marca(g.e), el("b", {}, g.e.nome), el("span", {}, `${n1(g.hs.length, "1 história", "{n} histórias")} · ${n1(soma(g.hs), "1 ponto", "{n} pontos")}`)), el("ul", { class: "quadro-lista bl-lista" }, g.hs.map((h) => el("li", { class: "quadro-item" }, el("a", { class: "bl-linha", href: `/tarefas/${h.numero}` }, el("span", { class: "bl-lugar", title: t("posição {n} de {total}", { n: pl.indexOf(h) + 1, total: pl.length }) }, int(pl.indexOf(h) + 1)), el("span", { class: "agile-chave" }, h.chave), el("span", { class: "bl-titulo" }, h.titulo), pontos(h), bot(h.bot), el("span", { class: "bl-quando" }, t("pedida {quando}", { quando: T.dataCurta(cr.get(h.numero)) }))), mover())))))),
el("aside", { class: "bl-lado", "aria-label": t("Épicos") }, el("h2", {}, t("Épicos")), el("button", { type: "button", "aria-pressed": "true" }, el("span", {}), el("span", {}, t("Todos os épicos")), el("span", {}, int(pl.length))), gs.map((g) => el("button", { type: "button", "aria-pressed": "false", "data-cor-epico": g.e.cor }, marca(g.e), el("span", {}, g.e.nome), el("span", {}, int(g.hs.length)))))));
}
```

## Sem prova
- Desenho e nota do Designer, fotos, teclado e leitor de tela: o dono confere.
- Com uma linha na mão a tela esperar o soltar: vem de `useArrasto`, sem caso próprio no backlog.

## Ciclo anterior

- causa: a cena do teste dava o nome do epico no lugar da chave, e a base era anterior ao conserto a 390
- correcao: teste corrigido e base atualizada; o codigo ja esta na pasta: rode o teste liberado e nao mude o que nao falhar
- skill: factory

## Goal
O backlog da aba Agile mostra as planejadas por épico, com o lugar de cada uma na fila do Dashboard, e a mesma ordem muda com o mouse, com o botão de posição e ao vivo, sem texto solto e sem mudar o Dashboard.

## Mensagens esperadas na base
- eval_1: `npm run typecheck` falha por `TS2305` no import de `Backlog`; `idioma.spec.ts` falha porque `backlog.json` não está em `idioma.ts`.
- eval_2: `npm run build` passa; BL-1 a BL-4 falham, porque `/agile?visao=backlog` cai na árvore e não há opção Backlog.

## Bordas
- entrada: `visao=backlog`, `epico` com valor que não existe, `bot` vazio; história sem pontos (–) e sem épico; título de 90 letras e um com `<b>`; responsável com nome de uma letra (BL-1 e BL-3) (tests/e2e/agile-backlog.spec.ts, eval_2).
- legado: resposta sem `ordem` ou sem `lugar` (o servidor velho por alguns segundos depois da entrega) mostra o esqueleto, e não uma lista vazia (BL-1) (tests/e2e/agile-backlog.spec.ts, eval_2).
- colisao: dado novo com a linha na mão; dois movimentos seguidos no mesmo épico: vale o último (BL-2) (tests/e2e/agile-backlog.spec.ts, eval_2).
- tempo: a ordem muda por outra aba com o backlog aberto: a tela segue a ordem nova (tests/e2e/agile-backlog.spec.ts, eval_2).
- falha: a rota de gravar responde 500 ou não responde; a de leitura falha depois de já ter mostrado: fica o último dado, com o aviso da pílula (BL-2) (tests/e2e/agile-backlog.spec.ts, eval_2).
- real: n/a — sem eval; o dono confere na prévia.

## Success Criteria

```bash
# eval_1: tipos, idioma e proibições de src
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 60 npm run typecheck 2>&1 | tail -40 && timeout 60 npx vitest run tests/unit/idioma.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: build, a tela nova (BL-1 a BL-4) e os dois casos do botão das visões
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-backlog.spec.ts 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/como-trabalhamos.spec.ts tests/e2e/agile-epicos.spec.ts -g "CT-1 |AG-2 |AG-3 |AG-6 |AG-10 " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, idioma e proibições de src do backlog"
    runnable: bash
    check_type: deterministic
    verifies: [B-7]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "build, as telas BL-1 a BL-4 e os casos CT-1 e AG-6 do botão das visões"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 20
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
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
