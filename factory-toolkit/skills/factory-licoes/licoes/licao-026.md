# Lição didática 026

- Rode o preflight antes de assinar. Ele deve detectar avaliações incompletas, como ausência de build quando o teste depende do artefato compilado, antes de consumir uma assinatura.
- Para esperar um processo em segundo plano, use um mecanismo de notificação ou espera ligado ao processo. Evite padrões de busca que também correspondam ao próprio comando.
- Declare os testes desde o início em campos estruturados do contrato. Liste arquivos exatos ou diretórios autorizados; se a unidade não tiver testes, registre a justificativa. Inclua os testes no escopo declarado antes do vínculo para evitar alterações fora do contrato.
- Testes introduzidos pela unidade devem ser adicionados depois do vínculo, junto com o código que verificam, para que façam parte da base avaliada. Confirme no preflight que cada caminho declarado existe ou será criado dentro do escopo.
