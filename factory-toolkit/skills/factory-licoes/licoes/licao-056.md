# Lição didática 056

- **Prova do executor:** não dependa de um único campo resumido do log. Combine evidências determinísticas de isolamento, branch, folha e duração da execução; mantenha campos ausentes quando a fonte não os prova.
- **Identidade do agente:** o transcript da CLI pode não registrar o agente configurado. Prefira uma fonte determinística de registro, associada pelo id da folha, e configure o repositório no catálogo de fontes do painel.
- **Tipo do juiz:** registre explicitamente o tipo (`codigo` ou `fidelidade`) em cada entrada de juiz; não use a ordem das entradas como substituto quando o campo estiver ausente.
- **Saída completa:** saída truncada é evidência fraca. Grave o parecer integral em arquivo com `tee` e use `tail` apenas para exibição; não corte o texto que será comparado. Se o painel aceita um prefixo `reasoning`, valide esse prefixo na chamada correspondente e não infira a associação sem prova.
- **Tipo do juiz = pedido:** identifique a finalidade do juiz no contrato. Se `cvg verify` não declarar o tipo, não assuma que ele cobre fidelidade numérica.
- **Substituições em protótipo:** `str.replace` pode alterar a primeira ocorrência em função diferente; confira o diff e execute o teste unitário relevante.
- **Dependências do protótipo:** links simbólicos de `node_modules` para fora da raiz podem quebrar Turbopack; em worktree de protótipo, use hardlinks (`cp -al`) quando apropriado.
- **Fixtures de tempo com vários casos:** dê a cada caso uma janela temporal própria para evitar que a chamada de um caso seja atribuída ao executor de outro.
- **Concorrência:** `bind.sh` e `cvg tasks gate` esperam pelo cadeado compartilhado; planeje a execução das suítes para evitar contenção.
- **Spec:** o trecho `[pedido: "…"]` deve ser literal, incluindo pontuação. Em `Bordas`, cite um arquivo de teste ou informe `n/a — motivo`.
- **Execução despachada:** uma execução filha pode não ser raiz e talvez só abra no trace pela raiz da sessão coordenadora. Confirme na interface qual id abre o trace, além de consultar a API da árvore.
- **API e interface:** a API da árvore pode aceitar ids que a tela não abre diretamente. Verifique a navegação na tela antes de documentar onde encontrar um trace.
