---
id: T-20261222-relatorios-contas
title: "Contas dos seis relatórios do Agile, sem tela"
titulo: "Contas dos seis relatórios do Agile"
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
  - src/lib/relatorios.ts
creates_paths:
  - tests/unit/relatorios.spec.ts
source_note: "F18a relatorios-contas"
created: 2026-12-24T20:51:04Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/relatorios.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Breno | especialista-dados-ts.

# Contas dos seis relatórios do Agile (sem tela)

## Pedido do dono

- "Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management"
- "Quero isso bem completo"
- "seis relatórios: histórias em cada situação, entregas por dia, quanto custa cada tamanho, do pedido ao fim, há quanto tempo está aberto e onde está o que falta. Todo gráfico começa no zero e tem a tabela ao lado." (proposta aprovada)

Esta folha é só a conta. A tela, a rota e os textos são da folha 2. Base: `painel-v1`.

## Goal

Um arquivo, `src/lib/relatorios.ts`, com as seis contas e a grade do eixo, puras, traduzidas da referência `contas.mjs` (em `tests/fixtures/agile-relatorios/`) para TypeScript, sem mudar conta nenhuma. Sem tela, sem rota, sem texto de tela, sem idioma, sem cor.

## Context

- Referência: `tests/fixtures/agile-relatorios/contas.mjs`. Ela manda nos números quando a marcação divergir. As três horas fixas dela são só da referência: o dia é o de Brasília.
- Números esperados: `tests/fixtures/agile-relatorios/esperado.json`, com a cena inventada de `cena.json` (relógio em 24/12/2026 12:00).
- Dia de Brasília: `src/lib/period.ts`, `periodRange("dia", agora).from` (meia-noite) e `bucketKey(instante, "day")` (chave). Só importar esses dois.
- Regra do "9 em 10": a mesma de `src/server/contas-tarefas.ts` (`quantil`, interpolação na posição (n − 1) × p). Copiar a regra, não importar o arquivo do servidor. O comentário no código diz de onde vem.
- Tipo `Historia` de `src/server/agile/arvore.ts`: só `import type`, nunca valor. Se for mais simples, usar `Pick<Historia, "numero" | "epico" | "coluna" | "pontos" | "terminadaEm">`.
- Tempos em milissegundos desde a época (número). `terminadaEm` é texto ISO, lido com `Date.parse`.

Tipos que o arquivo declara e exporta (a folha 2 os importa; não existe `src/server/agile/trabalho.ts` ainda):

```ts
type Passagem = readonly [de: number, ate: number | null, estado: "planejada" | "andamento" | "esperando" | "concluida" | "cancelada"];
type Passagens = Readonly<Record<string, readonly Passagem[]>>;
```

Entradas: `historias` (sem canceladas: ver B-10), `passagens`, `agora` (ms), `custos` (US$ por número de história, sem a chave = sem custo), `epicos` (só com `chave`).

## Behavior

- **B-1** — `porSituacao(historias, passagens, agora)` (relatório 1, R-2): `inicio` é o menor primeiro pedido; `amostras` são 97 instantes iguais de `inicio` até `agora`, e o último é `agora`; `dias` começa com `agora` (dia `null`) e depois traz o fim de cada dia de Brasília até `inicio`, do mais novo para o mais velho. Conta concluida, andamento, esperando e planejada; cancelada não conta. Sem nenhuma passagem: `inicio` null e listas vazias. [pedido: "histórias em cada situação"] Prova: eval_1 (relatório 1 de `esperado.json`).
- **B-2** — `porDia(historias, passagens, agora)` (relatório 2, R-3): um item por dia dos últimos 31 (menos se o primeiro pedido é mais novo), do mais velho para o mais novo, com `historias` e `pontos` das prontas cujo `terminadaEm` cai no dia. `mediana` é a das histórias por dia sem hoje; se só há hoje, é a de hoje. Sem nenhum dia, `mediana` é 0, como em `contas.mjs` (nunca `NaN`). [pedido: "entregas por dia"] Prova: eval_1 (relatório 2, incluindo 31 colunas com 60 dias de histórico).
- **B-3** — O dia é o de Brasília: a meia-noite e a chave vêm de `src/lib/period.ts`; nenhuma hora fixa no código e nenhum passo fixo de 24 h assumido como verdade. [pedido: "entregas por dia"] Prova: eval_1 (o relatório 2 bate com `esperado.json` nas datas 13/12, 19/12, 22/12 e 23/12).
- **B-4** — `porTamanho(historias, custos)` (relatório 3, R-4): tamanhos 1, 2, 3, 5, 8, 13 e 21, nessa ordem; só prontas com custo maior que zero; `{ pontos, n, mediana }`; tamanho sem nenhuma conta não aparece (nunca zero). Mediana, não média. [pedido: "quanto custa cada tamanho"] Prova: eval_1 (tamanhos 1, 3, 5 e 8 com os números de `esperado.json`; 13 e 21 ausentes).
- **B-5** — `doPedidoAoFim(historias, passagens)` (relatório 4, R-5): prontas com primeiro pedido e `terminadaEm`; tempo = `terminadaEm` − primeiro pedido, nunca negativo; devolve `{ n, mediana, noveEmDez, faixas }` com faixas de até 1 h, até 1 dia e mais. Sem nenhuma pronta: `null`. [pedido: "do pedido ao fim"] Prova: eval_1 (Todas e Padaria de `esperado.json`).
- **B-6** — `noveEmDez(valores)`: `null` com menos de dez; senão interpola na posição (n − 1) × 0,9 e arredonda para o milissegundo, como `contas.mjs`. Nove prontas dão `null`; dez dão número (D4). [pedido: "do pedido ao fim"] Prova: eval_1 (9 e 10 prontas, nos casos de unidade à parte).
- **B-7** — `abertas(historias, passagens, agora)` (relatório 5, R-6): as que não estão concluídas e têm primeiro pedido; idade = `agora` − primeiro pedido; faixas até 1 dia, até 3, até 7 e mais, cada uma em uma só (idade negativa cai na primeira); `velhas` são as cinco mais antigas, com empate pelo número menor. Sem nenhuma aberta: `n` 0 e faixas de zero, sem apagar nada. [pedido: "há quanto tempo está aberto"] Prova: eval_1 (12 abertas em 3, 2, 5 e 2; a mais antiga é a 70, com 23 d 3 h).
- **B-8** — `oQueFalta(historias, epicos)` (relatório 6, R-7): por épico, `total` (pontos de todas as histórias dele) e `falta` (total menos pontos das prontas); só `falta` maior que zero; ordem de `falta` do maior para o menor, com empate pelo número do épico (menor primeiro); no máximo oito. Histórias sem épico não entram. [pedido: "onde está o que falta"] Prova: eval_1 (sete épicos de `esperado.json`; com dez abertos, aparecem oito).
- **B-9** — `grade(max, n)` (R-8): `{ passo, topo }`, em que o passo é 1, 2, 5 ou 10 vezes uma potência de dez, com no máximo `n` linhas, e o topo é o primeiro múltiplo do passo que cobre `max`. `max` menor que 1 conta como 1. Nunca `NaN`. [pedido: "Todo gráfico começa no zero"] Prova: eval_1 (os sete casos de unidade da grade).
- **B-10** — `historias` entram já sem as canceladas (`coluna === null`), como em `contas.mjs`: quem chama filtra. Com as duas canceladas da cena filtradas, os números são os de `esperado.json`. [pedido: "seis relatórios: histórias em cada situação"] Prova: eval_1.
- **B-11** — Lista vazia e dado faltando nunca dão `NaN`, `Infinity` nem zero onde falta dado: nada de `Math.min()` de lista vazia; história sem passagem fica fora de 1, 4 e 5, e conta em 2 (se tem `terminadaEm`), em 3 e em 6; pronta sem `terminadaEm` fica fora de 2 e 4; pronta sem pontos não entra em 3 e vale zero em 2 e 6; duração negativa fica fora de 4. Sem nenhuma história: o relatório fica vazio e a tela diz isso (folha 2). [pedido: "seis relatórios: do pedido ao fim e há quanto tempo está aberto"] Prova: eval_1 (lista vazia, história sem passagem, primeiro pedido há 60 dias).
- **B-12** — Tipos e exportações: `Passagem`, `Passagens` e as funções `porSituacao`, `porDia`, `porTamanho`, `doPedidoAoFim`, `abertas`, `oQueFalta`, `grade`, `mediana` e `noveEmDez` são exportadas com esses nomes; nenhum import de valor de `src/server`; o arquivo compila sem `any` novo. [pedido: "Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management"] Prova: eval_1 (typecheck e a unidade que importa tudo).

## Onde mexer

1. `src/lib/relatorios.ts` (novo): as funções e os tipos do Behavior, com o comentário que diz de onde vem cada regra (contas.mjs e a regra do FinOps).
2. Nenhum outro arquivo de produto. `tests/unit/relatorios.spec.ts` já existe e não é editado.

## Bordas

- entrada: história sem ponto (`pontos` null) fica fora de 3, vale zero em 2 e 6; `custos` sem a chave da história não tem custo (fora de 3); épico sem história não aparece em 6. Título e nome de épico não entram nas contas (são da tela), então não há tratamento aqui. (tests/unit/relatorios.spec.ts, eval_1)
- legado: pronta sem `terminadaEm` fica fora de 2 e 4; duração negativa fica fora de 4. (tests/unit/relatorios.spec.ts, eval_1)
- colisao: n/a nesta folha: não tocar `Agile.tsx` nem `ComoTrabalhamos.tsx`; a folha 2 junta as visões.
- tempo: primeiro pedido hoje (uma coluna só, e a mediana é a de hoje); passagem que termina em meia-noite em ponto (o estado é o da passagem seguinte, como em `contas.mjs`); `agora` menor que a última passagem (relógio que volta): idade negativa cai na primeira faixa, sem erro. (tests/unit/relatorios.spec.ts, eval_1)
- falha: n/a nesta folha: funções puras, sem rota e sem rede. A falha da rota é da folha 2.
- real: n/a aqui. A conta com dados de verdade fica fora do repositório e a folha 2 a confere.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f src/lib/relatorios.ts && test -f tests/unit/relatorios.spec.ts && timeout 60 npm run typecheck 2>&1 | tail -40 && timeout 50 npx vitest run tests/unit/relatorios.spec.ts 2>&1 | tail -40
}
```

## Armadilhas

1. `Math.min(...[])` dá `Infinity` e com `NaN` o gráfico some sem erro: guardar a lista vazia antes de calcular o primeiro pedido.
2. A regra do "9 em 10" tem de dar `null` com nove prontas e número com dez: testar os dois lados.
3. Frase com número se testa com cena em que os números parecidos são diferentes (prontas e histórias totais): a unidade já separa esses casos.
4. Não filtre canceladas dentro das funções: quem chama filtra (B-10).
5. `contas.mjs` usa horas fixas só na referência. Copiar a conta, não a hora.

## Do-Not-Touch (arquivo por arquivo)

- `src/components/Relatorios.tsx`
- `src/components/relatorios.css`
- `src/i18n/agile-relatorios.json`
- `src/lib/idioma.ts`
- `src/lib/period.ts`
- `src/lib/passagens.ts`
- `src/components/Agile.tsx`
- `src/components/ComoTrabalhamos.tsx`
- `src/server/agile/arvore.ts`
- `src/server/agile/trabalho.ts`
- `src/server/contas-tarefas.ts`
- `tests/fixtures/agile-relatorios/contas.mjs`
- `tests/fixtures/agile-relatorios/cena.json`
- `tests/fixtures/agile-relatorios/esperado.json`
- `tests/fixtures/agile-relatorios/agile-relatorios.json`
- `tests/fixtures/agile-relatorios/marcacao-relatorios.txt`
- `tests/fixtures/agile-relatorios/relatorios.css`

## Open Questions

- Worker escolhido por precedente da folha de dados em TypeScript (Breno); a supervisora pode trocar antes do bind.
- Se a folha 2 precisar de um tipo que esta folha não exporta, ela o acrescenta em outra folha; esta não muda depois da assinatura.

## Rollback Plan

Apagar `src/lib/relatorios.ts`; nenhum outro arquivo muda. Estacionar com o contexto do erro.

## Observability Hooks

(none)

## Anti-Patterns

- editar `tests/unit/relatorios.spec.ts` ou qualquer arquivo de `tests/fixtures/agile-relatorios/`
- criar componente, rota, texto de tela, cor ou idioma nesta folha
- importar valor de `src/server` ou de um adaptador
- trocar a regra de `contas.mjs` por uma média, por horas fixas ou por zero no lugar de falta de dado
- rodar build ou subir a tela para provar a conta

## Mensagens esperadas na base

- Sem `src/lib/relatorios.ts`: o teste de unidade falha por módulo ausente (vermelho).
- Com o arquivo e a conta errada (média no lugar de mediana, dia com 24 h fixas): os números de `esperado.json` falham.

## Sem prova

- Tela, idioma, leitor de tela, tempo de resposta: folha 2.
- Dados de verdade: fora do repositório; folha 2 confere.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e unidade de tests/unit/relatorios.spec.ts (números de esperado.json, grade, 9 em 10, canceladas, lista vazia)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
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
```

## Papéis
- supervisor: Yara | agentspec:architect:genai-architect
- worker: Breno | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
