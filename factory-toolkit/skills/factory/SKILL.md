---
name: factory
description: Planeje e conduza tarefas de engenharia com contrato explícito, execução isolada e prova reproduzível.
---

# Factory

Use esta skill quando a pessoa pedir uma alteração de software ou uma tarefa de engenharia com resultado verificável. Adapte o processo às regras e ferramentas do projeto; não presuma acesso a serviços, diretórios ou ferramentas locais.

## Regras oficiais

Todo projeto novo deve criar uma Factory nova. Para cada projeto novo, sempre use `/factory` (Claude) ou `$factory` (Codex); a ideia é cada Factory ter o seu próprio repositório Git.

Regras:

- Todo SUPERVISOR e todo WORKER é chamado com um agente especialista catalogado no repositório.
- Não invente agentes para uma tarefa. Sem um especialista adequado, fale com a pessoa responsável pelo projeto para criarem um novo.
- Nunca inicie um WORKER sozinho, sem SUPERVISOR.
- O SUPERVISOR chama obrigatoriamente ao menos um WORKER em no máximo 90 segundos; pode chamar mais e paralelizar o trabalho, se considerar adequado.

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

## Sequência completa de um exemplo

Depois do `instala.sh`, com `F="${FACTORY_DIR:-$HOME/fabrica}/bin/folha.py"` e `CVG_HOME` como o instalador mostra, na raiz de um projeto Git com `origin`, `.claude/rules/limites.md` preenchido, `.gitignore` a partir de `templates/gitignore` e `cvg init` já commitado. Spec, bind e código vão num ramo `feature/<nome>`, não na `main`. A pasta do projeto entra no `factories.yaml` da Factory instalada.

1. `python3 "$F" supervisor --especialista <nome>`
2. `python3 <factory>/bin/spec.py registra <número> <pedido.md>` (modelo em `templates/spec.md`; com 1 ou 2 pontos, só as seções 1, 2, 4, 5 e 6)
3. `python3 <factory>/bin/desempenho.py estima <factory> <número> --pontos 1 --razao '<uma frase>' --pedido '<o pedido>'` (se sair 1 porque já há estimativa, siga: a gravada vale)
4. Task-Spec em `cvg/tasks/` (modelo em `templates/task-spec-minimo.md`), depois `python3 "$F" testes <spec>`
5. `taskspec setup signing` (uma vez por clone; o `bind` exige assinatura com chave) e `taskspec gate --stamp-by supervisor:<nome> <spec>`
6. Commit só do spec e `python3 "$F" preflight <spec>` (liga o relógio)
7. `python3 <factory>/bin/ciclo_preflight.py --bind <spec> .`, `cvg bind --task <spec>`, `cvg loop --issue <spec> --estimate`, e commit de `cvg/`
8. WORKER: `CVG_CLAUDE_AGENT=<especialista> python3 "$F" fundo loop -- cvg loop --issue <spec> --agent claude --model haiku --effort max` (sai 75 enquanto roda; repita o mesmo comando)
9. `git checkout task/<nome>` (o ramo em que o laço deixou o código), `python3 "$F" aceite <spec> --base <commit do bind>` (75 = repita) e `python3 "$F" fim <spec> --aceita`
10. `git add cvg factory` e commit dos recibos e do medidor: a entrega recusa árvore suja
11. `python3 <factory>/bin/entrega.py --bump <patch|minor|major|nenhum>` (abre o PR e junta; em projeto sem workflow de CI, acrescente `--sem-ci`)

O `folha.py aceite` aponta `TASKSPEC_WORKSPACE_ROOT` sozinho para a cópia limpa. Quem chamar o `taskspec accept` à mão precisa exportar essa variável com a raiz da cópia conferida.

## Quanto vale e quanto testar

Dê os pontos à tarefa antes de começar; o `desempenho.py estima` lê esta tabela.

| Pontos | Previsto | Teto | O que testar, no computador | Do porte de |
|---|---|---|---|---|
| **1** | 15 min | 30 min | tipos e só os testes que medem o que mudou, uma vez, até 2 min; olhar a tela | alinhar um nome, trocar um texto, tirar um botão |
| **2** | 25 min | 50 min | tipos e os testes que medem o que mudou, uma vez, até 3 min de tela; olhar a tela | uma regra em um lugar só |
| **3** | 30 min | 60 min | tipos e os testes que medem o que mudou, uma vez, até 3 min de tela; olhar a tela | uma tela, ou uma regra que vale em vários lugares |
| **5** | 60 min | 120 min | a unidade inteira e as telas mudadas, uma vez | tela e dados |
| **8** | 150 min | 300 min | todas as partes juntas, em uma conferência só | várias partes que conversam |
| **13** | 260 min | 520 min | quebre antes: cada tarefa menor com os seus pontos e os seus testes | um projeto |
| **21** | 690 min | 1.380 min | quebre antes: cada tarefa menor com os seus pontos e os seus testes | um projeto grande |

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
