# Lição didática 068

- **Arquivos-fonte necessários ao executor** devem estar versionados antes do bind, nunca apenas em diretório temporário. Use fontes sintéticas ou licenciadas e divida folhas grandes por tipo de artefato.
- Eval que lista o teste novo junto de existentes passa no NO_OP (vitest ignora arquivo inexistente): rode o teste novo sozinho e primeiro. Heurística "existence-only" do gate recusa `test -f`/`grep`.
- Reassinar e rebindar na mesma branch deixa dois commits de bind e o aceite dá `BLAST_RADIUS`: ache o spec final, reset --soft e recomite 1 spec + 1 bind + código antes do aceite.
- Folha com mais de ~6 arquivos novos e conversão numérica (path SVG) não cabe em S: quebre em uma folha por tipo (copiar fonte, glifo próprio).

