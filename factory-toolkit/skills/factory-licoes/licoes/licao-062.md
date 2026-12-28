# Lição didática 062

- **Folhas com eval e2e pesado precisam de estimativa que inclua bind, tentativa e settlement.** Cada etapa pode
  executar os evals; use o histórico agregado de folhas do mesmo tamanho para definir um piso para `folha.py`, sem
  registrar duração de uma execução específica. Evals que só guardam comportamento (por exemplo, testes migrados)
  podem usar `-g` para executar o conjunto mínimo.
- **Nunca rode e2e em paralelo a `gate --stamp` nem a `cvg bind`:** eles esperam o mesmo `flock`, e a espera some dentro do relógio. E2e de outros projetos (loops de outros repositórios) também disputam o cadeado.
- **`folha.py fundo` olha todas as folhas abertas da mesma raiz:** estado obsoleto de outra folha pode causar `PARAR`.
  Feche a folha com `fim` ou remova somente o arquivo de estado obsoleto antes de iniciar outra.
- **O aceite roda no branch da tarefa** (`git switch task/<slug>`), não no do supervisor: no do supervisor o eval roda sem o código e dá `EVAL_FAILED`.
- **Script de espera:** use `--de-novo` apenas ao iniciar `fundo`; encerrar o script pai pode deixar `cvg bind` ativo, então identifique e encerre o processo filho pelo PID quando necessário. `preflight` falha se o clone de uso está atrás de `origin/main`; atualize-o antes de continuar.
- **Ciclo seguinte parte do diff anterior:** uma folha estacionada pode deixar um patch reaproveitável; `-d` aplica o patch e
  executa os evals, evitando recomeçar a implementação. Comportamentos que a base já cumpre ficam como testes de guarda
  em uma folha relacionada, em vez de abrir uma folha sem mudança-alvo.
- **Fixture de despacho:** use ids sintéticos no formato `ctx_<hex>`; a árvore da API pode aceitar qualquer id, enquanto
  a tela pode limitar a abertura a raízes e itens com relação de spawn. Cubra a diferença com fixtures inventadas.

