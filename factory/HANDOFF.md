# Passagem: juiz-faltando-c2 UPHELD, NÃO aceita nem mergeada (2026-12-14)

- Código em `ea58c97` (branch `juiz-faltando`): codex UPHELD na 4ª rodada (base = bind `43d8f3c`), typecheck, build e vitest 136 ok.
- `taskspec accept`: `BLAST_RADIUS` em `tests/unit/juiz-faltando.spec.ts`, que recebeu os testes dos achados e não está em `touches_paths` (erro de spec do supervisor).
- `folha.py` manda estacionar em vez de abrir c3; nenhum gate foi contornado. Decisão pedida ao coordenador.
- Correção para a skill: `touches_paths` leva os arquivos de teste da folha, porque todo achado do juiz vira teste depois do bind.
- c1 parou por dataset dourado (`factory/golden/grafo-layout.jsonl`) que fixava a regra antiga da seta.

---

# Passagem: cartao-agente ACEITA (codex UPHELD, tier 1, 2026-12-13)

- Aceite no commit do código `20d11fc`, em background, com `TMPDIR` curto (longo derruba `reconcile` do tsx no vitest, causa inferida). PR para painel-v1.
- Falta a folha cartao-effort e a juiz-sessoes (modelo/custo dos nós).

---

# Passagem: cartao-agente UPHELD, NÃO aceita nem mergeada (teto de 15 min, 2026-12-13)

- Branch `cartao-agente`: spec assinado `9e26dda`, `cvg verify --judge codex --base 9e26dda` UPHELD (1ª), 10 e2e e 93 vitest ok.
- Falta: `taskspec accept --stamp --handoff` (cortado 2x: 200 s e 230 s, parado em "Independent evaluation"; o eval leva mais de 2 min, rodar em background), PR para painel-v1, merge, prévia. Handoff novo se o da scratchpad sumir: worktree em `9e26dda`.
- Folha nova `cartao-effort` (XS): os transcripts do Claude registram `effort` e os adaptadores não leem; inclui as suposições do Codex visíveis.
- `/?run=875` sem modelo nem custo: o ledger da Fábrica não tem modelo e traz tokens nulos; o dado está nas sessões Claude/Codex, que o painel não casa com esses nós. É a folha 8 (juiz-sessoes), ainda não feita.
- Pendente: lição do `cvg/tasks/_state.yaml` na skill fabrica-licoes (PR em ~/fabrica).

---

# Passagem: juiz-tela ACEITA (codex UPHELD na 3a, tier 1, 2026-12-13)

- Nó do juiz mostra veredito, passes, início, duração e tipo; total com linha "Juízes (M)" (`tree.judges`). e2e da folha 6/6, vitest 93.
- `taskspec` regrava `cvg/tasks/_state.yaml`: reverter antes do `cvg verify`, senão o juiz reprova por escopo.
- Obs do juiz: o cartão do juiz sobe 120px fixos; texto muito longo poderia cobrir o supervisor (não reproduzido).

---

# Passagem: juiz-ledger ACEITA (codex UPHELD, tier 1, 2026-12-13)

- Banco v1 relido desfaz só o início que a própria linha derivava na v1 (`v1StartedAt`); depois vale o mínimo das linhas. typecheck e vitest 93 ok. Vale sobre as seções juiz-ledger abaixo.
- Telas ainda não mostram veredito, passes nem tempo do juiz: folha juiz-tela.

## e2e que falham (testes mantidos ativos)

- `hostil` E-XSS, `idioma` E-PT, `procedencia` E-PROV (solo-main já falhava na base; codex-main também): falta `[data-testid=run-item]`. Folha exec-lista (4) cria o item; o resto de E-PROV ("todas as telas") fecha com painel-detalhe (13).
- `totais` E-LABEL (solo-main, falha já na base): folha exec-lista (4); se sobrar rótulo de detalhe, painel-detalhe (13).
- Atribuição por leitura da falha, não demonstrada. Na última rodada (teto global de 90 s): 5 ok, 4 falharam, 48 não rodaram.
- Obs do juiz (cobertura): juízes junto de filhos comuns em grupo; linha com `wall_s` e `duration_s`.

---

# Passagem: grafo-tela ACEITA (codex UPHELD, tier 1, 2026-12-13)

- `/?run=` só abre id que a lista mostra (`openable` em `Runs.tsx`). Aceite com `--handoff`. Vale sobre a seção abaixo.

---

# Passagem: grafo-tela NÃO aceita, parada no teto de 4 reprovações do codex (2026-12-13)

- Branch `grafo-tela` (enviado), Task-Spec assinado em `326de59`; 3 e2e da folha verdes. Não mergeado, sem PR.
- Aberto: `/?run=<id de juiz>` passa (Graph aceita qualquer id de /api/runs) e o juiz é rotulado supervisor.
- Correção proposta: em `Graph.tsx`, aceitar só o id que `Runs` lista (mesmo predicado, uma função só), com teste do id de juiz; assinar de novo e verificar.
- `tela-c-execucoes` movido para `factory/substituidas/` (colidia com as folhas).

---

# Passagem: folha juiz-ledger NÃO aceita, teto de 4 reprovações (2026-12-13)

- Branch `leaf-juiz-ledger` (só local, sem PR). Typecheck, build e vitest 92 ok; e2e não rodado. Codex REFUTED 4x.
- Aberto: banco v1 relido não troca o início derivado por `started_at` explícito POSTERIOR (B-1b). Correção proposta em `src/server/ingest.ts`: se a linha relida é a que gravou o início (mesmo arquivo e linha, Fábrica), gravar o valor novo, inclusive null; isso substitui o ramo `unstart`. Falta o teste.
- Depois: `cvg verify --base <commit "factory: estado juiz-ledger">`, `taskspec handoff` nesse commit, `taskspec accept --stamp --handoff`.
- Instável visto 1x: teste de `readAt` em vitest (passou na repetição).

---

# Passagem: finops-rotulos ACEITA (tier 1, 2026-12-13)

- Handoff no commit assinado `e2f0c6d`, `cvg verify --judge codex --base e2f0c6d` UPHELD, `taskspec accept --handoff` ACCEPTED=1. PR para painel-v1.
- Julgado: src/tests da FinOps e esta folha. Não julgado: factory/, docs, CLAUDE.md. Suíte e2e completa não passa (telas não construídas).
- Obs do juiz: o teste de data não cobre semana iniciada no ano anterior, rótulos dos gráficos nem rótulo de hora.

---

# Passagem: finops-rotulos corrigida e UPHELD, NÃO mergeada (teto de 15 min)

- Branch `leaf-b-finops-9` (painel-v1 já trazido). Codex UPHELD na 2ª rodada; reconexao+finops 29 ok; vitest 89 ok.
- Falta o aceite: `taskspec accept` recusa com `TIER_TOO_LOW` (sem recibo de `cvg loop`; pede `--allow-tier2 --supervised-by`, não usado). Depois: PR para painel-v1, merge, prévia 4400.
- Julgado: src/tests da FinOps (`f55a7d8..93f205a`, codex + Gemini) e o incremento desta folha. Não julgado: factory/, docs, CLAUDE.md.
- Suíte e2e completa não passa: há specs de telas ainda não construídas (travam).

---

# Passagem: folha 1 (finops-usavel) NÃO aceita, parada no teto de 15 min

Vale sobre o que vier abaixo. Plano das folhas: `factory/TASKPLAN.md`.

- Branch `leaf-b-finops-8` (enviado). Código em `93f205a`: fonte usa o intervalo resolvido do instantâneo; gate verde (typecheck, build, e2e). Não mergeado.
- 2º juiz (Gemini) deu APROVADO no mesmo diff; os dois achados do codex foram conferidos só por leitura, então o teste vermelho decide se bloqueiam.
- codex REFUTED, 1 reprovação (2 bloqueantes): (a) `bucketLabel` em `src/components/Finops.tsx` omite o ano, então intervalo que cruza anos mostra dois "12/12"; (b) projeto chamado "Todos" fica igual à opção sem filtro (F1).
- Próximo worker (folha finops-rotulos, fecha a folha 1): um teste vermelho por achado em `tests/e2e/reconexao.spec.ts`, as duas regras no `Behavior`, `cvg tasks gate --stamp`, `cvg bind`, `cvg loop ... --judge codex --base f55a7d8`. O relógio conta do zero para a folha; loop leva cerca de 8 min.
- Depois de aceito: PR da folha para `painel-v1`, merge, prévia em 127.0.0.1:4400 com setsid.
# Passagem: folha grafo-layout ACEITA (codex UPHELD, 2026-12-13)
- `src/lib/graph-layout.ts`: camada só por `spawn`; sem criador = worker. Falta só a tela (folha grafo-tela).
- Obs: juiz ligado a vários agentes guarda um só em `judged`.

---

# Passagem: leaf B (FinOps por instantâneo), NÃO aceito: 2 rodadas do codex, REFUTED

Branch local `leaf-b-finops-6` (não enviado): spec com a regra do eixo Y assinado em `f55a7d8`; topo `84f0a20` = testes + código do executor (rodada 2), gate verde, NÃO aceito.

- Rodada 1: clicar no período já ativo recarregava. Corrigido, com teste.
- Rodada 2 (ABERTO): a fonte é pedida com o período relativo (`dia`, `semana`, `mes`, `6meses`). Instantâneo aberto que cruza a meia-noite de São Paulo mostra a fonte de outro período. Observações não bloqueantes: teste S2 só procura o nome `setRuns`; teste D7 não prova a segunda busca.

Próximo passo (novo ciclo, decisão do coordenador): a fonte usa o intervalo de/até já resolvido no instantâneo (`src/components/Finops.tsx`), com teste que vira o relógio do servidor; acrescentar esse teste, `cvg loop ... --judge codex --base f55a7d8`. É defeito de número confiável, não corte recomendado. Se o mecanismo "fonte lida no clique" reprovar outra vez, aí cortar: fonte por linha na FinOps (não pedida pelo dono para este leaf) ou incluí-la no instantâneo.

Cuidado: no recharts 3 as marcas do eixo ficam em `.recharts-yAxis-tick-labels`, fora de `.recharts-yAxis`.

---

# Passagem: leaf B, desenho novo ASSINADO, loop ainda não rodado (worker parou a 192k de contexto)

Feito, no branch local `leaf-b-finops-5` (não enviado):
- `657b9af`: Behavior reescrito, DESIGN, EVALS e CONTRACT atualizados (propriedades removidas registradas), spec assinado.
- commit `wip` seguinte: `src` e `tests` do loop antigo + `reconexao.spec.ts` novo + isenção de `loaded-at` em `procedencia.spec.ts`. Typecheck e build passam; o Playwright estourou 580 s antes de dar resultado (rode em background). Código da FinOps ainda é o antigo, então os testes novos devem falhar (não confirmado).

Falta, nesta ordem:
1. Acrescentar a regra do eixo Y (abaixo) ao `Behavior` e aos EVALS, mais o teste, e ASSINAR DE NOVO (`cvg tasks gate --stamp`; o spec só, com `tests` fora do commit da assinatura se quiser manter o padrão).
2. Confirmar testes vermelhos, commit, `cvg bind --task`, commit, `cvg loop ... --judge codex --base <commit da assinatura>` (até 2 rodadas novas; nenhuma usada).
3. Aceitar: trazer para `painel-v1`, dizer ao coordenador o commit para a prévia. Reprovação por algo não pedido pelo dono: parar e dizer o que cortar (candidato: a fonte é lida no clique, fora do instantâneo).

## Regra do dono: eixo Y (vale para TODO gráfico, atuais e próximos)
O eixo Y começa em 0 (barras e linhas, séries ligadas ou desligadas) e sobe até cobrir o maior valor. Entra no Behavior e nos EVALS do leaf B: marca de base 0; demais marcas diferentes entre si e de zero quando há valor positivo; topo >= maior valor. Eval com centavos e com centenas de milhões.

## Item próprio (NÃO no leaf B): spans dentro de cada trace (dono)
Passa por DEFINE, DESIGN e EVALS antes do código; as especificações não citam span. trace = execução inteira; span = cada passo, em árvore (pai/filho): chamada de modelo (modelo, temperatura, effort, tokens entrada/saída/cache, custo, contexto no momento), ferramenta (nome, entrada, saída, erro, duração), delegação a worker (subárvore), julgamento (tipo, veredito), gate da fábrica, contexto/decisão. Cada span: nome, tipo, início, fim, duração, status, entrada e saída redigidas. Visão: cascata com indentação e barras no tempo, clique abre o detalhe, filtro por tipo e erros, 30 visíveis com o resto recolhível, totais iguais à soma dos spans. Já ingerido: tool_call e tool_result com ref (dão duração), message, context, gate, usage por mensagem. Tokens e custo só em chamada de modelo, nunca rateados; duração de chamada sem início registrado é inferida e marcada. Ausente = não registrado. Nomes alinhados com tracing do MLflow e OpenTelemetry GenAI (conferir a documentação).

---

# Passagem: estado da fábrica (2026-12-13, fim da sessão do worker)

Esta seção e as seguintes bastam para continuar. Branch `painel-v1` (enviado). Coordenador: `orca_session_id:e7e07a01-2bf4-4d6d-9dc6-252aa662f74f`. Um worker novo por leaf.

## Aceito e enviado
- `tela-a-servidor` (API, adapters, SSE).
- `finops-docs` (README, `.gitignore`; codex UPHELD na 2ª rodada).
- Antes: `nucleo-dados-v7`, `servidor-v2`, `evals-e2e-v12`.

## 1. `tela-b-finops`: NÃO aceito; DESENHO NOVO aprovado pelo dono (vai para worker novo)

### Decisão do dono (vale já; contador novo, até 2 rodadas, sem perguntar sobre rodada de correção)
A FinOps deixa de se atualizar sozinha. Botão "Atualizar" e "dados de <hora>" à vista. Só carrega ao abrir, ao trocar filtro/período ou no botão. Sem SSE, polling nem banner de desatualizado na FinOps. Cada carga é um instantâneo único (dados, filtro e hora juntos); trocar filtro ou atualizar fecha a fonte aberta; enquanto carrega não mostra número do filtro anterior; falha mostra erro com "tentar de novo", sem número antigo sem rótulo. O tempo real segue nas execuções e no grafo.

### A fazer
1. Reescrever o `Behavior` do spec, atualizar DESIGN e EVALS, ajustar os testes, assinar e rodar pela `/fabrica`.
2. Propriedades que só existiam pela atualização automática (remover da FinOps e registrar no spec): P8 (reconexão), D2 (repetição sozinha e aviso), D3 (aviso SSE durante a falha), D4 (voltar a período que falhou, com aviso), D7 (avisos mais rápidos que a resposta), a repetição/aviso de F3, e em F4 a parte "dado novo" (inclui a comparação de dado bruto e a escopo da lista de projetos).
3. Ficam: P4, P9, D1 (resposta antiga nunca aparece nem marca o pedido novo), D5, D6 (10 s sem resposta = erro com tentar de novo), F1, F2, F4 (trocar filtro/período/atualizar fecha a fonte; resposta atrasada não abre nada), F5, F6 (eixo dos gráficos).
4. Em aberto, confirmar com o coordenador: a Ingestão também é do leaf B e usa o mesmo store; a decisão só fala da FinOps, então por ora ela segue ao vivo (P8/D2 valem para ela).

### O que já existe (branches locais deste repo)
- `loop/T-20261213-tela-b-finops-2125503`: código mais novo (rodada 1 desta série, REFUTED). O passe interrompido da rodada 2 se perdeu com o worktree; não fazia falta (nunca julgado).
- `leaf-b-finops-4`: spec assinado com F6 (eixo Y junta custos pequenos em "0") e o anunciador em `src/components/Announcer.tsx`; testes F6 e de lista de projetos em `tests/e2e/reconexao.spec.ts`.
- Achados do juiz a não repetir: eixo Y com `toLocaleString` de 3 casas (`Finops.tsx`, `Chart`, os dois gráficos); remoção do `next-route-announcer` dentro do `ThemeButton` (não pode só apagar: `totais.spec.ts` varre o `body` e reprova shadow root).

### Como rodar
Branch novo a partir de `painel-v1`; spec + `cvg tasks gate --stamp`, commit; `git checkout <branch do código> -- src tests`, testes vermelhos, commit; `cvg bind --task` (demora alguns minutos), commit; `cvg loop --issue <spec> --agent claude --model sonnet --effort low --verify --judge codex --base <commit da assinatura>` em background. `CVG_HOME=/home/leochalhoub/fabrica/.agents`, `LD_LIBRARY_PATH=~/miniconda3/envs/dev-env/lib`, `TMPDIR=<pasta própria>` (senão outra sessão pode apagar o worktree em `/tmp`). O trabalho do executor fica sem commit no worktree do loop: commitar antes de remover.

## 2. `tela-c-execucoes`: assinado, não julgado; depende do B
Usa `data.ts`, `Fields`, `format`, `Provenance` do B. Base no branch local `wip-tela`; o adapter do Claude (pensamento vazio) é deste leaf. Achados antigos a cobrir: P1 (filhos sem papel agrupados por tipo), P7 (regra de `cache_write` do Codex), P8 (reconexão), P9 (execução cortada no período), botão Voltar. O `Behavior` do spec manda. Stash `painel-v1-tela-v2-passe2-task_684dab6328cf` (46378462895f54413cd4e226caebed25424d0d59): não apagar.

## 3. Juízes na arquitetura visual (requisito novo do dono, não iniciado)
- Cada julgamento aparece como nó de juiz, inclusive 2 rodadas do mesmo leaf, juízes diferentes e `codex exec` / `cvg verify` fora do loop. Um mesmo trace pode ter vários.
- A ligação é sempre entre SUPERVISOR e juiz (não entre executor e juiz); o executor julgado é informação da ligação. Sem evidência, marcar como inferida; nunca inventar.
- Mostrar veredito (UPHELD/REFUTED), rodada, modelo, tokens, custo e tempo quando a fonte tiver. Hoje os juízes aparecem sem dado.
- Cartão mostra temperatura junto do modelo: transcripts do Claude Code e logs do Codex desta máquina não a registram, então "não registrada", nunca um padrão presumido. Mostrar o effort (o Claude registra). Se juiz ou executor nossos passarem temperatura explícita, gravar no ledger e exibir.
- O tipo de cada juiz fica sempre visível. Referência: tipos de judges do Databricks (MLflow GenAI: correção, relevância, segurança, groundedness, guidelines, customizado); conferir a documentação oficial antes de fechar a lista. Só rotular quando o ledger ou o prompt registrar; senão "tipo não registrado".
- Gravar `judge_type` (e `judge_temperature`) em toda linha nova de `factory/runs.jsonl`.

## 4. Depois do B e do C
Conferência local com dados reais (`npm run ingest`, `npm run reconcile`, API em 127.0.0.1; nada no git), ainda não feita. No fim, um PR único `painel-v1` para `main`, sem merge e sem deploy.

## Requisitos do dono e do Designer para DEPOIS do leaf B (não implementados)
Ausente = "não registrado", nunca inventar. Cada conferência abaixo vira eval.

### A. Gráfico "Tokens por intervalo" interativo (FinOps)
Balão no hover com data, cada série e total; clicar no dia filtra; legenda liga e desliga séries. Propostas do Designer sobre o gráfico entram aqui (balão, legenda, clique na barra filtra).

### B. Tabelas
1. Tabela de agentes, colunas nesta ordem: status; agente e papel; projeto (nome curto); modelo; temperatura; effort; supervisor ou pai; nº de workers; juiz e veredito; início; duração; tokens (entrada, saída, cache); custo próprio e total com filhos; contexto máximo (marcar acima de 200k); ferramenta (Claude ou Codex); branch ou tarefa.
2. Nenhuma tabela ou lista infinita: no máximo 30 visíveis, o resto em bloco recolhível fechado com a contagem, em todas as tabelas e na lista de execuções. Totais somam TODOS os itens.
3. Componente único "30 visíveis + <details> Mais N itens" (agentes, linha do tempo, eventos, FinOps, Ingestão, execuções), montado só ao abrir; busca e filtro antes do corte; item selecionado fora dos 30 abre o bloco; rodapé com total de todos; cabeçalho e coluna do agente fixos; números à direita.
4. Evals: 31 itens = 30 + "Mais 1 item"; 30 = sem bloco; total igual aberto ou fechado e igual à soma da API; busca acha o item 31; ordem das colunas.
5. Veredito do juiz, temperatura e effort não são lidos pelos adaptadores hoje: confirmar a fonte e passar a ler.

### C. Revisão do Designer (nesta ordem)
1. Lista: nome curto repositório+workspace, título, data, custo, selos de workers, juízes e >200k; filtros só-com-workers e por fonte; rolar até o aberto.
2+3. Aresta supervisor->juiz agrupada por tarefa com o tipo do juiz; supervisor destacado com cabeçalho "1 supervisor, N workers, M juízes".
4. Cartão: modelo, temperatura, custo próprio e total, maior contexto (selo só acima de 200000).
5. FinOps: balão, legenda liga/desliga, clique na barra filtra, custo antes de tokens, tabelas em abas; limite de linhas visíveis é 30 (regra do dono, não 10).
6. Árvore em lista abaixo de 900px.
7. "Não registrado" uma vez no cabeçalho.
8. Ligação ativa distinguível sem cor.
9. Investigar cartões duplicados no ?run=29.
10-12. Acabamento; escopo dos números na Ingestão; aviso de cost-state com os dois valores.

### D. Sem coluna duplicada (junto das tabelas e cartões)
No cartão ao passar o mouse, no detalhe, na tabela e no cartão do grafo: agente sem filhos mostra uma única coluna, sem "Com os filhos", e uma linha curta "sem workers". Com filhos, as duas colunas.
Eval: fixture sem filhos não tem o texto "Com os filhos"; com 1 filho tem as duas e os totais diferem.

### E. Juiz não é filho (decisão do dono; substitui a regra anterior de juiz no total com filhos)
Custo, tokens e tempo de juiz NÃO entram em "com os filhos" nem em "nº de workers"; aparecem numa linha própria "Juízes" (quantidade, tokens, custo). O total da execução inteira soma agente, filhos e juízes, com a composição visível. A ligação supervisor->juiz é de avaliação, com traço próprio, diferente de delegação e retorno. Supervisor só com juízes mostra uma coluna e "sem workers".
Eval: fixture com 1 juiz e sem filhos não tem "Com os filhos", tem a linha "Juízes", e o total da execução é próprio + juiz.

### F. Um nó por agente, sem agrupar (ANTES do leaf C)
Substitui a Decision 8 do DESIGN (workers do mesmo papel num grupo), o P1 como "agrupados por tipo" e a coluna por tarefa como item único. Cada supervisor, worker, executor e juiz é um nó próprio, com cartão, modelo, tokens, custo e tempo, mesmo com papel ou nome iguais; repetições levam numeração ou tarefa. O limite de 30 vale para tabelas e listas, não esconde nós do grafo (zoom e rolagem).
Pré-requisito do leaf C: atualizar DESIGN e EVALS (e o Behavior do spec `tela-c-execucoes`, com nova assinatura) antes de rodar.
Eval: N agentes de mesmo papel desenham N nós e nenhum nó de grupo.

### G. Layout fixo do grafo (leaf C; substitui qualquer layout anterior; atualizar DESIGN e EVALS antes)
Em todo trace: camada 1 (topo) os JUÍZES, um nó cada, seta do juiz para o SUPERVISOR; camada 2 o supervisor; camada 3 os N workers (executores da fábrica são workers), seta do supervisor para cada um; abaixo, workers chamados por workers, na profundidade que houver. Juiz nunca abaixo de executor nem ligado a worker (o executor julgado é informação da ligação). Agente sozinho com juiz: juiz em cima apontando para o agente. Retornos, se desenhados, não mudam as camadas.
Eval (2 juízes, 3 workers, 1 sub-worker): todo juiz com y menor que o supervisor, supervisor menor que os workers, sub-worker maior que o pai; origem e destino das arestas nesses sentidos.
O sentido da seta (juiz -> supervisor) substitui o "supervisor->juiz" dos itens C e E.

### H. Zoom e centralizar no grafo (leaf C)
Botões visíveis, acessíveis por teclado e com rótulo: aproximar (+), afastar (-) e "centralizar tudo" (enquadra e centraliza o grafo inteiro). Ao abrir uma execução o grafo já vem enquadrado. Usar Controls/fitView do React Flow.
Eval: os três botões existem; depois de afastar e arrastar, "centralizar tudo" deixa todos os nós dentro da área visível, inclusive com muitos workers.

### I. Defeito do dono: juiz sozinho e sem dados (corrigir no leaf C)
Visto: cartão "judge · Fábrica · codex · inativo · ainda não rodou", tudo "sem dado", sem ligação.
1. Nó de juiz só existe se o juiz foi chamado, sempre com seta juiz -> supervisor que o chamou; nunca solto. Sem julgamento (verify ausente/SKIPPED, juiz não chamado), sem nó.
2. "Sem dado" só quando nenhuma fonte tem. No ledger do caixa-forte-app (conferido pelo coordenador): 76 linhas com judge, verify, passes, wall_s e ts, tokens nulos; o painel não mostra veredito nem tempo. Ler do ledger veredito, passes e início/fim/duração. Tokens, modelo, effort e custo do juiz: sessão do Codex (`~/.codex/sessions`) casada por diretório/worktree, task_id no prompt e janela de tempo; marcar "inferida" sem identificador direto; nunca a mesma sessão em dois julgamentos; sem correspondência, "não registrado" com o motivo. Igual para executores da fábrica (sessões do Claude no worktree do cvg).
3. "Ainda não rodou" e "inativo" não aparecem em linha de ledger encerrada.
Evals (fixture): nenhum nó de juiz sem aresta para supervisor; linha com verify mostra veredito e duração; sessão Codex casada preenche tokens e custo. Dados reais só local.

## Regras

- Regra do dono (opção B, estrita): só entra o que o juiz aprovar. Tentativas esgotadas = spec substituta com a lista fechada de propriedades a provar; lacuna nova real entra na lista. Ledger: ausente = null.
- Nada é aceito com achado do juiz aberto. Tudo passa pela `/fabrica`.
- Juiz indisponível = `AWAITING_JUDGE`; nada é aceito sem ele nem com outro juiz.
- Só dados sintéticos no git. Conferência com dados reais é local.
- Sem deploy. Não mexer no branch main nem no caixa-forte-app.
- O plugin AgentSpec recria `.claude/agents/` no início da sessão: mova para fora antes do aceite (senão `BLAST_RADIUS`).

Adaptações aprovadas pelo dono (2026-12-13): wip local do stash julgado no loop; item que já nasce verde vai a `cvg verify` avulso; medidor e lições em `factory/`; sem PR por leaf, um PR único `painel-v1` para `main` no fim, sem merge.

Lições em `factory/LESSONS.md`.

---

# Passagem: juízes ligados à sessão chamadora (2026-12-13, fatia de lig-juiz-codex/lig-ledgers)

- Prova: o parecer do juiz impresso num resultado de ferramenta (nenhum comando lido). Banco real: 95 de 104 ligados (83 provados, 12 inferidos).
- Os e2e antigos que falham (`grafo.spec`, `layout.spec`, `tema.spec`) são fechados pela folha **13 (e2e-verde)** do TASKPLAN.
- Falta das folhas 03-05: nó "chamador não encontrado", executor do `cvg loop` (04), ledger da `fabrica` (05), casar nó do ledger com a sessão.
- Feito direto, sem Task-Spec assinado nem `cvg loop` (contexto do worker); juiz codex UPHELD no diff.

---

# Passagem: PR 12 regularizado (retroativo, 2026-12-14)

- O PR 12 entrou sem Task-Spec assinado, loop nem medidor. `T-20261214-juiz-retro` foi assinado depois sobre o mesmo diff; codex UPHELD e aceite tier 1 (base `ee7c4aa`, branch `retro-juiz-2`).
- Defeito achado e corrigido com teste: parecer repetido com veredito oposto ligava os dois juízes.
- Merge de folha agora é por `folha.py merge <pr>`, que cobra spec aceito e linha no medidor.
- Gaps do juiz (cobertura, não defeito): tipo `spawn` e rótulo "ligação: inferida" sem teste explícito; várias respostas do assistente no mesmo juiz.

---

# Passagem: folha juiz-faltando (parada por contexto, 2026-12-14)

Branch `juiz-faltando` (de `origin/painel-v1` 8a10bc1). Relógio da folha: `folha.py inicio` ainda não rodado; começou às 08:19 (use `--ha` com os minutos desde então).

Feito: diagnóstico no banco real, Task-Spec `cvg/tasks/T-20261214-juiz-faltando.md` (validate e dod OK, **ainda não assinado**) e `tests/unit/juiz-faltando.spec.ts` (vermelho, sem código).

Falta: `cvg tasks gate --stamp` (passa de 2 min: rodar em background ou `folha.py fundo`), preflight, bind, `cvg loop`, juiz codex, aceite, medidor, PR para `painel-v1`, prévia. Ferramentas: `~/fabrica-uso/bin/folha.py`, `CVG_HOME=$HOME/fabrica-uso/.agents`. Outra sessão tinha um `taskspec accept` rodando na máquina.

Diagnóstico (banco da prévia, contagens):
- Juízes do `cvg loop` rodam na pasta `cvg-wt-*` do executor, com o pedido "You are an adversarial verifier" e resposta JSON: 151. Fora de `cvg-wt` e `cvg-judge`, mais 38 com o mesmo pedido.
- Nos 151: o parecer impresso liga 74; a chamada que cobre o juiz e nomeia a pasta, ou as linhas do loop, liga mais 17; concordância com o parecer 54/54. Id da folha + veredito na chamada que cobre liga mais 24; concordância 33/33.
- Previsão: cerca de 115 de 151 ligados, cerca de 36 sem prova (saída do loop filtrada, sem pasta nem id, ou várias chamadas cobrindo). Fora de `cvg-wt`: 29 ligam pelo parecer.
- 84 sessões "Você é o juiz independente" (pasta painel-v1, pareceres repetidos) não são do verificador do `cvg`: ficam fora, sem ligar.
- Exemplo do dono: as sessões 809 e 811 ligam ao worker 173 pela chamada que cobre e nomeia a pasta.
