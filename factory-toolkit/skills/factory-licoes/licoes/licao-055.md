# Lição didática 055

- **Juiz de fidelidade dos números** (`bin/juiz_fidelidade.py --task <id> --artefato <relatorio.md> --consulta <helper somente leitura>`):
  um juiz independente refaz consultas em uma pasta temporária e compara os resultados com o relatório. O pedido
  inclui as frases do verificador do `cvg`; a saída usa `reasoning …` e `CHECK_VERIFY=UPHELD|REFUTED`, formato
  consumido pelo painel. O `cvg verify` (tipo código e SQL) só lê o diff: mantenha claras as funções distintas.
  Falta automatizar a cobertura desse fluxo.
- **Execute o juiz antes do aceite.** O aceite acrescenta metadados e recibos ao diff, que podem ser classificados
  como alterações fora do escopo da intenção.
- **Julgue antes de incluir o eval de outra folha:** arquivos alheios ao escopo podem contaminar o diff avaliado.
- **`folha.py fundo` reutiliza logs pelo nome interno** (`aceite-<id>`): ao repetir uma avaliação, use `--de-novo`
  ou remova apenas o estado obsoleto correspondente para não reutilizar um resultado anterior.
- **Escada de execução:** após uma falha, use a próxima configuração de modelo/esforço prevista pelo processo;
  não repita cegamente a mesma configuração. Se não houver progresso, estacione a folha.
- **Uma guarda de SQL somente leitura não deve virar parser.** Valide a propriedade de segurança (uma instrução,
  apenas SELECT/WITH/SHOW/DESCRIBE e nenhuma palavra de escrita fora de comentário ou literal); deixe a sintaxe
  inválida para o servidor rejeitar.
- **Checagem de qualidade em SQL: teste com mutantes** (NULL, denominador zero, chave duplicada nas duas pontas,
  junção dirigida só por um lado) em dados sintéticos `VALUES`; oráculo só no dado sintético não pega NULL-safety.

