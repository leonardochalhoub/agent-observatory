---
id: T-20261222-camadas-primeiro-e
title: "Tokenomics: o que entra e o que sai, nos níveis tudo e factory (servidor e tela)"
titulo: "O que entra e o que sai: tudo e factory"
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
  - src/server/metrics.ts
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
  - src/app/tokenomics/page.tsx
  - src/server/respostas-worker.ts
creates_paths:
  - src/server/camadas.ts
  - src/app/api/tokenomics/camadas/route.ts
  - src/components/tokenomics/camadas.tsx
source_note: "F18a camadas-primeiro"
created: 2026-12-25T05:50:31Z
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
accepted_at: 2026-12-25T07:47:18Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Renata
signed_off_at: 2026-12-25T07:31:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7cdcbacd6979d402100f6af1c09aa49800236d9fcc4d582e49672a182ff8b141
accepted_tier: 1
accepted_attempt_id: 2fb5f05f-7e39-426c-af2d-7d2fda2c26e8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7cdcbacd6979d402100f6af1c09aa49800236d9fcc4d582e49672a182ff8b141
acceptance_record_digest: sha256:91760b39a6e2e715cf91e49d469da24a0f09fc52c81ccf886da17feb31af5128
---
Papel: worker Hugo | especialista-telas.

# Tokenomics: o que entra e o que sai, nos níveis tudo e factory (servidor e tela juntos)

## Pedido do dono
- "você fez um conteúdo bom, mas dá pra melhorar." (pedido do dono, 24/12/2026)
- "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular." (pedido do dono, 24/12/2026)
- "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo" (pedido do dono, 24/12/2026, mensagem seguinte)

Fonte: a spec `SPEC_F92_TOKENOMICS_CAMADAS.md` (fora do repositório), itens R-1, R-3, R-4, R-5, R-6, R-7, R-9, R-10, R-11, R-12 e a direção do Designer, item C. Esta folha é a primeira entrega, servidor e tela juntos, dos dois primeiros níveis. Os níveis tarefa, agente e chamada, o gráfico no tempo e a lista de chamadas ficam para a folha seguinte.

## Behavior
- **B-1** — O bloco "O que entra e o que sai" fica na aba Tokenomics entre a section `b3` ("O que saiu disso") e "Cada centavo tem dono" (id `camadas`); a equipe vem depois do centavo. Cada linha mostra o que entrou (novo, gravado no cache, relido do cache) e o que saiu, em tokens, com número e barra no mesmo eixo, a partir de zero. O que saiu também aparece numa faixa própria, com o selo "outra escala". O gravado no cache é tom mais escuro do mesmo ciano, nunca hachura. Escala logarítmica não é usada. [pedido: "números reais in and out que temos a cada layer"] Prova: SOMA-1 (os campos de cada linha), CM-1 (a faixa "outra escala", o eixo de razão 124 para 1 com a barra de 3 px e a ordem dos blocos).
- **B-2** — Dois níveis: "tudo" (uma linha por factory, e "Sem factory" por último) e "factory" (uma linha por tarefa, e "Fora de tarefa" por último). Clicar numa factory desce para o nível dela; cada nível mostra oito linhas e o resto em "Ver todas (n)", em que n é o total de linhas do nível. [pedido: "gráficos interativos"] Prova: CM-1 (oito linhas e "Ver todas (12)"), CM-2 (o clique desce).
- **B-3** — O nível vai no endereço, no parâmetro `camada` (`tudo`, ou `f` seguido do id da factory, por exemplo `fpadaria`), sem mexer em `factory` nem em `tarefa`. Recarregar abre no mesmo nível; o voltar do navegador sobe um nível. [pedido: "até o mais granular"] Prova: CM-2.
- **B-4** — A soma das linhas de um nível é o total do nível de cima, e o total de tudo é o do FinOps no mesmo período, número por número. Uma execução que esteve em duas tarefas conta numa só (a do despacho mais novo). Uma execução sem tarefa vai para "Fora de tarefa". Uma chamada fora do período não conta, mesmo quando a execução dela está dentro. A linha sintética `fabrica_role` não vira linha. Cada linha diz quantas chamadas, quantos usos de ferramenta e o custo de tabela; quando há chamada sem preço, a linha diz "parcial", e nunca zero. [pedido: "números reais in and out"] Prova: SOMA-1 a SOMA-5 (eval_1), CM-1 ("parcial").
- **B-5** — O bloco segue o período e a factory da página. Com uma factory escolhida, ele abre já no nível dela. Se a pessoa sobe para "Tudo" com a factory escolhida na página, o nível tudo mostra só essa factory, igual ao FinOps (o filtro da página corta tudo); decisão do coordenador. [pedido: "Adicione nesta página os mesmos filtros que temos nas demais"] Prova: SOMA-3 (com `factory`, o nível é `factory`). A troca de período não tem teste nesta folha: ver "Sem prova".
- **B-6** — O bloco diz, em uma frase, o que é um token e por que se lê muito mais do que se escreve. Texto na tela, nos três idiomas. [pedido: "poucos números"] (a frase ajuda a ler os números; D3 da spec) Prova: CM-1 (frase em português).
- **B-6b** — Nenhuma linha de texto do bloco passa de 66 letras (regra da aba, TH-12). A regra de CSS dos parágrafos do bloco é exatamente `.camadas p { overflow-wrap: anywhere; max-width: 42ch; }`: nenhum `max-width` maior que 42ch em parágrafo ou item de texto do bloco (60ch já reprovou: a frase ficou com 720 px). Se o código já na pasta tiver outro valor, troque por este. [pedido: "dá pra melhorar"] Prova: TH-12 (eval_2).
- **B-6c** — As variáveis `--tk-*` novas são declaradas só sob a raiz `.tk` da aba (`.tk .camadas { … }`, `:root:not([data-theme="light"]) .tk .camadas`, `:root[data-theme="dark"] .tk .camadas`), e `src/i18n/tokenomics.json` só ganha chaves: nenhuma chave existente sai. [pedido: "dá pra melhorar"] Prova: TKH-3 e RA-1 (eval_1).
- **B-7** — Funciona com teclado (R-12, marcado como P1 na spec) [pedido: "dá pra melhorar"]: Enter desce a partir da linha focada, Esc sobe, e o foco vai para a linha certa (a primeira linha do nível novo ao descer; a linha da factory de origem ao subir). Em 390 px nada rola para o lado, e o bloco sai em espanhol e inglês, sem o título em português. Prova: CM-2 (teclado), CM-3 (390 px, es e en).

## Onde mexer
1. `src/server/camadas.ts` (novo): `montaCamadas(db, { periodo, de?, ate?, factory?, camada?, agora })` devolve `{ nivel, caminho, total, linhas, quantas }`. Cada linha tem `id`, `nome` e a Soma: `chamadas`, `ferramentas`, `nova`, `gravada`, `relida`, `sai`, `raciocinio`, `nanoUsd` (nulo se nenhuma chamada tem preço) e `semPreco` (número de chamadas sem preço). Os tokens saem de uma agregação por execução (e por modelo, para o preço) no SQL; o preço é o de `priceCall` (`src/server/pricing.ts`). A factory de cada execução vem de `donasDe(db).dona` (`src/server/factories.ts:426`), e a conta das tarefas, da mesma função. O período é `periodRange` (`src/lib/period.ts:53`).
2. `src/server/metrics.ts` (muda, sem mudar número nenhum): (a) exportar `calls` (`metrics.ts:126`) e `metric` (`metrics.ts:182`), hoje locais, para a regra de preço e a de tokens; (b) tirar a regra "vencedora" de `dadosDoBloco` (`metrics.ts:1261-1267`) para uma função exportada, `tarefaVencedora(tarefas)`, que devolve, para cada execução, a tarefa do despacho mais novo (sem hora perde; empate, o número maior). `dadosDoBloco` passa a chamar essa função. `factories.ts` (`seguemATarefa`, `ganha`, linhas 222-239) dá o mesmo resultado; não muda.
3. `src/app/api/tokenomics/camadas/route.ts` (novo): `GET /api/tokenomics/camadas`. O período é validado como em `src/app/api/finops/route.ts` (lista `PERIODS` na linha 7 e a checagem da linha 18: `intervalo` exige `from` e `to`, formato `AAAA-MM-DD`; senão, 400). A factory vem de `lerRecorte` (`src/server/recorte.ts:29`), só o tipo `factory`; senão, 400. `camada` aceita `tudo` ou `f<id>` (o id com a mesma regra de `ID_DE_FACTORY`, `recorte.ts`); `t…` e `a…` respondem 400 nesta folha (ainda não existem). Sem `camada`: `factory` presente abre no nível `factory` dela; senão, `tudo`. A resposta é `reply((db) => …, request)`, como a de `/api/finops`: a conta roda na linha à parte (respostas prontas), e o site não fica esperando. `badRequest` vem de `src/server/runtime.ts`.
3b. `src/server/respostas-worker.ts` (muda): uma entrada em `ROTAS`, `["/api/tokenomics/camadas", camadas]`, com `import { GET as camadas }` de `@/app/api/tokenomics/camadas/route` (ao lado do import de `tokenomics`, linha 18; a entrada de `/api/tokenomics` é a linha 35). `src/server/runtime.ts` não muda: `reply` já faz a conta pronta a partir de `ROTAS`; a rota não entra no aquecimento `OITO` (`runtime.ts`, linhas 26 a 37), como pediu o coordenador.
4. `src/components/tokenomics/camadas.tsx` (novo): `CamadasEntraSai({ periodo, de, ate, factory, camada, mudaCamada })`. Lê `GET /api/tokenomics/camadas` com o período e a factory da página. Mostra as oito primeiras linhas (`[data-linha="<id>"]` em cada uma), cada barra com `[data-barra="entrou"]` ou `[data-barra="saiu"]` (no mesmo eixo, a partir de zero), a faixa "Só o que sai, em escala própria" com `[data-faixa="saiu"]` e "outra escala", o caminho no alto ("Tudo › Factory", com "‹ Voltar") e a frase do token. Todo número sai de `numero`, `int` ou `porcento` de `src/components/format.ts` (`numero` na linha 34, `int` na 69), com o número inteiro no `title`. Textos por `tk()` (tokenomics.json) ou `t()` (quando a chave já existe em outra tabela).
5. `src/components/tokenomics.css` (muda): classes `.camadas-*` só com tokens `var(--tk-*)`, claro e escuro, sem cor fixa.
6. `src/i18n/tokenomics.json` (muda): textos novos no formato `"Português": ["Espanhol", "Inglês"]` (ver "Rótulos").
7. `src/app/tokenomics/page.tsx` (muda): uma linha entre o fim da section `b3` (linha 212) e `<Centavo …/>` (linha 213): `<CamadasEntraSai …/>`, com `camada` lido de `useSearchParams` (a página já lê `tarefa` na linha 35) e `mudaCamada`, que grava `camada` no endereço com `history.pushState` (e não mexe em `factory` nem em `tarefa`).
8. Testes: `tests/unit/camadas.spec.ts` (novo), `tests/e2e/tokenomics-camadas.spec.ts` (novo), `tests/fixtures/idioma/tokenomics-camadas.arquivos` (novo, com o componente), e a ordem dos blocos em TH-1 (`tests/e2e/tokenomics-historia.spec.ts`) e TE-1 (`tests/e2e/tokenomics-equipe.spec.ts`), que passam a esperar `camadas` entre `b3` e `centavo`.

## Armadilhas
- Não chamar `finops()` na rota. O caminho atual do FinOps, com uma linha por chamada, leva de 2,5 s a 3,4 s para um período de 12 dias na cópia do banco; a rota tem de responder em até 1 s. A agregação em SQL (por execução, e por execução e modelo para o preço) leva uns 0,15 s para o uso e uns 0,2 s para as ferramentas; a conta de donas (`donasDe`) leva 1,4 s na primeira vez e fica guardada por 10 s.
- `donasDe` lê `meta.orca` (as tarefas) e o `factories.yaml`. Não recalcular a conta dentro de um laço; chamar uma vez por pedido.
- A chamada conta pela hora dela, não pela da execução: uma execução que termina antes da meia-noite pode ter chamadas depois dela.
- `fabrica_role` tem chamadas (contam no total do FinOps), mas não é linha; aparece só na soma de "Sem factory".
- `Sem factory` e `Ver todas ({n})` já existem em `src/i18n/principal.json`, e `parcial`, `Chamadas`, `Voltar` e `Tudo` em outras tabelas: reusar a chave, não repetir em `tokenomics.json` (`idioma.spec` reprova chave repetida).
- O mock da tela usa `page.route(/\/api\/tokenomics(\?.*)?$/)`; ele não pega `/api/tokenomics/camadas`. A rota nova tem o seu próprio mock.
- `static.spec.ts` reprova cor fixa em `.ts` e `.tsx`, `innerHTML` e shell. `adapter.spec.ts` reprova adapter específico em `src/components` e `src/app`; `src/server/camadas.ts` segue a mesma regra de `metrics.ts` (sem adapter).
- Os e2e usam o `.next` compilado: `npm run build` antes da trava.
- A rota é uma das respostas prontas: o `ROTAS` do worker precisa da entrada, senão a `reply` cai na conta da linha principal. Ela não entra no aquecimento (`OITO`): a primeira abertura de cada nível espera a conta.
- A página não rola para o lado: o bloco ocupa a largura da coluna, e os nomes longos cortam com reticências.

## Context
- O `tokenomics-historia` (TH-1) e o `tokenomics-equipe` (TE-1) fixam a ordem exata das seções; o `conferencia.py` deste contrato lista os e2e que tocam o bloco.
- A conferência com o banco real (o total do FinOps, dígito por dígito, e o tempo por nível) está na spec, fora do repositório. Os valores reais não entram neste contrato, nem nos testes.
- Cores: o gravado no cache é tom mais escuro do mesmo ciano, nunca hachura (hachura, nesta aba, quer dizer estimativa).
- Fonte de dinheiro: o que sai em dólar é estimativa em equivalente de API, não cobrança. Nesta folha, o custo de tabela aparece por linha, sem total em reais.

## Ciclo anterior

- causa: cores fora da raiz .tk e textos retirados na junção
- correcao: B-6c e eval_1 com os dois testes
- skill: factory-licoes

## Goal
Quem abre a aba Tokenomics vê quanto os agentes leram e escreveram, em tokens, por factory e por tarefa, com a soma fechando nos dois níveis e com o total igual ao do FinOps, e desce com um clique, sem sair do teclado, em três idiomas e dois temas.

## Rótulos
Novos em `src/i18n/tokenomics.json` (formato `"Português": ["Espanhol", "Inglês"]`):
- O que entra e o que sai
- Token é o pedaço de texto que o modelo lê ou escreve, e é por ele que se cobra. Ele relê o contexto a cada passo: por isso lê muito mais do que escreve.
- Tudo
- Entrou
- Saiu
- novo
- gravado no cache
- relido do cache
- raciocínio
- Ferramentas
- Custo de tabela
- Só o que sai, em escala própria
- outra escala
- Fora de tarefa
- Factory
- Tarefa

Reusados, sem repetir (já existem em outra tabela): "Sem factory", "Ver todas ({n})" (principal.json); "parcial", "Chamadas" (principal.json); "Voltar" (casca.json); "Tudo" (conversa.json). Se alguma dessas chaves faltar na tabela usada pela tela, o `idioma.spec` acusa; nesse caso usar a chave que já existe e não criar outra.

## Mensagens esperadas na base
- eval_1: `tests/unit/camadas.spec.ts` acusa `Cannot find module '../../src/server/camadas'` (medido na base, antes da implementação).
- eval_2: `#camadas` não aparece: CM-1 falha em `toBeVisible` por tempo; CM-2 e CM-3 pelo mesmo motivo. TH-1 e TE-1 falham na ordem (`camadas` não está na lista).

## Bordas
- entrada: n/a — a validação do período e da factory é a de `/api/finops` e de `lerRecorte`, que já têm teste próprio; esta folha não repete.
- legado: n/a — sem `meta.orca`, as execuções caem em "Fora de tarefa" pela mesma regra de SOMA-4; sem teste de banco vazio nesta folha.
- colisao: execução em duas tarefas conta na do despacho mais novo, uma vez só (tests/unit/camadas.spec.ts, SOMA-3); execução de uma factory sem tarefa não entra em outra (tests/unit/camadas.spec.ts, SOMA-4).
- tempo: chamada às 23h30 de 23/12 em São Paulo conta no dia 23, e a das 00h30 de 24/12 não conta (tests/unit/camadas.spec.ts, SOMA-1 e SOMA-5).
- falha: n/a — a rota só lê o banco; a resposta 400 para `camada` desconhecido não tem teste nesta folha (ver Sem prova).
- real: n/a — a conferência com o banco real é do dono, fora do repositório; nenhum dado real entra em teste.

## Success Criteria

```bash
# eval_1: tipos, a soma dos níveis (SOMA-1 a SOMA-5, num banco temporário com dados inventados) e as proibições de cor e de HTML cru (sem tela)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/camadas.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts tests/unit/tokenomics-historia.spec.ts tests/unit/revisao-idioma-aplicada.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o bloco, o nível, o endereço, o teclado, o 390 px e os três idiomas no navegador, com o build e a trava do e2e;
# inclui a ordem dos blocos (TH-1, TE-1), e os casos de largura e contraste da aba que o bloco novo atravessa (TH-12, TE-10, TA-3)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-camadas.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-acertos.spec.ts -g "CM-1|CM-2|CM-3|TH-1|TE-1|TH-12|TE-10|TA-3" --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, a soma de cada nível (tudo e factory), o total igual ao do FinOps, as regras de idioma e de cor, e a proibição de adapter na tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "o bloco, a ordem dos blocos, os dois níveis, o endereço, o voltar, o teclado, o 390 px e os três idiomas, no navegador (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 120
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

## Sem prova
- Tempo por nível com a cópia real: a rota não existe ainda. Medido na preparação, sem a rota: o FinOps atual passa de 1 s (2,5 s a 3,4 s); a agregação em SQL, sem a rota, leva cerca de 0,35 s no total. O tempo da rota nova é medido pelo dono, na cópia, depois da implementação. Não é prova automática (depende do banco).
- Troca de período (B-5): o bloco segue o período da página; nenhum teste da folha troca o período e confere o bloco.
- Toque e alvo de 44 px; 984 px; tema claro e escuro (B-7 e R-12): não há teste automático desta folha; a conferência visual é do Designer e do dono, na prévia.
- Escala: só a razão 124 para 1 é medida (CM-1, com a barra de 3 px e o início no zero). Eixo com outras razões não é medido em pixel.
- Fidelidade visual à direção do Designer (nota 9 ou mais): não há teste de pixel.
- Níveis tarefa, agente e chamada, o gráfico no tempo e a lista de chamadas: folha seguinte.

## Anti-Patterns
- Cor fixa em `.ts` ou `.tsx`, `innerHTML`, `dangerouslySetInnerHTML` ou shell.
- Chamar `finops()` ou uma linha por chamada para o total da rota: é o caminho que passa de 1 s.
- Repetir uma chave que já existe em outra tabela de `src/i18n`.
- Mudar número em `metrics.ts` ao tirar a regra vencedora: a conta é a mesma (SOMA-1 a SOMA-5 e os testes atuais do bloco).
- Editar teste existente para passar, fora de TH-1 e TE-1 (a ordem dos blocos); mudar SOMA-1 a SOMA-5 ou CM-1 a CM-3 para passar.
- Mostrar zero onde falta preço ou dado: "parcial" ou "sem dado".
- Mostrar o texto lido ou escrito de uma chamada nesta tela (isso é da aba Traces).

## Do-Not-Touch
- `src/server/factories.ts` (`donasDe`, `seguemATarefa`, `ganha`: só reuso)
- `src/server/recorte.ts` (`lerRecorte`: só reuso)
- `src/server/runtime.ts` (`reply`, `badRequest`, `now`: só reuso)
- `src/server/pricing.ts` (`priceCall`: só reuso)
- `src/server/tarefas.ts`
- `src/server/prontas.ts` (a conta pronta: só reuso)
- `src/server/db.ts`
- `src/app/api/finops/route.ts`
- `src/lib/period.ts`
- `src/components/format.ts`
- `src/components/tokenomics/centavo.tsx`
- `src/components/tokenomics/saiu.tsx`
- `src/components/tokenomics/filtro.ts`
- `src/i18n/principal.json`
- `src/i18n/casca.json`
- `src/middleware.ts`
- `config/prices.json`
- `tests/unit/helpers.ts`
- `tests/e2e/app.ts`
- `tests/e2e/tokenomics-dados.ts`
- `tests/fixtures/make.ts`
- `tests/fixtures/expected.json`

## Open Questions
(nenhuma: as decisões do coordenador estão em B-1, B-5 e Onde mexer)

## Papéis
- supervisor: Renata | agentspec:architect:genai-architect
- worker: Hugo | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)
