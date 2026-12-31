# Origem e proveniência

O conteúdo próprio foi selecionado e adaptado a partir de uma cópia local de um snapshot privado da Factory fornecido para esta tarefa. Não publicamos a localização nem o identificador interno do snapshot.

- [Task-Spec](https://github.com/luanmorenomaciel/task-spec), versão 3.8.0: árvore completa em `engines/task-spec/3.8.0/`; licença MIT em `engines/task-spec/3.8.0/LICENSE`.
- [Converge](https://github.com/leonardochalhoub/converge), CVG 0.2.0: executável empacotado em `engines/cvg-bundle/cvg`, UI companheira em `engines/cvg-bundle/.cvg-ui.sh`; licença MIT em `engines/cvg-bundle/LICENSE`.

As skills próprias foram redigidas para este pacote e apontam para os princípios generalizados no índice público de lições. Removemos bytecode gerado. A atribuição deste repositório está em `../LICENSE`; cada motor mantém seu aviso original no caminho listado acima.

## Kit completo (Factory 2.18.5)

- `bin/`, `skills/`, `templates/`, `tipos/`, `config/`, `evaluator/` e `ferramentas/` vêm da Factory 2.18.5 (commit `7cc3efdc` da main), copiados por `scripts/factory-kit-copia.sh`, com nomes privados trocados por exemplos inventados (Loja Aurora).
- As lições em `skills/factory-licoes/licoes/` são as versões públicas limpas; as lições privadas não são copiadas.
- A skill e o roteador públicos foram mantidos; as versões completas estão em `skills/factory/references/fluxo-completo.md` e `templates/AGENTS-factory.md`.
- [Converge](https://github.com/leonardochalhoub/converge) (MIT) inteiro em `ferramentas/cvg/`, sem as imagens acima de 200 KB; URL e SHA em `ferramentas/cvg/ORIGEM.md`.
- `.agents/` é o Converge que o motor usa (com os ajustes da Factory), copiado pelo mesmo script e com a mesma limpeza; `ferramentas/cvg/` segue sendo o Converge público.
- `agentes/indice.jsonl` lista só as 444 definições públicas de `agentes/def/`; `engines/` não mudou.
- Configuração: `FABRICA_PY` (padrão `python3`), `CVG_HOME`, `FABRICA_BOTS` (nomes de bots separados por vírgula).
- E-mails de autores de terceiros (Converge e Task-Spec) e segredos de mentira dos testes foram trocados por exemplos; os arquivos LICENSE ficam intactos.
- `instala.sh` grava, liga e inicia os serviços de usuário `factory-vigia` e `factory-para-worker` (`bin/servicos.py`, modelos em `templates/`).
- `confere.sh` confere a instalação (skills, ganchos, `cvg`, `taskspec`, `taskspec demo` e os dois serviços) e roda no fim do `instala.sh`.
- `bin/instala_codex.py` vem da Factory 2.19.0, copiado pelo mesmo script; `atualiza.sh` (atualização diária) é próprio deste repositório.
