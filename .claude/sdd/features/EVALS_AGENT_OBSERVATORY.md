# EVALS: Agent Observatory (v1)

> Plano de evals escrito antes do código. Os arquivos de teste ainda não existem: são o primeiro passo do `/build` e devem falhar antes de haver implementação.

> **Rascunho** anterior ao BRAINSTORM: faltam a aba FinOps e os evals de fidedignidade.

## Regras

- Fixtures **sempre sintéticas**, geradas por `tests/fixtures/make.ts` com seed fixa. Nenhum trecho copiado de transcript, do caixa-forte-app ou da CLI real. Só a forma dos registros é reproduzida.
- Os "segredos" são montados em tempo de execução (prefixo concatenado) e contêm `FAKE`, para não disparar scanners nem parecer reais.
- Os evals usam `OBS_CONFIG` e `OBS_DB` temporários. Um stub substitui o `orca`. Nada lê `~/.claude`.
- Passa só com 100% dos MUST. Eval pulado conta como falha. Sem limiar parcial para segurança.
- Comandos: `npm run typecheck && npm test && npm run build && npm run e2e`.

## Fixtures

| Fixture | Conteúdo |
|---------|----------|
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
| E-BILL | R5, R18, AT-010 | `unit/billing.spec.ts` + `e2e/totais.spec.ts` | F-BILL | três totais; nenhum elemento com a soma entre modos; "total em dinheiro" = só API; mensalidade separada |
| E-LABEL | R4, R5 | `e2e/totais.spec.ts` | varre o texto das telas | há "Equivalente em API (estimativa)", `≈` e o aviso; não há "custo" nem "gasto" nos rótulos |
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

## Aceite manual (não automatizável)

| Item | Critério |
|------|----------|
| Dados reais | o dono abre uma execução do caixa-forte e reconhece a arquitetura |
| Conferência de tokens | numa sessão real com `cost-state`, a soma por modelo é comparada; diferença registrada e explicada |
| Aparência | screenshots claro e escuro, fora do git, aprovados pelo dono |

## Limites conhecidos destes evals

- A redação só é provada para os padrões listados; segredo de formato desconhecido ou dado financeiro em texto livre pode ficar.
- As fixtures imitam o formato atual do Claude Code; uma mudança de formato aparece como "ignoradas" na tela de ingestão, não como falha de teste.
