# Hierarquia e cartões

Esta página diz como o quadro organiza o trabalho e quando um cartão muda de coluna. Leia antes de mexer no quadro, na aba Agile ou em `src/server/agile/`.

- `arquivo:linha` é relativo a este repositório.
- `factory:arquivo:linha` é a Factory, repositório privado, conferida em `origin/main` `e37b54ea`.
- O Orca é uma CLI externa (`orca`). Os status dos cartões vêm dela; este repositório só a chama.

## 1. Hierarquia

Factory > Épico > História > Subtarefa. A história é a tarefa do Orca.

- **Factory**: declarada num arquivo `factories.yaml` (caminho em `src/server/factories.ts:40-41`). Cada repositório fica com a primeira factory que o declara (`src/server/factories.ts:313-315`). Sem factory, o trabalho cai em `sem-factory` (`src/server/factories.ts:20`).
- **Épico**: chave `EP-n`, com nome único dentro da factory (`src/app/api/agile/epicos/route.ts:7, 23`). Nasce no painel (`src/server/painel-arquivo.ts:292-302`) ou vem do registro da Factory (`src/server/agile/registro.ts:1`).
- **História**: a tarefa do Orca com o mesmo número (`src/server/tarefas.ts:292`). O épico é a escolha do painel, se for da mesma factory (`src/server/agile/arvore.ts:380, 392`); senão, o do registro (`src/server/agile/arvore.ts:374-376`).
- **Chave na tela**: sigla da factory mais o número. Sem factory, só o número (`src/server/sigla.ts:11-15`).
- **Subtarefa**: ligada à história pelo número. Os pontos dela não entram na conta do épico (`src/server/agile/subtarefas.ts:1-2`).
- **Sprint**: uma aberta por factory (`src/server/agile/sprints.ts:209-212`), de duas semanas ISO, de segunda a sexta (`src/lib/sprint.ts:1`).
- **Factory da história**: a do épico, se for declarada; senão, a do repositório da execução do supervisor; senão, a da spec (`src/server/factories.ts:533-543`).

Exemplo inventado: na factory "Loja Exemplo", com sigla `XYZ`, a história 42 aparece como `XYZ-42`.

## 2. Colunas e o que move o cartão

| Coluna | Entra quando | Código |
|---|---|---|
| Planejada | Orca diz `planned`; ou está em andamento sem sinal há mais de 10 min | `src/server/quadro.ts:177-179`; `src/server/tarefas.ts:162, 188-190` |
| Em andamento | há despacho `working` (ou que voltou) e o item não está em espera; ou Orca diz `in_progress` sem falha | `src/server/quadro.ts:148, 161, 169, 173` |
| Esperando | Orca diz `needs_you` ("Esperando você") ou `waiting` | `src/server/quadro.ts:110, 165, 175` |
| Com erro | Orca diz `in_progress` e a última tentativa falhou ou parou | `src/server/quadro.ts:171-172`; `src/server/tarefas.ts:186-187` |
| Concluída | Orca diz `done`, dentro do período da tela | `src/server/quadro.ts:164, 413-422` |
| Fora das colunas | `canceled`; ou marcada como Revisão | `src/server/quadro.ts:159, 246, 437` |

Dentro de Em andamento, o texto pode ser "Entre uma etapa e outra" (`src/server/quadro.ts:108, 173`), "Sem ninguém agora" (`src/server/quadro.ts:109, 476`) ou "Esperando o teste do GitHub" (`src/server/quadro.ts:112, 478`).

## 3. Manual ou automático

**Automático.** O servidor calcula a coluna (`src/server/quadro.ts:158-179`). A tela só lê os campos (`src/lib/estado.ts:2`).

- A próxima leitura do Orca vem em 10 s, ou em 60 s quando os arquivos do Orca avisam (`src/server/watch.ts:12-15`).
- Supervisor que responde depois do fim do despacho continua trabalhando: 2 min de carência, depois janela de 10 min (ou de 30 min com o turno aberto) (`src/server/volta.ts:1-2, 13-16`).
- Espera do teste do GitHub: conta até 60 min, ou até o aviso de fim (`src/server/espera-github.ts:5-6`).

**Manual.** A pessoa faz na tela. O servidor grava em arquivos só de acréscimo (`painel.jsonl`, `sprints.jsonl`, `subtarefas.jsonl`).

- Mandar para a Revisão, ou devolver: `POST /api/quadro/revisao` (`src/app/api/quadro/revisao/route.ts:4-11`).
- Mover dentro da coluna, por arrasto ou em "Para o topo": só grava a ordem (`src/components/Quadro.tsx:396, 563-567, 600-603, 779`; `src/components/MoverCartao.tsx:101`).
- Criar épico: `POST /api/agile/epicos` (`src/app/api/agile/epicos/route.ts:10, 24`).
- Trocar o épico ou os pontos da história: `POST /api/agile/historias/[n]` (`src/app/api/agile/historias/[n]/route.ts:24-25, 45-48`).
- Iniciar ou fechar sprint: `POST /api/agile/sprints` (`src/app/api/agile/sprints/route.ts:91, 100, 121`).
- Subtarefa: `POST /api/agile/subtarefas` (`src/app/api/agile/subtarefas/route.ts:68`).
- Teste simples: a tela chama `POST /api/teste-simples` (`src/components/TesteSimples.tsx:101`), que inicia um WORKER no Orca (`src/app/api/teste-simples/route.ts:127, 158`; `src/server/teste-simples.ts:372`).

### Pelo comando que valida

Para mover cartão, criar épico, história ou subtarefa, ou ligar uma história a um épico, use `npx tsx scripts/cartao.ts <comando> ...`. Ele valida antes de gravar ou mudar. Saída 0: feito, e o comando imprime o que criou ou mudou. Saída 2: recusado, nada gravado e nada mudado no Orca. Saída 1: falhou, e pode ter gravado parte (o Orca ou o painel), então confira antes de repetir (`scripts/cartao.ts:2`).

- `epico --factory <id> --nome <nome> --objetivo <texto> --cor <cor> [--historia <número>]`: cria o épico no painel (`scripts/cartao.ts:157-183`). Com `--historia`, liga a história a ele.
- `historia --titulo <texto> --pronto-quando <texto> --epico <EP-n> [--descricao <texto>]`: cria a história no Orca, como `planned`, e a liga ao épico (`scripts/cartao.ts:185-206`).
- `tarefa --historia <número> --nome <texto> [--prazo <aaaa-mm-dd>] [--pontos <n> --escala <escala>]`: cria uma subtarefa da história, não uma história nova (`scripts/cartao.ts:208-235`). Não cabe em história concluída ou cancelada.
- `mover <número> <planned|in-progress|waiting|needs-you|done|canceled> [--note <texto>] [--reason <texto>] [--comment <texto>] [--ask <texto>] [--option <texto>]... [--recommended <texto>]`: muda a situação da história no Orca (`scripts/cartao.ts:237-257`). `waiting` e `done` pedem `--note`; `canceled` pede `--reason`.
- `scripts/cartao.ts vincular --historia <número> --epico <EP-n> --factory <id> --bot <nome> --autor <especialista>`: liga uma história que já existe no Orca a um épico que já existe, e grava quem fez a troca (`agente`), sem mudar a situação da história. Do Orca só se lê (`bot item show`). Confere, nesta ordem, e recusa sem gravar: os argumentos; se a factory está declarada ou descoberta, e não é `sem-factory`; se o épico existe e é dessa factory; se o autor está no catálogo pelo nome exato e não é `dono`; se o Orca diz que o dono da história é o `--bot`; se a ficha da spec da história existe e é da mesma factory; e se a história não tem outro épico. Repetir o mesmo vínculo sai 0 com aviso, sem linha nova. Saída 0 feito ou repetido; Saída 2 recusado; Saída 1 falhou (`scripts/cartao.ts:263-309`).

Regra: fora da tela, só este comando move cartão e cria épico, história ou subtarefa. Se ele não cobre um caso, o caso espera o comando ser corrigido; não se faz à mão no Orca nem nos arquivos do painel.

Ainda não conferido no Orca real, segundo o próprio comando: a opção da descrição (`--description`), a resposta de história inexistente (`ok: false` do `show`) e o `--recommended` como texto (`scripts/cartao.ts:4-7`).

## 4. O que um agente não deve fazer

- **Não mudar o status de um item no Orca por fora de `scripts/cartao.ts mover`.** No clone, só o comando de cartão cria ou muda item (`scripts/cartao.ts:152-154, 194`); os outros usos são `list` e `show` (`src/server/adapters/orca.ts:250, 284, 307`), e nenhum código da Factory muda status. Escritas no Orca: o comando de cartão, aviso de handoff (`src/server/comentarios.ts:92`) e WORKER do teste simples (`src/server/teste-simples.ts:372`); na Factory, comentário (`factory:bin/desempenho.py:2336`), handoff (`factory:bin/ordens.py:559`; `factory:bin/sem_worker_daemon.py:252, 258`) e parada de WORKER (`factory:bin/para_worker_irregular.py:232`).
- **Não rodar o teste simples em teste automatizado**: ele inicia um WORKER de verdade (`src/server/teste-simples.ts:372`).
- **Não editar à mão `painel.jsonl`, `sprints.jsonl` ou `subtarefas.jsonl`.** Eles só crescem (`src/server/painel-arquivo.ts:1-2, 208-218`; `src/server/agile/sprints.ts:1-2`; `src/server/agile/subtarefas.ts:1-2`).
- **Não escrever no `factory.jsonl`.** É só leitura (`src/server/agile/registro.ts:1`).
- **Não criar `EP-n` à mão.** O servidor usa o maior número mais um (`src/server/painel-arquivo.ts:292-296`).
- **Não ligar história a épico pela spec.** A ficha não tem campo de épico (`src/lib/spec.ts:5-15`; `factory:bin/spec.py:24`). A spec só define a factory (`src/server/factories.ts:541-543`).
- **Não tratar plano aceito como aplicado.** Aceitar grava um arquivo do plano; não mexe no registro nem no painel (`src/server/agile/planos.ts:1-2`).
- **Não acrescentar status do Orca sem atualizar a lista e as colunas.** Um status desconhecido cai em Planejada, ou em Em andamento se há despacho ativo, com o motivo "O Orca não informou a situação" (`src/server/quadro.ts:118-119, 166-169, 177`).

## 5. Respostas pelo que o sistema faz hoje

Regra da pessoa responsável pelo projeto: o que o sistema faz hoje, nesta máquina, é a regra boa. Cada resposta diz o fato de hoje, com `arquivo:linha`.

1. **Quem escreve o `factory.jsonl`?** Nenhum código deste repositório escreve nele. O painel só lê o registro (`src/server/agile/registro.ts:1`); a função que lê não escreve nada (`src/server/agile/registro.ts:211`). Nas pastas `bin`, `ferramentas`, `skills` e `agentes` da Factory só há leitura (`factory:bin/junta.py:121`); só um teste escreve (`factory:bin/test_junta.py:184`). Nesta máquina o arquivo existe e recebe linhas; o programa que escreve não está em nenhum dos dois códigos.

2. **De onde vem o épico da história?** Primeiro, o épico que a pessoa escolheu no painel, desde que seja da mesma factory da história (`src/server/agile/arvore.ts:379-380`, `src/server/agile/arvore.ts:392`). Essa escolha é gravada no `painel.jsonl` (`src/server/painel-arquivo.ts:288`, `src/server/painel-arquivo.ts:216`). Se não houver, vale o épico do registro, desde que ele exista (`src/server/agile/arvore.ts:374-376`). Sem épico, a tela diz que as histórias entram num épico quando alguém escolher um (`src/components/Agile.tsx:279`). A ficha da spec não tem campo de épico (`src/lib/spec.ts:5-15`), e a árvore não lê épico da spec: a regra é a do código.

3. **Aceitar um plano deve também aplicá-lo ao quadro, ou só guardar o arquivo?** Hoje só guarda. Aceitar confere a proposta de novo e grava o plano inteiro num arquivo, na pasta `planos` dentro de `OBS_AGILE` (`src/server/agile/planos.ts:143-158`, `src/server/agile/planos.ts:123-140`). Não mexe no registro da Factory nem no `painel.jsonl` (`src/server/agile/planos.ts:1-2`). Por isso o quadro e os épicos ficam como estavam.

4. **"Bloqueado" existe na Factory, mas não no quadro. Deve ser coluna, motivo, ou nada?** O quadro conhece seis situações do Orca (`src/server/quadro.ts:118`), e "bloqueado" não está entre elas. Uma situação fora da lista cai em Planejada, com o motivo "O Orca não informou a situação" (`src/server/quadro.ts:166`, `src/server/quadro.ts:177`; o texto está em `src/server/quadro.ts:119`). Se alguém está trabalhando nela, ela fica em Em andamento com o mesmo motivo (`src/server/quadro.ts:169`). Na Factory, o estado aparece em `factory:bin/ciclo_preflight.py:26` e `factory:bin/vigia.py:2352`.

5. **A Revisão continua fora das colunas, ou vira coluna?** Continua fora. A pessoa põe a tarefa na Revisão pelo painel (`src/app/api/quadro/revisao/route.ts:4-11`), e a marca vai para o `painel.jsonl` (`src/server/painel-arquivo.ts:263-265`). O quadro não põe essa tarefa em coluna (`src/server/quadro.ts:246`). Ele só conta quantas são, por factory (`src/server/quadro.ts:437-443`).

6. **Ao fechar a sprint, quem não terminou vai para a próxima por padrão. Esse padrão está certo, ou deve ser o backlog?** Hoje o padrão é a próxima sprint (`src/server/agile/sprints.ts:232`). Quem fecha a sprint pode mandar o destino de cada história, e o backlog é um destino válido (`src/app/api/agile/sprints/route.ts:114-121`, `src/server/agile/sprints.ts:60`).

7. **Os prazos estão certos?** Hoje são estes. Uma tarefa em andamento sem sinal há mais de 10 minutos vai para Planejada (`src/server/tarefas.ts:162`, `src/server/tarefas.ts:190`). Na volta do supervisor: 2 minutos de carência, 10 minutos de janela, ou 30 se o turno está aberto (`src/server/volta.ts:13-16`). Na espera do teste do GitHub: até 60 minutos (`src/server/espera-github.ts:6`).

8. **Pontos de história aberta: vale o maior entre estimado e medido, ou só o estimado?** Hoje, numa história aberta com os dois valores, vale o maior. No empate, vale o estimado (`src/server/agile/arvore.ts:157`, `src/server/agile/arvore.ts:168`). Numa história fechada, vale o medido, e o estimado só entra se não houver medido (`src/server/agile/arvore.ts:167`).
