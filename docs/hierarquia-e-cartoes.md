# Hierarquia e cartões

Esta página diz como o quadro organiza o trabalho e quando um cartão muda de coluna. Leia antes de mexer no quadro, na aba Agile ou em `src/server/agile/`.

- `arquivo:linha` é relativo a este repositório.
- `factory_engineering:arquivo:linha` é a Factory, repositório privado, conferida em `origin/main` `e37b54ea`.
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

## 4. O que um agente não deve fazer

- **Não mudar o status de um item no Orca.** Nenhum código do clone ou da Factory faz isso: os comandos de item são `list`, `show` e `comment`. Escritas no Orca: aviso de handoff (`src/server/comentarios.ts:92`) e WORKER do teste simples (`src/server/teste-simples.ts:372`); na Factory, comentário (`factory_engineering:bin/desempenho.py:2336`), handoff (`factory_engineering:bin/ordens.py:559`; `factory_engineering:bin/sem_worker_daemon.py:252, 258`) e parada de WORKER (`factory_engineering:bin/para_worker_irregular.py:232`).
- **Não rodar o teste simples em teste automatizado**: ele inicia um WORKER de verdade (`src/server/teste-simples.ts:372`).
- **Não editar à mão `painel.jsonl`, `sprints.jsonl` ou `subtarefas.jsonl`.** Eles só crescem (`src/server/painel-arquivo.ts:1-2, 208-218`; `src/server/agile/sprints.ts:1-2`; `src/server/agile/subtarefas.ts:1-2`).
- **Não escrever no `factory.jsonl`.** É só leitura (`src/server/agile/registro.ts:1`).
- **Não criar `EP-n` à mão.** O servidor usa o maior número mais um (`src/server/painel-arquivo.ts:292-296`).
- **Não ligar história a épico pela spec.** A ficha não tem campo de épico (`src/lib/spec.ts:5-15`; `factory_engineering:bin/spec.py:24`). A spec só define a factory (`src/server/factories.ts:541-543`).
- **Não tratar plano aceito como aplicado.** Aceitar grava um arquivo do plano; não mexe no registro nem no painel (`src/server/agile/planos.ts:1-2`).
- **Não acrescentar status do Orca sem atualizar a lista e as colunas.** Um status desconhecido cai em Planejada, ou em Em andamento se há despacho ativo, com o motivo "O Orca não informou a situação" (`src/server/quadro.ts:118-119, 166-169, 177`).

## 5. Perguntas em aberto

Escolhas da pessoa responsável pelo projeto:

1. Quem escreve o `factory.jsonl`? O registro diz que a Factory escreve (`src/server/agile/registro.ts:1`). Mas nas pastas `bin`, `ferramentas`, `skills` e `agentes` da Factory só há leitura (`factory_engineering:bin/junta.py:121`); só um teste escreve (`factory_engineering:bin/test_junta.py:184`).
2. De onde vem o épico da história? A tela diz que vem da spec (`src/components/Agile.tsx:279`), mas nenhum código lê isso (`src/lib/spec.ts:5-15`).
3. Aceitar um plano deve também aplicá-lo ao quadro, ou só guardar o arquivo (`src/server/agile/planos.ts:1-2`)?
4. "Bloqueado" existe na Factory (`factory_engineering:bin/ciclo_preflight.py:26`; `factory_engineering:bin/vigia.py:2352`), mas não no quadro (`src/server/quadro.ts:118`). Deve ser coluna, motivo, ou nada?
5. A Revisão continua fora das colunas (`src/server/quadro.ts:246`), ou vira coluna?
6. Ao fechar a sprint, quem não terminou vai para a próxima por padrão (`src/server/agile/sprints.ts:232`). Esse padrão está certo, ou deve ser o backlog?
7. Os prazos estão certos? São 10 min entre etapas (`src/server/tarefas.ts:162`), 2, 10 e 30 min na volta (`src/server/volta.ts:13-16`) e 60 min na espera do GitHub (`src/server/espera-github.ts:6`).
8. Pontos de história aberta: vale o maior entre estimado e medido (`src/server/agile/arvore.ts:167-169`), ou só o estimado?
