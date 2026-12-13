# Passagem: estado da fábrica (2026-12-12)

Retomada local, na máquina do dono, com o Codex (somente leitura) como juiz.

## Aceito (juiz UPHELD, commitado e enviado)

- `nucleo-dados-v7` (19fc5df). v3 a v6 esgotadas (specs em `tasks/parked/`).
- `servidor-v2` (000df78). `servidor` esgotada (só rigor de teste nos últimos passes).

## Falta

1. `tela-execucoes`: telas de execuções, FinOps e ingestão. Os e2e das três se cruzam, por isso o supervisor juntou o escopo antes de assinar; o gate é a suíte inteira menos `E-DOC`.
2. `finops-docs`: README ("Como rodar", "Antes de qualquer deploy") e `E-DOC`.

O `git merge` de `origin/wip/nuvem` entrou como wip não aceito. Detalhes por tentativa em `factory/runs.jsonl`.

## Regras

- Regra do dono (opção B, estrita): só entra o que o juiz aprovar. Tentativas esgotadas = spec substituta com a lista fechada de propriedades a provar; lacuna nova real entra na lista. Ledger: ausente = null.
- Juiz indisponível = `AWAITING_JUDGE`; nada é aceito sem ele nem com outro juiz.
- Só dados sintéticos no git. Conferência com dados reais é local.
- Sem deploy. Não mexer no branch main nem no caixa-forte-app.
- O plugin AgentSpec recria `.claude/agents/` no início da sessão: mova para fora antes do aceite (senão `BLAST_RADIUS`).
