---
id: T-20261222-faixa-da-factory-d
title: "Faixa da factory em todas as páginas, com a setinha, a lista e a escolha no endereço"
titulo: "Faixa da factory em todas as páginas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/layout.tsx
  - src/components/Caminho.tsx
  - src/components/caminho.css
  - src/components/ThemeButton.tsx
  - src/components/Marca.tsx
  - src/components/rodape.css
  - src/components/Dashboard.tsx
  - src/i18n/casca.json
creates_paths:
  - src/components/FactoryNoTopo.tsx
  - src/components/factory-no-topo.css
source_note: "F18a faixa-da-factory"
created: 2026-12-24T16:10:12Z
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
accepted_at: 2026-12-24T18:08:30Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Norma
signed_off_at: 2026-12-24T17:40:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5bd59767d3f5fe54a70ead7dd3b4ab33535fe52cd635e017bbdb9777a5af767a
accepted_tier: 1
accepted_attempt_id: a3fc2ca6-cb34-439f-90c9-62184eee2f64
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5bd59767d3f5fe54a70ead7dd3b4ab33535fe52cd635e017bbdb9777a5af767a
acceptance_record_digest: sha256:6a8dc3bf6bf0eab2bf12ed34dad4920a0252506e44e1661d287f5e0db2dab2f8
---
Papel: worker Davi | especialista-telas.

Este contrato é a parte 3 da tarefa 243. Não escreva código fora dos arquivos que o cabeçalho libera.

# A faixa da factory em todas as páginas

## Pedido do dono
- P1, 23/12/2026 15:54: "se eu clicar em tarefas simplesmente, o filtro não existe. Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

## Behavior
- **B-1** — (R-1, A-1) Toda página tem a faixa logo abaixo da barra do topo, com 40 px de altura e `data-testid="faixa"`. A factory é o primeiro item dela: o nome, em `data-testid="faixa-nome"`. Sem escolha, diz "Todas as factories". Vale nas dez páginas do menu, e também na tarefa, na execução, no trace e na página da factory. Prova: FD-1. [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-2** — (R-2) O nome e a setinha são dois botões separados. O nome é um link para `/factories/<id>` (ou para `/factories` sem escolha). A setinha é `data-testid="faixa-seta"`, com `aria-haspopup="listbox"` e `aria-expanded`, e o nome acessível dela é `{factory}, trocar de factory`. Tab passa pelo nome e depois pela setinha. Prova: FD-2. [pedido: "deve ter uma setinha do lado"]
- **B-3** — (R-5) Em Ingestão a faixa diz "Todas as factories" e, ao lado, "A leitura vale para todas as factories.". Não há setinha e nenhum elemento focável dentro da faixa. Prova: FD-3. [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-4** — (R-6, anexo B) A lista (`data-testid="faixa-lista"`, `role="listbox"`) tem as opções `li role="option"` com `id="op-<id>"` e `data-id`, nesta ordem: `todas`, as factories na ordem de `/api/factories`, `sem-factory`. A escolhida tem `aria-selected="true"`. Quem tem agente trabalhando agora (`trabalhando` de `/api/faixa`) tem `data-viva="true"` e o anel (um `span` que gira; o nome falado inclui "em andamento"). Prova: FD-4, U-2. [pedido: "que ao clicar aparece a lista das outras factories"]
- **B-5** — (R-8, A-2) A lista só funciona pelo teclado para abrir (↓, Enter ou Espaço na setinha) e andar (↑ ↓, Home, End, a primeira letra do nome, com `aria-activedescendant`). Enter escolhe, fecha e devolve o foco à setinha; Esc fecha sem escolher e devolve o foco. Passar o mouse **não** abre. A lista tem 368 px de largura, cabe na janela com 8 px de folga e tem altura máxima de `min(100dvh - 120px, 440px)` com uma rolagem só. Prova: FD-5. [pedido: "que ao clicar aparece a lista das outras factories"]
- **B-6** — (R-11, D3, A-5 parte) Escolher uma factory é `window.history.pushState` na mesma aba, sem pedido novo ao servidor. Usa `enderecoDaFactory(search, id)`: mantém `periodo` e os filtros, tira `tarefa`, `run`, `id` e `offset`, e põe `factory=<id>` (ou tira `factory` com `null`). As abas do menu e o logo levam o endereço com `factory=`, o logo é o mesmo endereço da aba Dashboard, e Ingestão também carrega `factory=` (ela o ignora). Recarregar e o Voltar do navegador mantêm a escolha. Prova: FD-6, U-1. [pedido: "para mudar"]
- **B-7** — (R-12) Dentro de uma tarefa, a escolha vai para `/tarefas?factory=<id>`; dentro de um trace, `/traces?factory=<id>`; dentro de uma execução, `/execucoes?factory=<id>`. Na página Factories, a escolha vai para `/factories/<id>`. Tudo na mesma aba. Prova: FD-7. [pedido: "para mudar"]
- **B-8** — (R-4, A-3) Em 1272 × 649, com todas e com uma factory, o Dashboard e a página da tarefa não rolam na vertical (`scrollHeight` igual à altura da janela). Para isso o título do Dashboard sai da linha do conteúdo e vai para a faixa (B-10). Os controles do período, se ficarem na linha, sobem para o lado direito da faixa por CSS, sem portal (anexo C, Sugestão). Prova: FD-8. [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-9** — (R-18, A-10) Nenhuma das nove páginas do menu rola para o lado em 360, 390, 720, 984, 1248, 1272 e 1920 px, com todas as factories (FD-9). De 768 a 784 px, também com uma factory: o rodapé `.rodape-versao time` rola de 4 a 16 px hoje, por `white-space: nowrap` em `.rodape-lado`; o conserto é em `rodape.css`. Este caso nasce vermelho na base (F10) e fica verde com o conserto (FD-10). [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-10** — (R-3, título entregue pelo contexto) `CaminhoProvider` ganha o setter `mostraTitulo(nome | null)`, como `mostraSpan` faz hoje. A faixa mostra o nome entregue num `h1` em `data-testid="faixa-titulo"`, depois do nome da factory e da setinha. Nesta folha só o Dashboard entrega (ele tira o próprio `<h1>` de `Dashboard.tsx`). As outras páginas do menu mantêm o `h1` do conteúdo, como hoje, até a folha 4 e a 5. Invariante: cada página do menu tem exatamente um `h1`, nunca dois e nunca nenhum. Prova: FD-11. [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-11** — (Caminho.tsx, folha 1 da brief) O passo do tipo `execucao`, e qualquer passo sem link, mostra `traduz(datas(p.nome))`; a pílula da lista também. O aria-label das abas recortadas é `t("{aba} {n}, só de {por}", …)`, com `por` = `t(PALAVRA[tipo])` + o nome quando `aba.por` é igual a `${PALAVRA} ${passo.nome}`. A resposta do servidor não muda. Prova: FD-12 (em inglês). [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-12** — (recorte) A pílula "Recorte: Factory … ×" sai de `RecorteDaLista` (`Caminho.tsx`). A de tarefa e a de execução ficam. O "Tirar o recorte de factory" sai junto. O caminho dentro da faixa continua com o nome `Caminho`. Prova: `listas-no-recorte` LR-2 e LR-3 (ajustados). [pedido: "como padrão esse botão"]
- **B-13** — (celular, anexo C e designer §4) Até 600 px a faixa tem 48 px de altura e uma linha. O ‹ (`aria-label="Voltar"`, 44 × 44) só existe quando há passo de cima. A pílula tem alvos de 44 px e as linhas da lista 48. Nas abas, a barra quebra pelo conteúdo em duas linhas; não volta à grade de 4 colunas. A barra tem oito abas quando a tarefa 240 (Tokenomics) entrar; hoje são sete, e o teste conta as que existem. Prova: FD-16 e CM-5. [pedido: "Em todas as visões eu quero poder filtrar pela factory"]
- **B-14** — (uma lista por vez) Abrir outro seletor da barra (o de idioma, `.idioma-botao`) fecha a lista da factory. Clicar fora só fecha a lista, sem acionar o que está embaixo. Prova: FD-15. [pedido: "que ao clicar aparece a lista das outras factories"]

## Context
- Fora desta folha (folhas 4 e 5): os números das linhas da lista e o pedido ao abrir com factory (`porFactory`). Aqui a lista lê só `trabalhando` de `/api/faixa`; sem dado, o lugar do número fica vazio, nunca zero.
- Já existe (confirmado no código de hoje): `/api/faixa` (`src/app/api/faixa/route.ts`, `src/server/faixa.ts`, `{trabalhando, listas}`); `factoryDaTarefa` em `src/server/factories.ts`; `porFactory` no Dashboard, Execuções, Traces e Desempenho; `Caminho`, `CaminhoProvider`, `useCaminho`, `alvoDoEndereco`, `PALAVRA`, `RecorteDaLista` em `Caminho.tsx`; `Abas` e `abaDe` em `ThemeButton.tsx`; `Marca` em `Marca.tsx`; `Titulo` em `Titulo.tsx`; `plural(n, um, varios)` e `t`, `traduz`, `datas` em `src/lib/idioma.ts` e `src/lib/factories.ts`.
- `Sem factory` já está em `src/i18n/principal.json`, `em andamento`, `tarefa`, `tarefas`, `execução` e `trace` também. Não repita chave em outra tabela: `tests/unit/idioma.spec.ts` (ID-1) recusa.
- `nenhum` está em `src/i18n/desempenho.json`. Não repita.
- Os seletores que os testes usam (`data-testid`): `faixa`, `faixa-nome`, `faixa-seta`, `faixa-lista`, `faixa-titulo`. Opções: `role="option"`, `id="op-<id>"`, `data-id`, `data-viva`, `aria-selected`.
- A referência de desenho (CSS e comportamento da lista) está em `tests/fixtures/faixa/amostra.css` e `tests/fixtures/faixa/amostra-lista.js`. São de dado inventado; a constante de dados `F` e `ORDEM` saíram deles. A folha real tem as cores e as medidas do anexo C (lista de 368 px, `#fff` e `#d4d4d8` na pílula clara, altura máxima de `min(100dvh - 120px, 440px)`).
- Textos da folha, com os três idiomas, para `src/i18n/casca.json`. A fixture `tests/fixtures/idioma/casca.json` já tem os mesmos valores; copie-os exatamente:
  - "Todas as factories" · "Todas las factories" · "All factories"
  - "{factory}, trocar de factory" · "{factory}, cambiar de factory" · "{factory}, switch factory"
  - "A leitura vale para todas as factories." · "La lectura vale para todas las factories." · "Ingestion applies to all factories."
  - "Buscar factory" · "Buscar factory" · "Search factories" (busca quando há mais de 8 factories, designer §2)
  - "Nenhuma factory encontrada" · "Ninguna factory encontrada" · "No factory found"
  - "{n} em andamento" · "{n} en curso" · "{n} in progress"
  - "nenhuma" · "ninguna" · "none"
  - "Voltar" · "Volver" · "Back"
  - Frases de `frases/197-arquitetura.json` que o servidor usa em `src/server/recorte.ts`: "das {hora}" · "de las {hora}" · "at {hora}"; "de {dia} às {hora}" · "del {dia} a las {hora}" · "on {dia} at {hora}"; "sem horário registrado" · "sin hora registrada" · "with no time recorded"; "Sem tarefa registrada" · "Sin tarea registrada" · "No task recorded".
- Arquivo de tela novo: `src/components/FactoryNoTopo.tsx` entra em `tests/fixtures/idioma/casca.arquivos` (já está).
- Duas funções puras exportadas de `src/components/FactoryNoTopo.tsx`, usadas pelos testes unitários: `enderecoDaFactory(search: string, id: string | null): string` e `ordemDaLista(ids: string[]): string[]`.

## Ciclo anterior

- causa: a faixa pede os nomes a `/api/factories`, que faz todas as contas e demora; a lista às vezes não abre (LR-3)
- correcao: os nomes saem do layout, de `lerDeclaracao()` (anexo C da spec)
- skill: factory-licoes

O código do ciclo anterior é posto nesta pasta no começo da tentativa (já verde em tudo, menos nisto). Confira com `git status` e **não o reescreva**. Falta só: em `src/app/layout.tsx` (servidor), ler `lerDeclaracao()` de `@/server/factories` e passar `[{id, nome}]` das declaradas, na mesma ordem em que a aba Factories as mostra, como propriedade para `FactoryNoTopo`; em `FactoryNoTopo.tsx`, usar essa propriedade e **não pedir `/api/factories`**. Assim o nome e as opções já vêm no HTML e a setinha abre a lista na hora. `/api/faixa` continua só para o anel. Não importe nada de `src/server` em componente de cliente. Provas: LR-3, FD-4, FD-17.

## Goal
Quem escolhe uma factory vê só ela em todas as páginas, sem sair da aba, e o endereço a guarda. A faixa tem 40 px e não empurra o conteúdo; nenhuma página rola para o lado.

## Mensagens esperadas na base (previstas, ainda não medidas: o bind mede)
- `tests/unit/faixa-da-factory.spec.ts` falha com `Cannot find module '../../src/components/FactoryNoTopo'` (o módulo ainda não existe).
- `tests/e2e/faixa-da-factory.spec.ts`: FD-1 a FD-16 falham (sem `data-testid="faixa"`). Os casos de 768 a 784 px (FD-10) falham pelo rodapé, sem mudar nada além dele.
- `tests/e2e/caminho-no-topo.spec.ts` CM-1 e CM-5 falham com `alto: 40` esperado e `36` recebido; CM-2 falha por `faixa` com contagem 0.
- `tests/e2e/listas-no-recorte.spec.ts` LR-2 e LR-3 falham pela pílula da factory que ainda existe.
- `tests/unit/idioma.spec.ts`: ID-1 falha porque `src/i18n/casca.json` ainda não tem as chaves de `tests/fixtures/idioma/casca.json`.

## Bordas
- entrada: `factory` malformada, com `<`, com 64 ou mais letras, ou desconhecida: a página abre e a faixa mostra o id desconhecido (tests/e2e/faixa-da-factory.spec.ts, FD-13, eval_2)
- legado: `/tarefas?factory=x`, `/execucoes?tarefa=10`, `/traces?run=5` e `/tarefas?factory=sem-factory` abrem sem erro (tests/e2e/faixa-da-factory.spec.ts, FD-13, eval_2)
- colisao: três escolhas seguidas valem a última (tests/e2e/faixa-da-factory.spec.ts, FD-14, eval_2)
- tempo: n/a — a folha não lê tempo; a escolha não pede servidor
- falha: `/api/faixa` que aborta: a lista abre e escolhe do mesmo jeito, sem anel (tests/e2e/faixa-da-factory.spec.ts, FD-14, eval_2)
- real: "Sem factory" como escolha (tests/e2e/faixa-da-factory.spec.ts, FD-13, eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
set -o pipefail
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/faixa-da-factory.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts 2>&1 | tail -40
}
# eval_2: telas. O build fica fora da trava; a trava só em volta do playwright.
# -g: os casos novos (FD-*) e os ajustados (CM-1, CM-2, CM-5, LR-2, LR-3).
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -40 && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/faixa-da-factory.spec.ts tests/e2e/caminho-no-topo.spec.ts tests/e2e/listas-no-recorte.spec.ts -g "FD-|CM-1:|CM-2:|CM-5:|LR-2:|LR-3:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (typecheck) e unidade: U-1, U-2, ID-1 (textos nos três idiomas)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-6, B-10, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "telas: faixa 40 px, teclado, lista, escolha no endereço, altura, larguras, título, celular, e os casos ajustados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-12, B-13, B-14]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Testes que mudam, caso a caso
- `tests/e2e/caminho-no-topo.spec.ts`:
  - CM-1: a altura passa de 36 para 40 e a medida é a da faixa inteira (`data-testid="faixa"`), porque o caminho agora mora dentro dela (B-1).
  - CM-2: ganha `expect(page.getByTestId("faixa")).toHaveCount(1)` em cada raiz de aba. O caminho continua ausente, como antes (R-1).
  - CM-5: a altura da faixa passa de 36 para 40, na janela do dono e na menor. A checagem de 46 px no celular (faixa do caminho) fica.
  - Linhas 74, 89, 91 e 132: o texto em português não muda (o aria-label e o passo sem link continuam iguais), então a asserção fica. Se o teste falhar nelas, o motivo é a forma nova do nome (`traduz(datas())`), e o ajuste é trocar só a asserção.
- `tests/e2e/listas-no-recorte.spec.ts`:
  - LR-2: a pílula da factory não existe mais (`/tarefas?factory=horta` tem 0 pílulas). O recorte de execução continua com o texto dele.
  - LR-3: o passo "da factory para tudo" agora é a setinha da faixa com "Todas as factories", e não o × da pílula. A pílula da factory conta 0.
  - LR-1 fica como está: o "desta factory" do contador de Tarefas sai na folha 4, porque o contador mora em `Tarefas.tsx`, que esta folha não toca.
- `tests/fixtures/idioma/casca.json` e `casca.arquivos`: as chaves novas e o componente novo (já feitos).
- Não mexer em `tests/e2e/rodape.spec.ts`: a folha só muda o CSS do rodapé em 768 a 784. Se B-4 (alinhamento a 1248) quebrar, o motivo é o rodapé e o ajuste é na faixa, não no teste.

## Papéis
- supervisor: Norma | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
