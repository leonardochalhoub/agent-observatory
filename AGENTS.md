# AGENTS.md

Entrada para agentes que não leem `CLAUDE.md` (Codex e afins). As regras completas estão em `CLAUDE.md`; os limites de escopo, em `.claude/rules/limites.md`. Leia os dois antes de agir.

## Resumo das regras

- Código de produto só pela Factory, com o contrato (Task-Spec) assinado antes de escrever. `main` só recebe pelo PR do fim, depois do julgamento final do painel.
- Cada modificação é um commit num ramo novo `feature/<nome>`, criado a partir da `main`. Cada commit sobe o último dígito da versão e leva junto `package.json`, `package-lock.json`, `CHANGELOG.md`, os três README e o rodapé (que lê o `package.json`). Um PR só, no fim; a junção e o release usam a versão do último commit; a lição aprendida volta ao `factory-toolkit/`. Nunca um segundo ramo de trabalho de longa duração.
- Nada real em commit, teste, PR, log ou foto: nem conversa, nem nome de projeto, nem título de tarefa, nem custo, nem caminho pessoal. Use nomes inventados ("Loja Aurora").
- Teste antes de dizer que está pronto. Falha se relata como falha.
- Não escreva nas fontes (sessões, registros, Orca). Não mexa em repositório, sessão ou PR de outro trabalho.
- Não faça merge com defeito conhecido, e não apague ou sobrescreva dado sem autorização da pessoa responsável pelo projeto.

## Comandos principais

- Instalar: `npm ci`
- Conferir: `npm run typecheck && npm run build && npm test && npm run e2e`
- Versão e horas: `npm run horas` (lê o banco, só leitura); a versão vem de `package.json`.
- Histórico de versões: `CHANGELOG.md`.

Para a lista completa de comandos, variáveis e o mapa de pastas, veja `CLAUDE.md`.
