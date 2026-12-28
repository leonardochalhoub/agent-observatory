# Lição didática 076

- **Contrato antes do código:** o portão de entrega deve exigir uma especificação assinada antes de aceitar alterações de produto. Um executor que contorna o fluxo precisa de uma verificação equivalente antes de qualquer publicação.
- **Validar a ordem:** rejeite contratos assinados depois do código e contratos antigos que não foram atualizados para a mudança corrente.
- **Centralizar a publicação:** ofereça uma checagem explícita que rode antes de publicar e falhe com estado claro. Documente que uma checagem manual pode ser ignorada; não a descreva como proteção obrigatória se não estiver integrada ao portão real.
- **Preservar merges:** quando a branch já contém um merge resolvido, integre a base sem reescrever esse histórico. Resolva conflitos na branch e rode novamente a validação.
- **Revalidar escopo:** alterações de produto introduzidas no merge também precisam da especificação correspondente.
- **Evitar refazer vínculos:** faça o vínculo uma vez antes de começar a implementação; alterações posteriores podem invalidar recibos e exigir nova validação.
- **Cobrir as regras com testes:** teste ausência, assinatura tardia, contrato desatualizado e código introduzido no merge, usando nomes e fixtures fictícios.
