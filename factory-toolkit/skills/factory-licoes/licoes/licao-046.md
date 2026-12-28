# Lição didática 046

- **Reproduza o defeito do screenshot no mesmo contêiner:** a lista real na página Execuções media 60 px; o item de 1740 px estava na coluna de 280 a 320 px da execução aberta (`/?run=N`, mesmo componente). Fixture de nomes longos (título sem espaço, projeto de 70+ caracteres, todos os selos) no contêiner certo, e os testes da página larga ficam de guarda. Layout que depende da coluna usa `@container`, não `@media`.
- **`Range` conta o retângulo de texto escondido por recorte (sr-only):** esconda a palavra do selo com `font-size: 0`. A altura de uma linha de lista vem do maior alvo (botão do custo com `min-height: 24px`), não do `line-height`.
- **Mover conteúdo para uma aba contradiz testes que abrem o painel e esperam o conteúdo antigo à vista** (11 testes em 7 arquivos): migre no spec com um helper, e rode os arquivos migrados no protótipo depois de migrar (a suíte da área achou todos menos 1).
- **Suíte da área do protótipo:** quando a suíte é extensa, execute-a antes do bind ou durante a escrita do executor, nunca durante a liquidação.
- **Nunca `pkill -f` nem `kill $(ps | grep nome)`:** matou a prévia (unit transitório só volta com o `previa.sh`) e o próprio shell (exit 144). `node_modules` por symlink quebra o build do Turbopack no worktree do protótipo: `cp -al`. `bind.sh` com o cadeado ocupado passa de 120 s: rode em `nohup`. A `Bordas` pede `entrada`, `tempo` e `real` como `n/a — motivo` ou arquivo de teste.


