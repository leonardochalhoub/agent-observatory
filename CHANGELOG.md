# Histórico de versões

Registro das versões do painel, da mais nova para a mais antiga. Os commits são a fonte: uma entrada antiga pode ser reescrita para conferir melhor, e o texto anterior continua no histórico do Git; a numeração que saiu de uso segue registrada.

## 0.7.251 — Revisão dos Mestres

- o seletor de idiomas mostra um balão de nome por vez: com o foco do teclado numa bandeira e o mouse em outra, vale o mouse

## 0.7.250 — Revisão dos Mestres

- o comando vincular do cartão liga história a épico, com o agente como autor
- a troca de épico que o agente grava aparece na conversa da tarefa como Agente, no idioma da tela

## 0.7.249 — Revisão dos Mestres

- o `confere.sh` acha o `cvg` mesmo sem `CVG_HOME` no ambiente, como no serviço da atualização diária

## 0.7.248 — Revisão dos Mestres

- o kit público passa da Factory 2.18.5 para a 2.21.1, por cópia gerada: entra a skill `regras-abnt`, sai o teto de 12 arquivos por mudança e chega o teste do passo do Codex

## 0.7.247 — Revisão dos Mestres

- todas as skills do kit chegam ligadas no computador novo, e a conferência acusa a que faltar; o catálogo não repete nome
- o preparar acha o catálogo privado de skills pela conta logada no `gh`, sem variável à mão, sem mostrar o nome do repositório
- um teste instala o clone com a pasta pessoal vazia e outro reprova regra que cite ramo encerrado

## 0.7.246 — Revisão dos Mestres

- o comando `npx tsx scripts/cartao.ts` valida antes de mover cartão e de criar épico, história ou subtarefa; a regra está em `docs/hierarquia-e-cartoes.md`, sem trava que impeça o Orca direto
- o painel guarda quando foi um agente que gravou
- a tela deixa de dizer que o épico vem da spec: a história entra num épico quando alguém escolhe um; o texto em espanhol não foi validado por uma pessoa

## 0.7.245 — Revisão dos Mestres

- o teste simples lê a conversa a cada volta: antes, um temporizador que acordasse um milissegundo antes pulava a leitura e o fluxo terminava como falho

- o painel volta a compilar no Node 22, o mínimo declarado: a leitura do idioma do país usava uma função que só existe em versões mais novas

- cada PR para a versão principal passa por uma conferência automática no GitHub: nome do ramo, versão, segredo e dado pessoal, tipos, compilação e testes
- o comando `npx tsx scripts/confere-pr.ts --base <ref> --ramo <nome>` faz a primeira parte também na máquina de quem programa

## 0.7.244 — Revisão dos Mestres

- rotina-worktree: a rotina não avança um worktree

## 0.7.243 — Revisão dos Mestres

- rotina diária opcional: `bash factory-toolkit/atualiza.sh liga` (e `desliga`) avança o clone até a `main` só por fast-forward e roda o preparo que o repositório já tem; pasta suja, em outro ramo, divergente ou worktree não é tocada
- o kit passa a levar o passo que liga as skills e o bloco de regras da Factory no Codex
- quem junta na `main` roda código nas máquinas com a rotina ligada; o texto em espanhol não foi validado por uma pessoa

## 0.7.242 — Revisão dos Mestres

- rotina-diaria: atualiza.sh liga, desliga e roda, com testes

## 0.7.241 — Revisão dos Mestres

- codex-no-kit: passo do Codex no kit, com teste

## 0.7.240 — Revisão dos Mestres

- os três README ganham “Primeiros passos”: cada projeto novo cria a sua Factory, com repositório Git próprio, e valem as regras de SUPERVISOR, WORKER e especialista catalogado
- as mesmas regras entram como oficiais no `CLAUDE.md` e na skill `/factory` do kit; o texto em espanhol não foi validado por uma pessoa

## 0.7.239 — Revisão dos Mestres

- os 9 testes que falhavam na versão principal voltam a passar, sem nenhum desligado nem afrouxado: aquecimento na ordem de hoje, páginas Factory School e tempo da tarefa na tabela de endereços, leitura de workers do Orca na lista permitida
- a aula da Factory School diz “Esperando decisão humana”; dois textos da tela de tempo ganham espanhol, ainda não validado por uma pessoa

## 0.7.238 — Revisão dos Mestres

- um clone novo fica pronto com um comando (`npm run preparar`): instala o kit da Factory, confere se não falta peça e mostra o que ler, na ordem
- o `confere` reprova skill, gancho, serviço, arquivo de leitura ou kit atrasado; sem Orca ou systemd, avisa o que não vai funcionar; o instalador não sobrescreve um clone Git nem uma Factory mais nova
- catálogo de skills por papel: as do kit chegam e as outras são nomeadas com a forma de instalar; sugestão de bots, sem criar nenhum
- página de hierarquia e cartões, com o que o sistema faz hoje
- kit na Factory 2.18.5; traduções em espanhol e inglês não validadas por uma pessoa

## 0.7.237 — Revisão dos Mestres

- em espanhol e inglês, o caminho do topo e os níveis da Tokenomics mostram no idioma escolhido os nomes montados pelo painel e o "Sem factory"; título de tarefa sai como veio
- no celular, o rótulo "Tarefa" dos Agentes não cola no valor e o quadro da Agile mostra o nome da factory inteiro; na Tokenomics, a palavra "Tarefa" não cola na caixa de busca
- no FinOps em inglês, as últimas operações mostram a data com o mês antes e a hora com AM ou PM

## 0.7.236 — Revisão dos Mestres

- a correção de uma folha gravada no registro da Factory passa a valer no painel: muda o resultado da folha corrigida sem contar folha ou tentativa nova, e pode ser desfeita

## 0.7.235 — Revisão dos Mestres

- o “i” do Tempo parado abre `/tarefas/<n>/tempo`; o tempo sem motivo registrado aparece fora de Trabalho e Espera; o teste de 1 s mede só a página, com o cache do navegador.

## 0.7.234 — Revisão dos Mestres

- página `/tarefas/<n>/tempo`: por que a tarefa levou aquele tempo, com linha do tempo, motivos, maior causa e sugestão, em três idiomas

## 0.7.233 — Revisão dos Mestres

- o banco ganha o índice `event_registro`, que acha mais rápido as linhas de registro, sem mudar número nenhum; ele é criado uma vez, na primeira subida, e o painel pode demorar mais a abrir nessa vez. Para desfazer, volte à versão anterior e rode no banco: `DROP INDEX event_registro;`

## 0.7.232 — Revisão dos Mestres

- Factory School: a tabela de métricas descreve os três projetos sem nomeá-los; em espanhol e inglês, os rótulos e os termos de domínio (JUEZ/JUDGE, barrera/guard, gate) seguem o glossário.

## 0.7.231 — Revisão dos Mestres

- Factory School: o teste do percurso confere cada rótulo e estado no seu elemento.

## 0.7.230 — Revisão dos Mestres

- T-20261230-factory-school-percurso: green eval

## 0.7.229 — Revisão dos Mestres

- Factory School: o recorte da Tokenomics aparece em espanhol e em inglês.

## 0.7.228 — Revisão dos Mestres

- Factory School: recorte da Tokenomics em espanhol e em inglês

## 0.7.227 — Revisão dos Mestres

- Factory School: na tela estreita a imagem amplia de verdade, o percurso termina antes e a tabela de métricas aparece inteira.

## 0.7.226 — Revisão dos Mestres

- Factory School: ampliar de verdade, percurso até o fim da tela e tabela inteira a 390

## 0.7.225 — Revisão dos Mestres

- Factory School: dois testes antigos do menu contam a linha nova.

## 0.7.224 — Revisão dos Mestres

- Factory School: testes antigos do menu contam a linha nova

## 0.7.223 — Revisão dos Mestres

- Factory School: entrada no menu de três pontos.

## 0.7.222 — Revisão dos Mestres

- Factory School: entrada no menu de três pontos

## 0.7.221 — Revisão dos Mestres

- Factory School: a página entra na tabela de páginas do `CLAUDE.md` e na lista de arquivos de tela traduzidos.

## 0.7.220 — Revisão dos Mestres

- Factory School: a página entra nas listas do projeto

## 0.7.219 — Revisão dos Mestres

- Factory School: teste de tela do percurso, das imagens e do teclado.

## 0.7.218 — Revisão dos Mestres

- Factory School: prova na tela do percurso, das imagens e do teclado

## 0.7.217 — Revisão dos Mestres

- Factory School: percurso com setas e ícones, cores do Kanban, índice lateral e três imagens reais que ampliam.

## 0.7.216 — Revisão dos Mestres

- Factory School: percurso com setas, cores do Kanban e três imagens ampliáveis

## 0.7.215 — Revisão dos Mestres

- Factory School: rótulo "Ampliar imagem" nos três idiomas.

## 0.7.214 — Revisão dos Mestres

- Factory School: rótulo Ampliar imagem

## 0.7.213 — Revisão dos Mestres

- Factory School: recorte do período na Tokenomics, com dados inventados, para a aula.

## 0.7.212 — Revisão dos Mestres

- Factory School: a aula abre pelo endereço `/factory-school`, ainda sem entrada no menu.

## 0.7.211 — Revisão dos Mestres

- Factory School: a aula abre pelo endereço /factory-school

## 0.7.210 — Revisão dos Mestres

- Factory School: texto da aula em português, inglês e espanhol.

## 0.7.209 — Revisão dos Mestres

- Factory School: componente da aula com as partes em ordem, índice, versão e data; a página ainda não tem endereço.

## 0.7.208 — Revisão dos Mestres

- Factory School: partes da aula em ordem, índice e versão

## 0.7.207 — Revisão dos Mestres

- Factory School: aula em português, inglês e espanhol

## 0.7.206 — Revisão dos Mestres

- Factory School: dados da aula em frases curtas por parte, tirados de `docs/factory-school.md`.

## 0.7.205 — Revisão dos Mestres

- Factory School: dados da aula em frases curtas por parte

## 0.7.204 — Revisão dos Mestres

- a página de uma tarefa não espera mais a comparação de todas as tarefas quando ainda não há uma guardada: calcula só a dela e responde mais cedo

## 0.7.203 — Revisão dos Mestres

- painel mais leve ao abrir uma tarefa: faixa do topo, siglas, caminho e comparação de tempo saem de uma resposta já pronta, com a hora dela, e os números não mudam

## 0.7.202 — Revisão dos Mestres

- O topo sai guardado de um build para o outro e as quatro respostas levam a hora no JSON

## 0.7.201 — Revisão dos Mestres

- A faixa do topo faz uma conta de donas só

## 0.7.200 — Revisão dos Mestres

- A conta de donas lenta vale a partir do fim, e factories() aceita a conta pronta

## 0.7.199 — Revisão dos Mestres

- A comparação de tempo só é aquecida 5 minutos depois de ligar

## 0.7.198 — Revisão dos Mestres

- Faixa, siglas, caminho e comparação de tempo saem da resposta pronta, com a hora dela

## 0.7.197 — Revisão dos Mestres

- Caminho na fila das leves; faixa guardada sai na hora (folha 2)

## 0.7.196 — Revisão dos Mestres

- Spec e árvore correm na linha das leves da página (folha 1)

## 0.7.195 — Revisão dos Mestres

- volta atrás a troca de idioma dos nomes no caminho do topo e na Tokenomics, que mudava o tamanho dos cartões de Traces no celular

## 0.7.194 — Revisão dos Mestres

- no celular, a lista de Execuções mostra o nome em até duas linhas e o projeto e o modelo na largura toda

## 0.7.193 — Revisão dos Mestres

- as listas de execuções e de Traces dizem o mesmo estado que o detalhe: em andamento ou Sem sinal, em vez de inativo

## 0.7.192 — Revisão dos Mestres

- no celular, o custo por dia do FinOps é escrito de pé e os valores não se atropelam

## 0.7.191 — Revisão dos Mestres

- em espanhol, todas as telas usam a mesma palavra para custo: costo

## 0.7.190 — Revisão dos Mestres

- o eixo de hora do FinOps segue o idioma e Tipos de Tarefas em inglês mostra o mês antes do dia

## 0.7.189 — Revisão dos Mestres

- em inglês, a lista, o cabeçalho e a foto da execução mostram o nome com data e hora com AM ou PM

## 0.7.188 — Revisão dos Mestres

- o caminho do topo e a Tokenomics mostram o mesmo nome no idioma escolhido

## 0.7.187 — Revisão dos Mestres

- em inglês e espanhol, Traces mostra o nome sem tarefa e o papel Agente no idioma escolhido

## 0.7.186 — Revisão dos Mestres

- em inglês e espanhol, as frases de sugestão e de custo da Tokenomics escrevem número com os separadores do idioma

## 0.7.185 — Revisão dos Mestres

- em inglês, o nome de execução sem título mostra data e hora com AM ou PM

## 0.7.184 — Revisão dos Mestres

- rota `/api/tarefas/<n>/esperas` devolve a análise guardada, e o preenchimento roda fora da linha principal

## 0.7.183 — Revisão dos Mestres

- análise de esperas de cada tarefa encerrada guardada em `esperas.jsonl`, sem mudar o banco

## 0.7.182 — Revisão dos Mestres

- onboarding: o README diz o que aparece com banco que já existe; testes com prazo de 60 s

## 0.7.181 — Revisão dos Mestres

- README: a frase sobre OBS_DB separa o comando da trava

## 0.7.180 — Revisão dos Mestres

- README: onde os registros ficam e o passo npm run onboarding

## 0.7.179 — Revisão dos Mestres

- onboarding: npm run onboarding confirma o SQLite local, grava e lê de volta

## 0.7.178 — Revisão dos Mestres

- README: a escolha de idioma fica acima das palavras do primeiro autor

## 0.7.177 — Revisão dos Mestres

- testes: o caso de entrada ruim da Tokenomics usa um período que não existe; só testes

## 0.7.176 — Revisão dos Mestres

- testes: a pílula do ao vivo é medida na faixa, e a FinOps sem aviso ao vivo é conferida sem buscar sozinha; só testes

## 0.7.175 — Revisão dos Mestres

- execuções lidas pelo leitor antigo voltam a mostrar que o WORKER terminou e respondeu: o painel relê aos poucos, com a máquina livre, só o fim da resposta que faltava; custo, tempo e contagens não mudam

## 0.7.174 — Revisão dos Mestres

- cada coluna do banco ganha comentário, unidade, origem e tags no catálogo, e o teste reprova o que faltar

## 0.7.173 — Revisão dos Mestres

- Página da tarefa: encerrada não repete pedidos e a mesma URL divide o pedido no ar

## 0.7.172 — Revisão dos Mestres

- telas estreitas e baixas deixam de cortar e sobrepor elementos

## 0.7.171 — Revisão dos Mestres

- a comparação mostra o maior com poucos casos e os três tempos do cabeçalho abrem a fonte

## 0.7.170 — Revisão dos Mestres

- mediana com cauda e número de casos na Tokenomics e na faixa da história

## 0.7.169 — Revisão dos Mestres

- preço do Fable 5.2 na tabela de preços

## 0.7.168 — Revisão dos Mestres

- indicadores de Como Trabalhamos: a última conta fica guardada ao lado do banco e responde na hora, também depois de reiniciar e durante a releitura; sem conta guardada, a rota avisa que está calculando

## 0.7.167 — Revisão dos Mestres

- em inglês, a data com hora cabe na coluna em Traces e nas últimas operações do FinOps

## 0.7.166 — Revisão dos Mestres

- testes atualizados para os formatos novos e funções documentadas

## 0.7.165 — Revisão dos Mestres

- fluxo em pé no celular e botão do tema dentro da barra

## 0.7.164 — Revisão dos Mestres

- Tokenomics com faixa e singular de uma hora no idioma escolhido

## 0.7.163 — Revisão dos Mestres

- agenda, gaveta do ritual e leitura da Tokenomics mostram a hora no idioma escolhido

## 0.7.162 — Revisão dos Mestres

- em inglês, datas com hora usam AM/PM; em espanhol, número de 4 dígitos sai sem ponto

## 0.7.161 — Revisão dos Mestres

- em espanhol, três textos que saíam iguais ao português ganham tradução

## 0.7.160 — Revisão dos Mestres

- Três comentários de função corrigidos para dizer o que o código faz; só comentários.

## 0.7.159 — Revisão dos Mestres

- Funções de src documentadas, parte 7 de 7: só comentários e a lista do verificador.

## 0.7.158 — Revisão dos Mestres

- Funções de src documentadas, parte 6 de 7: só comentários e a lista do verificador.

## 0.7.157 — Revisão dos Mestres

- Funções de src documentadas, parte 5 de 7: só comentários e a lista do verificador.

## 0.7.156 — Revisão dos Mestres

- Funções de src documentadas, parte 4 de 7: só comentários e a lista do verificador.

## 0.7.155 — Revisão dos Mestres

- Funções de src documentadas, parte 3 de 7: só comentários e a lista do verificador.

## 0.7.154 — Revisão dos Mestres

- Funções de src documentadas, parte 2 de 7: só comentários e a lista do verificador.

## 0.7.153 — Revisão dos Mestres

- Funções de src documentadas, parte 1 de 7: só comentários e a lista do verificador.

## 0.7.152 — Revisão dos Mestres

- linha do título do quadro não dobra sem medida da máquina, de 901 a 1199 px

## 0.7.151 — Revisão dos Mestres

- testes da página da tarefa conferem a nota depois do grafo (TP-1, TP-2); só testes

## 0.7.150 — Revisão dos Mestres

- testes do Vigia conferem a faixa com as medidas e a moeda em espanhol depois do número; só testes

## 0.7.149 — Revisão dos Mestres

- conta nova, ainda sem tela: os indicadores de Como Trabalhamos por factory e período (mediana, p90, p99 e casos, falhas e consertos), com `indicadores=1` na rota; a primeira chamada lê o banco inteiro e demora; só lê

## 0.7.148 — Revisão dos Mestres

- a spec ainda no ar não é abortada nem pedida de novo a cada atualização da tela

## 0.7.147 — Revisão dos Mestres

- na página da tarefa, a duração do início ao fim ganha o nome «Do início ao fim», nos três idiomas

## 0.7.146 — Revisão dos Mestres

- conta nova, ainda sem tela: por que uma tarefa levou o tempo que levou, com a linha do tempo por motivo, a causa maior e uma sugestão de melhoria; só lê o banco

## 0.7.145 — Revisão dos Mestres

- Funções de src/components documentadas, parte 8 de 8: só comentários e a lista do verificador.

## 0.7.144 — Revisão dos Mestres

- Funções de src/components documentadas, parte 7 de 8: só comentários e a lista do verificador.

## 0.7.143 — Revisão dos Mestres

- Funções de src/components documentadas, parte 6 de 8: só comentários e a lista do verificador.

## 0.7.142 — Revisão dos Mestres

- Funções de src/components documentadas, parte 5 de 8: só comentários e a lista do verificador.

## 0.7.141 — Revisão dos Mestres

- Funções de src/components documentadas, parte 4 de 8: só comentários e a lista do verificador.

## 0.7.140 — Revisão dos Mestres

- Funções de src/components documentadas, parte 3 de 8: só comentários e a lista do verificador.

## 0.7.139 — Revisão dos Mestres

- Funções de src/components documentadas, parte 2 de 8: só comentários e a lista do verificador.

## 0.7.138 — Revisão dos Mestres

- Funções de src/components documentadas, parte 1 de 8: só comentários e a lista do verificador.

## 0.7.137 — Revisão dos Mestres

- testes do quadro (cabeça e concluídas) trazidos da folha de testes; só testes, nenhum código de produto muda

## 0.7.136 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 9 de 9: só comentários e a lista do verificador.

## 0.7.135 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 8 de 9: só comentários e a lista do verificador.

## 0.7.134 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 7 de 9: só comentários e a lista do verificador.

## 0.7.133 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 6 de 9: só comentários e a lista do verificador.

## 0.7.132 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 5 de 9: só comentários e a lista do verificador.

## 0.7.131 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 4 de 9: só comentários e a lista do verificador.

## 0.7.130 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 3 de 9: só comentários e a lista do verificador.

## 0.7.129 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 2 de 9: só comentários e a lista do verificador.

## 0.7.128 — Revisão dos Mestres

- Funções de src/server e src/app/api documentadas, parte 1 de 9: só comentários e a lista do verificador.

## 0.7.127 — Revisão dos Mestres

- em espanhol, a moeda vem depois do número e números de quatro dígitos saem sem ponto

## 0.7.126 — Revisão dos Mestres

- em inglês, a hora do cabeçalho e do rodapé sai com AM ou PM

## 0.7.125 — Revisão dos Mestres

- teste que acusa o que ficou sem traduzir em português, inglês ou espanhol

## 0.7.124 — Revisão dos Mestres

- página da tarefa e quadro "Tempo e custo": o cálculo deixa de reler o banco por execuções sem pedido enquanto a fonte delas não muda. Causa: elas eram reconsultadas a cada cálculo, e a tabela de eventos era lida inteira

## 0.7.123 — Revisão dos Mestres

- abrir "Tempo e custo" deixa de segurar as outras telas: a conta passa a usar a fila da página da tarefa. Causa: o endereço do quadro caía na fila comum das telas pesadas

## 0.7.122 — Revisão dos Mestres

- quadro "Tempo e custo": a leitura de cada conversa com bot fica guardada enquanto a fonte dela não muda; reabrir o quadro não relê as conversas. Causa: cada abertura relia todas

## 0.7.121 — Revisão dos Mestres

- se a busca de factories no disco não responder em 60 segundos, ela é encerrada, o site segue com a última busca boa e tenta de novo na leitura seguinte

## 0.7.120 — Revisão dos Mestres

- Os comentários de src/server/metrics.ts ficam para depois, para não cruzar com outra mudança no arquivo; ele sai da lista do verificador.

## 0.7.119 — Revisão dos Mestres

- Funções de src/server documentadas, parte 2 de 8: só comentários e a lista do verificador.

## 0.7.118 — Revisão dos Mestres

- Funções de src/server documentadas, parte 1 de 8: só comentários e a lista do verificador.

## 0.7.117 — Revisão dos Mestres

- o site não para mais enquanto procura as factories no disco: responde com a última busca e refaz por fora

## 0.7.116 — Revisão dos Mestres

- na impressão da Tokenomics, os textos pequenos saem com 10 pt ou mais

## 0.7.115 — Revisão dos Mestres

- os testes da apresentação da Tokenomics usam dados com a forma da resposta real

## 0.7.114 — Revisão dos Mestres

- página do trace: a caixa Duração mostra o mesmo tempo da linha, e o link do chamador diz só o nome do passo

## 0.7.113 — Revisão dos Mestres

- página do trace: no computador, os links "Chamou" ficam separados um do outro

## 0.7.112 — Revisão dos Mestres

- página do trace: abrir Entrada, Saída ou Metadados de um passo lê só o que o passo precisa e não calcula mais a árvore inteira

## 0.7.111 — Revisão dos Mestres

- funções de src/lib documentadas com JSDoc, parte 5 de 5: só comentários, nenhuma instrução muda; a pasta fica fechada no teste, menos tokenomics.ts

## 0.7.110 — Revisão dos Mestres

- funções de src/lib documentadas com JSDoc, parte 4 de 5: só comentários, nenhuma instrução muda

## 0.7.109 — Revisão dos Mestres

- funções de src/lib documentadas com JSDoc, parte 3 de 5: só comentários, nenhuma instrução muda

## 0.7.108 — Revisão dos Mestres

- funções de src/lib documentadas com JSDoc, parte 2 de 5: só comentários, nenhuma instrução muda

## 0.7.107 — Revisão dos Mestres

- funções de src/lib documentadas com JSDoc, parte 1 de 5: só comentários, nenhuma instrução muda

## 0.7.106 — Revisão dos Mestres

- teste novo: função nomeada ou exportada de src/ e bin/ que seja nova ou alterada sem JSDoc reprova, e também qualquer função sem JSDoc em arquivo ou pasta fechada

## 0.7.105 — Revisão dos Mestres

- correção de texto no histórico: a 0.7.92 mudou o arredondamento das horas de agente, não o do custo

## 0.7.104 — Revisão dos Mestres

- Tokenomics: quando a contagem de tokens não veio, "O que entra e o que sai" mostra sem dado, e não 0

## 0.7.103 — Revisão dos Mestres

- Tokenomics: o total do mapa de 24 horas ganha o rótulo "horas cheias no mapa: hora com algum trabalho conta inteira", nos três idiomas

## 0.7.102 — Revisão dos Mestres

- aviso de custo no celular entra no fluxo abaixo de 900 px

## 0.7.101 — Revisão dos Mestres

- página da tarefa: a tarefa sem despacho também tem o botão "Tempo e custo", na faixa de números

## 0.7.100 — Revisão dos Mestres

- chamada de terminal que só espera (sleep sozinho ou em laço, `--watch` do gh, `check --wait` e `ask` do Orca) deixa de contar como trabalho na execução, na página da tarefa, na arquitetura, na comparação e no quadro "Tempo e custo"; o comando que também trabalha, ou que não se reconhece, continua contando. Causa: cada chamada e seu resultado formavam um trecho de trabalho, de qualquer duração. "Tempo dos agentes", Desempenho, Agile e Tokenomics têm conta própria e não mudam

## 0.7.99 — Revisão dos Mestres

- quadro "Tempo e custo": no Desempenho, o estilo da tabela não vaza mais para o quadro; no celular, o número não se separa da unidade

## 0.7.98 — Revisão dos Mestres

- página da tarefa e Desempenho: o botão "Tempo e custo" abre a composição da tarefa inteira (relógio do pedido ao fim, agentes especialistas, conversas com bots e entre bots, avisos, conversas que citam várias tarefas, tempo parado sem custo e sobreposições), com "não registrado" onde falta prova

## 0.7.97 — Revisão dos Mestres

- composição de tempo e custo: tarefa sem histórico na cópia do Orca tem o tempo parado dividido pelos eventos de situação gravados, que também dão a hora de fim

## 0.7.96 — Revisão dos Mestres

- composição de tempo e custo: o turno de bot que cita mais de uma tarefa aparece na parte `ambiguos` (tempo e custo não repartidos, fora das outras partes), em vez de virar tempo parado; a situação da tarefa passa a ser lida no instante da conta

## 0.7.95 — Revisão dos Mestres

- rota nova `GET /api/tarefas/<n>/composicao`: entrega a conta de tempo e custo da tarefa, calculada na linha à parte e guardada como as outras telas pesadas; a resposta da página da tarefa não muda

## 0.7.94 — Revisão dos Mestres

- o servidor passa a ter uma conta única do tempo e do custo de uma tarefa: agentes, conversas de pessoa com bot, de bot com bot, avisos automáticos e tempo parado, com as sobreposições; sem prova, o campo fica sem valor e diz por quê

## 0.7.93 — Revisão dos Mestres

- a espera por uma pergunta aberta deixa de contar como tempo de trabalho na arquitetura, na página da tarefa e na comparação; o trabalho de quem corria em paralelo continua contado

## 0.7.92 — Revisão dos Mestres

- Tokenomics: as horas de agente são arredondadas uma única vez

## 0.7.91 — Revisão dos Mestres

- Tokenomics: ao trocar o recorte, o número anterior não aparece sob o nome novo; o topo diz Carregando até a resposta chegar

## 0.7.90 — Revisão dos Mestres

- no celular, o primeiro cartão do Quadro Agile aparece sem rolar

## 0.7.89 — Revisão dos Mestres

- Agentes a 1272 × 649 tem o vão do total ao rodapé 5 px menor

## 0.7.88 — Revisão dos Mestres

- testes de tela da Tokenomics: a pausa é feita com o painel ao vivo aberto

## 0.7.87 — Revisão dos Mestres

- testes de tela da Tokenomics: barra do gráfico e rótulo de custo mensal

## 0.7.86 — Revisão dos Mestres

- os indicadores do topo da Tokenomics têm o estado Carregando no lugar de "sem dado"; a página ainda não liga esse estado

## 0.7.85 — Revisão dos Mestres

- lista de traces: indicadores, modelo e título da tarefa ficam legíveis; o título cortado abre inteiro num toque ou no foco

## 0.7.84 — Revisão dos Mestres

- página de um trace: com o passo aberto, o nome segue visível e os botões "Ocultar …" ficam inteiros em linha própria; no computador, a coluna da seta deixou de tirar largura do nome

## 0.7.83 — Revisão dos Mestres

- página de um trace: a seta de cada passo tem coluna própria e cada ação tem alvo de 44 × 44 px; "Passos", a busca e a régua ficam presos no alto ao rolar; a duração aparece sempre em segundos

## 0.7.82 — Revisão dos Mestres

- a tela de Execuções mostra uma só indicação ao vivo, com a hora dos números da tela

## 0.7.81 — Revisão dos Mestres

- histórico de versões da 0.7.0 para trás: cada entrada com data e pull request, ou sem registro

## 0.7.80 — Revisão dos Mestres

- resposta que só está demorando não vira mensagem de erro: a tela segue carregando e tenta de novo

## 0.7.79 — Revisão dos Mestres

- a Tokenomics tem fila própria e já vem calculada ao abrir: não espera as contas das outras telas

## 0.7.78 — Revisão dos Mestres

- na página da tarefa, a comparação com o mesmo grupo fica depois do grafo, dentro da lista; sem dado, a nota aparece no lugar dela

## 0.7.77 — Revisão dos Mestres

- os testes do cartão e do papel seguem a tela atual; a tela não muda

## 0.7.76 — Revisão dos Mestres

- os testes de tipografia e de marca seguem a tela atual; a tela não muda

## 0.7.75 — Revisão dos Mestres

- os testes de caminho e de alvos a 390 px seguem a tela atual; a tela não muda

## 0.7.74 — Revisão dos Mestres

- os testes do quadro e dos relatórios seguem a tela atual; a tela não muda

## 0.7.73 — Revisão dos Mestres

- Tokenomics: os quatro indicadores cabem na primeira tela, no computador e no celular; a grade de factories começa recolhida e há um índice das seções
- o cartão "Horas de execução" reúne execução somada, horas com ao menos um agente ativo e conversa aberta com pausas; "Tempo de atividade" saiu
- De e Até aparecem só em Personalizado, em dia/mês/ano; o PDF fica em "Exportar"; a hora da leitura sai no horário de Brasília
- os gráficos de entrada e saída mostram o total do período, com o detalhe do dia em altura fixa; no celular, o mapa das 24 horas anda por setas

## 0.7.72 — Revisão dos Mestres

- o épico novo aparece na árvore da Agile em qualquer período

## 0.7.71 — Revisão dos Mestres

- a caixa do grafo cede lugar para a nota embaixo dele

## 0.7.70 — Revisão dos Mestres

- testes das abas e de Agentes seguem a tela atual

## 0.7.69 — Revisão dos Mestres

- o menu Mais páginas cabe na janela e rola por dentro

## 0.7.68 — Revisão dos Mestres

Versão atual. README nos três idiomas: advertências de uso e um resumo do livro 21 Lessons for the 21st Century, de Yuval Noah Harari, com citações e referência.

## 0.7.67 — Revisão dos Mestres

Caixa com tarefa viva: o anel é sólido e colorido, com a faixa em degradê das cores das tarefas; ela tem 2,5 px com uma tarefa e cresce 0,36 px a cada uma, até oito.

## 0.7.66 — Revisão dos Mestres

Cartão da tarefa: o PR é o mais recente que o Orca liga à tarefa, com link quando o endereço é http ou https; o SUPERVISOR é o da sessão mais recente do registro, e o bot do Orca não conta como supervisor. Sem prova, o campo diz que o dado falta.

## 0.7.65 — Revisão dos Mestres

Docs: os três README explicam a Agentic Factory Engineering, o Factory Engineer, a swarm de agentes, o HITL e a Dark Factory.

## 0.7.64 — Revisão dos Mestres

Docs: os três README passam a apresentar o agent-observatory como plataforma de factories de software e a citar Factory Engineering e AI-Native Engineering.

## 0.7.63 — Revisão dos Mestres

A página de uma tarefa passa a ter linha de conta própria, aquecida logo ao ligar: a primeira abertura depois de o site reiniciar não espera mais as contas das outras telas. Nenhum número muda.

## 0.7.62 — Revisão dos Mestres

Docs: ordem da aba Factories na lista de telas

## 0.7.61 — Revisão dos Mestres

Retira a mudança do aviso da ordem a 390 px: o quadro volta a ser como na main, menos o raio do brilho do cartão em andamento, que vem do token.

## 0.7.60 — Revisão dos Mestres

Corrige o texto sobre o aviso da ordem: ele fica como na main, pela regra da 0.7.27.

## 0.7.59 — Revisão dos Mestres

Comentários sem termos internos: os nomes internos saem do código e dos testes.

## 0.7.58 — Revisão dos Mestres

documentação do fluxo ao vivo e do registro de passagens

## 0.7.57 — Revisão dos Mestres

o brilho do quadro usa o token do cartão em andamento

## 0.7.56 — Revisão dos Mestres

o cartão da etapa e da seta lista as tarefas vivas ali

## 0.7.55 — Revisão dos Mestres

o fluxo ao vivo aplica as passagens novas em ordem, e a lição corre na seta de volta

## 0.7.54 — Revisão dos Mestres

o brilho do fluxo aparece nas etapas, nas setas e nos cores de cada tarefa viva

## 0.7.53 — Revisão dos Mestres

o fluxo acha o lugar de cada tarefa viva pelo registro de passagens

## 0.7.52 — Revisão dos Mestres

Na Tokenomics, os meses pagos aparecem com no máximo duas casas e o rótulo passou a ser “meses pagos × custo mensal”, nos três idiomas; o total em dinheiro não muda.

## 0.7.51 — Revisão dos Mestres

A Tokenomics responde com muito menos processador: cada resposta faz a conta das factories e dos tempos de trabalho uma vez só, sem mudar número, e a página usa as datas da mesma leitura.

## 0.7.50 — Revisão dos Mestres

Na Tokenomics, trocar o período ou o recorte não remonta mais a página, o bloco “O que entra e o que sai” mostra o carregamento, uma factory desconhecida no endereço é ignorada e a falta do registro de código aparece como sem dado. Os testes de tela passam a montar o campo de leitura que o servidor real sempre manda.

## 0.7.49 — Revisão dos Mestres

Na Tokenomics, Tempo de atividade, Horas de execução e Conversa aberta têm nome e definição próprios; no celular o total de tokens aparece inteiro, com os cartões do topo em uma coluna; o gráfico "Saiu no período" tem escala própria, rotulada desde zero.

## 0.7.48 — Revisão dos Mestres

Na Tokenomics, a equipe mostra o início e o fim em dias úteis e o custo como meses pagos × custo mensal; um dia e um mês saem no singular; sem código novo no período aparece o texto, nunca zero.

## 0.7.47 — Revisão dos Mestres

Na Tokenomics, o cartão do topo e os gráficos usam a mesma leitura do período e da factory. O especialista aparece pelo nome curto; o servidor devolve o identificador completo, validado pela lista conhecida e pelo catálogo de agentes, e o que não é conhecido sai como "especialidade não declarada". Traces e Execuções seguem como antes.

## 0.7.46 — Revisão dos Mestres

No celular, ao fechar o painel do ⓘ, a página volta à rolagem de antes da abertura, e o ⓘ fica inteiro à vista com o foco (testado em Custo e Tempo). Mudança só de tela, sem migração.

## 0.7.45 — Revisão dos Mestres

Aba Agentes: ao trocar de página (Próxima ou Anterior), o foco vai para o nome do primeiro agente da página nova, e a leitura volta ao topo da lista. Mudança só de tela, sem migração.

## 0.7.44 — Revisão dos Mestres

Execução: o grafo volta ao alto da tela, e a comparação com o mesmo grupo desce para depois dele quando ainda não tem dado. No computador, o cabeçalho da execução fica mais baixo (a 1280 × 720, 79 px; antes 121 px) e o resumo do tempo corre na linha dos dados. No celular, o título de cada indicador usa 11,5 px. Mudança só de tela, sem migração.

## 0.7.43 — Revisão dos Mestres

No celular, a caixa de Vagas, CPU e RAM do quadro não tem mais borda, deixa 8 px até as abas e põe o rótulo sobre o valor. O olho do Vigia passa a desenhar 24 px (antes 14), com alvo de 44 px no celular e 32 px no computador; a linha do título segue com 32 px a 1272 px. Mudança só de tela, sem migração.

## 0.7.42 — Revisão dos Mestres

No celular, a lista que escolhe a visão do Agile > Quadro volta a ocupar a linha inteira. Mudança só de tela, sem migração.

## 0.7.41 — Revisão dos Mestres

Agile > Quadro: duas opções de texto, "Quadro geral" e "Por épico", e o botão Filtros com Épico e Agrupar por. Vale também no celular, que passa a ter as faixas por épico. Mudança só de tela, sem migração.

## 0.7.40 — Revisão dos Mestres

A página de um trace lê os resumos e o responsável pelas sessões uma vez só, a do trace, a do pai e a dos filhos, em vez de uma vez por sessão, e fica mais leve.

## 0.7.39 — Revisão dos Mestres

No trace, o eixo do tempo mostra minutos e horas acima de um minuto. A 390 px ficam só começo, meio e fim, sem marcas sobrepostas, e os botões Entrada, Saída e Metadados têm alvo de 44 px; as linhas dos passos ganham o mesmo respiro em cima e embaixo.

## 0.7.38 — Revisão dos Mestres

A lista de traces vira tabela, com os filtros (papel, projeto, tarefa, modelo e só com erro) e as escolhas ativas em pílulas que se tiram com um clique. A especialidade aparece curta, e o nome completo abre num cartão. No computador, o seletor de período vai para a faixa do alto da página.

## 0.7.37 — Revisão dos Mestres

A primeira abertura de uma tarefa depois de ligar o painel lê o pedido das execuções em sequência, sem saltar pelo índice.

## 0.7.36 — Revisão dos Mestres

A conta das tarefas guarda o despacho já lido de cada execução e só consulta o pedido de novo quando a fonte dela muda.

## 0.7.35 — Revisão dos Mestres

No celular o painel do ⓘ rola até ficar à vista e recebe o foco. No computador as duas ações ficam fixas num rodapé e só o texto rola.

## 0.7.34 — Revisão dos Mestres

Aba Agentes: no celular a lista tem 20 agentes por página; a especialidade aparece pelo nome curto, com o identificador inteiro no mouse, foco ou toque; o papel segue o gênero do nome; o texto de exemplo da busca fica mais claro; e no computador só as linhas rolam. Mudança só de tela, sem migração.

## 0.7.33 — Revisão dos Mestres

Testes da página inicial: as fixtures do custo usam caminho inventado fora de pasta home. Sem mudança no painel.

## 0.7.32 — Revisão dos Mestres

Na página inicial, o "Equivalente em API" e o total do cartão "Tempo dos agentes" passam a sair da mesma leitura do banco: chamadas que chegavam no meio da conta deixavam os dois diferentes. Mudança só de leitura, sem migração.

## 0.7.31 — Revisão dos Mestres

No alto do Quadro Kanban, o Vigia passa a dividir a linha com três medidas: vagas ocupadas, CPU e RAM da máquina. Medida sem dado aparece como "não registrado".

## 0.7.30 — Revisão dos Mestres

O painel de fonte de um indicador, no computador, se reposiciona assim que a resposta chega e não fica para fora da janela.

## 0.7.29 — Revisão dos Mestres

Cada indicador da página inicial abre um cartão com o significado, o período, a factory, a fonte, o cálculo e a hora da leitura, também no celular. No Tempo dos agentes, valor vazio de origem conhecida diz "Sem dado".

## 0.7.28 — Revisão dos Mestres

A especialidade do agente aparece na lista e no cartão da aba Agentes. Quando a identidade da sessão deixa lacuna, vale a especialidade gravada na execução, campo a campo, com a mesma regra para a lista e o cartão. As provas ficam em cache e são relidas só quando o registro muda.

## 0.7.27 — Revisão dos Mestres

No celular (até 640 px), o aviso de volta à ordem dos bots não cobre mais o "Ver todas": ele fica ao lado do botão, só com o "Desfazer" à vista (o "Dos bots" logo abaixo diz o que é). A altura do cabeçalho não muda.

## 0.7.26 — Revisão dos Mestres

A página de factories descobre sozinha as factories do computador (factory/factory.yaml ou factory/runs.jsonl), sem lista central escrita à mão.

## 0.7.25 — Revisão dos Mestres

Cabeçalho das colunas do quadro volta à altura de antes: a linha vazia que o aviso reservava sai, e o aviso de volta fica na linha do total (no aperto, na linha do resumo).

## 0.7.24 — Revisão dos Mestres

O cartão do WORKER aberto por um SUPERVISOR mostra o resultado que o Orca registrou. Esse despacho não está nos links de nenhuma tarefa; o painel passa a lê-lo também do `orca orchestration worker-list` (só leitura): sucesso é Concluído, falha ou parada é Falhou, e sem registro o cartão continua cinza. A primeira leitura percorre a lista toda, as seguintes param na primeira página sem novidade (no mínimo duas). Lição 131 no factory-toolkit.

## 0.7.23 — Revisão dos Mestres

O cartão da tarefa volta a mostrar o WORKER e a especialidade declarada. O WORKER fica ligado ao SUPERVISOR pelo identificador da conversa de quem o despachou, que está no preâmbulo dele (sessões do Claude Code; o Codex segue pela prova do `worker-show`). Uma linha de `worker-list` não conta mais como criação: repetida por outra sessão, ela deixava o WORKER sem ligação. A linha `Papel:` vale em maiúsculas e sem nome. Lição 130 no factory-toolkit.

## 0.7.22 — Revisão dos Mestres

README ganha, nos três idiomas, o grafo de conhecimento (Second Brain) nos próximos passos do Roteiro: é o último passo da Factory Engineering e não se confunde com os gráficos e animações do painel. Lição 129 no factory-toolkit: termo de professor se confirma antes de entrar em documento.

## 0.7.21 — Revisão dos Mestres

Recópia do kit (Factory 2.13.0): o fecho da tarefa recusa git pendente.

## 0.7.20 — Revisão dos Mestres

Kit da Factory 2.12.0: o instalador liga os dois serviços de usuário (Vigia e trava de WORKER), o confere diz se estão ativos e um comando os desliga e remove.

## 0.7.19 — Revisão dos Mestres

README ganha a seção Roteiro, com o que está em andamento e os próximos passos, nos três idiomas

## 0.7.18 — Revisão dos Mestres

kit na Factory 2.11.4: a entrega só confere os clones da casa quando parte deles

## 0.7.17 — Revisão dos Mestres

sequência do exemplo do kit ganha o ramo, o commit antes da entrega e a entrega

## 0.7.16 — Revisão dos Mestres

kit na Factory 2.11.3: worker-start sem a linha Papel: vale como WORKER

## 0.7.15 — Revisão dos Mestres

conferidor da instalação do kit, tabela de pontos e sequência do exemplo na skill pública

## 0.7.14 — Revisão dos Mestres

teste de idioma mede cada janela só depois de o quadro assentar

## 0.7.13 — Revisão dos Mestres

kit na Factory 2.11.2: a trava de worker reconhece o orca chamado por variável

## 0.7.12 — Revisão dos Mestres

kit recopiado da Factory 2.11.1: travas novas de supervisor e de bot, escada de modelos atualizada

## 0.7.11 — Revisão dos Mestres

instalador do kit liga os dois ganchos de trava, avisa o que falta e traz um exemplo de factories.yaml

## 0.7.10 — Revisão dos Mestres

teste de idioma da página principal: cena em janela alta e data com hora na coluna Concluída

## 0.7.9 — Revisão dos Mestres

Conserta o teste que varre o repositório: os links para pastas do kit não derrubam mais a leitura.

## 0.7.8 — Revisão dos Mestres

Limpeza antes de publicar: sem bytecode do Python no kit, caminho genérico no script de cópia e licenças do Converge e do skill-creator declaradas.

## 0.7.7 — Revisão dos Mestres

O kit leva o Converge que a Factory usa (factory-toolkit/.agents) e o índice dos 444 especialistas públicos; o instala.sh instala e aponta o CVG_HOME.

## 0.7.6 — Revisão dos Mestres

Kit da Factory ganha instalação por um comando (factory-toolkit/instala.sh), explicada nos três README.

## 0.7.5 — Revisão dos Mestres

Regra de ramo e de versão escrita para os agentes: ramo novo a partir da main, um commit por modificação, versão nova em cada um e um PR no fim. Um teste falha se rodapé, README, CHANGELOG, lock ou horas divergirem do package.json.

## 0.7.4 — Revisão dos Mestres

Junta no mesmo ramo o produto aceito no painel até o PR 736 e o kit da Factory 2.10.0.

## 0.7.3 — Revisão dos Mestres

O kit público da Factory passa a trazer a Factory 2.10.0 e o Converge completo.

A `main` recebe o que foi aceito no painel depois da 0.7.2.

- Traces: a linha do tempo dos passos cabe melhor na tela, com escala e detalhe revistos.
- O detalhe da tarefa e da execução abre mais rápido: a comparação de tempo carrega à parte e é reaproveitada por até um minuto. A Spec espera o detalhe da tarefa antes de carregar, e o site liga sem consultar o banco.
- Tempo dos agentes separado por origem, com as horas sem vínculo à parte.
- Indicadores com metadados (período, factory, significado, regra e fonte) num botão de informação.
- Tokenomics: gráficos mais legíveis e textos revistos.
- Uso da máquina: a resposta do quadro passa a trazer CPU e memória (ainda sem mostrar na tela).
- Worker sem despacho que encerrou com texto aparece como "Terminou e respondeu", sem afirmar sucesso.
- Quadro e telas: hora nas tarefas concluídas, aviso de ordem no lugar certo, página inicial cabe com as vagas, alvos de toque maiores no celular e linhagem com setas ajustadas.
- `package.json`, `package-lock.json` e `docs/horas.json` em 0.7.3.

## 0.7.2 — Revisão dos Mestres

A `main` passa a ter as três fotos da aba Tokenomics e o kit público da Factory recebe duas lições.

- Fotos `ceu`, `via` e `esteira` (CC0, Wikimedia Commons), com o crédito em `config/tokenomics.json`.
- A tabela de commits abaixo já tinha um 0.7.2 (`4416dcbf9`), de uma numeração anterior; a versão atual é esta.
- `factory-toolkit/`: 122 lições e a regra de usar agente que escreve para editar código.
- `package.json`, `package-lock.json` e `docs/horas.json` em 0.7.2.

## 0.7.1 — Revisão dos Mestres

Mantém a edição `0.7 - Revisão dos Mestres` e a medição publicada de 967,79 horas até 2026-12-27. A documentação apresenta a instalação curada da Factory pública e o fluxo inicial pelo ADE.

- `package.json`, `package-lock.json` e `docs/horas.json` em 0.7.1; as horas e a data publicada foram preservadas.
- Licença MIT para conteúdo próprio; licenças de terceiros registradas separadamente.

## 0.7.0 — Revisão dos Mestres

A versão entrou em três pull requests:

- #624 (27/12/2026), no `painel-v1`: primeira 0.7.0 (commit `d6970ee34`).
- #713 (28/12/2026), no `painel-v1`: volta de 0.8.0 para 0.7.0 (commit `c0cdfef97`).
- #712 (28/12/2026), na `main`: primeira versão da `main` (commit `d6ff0622e`).

O que mudou:

- O rodapé mostra `v0.7.0 · 0.7 - Revisão dos Mestres` em português, espanhol e inglês (`Revisión de los Maestros`, `Masters' Review`).
- `package.json` e `package-lock.json` em 0.7.0.
- `README.md`, `README.pt-BR.md` e `README.es.md` com a versão 0.7.0 e o total de horas de `docs/horas.json` (967,79 h, 27/12/2026).
- No #713, `docs/horas.json` marcava 0.8.0 e foi corrigido para 0.7.0; as horas e a data não mudaram.

Tag e release da 0.7.0: sem registro.

## 0.8.0 — registro histórico (PR #708)

A PR #708, "Teste Simples: giro completo de uma palavra, do pedido ao release simulado", foi mesclada com a versão 0.8.0 (commit `9cb9ea775`, mesclagem `3d3c9f418`, 27/12/2026). O painel ganhou o modo "Giro completo" do Teste Simples: uma palavra percorre nove etapas registradas, com tempo, tokens, chamadas e custo medidos.

No `painel-v1`, a ordem foi 0.7.0 (#624), 0.7.1 a 0.7.5, 0.8.0 (#708) e de volta a 0.7.0 (#713). A `main` recebeu sua primeira 0.7.0 (#712) depois do 0.8.0. Por isso existe um 0.8.0 anterior, no tempo, à 0.7.0 que a main publicou. Motivo de o #708 ter usado 0.8.0: sem registro.

## Versões anteriores (commits)

| Versão | Data da junção | Pull request | Commit | Ramo |
|---|---|---|---|---|
| 0.8.0 | 27/12/2026 | #708 | `9cb9ea775` | `painel-v1` |
| 0.7.5 | 27/12/2026 | #706 | `2d67b299d` | `painel-v1` |
| 0.7.4 | 27/12/2026 | #704 | `332a021a0` | `painel-v1` |
| 0.7.3 | 27/12/2026 | #698 | `076cd4d6f` | `painel-v1` |
| 0.7.2 | 27/12/2026 | #697 | `4416dcbf9` | `painel-v1` |
| 0.7.1 | 27/12/2026 | #696 | `0ac4c9e57` | `painel-v1` |
| 0.7.0 | 27/12/2026 | #624 | `d6970ee34` | `painel-v1` |
| 0.1.0 | 12/12/2026 (data do commit) | sem registro | `8dddc09a2` | `painel-v1` |

Nenhuma entrega desta tabela tem tag ou release; a tag `v0.7.2` é de outra entrega, na `main` (#721).
