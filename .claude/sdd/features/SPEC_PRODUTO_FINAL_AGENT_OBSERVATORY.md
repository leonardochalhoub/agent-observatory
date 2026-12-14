# Spec do produto final: agent-observatory (2026-12-13)

Complementa DEFINE/DESIGN/EVALS do agent-observatory; onde houver conflito, vale este arquivo. Folhas e ordem: `factory/TASKPLAN.md`.

## 1. DEFINE

Um painel local que mostra, para Claude Code e Codex, quem chamou quem (bots, supervisores, workers, juízes), o que cada um recebeu, fez, decidiu e devolveu, em tempo real e no histórico, com tokens, custo pelo preço oficial de API e tempo. Depois, uma versão Vercel com autenticação e só métricas sanitizadas. Ausente = "não registrado", nunca presumido.

Estados: **FEITO** (conferido no código de `origin/painel-v1` @ a5ea0a1; PR indicado, "direto" = commit sem PR) · **PARCIAL** · **BRANCH** (não aceito) · **NÃO** (não começado).

| R | Requisito | Estado e evidência | Folhas |
|---|---|---|---|
| R1 | Claude Code e Codex ingeridos | FEITO, direto (`adapters/claude-code.ts`, `codex.ts`) | 13 (regressão), 23 |
| R2 | Ligar cada worker e juiz a quem o chamou; juiz não é execução separada | **NÃO, defeito prioritário** | 01-05 |
| R3 | Histórico, contexto, entradas, saídas, decisões | PARCIAL: API `runDetail` direto; nenhuma tela | 14 |
| R4 | Modelos e tempo real | PARCIAL: modelo no nó e SSE (`data.ts`), direto | 15 |
| R5 | Papel dos bots | PARCIAL: `derive.ts` marca `kind=bot`, e a lista esconde (`openable`) | 02, 08 |
| R6 | Tokens, custo e tempo no hover e em cada cartão, próprio e total | PARCIAL (#7): só custo; sem tokens, hover ou tempo (só no juiz) | 11 |
| R7 | Grafo: juiz em cima -> supervisor -> workers -> sub-workers; um nó por agente | PARCIAL (#2, #4): camadas prontas para as arestas que existem; cartões duplicados relatados em `?run=29` | 01-04, 22c |
| R8 | Juiz não é filho, linha própria; vários por trace | FEITO (#6); sessões do Codex fora (R2) | 03 |
| R9 | Juiz nunca sozinho nem sem dado quando a fonte tem | PARCIAL (#5, #6): veredito e tempo sim; tokens/modelo/custo BRANCH `juiz-sessoes` | 05, 06 |
| R10 | Tipo do juiz sempre visível (Databricks/MLflow; "não registrado" sem prova) | FEITO (#5, #6) | 03, 13 (regressão) |
| R11 | Zoom +/-, "centralizar tudo", abre enquadrado | PARCIAL (#4): só `fitView`; sem botões | 12 |
| R12 | Nomes legíveis (há UUIDs) | NÃO: `name ?? title ?? role ?? external_id` | 08 |
| R13 | Busca, filtros, voltar/avançar | NÃO (`Runs.tsx`) | 09 |
| R14 | Cartão: modelo, temperatura, effort, custo, contexto máximo, selo >200k (supervisores e workers) | PARCIAL (#7): falta effort; temperatura só de juiz | 07, 11 |
| R15 | Sem coluna duplicada sem filhos | FEITO no cartão (#7); detalhe e tabela NÃO existem | 11, 14, 20 |
| R16 | Spans: cascata, detalhe, filtro tipo/erro, totais = soma | BRANCH `spans-spec` (só documentos) | 16-18 |
| R17 | Tabela de agentes completa | NÃO | 19, 20 |
| R18 | Máx. 30 linhas visíveis em qualquer lista, totais sobre tudo, números à direita | PARCIAL (#4): só a lista de execuções | 10 |
| R19 | FinOps: dia/semana/mês/6 meses, De/Até, projeto em lista aplicado na hora, Atualizar com hora, sem automático, "ver a fonte" | FEITO (#3) | 13 (regressão), 21 |
| R20 | Gráficos: hover, clique no dia filtra, legenda liga/desliga, Y em 0 | PARCIAL (#3): só Y em 0 | 21 |
| R21 | Evals de fidedignidade, datas e horas | PARCIAL: `tests/unit` (pricing, period, dados), direto e #3 | cada folha, 23 |
| R22 | Conferência com dados reais só local | NÃO (`scripts/reconcile.ts` existe) | 23 |
| R23 | Pontos do Designer | NÃO | 09, 10, 11, 12, 20, 21 (C1-C5), 22a-22d (C6-C12) |
| R24 | e2e verde | NÃO: o HANDOFF registra falhas (hostil, idioma, procedencia, totais); não rodei | 13 |
| R25 | Prévia estável em :4400 (systemd `obs-previa`) | FEITO: serviço ativo, HTTP 200 em 2026-12-13; não derrubar | 13, 26 (conferir HTTP 200, sem derrubar) |
| R26 | Arquitetura de agentes visível | PARCIAL (#4): grafo sem os vínculos de R2 | 01-05 |
| R27 | Depois Vercel: autenticação e só métricas sanitizadas antes de qualquer deploy | NÃO | 24, 25 |
| R28 | Um PR `painel-v1` -> `main`, sem deploy | NÃO | 26 |

## 2. DESIGN

### 2.1 Causa do defeito R2 (código e dados reais, só contagens)
1. `derive.ts` não lê o preâmbulo de despacho da Orca ("You are a dispatched worker … coordinator's Orca session ID is … Your Orca session ID is …"); só lê `From: ORCA_SESSION_ID`, que vira `handoff`. Na amostra: 64 das 250 sessões Claude mais recentes são workers com preâmbulo.
2. `Runs.openable` = `kind === "main"`: ignora aresta de entrada, então filho ligado continua listado como execução e desenhado como "supervisor".
3. Codex: 353 de 353 sessões são `codex_exec` (juízes e executores). `derive` só liga se o id aparecer na saída da ferramenta: apareceu em 0 casos.
4. `config/observatory.json` lê só o ledger de `~/caixa-forte-app`.

### 2.2 Regras de ligação (nesta ordem; a primeira que provar vale; cada aresta guarda a evidência)
- **Identidade de tarefa:** em toda regra, chave, agrupamento e casamento, "tarefa" é o par (repositório, `T-…`); o repositório vem do cwd ou do ledger, e worktrees do mesmo repositório contam como um. Juiz ou executor em cwd temporário (`cvg-judge-*`, `cvg-wt`) sem repositório próprio casa pela `T-…` e janela e herda o repositório do chamador (chamada `cvg` ou ledger); candidatos em dois repositórios = ambíguo. Sem chamador nem repositório, a chave é a própria sessão. O mesmo `T-…` em dois repositórios nunca se funde.
- **Worker Orca:** pai = a sessão cujo preâmbulo diz "Your Orca session ID" = coordenador; senão a única sessão que rodou `orca orchestration … --from <coordenador>` (resolveu 8 de 10 coordenadores da amostra); senão o chat do bot (`orca.chats`) ativo no início do worker (inferida); senão nó **"coordenador Orca <4 hex> (sessão não encontrada)"**, raiz dos seus workers. Um worker nunca é rotulado supervisor.
- **Juiz Codex:** é juiz se o cwd é `/tmp/cvg-judge-*`; fora dele, só se o 1º pedido começa com "You are an adversarial verifier" **e** há chamada `cvg verify|loop` da mesma tarefa na janela. O texto sozinho não basta: a sessão continua listada. Tarefa = `T-…` do pedido. Supervisor = a sessão cuja chamada `cvg verify|loop` cita a tarefa e cuja janela contém o início do juiz; senão o supervisor do ledger da tarefa; sem nenhum, vale a regra de raiz abaixo.
- **Executor `cvg loop` (Claude ou Codex em `cvg-wt`):** mesmo critério por tarefa e janela; é worker de quem rodou o loop.
- **Sessão ligada a um nó do ledger é o mesmo agente:** um nó só, um custo só.
- Ambíguo (dois candidatos) não liga a nenhum deles. Worker com preâmbulo nunca é raiz: com coordenador ausente ou ambíguo fica sob o nó "coordenador Orca <4 hex> (sessão não encontrada | ambígua)", que é o item da lista.
- **Regra de raiz (única, vale para todo tipo):** sessão com prova de que foi chamada (preâmbulo Orca, cwd `cvg-wt`/`cvg-judge-*`, `parent_thread_id`, pasta `subagents`, juiz classificado) **nunca é item da lista**. Sem chamador identificado, fica sob um nó "chamador não encontrado (<tipo>, <chave>)": chave = coordenador Orca, ou tarefa (repositório, `T-…`), ou a própria sessão. Esse nó é o item da lista. Raiz comum = sessão sem prova nenhuma de chamada.

### 2.3 Onde cada dado existe
| Dado | Claude Code | Codex | Ledger da Fábrica | Hoje |
|---|---|---|---|---|
| modelo | `message.model` | `turn_context.model` | não | lido |
| effort | campo `effort` do registro `assistant` (12253 de 12262 na amostra) | `turn_context` (raro: 2 de 353 sessões) | não | **não lido** |
| temperatura | não há | não há | `judge_temperature` | só juiz |
| tokens, contexto | `message.usage` | `token_usage_record` | nulos | lido |
| custo | tokens x `config/prices.json` (conferir no preço oficial na folha 11) | idem | não | lido |
| veredito, passes, tipo | não | não | `verify`, `passes`, `judge_type` | lido |
| coordenador/worker Orca | preâmbulo no 1º pedido | idem | não | **não lido** |
| título | `ai-title`, `custom-title` | 1º pedido do usuário | `title` do Task-Spec | parcial |

### 2.4 Demais decisões
- Totais: próprio; com filhos (= próprio + descendentes, sem juiz); juízes em linha própria; execução = "com filhos" da raiz + juízes (o próprio nunca é somado de novo: supervisor 1, workers 2, juiz 1 = 4). Tempo: duração própria e do início ao fim do trace, nunca somada entre pai e filho.
- Nome legível: nome dado > título > 1ª linha do pedido (sem preâmbulo, redigida, 80 car.) > "papel · projeto · hora". Nome, título ou pedido que seja ou contenha só um UUID é descartado e passa ao próximo da precedência. Nunca UUID. Repetidos levam a hora.
- Spans: o desenho do branch `spans-spec` (Decision 14 e mapa OTel/MLflow) é reaproveitado, com as duas correções do juiz (folha 16).
- Juiz-sessões: reaproveita `src/server/sessions.ts` do branch `juiz-sessoes`.
- Vercel: exporta um arquivo só de agregados (data, projeto por apelido, modelo, tokens, custo, duração); nada de corpo, caminho, branch ou título. Autenticação em `src/lib/` (`**/auth/**` é protegido). Deploy e gasto exigem o dono.

## 3. EVALS
- Teto dinâmico por folha (dono, 2026-12-13): estimate_min antes de começar (partida XS 10, S 20; depois a mediana de `duration_s`/60 das 5 últimas do mesmo tamanho em `factory/runs.jsonl`, contando só linhas com `size` e `duration_s` preenchidos; com menos de 5 dessas, vale a partida; toda linha nova grava os dois campos); conferir o progresso no tempo estimado; limite duro 2x. Agir na hora se o mesmo achado voltar, se passarem 10 min sem commit nem veredito ou se o juiz levar mais de 3 min: achar a causa, corrigir de forma determinística, um ciclo novo; se falhar, estacionar e informar. Nada com defeito é mergeado. Contexto máximo de 200k. Folha grande demais é fatiada. Total de partida: 29 folhas, 420 min (referência, não teto).
- Por folha: dataset `factory/golden/<folha>.jsonl` sintético, escrito antes do código; scorers de código primeiro; juiz de outra família só no diff e spec; medidor em `factory/runs.jsonl`.
- **Bordas obrigatórias** (toda folha, cada uma com teste ou "n/a: motivo"): **U** parâmetro de URL (ausente, vazio, malformado, inexistente, de outro tipo, fora da lista); **B** banco antigo relido sem duplicar; **V** vazio e colisão de nomes; **D** virada de dia/ano em America/Sao_Paulo; **S** sem dado = "não registrado".
- Globais: The response must not show a number that differs from the sum of its source rows. The response must not show a default for absent data. The response must not show a UUID as a name. The response must not show a secret or raw body outside the local detail view. The response must not count the same session twice.
- Dourado do defeito R2: 1 coordenador, 3 workers Orca, 1 sub-worker, 1 executor `cvg loop`, 2 juízes Codex -> 1 item na lista; 5 nós abaixo do supervisor nas camadas certas; 2 juízes acima; 0 execução solta. Sabotagem (ignorar preâmbulo ou listar filhos) reprova.
- Fim: e2e inteiro verde e reconciliação local com diferença 0.
