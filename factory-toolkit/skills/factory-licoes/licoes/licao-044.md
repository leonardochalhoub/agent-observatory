# Lição didática 044

- Quando duas folhas mexem na mesma prop (uma declara no componente, outra passa na página), a que **declara** vai primeiro. A spec da que passa nunca manda tocar o arquivo da outra: foi o que gerou `CHECK_PATH_POLICY=FAIL` (worker saiu do `touches_paths`).
- Nunca intercalar folhas entre o bind e o aceite de uma delas: o `aceite --base <bind>` enxerga os commits da outra como `BLAST_RADIUS`. Feche (aceite + `fim`) cada folha antes de abrir a próxima, ou refaça o ciclo (`-c2`) depois de reverter o código.
- Teto de caminhos: folha S aceita no máximo 2 caminhos de escrita (spec + teste contam). Spec com 3+ caminhos já nasce quebrada em `cvg tasks gate --stamp`; fatie antes.
- Contrato novo pode quebrar teste antigo (ex.: "receitas são entradas" assumia só receita_bruta): rode a suíte do arquivo de teste inteiro antes de assinar, e corrija o teste antigo no commit do contrato, não deixe o worker estagnar.
- `folha.py inicio --ha N` grava o relógio uma vez e não recua: não passe `--ha` maior que o tempo real da folha (o ciclo nasce no limite duro).
- **Duas folhas no mesmo arquivo:** a folha que cria a peça deve definir o encaixe; a outra apenas a utiliza. Antes de aguardar uma dependência, confira se o arquivo compartilhado torna o corte inviável.

