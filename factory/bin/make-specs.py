"""Gera os Task-Specs (format v3) a partir de uma tabela única. Fonte: este arquivo."""
import datetime, pathlib, textwrap

COMMON = [".claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md", ".claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md", ".claude/sdd/features/EVALS_AGENT_OBSERVATORY.md"]
def vt(*files): return "npx vitest run " + " ".join(files)

TASKS = [
 ("harness", "M", [], "Montar o esqueleto Next.js, TypeScript, vitest, Playwright e as configurações",
  ["package.json","package-lock.json","tsconfig.json","next.config.ts","vitest.config.ts","playwright.config.ts","next-env.d.ts","config/observatory.json","config/prices.json",".gitignore","src/app/layout.tsx","src/app/page.tsx"],
  {"B-1":"GIVEN o repo sem código WHEN as dependências são instaladas THEN `npm run typecheck` e `npm run build` terminam com 0, e `dev` e `start` escutam só em 127.0.0.1",
   "B-2":"GIVEN os preços do DESIGN WHEN `config/prices.json` é lido THEN segue o formato do CONTRACT e os valores batem com as tabelas"},
  [("eval_1","B-1","npm run typecheck && npm run build && node -e 'const s=require(\"./package.json\").scripts; for (const k of [\"dev\",\"start\"]) if(!s[k].includes(\"-H 127.0.0.1\")) process.exit(1)'"),
   ("eval_2","B-2","node factory/gates/prices.mjs")]),
 ("fixtures-oraculo", "M", ["harness"], "Gerar fixtures sintéticas, expected.json à mão e o segundo leitor independente",
  ["tests/fixtures/","tests/oracle/"],
  {"B-1":"GIVEN um diretório vazio WHEN `node tests/fixtures/make.ts <dir>` roda THEN cria as fontes sintéticas de todos os cenários F-* do plano de evals",
   "B-2":"GIVEN as fixtures WHEN `tests/oracle/reconcile.py` roda THEN o resultado é igual ao `expected.json` escrito à mão, sem importar nada de src/"},
  [("eval_1","B-1, B-2","python factory/gates/oracle.py")]),
 ("fixtures-oraculo-v2", "S", ["harness"], "Fechar os achados do juiz nas fixtures e no oráculo (substitui fixtures-oraculo, esgotada)",
  ["tests/fixtures/","tests/oracle/"],
  {"B-1":"GIVEN as fixtures da tentativa anterior WHEN os achados restantes são corrigidos THEN o gate do oráculo, agora com essas checagens, passa. F-BIG é gerado só com --big, por decisão do supervisor",
   "B-2":"GIVEN um destino com arquivos alheios, um rollout sem acumulado e o expected.json WHEN o gate roda THEN nada alheio é apagado, não há chamada espúria e o Codex tem valores por chamada"},
  [("eval_1","B-1, B-2","python factory/gates/oracle.py && python factory/gates/oracle2.py")]),
 ("fixtures-oraculo-v3", "XS", ["harness"], "Fechar o acumulado zerado no oráculo (substitui fixtures-oraculo-v2, esgotada)",
  ["tests/fixtures/","tests/oracle/"],
  {"B-1":"GIVEN um token_count cujo acumulado é zero WHEN o oráculo lê o rollout THEN não conta chamada, e as demais sessões continuam contadas. Escopo do juiz: só este comportamento e regressões que ele cause; o restante já foi revisado em três rodadas"},
  [("eval_1","B-1","python factory/gates/oracle.py && python factory/gates/oracle2.py")]),
 ("evals-servidor", "M", ["fixtures-oraculo-v3"], "Escrever os evals unitários e de integração antes do código",
  ["tests/unit/","tests/integration/"],
  {"B-1":"GIVEN o plano de evals WHEN os testes são escritos THEN cada eval não visual aparece no título de um teste, com as asserções do critério",
   "B-2":"GIVEN que o código ainda não existe WHEN a suíte roda THEN falha (vermelho), nunca passa no vazio"},
  [("eval_1","B-1","node factory/gates/coverage.mjs server"),("eval_2","B-2","! npx vitest run >/dev/null 2>&1")]),
 ("evals-servidor-v2", "XS", ["fixtures-oraculo-v3"], "Fechar as cinco lacunas restantes dos evals (substitui evals-servidor, esgotada)",
  ["tests/unit/","tests/integration/"],
  {"B-1":"GIVEN os testes da tarefa anterior WHEN corrigidos THEN (a) E-SAME e o total geral contam todas as chamadas conforme o CONTRACT e o finops informa quality.undatedCalls; (b) E-SEC-2 só encerra o stream depois de ver o evento da linha acrescentada e o conteúdo servido; (c) E-RO cobre também a reconciliação; (d) E-HOST recusa Host e Origin locais diferentes entre si; (e) E-FIN-SUM confere chaves e parcelas de byAgent. Escopo do juiz: só estes cinco itens e regressões que causem"},
  [("eval_1","B-1","node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1")]),
 ("evals-servidor-v3", "S", ["fixtures-oraculo-v3"], "Evals do servidor contra a lista fechada de propriedades (substitui v2, aceite revogado)",
  ["tests/unit/","tests/integration/"],
  {"B-1":"Lista fechada de propriedades (cada uma precisa ser provada por um teste que falha com a implementação errada): "
   "P1 SSE: o evento `change` traz data {ts, runIds:number[]} (CONTRACT emendado); após o append, o teste exige um evento completo cujo runIds contém o id da execução alterada, e exige nenhum evento com runIds não vazio em 12 s de ociosidade antes do append (emissor periódico falha). "
   "P2 E-SEC-2 procura segredos no stream inteiro e o marcador da linha nova nas respostas servidas. "
   "P3 E-FIN-SUM confere chaves e parcelas de byAgent também em F-TIME, por período (dia, semana, mes, 6meses, intervalo), contra valores declarados à mão no teste a partir da fixture, além de F-TREE, F-BILL e f-codex; total sem filtro contra expected.json; quality.undatedCalls 2 no geral e 0 em f-tree; a consulta de 6 meses cronometrada exige a contagem exata. "
   "P4 E-ADAPT registra e ingere um adapter falso. P5 E-MUT roda `npm run reconcile` nas três mutações e exige acusação no relatório. P6 E-CX-ORACLE exige a divergência de codex_state no relatório. "
   "P7 E-DEC compara o conjunto completo de decisões. P8 E-CX-SEC observa tentativas de abrir auth.json. P9 E-REL compara arestas árvore por árvore, sem esconder duplicata, com evidência não vazia. "
   "P10 E-CX-BAD confere as três chamadas inválidas uma a uma. P11 E-ORCA exige bot chats de cada bot. P12 E-PRICE-2 e E-CX-PRICE testam as fronteiras com cache empurrando o prompt. "
   "P13 E-RO cobre também a reconciliação. P14 E-HOST recusa Host e Origin locais diferentes entre si. P15 todo ID de `factory/gates/coverage.mjs` cumpre o critério da sua linha no plano de evals"},
  [("eval_1","B-1","node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1")]),
 ("evals-servidor-v4", "XS", ["fixtures-oraculo-v3"], "Cinco propriedades restantes dos evals do servidor (substitui v3, esgotada)",
  ["tests/unit/","tests/integration/"],
  {"B-1":"Lista fechada de propriedades: "
   "P16 E-CX-ORACLE exige em `checked` TODAS as sessões do state_5.sqlite, com app, reference e diff de cada uma. "
   "P17 E-FIN-SUM confere, em cada um dos cinco períodos SEM filtro de projeto, o total contra valores declarados à mão. "
   "P18 nenhuma linha de balde ou quebra com calls 0 pode ter tokens ou valor: confira antes de descartar (ou exija que não existam). "
   "P19 E-RO falha se a reconciliação sair com código diferente do esperado ou imprimir erro de permissão em qualquer língua ou formato (Permission denied, EACCES, EPERM, EROFS, PermissionError). "
   "P20 métricas own e subtree de TODOS os nós de cada árvore conferidas, inclusive nós intermediários vistos a partir de uma raiz acima. "
   "P1 a P15 do spec v3 (em tasks/parked/) já foram provadas; refute sobre elas só por regressão"},
  [("eval_1","B-1","node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1")]),
 ("evals-servidor-v5", "XS", ["fixtures-oraculo-v3"], "Horários dos nós sem chamada nos evals de árvore (substitui v4, esgotada)",
  ["tests/unit/","tests/integration/"],
  {"B-1":"Lista fechada de propriedades: "
   "P21 em own e subtree de TODO nó de toda árvore, startedAt, endedAt e durationMs são conferidos sem verificação condicional: nó ou subárvore sem chamada (nós da Fábrica, sem sessão em expected) exige os três iguais a null. "
   "P1 a P20 das specs v3 e v4 (em tasks/parked/) já foram provadas; refute sobre elas só por regressão"},
  [("eval_1","B-1","node factory/gates/coverage.mjs server && ! npx vitest run >/dev/null 2>&1")]),
 ("evals-e2e", "M", ["fixtures-oraculo-v3"], "Escrever os evals de navegador antes da interface",
  ["tests/e2e/"],
  {"B-1":"Lista fechada de propriedades: "
   "P1 todo ID e2e de `factory/gates/coverage.mjs` cumpre o critério da sua linha no plano de evals, com valores esperados do expected.json, nunca recalculados pelo código testado. "
   "P2 usa só os data-testid, textos e rotas do CONTRACT; cada teste sobe o servidor de produção com fixtures em diretório temporário. "
   "P3 cartão do agente: hover, foco por teclado e toque; só este agente e com os filhos, campo a campo. "
   "P4 toda métrica visível tem data-metric e procedência ou diz sem dado. "
   "P5 conteúdo hostil e segredos verificados no DOM, no HTML e no payload, sem requisição fora da origem. "
   "P6 nenhum teste passa com página vazia ou sem o elemento que verifica (assere presença antes de ausência). P7 sem skip, todo, only ou espera cega como única sincronização"},
  [("eval_1","B-1","node factory/gates/coverage.mjs e2e && npx playwright test --list >/dev/null")]),
 ("evals-e2e-v2", "S", ["fixtures-oraculo-v3"], "Fechar as seis lacunas restantes dos evals de navegador (substitui evals-e2e, esgotada)",
  ["tests/e2e/"],
  {"B-1":"Lista fechada de propriedades: "
   "P8 nenhum número de métrica fora de data-metric passa em E-PROV, seja qual for o rótulo (ex.: Tokens: 42), inclusive dentro e ao lado de gráficos; só eixos e marcas do gráfico são isentos. "
   "P9 a procedência mostra a regra com conteúdo específico esperado (não só a palavra) e o horário da leitura, distinto do horário do evento e dentro da janela da ingestão do teste. "
   "P10 E-CARD-4 exige os valores próprios, dos descendentes e o total VISÍVEIS. "
   "P11 cartão de agente com filhos: as duas colunas conferidas campo a campo por hover, por foco de teclado e por toque. "
   "P12 E-NODATA rejeita zero apenas nos campos ausentes; zeros legítimos (ex.: cache de msg_d3) devem aparecer como 0. "
   "P13 E-ARCH confere a direção desenhada de cada traço (início no card de origem, ponta no card de destino), sem ordenar extremos. "
   "P1 a P7 da spec evals-e2e (em tasks/parked/) já foram provadas no restante; refute sobre elas só por regressão"},
  [("eval_1","B-1","node factory/gates/coverage.mjs e2e && npx playwright test --list >/dev/null")]),
 ("evals-e2e-v3", "XS", ["fixtures-oraculo-v3"], "Três lacunas restantes dos evals de navegador (substitui evals-e2e-v2, esgotada)",
  ["tests/e2e/"],
  {"B-1":"Lista fechada de propriedades: "
   "P14 E-PROV varre também o painel de procedência: métrica ali fora de data-metric reprova; isentos só arquivo:linha, a linha Regra:, o horário Lido em: e o conteúdo original da fonte. "
   "P15 msg_d2 no detalhe: input, cache_write, cache_write_short, cache_write_long, cache_read e todo campo ausente exigem, cada um no próprio elemento, texto sem dado. "
   "P16 E-ARCH exige que a ponta do traço seja pintada (fill ou stroke computados diferentes de none, opacidade maior que zero, tamanho do marker maior que zero). "
   "P1 a P13 das specs anteriores (em tasks/parked/) já foram provadas no restante; refute sobre elas só por regressão"},
  [("eval_1","B-1","node factory/gates/coverage.mjs e2e && npx playwright test --list >/dev/null")]),
 ("evals-e2e-v4", "XS", ["fixtures-oraculo-v3"], "Provar a ponta do traço por pixels (substitui evals-e2e-v3, esgotada)",
  ["tests/e2e/"],
  {"B-1":"Lista fechada de propriedades: "
   "P17 E-ARCH prova a ponta visível por PIXELS, não por atributos: para cada traço, captura o recorte em torno da extremidade de destino com e sem marker-end; a diferença tem área mínima de ponta, se alarga para trás do ápice na direção do destino, e o mesmo recorte na origem não muda. Heurísticas de atributo do marcador que isso torna desnecessárias são removidas. "
   "P1 a P16 das specs anteriores (em tasks/parked/) já foram provadas no restante; refute sobre elas só por regressão"},
  [("eval_1","B-1","node factory/gates/coverage.mjs e2e && npx playwright test --list >/dev/null")]),
 ("evals-e2e-v5", "XS", ["fixtures-oraculo-v3"], "Posição do ápice da seta na extremidade de destino (substitui evals-e2e-v4, esgotada)",
  ["tests/e2e/"],
  {"B-1":"Lista fechada de propriedades: "
   "P18 o ápice medido por pixels fica a no máximo 3 px (tela) da extremidade de destino do path, na direção do traço; a mesma seta deslocada 15 px para trás ou além do destino reprova. "
   "P1 a P17 das specs anteriores (em tasks/parked/) já foram provadas no restante; refute sobre elas só por regressão"},
  [("eval_1","B-1","node factory/gates/coverage.mjs e2e && npx playwright test --list >/dev/null")]),
 ("nucleo-dados", "L", ["evals-servidor-v5","evals-e2e-v5"], "Implementar núcleo, ingestão, métricas, fontes e reconciliação (substitui nucleo-puro, ingestao e metricas-fontes)",
  ["src/server/","src/lib/","scripts/"],
  {"B-1":"GIVEN as fixtures WHEN ingeridas, reingeridas, apagadas e consultadas THEN todos os evals unitários (menos E-DOC) e os de integração sem servidor (FinOps e oráculo) passam"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("nucleo-dados-v2", "M", ["evals-servidor-v5","evals-e2e-v5"], "Seis lacunas do núcleo de dados (substitui nucleo-dados, esgotada)",
  ["src/server/","src/lib/","scripts/","tests/unit/"],
  {"B-1":"Lista fechada de propriedades: "
   "D1 aresta de criação por pasta de bot só quando uma execução única estava ativa (início do pai <= início do filho <= fim do pai + 60 s de folga, pois o fim é o da última chamada registrada; vale para pasta de bot e worktree com várias execuções); ambíguo ou fora da janela não atribui; reconcile aplica a mesma regra. "
   "D2 quem tem criação comprovada (inclusive parentWorktreeId) não recebe participação; painel e reconcile concordam. "
   "D3 nós da Fábrica distintos por repositório, tarefa, papel e tentativa/agente. "
   "D4 chamada sem preço ou tokens ausentes nunca viram 0: ficam sem dado/parcial em métricas e reconcile. "
   "D5 ingestStatus.linesRead é do ciclo. "
   "D6 read_at da procedência é o da leitura da linha citada. "
   "Cada propriedade D1 a D6 é provada por um teste novo em tests/unit/dados.spec.ts que falha sem a correção (testes existentes não mudam). "
   "Os demais itens das specs anteriores já foram revisados; refute sobre eles só por regressão"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("nucleo-dados-v3", "S", ["evals-servidor-v5","evals-e2e-v5"], "Cinco provas restantes do núcleo de dados (substitui v2, esgotada)",
  ["src/server/","src/lib/","scripts/","tests/unit/"],
  {"B-1":"Lista fechada de propriedades, cada uma provada em tests/unit/dados.spec.ts (testes dos outros arquivos não mudam): "
   "F1 a janela de D1 também vale e é testada para worktree comum com várias execuções. "
   "F2 aresta de codex exec só nasce de um comando que de fato executa `codex exec` (ferramenta de shell, comando na posição de programa), não de texto que apenas o menciona; painel e reconcile concordam; há caso negativo (grep/leitura de log). "
   "F3 nós da Fábrica separados por tarefa e por agente, com teste que falha se agent_id ou a tarefa forem ignorados. "
   "F4 chamada com tokens e modelo sem preço deixa a soma parcial com os valores conhecidos, nunca 0, com teste. "
   "F5 procedência: o teste exige que exista, que readAt seja o horário real da primeira leitura e que a linha acrescentada tenha horário posterior distinto. "
   "Os demais itens das specs anteriores já foram revisados; refute sobre eles só por regressão"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("nucleo-dados-v4", "S", ["evals-servidor-v5","evals-e2e-v5"], "Três provas restantes do núcleo de dados (substitui v3, esgotada)",
  ["src/server/","src/lib/","scripts/","tests/unit/"],
  {"B-1":"Lista fechada de propriedades, cada uma provada em tests/unit/dados.spec.ts (testes dos outros arquivos não mudam): "
   "G1 a detecção de `codex exec` falha fechada: só conta a invocação cuja execução é certa na leitura estática (sequência por ; nova linha, pipe ou &, subshell, substituição, bash -c, prefixos env/timeout/nohup/nice/npx, e depois de && somente se todos os anteriores da cadeia forem cd, export, mkdir, true ou atribuição). Depois de ||, dentro de if, while, until, for, case, função ou grupo { }, inclusive em substituição aninhada ali, não conta, mesmo que na prática rodasse. "
   "G2 se a saída da ferramenta traz mais ids de sessões Codex iniciadas na janela do que invocações contadas, nenhuma aresta nasce dela (ambíguo não atribui); painel e reconcile concordam em G1 e G2. "
   "G3 o readAt de um registro só é preservado numa releitura se o conteúdo citado é o mesmo: lição ou decisão editada na mesma linha ganha o horário da leitura nova, e a intacta mantém o antigo. "
   "F1, F3, F4 e os casos de F5 do spec v3, além das specs anteriores, já foram revisados; refute sobre eles só por regressão"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("nucleo-dados-v5", "S", ["evals-servidor-v5","evals-e2e-v5"], "Detector de codex exec com gramática mínima (substitui v4, esgotada)",
  ["src/server/","src/lib/","scripts/","tests/unit/"],
  {"B-1":"Lista fechada de propriedades, provada em tests/unit/dados.spec.ts: "
   "H1 a detecção de `codex exec` é uma gramática mínima e falha fechada; perder uma aresta real é aceito, criar uma falsa não. Só conta a invocação no nível principal do comando: programa `codex` seguido de `exec` ou `e`, precedido no máximo por atribuições e pelos prefixos env, timeout, nohup e nice com as opções usuais. "
   "Nada dentro de substituição, subshell, substituição de processo, aspas ou heredoc conta; bash -c, eval, xargs, npx, sudo e qualquer outro programa não são atravessados. "
   "Ligações aceitas: ; nova linha | & e && somente se todos os anteriores da cadeia forem cd, export, mkdir, true ou atribuição sem substituição. O que vem depois de || (até o fim da lista), de exit, return ou exec não conta; depois de set -e, ; vale como &&. "
   "if, while, until, for, select, case, função, { } ou alias em qualquer ponto zeram a contagem do comando inteiro. "
   "O juiz só refuta H1 por comando em que a contagem seja maior que o número de `codex exec` que o bash de fato executaria, em forma plausível num transcript real; aresta perdida não refuta. "
   "G2, G3, F1 a F5 e as specs anteriores já passaram; refute sobre eles só por regressão"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("nucleo-dados-v6", "XS", ["evals-servidor-v5","evals-e2e-v5"], "Aresta de codex exec só de comando que é uma invocação e nada mais (substitui v5, esgotada)",
  ["src/server/","src/lib/","scripts/","tests/unit/"],
  {"B-1":"Lista fechada de propriedades, provada em tests/unit/dados.spec.ts: "
   "H2 o comando inteiro precisa casar com a forma fechada `[cd ARG && ] [NOME=ARG ]* [timeout N[smh] ] codex exec|e [ARG]* [2>&1|2>/dev/null] [| tail|head [-N|-n N]]`, "
   "onde ARG é uma palavra sem metacaractere, um texto entre aspas simples, ou entre aspas duplas sem $, crase ou barra invertida. Qualquer outra coisa não gera aresta. "
   "Como nada mais no comando imprime texto, um id na saída vem do próprio Codex, rode ele ou não (cd que falha só imprime o erro). Perder aresta real é o comportamento pedido e não refuta: a sessão aparece como participação inferida. "
   "O juiz só refuta H2 por comando aceito pela forma acima em que a saída da ferramenta possa trazer id de sessão que não veio daquele codex exec, ou por detector que aceite algo fora da forma. "
   "G2, G3, F1 a F5 e as specs anteriores já passaram; refute sobre eles só por regressão"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("nucleo-dados-v7", "XS", ["evals-servidor-v5","evals-e2e-v5"], "Um único id na saída para haver aresta de codex exec (substitui v6, esgotada)",
  ["src/server/","src/lib/","scripts/","tests/unit/"],
  {"B-1":"Lista fechada de propriedades, provada em tests/unit/dados.spec.ts: "
   "H3 a saída de um comando aceito por H2 (spec v6, em tasks/parked/; --json já recusado) só gera aresta se tiver exatamente um id de sessão distinto no total, contado antes de qualquer filtro, "
   "e esse id for de sessão Codex começada durante a chamada. Cobre `codex exec resume` de sessão antiga que cita outra: são dois ids, nenhuma aresta. Painel e reconcile concordam. "
   "Perder aresta real não refuta: a sessão aparece como participação inferida. O juiz só refuta H3, ou H2, por caso em que o Codex de fato imprime a saída e nasce aresta para uma sessão que aquele comando não criou. "
   "G3, F1 a F5 e as specs anteriores já passaram; refute sobre eles só por regressão"},
  [("eval_1","B-1","npx vitest run tests/unit tests/integration/finops.spec.ts tests/integration/oracle.spec.ts --exclude '**/docs.spec.ts'"),
   ("eval_2","B-1","npm run typecheck")]),
 ("servidor", "M", ["nucleo-dados-v7"], "Expor API, SSE, guarda de Host e Origin, CSP e observação de arquivos",
  ["next.config.ts","src/middleware.ts","src/app/api/","src/app/layout.tsx","src/app/finops/","src/app/ingestao/","src/server/watch.ts","src/server/runtime.ts","src/instrumentation.ts","tests/unit/watch.spec.ts"],
  {"B-1":"GIVEN o servidor de produção sobre as fixtures WHEN os evals de integração rodam THEN guarda, cabeçalhos, escuta, caminhos, vazamento e somente leitura passam. As páginas /finops e /ingestao são provisórias (a tela é de finops-docs). E-DOC é provado em finops-docs. Lacunas novas do juiz, provadas em tests/unit/watch.spec.ts: S1 mudança só do Orca que altera o grafo avisa as execuções ligadas; S2 a CLI do Orca lenta ou travada não atrasa o aviso de linha nova (até 3 s)"},
  [("eval_1","B-1","npm run build && npx vitest run --exclude '**/docs.spec.ts'")]),
 ("servidor-v2", "XS", ["nucleo-dados-v7"], "Duas provas restantes do servidor (substitui servidor, esgotada)",
  ["next.config.ts","src/middleware.ts","src/app/api/","src/app/layout.tsx","src/app/finops/","src/app/ingestao/","src/server/watch.ts","src/server/runtime.ts","src/instrumentation.ts","tests/unit/watch.spec.ts"],
  {"B-1":"Lista fechada de propriedades, provada em tests/unit/watch.spec.ts: "
   "T1 mudança só do Orca que cria uma aresta avisa exatamente as execuções ligadas: a aresta está no banco no instante do aviso e uma execução sem relação não é avisada. "
   "T2 com a CLI do Orca travada e comprovadamente em execução, a linha nova é avisada em até 3 s nos intervalos de produção, e a chamada já está no banco no instante do aviso. "
   "O restante do servidor (guarda, CSP, rotas, SSE, somente leitura, vazamento) já foi revisado nos três passes anteriores; refute sobre ele só por regressão"},
  [("eval_1","B-1","npm run build && npx vitest run --exclude '**/docs.spec.ts'")]),
 ("evals-e2e-v10", "XS", ["evals-e2e-v5"], "E-PROV sem os três defeitos da v5 e com as lacunas do juiz (substitui evals-e2e-v9, esgotada)",
  ["tests/e2e/procedencia.spec.ts"],
  {"B-1":"Lista fechada de propriedades, todas em tests/e2e/procedencia.spec.ts, sem afrouxar o que o E-PROV exige da tela: "
   "P1 chamada de modelo sem preço (claude-fake-9 das fixtures) entra no gabarito sem quebrar o cálculo (antes: TypeError em aggregate, para qualquer implementação). "
   "P2 números de eixo de gráfico ficam fora da varredura: o innerText do Chrome inclui <text> de SVG sob display:none em <g> (mas não sob visibility:hidden), e o Recharts 3 desenha os rótulos em .recharts-cartesian-axis-tick-labels, fora de .recharts-cartesian-axis. Nada além de eixo pode deixar de ser varrido. "
   "P3 o rótulo fixo '6 meses' (exigido pelo E-PT) é reconhecido: antes, a remoção das palavras sem dígito levava 'meses' e sobrava '6'. "
   "P4 categoria ausente numa chamada (msg_d2) não produz NaN nos totais do gabarito, que o filtro de tokens descartaria em silêncio. "
   "P5 início, fim e duração aceitam só linhas cujo horário explica o valor. "
   "P6 a janela de procedência não pode ter data-metric próprio, que escaparia da varredura e da conferência, nem na própria raiz. "
   "P7 toda métrica visível no grafo (inclusive as do cabeçalho da execução) e no painel de detalhe inteiro é clicada e tem a fonte conferida, também com o grupo recolhido (grupo, nó pai e cabeçalho) e no detalhe das execuções do cenário completo; o mínimo de métricas de cada aba é contado na própria aba, só entre as visíveis; no cenário completo o detalhe de cada execução percorrida (com ou sem filhos) passa pelas quatro abas, com varredura de número solto. "
   "P8 as linhas apontadas, sozinhas (maior valor por categoria de cada chamada), dão o número exibido. Critério do EVALS E-PROV (a linha apontada contém o valor): a repetição de uma chamada que não sustenta nenhum valor não precisa ser listada; 'sem truncar' é não cortar as linhas que sustentam o número. O percurso inclui dup-main, cujas repetições divergem (10, 500, 20). "
   "P9 o número bate com o gabarito inteiro das chamadas (maior valor por categoria de TODAS as repetições) e também com o recalculado só pelas linhas apontadas. "
   "P10 o percurso só congela a contagem de métricas depois de os dados chegarem (resposta de /api/runs/:id e contagem estável) e confere no fim que nenhuma métrica apareceu depois na própria tela percorrida, sem recarregá-la. A tolerância a valor de uma chamada só vale dentro do conteúdo da aba Entrada e saída: cabeçalho, linha do tempo e tabela são exatos. O percurso é numa abertura só, sem recarga: identidade e ordem das métricas iguais após cada clique e no fim; a métrica na raiz do contêiner também conta; a tolerância é do painel que a aba controla por aria-controls e aceita só o valor de uma chamada ou o agregado inteiro; a identidade é a do próprio elemento; a varredura de número solto é na tela percorrida, sem reabrir. "
   "P11 ausência não é zero: quando alguma linha da chamada registra a categoria do número, uma das linhas apontadas a registra; sem registro nenhum (inclusive raciocínio) a tela não mostra número, nem zero. "
   "P12 todo mínimo é conferido na abertura que é percorrida (também o do grupo recolhido) e nenhuma abertura é descartada antes dos cliques; o mínimo vale na lista já assentada e conta só métricas com valor, que são as conferidas por clique, pelo texto visível e, na aba, só dentro do detalhe. A identidade distingue cargas da página"},
  [("eval_1","B-1","npm run typecheck && npx playwright test tests/e2e/procedencia.spec.ts --list")]),
 ("evals-e2e-v11", "XS", ["evals-e2e-v5"], "E-PROV sem os três defeitos da v5, sem afrouxar (critério A do dono; substitui evals-e2e-v10, esgotada)",
  ["tests/e2e/procedencia.spec.ts"],
  {"B-1":"Critério do dono (2026-12-13, factory/criteria.json), em tests/e2e/procedencia.spec.ts: os 3 defeitos da v5 corrigidos "
   "(chamada sem preço não quebra o gabarito; número de eixo de gráfico fora da varredura; rótulo fixo '6 meses' reconhecido) "
   "e nada mais frouxo que a v5. O resto é observação registrada"},
  [("eval_1","B-1","npm run typecheck && npx playwright test tests/e2e/procedencia.spec.ts --list")]),
 ("evals-e2e-v12", "XS", ["evals-e2e-v5"], "E-PROV sem os três defeitos da v5, sem afrouxar (critério A do dono; substitui evals-e2e-v11, esgotada)",
  ["tests/e2e/procedencia.spec.ts"],
  {"B-1":"Critério do dono (2026-12-13, factory/criteria.json), em tests/e2e/procedencia.spec.ts: os 3 defeitos da v5 corrigidos "
   "(chamada sem preço não quebra o gabarito; número de eixo de gráfico fora da varredura; o rótulo fixo '6 meses' reconhecido SÓ na pílula do filtro de período do FinOps) "
   "e nada mais frouxo que a v5 (os mínimos de métricas da v5 continuam nos seletores da v5). O resto é observação registrada"},
  [("eval_1","B-1","npm run typecheck && npx playwright test tests/e2e/procedencia.spec.ts --list")]),
 ("tela-execucoes", "L", ["servidor-v2","evals-e2e-v12"], "Construir as telas: execuções (lista, grafo, cards, cartão do agente, painel, linha do tempo, ao vivo), FinOps e ingestão",
  ["src/app/","src/components/","src/server/metrics.ts","src/server/adapters/claude-code.ts"],
  {"B-1":"GIVEN as fixtures no servidor de produção WHEN os e2e rodam (menos o da documentação) THEN passam"},
  [("eval_1","B-1","npm run typecheck && npm run build && npx vitest run --exclude '**/docs.spec.ts' && npx playwright test --grep-invert 'E-DOC'")]),
 ("tela-execucoes-v2", "L", ["servidor-v2","evals-e2e-v12"], "Telas com as lacunas do juiz fechadas (substitui tela-execucoes, esgotada)",
  ["src/app/","src/components/","src/server/metrics.ts","src/server/adapters/claude-code.ts","tests/unit/tela.spec.ts","tests/e2e/tela.spec.ts","tests/e2e/procedencia.spec.ts"],
  {"B-1":"Lista fechada de propriedades. A tela inteira (execuções, grafo, cartões, painel, linha do tempo, tabela, ao vivo, FinOps, ingestão) passa os e2e menos o da documentação, e além disso: "
   "P1 só workers do mesmo papel viram grupo (tests/unit/tela.spec.ts). "
   "P2 a contagem do grupo é provada pelas linhas, também a do membro sem chamadas (tests/unit/tela.spec.ts). "
   "P3 o status e o fim 'em andamento' do cartão valem para o recorte: filho rodando mantém 'Com os filhos' em andamento (tests/e2e/tela.spec.ts). "
   "P4 o FinOps informa a qualidade do dado, inclusive chamadas sem instante fora dos totais (tests/e2e/tela.spec.ts). "
   "P5 as suposições do Codex (tarifa Standard, cache de escrita de trinta minutos) ficam visíveis no cartão, no detalhe e na fonte (tests/e2e/tela.spec.ts). "
   "P6 a aresta ativa continua distinguindo delegação (cheia) de retorno (tracejado) (tests/e2e/tela.spec.ts). "
   "P7 a escrita de cache do Codex não é rotulada como de 5 min, nem no rótulo nem na regra da fonte (tests/e2e/tela.spec.ts; "
   "tests/e2e/procedencia.spec.ts muda só para exigir, em número só do Codex, a mesma regra com 'trinta min (suposição)' no lugar de '5 min'; nada mais nele muda). "
   "P8 depois de o SSE reconectar, a tela busca o que perdeu (tests/e2e/tela.spec.ts). "
   "P9 o FinOps mostra o tempo de parede somado e a fonte dele aponta início e fim de cada execução somada (tests/unit/tela.spec.ts e tests/e2e/tela.spec.ts)"},
  [("eval_1","B-1","npm run typecheck && npm run build && npx vitest run --exclude '**/docs.spec.ts' && npx playwright test --grep-invert 'E-DOC'")]),
 ("finops-docs", "XS", ["tela-execucoes-v2"], "Escrever o README e fechar a suíte inteira",
  ["README.md"],
  {"B-1":"GIVEN as fixtures WHEN a suíte inteira roda THEN tudo passa e o README explica como rodar e o que muda antes de um deploy"},
  [("eval_1","B-1","npm run typecheck && npm run build && npx vitest run && npx playwright test")]),
]

date = "20261212"
def tid(slug): return f"T-{date}-{slug}"
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
import sys
only = sys.argv[1:]
for i,(slug,size,deps,title,paths,beh,evals) in enumerate(TASKS):
    if only and slug not in only: continue
    have = [p for p in paths if pathlib.Path(p).exists()]
    new = [p for p in paths if not pathlib.Path(p).exists()]
    lst = lambda xs: ("\n" + "\n".join("  - "+x for x in xs)) if xs else " []"
    fm = f"""---
id: {tid(slug)}
title: "{title}"
status: ready
format_version: 3
profile: standard
effort: {size}
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [{", ".join(tid(d) for d in deps)}]
supersedes: (none)
touches_paths:{lst(have)}
creates_paths:{lst(new)}
source_note: "Ordem {i+1}. Aprovado pelo dono em 2026-12-12."
created: {now}
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
---
"""
    funcs = "\n".join(f"# {n}: {b}\n{n}() {{\n  ( cd \"$(git rev-parse --show-toplevel)\" && {c} )\n}}\n" for n,b,c in evals)
    card = "".join(f"""  - id: {n}
    description: gate {n} de {slug}
    runnable: bash
    check_type: deterministic
    verifies: [{b}]
    terminal: true
    expected_duration_sec: 300
""" for n,b,c in evals)
    body = f"""
# "{title}"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

{title}. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: {", ".join("`"+c+"`" for c in COMMON)}. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

{chr(10).join(f"- **{k}** — {v}" for k,v in beh.items())}

---

## Success Criteria

```bash
{funcs}```

---

## Validation Card

```yaml
success_criteria:
{card}
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
{" && ".join(n for n,_,_ in evals)}
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude testes, gates, fixtures ou specs fora do seu escopo** — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
"""
    p = pathlib.Path("tasks")/f"{tid(slug)}.md"
    p.write_text(fm+body, encoding="utf-8")
