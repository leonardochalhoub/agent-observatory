# Lição didática 079

- **Falha:** a folha `exemplo-executor` parou depois de quatro tentativas iguais. O código passava no `eval_1`; o
  `eval_2` rodava `bin/test_node_modules.py`, que chama o `cvg` e herdava do laço a pasta de specs. Fora do laço, passava.
- **Por quê:** o laço e o `folha.py aceite` exportam `TASKSPEC_BACKLOG_DIR`, `TASKSPEC_WORKSPACE_ROOT` e
  `TASKSPEC_ACCEPTANCE_DIR` para o eval. Quem chama `cvg` ou `taskspec` dentro dele procura o spec no lugar errado.
- **Regra ao escrever o spec:** prove cada teste do eval, os antigos também, com essas três variáveis apontadas para uma
  pasta qualquer. O que falhar roda com `env -u TASKSPEC_BACKLOG_DIR -u TASKSPEC_WORKSPACE_ROOT -u TASKSPEC_ACCEPTANCE_DIR`.
- **Regra ao escrever o teste:** teste que chama `cvg` limpa também essas variáveis (a lição 074 falava só de `CVG_*`).
- **Sinal de que o erro é do pedido:** a mesma falha em duas tentativas, num teste que o contrato não manda mudar. Parar
  ali: as duas seguintes gastaram tempo, e o worker ainda abriu um desvio no motor para o teste passar.
