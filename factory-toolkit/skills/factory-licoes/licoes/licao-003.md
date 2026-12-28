# Lição didática 003

- Compare cada teste de interface com o desenho aprovado antes de assinar: texto, ordem, foco e destino de cada ação.
- Para documentos, permita avaliação por existência somente quando o contrato autorizar; confira também âncoras de conteúdo para detectar remoções.
- Evite fixar uma versão literal em testes de comportamento antigo. A versão centralizada deve ser atualizada apenas pela mudança que a altera.
- Ajuste o tamanho da unidade antes de vinculá-la e execute cada portão separadamente para preservar o código de saída.
- Mudanças em arquivos protegidos devem ser preparadas pelo supervisor e declaradas no escopo antes do vínculo.
- Testes de banco devem rodar com privilégios equivalentes aos reais e em banco recriado do zero. Asserte efeitos observáveis, não apenas erros de permissão.
- Mantenha avaliações focadas durante o ciclo e faça a conferência ampla no ponto previsto pelo fluxo. Inclua testes de tipos, escopo e papéis vizinhos.
- Compare somente colunas existentes ao verificar compatibilidade e valide separadamente as novas colunas. Atualizações de inventário devem acompanhar migrations.
- Gates que leem YAML ou JSON devem usar parsers estruturados. Para texto livre, prefira campos explícitos em vez de ampliar regex a cada borda.
- Cada propriedade precisa de contraexemplo que falhe na implementação incorreta. Ensaie testes contra a base e uma implementação válida antes de assinar.
- Inclua transições assíncronas, falhas repetidas, filtros não aplicados e invalidação de dados no contrato e nos testes.
- Testes de navegador devem esperar elementos antes de ler o DOM, usar fixtures completas e restringir o escopo ao arquivo relevante.
- Requisito novo fora do pedido deve ser proposto ao responsável antes de ampliar o escopo.
