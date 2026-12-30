---
name: factory-vigia
description: Regras do Vigia, o observador que manda ordem ao supervisor da Factory: cobra a etapa demorada (25% acima do previsto, com mediana, p90 e p99), nunca a tarefa inteira, e nenhuma cobrança se desliga. Carregue ao mexer em bin/vigia.py ou bin/ordens.py, ao ler o placar, ou quando o Vigia cobrar demais ou de menos. Não substitui a /factory nem a factory-licoes.
---

# Vigia: quando cobrar, e como virar lição

O Vigia acha os sinais das tarefas em andamento e manda ordem ao SUPERVISOR. O dono, em 25/12/2026: "o vigia não
pode dormir". Ele corre atrás de teste demais (em especial de telas) que faz minutos virarem horas.

Código: `bin/vigia.py` (mede e manda) e `bin/ordens.py` (ordem, resposta e placar).
Pasta: `FABRICA_VIGIA_DIR`, padrão `~/.local/state/fabrica/vigia`.

## Quem recebe a ordem

Vale o fato `estimativa` ou `assume` mais novo da tarefa (até 48 h). A cobertura começa na estimativa.

- **Com `sessao` no fato** (Claude), ela é o destino.
- **Sem `sessao`** (Codex), o destino sai de `nascimentos.jsonl`: o nascimento de `supervisor` com o mesmo `orca`, da
  mesma tarefa (quando o nascimento a diz), com motor `claude` ou `codex`. Sessão de fato anterior não volta: trocou o
  supervisor, o destino antigo morre. Entre várias sessões, vale a do nascimento com a `hora` mais nova; sem esse
  desempate, ninguém.
- **Sem destino seguro** (vínculo ausente ou ambíguo, conflito, motor desconhecido), `vigia.py mede` lista a tarefa como
  `não lido`, com o motivo, e nada é mandado. Se alguém assumiu a tarefa, a ordem aberta da conversa anterior fecha
  (salvo se essa conversa cuida de outra tarefa).

## SUPERVISOR trabalhando no lugar do WORKER (28/12, lição 125)

SUPERVISOR com comando de execução próprio, ou mais de 5 minutos sem WORKER vivo, é sinal a cobrar.

- **O Vigia já detecta:** só o teste solto do SUPERVISOR (sem registro de `testando` ou `conferindo`), e cobra quando ele
  passa do limite da etapa (R-2). O sinal `parado` não serve aqui: com um comando vivo, a sessão não conta como parada.
- **Não detecta:** build, junção de ramos, tipos ou outro comando que não seja teste, nem os 5 minutos sem WORKER vivo.
  Até o código mudar (folha S), quem coordena confere isso à mão. Suíte e build, a trava do gancho recusa.

## WORKER sem SUPERVISOR (28/12, lição 126)

WORKER na tarefa sem SUPERVISOR acima dele é sinal a cobrar. **O Vigia não detecta isso hoje:** quem vê é o painel e quem
coordena, na observação de 60 segundos. A trava do gancho só recusa o `worker-start` vindo de pasta de bot.

## Inventário do Orca (27/12)

A cobertura parte do Orca, não da lista de fatos: conferir só os fatos deixou fora um item em andamento sem fato.

- **Todas as equipes e páginas:** `bot list` e, para cada equipe, `bot item list --status in-progress` até o fim.
- **Um caso por item:** o número une o item do Orca à tarefa já medida pelos fatos.
- **Item sem caso** aparece como `não lido`, com o motivo (sem fato, fato com mais de 48 h, supervisor em outra tarefa,
  item ou histórico não lido no Orca). Nunca recebe ordem nem supervisor suposto. O ciclo grava o silêncio em
  `decisoes.jsonl`.
- **Listagem que falha** (equipes, itens ou página): aviso no stderr (o diagnóstico do serviço), com o motivo e o
  arquivo dos fatos usados. A cobertura não é completa, e as cobranças seguem pelos fatos.

## Só manda ordem com algo concreto (30/12/2026)

A pessoa responsável pelo projeto, em 30/12/2026: "Corrigir e religar: só manda ordem com algo concreto".

- **Ordem leva as duas coisas:** um alvo com nome (comando, teste, arquivo ou WORKER, parado ou a cortar) e o que fazer
  com ele. Sem uma delas, não sai.
- **O silêncio fica registrado** em `silencios.jsonl`, na pasta do Vigia, com o motivo, uma vez por fato.
- **Nenhuma cobrança se desliga e a medição continua:** etapa, caso e placar seguem. Vale para todos os sinais, e a
  ordem sai quando houver alvo e ação.
- A regra e o porquê estão na lição 139.

## As regras

- **R-1, sinal medido agora.** Ordem só sai com um dos quatro sinais: `tempo` (uma **etapa** passou 25% do previsto),
  `teste-repetido` (3 testes vivos ao mesmo tempo, ou a mesma prova em 3 processos sem commit novo), `mesma-falha`
  (duas rodadas seguidas com a mesma falha, inclusive `[fail] eval_N`, comparadas pela família da folha: sem `-cN`, `-d`,
  `-e`), `parado` (2 min sem nada novo) e `ciclo` (R-8). **O tempo da tarefa inteira não cobra.**
- **R-2, etapa.** É o passo de um WORKER do laço (escrevendo, testando), o aceite, a entrega, o teste solto do
  SUPERVISOR e o WORKER da ferramenta Agent. O tipo e o previsto vêm de `tipos/tipos.json`, a mesma tabela da Factory. Previsto: a mediana do tipo com 5 casos
  ou mais (`etapas.jsonl`; a passagem de menos de 30 s entre duas etapas não é caso), senão o menor entre o previsto do tipo
  (os pontos dele na tabela, pela régua: 1 = 15 min, 2 = 25 min) e a estimativa da folha; sem nenhum, não cobra. Cobra aos 25% acima e nunca antes de 2 min
  (`FABRICA_VIGIA_ETAPA_COBRA_S`; tempo abaixo disso aparece em segundos), uma vez, e **de novo**
  se a etapa viva chega a 2x o tempo da cobrança anterior, ou ao p99 do tipo (10 casos ou mais), o que vier primeiro. A ordem diz mediana, p90 e p99 com os casos (menos de 10: mediana, maior e casos), o que está rodando e,
  em rodada de teste, quantos casos em quantos arquivos (comando sem arquivo nem pasta conta a suíte inteira da
  ferramenta, `npm`/`pnpm`/`yarn` pelo script; com filtro diz `até N`) e quantos arquivos mudaram.
- **Pasta da folha:** arquivos mudados, contagem de testes, commit e rodadas saem da worktree (campo `raiz` do JSON da folha),
  não da raiz do repositório; sem `raiz` válida, vale a do repositório.
- **O que é teste:** o programa decide, não o texto. `claude`, `codex`, `kimi`, `agy`, programas de leitura (`grep`,
  `cat`, `git`…) e de arquivo (`cp`, `mv`, `rm`…) não são rodada de teste, mesmo citando testes. Sem arquivo de teste lido, a ordem diz `sem contagem`.
- **WORKER da ferramenta Agent:** o tipo é o da tabela pelo especialista; sem isso, `agente`. Ele roda até a última mensagem fechar o trabalho (`end_turn`, devolução pelo
  `SubagentHandback` ou interrupção; anexo não conta). Retomado, a etapa conta a partir do retomar. Parado há 30 min sai.
- **Tipo que nunca ajudou é cobrado mais tarde (25/12).** Tipo de etapa com 3 ou mais respostas em `casos.jsonl` e nenhuma
  `ajudou` só é cobrado acima do maior entre 1,25 vez a referência e o p90 do tipo (menos de 10 casos: 5 min). Continua
  cobrado; uma `ajudou` devolve a régua normal. O piso de 2 min dos demais não muda.
- **R-3, fato cobrado uma vez, e cutucar não é parar.** Fato já cobrado só volta maior. Nada é morto nem parado: o teste
  em curso termina e o SUPERVISOR decide o próximo passo. A cutucada de etapa sai também durante aceite e entrega; os
  outros sinais esperam o fechamento (`folha.py fim`, `folha.py aceite`, `entrega.py`).
- **R-4, o tipo do sinal vem do sinal** (`tempo`, `teste-repetido`, `mesma-falha`, `parado`, `ciclo`, `aprovado`; o
  resto é `outro`), nunca do texto livre. É por ele que o placar conta.
- **R-5, nada se desliga.** Tipo com menos de 1 `ajudou` em 5 (20 respostas) é avisado uma vez (`parados.jsonl` e
  `vigia.py pendentes`), e **continua cobrando**: quem corrige é a lição. Antes de 25/12 o tipo parava sozinho, e o
  `tempo` passou a manhã calado.

- **Corte do caminho curto (26/12).** Tarefa com `caminho.json` `curto` (`bin/caminho_curto.py`): a rodada de telas
  (`rodada-testes-tela`) é cobrada na primeira medição, sem o piso de 2 min nem o previsto do tipo. O motivo é o de
  sempre (`passou do previsto`); o texto manda cortar a suíte de telas e aponta a skill `caminho-curto`. Tarefa
  `completo` ou sem registro não recebe o corte.
- **R-8, ciclo.** Folha aberta que chegou ao previsto recebe "há commit ou veredito?"; no dobro, "estacione a folha".
  Uma vez por nível, sem modelo, também durante aceite e entrega.
- **R-9, sugestão de lição.** Execução travada ganha `Sugestão (lição NNN)`: 094 (mesma falha), 101 (teste repetido), 092
  (rodada de telas com a suíte inteira). Só se o arquivo da lição existe, uma vez por caso. É sugestão: quem decide é o
  SUPERVISOR, que responde com `--seguiu sim|nao` e o que mudou (gravado em `historico.jsonl`, campo `sugestoes`).

## Teste aprovado parado (27/12)

O dono, em 27/12/2026: "quero esse produto muito bom, ajudando nossas tarefas a rodarem mais rápido e gerando lições".

- **Quando avisa:** a rodada mais nova do laço da folha (`loop-<slug>`) fechou verde há 120 s ou mais, sem aceite e sem
  nada que justifique esperar: aceite, `fim` ou entrega em curso, pausa, fila por vaga, trabalho em curso na folha,
  dependência sem aceite ou spec bloqueada. Sai no primeiro ciclo (30 s) depois disso.
- **Fundo genérico (`loop-<hash>`):** só vale se a primeira linha `spec:` do log dele for a spec válida atual da folha.
- **Spec válida:** a de `tasks/` (fora de `parked/`), com cabeçalho legível e status que não seja `parked`,
  `superseded` nem `cancelled`. Sem ela, silêncio com o motivo: nunca sai comando com lacuna para preencher.
- **O aviso:** uma ordem por verde, com a folha, o resultado, o que roda agora e o `folha.py aceite`. Antes de enviar,
  relê os impedimentos e o destino (mesmo supervisor; com despacho, confirmado no Orca). Na dúvida, silêncio.
- **Troca de supervisor:** o atual recebe a folha deixada pelo anterior só se o anterior não teve outra tarefa.

## Registro das decisões

`decisoes.jsonl`, na pasta do Vigia: uma linha por ocorrência (tarefa, despacho, folha, tentativa, etapa, ocorrência),
**inclusive o silêncio, com o motivo**. Repetir o ciclo ou reiniciar não duplica. Traz a decisão (`ordem` ou
`silencio`), evidência sem texto livre nem comando, destino, `exibido`, `ato`, `avancou`, versão e custo. Cada um tem a
sua prova: `exibido` é só o renderizador ter mostrado a ordem (o bloco ORDEM DO VIGIA do `folha.py`, anotado em
`exibicoes.jsonl` e juntado no ciclo seguinte); `ato` é o efeito dito na resposta; `avancou` é commit novo, ou aceite
iniciado. Exibido não quer dizer que alguém executou nem que a tarefa andou.

```bash
grep '"tarefa": 416' ~/.local/state/fabrica/vigia/decisoes.jsonl   # o que o Vigia decidiu sobre a tarefa, e por quê
```

## A ordem: um aviso, o comando e o fim

- **R-6, um aviso por ordem.** A ordem sem resposta avisa a conversa dona uma vez; trecho novo não avisa de novo. O texto
  termina com o comando de resposta (`folha.py ordem --efeito ajudou|nada|atrapalhou [--causa <código>|necessaria]`).
- **R-7, ordem que ninguém pode responder fecha sozinha:** a tarefa passou para outra conversa (e a velha não tem outra
  tarefa), ou a ordem tem 30 min e a conversa terminou (sem processo e sem escrita há 30 min). Vai para
  `ordens/fechadas/`, entra no histórico como `fechada` e o placar a conta como sem resposta. Nada é apagado.

## Caso, causa e proposta de lição

Cada etapa cobrada vira um **caso** em `casos.jsonl` (na pasta do Vigia), com o tipo, o tempo, a mediana, o p90, o p99,
o que rodava e os testes. Quem responde a ordem diz por que demorou:

```bash
python3 bin/folha.py ordem "<o que fez>" --causa <código>   # as causas do medidor (testes, escopo, codigo…) ou necessaria
```

- Com caso aberto, `--causa` é obrigatória; `necessaria` quer dizer que o tempo era preciso.
- A mesma causa pela **2ª vez** grava `propostas/<causa>.md` na pasta do Vigia, com o texto da lição e da skill, e o
  `folha.py ordem` imprime o caminho. O Vigia não escreve no repositório: o SUPERVISOR aplica por pull request (lição em
  `factory-licoes` e a skill), sem esperar o ok do dono quando não há risco, e apaga a proposta.

## Como ler o placar

```bash
python3 bin/ordens.py placar          # por dia e tipo: ordens, ajudou, nada, atrapalhou, sem resposta, tokens, custo
python3 bin/ordens.py placar --json   # o mesmo, uma linha por dia e tipo, para conferir
```

- `ordens` alto e `ajudou` baixo no mesmo tipo: falta lição ou o previsto está errado. Corrija a causa; não cale o tipo.
- `sem resposta` alto: ordens que ninguém leu. O problema é o aviso, não o sinal.

## De ajuda repetida a lição ou gate

Quando a mesma cobrança ajuda sempre, ou volta sempre pelo mesmo motivo, a regra deve entrar na Factory:

1. **Lição:** bloco novo em `skills/factory-licoes/licoes/`, com linha no índice de `skills/factory-licoes/SKILL.md`.
2. **Gate:** conferência em `bin/` que roda antes do passo e recusa o caso, para o agente nem precisar de ordem.

## Mudar o Vigia

`bin/vigia.py` e `bin/ordens.py` são código da Factory: folha S da `/factory`, com spec assinada e eval. Esta skill é
texto: pull request direto, e a skill muda no mesmo PR da regra. Depois de atualizar `~/fabrica` e `~/fabrica-uso`:
`systemctl --user restart factory-vigia`.
