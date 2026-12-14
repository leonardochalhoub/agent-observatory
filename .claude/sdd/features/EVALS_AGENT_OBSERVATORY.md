# EVALS: Agent Observatory (v1)

> Plano de evals escrito antes do código. Os arquivos de teste ainda não existem: são o primeiro passo do `/build` e devem falhar antes de haver implementação.

> Escritos por nós, não pelo dono. Por isso o gabarito não sai do código testado: respostas declaradas à mão nas fixtures, um segundo leitor independente e o `cost-state` do Claude Code.

## Regras

- Fixtures **sempre sintéticas**, geradas por `tests/fixtures/make.ts` com seed fixa. Nenhum trecho copiado de transcript, do caixa-forte-app ou da CLI real. Só a forma dos registros é reproduzida.
- Os "segredos" são montados em tempo de execução (prefixo concatenado) e contêm `FAKE`, para não disparar scanners nem parecer reais.
- Os evals usam `OBS_CONFIG` e `OBS_DB` temporários. Um stub substitui o `orca`. Nada lê `~/.claude`.
- Passa só com 100% dos MUST. Eval pulado conta como falha. Sem limiar parcial para segurança.
- Cada fixture tem um `expected.json` escrito à mão, nunca gerado por `src/`.
- Relógio fixo e `TZ=UTC` no processo de teste (e uma rodada com `TZ=Asia/Tokyo`), para o fuso vir do código.
- Comandos: `npm run typecheck && npm test && npm run build && npm run e2e`.

## Fixtures

| Fixture | Conteúdo |
|---------|----------|
| F-TIME | chamadas às 01:30Z, 02:59Z e 03:00Z em viradas de dia, semana, mês e ano; sessão retomada após horas; filho que termina depois do pai |
| F-TREE | supervisor, 2 workers e 1 neto; um filho sem contagem; um handoff entre bots; um ciclo forjado |
| F-BIG | 100 mil chamadas em 7 meses, gerada com seed |
| F-CODEX | rollouts sintéticos: 3 chamadas com acumulados; cached, cache write e reasoning maiores que zero; `token_count` duplicado; uma chamada com 272.000 e outra com 272.001 de input; uma com total incoerente; arquivo sem `token_usage_record`; `encrypted_content` e ids de conta plantados; juiz ligado a uma tarefa sem prova de criação |
| F-SOLO | 1 sessão, 4 chamadas; um message id repetido em 3 linhas; usage com write 5m e 1h |
| F-SUP | supervisor com 2 subagentes (`meta.json`), um com falha; e uma variante com 6 workers iguais |
| F-DIRTY | linha final sem `\n`, JSON inválido, tipo desconhecido, usage sem campos, modelo inexistente, `<synthetic>` |
| F-SEC | um segredo de cada padrão do DESIGN em prompt, argumento de ferramenta, resultado, título, caminho e erro |
| F-XSS | `<script>`, `<img src=http://127.0.0.1:9/x>`, `[x](javascript:alert(1))`, SVG com `onload`, ANSI, texto bidirecional |
| F-BILL | três sessões: `login`, `unrecorded` e uma marcada API por override |
| F-FAB | `runs.jsonl`, task spec, `_state.yaml`, `_metrics.jsonl`, acceptance, receipt, lição, ADR, gate |
| F-ORCA | JSON de `bot list`, `bot chats` e `worktree ps` com um bot que tem um worker |

## Matriz requisito → eval

| Eval | Req | Arquivo | O que faz | Critério de aprovação |
|------|-----|---------|-----------|-----------------------|
| E-ING-1 | R1, AT-002 | `unit/ingest.spec.ts` | ingere F-SOLO e F-SUP duas vezes, depois zera o cursor e repete | contagens por tabela idênticas nas três; subagentes presentes |
| E-ING-2 | R1, AT-003 | idem | grava linha pela metade, ingere, completa, ingere | antes: 0 eventos e 0 erros; depois: exatamente 1 |
| E-ING-3 | R1, AT-004 | idem | F-DIRTY | linhas válidas entram; 1 ignorada por JSON, 1 por tipo; nenhuma exceção |
| E-ING-4 | R1 | idem | acrescenta linhas; depois substitui o arquivo por um menor | só as novas são lidas; na troca, relê sem duplicar |
| E-HIST | R2, AT-005 | idem | apaga o arquivo e reingere | mesmas linhas; `origin_removed=1` |
| E-TOK | R3, AT-001 | `unit/usage.spec.ts` | soma F-SOLO | quatro categorias iguais aos números do fixture (diferença 0); campo ausente = `NULL`, exibido "sem dado" |
| E-PRICE-1 | R4 | `unit/pricing.spec.ts` | calcula com usage sintético: Sonnet 5.5 com 20 in, 19.209 out, 96.169 write 1h, 819.045 read | US$ 0,6587105 ± 1e-9 (valor que o Claude Code registrou para essas contagens) |
| E-PRICE-2 | R4 | idem | Haiku 100.000 e 100.001 tokens de prompt; fast; geo US; data anterior ao `valid_from` | faixa certa; fast = "sem dado"; 1,1× em US; sem preço vigente = "sem dado" |
| E-PRICE-3 | R4, AT-009 | idem | modelo fora da tabela | `null`, nunca 0; total "parcial (1 sem dado)" |
| E-PRICE-4 | R4 | idem | valida `prices.json` | toda linha tem `source_url`, `checked_at`, `valid_from` |
| E-BILL | R4, R5, AT-010 | `unit/billing.spec.ts` + `e2e/totais.spec.ts` | F-BILL | equivalente total = soma dos três modos; quebra por modo confere; nenhum "total em dinheiro" nem mensalidade |
| E-LABEL | R4, R5 | `e2e/totais.spec.ts` | varre o texto de todas as telas, inclusive cartão e FinOps | há "Equivalente em API (estimativa)", `≈` e o aviso; não há "custo", "gasto" nem "mensalidade" nos rótulos |
| E-ARCH | R6, AT-011 | `e2e/grafo.spec.ts` | F-SOLO, F-SUP | 1 nó; 3 nós com 2 arestas cheias e 2 tracejadas; 6 iguais viram 1 grupo que expande; status tem texto |
| E-HISTUI | R7, AT-013 | `e2e/detalhe.spec.ts` | abre o nó | abas presentes; entrada, saída, ferramenta e modelo do fixture visíveis; thinking vazio e tokens ausentes mostram "Não registrado" |
| E-LIVE | R8, AT-012 | `e2e/ao-vivo.spec.ts` | acrescenta linha com a tela aberta | visível em ≤ 3 s; posições dos nós inalteradas; sem recarregar |
| E-RO | R8 | `integration/readonly.spec.ts` | hash, mtime e lista de arquivos das raízes antes e depois de toda a suíte; raízes montadas sem permissão de escrita | nenhuma diferença e nenhum erro de permissão |
| E-SEC-1 | R9, AT-006 | `unit/redact.spec.ts` | cada padrão, mais casos que não são segredo (uuid, hash git, valor em reais) | 100% dos plantados removidos; 0 falsos positivos nos controles |
| E-SEC-2 | R9, AT-006 | `integration/vazamento.spec.ts` | ingere F-SEC; busca os valores nos bytes de `obs.db`, `-wal`, `-shm`, nos logs, em todas as respostas da API e no stream | 0 ocorrências |
| E-SEC-3 | R9, AT-006 | `e2e/vazamento.spec.ts` | abre todas as abas de F-SEC | 0 ocorrências no HTML, no payload RSC e no DOM |
| E-ALLOW | R9 | `unit/redact.spec.ts` | campo novo não listado e imagem em base64 | nenhum dos dois é gravado |
| E-XSS | R10, AT-007 | `e2e/hostil.spec.ts` | F-XSS | o texto literal aparece; nenhum `<script>`/`<img>`/`<a href^=javascript>` vindo do conteúdo; nenhum dialog; 0 requisições além da origem |
| E-CSP | R10 | `integration/headers.spec.ts` | lê os cabeçalhos | diretivas do DESIGN presentes; sem `unsafe-eval` nem `unsafe-inline` em `script-src` |
| E-NOHTML | R10 | `unit/static.spec.ts` | varre `src/` | 0 `dangerouslySetInnerHTML`, `innerHTML`, `exec(`, `shell:` |
| E-BIND | R11 | `integration/bind.spec.ts` | sobe `npm start` e `npm run dev`; tenta o IP não-loopback | escuta só em 127.0.0.1; conexão externa recusada |
| E-HOST | R11, AT-008 | `integration/guard.spec.ts` | toda rota e o SSE com `Host: evil.test`, `Origin: http://evil.test`, `null` e porta errada | 403 em todos; 200 com os legítimos |
| E-PATH | R11 | `integration/paths.spec.ts` | symlink dentro da raiz apontando para fora; `?path=../../` | arquivo externo nunca ingerido; parâmetro ignorado ou 400 |
| E-NET | R11 | `e2e/rede.spec.ts` | registra requisições do navegador e do servidor | 0 destinos além de 127.0.0.1; telemetria desligada |
| E-PT | R12 | `e2e/idioma.spec.ts` | `lang` e rótulos principais | `pt-BR`; textos esperados presentes |
| E-TEMA | R12 | `e2e/tema.spec.ts` | claro e escuro, com axe | 0 violações de contraste sérias ou críticas |
| E-ORCA | R13 | `integration/orca.spec.ts` | stub com F-ORCA; stub que falha | bot, chat e worker ligados; só os três subcomandos, sem shell; na falha, aviso e dados anteriores |
| E-FAB | R14 | `unit/fabrica.spec.ts` | F-FAB | tarefa, run, juiz, veredito e decisão com quem, o quê, por quê e evidência; campo ausente = "não registrado" |
| E-UI | R15 | `e2e/layout.spec.ts` | 1440 px e 390 px; `reduced-motion`; teclado | três zonas; no celular, folha inferior sem rolagem horizontal; sem animação; tabela de agentes navegável |
| E-ADAPT | R16 | `unit/adapter.spec.ts` | registra um adapter falso | ingere sem alterar ingest, store ou UI |
| E-DOC | R17 | `unit/docs.spec.ts` | README e `.gitignore` | seções "Como rodar" e "Antes de qualquer deploy"; `data/`, `*.db*` e screenshots ignorados |

## Fidedignidade (cada número e cada arquitetura contra a fonte)

| Eval | Req | Arquivo | O que faz | Critério de aprovação |
|------|-----|---------|-----------|-----------------------|
| E-TIME | R18, AT-014 | `unit/period.spec.ts` + `e2e/tempo.spec.ts` | F-TIME: início, fim, duração e balde de cada período | igual ao `expected.json` ao segundo; data e hora em São Paulo; execução aberta = "em andamento"; sem carimbo = "sem dado"; igual nos dois `TZ` |
| E-REL | R18 | `unit/tree.spec.ts` | F-SUP, F-TREE, F-ORCA, F-FAB | conjunto de arestas exatamente o esperado, cada uma com evidência; nenhuma aresta sem evidência; ciclo não trava |
| E-MODEL | R18 | `unit/usage.spec.ts` | execução com dois modelos e um `<synthetic>` | os dois listados, tokens separados por modelo; sintético fora |
| E-DEC | R18, R14 | `unit/fabrica.spec.ts` | cada decisão de F-FAB | quem, o quê, por quê, quando e evidência iguais; porquê ausente = "não registrado" |
| E-PROV | R18, AT-017 | `e2e/procedencia.spec.ts` | percorre todo elemento com `data-metric` em todas as telas | 100% têm "ver a fonte" (arquivo, linha, regra, hora da leitura) ou "sem dado"; a linha apontada contém o valor; nenhum número de métrica fora de `data-metric` |
| E-NODATA | R18 | `e2e/sem-dado.spec.ts` | F-DIRTY | campo ausente nunca vira 0, vazio ou traço sem explicação |
| E-SAME | R18 | `integration/metrics.spec.ts` | mesmo escopo em cartão, painel, topo e FinOps | valores idênticos |
| E-ORACLE | R19 | `integration/oracle.spec.ts` | roda `reconcile.py` e o app sobre F-SOLO, F-TREE, F-TIME, F-BILL | diferença 0 entre os dois e contra `expected.json`; o script não importa nada de `src/` |
| E-COSTSTATE | R19, AT-018 | idem | fixture com `cost-state` igual e outro divergente | igual = "confere"; divergente = relatório com as duas parcelas e a diferença; o total do painel não muda |
| E-MUT | R18 | `unit/mutation.spec.ts` | troca um preço, um token e uma aresta na cópia da fixture | a reconciliação acusa as três (prova de que os evals não passam no vazio) |

## Codex (R22)

Todos os evals de ingestão, segurança, tempo, procedência, FinOps e oráculo rodam também com F-CODEX.

| Eval | Req | Arquivo | O que faz | Critério de aprovação |
|------|-----|---------|-----------|-----------------------|
| E-CX-TOK | R22, AT-019 | `unit/codex.spec.ts` | normaliza cada chamada | quatro categorias disjuntas iguais ao `expected.json`; soma = `total_tokens`; reasoning não somado |
| E-CX-CUM | R22, AT-020 | idem | acumulados, `token_count` repetido, reingestão, arquivo sem registro por chamada | cada `response_id` uma vez; total da sessão = último acumulado; fallback sem duplicar |
| E-CX-PRICE | R22 | `unit/pricing.spec.ts` | 272.000 e 272.001; write; AT-019; modelo sem preço | faixa certa para a chamada inteira; AT-019 = US$ 0,00716; suposição "Standard, 30 min" visível; sem preço = "sem dado" |
| E-CX-BAD | R22 | `unit/codex.spec.ts` | total incoerente e campo ausente | "sem dado", nunca negativo nem 0; registrado em ingestão |
| E-CX-SEC | R22, R9 | `integration/vazamento.spec.ts` | ids de conta e `encrypted_content` | 0 ocorrências no banco, API e DOM; `auth.json` nunca aberto |
| E-CX-REL | R22 | `unit/tree.spec.ts` | juiz sem prova e juiz com id na saída da ferramenta | sem prova: fora de "com descendentes", linha "participou da tarefa"; com prova: filho |
| E-CX-ORACLE | R19, R22 | `integration/oracle.spec.ts` | `reconcile.py` contra o app e contra um `state_5.sqlite` sintético | diferença 0; divergência de `tokens_used` é mostrada |

## Cartão do agente (R21)

| Eval | Req | Arquivo | O que faz | Critério de aprovação |
|------|-----|---------|-----------|-----------------------|
| E-CARD-1 | R21 | `e2e/cartao.spec.ts` | hover, foco por Tab e toque (viewport móvel) em nó de F-SOLO | os três abrem o mesmo cartão; Esc e toque fora fecham; axe sem violação séria; cabe na tela a 390 px |
| E-CARD-2 | R21, AT-015 | idem | supervisor, worker e neto de F-TREE | equivalente, 4 categorias, total, início, fim e duração iguais ao `expected.json`; supervisor mostra "Só este agente" e "Com os filhos"; handoff não entra; neto contado uma vez; duração da árvore não é soma |
| E-CARD-4 | R21, AT-021 | idem | F-TREE sem interagir | cada card mostra o próprio e um único "com descendentes" (ou "sem descendentes"), iguais ao `expected.json`; topo = união das chamadas, menor que a soma dos cards "com descendentes" e igual à soma dos cards próprios |
| E-CARD-3 | R21, AT-016 | idem | filho sem contagem; nó sem execução; grupo de 6 | "parcial (N sem dado)", nunca 0; "ainda não rodou"; "soma de 6 agentes" |

## FinOps (R20)

| Eval | Req | Arquivo | O que faz | Critério de aprovação |
|------|-----|---------|-----------|-----------------------|
| E-FIN-PER | R20 | `unit/period.spec.ts` | Dia, Semana, Mês, 6 meses e De/Até com relógio fixo | limites de calendário em São Paulo; semana começa na segunda; De/Até inclusivo e invertido é corrigido |
| E-FIN-SUM | R20 | `integration/finops.spec.ts` | F-TIME e F-TREE em cada período e filtro | soma dos baldes = cartão = soma das linhas de cada quebra = `expected.json`; filtro de projeto confere |
| E-FIN-UI | R20 | `e2e/finops.spec.ts` | pílulas, De/Até, projeto; claro, escuro e 390 px | intervalo escrito; tabela para cada gráfico; sem eixo duplo; aviso "dados desde <data>" quando o histórico é menor que o período; estado vazio diz "sem dado" |
| E-FIN-SNAP | R20 | `e2e/reconexao.spec.ts` | dado novo no disco com a FinOps aberta | nenhum `/api/stream`, nada muda sozinho; "Atualizar" traz o dado novo e a hora nova |
| E-FIN-LOAD | R20 | idem | carga pendente, por filtro ou botão | nenhum número da carga anterior; fonte aberta fecha; resposta antiga não aparece |
| E-FIN-SRC | R20 | `e2e/reconexao.spec.ts` | fonte pedida depois de o relógio do servidor cruzar meia-noite, semana e mês com a tela aberta | mesma fonte de antes da virada, para todo tipo de número: a fonte usa o intervalo de datas do instantâneo |
| E-FIN-AXIS | R20 | `e2e/reconexao.spec.ts` | custos de fração de centavo, de centavos e de centenas de milhões | eixo Y com base 0, rótulos distintos, topo >= maior pilha |
| E-FIN-ERR | R20 | idem | falha, 10 s sem resposta, lista de projetos que falha | erro com "Tentar de novo", sem número, sem nova tentativa sozinha |
| E-ING-LIVE | R8 | idem | Ingestão aberta: linha nova, reconexão, falha | atualiza sozinha, avisa "desatualizados" e repete até funcionar |

Removidos da FinOps (dono, 2026-12-13, sem atualização automática): P8, D2, D3, D4, D7, repetição e aviso de F3, parte "dado novo" de F4. P8, D2, D3, D6 e D7 seguem na Ingestão.

| Eval | Req | Arquivo | O que faz | Critério de aprovação |
|------|-----|---------|-----------|-----------------------|
| E-FIN-PERF | R20 | `integration/finops.spec.ts` | F-BIG, consulta de 6 meses | menos de 2 s |

## Aceite manual (não automatizável)

| Item | Critério |
|------|----------|
| Dados reais | o dono abre uma execução do caixa-forte e reconhece a arquitetura |
| Codex real | numa sessão, o dono compara o total com o que o Codex mostra |
| Reconciliação real | `npm run reconcile` nos dados reais: 0 diferenças entre painel e script; cada diferença com `cost-state` listada e explicada; relatório só em `data/` |
| Conferência do dono | abre "ver a fonte" numa amostra de 5 execuções e reconhece os números |
| Aparência | screenshots claro e escuro, fora do git, aprovados pelo dono |

## Limites conhecidos destes evals

- A redação só é provada para os padrões listados; segredo de formato desconhecido ou dado financeiro em texto livre pode ficar.
- As fixtures imitam o formato atual do Claude Code; uma mudança de formato aparece como "ignoradas" na tela de ingestão, não como falha de teste.

---

## Spans (v4)

Fixture F-SPAN (sintética, em `tests/fixtures/make.ts`): raiz Claude com 2 chamadas de modelo (uma sem `usage`), ferramenta ok, ferramenta com erro, ferramenta sem resultado, 1 delegação com worker que chama 1 ferramenta, 1 juiz `REFUTED` e 1 gate; segredo plantado na entrada de uma ferramenta; uma sessão Codex com 1 ferramenta. Também 1 contexto e 1 decisão; três chamadas Codex em três turnos: `effort` `high`, depois um turno sem `turn_context`, depois `low`; um worker sem `tool_use_id`; um juiz com `judge_temperature` gravada e a "sem usage" com modelo gravado. Variante de 31 passos. Cada linha abaixo falha na implementação sabotada indicada.

| Eval | Req | Arquivo (folha) | Critério | Sabotagem que reprova |
|------|-----|-----------------|----------|-----------------------|
| E-SPAN-1 | S1, AT-S1 | `unit/spans.spec.ts` (spans-dados) | árvore exata (id, parentId, type, nome); worker sob a delegação; juiz sob a raiz | filho pendurado na raiz |
| E-SPAN-2 | S4, AT-S2 | idem | erro = error com duração registrada; sem resultado = fim nulo, unset; Codex = unset; `REFUTED` = ok | sem resultado vira ok ou duração 0 |
| E-SPAN-3 | S3, S5 | idem | tokens/custo/contexto só em `llm`; chamada sem usage existe, com nulos; `model` igual ao gravado; `effort` `high`, nulo e `low` nessa ordem, nulo onde não há; `contextTokens` e `costNanoUsd` de cada chamada iguais ao valor calculado à mão na fixture (chamadas com contextos diferentes); temperatura do modelo nula | rateio, chamada sem usage omitida, 0 no lugar de nulo, temperatura 1.0, effort ou modelo descartado; um effort por execução; contexto constante |
| E-SPAN-4 | S6 | idem | toda duração de `llm` é `inferred` e tem o valor esperado da fixture; blocos do Codex ligados por ordem são `inferred`; sem anterior = nula; negativa = nula | inferida sem marca |
| E-SPAN-5 | S7, AT-S3 | idem | soma dos `llm` = `tree.total`; os sob `judgment` = `tree.judges` (tokens e nanoUsd, diferença 0); `count` por tipo = contagem exata da fixture; spans `agent` fora a raiz e fora de `judgment` = workers da árvore (o sem `tool_use_id` conta, sob o pai, `inferred`); spans `judgment` = juízes | pai soma o filho no próprio span; contagem que pula ou duplica um tipo |
| E-SPAN-6 | AT-S4 | `e2e/spans-dados.spec.ts` | rota responde; id inexistente, de juiz e malformado = 404; segredo ausente; corpo grande com `truncated` | corpo cru |
| E-SPAN-7 | esquema | `unit/spans.spec.ts` | banco sem `call_id` relido: 0 eventos novos, `call_id` preenchido; origem apagada: saída "não registrada" | reler duplica |
| E-SPAN-8 | S8, AT-S4 | `e2e/spans-tela.spec.ts` (spans-tela) | indentação por nível; clique mostra entrada e saída; "só erros" mostra o erro e os ancestrais; filtro por tipo `tool` mostra só ferramentas e ancestrais; total igual nos dois; com tempo, a barra existe e sua posição e largura são proporcionais a início e duração no trace (dois spans com inícios e durações diferentes, tolerância 1px); sem tempo = sem barra e "não registrado"; segredo plantado ausente do DOM inteiro, com os detalhes abertos | total muda com o filtro; sem filtro por tipo; detalhe lê corpo cru; nenhuma barra ou barras iguais |
| E-SPAN-9 | S8 | idem | 31 spans = 30 visíveis + "Mais 1 item"; 30 = sem bloco | lista inteira |
| E-SPAN-11 | S1-S7 | `unit/spans.spec.ts` (spans-dados) | **árvore dourada**: a resposta inteira (todos os spans, todos os campos, inclusive cada categoria de token, e `totals`) é igual, por comparação profunda, ao esperado escrito à mão a partir da F-SPAN, sem usar o código do painel. Na F-SPAN, as categorias de token têm valores todos diferentes entre si e entre chamadas | categorias trocadas; ferramenta ok do Claude marcada unset; qualquer campo errado em qualquer span; effort herdado de outro turno |
| E-SPAN-10 | S1, S2, S4 | `unit/spans.spec.ts` (spans-dados) | para cada um dos 8 tipos: nome, `type`, início, fim, duração, status, entrada e saída iguais ao esperado da fixture (nulo onde não há); julgamento com tipo, `REFUTED` e a temperatura gravada; gate, contexto e decisão instantâneos; nomes OTel/MLflow iguais à tabela do DESIGN | tipo omitido; veredito perdido; instantâneo com duração 0; nome fora do mapa |

Comandos: `npm run typecheck && npm run build && npx vitest run && npx playwright test tests/e2e/spans-dados.spec.ts --max-failures=3` (idem `spans-tela`).
