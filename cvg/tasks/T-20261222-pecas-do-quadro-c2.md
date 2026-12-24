---
id: T-20261222-pecas-do-quadro-c2
title: "Aba Agile: as peças do quadro do Dashboard servem aos dois"
titulo: "Peças do quadro para os dois quadros"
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
  - src/components/Quadro.tsx
  - src/components/Agile.tsx
  - src/components/agile.css
creates_paths:
  - src/components/agile-pecas.tsx
source_note: "F18a pecas-do-quadro"
created: 2026-12-24T19:47:34Z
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
accepted_at: 2026-12-24T21:59:09Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Diana
signed_off_at: 2026-12-24T21:15:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:99f6188e70224512fb5f4528ec8928b85749941dcaf4a7b3804e121d874d64ee
accepted_tier: 1
accepted_attempt_id: ff9e6d40-8ee6-4171-88d0-53088721729f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:99f6188e70224512fb5f4528ec8928b85749941dcaf4a7b3804e121d874d64ee
acceptance_record_digest: sha256:cf5ae844862376f94e52606e2d97d9ed3377da0e2eb00724a568034723e4db8c
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# As peças do quadro do Dashboard passam a servir aos dois quadros (folha 2 da tarefa 280)

## Pedido do dono
D8 da F84: as peças do Dashboard são reaproveitadas, e não copiadas. R-20: O Dashboard NÃO DEVE mudar em nada.
"eu quero que os cards nos quadros kanban (dashboard e Project Management) possam ser movidos com clique do mouse, para eu poder alterar sua ordem de prioridade se quiiser" (23/12).
"quero poder remover uma tarefa do quadro kanban com um botãozinho transparente no card da tarefa. se clicar, pede confirmação, e coloca uma tag de Revisão na tarefa" (23/12).
"quando expandir, expanda tudo e a página se ajusta. não quero barra de rolagem dentro das barras de status" (23/12).
"também quero que haja no quadro kanban uma setinha no lado superior direito, para recolher as opções ao mínimo, após o usuário clicar para listar todas" (23/12).
"os status dos quadros kanban devem ser filtráveis com metadados das tarefas, como números. filtro não aparece se a barra estiver vazia [...] a pessoa clica e pode digitar para filtrar em tempo real" (23/12).
"eu quero todas ao vivo, com opção de pausar" (23/12).
"toda a UI precisa estar de acordo com o padrão numérico" (23/12).
"que traduza tudo, menos os inputs do usuário e os traces etc." (22/12).

D6 da F84: a aba Agile cabe na tela, como o Dashboard e a árvore, que continuam cabendo. Desde a faixa da factory a árvore passa 26 px da janela de 1272 x 649.

Fora o conserto de altura (B-7), esta folha não muda nada que o dono vê. Ela tira as peças do Dashboard de dentro de `Quadro()` e de `ColunaQuadro` e as deixa exportadas, para a folha 3 (quadro da aba Agile) usar as mesmas. Decisão que manda: D8 do spec, "as peças do Dashboard são reaproveitadas, e não copiadas. Assim um conserto vale para os dois quadros." Requisito que manda: R-20, "O Dashboard NÃO DEVE mudar em nada" (prova: A-14, que são os testes antigos do item I).

## Behavior
- **B-1** — [pedido: "as peças do Dashboard são reaproveitadas, e não copiadas"] `src/components/Quadro.tsx` exporta `useOrdem`, `useFala`, `useColuna`, `CabecaColuna`, `AbasDoQuadro`, `Lista`, `Marcado` e `padrao`. `src/components/agile-pecas.tsx` exporta `Icone`, `Fala`, `Sinal`, `PontosDaHistoria`, `iniciais`, `realca`, `semAcento`, `conta`, `contagem`, `NOMES` e `ICONES`, mais os tipos que elas usam. `src/components/Agile.tsx` continua exportando `Icone`, `Sinal` e `iniciais`, porque `Conversa.tsx` os importa de `./Agile`. Nenhum outro símbolo novo é exportado. Prova: eval_1 (existência das exportações e typecheck, que cobre `Conversa.tsx`).
- **B-2** — Mover e tirar do Dashboard seguem iguais. [pedido: "possam ser movidos com clique do mouse"] [pedido: "quero poder remover uma tarefa do quadro kanban"] Prova: eval_2, pelos testes antigos `cartao-arrasta` e `tira-do-quadro`, sem mudar uma linha.
- **B-3** — O filtro de cada coluna segue igual. [pedido: "a pessoa clica e pode digitar para filtrar em tempo real"] Prova: eval_2, pelo teste antigo `filtro-na-coluna`.
- **B-4** — Recolher e expandir seguem iguais, com a setinha no alto à direita e sem rolagem dentro da coluna. [pedido: "quando expandir, expanda tudo e a página se ajusta"] [pedido: "uma setinha no lado superior direito"] Prova: eval_2, pelos testes antigos `quadro-aberto` e `quadro-cabe`.
- **B-5** — O quadro segue ao vivo e com pausa, e a espera segue igual. [pedido: "eu quero todas ao vivo, com opção de pausar"] Prova: eval_2, pelos testes antigos `quadro-tela` e `quadro-espera`.
- **B-6** — [pedido: "O Dashboard NÃO DEVE mudar em nada"] A árvore da aba Agile e a `Conversa` não mudam de resultado: `Icone`, `Sinal` e `iniciais` saem de `agile-pecas.tsx`, mas seguem exportados por `Agile.tsx`. Prova: eval_1 (typecheck) e eval_2, pelo teste antigo `agile-epicos`.
- **B-7** — A aba Agile volta a caber em 1272 x 649, com o rodapé e sem rolagem da página. [pedido: "que continuam cabendo"] Prova: eval_2, casos AG-2 e AG-3 de `agile-epicos.spec.ts` (hoje dão 675, têm de dar 649).

Os nomes dos testes acima são só a leitura do que cada um cobre. Cada eval roda o arquivo inteiro; a prova é o arquivo passar, não o nome.

## Onde mexer (arquivo e função)

Os quatro arquivos de produto são estes. Nenhum outro muda. As referências são por nome de função e de variável, porque outra tarefa mexe no arquivo antes.

1. `src/components/Quadro.tsx` (muda; já tem `export function resumo` e `export function Quadro`, que ficam como estão):
   - `useOrdem({ colunas, ordem, tentar, anuncia })`. Sai de `Quadro()`, do bloco que começa em `const [ordens, setOrdens] = useState` e vai até o fim de `naOrdem`: `ordens`, `confirmada`, `desfazer`, `falha`, `versaoLida`, `lista`, `guarda`, `sobeAoTopo`, `aoMover`, `volta`, `desfaz` e `naOrdem`. `colunas` é `dados.colunas` inteiro (a coluna inteira, não a que a tela mostra). `ordem` entra como parâmetro; hoje é `const ordem = (dados as ...)?.ordem` em `Quadro()`. `tentar` é o prop de `Quadro`. `anuncia` vem de `useFala`. Devolve `naOrdem`, `aoMover`, `volta`, `desfaz`, `falha` e `setFalha`.
   - `useFala()`. Sai de `Quadro()`: `const [fala, setFala]`, `ultimaFala`, `falaPendente`, `timerFala`, `dizAgora`, `anuncia`, e o `useEffect(() => () => clearTimeout(timerFala.current), [])`. `INTERVALO_FALA` continua no módulo. Devolve `{ fala, anuncia }`; o `{fala}` que `Quadro()` desenha continua lá.
   - `useColuna({ coluna, passa, grupoDe, campos, chave, raiz, … })`. Sai de `ColunaQuadro`, do bloco que começa em `const chave = chaveDoFiltro("dashboard", c.id)` e vai até `tirar` (inclusive): `texto`, `muda`, `achados`, `filtrados`, `quantos` (com `useCabem`), `grupoDe`, `emOrdem`, `avista`, o foco (`focar`), `mover`, o arrasto (`useArrasto`), `tirar`, `confirma`. `passa?(item)` diz quem os filtros da página deixam à vista (ver Armadilhas, 1); é opcional e nasce nesta folha. `grupoDe(item)` diz a célula. `campos(item)` é `camposDe`. `chave` é a do texto guardado. `raiz` é o elemento em que os cartões estão. Também entram por opções os callbacks que `ColunaQuadro` recebe por props hoje (`aoFiltrar`, `aoMover`, `aoFalhar`, `atualiza`, `pausa`, `viva`). `secao` e `botao` são refs de `ColunaQuadro`, passadas para dentro. A assinatura exata sai do código (e `passa?` é opção de `useColuna`); o que entra e o que sai é este.
   - `CabecaColuna`. Sai do início do `return` de `ColunaQuadro`: o `div.quadro-coluna-cab` inteiro, do `h3` com `traduz(c.nome)` até o `button.quadro-mais` (a setinha), inclusive. Entra o `p.quadro-total`, o `FiltroColuna`, o `div.quadro-linha` com `resumo(c, periodo)` e `SeloOrdem`. Recebe por props o que esse JSX usa: `c`, `periodo`, `id` (do `useId` de `ColunaQuadro`), `texto`, `muda`, `filtrados`, `emUso` e `setEmUso`, `selo`, `volta`, `desfaz`, `aberta`, `quantos`, `botao`, `alterna`.
   - `AbasDoQuadro`. Sai de `Quadro()`: o `div role="group"` com `className="quadro-abas"` e os `button` `data-testid={`aba-${c.id}`}`. Recebe `dados`, `aba` e o `setEscolhida`. O guarda `dados && (` pode ficar no lugar que chama.
   - `Lista`. Já existe como `function Lista({ itens, agora, achados, mover, tirar })`. Passa a genérica, `Lista<I extends { numero: number; titulo: string; esperaVoce: boolean }>`, e ganha `face(item, achado, confirmando)`, que desenha o cartão. Para o Dashboard, `face` é `CartaoQuadro` com os mesmos props de hoje, inclusive `emAndamento` (que `Lista` recebe hoje por prop; a `face` o leva). `tirar` passa a opcional: o bloco `ConfirmaTirar` e `BotaoTirar` só aparece quando ele existe. `Mover` e `Tirar` passam a usar o mesmo `I`. A marcação de saída do Dashboard fica igual.
   - `Marcado`. Já é `function Marcado({ texto, faixas })`. Só ganha `export`.
   - `padrao`. Já é `function padrao(d: Dados): IdColuna`, a aba inicial. Só ganha `export`.

2. `src/components/agile-pecas.tsx` (novo). Recebe de `Agile.tsx`, sem mudar o código:
   - `Icone` (hoje `export function Icone({ d })`), `Fala` (hoje `function Fala()`, sem export; ganha `export`), `Sinal` (hoje `export function Sinal({ s, lado })`).
   - `PontosDaHistoria` (hoje `function PontosDaHistoria({ h })`), `iniciais` (hoje `export const iniciais`).
   - `realca` (hoje `function realca(texto, q)`) e `semAcento` (hoje `const semAcento = (x) => ...`).
   - `conta` (hoje `function conta(historias)`). Se ela chamar `situacao` ou `porcento`, esses dois sobem junto, sem mudar.
   - `contagem`: vem de `./format`; `agile-pecas.tsx` a reexporta (`export { contagem } from "./format"`).
   - `NOMES` (hoje `const NOMES: Record<Situacao, Chave>`), `ICONES` (hoje `const ICONES = { abre, busca, limpa }`), e os tipos que elas usam: `Situacao`, `Historia`, `Pontos` (e `Epico` se `Historia` o usar).
   - Sem hook, então sem `"use client"` por necessidade. Se o build reclamar, copie a diretiva de `Agile.tsx`.

3. `src/components/Agile.tsx` (muda): tira as definições acima e importa de `./agile-pecas`. Reexporta `Icone`, `Sinal` e `iniciais` (`export { Icone, Sinal, iniciais } from "./agile-pecas"`), porque `Conversa.tsx` faz `import { Icone, Sinal, iniciais } from "./Agile"`. `Conversa.tsx` não muda. A árvore não muda de resultado.

4. `src/components/agile.css` (muda, só quatro números): `.agile-cab` margem de baixo de 12 para 8 px; `.agile-resumo` espaço interno de cima e de baixo de 16 para 12 px e margem de baixo de 16 para 12 px; `.agile-arvore` vão entre as linhas de 8 para 6 px.

Nenhum outro arquivo muda: nem outro CSS (`quadro.css`), nem `Conversa.tsx`, nem `Dashboard.tsx`, nem `/api/quadro`, nem tabela de idioma, nem teste.

## Armadilhas
1. **`passa` nasce aqui (a 243 vem depois):** `useColuna` ganha `passa?: (item) => boolean`; sem ele, todos passam. Ele vale antes do filtro de texto e da contagem de ver todas. `numeros` continua sendo a coluna inteira, e o trecho mandado ao mover sai do que está à vista. O Dashboard não passa `passa` nesta folha: o resultado dele não muda.
1b. **Gancho para a folha `factory-no-painel` (corre ao lado):** o componente `Quadro` aceita a prop opcional `passa?: (item) => boolean` e a entrega à coluna, que a entrega ao `useColuna`. O que se mostra e se conta sai dos que passam: total, a frase embaixo dele, Ver todas, o filtro de texto e a coluna de erro vazia. `numeros`, `emOrdem`, o trecho mandado ao mover e a posição dita no vão continuam da coluna inteira. Sem `passa`, tudo igual a hoje. Se `factoryId` e `revisaoDe` já estiverem no painel-v1, preserve-os (tipos e pé) e o filtro por factory do Dashboard.
1c. **A parte 1 da 243 (`factory-no-painel`) já está na base e muda `Quadro.tsx`:** `Quadro` recebe `factory` e `semNada`; `ColunaQuadro` usa `vistaDe(c, factory)` e `daFactory` para o que se mostra e se conta (`daqui`, total, resumo, anel, vazia, revisão por `revisaoDe`); `CartaoQuadro` e `Lista` levam `factory` para os links (`comFactory`). Nada disso pode mudar de resultado. O gancho `passa?` de `useColuna` é por onde o Dashboard entrega o filtro da factory (`i.factoryId === factory`); `numeros`, `emOrdem` e o trecho continuam da coluna inteira. A `face` do Dashboard passa `emAndamento` e `factory`.
2. **Base:** `origin/painel-v1` já com a folha `agora-na-tela-c2` (tarefa 257): `Lista` recebe `emAndamento`, `CartaoQuadro` recebe `emAndamento` e `Meta` recebe `passo`. Preserve os três; a `face` do Dashboard leva `emAndamento`.
3. **Ordem dos hooks:** `useOrdem`, `useFala`, `useColuna` e `useCabem` são chamados em ordem fixa dentro de `Quadro()` e de `ColunaQuadro`. Mover a chamada de lugar, ou puxar um `if` antes de um hook, quebra o React. Manter a ordem de hoje.
4. `useArrasto` só pega quem tem `data-testid="quadro-cartao"`. O cartão continua com ele, dentro de `face`.
5. `alvo` procura pelo número do cartão: limite a busca à célula (`secao.current`), como hoje.
6. `setParada` é por coluna: a coluna inteira para com o cartão na mão, como hoje.
7. `useCabem` mede `secao.current` e `.quadro-lista`: a `section` continua em `ColunaQuadro`, e a ref `secao` passa para `useColuna`. Não mude de elemento.
8. `Lista` genérica: a saída de marcação tem de ficar igual, com os mesmos `data-testid`, `data-item`, `data-grupo` e `data-confirma`. Qualquer diferença de atributo quebra os testes antigos.
9. `agile-pecas.tsx` não cria texto novo. Se `conta` ou outra peça chama `t(...)`, a chave já existe em alguma tabela; não crie chave nova aqui.
10. `next-env.d.ts` é regravado pelo `npm run build`: não leve essa mudança no commit. Rode `npm run build` antes dos testes de tela.
11. O repositório é público. Esta folha não põe dado real em teste, commit ou mensagem; os dados dos testes antigos não mudam.
12. O eval_2 passa de 3 min de navegador. O motivo está em Success Criteria; não corte casos para caber no tempo.

## Context
- Base: `origin/painel-v1` com `agora-na-tela-c2`.
- `Quadro.tsx` hoje exporta só `resumo` e `Quadro`. `Lista`, `Marcado` e `padrao` são funções do módulo, sem export. `ColunaQuadro`, `CartaoQuadro`, `Meta` e `camposDe` também são do módulo.
- `Agile.tsx` tem `"use client"` na primeira linha, e define `Icone`, `Fala`, `Sinal`, `iniciais`, `realca`, `semAcento`, `conta`, `NOMES`, `ICONES`, `PontosDaHistoria`, e importa `contagem` de `./format`.
- `Conversa.tsx` importa `Icone, Sinal, iniciais` de `./Agile`.
- Dependências: folha 1 (`agile-lugar`) já está no `painel-v1`. A folha 2 entra antes da 243.
- Os testes antigos estão no `painel-v1` com estes nomes, em `tests/e2e/`: `cartao-arrasta.spec.ts` (9 casos, pelo item I), `tira-do-quadro.spec.ts` (10), `filtro-na-coluna.spec.ts` (5), `quadro-tela.spec.ts` (12), `agile-epicos.spec.ts` (15), mais `quadro-aberto.spec.ts`, `quadro-cabe.spec.ts` e `quadro-espera.spec.ts`, que o item I não conta. Juntos passam de 3 min de navegador.

## Sem prova
- Marcação e estilo iguais, além dos `data-testid`, textos e atributos que os testes antigos olham: nenhuma eval compara o HTML inteiro. O revisor confere o diff: só movimento de código, sem alteração de atributo, classe ou texto.
- Arrastar, teclado e leitor de tela nas peças: os testes antigos cobrem o caminho do mouse. Não há eval nova de teclado nesta folha.
- Nenhuma foto nem nota de desenho nesta folha: o desenho do quadro da aba Agile é da folha 3.

## Ciclo anterior

- causa: eval contava cartoes antes de a conexao ao vivo abrir e a 243 mudou a base
- correcao: base nova com a parte 1 da 243, casos de volta no eval
- skill: factory-licoes

## Goal
As peças do quadro do Dashboard (`useOrdem`, `useFala`, `useColuna`, `CabecaColuna`, `AbasDoQuadro`, `Lista`, `Marcado`, `padrao`, e as de `agile-pecas.tsx`) ficam exportadas e são usadas pelo Dashboard, sem mudar conta, marcação nem texto; o único estilo que muda é o da B-7.

## Mensagens esperadas na base
- eval_1: PQ-1 e PQ-2 falham (arquivo e exportações não existem).
- eval_2: AG-2 e AG-3 falham na base (675 em vez de 649). `npm run build` passa e os testes antigos passam também na base, menos QT-2, QT-3, QT-8 e CB-4, que já falham no painel-v1 e ficam fora. Isto é uma guarda de regressão, não a prova de entrega: a prova de entrega é o eval_1.

## Rótulos
Nenhum texto novo. Nenhuma chave nova em `src/i18n` nem em `src/lib/idioma.ts`. `idioma.spec.ts` e `static.spec.ts` confirmam que nada solto apareceu.

## Bordas
- entrada: coluna sem cartões e `passa` ausente: todos passam (tests/e2e/filtro-na-coluna.spec.ts, eval_2)
- legado: `Conversa.tsx` segue importando de `./Agile` (tests/unit/pecas-do-quadro.spec.ts, eval_1)
- colisao: n/a — só muda de lugar código que já existe; nenhum nome novo de dado
- tempo: cartão com a mão e dado novo seguem iguais (tests/e2e/cartao-arrasta.spec.ts, eval_2)
- falha: gravação que falha segue igual (tests/e2e/cartao-arrasta.spec.ts, eval_2)
- real: n/a — conferido pela SUPERVISORA na prévia, sem mexer em cartão

## Success Criteria

```bash
# eval_1: as exportações, o typecheck (cobre Conversa.tsx) e a unidade de idioma e static
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 150 npm run typecheck 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/pecas-do-quadro.spec.ts tests/unit/factory-no-quadro.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: build e os oito testes antigos do item I, sem mudar uma linha. Sem timeout: o motivo de passar de 3 min é que a parte 2 muda as peças por baixo de todos os quadros, e cortar caso esconde regressão (são mais de 3 min de navegador).
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao-arrasta.spec.ts tests/e2e/tira-do-quadro.spec.ts tests/e2e/filtro-na-coluna.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/quadro-aberto.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/quadro-espera.spec.ts tests/e2e/agile-epicos.spec.ts tests/e2e/factory-no-painel.spec.ts --grep-invert "QT-2:|QT-3:|QT-8:|CB-4: com 25" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as exportações de C existem em Quadro.tsx e agile-pecas.tsx; typecheck (cobre Conversa.tsx); idioma e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-6]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build e os oito testes antigos do item I (cartao-arrasta, tira-do-quadro, filtro-na-coluna, quadro-tela, quadro-aberto, quadro-cabe, quadro-espera, agile-epicos), sem mudar uma linha"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-6, B-7]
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
  required_tools: [git, bash, node]
  timeout_minutes: 45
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

## Papéis
- supervisor: Diana | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
