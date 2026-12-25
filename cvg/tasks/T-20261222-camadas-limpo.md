---
id: T-20261222-camadas-limpo
title: "Tokenomics: o que entra e o que sai, nos níveis tarefa, agente e chamada, e o gráfico no tempo"
titulo: "O que entra e o que sai: tarefa, agente e tempo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-camadas-primeiro-e]
supersedes: (none)

touches_paths:
  - src/server/camadas.ts
  - src/app/api/tokenomics/camadas/route.ts
  - src/server/traces.ts
  - src/server/metrics.ts
  - src/components/tokenomics/camadas.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
  - src/app/tokenomics/page.tsx
creates_paths:
  - src/server/camadas-tempo.ts
  - src/components/tokenomics/camadas-grafico.tsx
source_note: "F18a camadas-fundo"
created: 2026-12-25T07:17:28Z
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
accepted_at: 2026-12-25T16:39:38Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-25T16:27:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0a4745d89fbc8024bc4d8b8105a6657a2acf0c005dc094ad59b20ea4b9043a6a
accepted_tier: 1
accepted_attempt_id: 01e7ebf2-2f44-450f-87e3-994a8c7351a1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0a4745d89fbc8024bc4d8b8105a6657a2acf0c005dc094ad59b20ea4b9043a6a
acceptance_record_digest: sha256:971e834c5cf80b2290604913ebcfca083691694a357963b15831df8d99ab0ff3
---
Papel: worker Alice | especialista-telas.

# Tokenomics: o que entra e o que sai, nos níveis tarefa, agente e chamada (e o gráfico no tempo)

## Pedido do dono
- "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular." (pedido do dono, 24/12/2026)
- "Adicione nesta página os mesmos filtros que temos nas demais, para o relatório ser orgânico em relação ao tempo" (pedido do dono, 24/12/2026, mensagem seguinte)
- "você fez um conteúdo bom, mas dá pra melhorar." (pedido do dono, 24/12/2026)

Fonte: a spec `SPEC_F92_TOKENOMICS_CAMADAS.md` (fora do repositório), itens R-2, R-6, R-8, R-10 e A-3 a A-6, e a direção do Designer, item C. Esta folha é a segunda. A folha 1 (`camadas-primeiro-e`, PR #473, já no `painel-v1`, base desta revisão) entregou os níveis tudo e factory, o Esc, o "Voltar" e a faixa "outra escala"; ela já passa `camada` e `mudaCamada` da página para o bloco. Esta folha acrescenta os três níveis de baixo, o gráfico no tempo, a paginação das chamadas e o endereço completo. Os testes da folha 1 (SOMA-1 a SOMA-5 e CM-1 a CM-3) passam como estão, e nenhum deles muda.

Revisão da coordenação (25/12, medida na cópia do banco do dono com carga 11): a maior tarefa tem 626 agentes, e `sessaoUma` (ou `runDetail`) custa 65 ms por execução, 39 s no nível. Por isso o nível de tarefa e o de agente não leem nada por execução: o nome, o papel e a especialidade vêm em lote (B-12), a conta de donas fica guardada no processo (B-13), e a lista tem seis linhas inteiras em 1272 × 649 (B-14). A folha `camadas-seis-rapido` (worker Davi) mexe em `src/server/runtime.ts` e no `.camadas-lista` do CSS, e entra antes desta: o branch junta o `painel-v1` com ela antes de assinar.

## Behavior
- **B-1** — Nível tarefa: `camada=t<n>` (a tarefa) e `camada=f<id>.fora` (fora de tarefa, dentro da factory) listam as execuções (agentes) com papel, nome, especialidade, modelos, link ao trace e os números de cada uma: chamadas, ferramentas, tokens novos, gravados, relidos, saídos, raciocínio, custo de tabela e "parcial". Uma execução que esteve em duas tarefas conta só na do despacho mais novo; a `fabrica_role` não vira agente. [pedido: "números reais in and out que temos a cada layer"] Prova: NV-1, NV-2, NV-4, NV-11 (eval_1); CF-1 e CF-2 (eval_2).
- **B-2** — Nível agente: `camada=a<id>` lista as chamadas da execução de 25 em 25 (`pagina`, padrão 1), em ordem de hora. Cada chamada diz a hora (no fuso de São Paulo), o modelo, os tokens, o custo de tabela (nulo se o modelo não tem preço) e o link `/traces/<execução>?span=m<id da linha em usage>`, que é o texto na aba Traces. A resposta diz `pagina` e `paginas`. O nível de agentes mostra oito linhas e "Ver todas (n)"; as chamadas mostram 25 e "Próximas {n}" para a página seguinte. [pedido: "até o mais granular"] Prova: NV-12 (eval_1); CF-1, CF-2 (eval_2).
- **B-3** — Cinco cliques de tudo até o texto da chamada: factory, tarefa, agente, chamada (a linha abre no lugar) e o link para a aba Traces. O endereço guarda o nível em `camada` (`tudo`, `f<id>`, `f<id>.fora`, `t<n>`, `a<id>`) e não mexe em `factory` nem em `tarefa`. Recarregar abre no mesmo nível; o voltar do navegador sobe um nível; Esc sobe um nível em qualquer nível que não seja tudo, e o foco volta à linha de origem. [pedido: "gráficos interativos"] Prova: CF-1 (eval_2); NV-1 (eval_1, a caminho de cada nível).
- **B-4** — A soma das linhas de um nível é o total do nível de cima, nos quatro degraus (tudo, factory, tarefa, agente), também com 40 tarefas e um agente de 130 chamadas. A igualdade com o total do FinOps é a da folha 1 (SOMA-1 e SOMA-2), e não se repete aqui. [pedido: "números reais in and out"] Prova: NV-3, NV-10 (eval_1).
- **B-5** — Falta de dado é `null`, nunca zero nem texto vazio: papel e especialidade de uma execução sem declaração; custo de uma chamada cujo modelo não tem preço (e a linha que a soma diz "parcial"). [pedido: "números reais in and out"] Prova: NV-4 e NV-9 (eval_1).
- **B-6** — Gráfico no tempo, com dois painéis, o que entrou e o que saiu, no mesmo eixo de tempo e a partir de zero na mesma escala. Em Hoje (`periodo=dia`) são 24 barras por hora de São Paulo, com zero onde não houve chamada; nos outros períodos, inclusive o intervalo, um balde por dia, também com zero preenchido. O gráfico é do nível em que a pessoa está, e a soma das barras é o total desse nível. [pedido: "gráficos interativos"] Prova: NV-6 (eval_1); CF-3 (eval_2).
- **B-7** — Clicar num dia do gráfico leva a página para ele: o período vira intervalo com o mesmo dia em "de" e "até" (pelo `irPara` da página). Em Hoje as horas não são botões. [pedido: "gráficos interativos"] Prova: CF-3 (eval_2).
- **B-8** — Trocar de período mantém o nível se ele tem dado. Sem dado, o bloco diz "Não há dado neste período para este nível" e oferece "Voltar", que sobe um nível. [pedido: "para o relatório ser orgânico em relação ao tempo"] Prova: NV-7 (eval_1); CF-4 (eval_2).
- **B-9** — Teclado e celular: Enter desce a partir da linha focada e põe o foco na primeira linha do nível novo; Esc sobe. Em 390 px nada rola para o lado, e o bloco sai em espanhol e inglês sem o título em português. [pedido: "dá pra melhorar"] Prova: CF-5 (eval_2).
- **B-10** — Entrada: `camada` fora das formas acima (por exemplo `t`, `a-1`, `tfora`, `f.fora`, `fpadaria.dentro`) ou `pagina` que não é inteiro maior que zero responde 400 antes de qualquer conta. Execução que não existe, ou que é `fabrica_role`, não tem nível: a conta devolve `undefined` e `responde` (já em `runtime.ts`) responde 404. [pedido: "dá pra melhorar"] Prova: NV-8, NV-4 (eval_1).
- **B-11** — Nenhuma linha do bloco passa de 66 letras. A largura do parágrafo principal não é escrita em `ch`: o teste mede no navegador uma sonda de 66 letras "n" na fonte do parágrafo e exige que o parágrafo não passe dela; o `max-width` em `ch` da folha 1 sai do CSS e o valor em px sai dessa medição. As cores vêm só de tokens (`var(--tk-*)`), no claro e no escuro, e o gravado no cache é um tom mais escuro do mesmo ciano, nunca hachura. [pedido: "dá pra melhorar"] Prova: CF-5 (eval_2), e a varredura de cor fixa de `static.spec.ts` (eval_1).
- **B-12** — Nome, papel e especialidade de cada agente do nível vêm em lote e são os da aba Traces: a mesma linha que a lista de Traces daria a essa execução (o nome segue a folha; a especialidade é o último trecho depois de `:`). Nada de `runDetail`, `sessaoUma`, `vinculo`, `nomeDoTrace` nem leitura de eventos por execução. Alvo: nível de tarefa com 626 agentes em até 300 ms, fora das donas. [pedido: "dá pra melhorar"] Prova: NV-13 (eval_1); o tempo, na cópia (Sem prova).
- **B-13** — A conta de donas (`donasDe` e `donoDasSessoes(db, true)`) fica guardada no processo: os níveis de tarefa e de agente usam a última, e só a refazem quando a tarefa, a factory ou a execução pedida não está nela, ou quando passou de `VELHA_MS` (10 min, de `prontas.ts`) desde a última conta. A conta fica guardada por conexão de banco (`WeakMap` por `db`), para que duas bases de teste não se misturem. A contagem de ferramentas desses níveis olha só as execuções pedidas, pelo índice `event_run`, e não varre `event` por `ts`. [pedido: "dá pra melhorar"] Prova: NV-14 e NV-15 (eval_1; o prazo de 10 min).
- **B-14** — A lista de agentes em 1272 × 649 mostra seis linhas inteiras, sem rolagem própria, em duas colunas (a regra da folha `camadas-seis-rapido`, que entra antes); em 390 px, uma coluna. [pedido: "dá pra melhorar"] Prova: CF-6 (eval_2).

## Onde mexer
Dez arquivos fora de `tests/` (oito que já existem e dois novos). Nenhum outro.

1. `src/server/camadas.ts` (muda): `montaCamadas(db, q)` ganha `camada` `t<n>`, `f<id>.fora` e `a<id>`, e o parâmetro `pagina` (padrão 1). Devolve `undefined` para execução inexistente ou `fabrica_role`. A resposta ganha `pagina`, `paginas` (só no nível de agente; nos outros, `null`) e `noTempo` (de `camadas-tempo.ts`). Cada linha de execução leva `papel`, `especialista` (o último trecho depois de `:`, como em Traces), `modelos` (lista) e `trace`; cada chamada leva `id` (a linha em `usage`), `em`, `modelo`, `trace`, a Soma e `semPreco`. A tarefa de cada execução vem de `tarefaVencedora` (`metrics.ts`, já exportada). Nomes, papel e especialidade vêm em lote, para os ids pedidos: `identidadesDasExecucoes` (de `traces.ts`) e `resumoDasExecucoes` (de `metrics.ts`); nenhuma leitura por execução (B-12). A conta de donas (`donasDe(db)` e `donoDasSessoes(db, true)`) fica guardada no processo: os níveis de tarefa e de agente usam a última e só a refazem quando a tarefa, a factory ou a execução pedida não está nela, ou quando passou `VELHA_MS` (10 min, de `prontas.ts`) desde a conta (B-13). A conta fica num `WeakMap` por conexão de banco. Os níveis de baixo consultam só o que pediram: o de tarefa, as execuções dela (filtro `run_id IN (...)` no `tokensPorExecucao`, e as ferramentas delas pelo índice `event_run`); o de agente, as chamadas dessa execução, uma página de 25 por consulta (`ORDER BY ts, id`, `LIMIT 25 OFFSET`), a soma dela por um `GROUP BY` só dessa execução e as ferramentas pelo `event_run`. Os níveis tudo e factory seguem como estão na folha 1.
2. `src/server/camadas-tempo.ts` (novo): `noTempo(db, { runs?, de, ate, periodo })`. Agrega entrou, saiu e chamadas com `GROUP BY strftime('%Y-%m-%dT%H', ts)` (hora UTC; sem `runs`, todas; com `runs`, só as execuções pedidas). No código, cada hora UTC vira o balde de São Paulo com `bucketKey(new Date(hora + ':00:00Z'), 'hour' | 'day')`, e os baldes de um mesmo dia somam. Hoje, 24 baldes do dia de São Paulo; os outros períodos, um balde por dia do período, com zero onde falta. Não se usa `substr(ts, 1, 10)` para dia: o dia de São Paulo não é o dia UTC.
3. `src/app/api/tokenomics/camadas/route.ts` (muda): `camada` aceita `tudo`, `f<id>`, `f<id>.fora`, `t<n>` e `a<n>`; o id de factory segue a regra de `ID_DE_FACTORY` (`^[a-z0-9]+(?:-[a-z0-9]+)*$`, const local de `recorte.ts`, não exportada: a rota repete a regra); `pagina` inteiro maior que zero (senão, 400). A rota já está em `ROTAS` (`respostas-worker.ts`), e o 404 de `undefined` vem de `responde`. A validação do período e da factory continua a da folha 1.
4. `src/server/traces.ts` (muda): acrescenta `identidadesDasExecucoes(db, ids)`, que devolve, para cada id, `name`, `papel` e `especialista` iguais aos da tabela de Traces (`tabelaDeTraces`). Usa a mesma conta: `identidadeDe` e `nomeResolvido` (locais, sem export), `papeisDoGrafo` sobre as execuções sem `fabrica_role` (o mesmo conjunto da tabela; com outro conjunto, o papel de quem tem pai fora do lote sai diferente), `folhaDaSessao` com `tarefas` e `pais` lidos uma vez, `dadosDaFabrica` uma vez e `donoDasSessoes(db, true)` uma vez. Nenhuma leitura por execução: nada de `runDetail`, `sessaoUma`, `vinculo` ou `nomeDoTrace` no nível. `tabelaDeTraces` não muda.
5. `src/components/tokenomics/camadas.tsx` (muda): os níveis de tarefa, de agente e de chamada; a linha de chamada abre no lugar e mostra "Ver o texto na aba Traces" com o link; "Ver todas (n)" nos níveis de oito linhas; "Próximas {n}" nas chamadas; o bloco "Não há dado" com "Voltar"; Esc sobe em qualquer nível que não seja tudo. O endereço monta-se assim: a linha de factory vira `f<id>`, a de tarefa `t<n>`, a de execução `a<id>`, e a de "Fora de tarefa" `f<id>.fora`; "Sem factory" não desce. Recebe `irPara` além das props da folha 1 (`periodo`, `de`, `ate`, `factory`, `camada`, `mudaCamada`).
6. `src/components/tokenomics/camadas-grafico.tsx` (novo): dois painéis, `[data-grafico="entrou"]` e `[data-grafico="saiu"]`, com o mesmo eixo de tempo; os dias são `button[data-dia]` (clicáveis, chamam `irPara`) e as horas, `span[data-hora]`. O gráfico entra dentro de `section#camadas`, sem `section` nova.
7. `src/components/tokenomics.css` (muda): classes `.camadas-*` novas e a largura do parágrafo medida (B-11); só tokens `var(--tk-*)`.
8. `src/i18n/tokenomics.json` (muda): os textos novos, no formato `"Português": ["Espanhol", "Inglês"]`.
9. `src/app/tokenomics/page.tsx` (muda): uma prop, `irPara={escolheDatas}`, no `<CamadasEntraSai …/>` que já existe (linha 236). `escolheDatas` já existe na página e já leva ao intervalo de um dia. Nada mais na página.
10. `src/server/metrics.ts` (muda, só a função nova): `resumoDasExecucoes(db, ids)`, o `runSummaries` restrito aos ids pedidos: linhas de `run` com `WHERE id IN (...)`, modelos por uma consulta `usage ... WHERE run_id IN (...)`, `judgments(db)` e `spawnedIds(db)` uma vez cada. Mesmos campos do resumo. Nenhuma outra linha de `metrics.ts` muda (`runSummaries`, `runDetail` e `tarefaVencedora` ficam como estão).

Tempo: a folha mede e diz, na entrega, o tempo de cada nível na cópia do banco do dono (só leitura). O alvo é até 1 s por nível, na primeira abertura; a volta a um nível visto é na hora (cache de `prontas`).

## Armadilhas
- A chamada das 23h30 de 23/12 em São Paulo tem `ts` 24/12 02h30 UTC: o dia dela é 23. Use a chave de `bucketKey`, nunca `substr(ts, 1, 10)` para o gráfico. Cobre NV-6.
- `fabrica_role` tem chamadas e entra na soma de "Sem factory", mas não é agente: não entra em nenhuma lista de execução. "Sem factory" não tem nível abaixo; a linha não tem endereço.
- `papel` e `especialista` ausentes são `null` (não `""`). O `especialista` do `run` pode vir com `agentspec:...:...`: a especialidade é o último trecho.
- A tarefa 101 não lista a execução 2 (ela é da 102, despacho mais novo): a regra vem de `tarefaVencedora`, não de `edge` direto.
- Hoje tem 24 barras, mesmo com a hora atual antes do fim do dia: os baldes são do dia inteiro, e as horas sem chamada ficam com zero.
- Clicar num dia leva a um intervalo de um dia: o gráfico desse período tem um balde (o dia), e não 24 horas. Só Hoje tem horas.
- `sessaoUma`, `vinculo`, `nomeDoTrace` e `runDetail` leem os eventos da execução: 65 ms cada, 39 s para 626 agentes (medido na cópia). Nenhum deles entra no nível.
- A rota `camadas` não entra no aquecimento `OITO` (`runtime.ts`), como na folha 1: a primeira abertura de um nível espera a conta.
- Os textos `Voltar`, `Execução`, `Modelo`, `Hora`, `Tudo`, `Chamadas`, `Ver todas ({n})`, `Sem factory`, `parcial`, `Ferramentas`, `Custo de tabela` e `‹ Voltar` já existem em outras tabelas de `src/i18n`: reuse a chave, não repita em `tokenomics.json` (`idioma.spec` reprova chave repetida).
- O mock do e2e de `/api/tokenomics` (sem `/camadas`) não pega a rota nova: cada teste mocka `/api/tokenomics/camadas` pelo `camada`, `periodo` e `pagina` da URL.
- Os e2e usam o `.next` compilado: `npm run build` antes da trava.

## Context
- O nível é o que a página está mostrando; o período e a factory do topo filtram tudo, como no FinOps. Quando a factory está escolhida, o nível tudo mostra só ela.
- Dólar é estimativa em equivalente de API, não cobrança. Os números de custo saem por linha, com "parcial" onde falta preço, e sem total em reais.
- Os números reais (a cópia do banco do dono) não entram em contrato, teste nem commit. A conferência com eles é do dono e fica fora do repositório.

## Decisões provadas num protótipo (25/12; todos os casos de tela passaram com elas)

Estas valem sobre o que "Onde mexer" disser em contrário, e sobre o `history.pushState` da folha 1.

- `mudaCamada` (page.tsx) usa `router.push(url, { scroll: false })` de `next/navigation`: com `history.pushState`, um Esc dado enquanto o Next restaura a entrada anterior se perde.
- `muda` (page.tsx) mantém `camada` no endereço quando a factory não mudou (trocar de período não perde o nível).
- Ao subir, o foco vai para a linha do último item do caminho; só a resposta do nível pedido consome o foco.
- A resposta sem `noTempo` não quebra a tela (`?? []`).
- Abaixo do nível tudo, o parágrafo sobre token fica só para leitor de tela; a largura máxima dele é 29em.
- Na linha de agente, papel, especialidade e modelo entram no mesmo bloco de medidas.
- As barras do gráfico anulam o estilo genérico de botão da aba (altura mínima, borda, fundo), e a coluna é uma grade com o rótulo embaixo.

Base: o `painel-v1` de 25/12 às 13:20, em branch limpo.

## Ciclo anterior

- causa: a entrega recusou o branch antigo, que carregava commit verde de ciclo abandonado sem contrato visível
- correcao: branch limpo saído do painel-v1, contrato assinado antes do código; contrato, testes e código iguais
- skill: factory-licoes

## Goal
Quem está na aba Tokenomics chega, com cinco cliques e sem sair do teclado, da factory até o texto de uma chamada na aba Traces; vê o que entrou e saiu em cada degrau, com a soma fechando; e acompanha o ritmo no gráfico do tempo, que leva ao dia clicado.

## Rótulos
Novos em `src/i18n/tokenomics.json` (formato `"Português": ["Espanhol", "Inglês"]`):
- Próximas {n}
- Não há dado neste período para este nível
- Ver o texto na aba Traces
- Entrou no período
- Saiu no período
- Por hora
- Por dia

Reusados, sem repetir (já existem em outra tabela): "Ver todas ({n})", "Sem factory", "parcial", "Chamadas" (principal.json); "Hora" e "Ferramentas", "Custo de tabela", "‹ Voltar" (tokenomics.json); "Modelo" (finops.json); "Execução", "Voltar" (casca.json); "Tudo" (conversa.json). Se a chave já existir, usar a que existe.

## Mensagens esperadas na base
Base = a árvore atual do branch (folha 1-e, sem nenhuma mudança desta folha). Medido na base pelo `vitest` de `tests/unit/camadas-fundo.spec.ts`; as e2e não foram rodadas nesta revisão (sem tela, pela regra da Factory).
- NV-1 a NV-7 e NV-9: falham. A base só entende `tudo` e `f<id>`: `t<n>` e `f<id>.fora` caem na factory ("expected 'factory' to be 'tarefa'"), `a<id>` cai no tudo, e `noTempo` não existe (`undefined`).
- NV-8: os `camada` ruins já dão 400 na base; o que falha é `pagina=0` (a base não lê `pagina`: 200 em vez de 400).
- NV-10: **passa na base**. É a guarda da factory com 40 tarefas (a folha 1 já monta uma linha por tarefa); não é prova de fase nova.
- NV-11 e NV-12: falham. `t201` e `a2001` caem no tudo ("expected 'tudo' to be 'tarefa'").
- CF-1: o clique na linha de tarefa não desce. CF-2: não há `Ver todas (120)` com 120 linhas nem `data-pagina`. CF-3: `data-grafico` não existe. CF-4: `data-sem-dado` não existe. CF-5: a sonda de 66 letras e o Enter no nível de tarefa não existem. CF-6: a lista não tem duas colunas nem seis linhas inteiras (depende da folha `camadas-seis-rapido`, que tem de estar no branch). NV-13: `identidadesDasExecucoes` não existe e o nível (`tudo` na base) não tem as linhas de agente (falha). NV-14: falha na linha da execução 2001, que a base não lista (o total de ferramentas passa por coincidência).

## Bordas
- entrada: `camada` e `pagina` fora da forma respondem 400; a validação do período e da factory é a de `/api/finops` e de `lerRecorte`, que já têm teste próprio (tests/unit/camadas-fundo.spec.ts, NV-8).
- legado: execução sem papel e sem especialista vai com `null`; execução sem tarefa cai em "Fora de tarefa"; `fabrica_role` não é agente (tests/unit/camadas-fundo.spec.ts, NV-4 e NV-1).
- colisao: execução em duas tarefas conta na do despacho mais novo, uma vez só; "Sem factory" não desce, e essa regra de tela não tem teste automático (tests/unit/camadas-fundo.spec.ts, NV-2 e NV-3; ver "Sem prova").
- tempo: chamada das 23h30 de 23/12 em São Paulo conta no dia 23; a das 00h30 de 24/12 não entra em 22–23; período sem dado devolve o nível vazio (tests/unit/camadas-fundo.spec.ts, NV-6, NV-3 e NV-7).
- escala: 40 tarefas numa factory, um nível com 121 agentes, um agente com 130 chamadas em seis páginas (tests/unit/camadas-fundo.spec.ts, NV-10 a NV-12; tests/e2e/tokenomics-camadas-fundo.spec.ts, CF-2 com 120 agentes e 130 chamadas).
- falha: n/a — a conta roda no servidor e a tela reusa o bloco de "Tentar de novo" da folha 1; o erro de nível não tem teste nesta folha (ver "Sem prova").
- real: n/a — a conferência com o banco real e o tempo medido são do dono, fora do repositório; nenhum dado real entra em teste.

## Success Criteria

```bash
# eval_1: tipos, a unidade dos níveis (NV-1 a NV-14, num banco temporário com dados inventados, cena pequena e de tamanho real, nomes em lote iguais aos da Traces, ferramentas só das pedidas), a folha 1 que continua verde (SOMA-1 a SOMA-5), as regras de idioma, de cor e de adapter (sem tela). Até 2 min: só tipos e unidade.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/camadas-fundo.spec.ts tests/unit/camadas.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: os seis casos de tela (CF-1 a CF-6, este com as seis linhas do agente em 1272 × 649), os da folha 1 (CM-1 a CM-3), a ordem dos blocos (TH-1 e TE-1), e a largura, o contraste e as linhas longas da aba (TH-12, TE-10, TA-3), no navegador, com o build antes e a trava do e2e só em volta do playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/tokenomics-camadas-fundo.spec.ts tests/e2e/tokenomics-camadas.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-acertos.spec.ts -g "CF-1|CF-2|CF-3|CF-4|CF-5|CF-6|CM-1|CM-2|CM-3|TH-1|TE-1|TH-12|TE-10|TA-3" --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, os quatro degraus de soma e o total de tudo (NV-3, NV-10), a entrada e a pagina (NV-8), os nulos (NV-4, NV-9), o gráfico (NV-6), o período sem dado (NV-7), a escala de tamanho real (NV-11, NV-12), os nomes em lote iguais aos da Traces (NV-13), as ferramentas só das execuções pedidas (NV-14), o prazo de 10 min da conta de donas (NV-15), e a folha 1 verde (SOMA-1 a SOMA-5)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5, B-6, B-8, B-10, B-12, B-13]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a tela: cinco cliques e o endereço, o nível de agente com paginação (130 chamadas em seis páginas), o gráfico e o clique no dia, o período sem dado, o teclado e o celular nos três idiomas, a largura do parágrafo medida na sonda, e as seis linhas inteiras do agente em 1272 × 649 com duas colunas (no navegador, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-6, B-7, B-8, B-9, B-11, B-14]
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
- Tempo por nível com a cópia real: o tempo é medido na cópia do banco do dono, depois da implementação, e a entrega diz o número. Não é prova automática (depende do banco). Com carga, cronometrar: nível de tarefa com 626 agentes (alvo: até 300 ms fora das donas), nível de agente com 130 chamadas (página 1 e a última), `noTempo` no mês, e a conta de donas fria e quente. Números já medidos pela coordenação, na cópia com carga 11: `tarefasDoOrca` 0,9 s; `donasDe` frio 1,8 s; `runSummaries` inteiro 1,1 s; usage por `run_id IN` 13 ms; página de chamadas 10 ms; `noTempo` 160 ms; `sessaoUma` 65 ms por execução (o que o contrato proíbe no nível).
- Troca de período pelo seletor de Hoje, Semana e Mês: CF-4 cobre o caminho feliz e o sem dado; intervalo com datas digitadas não tem teste.
- Clique em "Sem factory" não desce: a regra está em "Onde mexer", mas não há teste automático de tela para ela.
- Erro de carregamento de um nível: o bloco de "Tentar de novo" é o da folha 1, e não tem teste nesta folha.
- Paginação além da última página (`pagina` maior que o total): a resposta é lista vazia; não tem teste.
- Fidelidade visual à direção do Designer (nota 9 ou mais) e a escala de outras razões além de 124 para 1: não há teste de pixel; a conferência é do Designer e do dono, na prévia.
- O texto lido e escrito dentro da própria Tokenomics: fica fora da folha (é da aba Traces).
- Os seis linhas visíveis em 1272 × 649: não é desta folha (ver "Não toca").

## Anti-Patterns
- Consultar todas as execuções do período para montar um nível de tarefa, de agente ou o gráfico do nível de agente: cada nível consulta só o que pediu.
- Chamar `finops()` ou `tokensPorExecucao` sem filtro no nível de agente, ou uma linha por chamada no nível de tarefa.
- Dia de chamada pelo `substr(ts, 1, 10)` do SQL, sem o fuso de São Paulo.
- Mostrar zero onde falta papel, especialidade ou preço (use `null` e "parcial").
- Mostrar o texto lido ou escrito de uma chamada nesta tela (é a aba Traces).
- Cor fixa em `.ts` ou `.tsx`, hachura para o gravado no cache, `innerHTML`, `dangerouslySetInnerHTML` ou shell.
- Escala logarítmica nos painéis, ou eixo que não começa em zero.
- Largura em `ch` para o parágrafo ou para as linhas: a medida é a da sonda, no código.
- `runDetail`, `sessaoUma`, `vinculo` ou `nomeDoTrace` dentro de um nível, ou `donasDe` refeita a cada pedido de tarefa ou de agente que já está na conta guardada.
- Varrer `event` por `ts` para contar ferramentas no nível de tarefa ou de agente (o índice é `event_run`).
- `section` nova dentro da aba: a lista de ids de `tokenomics-historia` fixa a ordem de `camadas` e `centavo`.
- Editar teste da folha 1 (SOMA-1 a SOMA-5, CM-1 a CM-3, TH-1, TE-1) para passar, ou mudar o número esperado de NV-* ou CF-* para encaixar a implementação.
- Repetir uma chave que já existe em outra tabela de `src/i18n`.

## Do-Not-Touch
- `src/server/factories.ts` (`donasDe`, `SEM_FACTORY`, `SEM_NOME`: só reuso)
- `src/server/recorte.ts` (`lerRecorte`, `tarefasComFactory`: só reuso)
- `src/server/runtime.ts` (`reply`, `responde`, `badRequest`, `now`, `OITO` e o aquecimento: só reuso e sem edição; a rota de camadas não entra no aquecimento. A folha `camadas-seis-rapido` (worker Davi) mexe neste arquivo e entra antes: o branch junta o `painel-v1` com ela antes de assinar)
- `src/server/pricing.ts` (`priceCall`: só reuso)
- `src/server/tarefas.ts`
- `src/server/respostas-worker.ts` (a rota já está em `ROTAS`)
- `src/server/prontas.ts`
- `src/server/db.ts`
- `src/app/api/finops/route.ts`
- `src/lib/period.ts` (`periodRange`, `bucketKey`: só reuso)
- `src/components/format.ts`
- `src/components/data.ts` (`useBusca`, `useBatida`: só reuso)
- `src/components/tokenomics/centavo.tsx`
- `src/components/tokenomics/saiu.tsx`
- `src/components/tokenomics/filtro.ts`
- `src/i18n/principal.json`
- `src/i18n/casca.json`
- `src/middleware.ts`
- `config/prices.json`
- `tests/unit/helpers.ts`
- `tests/unit/camadas.spec.ts` (folha 1: SOMA-1 a SOMA-5 não se mudam)
- `tests/e2e/tokenomics-camadas.spec.ts` (folha 1: CM-1 a CM-3 não se mudam)
- `tests/e2e/tokenomics-historia.spec.ts`, `tests/e2e/tokenomics-equipe.spec.ts`, `tests/e2e/tokenomics-acertos.spec.ts` (testes antigos que contam blocos e títulos da aba: passam como estão)
- `tests/e2e/app.ts`
- `tests/e2e/tokenomics-dados.ts`
- `tests/fixtures/make.ts`
- `tests/fixtures/expected.json`
- Fora dos seletores `.camadas*` e `.tk .camadas*` no CSS: o layout da aba que faz caber seis linhas em 1272 × 649 é de outra folha, e esta folha não muda altura, grade nem topo da página. O `min-height` de `.camadas-corpo` fica como está. A regra `.camadas-lista` em duas colunas em tela larga é da folha `camadas-seis-rapido`: esta folha não a reescreve; o CF-6 prova as seis linhas.

## Open Questions
- "Sem factory" não desce nesta folha (fabrica_role não é agente e não há lista para ela). Se o dono quiser que desça às execuções sem factory, é uma folha nova, com a soma de `fabrica_role` fora dela.
- Tamanho: o `taskspec validate` avisa "effort S com 9 caminhos de produto (tier ≤ 2)". A folha 1-e tem o mesmo aviso (8 caminhos) e foi aceita. Se a coordenação quiser o limite da doutrina, a folha se divide em 2a (`camadas.ts`, `camadas-tempo.ts`, `traces.ts`, `route.ts`: quatro caminhos, servidor) e 2b (o resto, a tela: cinco caminhos).
- Largura do parágrafo: o número em px sai da sonda de CF-5 no primeiro laço, nos três idiomas. Medir antes com `mede-texto.mjs` é a sugestão, mas o contrato não fixa número.
- Tempo: nenhum número medido ainda; ver "Sem prova" para as consultas a cronometrar na cópia do banco.
- A folha `camadas-seis-rapido` (worker Davi) entra antes: o branch junta o `painel-v1` com ela antes de assinar. O id dela ainda não está em `cvg/tasks`, então esta folha não declara `depends_on` para ela.
- Cache de donas: só nos níveis de tarefa e de agente, por pedido da coordenação. Tudo e factory seguem chamando `donasDe` a cada pedido (1,8 s frio); estender o cache a eles é decisão à parte. O prazo do cache é `VELHA_MS` (10 min): dentro dele, uma mudança de dono de execução já conhecida só aparece depois do prazo.
- Alvo de 300 ms do nível de tarefa com 626 agentes: a folha só assina depois de medir na cópia do dono.

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Alice | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)
