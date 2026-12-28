# Lição didática 029

- Regra de comportamento que muda: `grep` nos datasets dourados (`factory/golden/`) antes de assinar; um caso
  fixando a regra antiga parou o loop com `STALLED`.
- Regra que altera o dado gravado (normalizar, formatar, renomear): antes de assinar, `grep` nos fixtures e
  helpers do e2e pelos valores que a regra muda, ponha o arquivo do e2e em `touches_paths` e ajuste a
  expectativa na mesma folha (contexto de exemplo nomes-normalizados, <data>: o cadastro de teste digita
  `caio-teste`/`De Teste`, que passou a ir ao banco como `Caio-Teste de Teste`; o `selectOption` por rótulo
  exato quebrou só no e2e, depois do aceite, com `e2e/**` no Do-Not-Touch, e o ajuste entrou fora da folha).
  A busca por nome do Playwright (`getByRole(..., { name })`) não diferencia maiúsculas: só o rótulo exato acusou.
- Regra que muda também muda o que depende dela: a tarefa passou a contar numa factory e a execução continuou no projeto onde rodou, e o total por projeto saiu errado. Confira os totais lado a lado com uma amostra (<data>).
- Dado guardado antigo (dourado, fixture) mente sem avisar: uma tarefa nova, ausente dele, deixou o gráfico em branco. O ensaio refaz o dado antes de rodar (<data>).

