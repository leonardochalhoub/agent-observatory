# Lição didática 051

- **Relógio:** derive `folha.py inicio --ha` de uma fonte de tempo verificável; não estime no chute. Uma estimativa inflada pode consumir o limite antes do bind.
- **Testes de contrato antes do bind:** se o eval aponta para testes novos, o supervisor deve criar e commitar esses testes antes de iniciar o loop.
- **Embeds PostgREST:** uma tabela com mais de uma FK para `profiles` exige `profiles!<coluna>(...)`; mocks unitários podem não detectar a ambiguidade, então cubra a consulta com teste de integração e fixture sintética.
- **Spec:** `[pedido: "..."]` precisa ser trecho literal contíguo do Pedido (sem reticências); `## Papéis` exige linha `juiz:` com especialista do catálogo.
- **Chromium do e2e:** se uma biblioteca de sistema estiver ausente, configure `LD_LIBRARY_PATH` para a pasta temporária que contém a biblioteca; não grave caminhos pessoais no spec.
- **Teste corrigido depois do bind pode ampliar o blast radius.** Rode o teste novo e confira mocks contra a implementação antes do bind; mantenha no contrato os testes da folha atual.
