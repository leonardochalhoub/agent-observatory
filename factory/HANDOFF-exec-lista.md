# Passagem: exec-lista (estacionada, sem merge)

- Branch `exec-lista` (sai de `origin/painel-v1`); spec `cvg/tasks/T-20261214-exec-lista.md`; base do juiz `f453304`.
- Pronto e verde (typecheck, unit da folha, e2e exec-lista + grafo-tela na última versão que os rodou): nome legível, projeto curto, selos, busca, só com workers, ordem por data, 30 + resto.
- Falta: veredito `UPHELD`, aceite, e2e inteiro (não concluído; o HANDOFF antigo já registra falhas em hostil/idioma/procedencia/totais), PR, merge, prévia e screenshot do Edge.
- Achado aberto: bloco `<tag>` de várias linhas no meio de uma linha junta o texto depois do fechamento ao nome (`src/server/label.ts`, `withoutBlocks`).

## Ciclo novo (`exec-lista-c2`)

- causa: o B-1 pedia tirar "blocos <tag>…</tag>" de texto livre, uma gramática aberta; o juiz achou uma borda por rodada.
- correcao: regra fechada no spec: remover só a lista conhecida de blocos injetados (`environment_context`, `user_instructions`, `INSTRUCTIONS`, `system-reminder`, `pasted_content`, `command-*`); nenhuma outra marcação é interpretada. Nome = 1ª linha que sobra que não comece em `<` ou `=`, até 80.
- skill: fabrica-licoes, "Antes de assinar o spec".
