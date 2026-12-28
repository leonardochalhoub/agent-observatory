# Lição didática 039

- **Testes de desempenho:** espere o trabalho terminar em vez de depender de uma janela fixa. Em carga variável, envie a carga depois que o servidor iniciar e aguarde o resultado com um teto configurado; meça a latência com um endpoint que não depende do banco.
- **Branches de trabalho:** escolha nomes distintos para branches do supervisor e branches temporárias do executor, para evitar que dois worktrees tentem usar o mesmo nome.
- **Ciclos sucessivos:** ao continuar uma tarefa, marque corretamente a unidade anterior como estacionada e declare arquivos existentes como tocados, não como criações novas.
- **Workers periódicos:** timers sem referência podem permitir que a thread termine cedo; mantenha vivo o worker que precisa continuar e evite dividir trabalho no meio de uma transação compartilhada.
- **Tamanho de resposta:** meça bytes transferidos nas condições reais de entrega, incluindo compressão quando aplicável, e declare separadamente o que ficou fora da medida.
- **Testes de tempo:** rode também sob a carga da suíte; prefira sinais de conclusão a esperas fixas.
- **Mocks compartilhados:** procure todos os consumidores de uma rota, não apenas a própria rota, e valide a suíte relevante com a implementação integrada.
- **Processos locais:** identifique o diretório de trabalho e a finalidade antes de encerrar um processo; não mate processos apenas por um número de PID.
