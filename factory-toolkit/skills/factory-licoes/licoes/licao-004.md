# Lição didática 004

- Guarde roteiros de preparação em armazenamento durável autorizado. Aguarde o aceite terminar antes de alterar a árvore do supervisor; use worktree separado quando necessário.
- Faça lint dos testes de contrato antes de assinar, pois o executor não poderá corrigir testes fora do escopo.
- Encadeie portões com tratamento explícito de erro; não masque o código de saída com filtros de texto.
- Rode build antes de testes que dependem do artefato compilado e confira o ambiente usado no CI.
- Mantenha arquivos de ferramentas locais fora do diff e use diretório temporário exclusivo por execução.
- Ao retomar um ciclo, force uma execução nova e confirme o identificador retornado antes de agir sobre resultados antigos.
- Faça commit do contrato e dos testes antes do loop; valide árvore limpa, base correta e arquivos de vínculo versionados.
- Declare arquivos novos e existentes nas categorias corretas do escopo. Inspecione sobras não rastreadas antes de iniciar outro ciclo.
