---
id: T-20261222-ponto-de-partida-c2
title: "Desempenho mostra o prazo e o modelo com que cada trabalho começa"
titulo: "Desempenho: visão Ponto de partida"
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
  - src/i18n/desempenho.json
  - src/server/desempenho.ts
  - src/server/etapas.ts
  - src/components/Desempenho.tsx
  - src/components/desempenho-causas.css
creates_paths:
  - src/server/partida.ts
  - src/components/DesempenhoPartida.tsx
  - src/components/desempenho-partida.css
source_note: "F18a ponto-de-partida"
created: 2026-12-24T12:50:15Z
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
accepted_at: 2026-12-24T13:27:23Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Flora
signed_off_at: 2026-12-24T13:12:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f82a14e9a8b30a981f8fba5b0ab32d89d56c6b85cbf0407baf471f2d1734a851
accepted_tier: 1
accepted_attempt_id: d292bc87-84e1-4ce0-b21f-6cc482434e82
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f82a14e9a8b30a981f8fba5b0ab32d89d56c6b85cbf0407baf471f2d1734a851
acceptance_record_digest: sha256:c1a374625503e8d17ad2c183067ae2fbb432e422c9140aa58eb70990ea58a7fe
---
Papel: worker Lina | especialista-telas; leia a definição dela e atue como tal.

# Desempenho mostra com que modelo cada tipo de trabalho começa e em quanto tempo fica pronto

## Ciclo anterior

- causa: o contrato e tres testes estavam errados: a tela nao corta em 8, o teste media antes da pagina carregar e a 984 o trilho nao podia mudar; AT-7c ja media 4 px a mais na base
- correcao: testes corrigidos e provados contra o codigo guardado; contrato libera o ajuste a 984 e os textos em desempenho.json
- skill: task-spec

## Goal
Em uma tabela, o dono vê com que modelo cada tipo de trabalho começa, em quanto tempo fica pronto e o que uma lição mudou nisso.

## Context
O registro da Factory (`factory/runs.jsonl`) já grava `grupo` e `receita`; a aba Desempenho tem três visões (Lições, Causas, Tarefas). Esta folha soma a quarta.

## Pedido do dono
"como aplicar automaticamente as lições para os próximos loops, agrupando tarefas semelhantes" e "A aba Performance precisa ser mais útil [...] Ali precisa estar o suprassumo das informações sobre essas melhorias" (24/12). Frase de aceite: em uma tabela, o dono vê com que modelo cada tipo de trabalho começa, em quanto tempo fica pronto e o que uma lição mudou nisso.

## Behavior
- **B-1** — Quarta visão "Ponto de partida" (`?visao=partida`), com uma linha por tipo com 8 partes ou mais no período, da que mais aparece à que menos (empate pelo código do grupo). O número no botão é o de linhas. [pedido: "Ali precisa estar o suprassumo das informações"]
- **B-2** — Cada linha: tipo ("Tela, pequena"), "Começa com" (modelo em negrito e esforço), "Partes feitas", "Aceitas na 1ª tentativa" (% = primeira / partes, arredondada) e "Tempo até ficar pronta" (barra de 0 ao maior "8 de 10", traço na metade, os dois valores). [pedido: "como aplicar automaticamente as lições"]
- **B-3** — Parte = mesmo projeto e mesmo nome sem o final `-c<n>` ou `-d`…`-z`; o tipo e o "começa com" são os da 1ª rodada. Aceita na 1ª: a 1ª rodada tem `accepted: true` e um executor só. Tempo = soma de `ciclo_s - espera_vaga_s - pausa_s` das rodadas até a 1ª aceita, inclusive. Sem um desses campos, ou sem aceite, a parte não tem tempo (nunca zero). Mediana e p80 pelo valor observado mais próximo (posto `ceil(n·p)`). [pedido: "agrupando tarefas semelhantes"]
- **B-4** — O modelo é o da conversa do WORKER (`executores[0].sessao` é uma execução do painel), e não o apelido `modelo` do registro. Sem a conversa: "não registrado". A dica da célula diz "{n} de {m} primeiras rodadas". [pedido: "agrupando tarefas semelhantes"]
- **B-5** — Receita do grupo (fato `receita` em `licoes.jsonl`): vale a de maior versão (`v10` > `v9`), com o último fato dela. `em-teste` → "em teste desde {data}: {n} com ela, {m} sem"; `ajudou` → "desde {data}, {tempo} a menos"; `saiu` ou `nao_ajudou` → "saiu em {data}: {motivo}"; outro estado → nada. A lição (frase `regra` do fato `licao_especialista` de mesmo `id`) abre ao clique. Sem receita, nada de ganho. [pedido: "como aplicar automaticamente as lições"]
- **B-6** — Partes sem `grupo`, ou com grupo fora dos 15 (`tela|dado|banco|ferramenta|texto` × `XS|S|M`), não entram em linha e somam `fora`: "{n} partes de antes ficaram fora: a Factory ainda não gravava o tipo.". [pedido: "agrupando tarefas semelhantes"]
- **B-7** — Segue factory, período (fim da parte), idioma e tema. Sem linha: "Nenhum tipo de trabalho tem 8 partes neste período.". [pedido: "A aba Performance precisa ser mais útil"]
- **B-8** — A 1272 × 649 com até quatro linhas não rola; a 984 o trilho segue numa linha (44 px); a 390 os quatro botões ficam em duas linhas de dois, sem folga entre elas (o grupo de visões passa de 44 para 82 px), e nada rola para o lado. [pedido: "A aba Performance precisa ser mais útil"]

## Onde mexer (arquivo e função)
1. `src/server/partida.ts` (novo, função pura, sem ler banco nem arquivo): os tipos e `partidaDe(rodadas, receitas, {periodo, factory})` exatamente como `tests/unit/partida.spec.ts` usa. `Rodada = {projeto, folha, grupo?, inicio, fim|null, aceita, executores: number, cicloS?, esperaVagaS?, pausaS?, receita?: {versao: string, lado: "atual"|"nova"}|null, modeloGravado, modeloConversa|null, esforcoConversa|null, fabrica|null}`; `Receita = {grupo, versao: string, estado: string, hora, motivo|null, licao: string|null}`; `Partida = {linhas: {grupo, modelo, esforco, partes, primeira (contagem), metadeMin, oitoMin, vezes, receita: {versao, estado: "em-teste"|"em-uso"|"saiu", desde (hora do último fato), com, sem, quedaMin, motivo, licao}|null}[], fora}`. `com` = partes do grupo, de qualquer período e factory, com `lado: "nova"` e a versão da receita; `sem` = `lado: "atual"`; as duas só a partir da hora do 1º fato dessa versão. `quedaMin` = mediana(sem) − mediana(com), só em `em-uso` e quando maior que 0; senão `null`. Parte com `fim` nulo (em andamento) fica fora. `esforco` é o da conversa mais comum do modelo vencedor; empate de modelo, o nome menor.
2. `src/server/etapas.ts`: `ciclosDoMedidor` é exportada e passa a carregar também a linha crua, sem filtrar tamanho (o filtro XS/S vai para `etapasPorTarefa`, que aceita os ciclos já lidos); exporte o que dá a tarefa de uma sessão (`donoDasEtapas` com seus despachos). Cada `runs.jsonl` é lido **uma vez** por resposta. O resultado de `etapasPorTarefa` não muda.
3. `src/server/desempenho.ts`, `desempenho()`: monta as `Rodada[]` a partir desses ciclos (`grupo`, `receita`, `ciclo_s`, `espera_vaga_s`, `pausa_s`, `accepted`, `executores`, `modelo`, `started_at`, `ended_at`), o modelo da conversa pelo `run` cujo `external_id` é a sessão (a coluna de modelo que o painel já usa na lista de execuções; o esforço é `executores[0].esforco` quando a conversa existe), a factory pela tarefa da sessão do SUPERVISOR (`factoryDaTarefa`), e as receitas de `licoes.jsonl` na mesma pasta de `desempenho.jsonl` (`FABRICA_DESEMPENHO_DIR`; arquivo ausente = sem receitas; ilegível = sem receitas e aviso `sem-arquivo`, uma vez). A resposta ganha `partida`; nenhum campo de hoje muda.
4. `src/components/DesempenhoPartida.tsx` e `desempenho-partida.css` (novos): a amostra aprovada é código em `~/.local/state/professor/270/tela.css` (classes `.ap-rec.r`, `.ap-tempo`, inclusive `.w984` e `.w390`) e `tela.js`, função `receitas`: copie medidas, não textos. Cores só por token, as das barras da visão Causas. Testids exatamente os de `tests/e2e/partida-tela.spec.ts`. Modelo por `modeloCurto`, números por `components/format.ts`, papéis em maiúsculas. A nota (`partida-nota`): "Modelo do WORKER na primeira rodada do tipo: o que trabalhou de verdade.". O rodapé: "Barras de 0 a {max} min, contando as partes refeitas e sem a espera por vaga.". A tela ignora linha de grupo desconhecido.
5. `src/components/Desempenho.tsx`: `VISOES` ganha `["partida", "Ponto de partida"]`, a contagem e o ramo. `desempenho-causas.css`: até 600 px `.dc-visoes` vira grade de duas colunas, altura 82 px (padding 3, botões de 38, sem folga entre linhas). Entre 700 e 1199,9 px o trilho tem que seguir numa linha só com os quatro botões: `.dc-visoes button { padding: 0 10px }` e `.desempenho-trilho .desempenho-filtros button { padding: 0 9px }`, como a amostra (`.w984`). Acima disso nada muda.

## Código que já existe
O ciclo anterior deixou o código quase pronto, e ele é posto na sua pasta logo no começo do laço: confira com `git status`, **não reescreva**, só complete o que os itens 5 e 6 pedem e o que o eval acusar.
6. `src/i18n/desempenho.json` (já existe; acrescente nele, e **não** crie `partida.json` nem um `t` próprio: se o código recebido tiver os dois, apague o JSON novo e a função `tp` e use `t` de `@/lib/idioma`), pt: [es, en]: Ponto de partida [Punto de partida, Starting point]; Tipo de trabalho [Tipo de trabajo, Type of work]; Começa com [Empieza con, Starts with]; Partes feitas [Partes hechas, Parts done]; Tempo até ficar pronta [Tiempo hasta quedar lista, Time until done]; metade em [la mitad en, half within]; 8 de 10 em [8 de cada 10 en, 8 in 10 within]; Tela [Pantalla, Screen]; Dado [Dato, Data]; Banco [Base de datos, Database]; Ferramenta [Herramienta, Tool]; Texto [Texto, Text]; mínima [mínima, tiny]; pequena [pequeña, small]; média [mediana, medium]; "em teste desde {data}: {n} com ela, {m} sem" [en prueba desde el {data}: {n} con ella, {m} sin | in trial since {data}: {n} with it, {m} without]; "desde {data}, {tempo} a menos" [desde el {data}, {tempo} menos | since {data}, {tempo} less]; "saiu em {data}: {motivo}" [salió el {data}: {motivo} | dropped on {data}: {motivo}]; a frase de `fora` [{n} partes anteriores quedaron fuera: la Factory aún no guardaba el tipo. | {n} earlier parts were left out: the Factory did not record the type yet.]; a de zero linhas [Ningún tipo de trabajo tiene 8 partes en este período. | No type of work has 8 parts in this period.]; a do rodapé [Barras de 0 a {max} min, contando las partes rehechas y sin la espera por turno. | Bars from 0 to {max} min, counting redone parts and without the wait for a slot.]; a da nota [Modelo del WORKER en la primera ronda del tipo: el que de verdad trabajó. | WORKER model in the type's first round: the one that actually did the work.]; "{n} de {m} primeiras rodadas" [{n} de {m} primeras rondas | {n} of {m} first rounds]. Chave que já existe em outro JSON ("não registrado", "Lição", "Aceitas na 1ª tentativa") se reusa, sem repetir.

## Bordas
- entrada: grupo desconhecido conta em `fora`, sem derrubar a aba (tests/unit/partida.spec.ts e tests/e2e/partida-tela.spec.ts)
- legado: linha sem `grupo` entra em `fora`; rodada sem espera gravada não tem tempo (tests/unit/partida.spec.ts, eval_1)
- colisao: duas receitas do mesmo tipo, vale a de maior versão; `-a` e `-b` são partes distintas (tests/unit/partida.spec.ts, eval_1)
- tempo: parte em andamento não entra; período pelo fim; lados da receita a partir do 1º fato (tests/unit/partida.spec.ts, eval_1)
- falha: sem lições, a tabela sem receitas; resposta 500 mostra o erro da página (tests/unit/partida-rota.spec.ts e tests/e2e/partida-tela.spec.ts)
- real: a conta refeita à parte sobre os `runs.jsonl` reais, na prévia, pela SUPERVISORA (tests/unit/partida-rota.spec.ts usa a forma real do registro)

## Success Criteria

```bash
# eval_1: tipos, a conta, a ligação na rota, as etapas, o desempenho e as traduções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 npx vitest run tests/unit/partida.spec.ts tests/unit/partida-rota.spec.ts tests/unit/etapas.spec.ts tests/unit/desempenho-rota.spec.ts tests/unit/desempenho-factory.spec.ts tests/unit/spec-lida.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a visão nova, o trilho com quatro botões e as medidas a 390
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && set -o pipefail && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/partida-tela.spec.ts tests/e2e/aprendeu-tela.spec.ts tests/e2e/desempenho-causas.spec.ts tests/e2e/desempenho-tela.spec.ts -g "PP-|AT-7|AT-8|PG-4|DC-2|DT-6" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conta de cada tipo, a ligação na rota e as traduções (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a visão Ponto de partida e o trilho com quatro botões, nas três larguras (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-5, B-6, B-7, B-8]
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
- supervisor: Flora | agentspec:architect:genai-architect
- worker: Lina | especialista-telas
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
