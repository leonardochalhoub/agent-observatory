---
name: factory
description: Planeje e conduza tarefas de engenharia com contrato explícito, execução isolada e prova reproduzível.
---

# Factory

Use esta skill quando a pessoa pedir uma alteração de software ou uma tarefa de engenharia com resultado verificável. Adapte o processo às regras e ferramentas do projeto; não presuma acesso a serviços, diretórios ou ferramentas locais.

## Fluxo

1. Leia as instruções do repositório e examine a área relevante antes de propor mudanças.
2. Escreva uma Task-Spec pequena com objetivo, comportamento observável, caminhos autorizados, critérios de aceite e comandos de verificação. Não inclua dados de pessoas, caminhos locais ou exemplos operacionais privados.
3. Peça autorização quando a tarefa exigir decisão de produto, risco ou ação externa. Trate uma spec assinada como autorização apenas para os caminhos nela listados.
4. Faça a alteração no escopo autorizado. Use uma cópia isolada para a prova quando o projeto exigir isolamento.
5. Rode somente as verificações pertinentes documentadas pela tarefa. Registre comando, resultado e falhas sem transformar falha em sucesso.
6. Revise diff, escopo, dados sensíveis e proveniência. Entregue um resumo do que mudou, evidência, limitações e próximos passos.

## Regras reutilizáveis

- Um contrato pequeno reduz ambiguidade: cada caminho escrito deve estar declarado.
- A prova deve testar o comportamento descrito, não apenas a existência de arquivos.
- Quem vai editar código precisa de um agente com ferramenta de edição; agente só de leitura serve para revisão. Confira antes de assinar, ou a execução termina sem mudar arquivo.
- Falha, teste pulado e dado ausente permanecem explícitos.
- Exemplos devem usar nomes, dados e diretórios inventados.
- Não copie histórico, logs, conversas, catálogos ou conteúdo de terceiros sem autorização e licença verificável.
- Ao reutilizar uma lição, preserve a regra geral e descarte contexto identificável e detalhes de execução.

## Papéis e fluxo público

- **Bot:** registra pedido e evidências, propõe escopo, prepara a Task-Spec e seu critério executável. Não assina pelo responsável nem declara aceite próprio.
- **Supervisor:** confere limites do projeto, define caminhos permitidos, valida dependências e autorização, distribui a folha assinada a um Worker e coordena a revisão.
- **Worker:** lê o contrato assinado, muda somente os caminhos autorizados, executa os comandos de prova e devolve diff e evidências ao Supervisor.
- **Revisor independente:** confere a folha, o handoff e a prova de aceite sem depender do relato do Worker.

Na raiz do clone deste kit, os comandos empacotados são:

```bash
KIT="$PWD/factory-toolkit"
TASKSPEC="$KIT/engines/task-spec/3.8.0/bin/taskspec"
CVG="$KIT/engines/cvg-bundle/cvg"
"$TASKSPEC" version
"$CVG" --version
```

Crie uma tarefa demonstrativa isolada, sem gravar na raiz do projeto:

```bash
DEMO_HOME="$(mktemp -d)"
DEMO_REPO="$(mktemp -d)"
cd "$DEMO_REPO"
git init -q
env HOME="$DEMO_HOME" PYTHONDONTWRITEBYTECODE=1 bash "$TASKSPEC" demo
```

A demo cria a spec, emite o handoff, executa os evals e faz aceite independente em diretório temporário. Para uma tarefa real, o Bot prepara o contrato; o Supervisor verifica paths e autorização; a pessoa autorizada assina com `"$TASKSPEC" gate --stamp <spec>`; o Worker emite o handoff com `"$TASKSPEC" handoff <spec> --backend <executor> --out <handoff.json>` e então executa `"$TASKSPEC" run --ci <spec>`; o revisor confere com `"$TASKSPEC" accept --handoff <handoff.json> <spec>`. Os nomes entre `<...>` são argumentos a substituir por arquivos do clone. Não use opções de assinatura para contornar o responsável ou o contrato.

`"$CVG" --version` foi verificado com o CVG 0.2.0 bundled e Task-Spec 3.8.0 bundled. Esse comando de versão é autônomo; os demais comandos CVG requerem a instalação completa do Converge público, com suas skills e scripts, não incluídos neste recorte. Não use `cvg eval` offline. Para a primeira tarefa sem dependências privadas, use o fluxo demo acima. Em instalação sem shellcheck, instale a dependência documentada antes de usar gates que a exigem; não injete caminhos de uma Factory privada.

Consulte as regras sobre assinatura, execução, prova e retomada no [índice público das lições](../factory-licoes/licoes/README.md), em especial as lições sobre assinatura e contrato, teste repetido, aceite e resultado antes de retomar.

O fluxo completo do supervisor, como a Factory o usa, está em [`references/fluxo-completo.md`](references/fluxo-completo.md).
