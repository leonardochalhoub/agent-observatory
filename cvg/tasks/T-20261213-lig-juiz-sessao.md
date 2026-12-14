---
id: T-20261213-lig-juiz-sessao
title: "Juízes no grafo da conversa e dos workers, ligados por resultado registrado"
effort: S
---
## Pedido do dono
juízes em cima, nunca sozinhos. provar por registro (ledger factory/runs.jsonl de CADA projeto, diretório cvg-judge-*, resultado registrado), nunca interpretando comando shell; dúvida = sem ligação ou marcado 'inferida'. O ledger do agent-observatory tem de ser lido.

## Behavior
- **B-1** — sessão Codex em pasta `cvg-judge-*` é juiz. Candidatas: sessões não juiz com resultado de ferramenta, não anterior ao fim do juiz, contendo `reasoning    <texto do parecer>\nCHECK_VERIFY=<veredito>`. Precedência em dois níveis: (1) as que têm chamada cobrindo o juiz inteiro (quem executou): se houver exatamente uma, liga como provada, e leituras posteriores por outras sessões são citação e não contam; se houver duas ou mais, sem ligação; (2) só se nenhuma cobrir: exatamente uma candidata liga como `inferida`, zero ou várias não ligam. Parecer repetido entre juízes: sem ligação. A ligação é `spawn`. Nenhum comando é lido. [pedido: "provar por registro"]
- **B-2** — o veredito registrado do juiz aparece no nó; ligação inferida aparece escrita "ligação: inferida" [pedido: "marcado 'inferida'"]
- **B-3** — o medidor do próprio painel é lido (`.` em factory_repos; linha com `task` ou `task_id`; o repositório onde o painel roda tem projeto `agent-observatory`, sem ler arquivo) [pedido: "O ledger do agent-observatory tem de ser lido"]

## Bordas
- entrada: resposta ausente ou fora do formato = sem veredito e sem ligação (tests/unit/juiz-sessao.spec.ts)
- legado: a derivação apaga e refaz as arestas (tests/unit/juiz-sessao.spec.ts)
- colisao: mesmo parecer em dois juízes (tests/unit/juiz-sessao.spec.ts)
- tempo: virada de ano, leitura antes do fim (tests/unit/juiz-sessao.spec.ts)
- falha: dois candidatos (tests/unit/juiz-sessao.spec.ts)
- real: banco real, 95 de 104 ligados
