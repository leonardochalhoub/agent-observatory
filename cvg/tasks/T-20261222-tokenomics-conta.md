---
id: T-20261222-tokenomics-conta
title: "Rota /api/tokenomics ao vivo, com as horas das mensagens e as estimativas"
titulo: "Rota da aba Tokenomics"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/respostas-worker.ts
  - src/server/runtime.ts
  - src/server/adapters/claude-code.ts
  - src/server/ingest.ts
creates_paths:
  - src/server/tokenomics.ts
  - src/app/api/tokenomics/route.ts
  - tests/unit/tokenomics-horas.spec.ts
  - tests/unit/tokenomics-estimativas.spec.ts
  - tests/unit/tokenomics-queued.spec.ts
  - tests/unit/tokenomics-aquecimento.spec.ts
  - tests/integration/tokenomics-rota.spec.ts
source_note: "F18a tokenomics-conta"
created: 2026-12-24T16:38:20Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T17:07:28Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-horas.spec.ts
    - tests/unit/tokenomics-estimativas.spec.ts
    - tests/unit/tokenomics-queued.spec.ts
    - tests/unit/tokenomics-aquecimento.spec.ts
    - tests/integration/tokenomics-rota.spec.ts
signed_off: true
signed_off_by: supervisor:Valentina
signed_off_at: 2026-12-24T16:40:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:be341898657acc7fe787a7cd7a23ede07a27e37964c35002cbd29b5534df4101
accepted_tier: 1
accepted_attempt_id: 6b7c85a2-2ada-4a97-a6cd-71488b0d5905
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:be341898657acc7fe787a7cd7a23ede07a27e37964c35002cbd29b5534df4101
acceptance_record_digest: sha256:e79d3c741d20d605b0c44b54a7bbc97a16d17a184c06c4b0398b7ec55a582c07
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.
Esforço: L. Modelo de partida: Sonnet 5.6 `low`. A folha tem rota, adaptador, releitura e contas de horas com mais de 15 casos; a lição 071 manda não começar em Haiku. Subir de degrau só com motivo escrito.
Atenção ao tamanho: são 6 caminhos fora de `tests/` (L aceita 5). Ver "Onde mexer": o sexto caminho é o aquecimento de `runtime.ts`, pedido pelo dono; se o validador recusar, cai o aquecimento e a folha segue com 5.

# Rota /api/tokenomics: os números da aba, ao vivo

## Pedido do dono
"vamos criar nova aba, Tokenomics [...] Nesta aba quero um storytelling, com filtros também, e gráficos, comparando o nosso tokenomics, nível de autonomia, quantidade de horas em paralelo versus horas de um dia, dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas e kanban para cada período, ou factory, ou tarefa" (P1, 23/12 15:35).

"Quero comparar a eficiência de uma factory x seu concorrente Humano e sugestões da própria factory para os pontos para uma pessoa ou mais fazerem seus HITL" (P2, 23/12 15:35).

"Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x), calculado comparando eu sozinho (1 engenheiro AI-Native) com a Dark Factory versus o estimado para uma equipe de N pessoas e papéis" (P3, 23/12 15:35).

"Pode buscar na internet fontes, vídeos do youtube [...] pode procurar blogs, postagens, sites da anthropic, microsoft, google, snowflake, databricks" (P4, 23/12 15:35).

"Nesta aba é para ter um conteúdo mais Humano de se ler, pode usar outras cores, Imagens de alta qualidade livres e grátis, Desenhos que você gerar para comparar por exemplo a factory com um time. Seja criativa" (P5, 23/12 15:35).

"Apenas o RESUMO que você fizer do livro deve ser usado" (P6, 23/12 15:46, sobre o livro).

"eu quero todas ao vivo, com opção de pausar" (P7, 23/12 19:08, chat do Tech Lead, sobre as telas do painel).

"Sim, pode construir" (P8, 24/12 11:25).

## Context
- Fonte dos requisitos: `~/.local/share/agent-observatory-specs/SPEC_F76_TOKENOMICS.md`, versão 3, seção 4 (R-1 a R-8 e R-20) e anexo B. Esta folha entrega os dados; as contas do navegador (`calc`, prazo, custo, nível, sugestões, Engenheiro N vezes) são da folha base.
- Esta folha NÃO cria `config/tokenomics.json`: ele é da folha base. A rota só lê.
- Dados e formato: `contas.json` (privado, neste computador, nunca em teste ou commit). O formato de cada campo está em "Formato da resposta"; ele vale mais que qualquer outra descrição.
- Regras de origem, todas escritas aqui: horas de agente e relógio, horas do dono, pessoa a partir das duas estimativas, `agentes`, `esperaDono`, `fora`, `terceira`.
- Reuso obrigatório (nada reescrito): `lerDeclaracao`, `factoryDasExecucoes`, `factoryDaTarefa` (`src/server/factories.ts`), `tarefasDoOrca` (`src/server/tarefas.ts`), `callDetails` e `repositorios` (`src/server/metrics.ts`), `pontosPorTarefa` (`src/server/desempenho.ts`), `reply` (`src/server/runtime.ts`). `metrics.ts` é a fonte única dos números. Se `callDetails` não der o custo por dia e factory, a folha PARA e avisa: não edita `metrics.ts`.

## Goal
`GET /api/tokenomics` responde, pela resposta pronta, o `contas.json` de 12/12/2026 até hoje (America/Sao_Paulo), com a hora dos dados em `x-dados-de`. A pessoa da aba vê os números medidos atualizarem sozinhos; o que é estimado vem com faixa e a frase que explica. Falta de dado aparece como `null`, nunca como zero.

## Behavior
- **B-1** — `GET /api/tokenomics` responde 200 com `janela`, `factories`, `dias`, `tarefas`, `dono`, `times`, `cambio`, `fontes` e `terceira`, no formato de "Formato da resposta", de 12/12/2026 até hoje; o navegador filtra. [pedido: "kanban para cada período, ou factory, ou tarefa"]
- **B-2** — (R-2) A unidade é a tarefa concluída de factory de produto. `produto` da tarefa é verdadeiro quando a factory é de produto e a tarefa não tem a classe `manutencao`. Tarefa concluída e não-produto recebe `fora`: `"sem-factory"` se não tem factory, senão `"manutencao"`. Tarefa que não está concluída tem `fora: null`. Nada de `fora` entra nas somas de `pessoa`. [pedido: "Quero comparar a eficiência de uma factory x seu concorrente Humano"]
- **B-3** — (R-3 e R-4) `pessoa` só existe para tarefa concluída, de produto, com as duas linhas de estimativa (a e b) no registro. Então `pessoa = {baixo: min(a.baixo, b.baixo), provavel: arredondado a 1 casa de (a.provavel + b.provavel)/2, alto: max(a.alto, b.alto), a: [baixo, provável, alto] de a, b: idem de b, porque: o `porque` de a}`. Sem as duas, `pessoa` é `null`. Tarefa sem `pessoa` mas com `pontos` ganha `pessoaPelosPontos: {baixo, provavel, alto, n}`, a média por cenário das `pessoa` já existentes com os mesmos pontos; sem par, `null`. [pedido: "dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas"]
- **B-4** — (R-5) `dono` sai dos horários das mensagens do dono e das respostas no quadro. Instantes = fala do dono (ver "Filtro de falas") mais cada `item_evento` com `quem = owner` (resposta no quadro, em UTC ISO). Para cada cenário (baixo, provável, alto), a pausa é 10, 20 e 30 min; cada bloco ganha 2 min antes e 3 min depois. `dono.porDia` tem `{dia, baixo, provavel, alto}` por dia de 12/12 a hoje, com o bloco contado no dia em que começou. `dono.mensagens` e `dono.respostas` são contagens. Nenhum texto de mensagem sai na resposta nem no log. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-5** — (R-1, horas de agente) `dias` tem, por dia e por factory, `horasAgente`, `horasRelogio`, `media`, `pico`, `usd`. Só entram execuções com uso e que não são de papel `fabrica_role`. Intervalos de uma execução: os instantes dela (eventos e usos com hora), ordenados; instantes a até 600 s um do outro se unem (exatamente 600 s une); o intervalo de um único instante tem tamanho zero. `horasAgente` é a soma dos intervalos de cada execução; `horasRelogio` é a união deles, por dia e factory; `media = horasAgente / horasRelogio`; `pico` é o máximo de intervalos de tamanho positivo ao mesmo tempo. A linha `todas` sai sempre; as outras, só com atividade ou custo. Horas com uma casa decimal. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-6** — (R-8) `usd` de dia, factory e tarefa vem das chamadas com custo (`callDetails`), em dólar (nano-dólar ÷ 1e9). Chamada sem preço não soma e não vira zero: sem nenhuma chamada com preço, `usd` é `null`. O total do período é `dias` com factory `todas`; a parte ligada às tarefas é a soma de `tarefas[].usd`. A resposta não diz que é cobrança: essa frase é da tela. [pedido: "comparando o nosso tokenomics"]
- **B-7** — (R-7) `times`, `cambio` e `fontes` saem de `config/tokenomics.json` (criado pela folha base), campo a campo. Arquivo ausente ou ilegível: esses três campos saem `null`, a resposta segue 200, e `janela.config` diz `"ausente"`. Nenhum número de fora é inventado aqui. [pedido: "Pode buscar na internet fontes"]
- **B-8** — (R-20) O registro de estimativas sai de `FABRICA_DESEMPENHO_DIR` (padrão `~/.local/share/factory`) com a pasta `tokenomics/estimativas.jsonl`. Linha quebrada é pulada e contada; arquivo ausente vira `janela.estimativas: "ausente"`, com `pessoa: null` em todas as tarefas e `terceira: null`, sem erro. Com arquivo, `janela.estimativas` é `"ok"`, ou `"parcial"` quando há tarefa concluída de produto sem as duas estimativas. Título de tarefa e estimativa nunca entram no repositório, em teste, em fixture nem em log. [pedido: "vamos criar nova aba, Tokenomics"]
- **B-9** — (horas do dono, mensagem mandada com o agente trabalhando) O adaptador `src/server/adapters/claude-code.ts` passa a gravar a mensagem do anexo `queued_command` como evento `type = message`, `name = user`, com `ts` igual à hora do anexo. A releitura completa só a hora de linha que falta: onde a linha já existe com `ts` nulo, `UPDATE event SET ts = ? WHERE key = ? AND ts IS NULL`; linha com hora não muda; nada é apagado. Linha nova (inclusive a `queued_command` que não estava no banco) entra por `INSERT OR IGNORE`, como hoje. **Releitura de uma vez** (B-12): no ingest, se não existe a marca `tokenomics_queued_v1` na tabela `meta`, faz `UPDATE cursor SET size = -1, tail = ''` só dos arquivos do claude-code (caminhos sob `claude_projects`), grava a marca e segue o ingest normal; com a marca, nada é repetido. Nenhuma coluna nova; `db.ts` e `user_version` não mudam. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-12** — (banco já preenchido) Banco com o cursor no fim ganha as mensagens `queued_command` no próximo ingest, sem ninguém zerar cursor à mão: a marca `tokenomics_queued_v1` em `meta` decide uma vez só (ver B-9). Nada é apagado; a segunda rodada não relê. [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-13** — (mensagem automática) Mensagem de pasta de teste (nome da pasta com `tmp`, `-prova` ou `scratchpad`) ou de entrypoint `sdk-cli` continua `type = message`, `name = user`, e leva `ref = 'automatico'`. Nunca vira `context` (outras telas leem `type = message`). A conta do dono ignora as linhas com `ref = 'automatico'` (função `mensagensDoDono`). [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-10** — (ao vivo) A rota entra na resposta pronta (`src/server/respostas-worker.ts`) e na lista `OITO` de aquecimento (`src/server/runtime.ts`). Com a resposta guardada, ela sai em até 1 segundo; quando o banco muda, a resposta é refeita e a tela é avisada pelo mecanismo que já existe (`avisa`). Nada novo no cliente. [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-11** — (agentes, esperaDono, fora de terceira) Por tarefa: `agentes` é o número de execuções da tarefa (`execucoes` em `tarefasDoOrca`), `null` quando zero. `esperaDono` é `true` quando o item da tarefa está com status `needs_you` no Orca (`meta` chave `orca`, itens `number`/`status`), senão `false`. `terceira` vem da linha `{"terceira": {...}}` do registro de estimativas, sem alteração; ausente, `null`. [pedido: "dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas"]

## Filtro de falas (B-4 e B-9)
O texto de uma mensagem do dono conta como fala quando, depois de retirar o aviso do começo entre colchetes (`[...]`, quando existe e sobra texto), **não começa** com nenhum prefixo das listas abaixo, e não é cópia de fala da mesma hora (texto igual, em até 1 hora, conta uma vez: fila e entrega).

Regras de leitura pelo adaptador (sem coluna nova): se a linha vem de pasta de ferramenta de teste (nome da pasta com `tmp`, `-prova` ou `scratchpad`) ou tem entrypoint de laço automático (`sdk-cli`), o adaptador grava a linha como `type = message`, `name = user`, `ref = 'automatico'`. Nunca `context`. A função `mensagensDoDono` (em `tokenomics.ts`) deixa essas linhas de fora; as outras telas seguem lendo `type = message` como sempre.

Lista A — avisos de sistema e de ferramenta (começo do texto):
`Look around:`, `Orca restarted`, `Teto da folha`, `You have `, `[Your `, `<orca_context>`, `Name this chat`, `Generate a short`, `You are executing`, `You are working`, `Tarefa:`, `<task-notification`, `<system-reminder`, `[SYSTEM`, `[Orca`, `This session is being continued`, `Caveat:`, `<command-`, `<local-command`, `[Request interrupted`, `<bash-`, `Papel:`, `Automation`, `[Artifact`.

Lista B — pedidos automáticos ou de agente:
`Look around:`, `Orca restarted`, `Teto da folha`, `Alarme `, `Siga skills/`, `You have `, `Please carry out`, `<cross-session`, `Card de configuração de serviço externo`, `Owner's rules`.

Lista C — prompts de coordenador a trabalhador (só texto, nenhum nome de projeto):
`Os comandos \`npx`, `Um ajuste só`, `# Dossiê`, `Revise (somente`, `Revise os testes`, `Spec: cvg`, `Continue a tarefa`, `Continue a task_`, `Use a ferramenta`, `Sem usar ferramentas`, `Falta achar a saída`, `Situação: os gates`, `Ela não está editando`.

Lista D — avisos de alarme ou de automação (começo do texto):
`[The skills from your`, `Alerta `, `Fila de `, `Your name is `, `Relatório semanal em português, para o dono`, `Avaliação semanal do plano`, `[Agent mail`, `## First run`, `## Skills`, `- item `, `Siga a skill`, `Alerta diário`, `Daily Factory loop`, `Resumo semanal de projeto.`, `Fila do dia`, `Confira o worker`, `Teto do `, `Configuração de serviço externo iniciada`.

Substrings que também excluem (qualquer posição): `[Orca: it is `, `[Orca: if this needs`. Prefixos que são retirados antes do julgamento (são avisos colados à fala): `[Since your last`, `If your owner's message`, `[Orca: if`.

Trecho de carta de outro agente (marcador de remetente no meio do texto) também não conta.

Os itens de Lista D que citavam nome de projeto ou de serviço do dono foram trocados por regra genérica (`Fila de `, `Resumo semanal de projeto.`, `Configuração de serviço externo iniciada`). Qualquer lista futura de prefixos precisa obedecer o mesmo: sem nome de projeto, de serviço ou de pessoa.

## Formato da resposta (contas.json)
- `janela`: `{de: "2026-12-12", ate: "<hoje>", geradoEm: "<ISO com fuso>", estimativas: "ok" | "ausente" | "parcial", config: "ok" | "ausente"}`.
- `factories`: `[{id, nome, produto}]` da declaração, mais `{id: "sem-factory", nome: "Sem factory", produto: false}`; `produto` é `false` só para `principal`.
- `dias`: `[{dia, factory, horasAgente, horasRelogio, media, pico, usd}]`, `dia` em `AAAA-MM-DD` de São Paulo. Fuso fixo UTC-3 (sem horário de verão desde 2019).
- `tarefas`: `[{n, titulo, factory, situacao, pontos, inicio, fim, relogioMin, horasAgente, usd, paradas, esperaMin, nivel, produto, pessoa, pessoaPelosPontos, refaz, esperaDono, fora, agentes}]`. Situações: `concluida`, `andamento`, `espera`, `planejada` (vem do estado no Orca). Entram as concluídas com fim de 12/12 a hoje e as abertas. `inicio` é a menor entre o início dos despachos e o começo do primeiro intervalo de agente; `fim` é o da conclusão; `relogioMin` é a união dos intervalos das execuções da tarefa, em minutos; `horasAgente` é a soma (não a união) desses intervalos, em horas; `usd` é a soma do custo das execuções da tarefa, `null` sem chamada com preço. `paradas` conta as vezes em que a tarefa entrou em "precisa de você" vinda de outra situação; `esperaMin` é o tempo nessa situação (quem ainda está nela conta até agora); `nivel` é 5 sem parada, 4 com uma ou duas, 3 com três ou mais; `refaz` é `{motivo, n}` quando a tarefa saiu de concluída e voltou; `pontos` vem de `pontosPorTarefa`.
- `dono`: `{porDia: [{dia, baixo, provavel, alto}], mensagens, respostas}`.
- `times`, `cambio`, `fontes`: copiados de `config/tokenomics.json`, ou `null` (B-7).
- `terceira`: o objeto da linha `terceira` do registro, ou `null`.

## Onde mexer (arquivo e função)
Criar:
1. `src/server/tokenomics.ts` — exporta `mensagensDoDono(db): number[]` (instantes em ms das falas do dono, sem `ref = 'automatico'`, com o filtro de listas aplicado); e, puras e sem efeito: `diaBR(ms)`, `intervalosDeAgente(instantesMs, pausaMs = 600_000)`, `uniao(l)`, `somaMs(l)`, `pico(l)`, `horasDoDono(instantesMs, gapMin, antesMin = 2, depoisMin = 3)`, `falaDoDono(texto): string | null` (filtro das listas), `caminhoDasEstimativas()`, `lerEstimativas(caminho)` → `{ausente, quebradas, porNumero, terceira}`, `pessoaDe(a, b, porque)`, `pelosPontos(pontos, tarefas)`; e `montaContas(db, agora: Date)` que junta tudo com os reusos da seção "Context".
2. `src/app/api/tokenomics/route.ts` — `GET(request)`: `reply((db) => montaContas(db, new Date()), request)`, sem parâmetro (a aba filtra).
Tocar:
3. `src/server/respostas-worker.ts` — uma linha no mapa `ROTAS` e o import.
4. `src/server/runtime.ts` — uma linha na lista de aquecimento (B-10). Este é o sexto caminho (ver topo).
5. `src/server/adapters/claude-code.ts` — tratar o anexo `queued_command` e a classificação de pasta e entrypoint (B-9, "Filtro de falas").
6. `src/server/ingest.ts` — o caminho de completar hora (`UPDATE ... WHERE ts IS NULL`), a marca `tokenomics_queued_v1` em `meta` e a releitura de uma vez dos arquivos do claude-code (B-12). Não mexer em `db.ts` nem em `user_version`.
7. `tests/integration/respostas-prontas.spec.ts` já vem com a rota na cópia de `OITO`: não edite.

Não tocar: `src/server/metrics.ts` (se faltar dado, parar), `src/app`, `src/components`, `src/i18n`, `src/lib`, `config/`, `package.json`, `next-env.d.ts`, `docs`, `README*`, `tasks/`, `factory/`, `cvg/`, `tests/fixtures`, `tests/e2e`, e qualquer arquivo de `tests/` fora de "Testes".

## Bordas
- entrada: `diaBR` com 24/12 02:30 UTC dá `2026-12-23`; `horasDoDono([], 10)` dá `horas: null`, nunca zero; `lerEstimativas` com linha quebrada conta 1 e segue; `pelosPontos(null, ...)` dá `null`. (tests/unit/tokenomics-horas.spec.ts TK-H6, TK-H7; tests/unit/tokenomics-estimativas.spec.ts TK-E2, TK-E5)
- legado: banco sem a linha `queued_command` (antes desta folha) não quebra a rota; na primeira rodada a releitura de uma vez põe a linha, sem apagar nada, e a segunda rodada não relê. (tests/unit/tokenomics-queued.spec.ts TK-Q2)
- automatico: mensagem de pasta de teste ou `sdk-cli` vira `message` com `ref = 'automatico'` e a conta a ignora. (tests/unit/tokenomics-queued.spec.ts TK-Q4)
- aquecimento: sem `/api/tokenomics` em `OITO`, o teste falha. (tests/unit/tokenomics-aquecimento.spec.ts TK-A1)
- colisao: tarefa com classe `manutencao` e factory de produto no mesmo registro: a classe manda (B-2); hora já gravada não é trocada pela releitura (TK-Q3); e `pessoa` com só uma estimativa é `null` (TK-E6 e B-3). (tests/unit/tokenomics-queued.spec.ts TK-Q3; tests/unit/tokenomics-estimativas.spec.ts TK-E2, TK-E6)
- tempo: bloco que cruza a meia-noite conta no dia do começo; pausa de exatamente 600 s une; instantes fora de ordem dão o mesmo resultado; aviso entre colchetes sai antes do filtro. (tests/unit/tokenomics-horas.spec.ts TK-H1, TK-H4, TK-H5, TK-H8)
- falha: registro de estimativas ausente dá 200, `janela.estimativas: "ausente"`, `pessoa: null` e `terceira: null`; `config/tokenomics.json` ausente dá `times`, `cambio` e `fontes` `null`, sem erro. (tests/integration/tokenomics-rota.spec.ts TK-R3)
- real: n/a — os dados reais não podem entrar no repositório; a supervisora confere na cópia do banco antes da entrega.

## Testes
- **Unidade** (dados inventados, Loja Aurora):
  - `tests/unit/tokenomics-horas.spec.ts`: TK-H1 a TK-H8 (agente, relógio, pico, horas do dono, meia-noite, sem dado, fuso, filtro).
  - `tests/unit/tokenomics-estimativas.spec.ts`: TK-E1 a TK-E6 (ausente, quebrada, caminho por variável, terceira, pessoa, média pelos pontos, sem par).
  - `tests/unit/tokenomics-queued.spec.ts`: TK-Q1 a TK-Q4 (hora do anexo, releitura de uma vez com marca, hora gravada fica, automáticas com `ref`).
  - `tests/unit/tokenomics-aquecimento.spec.ts`: TK-A1 (rota em `OITO`).
- **Integração** (servidor buildado): `tests/integration/tokenomics-rota.spec.ts`: TK-R1 a TK-R4 (formato e hora, texto que não sai, registro ausente, resposta pronta em até 1 s).
- Não criar teste de tela, de fixture que leia o `contas.json` real, nem de título de tarefa real.

## Success Criteria

```bash
# eval_1: tipos e unidade das contas, estimativas, filtro e releitura (até 2 min). É o comando que o executor roda.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-horas.spec.ts tests/unit/tokenomics-estimativas.spec.ts tests/unit/tokenomics-queued.spec.ts tests/unit/tokenomics-aquecimento.spec.ts tests/unit/desempenho-na-hora.spec.ts tests/unit/traces-na-hora.spec.ts 2>&1 | tail -40
}
# eval_2: a rota no servidor buildado mais as varreduras do repositório (proibições de src e de texto).
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -20 || return 1
  npx vitest run tests/integration/tokenomics-rota.spec.ts tests/unit/static.spec.ts tests/unit/docs.spec.ts 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "contas de horas, estimativas (pessoa, terceira, pontos), filtro de falas e releitura (TK-H1 a TK-H8, TK-E1 a TK-E6, TK-Q1 a TK-Q3)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-8, B-9, B-11, B-12, B-13]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "rota no servidor buildado (TK-R1 a TK-R4), com as varreduras de static e docs"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6, B-7, B-8, B-10]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Perguntas abertas (não inventar; registrar na entrega)
- **Seis caminhos.** L aceita 5. Se o validador recusar, a supervisora escolhe entre tirar `runtime.ts` (aquecimento) ou dividir a folha; nenhum dos dois é decidido pelo executor.
- **Campos sem definição escrita no spec**: `pessoaPelosPontos`, `janela.estimativas` e `janela.config` estão aprovados pela supervisora; `agentes`, `esperaDono` e `terceira` seguem o `junta.py` e a linha `terceira` do registro.
- **Contas do navegador**: R-6 (Engenheiro N vezes) e as frases de R-1 a R-8 são da folha base. Esta folha só entrega as entradas.

## Não está nesta folha
- Tela, componentes, CSS, i18n, fotos, README, `ThemeButton.tsx`.
- `config/tokenomics.json` e `src/lib/tokenomics.ts` (folha base).
- Comparação com pessoas reais (fora do escopo do F76).
- Qualquer número de fora que não tenha fonte na configuração.

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
