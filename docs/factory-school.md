# Como uma Factory transforma um pedido em uma lição?

Esta aula acompanha uma mudança pequena, do pedido à próxima decisão: adicionar ao painel um filtro por período das execuções. Vamos esclarecer a regra, entender o papel do modelo, testar o resultado e registrar o que ficou provado.

Uma Factory organiza trabalho repetido com agentes e ferramentas. Cada etapa deixa evidência para a seguinte; a pessoa ainda precisa conhecer os dados, conferir o resultado e responder pela entrega.

## Como muda a organização do trabalho com várias factories?

**Exemplo.** Imagine uma equipe de oito pessoas trabalhando em atividades repetidas por `x` horas. Ao lado, desenhe uma pessoa coordenando `n` factories. Cada factory tem `z` tarefas e `y` agentes. As letras são variáveis ilustrativas: não são contagens medidas deste painel.

**Explicação.** A comparação mostra duas formas de organizar trabalho. A equipe humana tem oito pessoas; no outro desenho, uma pessoa coordena vários grupos de agentes e acompanha tarefas. O desenho não diz que uma pessoa substitui oito pessoas, não converte horas humanas em horas de agente e não afirma que qualquer número de factories entrega o mesmo resultado. Uma tarefa simples pode exigir pouco contexto; uma mudança arriscada pode exigir mais revisão e várias tentativas. Escopo, especialidade, ferramenta, fila e qualidade da prova mudam o resultado.

**Desenho (ordem e setas):** à esquerda, oito pessoas → caixa “atividades repetidas × `x` horas”; à direita, uma pessoa → `n` caixas Factory → cada caixa contém `z` cartões de tarefa e `y` agentes; entre os lados, nenhuma seta de equivalência. Acrescente a legenda “comparação de organização; produtividade não medida”.

**Frase para levar:** desenho de capacidade não é prova de equivalência de equipe ou produtividade.

**Fontes:** figura de escala criada para esta aula, sem equivalência atribuída à palestra; fluxo de Factory Engineering em *O Futuro da Engenharia é Agêntico*, The Plumbers, 10/12/2026, p. 58.

## O que a pessoa realmente pediu ao dizer “quero um filtro”?

**Exemplo.** O pedido é “filtre as execuções por data”. Uma execução é um trabalho registrado com hora de início, fim, agente e resultado. Para este exemplo didático, o contrato escolhe hora de início, fuso de São Paulo, datas inicial e final inclusivas, erro visível se a inicial vier depois da final e combinação por AND com factory e modelo.

**Explicação.** Selecionar hora de início (`started_at`) ou de fim (`ended_at`) muda quais linhas entram. Se a pessoa escolhe 12 a 14 de dezembro de 2026 em São Paulo, a consulta pode usar o início local de 12/12 até, sem incluir, o início local de 15/12. Assim todo o dia 14 entra, inclusive frações de segundo. Como São Paulo está três horas atrás de UTC nessa data, os limites ficam 12/12 03:00 UTC e antes de 15/12 03:00 UTC. A tela apresenta três datas inclusivas, embora a consulta use limite final exclusivo.

**Desenho (ordem e setas):** pedido → confirmar campo e fuso → datas locais 12–14/12 → `[12/12 03:00Z, 15/12 03:00Z)` → AND com factory e modelo → linhas dentro da regra.

**Frase para levar:** datas claras precisam dizer qual relógio, fuso e regra de combinação valem.

**Fontes:** palestra, p. 23; Aula 3, 00:09:17–00:09:40; resumo local das Aulas 1–3.

## O que é um modelo, e o que ele faria neste exemplo?

**Exemplo.** O modelo recebe o pedido e sugere uma condição de consulta e os campos de data da interface.

**Explicação.** Modelo é o sistema de IA que interpreta texto e contexto e gera uma resposta, código ou chamada de ferramenta. A resposta é uma proposta produzida pelo sistema; ela não se transforma sozinha em alteração do painel. Um agente de desenvolvimento usa o modelo junto de instruções, arquivos e ferramentas, e uma pessoa revisa o que será aplicado. Regra de negócio e teste podem ser fornecidos como contexto; depois, a prova confere o resultado. O modelo não conhece por conta própria a coluna correta, o fuso do projeto ou a intenção da pessoa.

**Desenho (ordem e setas):** pedido + fontes → modelo → proposta de código → pessoa aplica/revisa → teste verifica o comportamento.

**Frase para levar:** modelo sugere; a pessoa e a evidência decidem se a proposta serve.

**Fontes:** palestra, p. 22 (modelo) e p. 23 (prompt); skill local Factory, papéis de supervisão e execução.

## Qual modelo começa e quando o esforço sobe?

**Exemplo.** A política atual abre o SUPERVISOR em GPT-6.2 Sol `low`. Um WORKER (agente que executa uma parte delimitada) começa em GPT-6 Luna `high` ou Claude Haiku 5.5 `high`, sempre especialista na tarefa. Sol fica no papel de SUPERVISOR.

**Explicação.** A pessoa escolhe uma especialidade pertinente: interface para os controles de data, dados para a consulta ou testes para as fronteiras. O especialista traz instruções e prática para aquela disciplina; isso reduz o trabalho de adivinhar convenções e torna mais fácil revisar a entrega. Ele ainda precisa de um contrato claro e uma prova.

Leia a falha antes de subir. Se contrato ou teste estiver errado, corrija isso e mantenha o esforço. Se a regra estiver clara e a falha for de código, o SUPERVISOR pode repetir a tarefa no mesmo modelo em `xhigh` e depois `max`, um nível por tentativa, registrando o motivo. Nunca repita o mesmo par que falhou por código. Se `max` falhar, pare e informe a causa ao coordenador. Para um próximo WORKER de outra especialidade, volte a `high`.

A política começa em `high` para limitar o gasto inicial. O SUPERVISOR registra cada subida; o painel lê esse registro para planejar tentativas futuras.

**Desenho (ordem e setas):** SUPERVISOR Sol `low` → escolhe especialista Luna/Haiku `high` → falha de código? sim: `xhigh` → `max` → falhou: parar e informar; não: seguir. Contrato/teste errado → corrigir sem subir.

**Frase para levar:** aumente o esforço só depois de diagnosticar código e pare quando a escada terminar.

**Fontes:** `~/fabrica/skills/factory/SKILL.md`, “Modelo e escada”; `~/fabrica/skills/factory-licoes/licoes/094-laco-que-falhou.md`, `104-codex-supervisor-registra-e-delega.md` e `105-trava-de-worker.md`.

## Como um prompt muda o trabalho do filtro?

**Exemplo.** Prompt didático: “Na lista de execuções, filtre pelo início. Para 12–14 de dezembro em São Paulo, inclua os três dias; combine período, factory e modelo com AND; se a inicial vier depois da final, mostre erro sem consultar; mantenha escolhas no endereço e avise quando não houver linhas”.

**Explicação.** Prompt é a instrução imediata. Ele nomeia o resultado, as regras observáveis e o comportamento que deve continuar. Neste exemplo, a lista segue da execução mais recente à mais antiga. O endereço compartilhável é a URL que guarda as escolhas para a pessoa poder abrir ou enviar o mesmo filtro. Prompt específico reduz interpretações possíveis, mas não substitui fontes nem prova.

**Desenho (ordem e setas):** pedido → instrução com campo/fuso/AND/erro → modelo → proposta → revisão contra contrato.

**Frase para levar:** prompt limita a tarefa; não demonstra que a tarefa funcionou.

**Fontes:** palestra, p. 23.

## Que contexto o filtro precisa receber?

**Exemplo.** O agente recebe o contrato, a definição de cada coluna de execução, o fuso do projeto, a consulta existente, o significado dos filtros de factory e modelo e os testes da lista.

**Explicação.** Contexto é o conjunto selecionado de fatos, regras e arquivos disponíveis para resolver a tarefa. A pessoa responsável confirma a fonte e o significado dos campos: o nome `started_at` não basta sem conferir quem grava esse horário. A consulta precisa converter datas locais nos limites UTC combinados. Se uma tela soma resultados, deve filtrar as linhas antes de somar; isso pode alterar o total. Um contexto antigo ou irrelevante pode conduzir a uma resposta errada com aparência segura.

**Desenho (ordem e setas):** fonte que registra a execução → significado/fuso confirmado → consulta, filtros e testes existentes → contexto entregue ao agente → proposta comparada com as fontes.

**Frase para levar:** contexto é útil quando é pertinente, atual e conferido na origem.

**Fontes:** palestra, p. 24; skill local `factory-licoes`, instruções de leitura das lições.

## O que é um harness neste caso?

**Exemplo.** A pessoa escolhe o modelo, o agente especialista, os arquivos legíveis e as ferramentas liberadas. O agente lê a consulta e os testes, pode editar arquivos do projeto e roda a prova local; não recebe acesso amplo à produção.

**Explicação.** Harness é o ambiente em volta do modelo: contexto carregado, agente, ferramentas, permissões, limites e registro do trabalho. Um agente é o modelo com instruções e ferramentas para cumprir uma função. Aqui a pessoa configura a leitura e escrita em arquivos e guarda chamadas e resultados para revisão.

Neste protótipo, `127.0.0.1` significa que o painel abre apenas neste computador. As fontes são lidas, não alteradas. O banco local guarda trechos de conversa e de uso de ferramentas e caminhos de pastas. Limpeza automática procura alguns padrões conhecidos de segredos, mas não encontra tudo. O texto que uma integração envia ao provedor de modelo pode sair da máquina. O painel não tem login para publicação como está.

**Desenho (ordem e setas):** pessoa escolhe acesso → agente lê arquivos → ferramenta edita e testa → resultado fica registrado; fontes locais → banco/painel local; conteúdo enviado ao modelo → provedor externo.

**Frase para levar:** harness define o que o agente pode ver, fazer e registrar.

**Fontes:** palestra, p. 25; README local, “Privacidade” e “Testes”.

## O que acontece no loop quando um teste falha?

**Exemplo.** Um teste revela que o limite final excluiu execuções do último dia. A equipe confere o contrato: se ele pede datas inclusivas, corrige a comparação e roda o teste outra vez.

**Explicação.** Loop é a volta de implementar, observar, diagnosticar, corrigir e provar. A falha pode estar no código, contrato, teste ou ambiente. Se o teste contradiz o contrato, ajuste o teste; se o teste representa o contrato, ajuste o código. Não peça repetição sem identificar a causa. Uma tarefa tem limite de escopo e condição para parar e pedir decisão humana.

Uma rodada é uma tentativa de trabalho. O tempo decorrido do conjunto de rodadas pode incluir pausas entre elas; tempo de agente é outra medida, e agentes paralelos somam seus próprios períodos. O relógio do painel distingue trabalho ativo, fila e pausa quando há os dados correspondentes.

**Desenho (ordem e setas):** implementar → verificar → achar diferença → localizar causa (código/contrato/teste/ambiente) → corrigir → verificar novamente → entregar ou parar.

**Frase para levar:** toda repetição deve responder a uma falha diagnosticada.

**Fontes:** palestra, p. 26; lições locais sobre falha e relógio de execução.

## Como saber se o filtro está certo: o que é um eval?

**Exemplo.** Eval é a avaliação dos casos definidos: duas execuções dentro do período, uma antes, outra depois, uma no começo e uma no limite final; depois, a mesma consulta com factory e modelo combinados, período invertido e nenhum resultado.

**Explicação.** Um eval compara o resultado com critérios esperados. Um teste unitário confere a função que monta os limites; integração confere se interface e servidor combinam os filtros; uma revisão humana verifica se a regra e a mensagem fazem sentido. O gabarito é a saída esperada, definida no contrato e nos casos de teste antes de avaliar a implementação. Se todos os registros do teste estiverem dentro do período, o filtro poderia estar desligado e a prova ainda passaria.

**Desenho (ordem e setas):** contrato → casos de dentro/fora/fronteira → resultado esperado → consulta → comparação → passa ou mostra diferença.

**Frase para levar:** o eval deve reprovar um erro plausível, não só confirmar a solução desejada.

**Fontes:** palestra, p. 27; README local, seção “Testes”.

## Como a orquestração distribui trabalho?

**Exemplo.** SUPERVISOR é a pessoa ou agente que organiza a tarefa; WORKER é o agente especialista que faz a mudança; JUIZ é um avaliador independente quando é ligado. Para o filtro, o SUPERVISOR passa o contrato ao especialista de interface/dados e acompanha a prova.

**Explicação.** Orquestração organiza papéis, dependências e ordem. Ter mais agentes não resolve uma regra ambígua. O JUIZ é opcional e está desligado por padrão nesta Factory; a pessoa supervisora pode ativá-lo para uma mudança arriscada ou difícil de verificar. Sem juiz, o aceite precisa dizer qual teste ou revisão independente foi feita. As palavras “supervisor”, “worker” e “juiz” são papéis do fluxo, não nomes de produtos.

O Orca coordena tarefas e sessões. Claude Code é uma ferramenta de desenvolvimento que pode trabalhar num notebook local. O Claude Code Remote Control permite continuar uma sessão que roda nesse notebook por um dispositivo remoto. Codex é outro ambiente de agente para código. O Agent Observatory lê fontes de sessão e execução configuradas no computador e mostra atividade, tempo e estimativa de custo.

**Desenho (ordem e setas):** pessoa → SUPERVISOR → WORKER especialista → mudança candidata → JUIZ (se ligado) ou prova independente → decisão humana → entrega; retorno de falha → contrato/código.

**Frase para levar:** orquestração deixa claro quem faz, quem confere e qual evidência passa adiante.

**Fontes:** palestra, pp. 28–29; skill local Factory; documentação do Orca, Claude Code e Codex.

## O que a página 58 ensina sobre o caminho completo?

**Exemplo.** No filtro, a intenção vira contrato; uma pessoa confere o plano; o especialista implementa; os casos conferem os limites; uma prova em cópia limpa sustenta a entrega.

**Explicação.** A p. 58 mostra a sequência de Factory Engineering: intenção, especificação, revisão humana, plano, implementação, verificação, evidência, entrega e aprendizado. Gate é um ponto de controle que bloqueia avanço quando uma condição não foi atendida. Aprovar o plano não comprova o código; teste verde também não prova que a regra representa a intenção. A especificação do filtro deve indicar fonte, campo, fuso, combinação de filtros, valor inválido e resposta vazia.

**Desenho (ordem e setas):** intenção → especificação → gate humano → plano → implementação → verificação → evidência → entrega → lição futura.

**Frase para levar:** cada portão responde uma pergunta diferente sobre a mudança.

**Fontes:** palestra, p. 58 (fluxo) e p. 29 (gates).

## O que a prática local faz depois da teoria?

**Exemplo.** Para começar o filtro, a pessoa prepara um plano de tarefa com escopo, arquivos, testes e limites. O preflight é uma checagem anterior à execução; barra a tarefa se contrato ou ambiente não estiver pronto.

**Explicação.** O ciclo prepara a mudança, executa a tarefa e faz aceite. Um checkout limpo é uma cópia separada do mesmo commit, sem arquivos locais não registrados, build antigo ou dependências que só existam na pasta de trabalho. A prova declarada é repetida ali. A trava de entrega impede marcar o trabalho como entregue quando falta essa prova. Isso comprova o procedimento realizado no candidato, não que todos os ambientes de produção sejam iguais.

As lições gerais ficam versionadas e são carregadas nos pontos de preparação definidos pela skill. O contrato permite conferir qual regra foi trazida para cada tarefa.

**Desenho (ordem e setas):** lições → plano → checagem inicial → implementação e testes → candidato commitado → checkout limpo → prova → trava libera ou bloqueia entrega.

**Frase para levar:** sem prova do candidato num checkout limpo, a trava não libera a entrega.

**Fontes:** skill local Factory e `factory-licoes`; README local, seção “Testes”.

## Como uma lição volta automaticamente no próximo filtro?

**Exemplo.** Regra real da Factory: se um formulário deixa a pessoa editar um filtro sem aplicá-lo ainda, a tabela mostra que a edição está pendente; o filtro que de fato está aplicado aparece identificado. Uma alternativa é aplicar o filtro imediatamente ao editar. É uma regra de interface sobre o estado dos filtros.

**Explicação.** Essa regra está numa lição versionada e também aparece no índice da skill de lições. O guia manda ler essa regra antes de escrever o contrato. Em paralelo, o sistema seleciona e inclui automaticamente as lições do registro que se aplicam à próxima tarefa. Ela não depende de alguém lembrar de uma conversa antiga. O agente precisa conferir se a tarefa atual tem edição pendente: se os filtros são aplicados só ao clicar em “Aplicar”, a tabela não pode parecer que já mudou; se a aplicação é imediata, o rótulo deve acompanhar a mudança.

**Exemplo didático.** A pessoa troca a data de “12–14/12” para “15–17/12”, mas ainda não clicou Aplicar. A tabela ainda mostra resultados de 12–14/12. Então ela vê “alteração pendente” e “aplicado: 12–14/12”. Se a tela atualiza assim que a data muda, a etiqueta passa para 15–17/12 na mesma hora.

**Desenho (ordem e setas):** experiência anterior com filtro → regra salva e indexada → agente consulta a regra antes do próximo contrato de filtro → contrato inclui estado pendente/aplicado → eval cobre os dois estados.

**Frase para levar:** lição útil reaparece no contrato seguinte no momento em que a mesma classe de problema volta.

**Fontes:** `~/fabrica/skills/factory-licoes/licoes/003-antes-de-assinar-o-spec.md`; índice `~/fabrica/skills/factory-licoes/SKILL.md`; automação local `licao_do_especialista.py`.

## Por que a Factory não roda sozinha?

**Exemplo.** Em cada caso, o total de rodadas é a soma de `ciclo_s`; `duration_s` na última linha é o acumulado e confere com essa soma. O intervalo entre primeira partida e último fim pode ser maior porque inclui pausas entre rodadas.

**Exemplo 1 — medir atividade do Vigia, 24/12/2026.** Uma medição não achava a unidade de trabalho e a indicava falsamente como parada. A tentativa seguinte mostrou que o relógio de teste tinha regra incompleta. A correção ajustou esse relógio; a prova cobriu o processo real, um simulador controlado do Orca e a medição comparada com os registros. Rodadas: 20:37 + 28:37 + 11:54 = **61:08**; tempo decorrido entre início e fim: **1:06:18**.

**Exemplo 2 — registrar custo de chamada do Vigia, 24/12/2026.** Uma tentativa estourou o limite e quebrou três testes existentes; outro teste exigia ordem que a regra não definia. A seguinte parou por uma checagem final incompleta. Na terceira, Haiku subiu de `high` para `xhigh`; os testes usaram um modelo de teste sem chamada externa, rodaram a bateria completa da Factory e conferiram uma chamada real. Rodadas: 53:42 + 05:25 + 22:30 = **1:21:37**; tempo decorrido: **1:21:56**.

**Exemplo 3 — liberar evento medido, 27/12/2026.** O evento guardava uma regra medida. A primeira prova comparava a entrada crua com a linha padronizada que deveria ser gravada. A segunda achou que uma linha longa recebia sucesso no comando apesar da recusa inicial. A correção passou a exigir prova do histórico de versões e validar a própria linha antes de liberar o evento. Rodadas: 07:19 + 08:07 + 08:47 = **24:13**; tempo decorrido: **45:34**.

**Explicação.** As três rodadas finais foram marcadas aceitas; a evidência descrita vem das provas e notas registradas.

**Desenho (ordem e setas):** problema/data → tentativas e duração → causa → correção → rodada final/prova.

**Frase para levar:** informe a data, a duração e a correção observada em cada caso.

**Fontes:** medidor local, registros de 24/12 e 27/12; campos `ciclo_s`, `duration_s` e notas de aceite.

## O que mostram tempo, custo, lições e reuso nas cinco factories?

**Exemplo.** Janela de 12/12/2026 00h até antes de 27/12/2026 05h28, fuso `-03`. Ciclo é registro deduplicado por factory, tarefa e início. Folha aceita é contrato distinto por factory; uma folha pode ter vários ciclos aceitos.

**Explicação.** Há 2.081 ciclos, 1.451 folhas aceitas distintas e 1.462 ciclos aceitos. `n` é o número de ciclos aceitos usados na duração. Mediana é o meio da amostra; p90 e p99 são valores abaixo dos quais estão 90% e 99% dos tempos. Usa-se interpolação linear.

| Factory (projeto) | Ciclos | Folhas aceitas | Aceitos: n / mediana / p90 / p99 (min) |
|---|---:|---:|---:|
| Agent Observatory | 982 | 579 | 586 / 18,88 / 48,51 / 108,17 |
| Caixa Forte | 523 | 438 | 442 / 6,77 / 19,76 / 31,89 |
| Escola Sem Diploma | 268 | 219 | 219 / 4,18 / 13,56 / 32,25 |
| Principal | 239 | 153 | 153 / 8,53 / 24,31 / 54,20 |
| Vagas Autopilot | 69 | 62 | 62 / 3,79 / 8,05 / 18,65 |
| **Total** | **2.081** | **1.451** | **1.462 / 9,82 / 32,00 / 74,24** |

Foram identificadas 1.285 tentativas; 1.123 tinham custo atribuível completo, calculado somando os tokens de cada tipo multiplicados pela tarifa de API do dia da chamada. O custo estimado por tentativa teve mediana US$ 0,0547, p90 US$ 0,6702 e p99 US$ 1,4722. Por modelo e esforço: Haiku 5.5 teve 613 `high`, 175 `medium`, 70 `xhigh`, 18 `low` e 17 `max`; Sonnet 5.5 teve 194 `medium`, 62 `low` e 43 `high`; GPT-6 Luna teve 51 `high`, 11 `xhigh` e 11 `max`; Opus 5.5 teve 5 `medium`. Em 15 tentativas, modelo e esforço estavam ausentes. Para Haiku `high`, custo n=575, mediana US$ 0,0355, p90 US$ 0,3813 e p99 US$ 0,8691.

Há 210 IDs distintos de lição vigentes. No período houve 1.610 entradas automáticas e 11.033 referências em 698 folhas distintas. Uma entrada é o evento em que a lista de lições chega ao contrato; referência é um ID da lista.

**Desenho (ordem e setas):** cinco projetos → ciclos registrados → contagens/quantis → chamadas com preço completo → lições incluídas nos contratos.

**Frase para levar:** quantil descreve a amostra e não promete prazo.

**Fontes:** `factory/runs.jsonl` dos cinco projetos e suas cópias de trabalho, lidos pelo Agent Observatory; tabela `config/prices.json`; registro versionado de lições e `ciclosDoMedidor` do painel.

## Como o painel, o acesso remoto e uma nuvem futura se relacionam?

**Exemplo.** Execuções mostra agentes e sequência; Traces mostra passos; Desempenho compara tempos; FinOps estima custo equivalente de API; Vigia observa execuções e pode propor ações.

**Explicação.** Token é uma unidade de texto usada pelo modelo. FinOps combina contagem de tokens e preços de API. Ingestão lê arquivos para o banco local; sua tela mostra arquivos ou linhas ignorados. Proposta do Vigia não significa aprovação nem execução. Leia período, unidade e origem antes de interpretar.

Claude Code pode continuar uma sessão que roda no notebook local e ser controlado por outro dispositivo com Remote Control. Orca coordena sessões. Claude Duet documenta acesso a sessões do Claude Code em dispositivos confiáveis, sujeito a autorização. Codex também pode operar localmente conforme integração e permissões.

Mover banco e serviço para nuvem seria um próximo passo, não a configuração atual. Rede, sincronização e chamadas remotas acrescentam latência, que deve ser medida antes de prometer resposta em tempo real. Nuvem exige autenticação e proteção de dados.

**Desenho (ordem e setas):** notebook → fontes/banco local → painel; Claude Code local ↔ dispositivo remoto; Orca ↔ sessão; Duet → sessão Orca (tracejado: não validado); nuvem futura → rede → latência a medir.

**Frase para levar:** banco local, chamada ao modelo e nuvem são caminhos de dados diferentes.

**Fontes:** README local, “Conhecer as telas”, “De onde vem cada número” e “Privacidade”; [Orca Mobile](https://orca.dev/docs/mobile), [Claude Code no Orca](https://orca.dev/docs/agents/claude-code), [Claude Code Remote Control](https://code.claude.com/docs/en/remote-control) e [Claude Duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet).

## De onde vêm as ideias e qual é o crédito?

**Exemplo.** O filtro combina o panorama da palestra com regras de dados e evidências locais; é adaptação didática, não transcrição nem aprovação dos palestrantes.

**Explicação.** *O Futuro da Engenharia é Agêntico*, de Luan Moreno, foi apresentado no The Plumbers em 10/12/2026. As pp. 22–29 tratam das camadas e a p. 58 do fluxo de Factory Engineering. Aula 1 recomenda guardar lições num local central (00:29:08–00:29:12). Aula 2 trata revisão de código (00:07:57) e responsabilidade (00:08:44), sem atribuição individual segura. Na Aula 3, conversa sobre autenticação mostra que é preciso esclarecer o requisito (00:09:17–00:09:40). As marcas seguem hora, minuto e segundo da gravação; a transcrição automática pode errar. Luan Moreno e Rafael Rodrigues são professores ligados à Engenharia de Dados Academy; o crédito reconhece contribuição formativa.

**Desenho (ordem e setas):** palestra/aulas → ideias resumidas → filtro didático → evidência local → limites.

**Frase para levar:** crédito localiza a ideia; fonte e método sustentam o fato.

**Fontes:** PDF `the-plumbers-rj-10-12-26.pdf`, Luan Moreno, *O Futuro da Engenharia é Agêntico*, The Plumbers, 10/12/2026, pp. 22–29 e 58; resumos/transcrições locais das Aulas 1–3 (`~/aulas-luan`); [Engenharia de Dados Academy](https://meuscursos.engenhariadedadosacademy.com.br/).

## Quais cinco perguntas ajudam a revisar a aula?

**Exemplo.** Tente responder sem olhar; depois confira no contrato e na evidência.

**Explicação.** As perguntas retomam definição, teste, papéis e medida.

**Respostas.**

1. **O que se define antes do filtro?** Campo, fuso, limites, erro de intervalo inválido e AND com os filtros atuais.
2. **Modelo, prompt e contexto são o quê?** Modelo produz resposta; prompt dá instrução; contexto traz fatos, regras e arquivos.
3. **Por que só testar linhas dentro do período é fraco?** A prova passa mesmo se ignorar o filtro; inclua linhas fora e fronteiras.
4. **O que significa o juiz não executar?** Não houve essa avaliação. Pode existir outra prova, mas não houve aprovação do juiz.
5. **Como ler p90?** Cerca de 90% da amostra ficou nesse valor ou abaixo; cerca de 10% acima.

**Desenho (ordem e setas):** tentar responder → conferir fonte → corrigir entendimento → registrar dúvida remanescente.

**Frase para levar:** revisão verifica se você consegue explicar a regra e a evidência.

**Fontes:** definições e métricas desta aula; palestra, pp. 22–29 e 58.

## O que ainda não sabemos?

**Exemplo.** Os registros contam ciclos e estimam algumas chamadas, mas não medem quanto valor cada mudança trouxe para quem usa os produtos.

**Explicação.** Há ciclos sem tentativa identificável e custos sem preço completo; o método não atribuiu custo a Luna. Preço de API e cobrança da assinatura são medidas distintas. Os quantis históricos descrevem aquela amostra, mas não predizem custo ou duração deste filtro. Tempos não foram controlados por tamanho, risco, ambiente, especialidade, qualidade do pedido ou espera. Modelos não foram distribuídos ao acaso, então os números não comparam eficácia nem provam que subir esforço causou aceite.

Os três casos foram marcados como aceitos no registro final, mas a avaliação do juiz não rodou. Testes e checkout limpo são a evidência anotada, não aprovação de juiz. As 210 lições, 1.610 entradas e 11.033 referências contam reuso registrado, não leitura, compreensão, efeito ou redução de defeitos. Isso exigiria medir esses resultados diretamente.

Banco e painel são locais, mas texto enviado ao provedor pode sair da máquina. A limpeza cobre padrões conhecidos; não há autenticação para publicar como está. Componentes remotos documentados separadamente não provam integração de Duet com sessão Orca. Nuvem é possibilidade futura; latência e controles precisam de prova própria.

**Desenho (ordem e setas):** registros → fatos contados → cobertura que falta → hipótese → nova medição.

**Frase para levar:** junto do resultado, conte o que ficou fora da medição.

**Fontes:** medidor do Agent Observatory, `~/fabrica/factory/runs.jsonl`, `config/prices.json` e registro de lições; README local, Privacidade; documentação Orca e Anthropic.
