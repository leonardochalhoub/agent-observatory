# Lição didática 032

- O relógio foi ligado com o spec em XS (<data> min); o `validate` avisou "8 write paths, mis-sized" e o spec virou S,
  mas o estado guardava `size: XS` e o `inicio` de novo não recalculava. Somado ao `--ha 13` da leitura, o aceite
  (loop já `LOCAL_SETTLED` em 1 tentativa) foi cortado em 20 min e a folha abriu `-c2`.
- **Correção:** `folha.py inicio` (e todo comando que liga o relógio) relê o `effort` do spec e recalcula o teto.
- **Regra:** antes do `inicio`, rode `cvg tasks validate`: folha com mais de 1 caminho de escrita não é XS. Escolha
  o tamanho antes de ligar o relógio; `--ha` não inclui a leitura comum da tarefa.

