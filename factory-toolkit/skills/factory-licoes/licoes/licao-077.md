# Lição didática 077

- **Permissão para testar:** quando o executor só pode editar arquivos, testes e verificações de tipos podem não ser executados. Libere somente o comando de eval assinado e restrinja-o ao teste da folha; mantenha suítes e verificações que dependem de fila no eval do laço.
- **Como é agora:** o laço copia a função `eval_1` do spec assinado para uma pasta fora do worktree e libera ao
  executor só esse comando, pelo texto exato. O brief manda rodá-lo até sair `TESTE=VERDE`. Com Codex e Kimi, nada muda.
- **O que não muda:** ler, listar e gravar na própria pasta já eram aceitos pelo modo da CLI (`acceptEdits`). Qualquer outro
  comando que execute código (`python3 -c`, `npx`, `npm`) segue recusado; a prova isolada confere isso com uma sonda.
- **Regra ao escrever o spec:** `eval_1` é o que o executor roda. Tem de ser uma função inteira e rápida: tipos e testes
  da folha, até 2 min. Teste de tela, suíte completa e o que espera fila (`flock`) vão em `eval_2`, que só o laço roda.
- **A falha volta no brief** sem as linhas que passaram: o teste precisa dizer o esperado e o recebido.
- **Tempo:** inclua o teste liberado na estimativa da faixa de execução; evals que rodam dentro da tentativa aumentam o trabalho do executor.
- **Prova de permissão:** use uma fixture sintética para confirmar que o comando de teste liberado roda e que comandos não autorizados continuam bloqueados; registre apenas o resultado do teste.
