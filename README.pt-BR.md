<p align="center">
  <img src="docs/img/capa-neon-v1.jpg" alt="O painel numa tela, o trabalho em outra. Ilustração em roxo, rosa e laranja." width="720">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-escuro.svg">
    <img src="docs/img/logo-claro.svg" alt="agent-observatory" width="360">
  </picture>
</p>

<p align="center">
  <a href="README.md"><img src="docs/img/bandeira-en.svg" alt="Bandeira dos Estados Unidos" width="28" height="20"></a> <a href="README.md">English</a>
  &nbsp;&nbsp;
  <img src="docs/img/bandeira-pt.svg" alt="Bandeira do Brasil" width="28" height="20"> <strong>Português</strong>
  &nbsp;&nbsp;
  <a href="README.es.md"><img src="docs/img/bandeira-es.svg" alt="Bandeira da Espanha" width="28" height="20"></a> <a href="README.es.md">Español</a>
</p>

## Palavras do Primeiro Autor

Oi, comunidade! Sou o Léo, primeiro autor deste projeto.
Juntei aqui experiência própria, alguns livros e muito teste, para muita coisa rodar sozinha.
Nada é engessado: se uma regra gasta tempo ou tokens à toa no seu caso, mude a regra.
Todo teste precisa de um porquê, e o que se aprende numa tarefa poupa a próxima parecida.
**Factory Engineering** é um novo paradigma, como o computador foi para a máquina de escrever, e a ideia é ajudar você a entrar nele.
Pegue o repositório, jogue suas specs, veja-as virarem execuções e cards, e contribua.
No notebook da empresa, ligue no Orca a sua licença oficial do Claude Code: o agent-observatory lê a telemetria localmente, e o que vai ao modelo segue as regras da sua empresa.

### Advertências

1. **Este repositório vicia.** Os notebooks passam a ficar ligados 24 horas por dia, por vários dias seguidos. No máximo, às vezes é preciso reiniciar, porque a memória acaba.
2. **Tenha responsabilidade com os DADOS que você gera e coloca em trânsito.** Você não pode usar a sua conta pessoal da Anthropic na sua empresa nem no seu cliente. Pode usar a conta corporativa, no notebook da empresa ou do cliente.

**Governança de IA** é muito importante. Este repositório é poderoso, e quem o usa deve cuidar de tudo o que está acontecendo, nem que seja de forma macro (Dark Factory). Se você gastar 15 mil euros da empresa em um dia, a culpa é sua. A ideia disso tudo é exatamente o contrário: que a gente fique foda e deixe o trabalho cada vez mais eficiente e barato.

Para fechar: a segurança dos dados importa, e por isso eu gosto do modelo 100% local. Você pode mandar os logs para um storage? Pode. Mas precisa? Será que precisa? Os logs permitem a auditoria total do seu trabalho, se for necessário ou útil.

**Sejam responsáveis com este repositório e com o uso da IA, especialmente no mundo corporativo.**

## Resumão: 21 lições para o século 21

Um dos livros por trás dessa conversa é *21 Lessons for the 21st Century*, de **Yuval Noah Harari** (2018). A tese: a tecnologia da informação e a biotecnologia chegaram juntas e mexem com o trabalho, a liberdade e a igualdade, mais rápido do que a política consegue acompanhar.

**Quem constrói também responde.** O recado para nós, que fazemos engenharia, é direto:

> "Filósofos são pessoas muito pacientes, mas engenheiros são bem menos pacientes, e investidores são os menos pacientes de todos." (Harari, 2018, p. xiv)

> "As revoluções na biotecnologia e na tecnologia da informação são feitas por engenheiros, empreendedores e cientistas que mal têm consciência das implicações políticas de suas decisões, e que certamente não representam ninguém." (Harari, 2018, p. 7)

**O emprego está em jogo, mas o futuro não está escrito.** Harari faz o alerta e, no mesmo livro, admite a dúvida:

> "A revolução tecnológica pode em breve empurrar bilhões de humanos para fora do mercado de trabalho e criar uma nova e enorme classe inútil, levando a convulsões sociais e políticas com as quais nenhuma ideologia existente sabe lidar." (Harari, 2018, p. 18)

> "Não temos ideia de como será o mercado de trabalho em 2050." (Harari, 2018, p. 19)

> "Obviamente, a maior parte disso é só especulação." (Harari, 2018, p. 32)

**Pessoas com IA, e pessoas antes de empregos.** Um dos caminhos possíveis é a parceria, e o que se protege é gente:

> "Se for assim, o mercado de trabalho de 2050 pode muito bem ser caracterizado pela cooperação entre humanos e IA, e não pela competição." (Harari, 2018, p. 29)

> "Esses modelos devem ser guiados pelo princípio de proteger os humanos, e não os empregos." (Harari, 2018, p. 37)

**O perigo está em quem manda na máquina.** É por isso que existe governança:

> "O verdadeiro problema dos robôs não é a inteligência artificial deles, mas a estupidez e a crueldade naturais de seus senhores humanos." (Harari, 2018, p. 62)

> "[...] para cada dólar e cada minuto que investimos em melhorar a inteligência artificial, seria sensato investir um dólar e um minuto em fazer avançar a consciência humana." (Harari, 2018, pp. 70–71)

**Os dados são o novo poder.** Mais um motivo para gostar do que roda localmente:

> "Se quisermos evitar a concentração de toda a riqueza e de todo o poder nas mãos de uma pequena elite, a chave é regulamentar a propriedade dos dados." (Harari, 2018, p. 77)

> "Se você recebe as suas notícias de graça, é bem possível que o produto seja você." (Harari, 2018, p. 243)

**Reinvente-se, com clareza.** A habilidade que não sai de moda é aprender de novo:

> "Para acompanhar o mundo de 2050, você vai precisar não apenas inventar novas ideias e produtos: vai precisar, acima de tudo, reinventar a si mesmo, de novo e de novo." (Harari, 2018, p. 262)

> "Em um mundo inundado de informações irrelevantes, clareza é poder." (Harari, 2018, p. ix)

**Referência:** HARARI, Yuval Noah. *21 Lessons for the 21st Century*. Londres: Jonathan Cape, 2018. E-book: Vintage, ISBN 978-1-4735-5471-9. As páginas são as da edição impressa em inglês, marcadas no e-book. Citações em tradução nossa. No Brasil, o livro saiu como *21 lições para o século 21*.

<p align="center">
  <a href="#como-rodar">🚀 Rodar no seu computador</a><br>
  <a href="#conhecer-as-telas">🔍 Conhecer as telas</a><br>
  <a href="#roteiro">🧭 Roteiro</a><br>
  <a href="#perguntas">❓ Perguntas</a>
</p>

## Primeiros passos

Todo projeto novo deve criar uma Factory nova. Para cada projeto novo, sempre use `/factory` (Claude) ou `$factory` (Codex); a ideia é cada Factory ter o seu próprio repositório Git.

Regras:

- Todo SUPERVISOR e todo WORKER é chamado com um agente especialista catalogado no repositório.
- Não invente agentes para uma tarefa. Sem um especialista adequado, fale com a pessoa responsável pelo projeto para criarem um novo.
- Nunca inicie um WORKER sozinho, sem SUPERVISOR.
- O SUPERVISOR chama obrigatoriamente ao menos um WORKER em no máximo 90 segundos; pode chamar mais e paralelizar o trabalho, se considerar adequado.

## O que é

O **agent-observatory** é uma plataforma local de **Agentic Factory Engineering**. Não são software factories "normais" ou "antigas": é outro conceito.

O **Factory Engineer** trabalha com diversas factories, para diferentes projetos, e ativa engenharia agêntica arquitetural para administrar uma **swarm de agentes** em tempo real, com custos estimados e/ou controlados nos centavos.

O fluxo de uma factory faz a ingestão das specs, transforma-as em tarefas de menor complexidade, executa-as, testa-as, encontra erros e busca soluções que viram lições para loops futuros, quase automaticamente.

Quando o humano controla o fluxo em todas as etapas, é como se todas as **lâmpadas** estivessem ligadas. Imagine agora esse fluxo com você se retirando dele, deixando decisões mais automáticas, como se fosse apagando as luzes, para só participar do mais essencial até uma entrega: o famoso **HITL** (human in the loop, a pessoa no circuito). A isso se chama uma **Dark Factory**.

No mesmo lugar, você instala a Factory, acompanha cada tarefa ao vivo e vê quanto tempo levou, quanto custaria em dólar e o que se aprendeu. Funciona com **Claude Code** e **Codex**. É um caminho para a **AI-Native Engineering**: os agentes fazem parte do processo desde o começo, e as pessoas decidem o que construir e aprovam o que tem risco.

## Projeto e participação humana

Este é um protótipo inicial, com a ideia de se tornar código aberto e ajudar a comunidade a avançar na engenharia de IA. Ele é especializado em banco de dados local. O suporte a bancos na nuvem é um próximo passo natural para sugestões, levando a latência em conta. A Dark Factory é uma direção, não o estado atual: hoje a Factory não roda inteiramente sozinha, e uma pessoa ajusta a tarefa, a spec e o modelo ao longo do caminho e revisa o trabalho.

O aprendizado por trás deste projeto aproveita lições dos professores Luan Moreno e Rafael Rodrigues, da [Engenharia de Dados Academy](https://meuscursos.engenhariadedadosacademy.com.br/). Este crédito não significa que eles revisaram ou aprovaram o projeto.

![Cada coluna é um estado da tarefa. Toque na imagem para ampliar.](docs/img/quadro-pt.png)

_Cada coluna é um estado da tarefa. Toque na imagem para ampliar._

## O que precisa ter

- 🔀 **Git** (para baixar o projeto): `git --version`
- 🟢 **Node.js 22.13 ou mais novo** (para rodar o painel; o banco usa `node:sqlite`, que vem dentro do Node): `node --version`
- 💾 **SQLite** (onde ficam os registros, em `data/obs.db`): vem dentro do Node 22.13 ou mais novo. Não há outra opção de banco.
- 📦 **npm** (para instalar as dependências; vem com o Node): `npm --version`
- 🤖 **Claude Code ou Codex** (são as fontes; sem as sessões deles, o painel abre vazio): `claude --version` ou `codex --version`
- 🎛️ **Orca** (opcional; tarefas, quadro e ligações entre agentes): `orca --help`
- 🐍 **python3** (opcional; só para a conferência dos números e os testes): `python3 --version`

## Como rodar

São seis passos. Rode um comando por vez.

> [!WARNING]
> **Sistemas:** foi usado em Linux (WSL2). Os comandos do `package.json` usam a sintaxe de shell do Linux e do macOS. O macOS não foi testado. No Windows, use o WSL; o terminal comum do Windows não entende esses comandos.

### 1. Baixar 📦

```bash
git clone https://github.com/leonardochalhoub/agent-observatory.git
```

**✅ O que deve aparecer**

```text
Cloning into 'agent-observatory'...
```

No fim, o terminal volta ao normal e existe a pasta `agent-observatory`.

**🛠️ Se não aparecer**

- `git: command not found`: instale o Git.
- `already exists and is not an empty directory`: você já baixou. Entre na pasta ou escolha outro lugar.
- `Repository not found`: a sua conta não tem acesso ao repositório. Peça a quem o mantém que libere o acesso, e rode de novo.

### 2. Instalar 🔧

```bash
cd agent-observatory
npm ci
npm run preparar
```

Depois do `npm ci`, rode `npm run preparar`: ele confere o ambiente e diz o que falta.

**✅ O que deve aparecer**

Uma linha que começa com `added` e diz quantos pacotes entraram. O número muda de uma versão para outra.

**🛠️ Se não aparecer**

- `npm: command not found`: instale o Node.js.
- Erro de rede: confira a internet e rode de novo.
- Aviso `EBADENGINE` ou erro de versão: atualize o Node para 22.13 ou mais novo.

### 3. Escolher onde gravar 💾

Os registros ficam num banco **SQLite** local, neste computador, no arquivo `data/obs.db`. É a única opção. O SQLite vem dentro do Node, então instalar o SQLite é ter o **Node 22.13 ou mais novo**. O comando abaixo pede a sua confirmação antes de ler as fontes.

```bash
npm run onboarding
```

O comando faz esta pergunta. Ela fica em português de propósito: o comando mostra as mesmas mensagens em qualquer README.

```text
Os registros do painel ficam num banco SQLite local, neste computador, em data/obs.db (recomendado; é a única opção). Confirma? [s/N]
```

Responda `s` (sim). O comando grava, lê de volta e diz `Pronto`.

**✅ O que deve aparecer**

Na primeira vez, o comando termina com `Pronto`. Se já há banco, ele diz `Já há registros` e não muda nada.

Se você já tem `data/obs.db`, o comando segue sem perguntar. Se você usa a variável `OBS_DB`, `ingest`, `start` e `dev` seguem sem pedir este passo. Nada é apagado, movido ou sobrescrito. `OBS_DB` troca o lugar onde o arquivo fica.

**🛠️ Se não aparecer**

- Node mais antigo que 22.13: instale um Node 22 com `nvm install 22 && nvm use 22`, ou pelo https://nodejs.org. Depois rode `npm ci` e este passo de novo. O comando não instala nada sozinho.

### 4. Ler as fontes 📥

```bash
npm run ingest
```

**✅ O que deve aparecer**

Antes da linha do resultado saem duas linhas que começam com `>`: é o npm repetindo o comando.

Saída real com pastas que ainda não têm nada:

```text
arquivos: 0; linhas lidas: 0; registros novos: 0; ignoradas: 0
```

Saída real com as sessões inventadas que vêm com os testes:

```text
arquivos: 49; linhas lidas: 214; registros novos: 219; ignoradas: 2
```

Os seus números serão outros. `ignoradas` são linhas que o painel não entendeu; a aba Ingestão diz quais. Rodar de novo lê só o que é novo.

**🛠️ Se não aparecer**

| Mensagem | Causa e conserto |
|---|---|
| `ENOENT: no such file or directory, open '...'` | O arquivo de configuração não foi achado. Rode dentro da pasta do projeto ou confira o `OBS_CONFIG` |
| `Expected double-quoted property name in JSON at position ...` | O JSON está com erro, em geral uma vírgula sobrando. Corrija |
| `configuração inválida em ...: factory_repos` | O campo citado no fim está com o tipo errado. Veja a seção Usar outras pastas |
| `No such built-in module: node:sqlite` | O Node é antigo. Atualize |
| Tudo zero | As pastas não têm sessões ou o caminho está errado. Confira `claude_projects` e `codex_roots` na seção Usar outras pastas |
| `Falta escolher onde gravar os registros` | Ainda não há banco escolhido: `ingest`, `start` e `dev` param. Rode `npm run onboarding` (passo 3), responda `s` e tente de novo |

💡 **Quer ver o painel cheio sem usar os seus dados?** Gere as sessões inventadas numa pasta nova e leia só elas. No passo 5, repita `OBS_CONFIG`, `OBS_DB` e `OBS_AGILE` na frente do comando.

```bash
npx tsx tests/fixtures/make.ts /tmp/loja-aurora
OBS_CONFIG=/tmp/loja-aurora/observatory.json OBS_DB=/tmp/loja-aurora/obs.db OBS_AGILE=/tmp/loja-aurora/agile npm run ingest
```

### 5. Compilar 🧱

```bash
npm run build
```

**✅ O que deve aparecer**

Entre outras linhas:

```text
▲ Next.js 16.5.1 (Turbopack)
  Creating an optimized production build ...
✓ Compiled successfully in 10.4s
```

O tempo muda. Avisos no meio (`warnings`, `deprecated`, `agentUpgrade`) são esperados e podem ser muitos. O que vale é `Compiled successfully` e a lista de páginas no fim.

**🛠️ Se não aparecer**

- `next: not found`: volte ao passo 2.
- Erro de memória ou processo encerrado: feche outros programas pesados e rode de novo.

### 6. Abrir 🚀

```bash
npm run start
```

**✅ O que deve aparecer**

```text
▲ Next.js 16.5.1
- Local:         http://127.0.0.1:4317
- Network:       http://127.0.0.1:4317
✓ Ready in 569ms
```

O tempo muda. Deixe o terminal aberto e abra `http://127.0.0.1:4317` no navegador. Enquanto o servidor está no ar, ele continua lendo as fontes sozinho.

A linha `Network` é o mesmo endereço, só deste computador. O painel abre na semana atual. Se vier zerado, as suas sessões são de antes: clique em **Mês** ou **6 meses**.

**🛠️ Se não aparecer**

| O que aconteceu | Causa e conserto |
|---|---|
| `Could not find a production build` | Falta o passo 4 |
| `Error: listen EADDRINUSE: address already in use 127.0.0.1:4317` | A porta está ocupada. Use outra (abaixo) |
| A página mostra `acesso recusado` | Use exatamente `127.0.0.1` ou `localhost`, com a porta certa |

### Mudar de porta e parar 🔌

```bash
PORT=4318 npm run start
```

Depois abra `http://127.0.0.1:4318`. Para parar, volte ao terminal do servidor e aperte `Ctrl+C`.

Para desenvolver sem compilar, existe `npm run dev`, no mesmo endereço.

## Usar outras pastas 📁

Nada disso é preciso para começar: o painel já procura nas pastas padrão do Claude Code e do Codex. Quando quiser outras pastas, abra o arquivo `config/observatory.json` no seu editor e troque o valor do campo. Para não mexer no arquivo do projeto, faça uma cópia e aponte para ela com `OBS_CONFIG=caminho/do/arquivo.json` na frente dos comandos.

Todos os campos aceitos (o `~` quer dizer a sua pasta pessoal):

- `claude_projects`: sessões do Claude Code. Padrão: `~/.claude/projects`. Se não existir: nada é lido, sem erro.
- `codex_roots`: lista de pastas de sessões do Codex. Padrão: `~/.codex/sessions` e `~/.codex/archived_sessions`. Se não existir: nada é lido, sem erro.
- `factory_repos`: lista de repositórios com registros de uma factory (`factory/`, `cvg/`, `docs/adr/`). Aceita `[]`. Padrão: `[]`, nenhuma pasta. Se não existir: a pasta é ignorada, sem erro.
- `orca_bin`: comando do Orca. `null` desliga. Padrão: `orca`. Se não existir: a leitura segue, e a aba Ingestão diz que o Orca é opcional e não foi encontrado.
- `orca_dados`: pasta de dados do Orca, usada só para perceber mudanças. `null` desliga. Padrão: `~/.orca`. Se não existir: sem aviso de mudança, o Orca é relido a cada 10 segundos.
- `nascimentos`: arquivo que diz qual agente criou qual. `null` desliga. Padrão: `~/.local/state/fabrica/nascimentos.jsonl`. Se não existir: segue sem ele.
- `codex_state`: arquivo de estado do Codex, usado só por `npm run reconcile`. Padrão: desligado (`null`). Se não existir: essa comparação não é feita.
- `default_project_filter`: é lido e validado, mas **hoje nada no painel usa**. Aceita `[]`. Padrão: `[]`.
- `port`: é validado, mas **não muda a porta**. Para isso use `PORT`. Padrão: `4317`.
- `timezone`: fuso das datas. Só aceita `America/Sao_Paulo`. Padrão: `America/Sao_Paulo`. Outro valor dá erro.
- `max_body_bytes`: tamanho máximo do texto guardado em cada registro. Padrão: `32768`.
- `billing_override`: diz se um projeto é pago por uso (`"api"`) ou por assinatura (`"subscription"`). Ex.: `{ "loja-aurora": "api" }`. Padrão: `{}`. Se não existir: projeto desconhecido não muda nada.

Mesmo com `factory_repos` vazio, o painel procura `factory/runs.jsonl` nos repositórios onde você usou o Claude Code e, com o Orca ligado, nos repositórios dele.

## Declarar as suas factories 🏭

A aba Factories lê um arquivo `factories.yaml`. Por padrão ele fica em `~/fabrica/factories.yaml`; a variável `OBS_FACTORIES` aponta para outro lugar. Exemplo de uma loja inventada:

```yaml
- id: loja-aurora
  nome: Loja Aurora
  resumo: Site e estoque da loja.
  repos:
    - loja-aurora-site
    - loja-aurora-estoque
```

```bash
OBS_FACTORIES=~/factories.yaml npm run start
```

- `id`: letras minúsculas, números e hífen. `nome` e `repos` são obrigatórios. `resumo` é opcional.
- `repos` leva o **nome** do repositório (o da pasta), não o caminho. Um repositório só pode ser de uma factory.
- Sem o arquivo, a tela avisa `Não encontrei o arquivo factories.yaml.`; as factories encontradas no disco aparecem mesmo assim, e o resto fica em "Sem factory".
- Acima dos cartões, o fluxo da Factory mostra o que há em cada etapa agora; o clique na etapa abre a lista dela. Etapa sem fonte diz "sem dado".
- O fluxo se atualiza sozinho a cada 5 s: cada tarefa viva brilha na etapa ou na seta onde está, a lição corre na seta de volta, e passar o mouse (ou tocar) numa etapa ou seta com atividade abre o cartão das tarefas ali. As passagens vêm de `~/.local/state/fabrica/passagens.jsonl`, que a Factory grava; sem esse registro, o lugar de uma tarefa aberta antes dele é deduzido, e o cartão diz isso.

A aba Factories também encontra sozinha as factories do disco. Ela varre a sua pasta pessoal até 3 níveis. `OBS_FACTORY_ROOTS` lista as pastas a varrer no lugar, separadas por `:`; vazia desliga a varredura. Pastas ocultas, `node_modules` e links simbólicos ficam de fora. Um projeto com `factory/factory.yaml` ou `factory/runs.jsonl` aparece sozinho, e o `factory.yaml` pode dizer `id`, `nome` e `resumo`:

```yaml
id: loja-aurora
nome: Loja Aurora
resumo: Site e estoque da loja.
```

- Sem `factory.yaml`, ou sem `id` válido nele, o nome da pasta dá o `id` (minúsculas, sem acento, outros caracteres viram traço). A tela avisa quando o `factory.yaml` não tem `id` válido.
- Worktree não conta: vale o repositório principal. Cópia com o mesmo commit raiz e sem `factory.yaml` entra na factory que já tem esse commit. Duas pastas com `factory.yaml` próprio e `id` diferente são duas factories.
- Pasta sem git, ou sem commit, só conta com `factory.yaml`.
- A lista central vence em `id` e `nome`.
- Projeto achado só pela varredura aparece, mas sem execuções: o `factory/runs.jsonl` continua sendo lido só de `factory_repos`, dos repositórios do Orca e dos repositórios das sessões do Claude Code.

## Vagas da fila 🎟️

O Quadro Kanban diz quantas vagas da fila estão ocupadas e, para cada vaga livre, desde quando e por quê. O motivo vem do registro em texto gravado pelo programa que toca a fila (não faz parte deste projeto); o painel só lê.

- `OBS_FILA`: caminho do registro da fila. Padrão: `~/.local/state/professor/log/vaga-cheia.log`. Sem o arquivo, o motivo aparece como não registrado.
- `OBS_VAGAS`: número de vagas, um inteiro maior que zero. Padrão: `7`.

## Privacidade 🔒

- 👀 **Só leitura.** Os arquivos das fontes são abertos para ler, nunca para alterar.
- 🏠 **Só no seu computador.** O servidor escuta em `127.0.0.1`.
- 🙅 **Sem conta e sem telemetria.** Os comandos também desligam a telemetria do Next.js.
- 💾 **O que fica gravado:** o banco `data/obs.db` (mude com `OBS_DB`), legível só pelo seu usuário. Ele guarda trechos das conversas e das ferramentas, além de caminhos de pastas. O `npm run reconcile` grava `data/reconcile.json`. `esperas.jsonl`, na pasta de `OBS_AGILE`, guarda por que cada tarefa encerrada levou o tempo que levou (só números, horas e listas fechadas); `OBS_GRAVAR_ESPERAS=0` desliga. `OBS_ESPERAS_CARGA` define a carga da máquina a partir da qual as tarefas antigas esperam para ser analisadas (padrão `8`).
- 🧽 **Limpeza antes de gravar:** chaves e tokens conhecidos, senhas em URL ou em campos `password`, chaves privadas, CPF e número de cartão são trocados por `[REDIGIDO:...]`.

A limpeza segue padrões e **não é garantia**. Um segredo em outro formato, um nome ou um e-mail podem passar. Trate a pasta `data/` como sensível: não envie nem versione.

### Antes de qualquer deploy

⚠️ **Não publique como está.** Não há autenticação: quem alcançar a porta lê tudo o que o painel mostra. Escutar em `127.0.0.1` e conferir `Host` e `Origin` não identifica quem está do outro lado. Publicar exige, no mínimo, autenticação, conexão cifrada e uma revisão do que os dados expõem.

## Testes 🧪

| Comando | O que prova | O que precisa |
|---|---|---|
| `npm run typecheck` | Os tipos batem | `npm ci` |
| `npm test` | Contas, leitura e servidor | `npm ci`; parte usa `python3` |
| `npm run e2e` | As telas num navegador de verdade | `npm run build` e o navegador do Playwright |
| `npm run reconcile` | Compara o banco com um segundo leitor independente | `npm run ingest` antes e `python3` |

Para instalar o navegador, uma vez só:

```bash
npx playwright install chromium
```

Se ele não abrir por falta de biblioteca do sistema (como `libasound.so.2`), rode `npx playwright install-deps chromium`.

Saída real do `npm run reconcile` com as sessões inventadas:

```text
sessões: 43; divergências: 0; externas: 1 de 2; parciais ou sem dado: 0; relatório: /tmp/.../rep.json
```

Sem divergência entre os dois leitores, o comando termina bem. Isso não confirma os valores em dólar. `externas` são comparações com outros registros, que só vão para o relatório.

## Conhecer as telas

### O que cada aba responde

- 📊 **Dashboard**: o que está acontecendo agora e como foi o período? Traz o **Quadro Kanban**, com uma coluna para cada estado da tarefa.
- 🧭 **Agile**: como andam os épicos, as histórias e as sprints?
  - A aba abre nos **Épicos**. Um botão troca de visão: **Épicos**, **Quadro**, **Backlog**, **Linha do tempo**, **Relatórios**, **Como trabalhamos**, **Agenda** e **Pessoas**.
  - **Pessoas** guarda quem faz o trabalho (nome, papel e contato opcional) só no seu computador. A história aberta ao lado aceita **subtarefas** com nome, prazo, pontos, situação e pessoa; os pontos delas não somam na história nem no épico.
- 🏭 **Factories**: quanto cada equipe de agentes trabalhou e gastou?
- 📋 **Tarefas**: o que foi pedido, em que estado está e o que espera por mim?
- 🚀 **Execuções**: quais agentes rodaram e quem chamou quem?
- 🧵 **Traces**: o que o agente fez, passo a passo?
- 💰 **FinOps**: quanto valeria esse uso, por modelo e por projeto?
- 🪙 **Tokenomics**: quantas horas de uma pessoa valem as horas da sua equipe de agentes, e quanto ela gasta em tokens?

No botão de três pontos, no fim da barra, ficam as páginas que não cabem nela:

- ⏰ **Desempenho**: cada tarefa levou o tempo previsto? Se passou, onde e por quê?
- 📥 **Ingestão**: os arquivos foram lidos? O que ficou de fora?
- 👥 **Agentes**: quem são, quanto trabalham e quanto custam?
- 🤖 **Bots**: quais bots usamos, onde, como e quanto custam?
- 🧩 **Tipos de Tarefas**: quanto leva, custa e testa cada tipo de tarefa e de etapa, e o que fica fora do normal?
- 🔗 **Linhagem**: de onde vem cada tabela e coluna, e como se ligam.
- 👁️ **Vigia**: o que o Vigia fez, analisou e propôs no período, com as ordens observadas, o custo das chamadas e as propostas.
- 🧪 **Teste Simples**: faça uma pergunta pelo fluxo atual da Factory e veja a resposta e os tempos.
- 🎓 **Factory School**: a aula de como um pedido vira uma entrega e uma lição para a próxima tarefa.

No Teste Simples, o modo **Giro completo** (o outro é **Pergunta**, o padrão) leva uma palavra de 1 a 40 caracteres, sem espaço, por nove etapas registradas: pedido, spec, aprovação automática, plano, implementação, verificação, evidência, PR simulado e release simulado. Nada é aberto nem publicado. Dois agentes `claude-haiku-5-5` rodam sem ferramentas; tempo, tokens, chamadas e custo são medidos, e o que não tem registro aparece como "sem registro". No fim sai um HTML. O histórico fica fora do repositório, em `~/.local/state/agent-observatory/giro.jsonl`.

### Dentro de uma tarefa e de um trace

**Uma tarefa** abre com três abas: **Arquitetura** (cada agente num cartão, e as linhas mostram quem chamou quem), **Spec** e **Conversa**. No alto, fica o que está acontecendo agora.

![Cada cartão é um agente, com modelo, estado e valor; as linhas mostram quem chamou quem. Toque para ampliar.](docs/img/arquitetura-pt.png)

_Cada cartão é um agente, com modelo, estado e valor; as linhas mostram quem chamou quem. Toque para ampliar._

**Comentar numa tarefa.** Embaixo da lista, na **Conversa**, o campo **Seu comentário** guarda a sua nota no painel, e ela continua lá depois de recarregar. Com **Avisar o bot** marcada (vem marcada), o painel também manda a nota ao bot responsável pela tarefa, pelo Orca. Desmarque a caixa para que aquele comentário não avise o bot. Para desligar de vez, troque `avisar_bot` por `false` em `config/observatory.json`. O painel avisa no máximo 10 vezes por hora; passou disso, o comentário fica guardado e a tela diz que não foi avisado.

**Rascunho do supervisor.** `npm run rascunho -- <número da tarefa> <arquivo | ->` guarda um rascunho do supervisor na tarefa. O texto vem de um arquivo ou da entrada padrão, nunca de argumento. O rascunho tem até 600 letras e precisa de pelo menos um link `[nome](endereço)`; só passam `http`, `https` ou caminho deste painel (o resto, como `javascript:`, é recusado; na tela, um link que não passa sai como texto). O rascunho espera na **Conversa**, marcado **Esperando seu ok**, com os botões **Publicar** e **Não publicar**. **Publicar** põe o texto na conversa como fala do supervisor e avisa o bot responsável com uma mensagem fixa e curta, sem o texto do rascunho; vale o limite de 10 avisos por hora. **Não publicar** deixa o rascunho em espera e não avisa ninguém. Nada vai ao Orca sem o seu Publicar.

**Um trace** mostra o pedido e a resposta à vista. O resto fica atrás de botões, como **Mais detalhes**, e o trace inteiro sai em **Baixar JSON**.

![Cada linha é um passo do trace. Toque na imagem para ampliar.](docs/img/trace-pt.png)

_Cada linha é um passo do trace. Toque na imagem para ampliar._

### Agile, FinOps e Tokenomics

![A aba Agile abre na árvore de épicos. Toque na imagem para ampliar.](docs/img/agile-pt.png)

_A aba Agile abre na árvore de épicos. Toque na imagem para ampliar._

![Em cima, o valor do período; embaixo, o dia a dia. Toque para ampliar.](docs/img/finops-pt.png)

_Em cima, o valor do período; embaixo, o dia a dia. Toque para ampliar._

O FinOps mostra o valor estimado do período, quanto veio da assinatura e quanto foi pago por uso, e o dia a dia. Mais abaixo, na mesma tela, vem a divisão por modelo e por projeto. O botão **Baixar PDF** imprime essa tela como o Relatório de FinOps, em retrato ou paisagem.

No FinOps (cartão Últimas operações) e na aba Traces, o botão **Baixar CSV** baixa todas as linhas do filtro escolhido, só com os dados, sem título, pedido nem resposta.

### Palavras que aparecem aqui

| Palavra | O que quer dizer |
|---|---|
| **Agente** | Um programa com modelo de IA que faz um trabalho para você |
| **Sessão** | Uma conversa de um agente, do começo ao fim |
| **Factory** | Uma equipe de agentes que trabalha nos mesmos repositórios |
| **Épico** | Um grupo de histórias de trabalho, que aparece na aba Agile |
| **Sprint** | Um ciclo de trabalho da aba Agile, com começo, fim e revisão |
| **Trace** | O registro, passo a passo, do que o agente fez |
| **Token** | O pedaço de texto que o modelo lê ou escreve, e que serve de medida de uso |
| **Ingestão** | A leitura dos arquivos das sessões para o banco do painel |
| **Equivalente em API** | Quanto o uso custaria se fosse pago pela API. É estimativa |
| **Orca** | Programa à parte que organiza tarefas e agentes. É opcional |
| **SUPERVISOR, WORKER, JUIZ** | Quem decide, quem faz e quem avalia |

A aba Ingestão mostra os arquivos lidos e as linhas que ficaram de fora. O aviso do Dashboard conta só arquivos que não puderam ser lidos ou com registro de uso inválido; linhas ignoradas não entram.

Tarefas e Quadro dependem do Orca. Sem ele, essas áreas ficam sem tarefas.

O painel troca de idioma no alto da tela (português, español, English) e, na primeira visita, escolhe pelo país do fuso do computador onde ele roda. As telas seguem o idioma escolhido. As mensagens do terminal saem em português.

## De onde vem cada número 📊

| Número | Fonte | Conta |
|---|---|---|
| **Equivalente em API** | Tokens das sessões e `config/prices.json` | Tokens de cada tipo vezes o preço do modelo na data da chamada, somado |
| **Tarefas concluídas** | Orca | Tarefas na coluna "Concluída" no período |
| **Agentes** | Sessões lidas | Quantos trabalharam no período; cada sessão conta uma vez |
| **Tempo dos agentes** | Hora de começo e de fim das sessões | Trabalho dos agentes das factories e de Sem factory, somado. Quem rodou junto conta separado. O que sobra do total é o **tempo só aberto**, que não custa |
| **Aceitas na 1ª tentativa** | `factory/runs.jsonl` | Etapas aceitas de primeira sobre o total de etapas do período |
| **Pela assinatura / Pago por uso** | O que a sessão registra, ou `billing_override` | Divide o equivalente pela forma de pagamento |
| **Tempo real** | Sessões dos agentes e histórico do item no Orca | Do começo até a conclusão, sem contar a espera pela pessoa responsável pelo projeto |
| **Previsto, causas e lições** | `~/.local/share/factory/desempenho.jsonl` (a variável `FABRICA_DESEMPENHO_DIR` aponta para outra pasta) | Tempo previsto, causas anotadas e lições do registro local da Factory |
| **Ingestão** | O próprio leitor | Arquivos, linhas lidas e linhas ignoradas |

**Sem esse registro, a aba Desempenho diz: "Não há registro de estimativas neste computador."** O que não foi registrado aparece como "não registrado", nunca como zero.

**O dólar é uma estimativa.** Ele responde "quanto custaria se fosse pago pela API, pelos preços da tabela". Não é cobrança nem fatura, e pode ser bem diferente do que você paga numa assinatura.

Quando falta algo, o painel diz, em vez de mostrar zero. Esses textos saem no idioma que você escolheu:

- `custo não calculado` ou `não calculado`: falta o preço do modelo ou a contagem de tokens. Para um modelo novo, acrescente a linha em `config/prices.json`.
- `parcial (N sem dado)`: a soma deixou N chamadas de fora.
- `sem dado`: a fonte não registrou.

## Como funciona por dentro 🧩

```mermaid
flowchart TB
  F["Fontes<br>Claude Code, Codex,<br>factory, Orca"] --> L["Leitura<br>e limpeza"]
  L --> B[("Banco local<br>data/obs.db")]
  B --> S["Servidor<br>127.0.0.1"]
  S --> T["Telas<br>no navegador"]
```

| Pasta | O que tem |
|---|---|
| `config/` | Sua configuração e a tabela de preços |
| `scripts/` | Os comandos `ingest`, `reconcile`, `horas` e `rascunho` |
| `src/server/` | Leitura das fontes, banco e contas |
| `src/app/` | Páginas e endereços da API |
| `src/components/` | As telas |
| `src/i18n/` | Os textos em outros idiomas |
| `tests/` | Testes |

## Como este painel foi construído 🏗️

Ele foi construído por uma factory de agentes: o SUPERVISOR decide o que fazer. Os WORKERS escrevem o código. Uma conferência automática roda antes de cada mudança entrar.

A factory segue este fluxo:

![Desenho do fluxo: 1. Humano: pedido. 2. Agentes: spec; o gate humano 1 aprova. 3. Agentes: plano, implementação, verificação. 4. Gate: evidência (testes, juiz, risco do PR); o gate humano 2 decide o PR. 5. Release; o que falhou e o que custou volta como ajuste de skill e de pipeline.](docs/img/arquitetura-fluxo-pt.svg)

1. Humano: pedido.
2. Agentes: spec; o gate humano 1 aprova.
3. Agentes: plano, implementação, verificação.
4. Gate: evidência (testes, juiz, risco do PR); o gate humano 2 decide o PR.
5. Release; o que falhou e o que custou volta como ajuste de skill e de pipeline.

_Baseado no material de Luan Moreno._

**<!-- horas -->1.476,05<!-- /horas --> horas** de trabalho dos agentes, até a versão <!-- versao -->0.7.244<!-- /versao --> (<!-- data -->31/12/2026<!-- /data -->).

A conta: soma o trabalho de cada agente desta factory, que é o tempo dos trechos com sinal de uso; uma espera de mais de 10 min sem sinal fica de fora. Agentes que rodaram juntos contam cada um, por isso o total passa das horas do relógio. Quem decide se o agente é desta factory é a mesma regra da aba Factories (a de quem chamou vale primeiro; sem ela, a do repositório). Não são horas de pessoas. Atualiza sozinho a cada versão nova (`npm run horas`).

Histórico de versões: [CHANGELOG.md](CHANGELOG.md).

## Próximas versões 🔭

- 💸 **Custo das conversas entre agentes**: ponto a melhorar em versões futuras.

## Roteiro

### Em andamento

Trabalho aberto; parte está pausada no momento.

- Factory instalável a partir do repositório: provar em um computador limpo, com pull request real, e corrigir os testes que ainda falham
- Quadro Kanban: ajustes nos cartões e na aba Agentes, e cabeçalho compacto nas colunas
- Fluxo da Factory ao vivo, com o movimento de cada tarefa
- Abertura imediata do detalhe de cada tarefa
- Capacidade do quadro e uso da máquina ao vivo
- Visualização de traces e spans
- Horas e custos separados por origem
- Tokenomics mais legível e conferida
- Indicadores com metadados e fontes, e agentes identificados nas listas
- Factory mais barata e com menos erro: recusar cedo o que falharia no fim, SUPERVISOR que só coordena, WORKERS sem fila, especialistas e teto de custo

### Próximos passos

- Reescrever em Rust
- Módulo de RAG
- Banco de dados na nuvem e conexão com plataformas de dados
- Escolha de modelos também entre Codex e Antigravity
- Painel conferido por inteiro em PT-BR, EN-US e ES-ES
- Cobertura integral de testes, documentação das funções e governança das tabelas
- Área Agile: páginas de histórias, indicadores de entrega, papel de Project Manager e visão por épico
- Análise da duração das tarefas, das esperas e das estimativas
- Comparação entre uma equipe e a operação com Factories
- Alertas do Vigia melhores e cartão do JUIZ com o que mudou em cada rodada
- Aula da Factory School e histórico de versões da Factory
- Grafo de conhecimento (Second Brain), o último passo da Factory Engineering: não confundir com os gráficos e animações do painel

## Perguntas

- **O painel abriu zerado. Quebrei algo?** Não. Suas sessões podem ser de antes da semana atual. Clique em **Mês** ou **6 meses**.
- **A compilação mostrou muitos avisos. É normal?** Sim. Avisos como `warnings` e `deprecated` são esperados. O que vale é `Compiled successfully`.
- **Apareceu `EADDRINUSE`, porta ocupada.** Use outra porta: `PORT=4318 npm run start`, e abra `http://127.0.0.1:4318`.
- **Um valor saiu como `custo não calculado`.** Falta o preço daquele modelo. Acrescente a linha em `config/prices.json`.

## Primeira tarefa no ADE

Instale um ADE (Orca no Windows, Super Engineering no Mac ou outro), entre nele com licenças de IA que você já possui e clone este repositório no ADE. Claude Code, Codex e Antigravity foram usados neste projeto; o painel coleta sessões de Claude Code e Codex.

Crie um Bot Líder Técnico de Engenharia de Software e peça que estude o repositório, resuma o potencial e proponha melhorias, por exemplo um módulo RAG. Peça ao bot que confira o suporte a SQLite do Node no projeto e inicie o painel uma vez pelo comando abaixo; SQLite vem integrado ao Node, salvo indicação contrária do projeto. Recomendamos WSL2 com Ubuntu 22.04. Abra localhost:4317 ou a porta escolhida e crie Factories.

```bash
bash factory-toolkit/engines/task-spec/3.8.0/bin/taskspec demo
npm ci
npm run onboarding
npm run dev
```

A pergunta do `npm run onboarding` é sua: responda você mesmo, com `s`. O bot não responde por você.

O pacote inclui licença MIT para conteúdo próprio, 122/122 lições e 444 de 522 agentes; 78 foram excluídos na curadoria. A proveniência e as licenças de terceiros estão em `factory-toolkit/ORIGEM.md` e `LICENCAS-DE-TERCEIROS.md`. O task-spec 3.8.0 está incluído em `factory-toolkit/engines/task-spec/3.8.0/`; o executável fica em `bin/taskspec`. O inventário de agentes está em `factory-toolkit/agentes/INVENTARIO.md`; o CVG entra como snapshot versionado. Bash, Python 3, Git e ShellCheck são ferramentas explícitas do fluxo. Esta Factory é um protótipo: as lições vêm de demandas específicas e foram afinadas durante as execuções. Às vezes o SUPERVISOR trabalhou sem especialista. Exemplo explicitamente fictício: custo estimado de US$ 9,87 versus resultado real inventado de US$ 12,34; nenhum valor é dado medido do projeto.

## Kit público da Factory

Instale a Factory com um comando. Ele confere os programas necessários, copia o kit para `FACTORY_DIR` (padrão `$HOME/fabrica`), liga as skills em `$HOME/.claude/skills` e guarda cópia com data do que trocar; rodar de novo não estraga nada. O Python usado é o de `FABRICA_PY` (padrão `python3`). O segundo comando experimenta numa pasta pessoal vazia e descartável.

```bash
bash factory-toolkit/instala.sh
```

```bash
env -u XDG_CONFIG_HOME HOME="$(mktemp -d)" bash factory-toolkit/instala.sh
```

O instalador também liga dois ganchos `PreToolUse` do Claude Code em `$HOME/.claude/settings.json`: só agente especialista pode ser aberto, e worker fora da tabela de modelo e esforço é recusado. Sessão dentro da pasta de um bot (`$HOME/.orca/bots`) não abre worker direto, mesmo fora das pastas configuradas. Ele junta ao que já existe, guarda uma cópia com data antes e não repete na segunda rodada. `FACTORY_PASTAS` (pastas separadas por `:`) limita a trava de worker a essas pastas; `FACTORY_SEM_TRAVAS=1` não liga nenhum dos dois. Ele avisa, sem parar, se faltar `gh`, `claude` ou `orca`. Para listar as suas factories, copie `factories.example.yaml` para `factories.yaml` na pasta instalada.

### Os dois serviços de usuário

O instalador sempre grava, liga e inicia dois serviços de usuário do systemd. Serviço de mesmo nome com outro conteúdo ganha cópia antes; rodar de novo não duplica. Ele só diz `ligado` depois de conferir `is-active` e `is-enabled`, e só inicia ou para o que o systemd lê do arquivo que ele gravou: uma pasta pessoal descartável não mexe em serviço de verdade.

- `factory-vigia` (o Vigia) olha as tarefas em andamento e manda ordem ao SUPERVISOR quando uma etapa demora. Só age enquanto está ligado no painel. Precisa de PyYAML no `FABRICA_PY` e do seu `factories.yaml`.
- `factory-para-worker` (a trava) confere os WORKERS no Orca a cada 15 s e **ENCERRA** (`worker-stop`) o irregular: Opus, Sonnet fora de `low` a `high`, ou pedido sem especialista. Só olha SUPERVISORES registrados dos bots citados em `FABRICA_BOTS` (padrão `Bot Professor`); para citar os seus, rode `systemctl --user edit factory-para-worker`, grave `[Service]` e `Environment="FABRICA_BOTS=My bot"`, e reinicie o serviço.
- Gasto de modelo: a trava não gasta. O Vigia chama `claude -p --model haiku --safe-mode` só enquanto está ligado, e só para julgar um teste que roda há mais de 2 min com arquivos mudados (esforço `low`, um degrau a mais quando o mesmo caso volta). Para rodar sem modelo: `systemctl --user edit factory-vigia`, grave `[Service]` e `Environment=FABRICA_VIGIA_SEM_MODELO=1`, e reinicie o serviço.
- Sem systemd de usuário (Mac, WSL sem systemd) a instalação termina, avisa que os serviços não ficaram ligados e mostra o comando para rodar cada um à mão.
- É o `loginctl enable-linger` que os mantém no ar depois que você sai da sessão. O instalador não o liga.

Para ver o estado, e para desligar e remover os dois (rodar o instalador de novo liga os dois outra vez):

```bash
python3 ~/fabrica/bin/servicos.py estado
python3 ~/fabrica/bin/servicos.py desliga
```

O que esta instalação não prova: a ativação dos dois serviços num systemd de verdade, bots, fila, automações, Teste Simples e uma tarefa de exemplo com agentes reais. O kit leva em `.agents` o Converge que a Factory usa (o instalador mostra o `CVG_HOME`) e o índice dos 444 agentes públicos. Numa pasta pessoal vazia, `cvg init`, `cvg loop --help` e cinco suítes de teste do motor passaram; um `cvg bind` ou `cvg loop` de verdade não foi provado.

### Atualização diária

Um comando liga e outro desliga a rotina diária deste computador (timer do systemd do usuário; sem systemd, uma linha no crontab):

```bash
bash factory-toolkit/atualiza.sh liga
```

```bash
bash factory-toolkit/atualiza.sh desliga
```

A cada dia ela avança este clone até a `main` só por fast-forward, roda `npm ci` se o `package-lock.json` mudou e prepara o destino (`FACTORY_DIR` ou `$HOME/fabrica`) para o Claude Code e, quando há Codex, para o Codex. Destino que é clone Git só avança por fast-forward e ganha os links de skill que faltam, sem trocar os que já existem. Pasta com mudança local, em outro ramo, divergente ou worktree não é tocada. O motivo fica em `~/.local/state/agent-observatory/atualiza.log`, uma linha por execução.

**Quem junta na `main` passa a rodar código nas máquinas com a rotina ligada.**

Motores e licenças: `factory-toolkit/engines/`. Templates: `factory-toolkit/templates/`. Proveniência: `factory-toolkit/ORIGEM.md`.
