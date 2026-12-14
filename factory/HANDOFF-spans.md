# Passagem: folha de spans (2026-12-14) - fatias a a e entregues (T-20261214-spans-a a spans-e); f e g pendentes

Pendente da fábrica: `cvg loop` para STALLED porque o `next build` (Turbopack) não acha `next` com `node_modules` em link no worktree do executor, e o executor não tem permissão de rodar o Exit Check.

Parada por contexto (186k de 200k) antes de assinar o Task-Spec. Relógio da folha não foi ligado.
Pedido do dono: "controle dos spans dentro dos traces". Integração `painel-v1`, sem deploy, só dados sintéticos.

Folha no TASKPLAN: 16 spans-spec (branch `spans-spec`, 2 achados abertos), 17 spans-dados, 18 spans-tela.
Fatias XS/S propostas, cada uma com Task-Spec próprio (copiar o formato de `cvg/tasks/T-20261214-e2e-verde-a.md`):
- **a (1ª, visível):** `src/server/spans.ts` `runSpans(db, root)` usando `runTree`: agentes (pai = primeira aresta que chega; visitados, sem ciclo) e ferramentas (`event` `tool_call` + `tool_result` pelo mesmo `ref` e run), por `ts`; duração só com os dois instantes e >= 0, senão "não registrado"; status erro (`error=1`), ok (só Claude com resultado), senão "não registrado" (Codex não registra erro). Rota `/api/runs/[id]/spans` igual à `tree`. Componente `Spans.tsx` sob o grafo: título "Passos", indentado, 30 + "Mais N itens". Sem coluna nova no banco. Testes: unit com linhas sintéticas e e2e comparando DOM e API.
- b: spans de chamada de modelo (tokens, custo; duração marcada "inferida") e totais = `tree.total`.
- c: filtro por tipo e "só erros" (mantém ancestrais), com bordas de URL se for parâmetro.
- d: detalhe (entrada e saída redigidas).
- e: barras no tempo (cascata).
- f: julgamento, gate, contexto, decisão; `event.call_id` e `usage.effort` (os 2 achados do spans-spec).
- g (fatia própria, não coberta pela e): botão Detalhe nos passos de modelo e de agente; hoje só ferramenta tem (`spanDetail` aceita só `f<id>`).

Regra do dono (2026-12-14): no máximo 30 linhas visíveis em qualquer lista, o resto recolhido; usar `src/components/Capped.tsx`. Obs do juiz em spans-b, sem medição em run grande: duração inferida varre os eventos a cada chamada; a rota `spans` calcula `runTree` duas vezes.

## Passagem 2026-12-14 04:26 (parada por contexto, 162k)

- Fatia f, folha 1 (julgamento, gate, contexto, decisão): mergeada em painel-v1 (PR #22), UPHELD, ACCEPTED=1; prévia :4400 atualizada.
- Fatia f, folha 2 (`usage.effort`, `event.call_id`): **não entregue**. Branch `spans-f2`: spec `T-20261214-spans-f2` assinado, bind e teste `tests/unit/span-effort.spec.ts`. O `cvg loop` estava na 1ª tentativa (log: /home/leochalhoub/agent-observatory/.git/folha/loop-f9f0455e/log; resultado em `task/spans-f2`, se existir). Falta: cherry-pick só do "green eval", `folha.py aceite --base <commit do bind>`, e2e, PR, merge com UPHELD, prévia.
- Transcript Claude traz `effort` no topo da linha; a última sessão Codex lida não traz `effort` no `turn_context` (ficará "não registrado").
- Depois: fatia g.
- Cuidados: `npm run e2e` não compila (rodar `npm run build` antes, senão testa build velho); o worktree já tem `node_modules`, não criar link por cima.

## Passagem 2026-12-14 04:58 (folha 2 estacionada no limite do ciclo c2)

- Branch `spans-f2` (sem PR, sem merge). Ciclo 1: eval rodava `npm test` antes do build (STALLED). Ciclo c2 (`T-20261214-spans-f2-c2`): eval verde; aceite REFUTED 3 vezes, sempre com achado novo (banco versão 0, teto de 500 pendentes, registro sem `response_id`, padrão do ledger, fallback `token_count`). Todos corrigidos com commit; **o último (token_count) não foi julgado** e não tem teste próprio.
- Falta: teste do fallback `token_count`, aceite (`--base 25d53ae`; precisa de ciclo/relógio novo, decisão de quem coordena), PR para painel-v1, merge só com UPHELD, prévia.
- Lição pendente nas skills da Fábrica: `cvg/docs/lessons/2026-12-14-eval-build-antes-dos-testes.md` (não apliquei em `~/fabrica`). O loop fica preso em "settlement" depois do GREEN e o `cvg loop` morre com o terminal do worker.
