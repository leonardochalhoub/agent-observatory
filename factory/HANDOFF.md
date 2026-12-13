# Passagem: estado da fábrica (2026-12-13)

Retomada local, na máquina do dono, com o Codex (somente leitura) como juiz.

## Aceito (juiz UPHELD, commitado e enviado)

- `nucleo-dados-v7` (19fc5df). v3 a v6 esgotadas (specs em `tasks/parked/`).
- `servidor-v2` (000df78). `servidor` esgotada (só rigor de teste nos últimos passes).

## Aceito depois (2026-12-13)

- `evals-e2e-v12`, pelo critério A do dono (`factory/criteria.json`). Observação registrada: o gabarito guarda o raciocínio da última repetição, não o máximo (já era assim na v5).

## Parado: `tela-execucoes-v2`, duas reprovações (linhas 93 e 94 do ledger)

Pela regra da skill `/fabrica` (no máximo 2 reprovações por leaf), não há passe 3 sem decisão do dono. `tela-execucoes` esgotou antes (linhas 90 a 92).

Achados abertos, todos com gates verdes:

1. P1: filhos sem papel declarado são agrupados pelo tipo.
2. P7: a regra de `cache_write` de número do Codex ainda diz "5 min e 1 h".
3. P8: o teste de reconexão não insere a chamada perdida entre o erro e a reconexão.
4. P9: execução cortada no limite do período: a fonte diz "Fim − início".
5. Lacuna nova: o botão Voltar do navegador não muda a execução mostrada.

Código não aceito: stash `painel-v1-tela-v2-passe2-task_684dab6328cf` (`git stash apply 46378462895f54413cd4e226caebed25424d0d59`; não apagar). E2e sem `E-DOC`: 30/30.

## Rodada extra (opção A)

A tela foi dividida em três leaves (`cvg/tasks/`) por causa da cerca de 12. Regra do dono: reprovação sem causa no código (plugin, juiz fora, harness) não conta; por código, máximo 2.

- `tela-a-servidor`: ACEITO (juiz UPHELD, `ACCEPTED=1`) e enviado.
- `tela-b-finops`: PARADO depois das 2 rodadas sem perguntar (lista fechada D1-D7). Único bloqueante aberto: o aviso global em `src/components/data.ts` usa um contador de módulo fora do estado único. Código do executor no branch local `loop/T-20261213-tela-b-finops-1455900` (não aceito).
- `tela-c-execucoes`: assinado, não julgado; depende do B. Base no branch local `wip-tela`; o adapter do Claude (pensamento vazio) agora é deste leaf.

Decisão pendente do dono sobre o leaf B.

## Falta

1. Decisão do dono sobre `tela-b-finops`; depois `tela-c-execucoes`.
2. `finops-docs` (README e `E-DOC`), depois a conferência local com dados reais.
3. Conduzir pelo `cvg`: funciona com `CVG_HOME=~/caixa-forte-app/.agents` (só leitura); falta `cvg init` neste repo.

Lições em `factory/LESSONS.md`.

## Regras

- Regra do dono (opção B, estrita): só entra o que o juiz aprovar. Tentativas esgotadas = spec substituta com a lista fechada de propriedades a provar; lacuna nova real entra na lista. Ledger: ausente = null.
- Juiz indisponível = `AWAITING_JUDGE`; nada é aceito sem ele nem com outro juiz.
- Só dados sintéticos no git. Conferência com dados reais é local.
- Sem deploy. Não mexer no branch main nem no caixa-forte-app.
- O plugin AgentSpec recria `.claude/agents/` no início da sessão: mova para fora antes do aceite (senão `BLAST_RADIUS`).

Adaptações aprovadas pelo dono (2026-12-13): wip local do stash julgado no loop; item que já nasce verde vai a `cvg verify` avulso; medidor e lições em `factory/`; sem PR por leaf, um PR único `painel-v1` para `main` no fim, sem merge.
