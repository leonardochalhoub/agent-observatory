---
name: factory-licoes
description: Transforme falhas e evidências de engenharia em regras reutilizáveis, sem expor contexto privado.
---

# Lições da Factory

Use esta skill depois de uma falha, atraso, retrabalho ou descoberta que possa prevenir repetição. Uma lição é uma regra geral apoiada por evidência; não é um diário de execução.

## Formato

- **Sinal:** o que foi observado, descrito sem identidade ou dado privado.
- **Causa confirmada:** o mecanismo demonstrado pela evidência; se incerto, marque como hipótese.
- **Regra:** ação concreta que evita ou detecta a recorrência.
- **Quando aplicar:** condição objetiva para consultar a regra.
- **Prova:** verificação mínima para saber se a regra funciona.

## Salvaguardas

1. Não registre nomes, conversas, caminhos pessoais, identificadores de tarefa, custos, links privados, credenciais ou conteúdo de logs.
2. Generalize números e cenários quando não forem necessários à regra.
3. Não atribua causa sem evidência; diferencie observação de hipótese.
4. Prefira uma regra curta e acionável a uma narrativa detalhada.
5. Verifique se a lição já existe antes de criar outra; atualize a regra existente quando for a mesma causa.
6. Reavalie a lição quando nova evidência contradisser sua hipótese.

## Exemplos abstratos

- Se um teste depende de variáveis herdadas, execute-o também com ambiente limpo.
- Se um pacote instala skills em um destino, teste o fluxo a partir desse destino e não apenas na árvore fonte.
- Se uma prova foi interrompida, confira o estado gravado antes de repetir para evitar duplicar efeitos.

## Índice de lições

Os documentos de lição são distribuídos ao lado desta skill em `licoes/`. Consulte o índice por tema depois que os arquivos forem preparados; cada arquivo deve conter somente sinal generalizado, regra reutilizável e prova, sem relatos ou identificadores do histórico privado.

## Aplicação ao fluxo

Aplique as lições por princípio e evidência: assinatura autoriza apenas o escopo registrado; o Worker não substitui o Supervisor; uma prova independente deve confirmar o resultado; e repetição só ocorre depois de conferir o estado anterior. O índice completo está em [`licoes/README.md`](licoes/README.md).
