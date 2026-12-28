# Lição didática 020

- Quando a tarefa exige juiz, só aceite depois de confirmar que o veredito aprovado corresponde ao último commit avaliado. O aceite não substitui essa conferência.
- Gere o handoff no mesmo checkout e contexto de trabalho usados no aceite. Handoff criado em outra árvore pode ficar desatualizado.
- Inclua registros gerados no escopo declarado ou produza-os na etapa prevista pelo fluxo, para que a validação não encontre alterações fora do contrato.
- Em specs com várias bordas, faça uma matriz de unidades de trabalho por borda e por chave de identidade antes da primeira avaliação. Cubra a classe inteira, não apenas o primeiro caso encontrado.
- Se um juiz secundário estiver indisponível por ambiente ou acesso, registre a limitação de forma genérica e encaminhe a dependência ao responsável. Não trate indisponibilidade como defeito de código nem altere os critérios de avaliação.
