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
