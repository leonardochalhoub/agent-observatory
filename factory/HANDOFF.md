# Passagem: estado da fábrica (2026-12-12)

Retomada local, na máquina do dono, com o Codex (somente leitura) como juiz.

## Aceito (juiz UPHELD, commitado e enviado)

- `nucleo-dados-v7` (19fc5df). v3 a v6 esgotadas (specs em `tasks/parked/`).
- `servidor-v2` (000df78). `servidor` esgotada (só rigor de teste nos últimos passes).

## Parado, aguardando decisão do dono (2026-12-13)

`evals-e2e` v6 a v9 esgotadas (13 passes do juiz; a última rodada da v8 é inválida, erro do supervisor). O E-PROV da v5 reprova qualquer tela por três defeitos (P1 a P3 da spec v9); as demais lacunas são frouxidões que já existiam na v5 aceita.

- Correção do eval, não aceita: `data/evals-e2e-v9.patch` (local, fora do git). Passa 3/3 contra a tela.
- Faltam as três lacunas do último veredito da v9 (ver `factory/runs.jsonl`).

## Tela, construída e NÃO julgada

No stash `painel-v1-tela-exec-ui-task_1433fdaeb793` (SHA ba591e78103dcb703d67284e77fe5b10fc2bd7f4; não apagar). Telas de execuções, FinOps e ingestão. Com o patch do eval: e2e 25/25 (sem `E-DOC`), unit+integração 68/68.

Para rodar: `git stash apply ba591e7`, `git apply data/evals-e2e-v9.patch`, `npm run build`, `npx playwright test --grep-invert E-DOC` (sem libasound no sistema: `LD_LIBRARY_PATH=$PWD/data/lib`). Screenshots em `data/screenshots/`.

## Falta

1. Aceitar um eval E-PROV que uma implementação possa passar.
2. Julgar `tela-execucoes`.
3. `finops-docs`: README ("Como rodar", "Antes de qualquer deploy") e `E-DOC`.

O `git merge` de `origin/wip/nuvem` entrou como wip não aceito. Detalhes por tentativa em `factory/runs.jsonl`.

## Regras

- Regra do dono (opção B, estrita): só entra o que o juiz aprovar. Tentativas esgotadas = spec substituta com a lista fechada de propriedades a provar; lacuna nova real entra na lista. Ledger: ausente = null.
- Juiz indisponível = `AWAITING_JUDGE`; nada é aceito sem ele nem com outro juiz.
- Só dados sintéticos no git. Conferência com dados reais é local.
- Sem deploy. Não mexer no branch main nem no caixa-forte-app.
- O plugin AgentSpec recria `.claude/agents/` no início da sessão: mova para fora antes do aceite (senão `BLAST_RADIUS`).
