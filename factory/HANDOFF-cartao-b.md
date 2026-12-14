# cartao-b parada antes do ciclo c2 (contexto do worker em 160k). Nada mergeado, prévia não atualizada.

- Branch `cartao-b` (de painel-v1 97e35eb): spec `cvg/tasks/T-20261214-cartao-b.md`, bind, teste corrigido, medidor.
- Branch `cartao-b-patch`: patch do executor (`src/` = Graph.tsx, AgentCard.tsx, globals.css), sem juiz nem aceite.
  Com o teste corrigido: `cartao-b.spec.ts` 3/3. cartao-a, cartao-agente, juiz-tela e grafo-* passaram antes, no mesmo src.
- Causa da parada do loop (STALLED, 246 s): o teste que o worker escreveu exigia valor no `agent-tree-w2` (não tem)
  e a sessão `cx-absent` (só existe com `prepare` do sem-dado). O teste não foi rodado contra um stub antes de
  assinar, regra que já está na fabrica-licoes.

## Próximo
1. `cartao-b-c2`: spec novo (copiar o da cartao-b, `## Ciclo anterior`: causa acima; correcao: teste rodado contra o
   patch antes de assinar; skill: fabrica-licoes "Antes de assinar o spec"), bind e aceite novos.
   Ponto de partida: `git diff f8205ae cartao-b-patch -- src` (se entrar antes do bind, o loop dá NO_OP: deixe o executor aplicar).
2. `CVG_HOME=$HOME/fabrica-uso/.agents`, juiz Codex, aceite, PR para painel-v1, prévia :4400, conferir no Windows, e2e completo.

## Fatias próprias (não couberam)
- cartao-c: "com os filhos" no nó como métrica com fonte (`node-subtree-usd`), ainda texto solto. O E-CARD-4 pede
  "com/sem descendentes", e o cartao-agente.spec pede "com os filhos"/"sem workers": decidir o texto no spec.
- cartao do juiz compacto (hoje só `judge-detail`; não mostra custo na face).
- effort (folha 07): esforço ainda não é ingerido.
