# agent-observatory

Painel local das arquiteturas e execuções de agentes: lê os registros do Claude Code, do Codex, do Orca e da Factory, grava num SQLite e mostra na web.
Next.js 16, React 19 e TypeScript. Trate o repositório como público.

Antes de agir, leia `.claude/rules/limites.md`: escopo, o que exige a autorização da pessoa responsável pelo projeto e o que nunca pode vazar.

## Antes de tudo

Num clone novo, rode `npm run preparar` (ou `bash factory-toolkit/preparar.sh`), e de novo sempre que `bash factory-toolkit/confere.sh` acusar algo.

Ordem de leitura antes de agir:

1. `AGENTS.md`
2. `.claude/rules/limites.md`
3. `CLAUDE.md` (este arquivo)
4. `factory-toolkit/skills/factory/SKILL.md`
5. `factory-toolkit/skills/factory/references/fluxo-completo.md`
6. `factory-toolkit/skills/factory-licoes/SKILL.md` (só as lições da tarefa)
7. `docs/hierarquia-e-cartoes.md`
8. a spec da tarefa

`bash factory-toolkit/confere.sh` diz PRONTO ou mostra o que falta. Quando um desses arquivos mudar, rode `bash factory-toolkit/confere.sh --grava-leitura` para regravar o manifesto.

## Regras de trabalho

- Código de produto só pela Factory, com o contrato (Task-Spec) assinado antes de escrever.
- Cada modificação é um commit num ramo novo `feature/<nome>`, criado a partir da `main`. Cada commit sobe o último dígito da versão e leva junto `package.json`, `package-lock.json`, `CHANGELOG.md`, os três README e o rodapé (que lê o `package.json`). Um PR só, no fim; a junção e o release usam a versão do último commit; a lição aprendida volta ao `factory-toolkit/`. Nunca um segundo ramo de trabalho de longa duração.
- `main` só recebe pelo PR do fim, depois do julgamento final do painel.
- Nada real em commit, teste, PR, log ou foto: nem conversa, nem nome de projeto, nem título de tarefa, nem custo, nem caminho pessoal. Invente ("Loja Aurora").
- Teste antes de dizer que está pronto; falha se relata como falha.
- Factory: plano, registro de execuções, lições e contratos ficam fora deste repositório público. O painel lê esses registros só das pastas configuradas em `config/observatory.json`.

## Regras oficiais

Todo projeto novo deve criar uma Factory nova. Para cada projeto novo, sempre use `/factory` (Claude) ou `$factory` (Codex); a ideia é cada Factory ter o seu próprio repositório Git.

Regras:

- Todo SUPERVISOR e todo WORKER é chamado com um agente especialista catalogado no repositório.
- Não invente agentes para uma tarefa. Sem um especialista adequado, fale com a pessoa responsável pelo projeto para criarem um novo.
- Nunca inicie um WORKER sozinho, sem SUPERVISOR.
- O SUPERVISOR chama obrigatoriamente ao menos um WORKER em no máximo 90 segundos; pode chamar mais e paralelizar o trabalho, se considerar adequado.

## Comandos

Requer Node 22.13 ou mais novo (`node:sqlite`) e `python3` para a conferência.

| Para | Comando |
|---|---|
| instalar | `npm ci` |
| preparar um clone novo (instala e confere) | `npm run preparar` (ou `bash factory-toolkit/preparar.sh`) |
| ligar e desligar a atualização diária deste computador (quem junta na `main` passa a rodar código nele) | `bash factory-toolkit/atualiza.sh liga` e `desliga` |
| conferir a leitura e o ambiente | `bash factory-toolkit/confere.sh` (com `--grava-leitura` regrava o manifesto) |
| escolher onde gravar (uma vez, antes de ler as fontes) | `npm run onboarding` |
| ler as fontes e gravar o banco | `npm run ingest` |
| conferir o banco com um segundo leitor (depois do `ingest`) | `npm run reconcile` |
| compilar | `npm run build` |
| servir o compilado | `npm run start` (`http://127.0.0.1:4317`) |
| desenvolver | `npm run dev` |
| tipos | `npm run typecheck` |
| unidade e integração (vitest) | `npm test` |
| um arquivo de vitest | `npx vitest run tests/unit/static.spec.ts` |
| tela (Playwright) | `npm run build && npm run e2e` |
| um arquivo de tela | `npx playwright test tests/e2e/casca.spec.ts` |
| navegador dos testes | `npx playwright install chromium` (se faltar biblioteca: `npx playwright install-deps chromium`) |
| fixtures inventadas para experimentar | `npx tsx tests/fixtures/make.ts /tmp/loja-aurora` |
| total de horas da Factory | `npm run horas` |
| versão nova | `npm version` (roda `npm run horas` e prepara os quatro arquivos com `git add`) |

Conferência completa: `npm run typecheck && npm run build && npm test && npm run e2e`.

Variáveis: `OBS_CONFIG` (padrão `config/observatory.json`), `OBS_DB` (`data/obs.db`), `OBS_FACTORIES` (`~/fabrica/factories.yaml`), `OBS_FACTORY_ROOTS` (`~`; vazia desliga), `OBS_NOW` (data ISO fixa, para teste), `OBS_REPORT` (`data/reconcile.json`), `FABRICA_DESEMPENHO_DIR` (`~/.local/share/factory`), `OBS_TIPOS` (`~/fabrica/tipos/tipos.json`), `OBS_PRICES` (`config/prices.json`), `OBS_AGENTES` (`~/fabrica/agentes/indice.jsonl`), `OBS_AGILE` (`~/.local/share/factory/agile`), `FACTORY_SPECS_DIR` (`~/.local/share/factory/specs`), `FABRICA_AGORA_DIR` (`~/.local/state/fabrica/agora`), `FABRICA_VIGIA_DIR` (`~/.local/state/fabrica/vigia`), `OBS_FILA` (`~/.local/state/professor/log/vaga-cheia.log`), `OBS_VAGAS` (7), `OBS_GIRO_REGISTRO` (`~/.local/state/agent-observatory/giro.jsonl`), `OBS_GIRO_CLAUDE` (`claude`), `OBS_GRAVAR_ESPERAS` (`0` desliga a gravação das análises de esperas), `OBS_ESPERAS_CARGA` (8: carga da máquina a partir da qual as análises antigas esperam), `PORT` (4317).

Se o navegador dos testes reclamar de `libasound.so.2`, aponte `LD_LIBRARY_PATH` para a pasta `lib` do ambiente conda `dev-env`.

## Mapa

| Pasta | O que tem | Comece por |
|---|---|---|
| `src/app` | páginas e rotas JSON (tabelas abaixo); `layout.tsx` e `globals.css` (tokens de cor) | `layout.tsx`, `globals.css` |
| `src` | `middleware.ts` (só `127.0.0.1`/`localhost` e `Host`/`Origin`); `instrumentation.ts` (liga o banco e o vigia) | `middleware.ts` |
| `src/components` | telas em React e seus CSS | `data.ts` (busca e ao vivo), `format.ts` (números) |
| `src/lib` | funções puras, servem na tela e no servidor | `idioma.ts`, `period.ts` (calendário de São Paulo) |
| `src/server` | leitura, banco, contas e redação (tabela abaixo) | `ingest.ts`, `db.ts`, `metrics.ts`, `runtime.ts` |
| `src/server/adapters` | um leitor por fonte | `claude-code.ts`, `codex.ts`, `orca.ts`, `fabrica.ts` |
| `src/server/agile` | contas da aba Agile (épicos, sprints, rituais, trabalho) | `arvore.ts`, `sprints.ts` |
| `src/i18n` | tabelas de tradução em JSON | `casca.json`, `principal.json`, `fonte.json` |
| `config` | fontes a ler e tabela de preços | `observatory.json`, `prices.json` |
| `scripts` | comandos fora do site | `ingest.ts`, `reconcile.ts`, `horas.ts` |
| `tests/unit` | vitest sem servidor, com as varreduras do repositório | `helpers.ts` |
| `tests/integration` | vitest contra o servidor compilado | `server.ts` |
| `tests/e2e` | Playwright contra o servidor compilado | `app.ts` |
| `tests/fixtures` | dados inventados e gabarito | `make.ts`, `expected.json`, `idioma/` |
| `tests/oracle` | segundo leitor independente, em Python | `reconcile.py` |
| (fora deste repositório) | contratos e estado da Factory, não versionados aqui | — |
| `factory` | registro e plano da Factory | `TASKPLAN.md`, `runs.jsonl`, `versao.sh` |
| `docs` | fotos do README (`docs/img`) e total de horas (`docs/horas.json`) | |

### Páginas de `src/app`

| Pasta | Tela | Observação |
|---|---|---|
| `src/app` (raiz) | Dashboard; com `?run=` vira a execução | números do alto e o Quadro Kanban |
| `agentes` | Agentes | lista, rankings e detalhe |
| `agile` | Agile | oito visões por `?visao=`; abre em Épicos; `agile/epicos/[chave]` é a página de um épico; a visão Pessoas é `components/Pessoas.tsx` e as subtarefas da gaveta são `components/Subtarefas.tsx` |
| `bots` | Bots | menu de três pontos: quatro números e a tabela por bot |
| `desempenho` | Desempenho | menu de três pontos |
| `tipos-de-tarefas` | Tipos de Tarefas | menu de três pontos: tabela de tipos, com mediana, p90, p99 e casos |
| `linhagem` | Linhagem | menu de três pontos: tabelas do banco, de onde vem cada coluna (com a prova) e para onde vai cada tabela, e o parecer |
| `execucoes` | Execuções | lista de execuções e detalhe |
| `factories` | Factories | `factories/[id]` é a página de uma factory |
| `factory-school` | Factory School | a aula de como um pedido vira entrega e lição, com texto em `lib/factory-school.ts`; abre pelo endereço |
| `finops` | FinOps | custo estimado, dia a dia, modelo e projeto |
| `ingestao` | Ingestão | menu de três pontos |
| `tarefas` | Tarefas | `tarefas/[numero]` é a página de uma tarefa (abas Arquitetura, Spec, Conversa); `tarefas/[numero]/tempo` diz por que ela levou aquele tempo (só o que `/api/tarefas/<n>/esperas` devolve; `lib/esperas.ts`) |
| `tokenomics` | Tokenomics | horas de agente, horas da pessoa responsável e custo |
| `traces` | Traces | `traces/[id]` é a página de um trace (pedido, resposta, passos, JSON) |
| `vigia` | Vigia | o que o Vigia fez, analisou e propôs; abre pelo link do cartão do olho, sem aba |
| `src/app/teste-simples` | Teste Simples | pergunta pelo fluxo atual da Factory, resposta, tempos e histórico |

### Rotas de `src/app/api`

`agentes`; `agile` (`como`, `epicos`, `historias/[n]`, `pessoas`, `rituais`, `sprints`, `subtarefas`, `trabalho`); `bots`; `caminho`; `dashboard`; `desempenho`; `factories` (`fluxo`, `fluxo/leve`); `faixa`; `finops` (`tarefas`); `ingest`; `provenance`; `quadro` (`ordem`, `revisao`); `runs` (`[id]`, `[id]/agentes/[agente]`, `[id]/spans`, `[id]/spans/[passo]`, `[id]/spans/[passo]/io`, `[id]/tree`); `siglas`; `stream`; `tarefas/[n]` (`composicao`, `esperas`, `spec`, `comentarios`); `teste-simples/giro`; `tipos`; `tokenomics` (`camadas`, `chamadas`); `traces/[id]` (`json`, `passos`); `vigia` (`historico`).

## Como o dado anda

1. Fontes: as pastas e a CLI que `config/observatory.json` aponta, mais os `factory/runs.jsonl`.
2. `server/ingest.ts` chama os adapters (só linhas completas, idempotente); `redact.ts` limpa antes de gravar; `db.ts` grava no SQLite; `derive.ts` refaz o que depende de vários arquivos.
3. No servidor, `ingest-worker.ts` relê as fontes (`watch.ts`) e `/api/stream` avisa a tela. Contas, rotas e componentes fazem o resto.

### Onde cada conta mora

Procure antes de criar outra. Todo arquivo de `src/server` e dos adapters está aqui.

| Arquivo | O que calcula |
|---|---|
| `metrics.ts` | fonte única dos números: tokens, custo, execuções, FinOps, procedência, reconciliação |
| `pricing.ts` | preço e custo em nano dólar (US$ 1 = 1e9); sem preço ou contagem, `null` com o motivo, nunca zero |
| `dashboard.ts` | números do alto da página inicial, com a comparação com o período anterior |
| `composicao.ts` | composição do tempo e do custo de uma tarefa: agentes (a conta de `tempoDoGrupo`), turnos de bot por quem os abriu, tempo parado, sobreposições e relógio do pedido ao fim; sem prova, `null` com o motivo |
| `contas-tarefas.ts` | blocos "Quanto leva e quanto custa" do FinOps: medida, tempo de trabalho e papel |
| `esperas.ts` | por que uma tarefa levou o tempo que levou: linha do tempo sem buraco por motivo (agente, conversa com bot, pessoa, pausa, outra tarefa, vaga, sem motivo), total, causa maior e frase de melhoria; `esperasDaTarefa` só lê o banco |
| `esperas-guardadas.ts` | a análise de esperas de cada tarefa encerrada, guardada em `esperas.jsonl` na pasta de `OBS_AGILE` (0600, só cresce; só números, horas e listas fechadas); varre as que faltam, as antigas só com a carga da máquina abaixo de 8 |
| `esperas-worker.ts` | linha à parte das análises de esperas: varre ao subir, a cada minuto e a cada número pedido por `GET /api/tarefas/<n>/esperas`, que responde com a linha guardada sem fazer a conta |
| `gastos.ts`, `camadas.ts` | Tokenomics: gastos do primeiro nível (chamadas por dia, factory, papel e quem) e o bloco "O que entra e o que sai" (tokens por factory e tarefa) |
| `camadas-tempo.ts` | gráfico no tempo do bloco "O que entra e o que sai": entrada, saída e chamadas por balde (dia de São Paulo; em Hoje, a hora) |
| `tokenomics.ts` | números medidos da Tokenomics (horas de agente, horas da pessoa responsável, tarefas, custo) e estimativas |
| `codigo.ts` | linhas de código prontas por dia e por factory, lidas do git de cada pasta do registro (roda na thread do vigia) |
| `agentes.ts` | conta por agente: uma linha por especialidade e papel, com as somas do FinOps |
| `bots.ts` | conta por bot: gasto próprio, o que chamou (arestas `spawn`), modelos, onde, ferramentas e tarefas, com as somas do FinOps |
| `detail.ts` | contexto e histórico de um agente, lidos do banco |
| `estado.ts`, `estados.ts` | estado de um agente: `estado.ts` é a regra pura (recebe `agora`); `estados.ts` junta as provas do banco |
| `papel.ts`, `papeis.ts` | especialista de cada execução (gravado a cada derivação) e papel de cada sessão pela posição no grafo |
| `label.ts` | nome e projeto curto de uma execução, na leitura |
| `spans.ts`, `trace-passos.ts` | passos de uma execução (raiz, agentes, chamadas, ferramentas) e a história em passos, com as ferramentas de cada resposta |
| `traces.ts` | lista de traces: uma linha por sessão, filtros, ordem, página e totais |
| `faixa.ts` | listas de cada factory (tarefas, execuções, traces) e quem trabalha agora |
| `fluxo.ts` | o que há em cada etapa do fluxo da Factory (passos, concluídas e lições) e o cartão de cada tarefa viva; a conta não roda o quadro inteiro; sem prova, `null` |
| `registro-passagens.ts` | lê `passagens.jsonl` da Factory por cursor (só lê) e acha o lugar de cada tarefa viva; sem passagem, o lugar sai deduzido e o cartão diz isso |
| `giro.ts` | modo "Giro completo" do Teste Simples: nove etapas registradas, tempo, tokens, chamadas e custo medidos, histórico em `OBS_GIRO_REGISTRO` |
| `recorte.ts` | recorte (run, tarefa ou factory) das listas e o caminho de um alvo até a factory |
| `factories.ts` | lê `factories.yaml` e junta as factories achadas no disco (`descoberta.ts`); junta execuções e tarefas a cada factory por prova do banco |
| `descoberta.ts` | factories achadas no disco: varre `OBS_FACTORY_ROOTS` (até 3 níveis) e lê cada projeto com `factory/factory.yaml` ou `factory/runs.jsonl`; só lê. A varredura guardada vale 30 s: vencida, na linha principal, devolve a guardada e refaz na linha à parte; `prepara` espera a primeira ao subir |
| `descoberta-worker.ts` | linha à parte da varredura de `descoberta.ts`: lê o disco e o git fora da linha principal e devolve a lista por mensagem |
| `tarefas.ts` | tarefas = itens do Orca; liga cada despacho às execuções pelo `--dispatch-id` |
| `quadro.ts` | tarefas do Orca em cinco colunas, cada uma uma vez, com motivo e números |
| `quem-esta.ts` | quem está com a tarefa e desde quando, sem passo gravado, pela mesma conta do quadro |
| `vagas.ts` | vagas da fila no quadro: limite, ocupadas, desde quando cada uma está livre (`mudanca_situacao`) e o motivo lido do registro da fila (só lê) |
| `spec.ts` | spec de uma tarefa, do registro ou de `cvg/tasks` (só lê) |
| `sigla.ts` | a sigla e a chave de cada tarefa (`LAU-202`; sem factory, só o número), de `GET /api/siglas` e da árvore do Agile |
| `volta.ts` | SUPERVISOR que volta: despacho que o Orca fechou e segue trabalhando |
| `risco.ts`, `recusadas.ts` | tempo do supervisor até a primeira chamada de um especialista; sessões que a Fábrica recusou |
| `desempenho.ts` | estimativa e realidade de cada tarefa, onde foi o excesso e o que se aprendeu |
| `tipos.ts` | tabela de tipos (`OBS_TIPOS`), classificação de cada etapa e tarefa, e medidas por tipo (mediana, p90, p99 e casos) |
| `linhagem.ts` | mapa de linhagem (tabelas, colunas, relações e provas), com `confereMapa` que confere com o esquema que `openDb` cria; só dados e função pura, sem SQL |
| `relogio.ts` | relógio de cada tarefa em faixas que somam o total |
| `etapas.ts` | etapas XS e S de cada tarefa, lidas de `factory/runs.jsonl` e ligadas à tarefa |
| `partida.ts` | com que modelo cada tipo de trabalho começa e em quanto tempo fica pronto (puro) |
| `aprendeu.ts` | contas do ciclo (Erro, Lição, Trava, Ganho) e a leitura de cada lição |
| `espera-github.ts` | tempo de espera do teste do GitHub, que não conta como trabalho |
| `agora.ts` | passo em que cada folha está, lido da pasta do registro da Factory |
| `prontas.ts`, `respostas-worker.ts` | guarda a última resposta de cada tela pesada (a conta roda uma por vez) e faz as contas pesadas numa linha à parte |
| `ingest.ts`, `ingest-worker.ts` | ingestão: cursor por arquivo, só linhas completas, idempotente; o vigia da leitura, com conexão própria |
| `watch.ts` | varredura das fontes por polling (10 s sem aviso; 60 s com aviso do Orca) |
| `runtime.ts` | um banco e um vigia por processo |
| `db.ts` | abre o SQLite, cria as tabelas e relê o registro da Factory em bancos antigos |
| `catalogo.ts` | o porquê (comentário) de cada tabela e coluna do banco e de cada campo dos arquivos json e jsonl que o painel grava; o derivado diz de onde vem e para onde vai; cada coluna do banco tem ainda unidade, origem e tags de listas fechadas (tabela, coluna ou campo novo sem isso reprova) |
| `derive.ts` | arestas e atributos que dependem de mais de um arquivo; refeitos após cada ciclo |
| `fontes.ts` | de onde vêm os dados e em que estado está a leitura (aba Ingestão) |
| `config.ts` | lê e valida `config/observatory.json`, com os padrões de cada campo |
| `pais.ts` | idioma esperado do país, pelo fuso do computador (só o servidor usa) |
| `horas.ts` | horas de uma factory e troca das marcas dos README (puro) |
| `redact.ts` | redação por padrões antes de gravar (chaves, senhas, CPF, cartão) |
| `vigia.ts` | estado do Vigia: lê `estado.json`, `chamadas.jsonl`, `historico.jsonl` e `propostas/`, e grava `ligado.json` a cada clique |
| `vigia-historico.ts` | ações, análises, lições propostas e o que parou de cobrar (só lê) |
| `shell.ts` | reconhece a forma fechada de `codex exec`, para ligar sessão ao id na saída |
| `types.ts`, `adapters/types.ts` | tipos compartilhados do servidor e dos adapters |
| `adapters/claude-code.ts` | lê as sessões do Claude Code (`claude_projects`) |
| `adapters/codex.ts` | lê as sessões do Codex (`codex_roots`); categorias disjuntas |
| `adapters/orca.ts` | lê tarefas e histórico do Orca pela CLI `orca` |
| `adapters/fabrica.ts` | lê `factory/runs.jsonl` dos repositórios e dá o nome do projeto |
| `adapters/tipo-novo.ts` | o que dizer de uma linha cujo tipo o painel ainda não conhece |
| `agile/arvore.ts` | árvore de épicos (factory, épico, história) de `GET /api/agile` |
| `agile/registro.ts` | lê `factory.jsonl` (vale a última linha de cada campo) |
| `agile/pontos.ts` | pontos das etapas aceitas (XS vale 1, S vale 2; escala de Fibonacci) |
| `agile/trabalho.ts` | o trabalho de cada épico: passagens por situação, custo e agentes |
| `agile/sprints.ts`, `agile/rituais.ts` | início e revisão das sprints, e a agenda da sprint, em `sprints.jsonl` e `rituais.jsonl` (só cresce) |
| `agile/conversas.ts` | conversa de cada tarefa do Orca, guardada no painel (nunca escrita no Orca) |
| `agile/como.ts` | lê `como-trabalhamos.json`, fora do repo, e valida campo a campo |
| `agile/pessoas.ts` | pessoas das histórias em `pessoas.json` (0600), reescrito inteiro a cada gravação |
| `agile/subtarefas.ts` | subtarefas das histórias em `subtarefas.jsonl` (só cresce); os pontos delas não somam no épico |
| `agile/indicadores.ts` | indicadores de Como Trabalhamos por factory e período: `casosDeIndicadores` lê uma vez, `recorta` tira o recorte; percentis de `lib/medidas.ts` |
| `indicadores-worker.ts` | linha à parte de `GET /api/agile/como?indicadores=1`: nasce no primeiro pedido, lê os casos e grava a última conta ao lado do banco; a rota responde com ela enquanto a nova corre (releitura a cada 10 min) |
| `painel-arquivo.ts` | ordem do quadro, tag Revisão, pontos e épicos guardados pelo painel em `painel.jsonl` |
| `comentarios.ts` | comentário da pessoa responsável pelo projeto numa tarefa: guarda no painel e, se pedido e ligado, avisa o bot responsável pelo Orca (até 10 avisos por hora) |

- Dado de pessoa (nome, papel, contato) mora só em `pessoas.json`, na pasta de `OBS_AGILE`, fora do repositório: não vai para log, outra resposta, outro arquivo nem pedido a agente.
- Número na tela tem fonte que a pessoa abre (`/api/provenance`, `components/Provenance.tsx`).
- Falta de dado aparece como falta ("sem dado", "custo não calculado", "parcial"), nunca como zero.
- Dólar é estimativa em equivalente de API, não é cobrança.

## Convenções

- Texto de tela: a chave é o texto em português, usado com `t("...")`. Texto pronto que vem do servidor passa por `traduz`.
- Texto novo: acrescente em um JSON de `src/i18n` como `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{lugares}` e sem repetir a chave em outro arquivo.
- Arquivo de tela novo: liste-o em um `tests/fixtures/idioma/*.arquivos`, para o teste procurar texto solto nele.
- Cores: token no CSS (`var(--...)`), claro e escuro. Nunca cor fixa em `.ts` ou `.tsx`.
- `src` sem `dangerouslySetInnerHTML`, `innerHTML` ou shell. De `child_process`, só `execFile` e `execFileSync` (`static.spec.ts`).
- `db.ts`, `metrics.ts`, `src/app` e `src/components` não importam um adapter específico (`adapter.spec.ts`).

Testes que varrem o repositório, em `tests/unit`:
- `static.spec.ts`: as proibições de `src`.
- `docs.spec.ts`: os três README existem, apontam um para o outro e têm os mesmos comandos; o em português tem `Como rodar` e `Antes de qualquer deploy`; as imagens citadas estão em `docs/img`, com até 300 KB; horas, versão e data batem com `docs/horas.json`; nenhum traz pasta pessoal; cada tela da barra e do menu aparece nos três README; cada página de `src/app` aparece neste arquivo. Mudou o que ele confere, o teste muda junto.
- `idioma.spec.ts` e `idioma-principal.spec.ts`: tabela completa e nenhum texto fora dela.

## Documentação e versão

- README em três idiomas: `README.md` (inglês), `README.pt-BR.md` e `README.es.md`. Mudou comando, campo ou aba, mude nos três.
- Fotos em `docs/img`, só com dados inventados. A capa do README é a única exceção, e só com autorização da pessoa responsável pelo projeto.
- O total de horas fica em `docs/horas.json` e nos três README. `npm run horas` lê o banco (`OBS_DB`, só leitura) e atualiza os quatro: não edite o número à mão. `npm version` e a entrega com versão nova (`factory/versao.sh`) chamam esse comando, e um teste reprova versão sem horas novas.
- A versão vem de `package.json` (e `package-lock.json`); o rodapé lê dali. Mudou a versão, confira `docs/horas.json`, os três README e `CHANGELOG.md`, que é o histórico de versões. Linha antiga do histórico (ex.: 0.8.0 da PR #708) fica como registro: não apague.
- Nome da edição do rodapé: `EDICOES` em `src/components/Rodape.tsx` (ex.: `0.7 - Revisão dos Mestres`), com a tradução em `src/i18n/casca.json` (espanhol e inglês). O rodapé mostra a versão junto do nome da edição.
- `AGENTS.md` é o ponto de entrada para outros agentes (Codex e afins); ele aponta para este arquivo e para `.claude/rules/limites.md`.

## Armadilhas

- Testes de tela e parte dos de integração usam o `.next` compilado. Mudou `src`, rode `npm run build` antes; sem ele, o erro é "servidor não subiu" ou "servidor saiu".
- O vitest roda um arquivo por vez (`fileParallelism: false`): a integração divide portas e banco. Não ligue o paralelismo.
- `start` e `dev` usam `PORT`. O campo `port` da configuração não muda a porta deles.
- O servidor só aceita `127.0.0.1` ou `localhost` na porta de `PORT`; outro `Host` ou `Origin` recebe 403 (`middleware.ts`).
- O servidor no ar grava no banco. Para experimentar, use outro `OBS_DB` e outra porta.
- O Next regrava `next-env.d.ts` (`dev` aponta para `.next/dev/types`, `build` para `.next/types`). Não leve essa mudança no commit.

## Nunca

- Escrever nas fontes (sessões, registros, Orca), a não ser a exceção do aviso ao bot: o painel manda mensagem ao bot responsável pelo Orca (`orca orchestration send`), só quando a pessoa responsável pelo projeto marca "Avisar o bot" num comentário (spec 320).
- Pôr dado real, segredo ou caminho pessoal em algo que vai para o repositório.
- Codar produto sem contrato assinado, ou mergear com defeito conhecido.
- Levar mudança para `main` antes do julgamento final.
- Apagar ou sobrescrever dado sem a autorização da pessoa responsável pelo projeto.
- Mostrar zero ou um palpite onde falta dado.
