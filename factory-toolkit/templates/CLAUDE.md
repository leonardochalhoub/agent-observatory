@AGENTS.md

# <Projeto>: regras de trabalho

> Máximo 200 linhas (mire em 100): cada linha é lida em toda conversa. Só o que muda o
> trabalho neste projeto. O fluxo da Factory **não** se escreve aqui: ele vive na skill
> `/factory` do repositório `<dono>/<repo-da-factory>` e vale sobre qualquer cópia local.

## Factory (regra do dono, 2026-12-22)

"Um projeto precisa ter a factory Original como base sempre, e ela deve estar atualizada.
a verdade dos fluxos e padrões saem da factory principal."

- Antes de qualquer trabalho: skill `/factory` (supervisor, especialistas e gates). Ferramenta: `~/fabrica`
  (clone e `CVG_HOME` no `AGENTS.md`).
- O projeto guarda só o que é dele: este arquivo, `factory/GUIDELINES.md`, `.claude/rules/limites.md`,
  `factory/runs.jsonl` e os datasets dourados. Nada de cópia de skill, juiz ou avaliador.
- Contrariou o fluxo da Factory? Vale o da Factory: avise e corrija este arquivo.

## O que é o projeto

<Domínio em poucas linhas: usuários, dados sensíveis, ambientes.>

## Comandos

```bash
<instalar>      # uma vez
<testar>        # typecheck, lint e testes: gate antes de todo commit
<rodar>         # servidor local
```

## Release e versão

<Como a versão sobe, onde mora (package.json, constante), quando entra em PR.>

## Convenções de domínio

- <regra que não se adivinha lendo o código: moeda, fuso, isolamento por usuário, idioma>

## Limites

Todo agente segue `.claude/rules/limites.md` (modelo: `~/fabrica/templates/limites.md`, com o escopo e o
"Só deste projeto" preenchidos). O texto dos especialistas, que o loop confere por sha256, mora na Factory.

## Nunca

- Segredo, dado pessoal ou `.env` no git, em spec, handoff, log ou PR.
- Apagar ou sobrescrever dado de usuário sem o ok do dono.
