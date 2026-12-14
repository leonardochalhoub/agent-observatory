# e2e-verde: fatia a aceita; a folha inteira está parada

Base `painel-v1` e6ff842: 46 ok, 23 falham. Depois da fatia a: 48 ok (2 testes novos), as mesmas 23 falham; a suíte roda em 2,6 min (antes não terminava em 9).
Nenhuma das 23 é teste desatualizado por inteiro: todas pedem telas do contrato que `painel-v1` nunca teve. Sondagem pulando o clique em `tab-arquitetura`:

| Falta | Testes | Folha do TASKPLAN | Tipo |
|---|---|---|---|
| cartão `agent-card`, `node-own-usd` | cartao (5), rede, tema, tempo (2), vazamento | 11 | tela não construída |
| painel `detail` e abas | detalhe, idioma, hostil, vazamento | 14 | tela não construída |
| abas `tab-linha`/`tab-tabela`, três zonas | layout, idioma, totais, hostil | 14, 18, 20 | tela não construída |
| SSE no navegador | ao-vivo | 15 | tela não construída |
| `data-status`, `edge`, `node-group` | grafo, tempo (aberta), procedencia (cartões), sem-dado (2) | sem folha própria | defeito: contrato não cumprido |
| contagem e selos fora de `data-metric` na lista | procedencia (solo-main, codex-main) | 13 | teste desatualizado nesse passo: o dono pediu contagem e selos (spec exec-lista-c2 B-2, B-3); depois ainda falham nas telas acima |

Próximas fatias (XS/S): b = `data-status`/`edge` no grafo; c = `node-group`; d = passo "lista" do E-PROV conforme exec-lista; depois 11, 14, 15, 18, 20, e só então a suíte fecha. A folha 13 depende delas, não só da 09.
Todos os testes passam por `openRun`, que clica `tab-arquitetura`: nenhum vira verde antes das abas existirem.

## Fatia c (grafo-c)

`node-group` não será feito: regra do dono é um nó por agente, nunca agrupado. Estão **desatualizados** nesse ponto `grafo.spec.ts` (E-ARCH, "6 iguais viram grupo"), `cartao.spec.ts` (cartão do grupo) e `procedencia.spec.ts` (grupo recolhido e cartão do grupo); ficam como estão até as telas que eles pedem existirem, e devem então passar a exigir 6 nós. O que vale está em `grafo-um-no.spec.ts`.

## Fatia d (grafo-d)

Passo "lista" do E-PROV agora segue exec-lista (contagem e selos) e passa; o teste segue vermelho em `tab-arquitetura`. Regra do dono: nenhum dado duplicado na mesma tela. `graph-total` e `graph-judges` só aparecem com valor que nenhum cartão mostra; "Total das chamadas" perdeu o custo e some com uma chamada só. E2E: 61 ok, 23 falham (telas não construídas).

## Fatia detalhe-a

`/?run=` tem a aba Arquitetura (`tab-arquitetura`); passo de julgamento sem veredito e temperatura, agente de uma chamada sem custo no passo, "1 execução". E2E: 65 ok, 23 falham; nenhuma para mais em `tab-arquitetura`. Agora param em `agent-card` (maioria), `detail`, `tab-linha`, `node-own-usd`, `node-group` e nas métricas `data-metric` do grafo (procedencia).

Próximas folhas (uma por Task-Spec, ainda não assinadas), nesta ordem:

| Folha | Tam | Só isto |
|---|---|---|
| cartao-a | S | `agent-card` por hover, foco e toque; Esc e toque fora fecham (cartao E-CARD-1) |
| cartao-b | S | `node-own-usd` e `data-metric` no cartão do nó, sem repetir o valor em outra parte |
| cartao-c | XS | cartão com filhos: próprio e com os filhos (E-CARD-2) |
| detalhe-b | S | painel `detail` ao clicar no nó, abas `detail-tab-contexto` e `io` |
| detalhe-c | S | abas `decisoes` e `tokens` |
| linha-a | S | aba `tab-linha` (linha do tempo) |
| tabela-a | S | aba `tab-tabela` |
