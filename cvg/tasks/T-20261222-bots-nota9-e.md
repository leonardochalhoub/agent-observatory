---
id: T-20261222-bots-nota9-e
title: "Aba Bots, nota 9 (parte 4): Por modelo sem sobreposição, Ver mais (N), linha no cabeçalho e tarefa centrada"
titulo: "Aba Bots: colunas, Ver mais e linha do cabeçalho"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/BotGaveta.tsx
  - src/components/bots.css
  - src/i18n/casca.json
  - tests/unit/bots-nota9.spec.ts
  - tests/e2e/bots-nota9.spec.ts
creates_paths: []
source_note: "F18a bots-nota9-e"
created: 2026-12-26T18:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
evidence_refs: []

tests:
  paths:
    - tests/unit/bots-nota9.spec.ts
    - tests/e2e/bots-nota9.spec.ts
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-26T15:25:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ecc67dab9c8bab38c3935c398326a04a032477846e1a3ab351fced688fe0c118
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T16:34:21Z
accepted_tier: 1
accepted_attempt_id: 01d094eb-ddc6-46e4-9759-f3627cb956cf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ecc67dab9c8bab38c3935c398326a04a032477846e1a3ab351fced688fe0c118
acceptance_record_digest: sha256:682e64498de9b9ba19425becb88028c0d58d5a00f50512eacf610d321278d903
---
Papel: worker Caio | especialista-telas; leia a definição dele e atue como tal.

# Aba Bots, nota 9 (parte 4): Por modelo sem sobreposição, Ver mais (N), linha no cabeçalho e tarefa centrada

## Pedido do dono
Quarta folha curta da tarefa 345, depois da terceira (T-20261222-bots-nota9-d, já no painel-v1). O Designer deu 8,5; falta 1 item. Itens:
1. DEFEITO: em Por modelo, o número grande de tokens se sobrepõe ao custo (coluna fixa com nowrap). Em todas as larguras (390, 984, 1248 e 1272 px), nenhum par de colunas pode se sobrepor, e entre dois textos da mesma linha há no mínimo 8 px; nada rola de lado. Forma: as colunas crescem com o conteúdo ou quebram para outra linha quando não cabem; as colunas ficam alinhadas entre as linhas da mesma lista. Teste de tela com tokens de 13 caracteres ou mais e custo grande (2.796.369.355 tokens e US$ 1.865,45), medindo o retângulo do texto, não a célula, nas quatro larguras.
2. Uma linha na base do cabeçalho fixo da gaveta, na cor da borda do tema.
3. O botão das sessões e o das tarefas viram Ver mais (N), com N = quantas faltam.
4. A 390 px, a linha de tarefa de uma linha fica centrada na vertical.
Ache os testes antigos afetados e ajuste-os.

Sem banco, preço, tabela, coluna ou texto de conversa novo. O texto novo "Ver mais ({n})" entra nos três idiomas, e o "Ver mais" antigo sai se ninguém mais o usa.

## Behavior
- **B-1** — Em Por modelo, nenhum texto de coluna se cruza com outro da mesma linha, e na mesma linha a folga entre dois textos é de 8 px ou mais, a 390, 984, 1248 e 1272 px, com tokens de 13 caracteres ou mais e custo grande (US$ 1.865,45) [pedido: "nenhum par de colunas pode se sobrepor"]
- **B-2** — Nas quatro larguras, a gaveta não rola de lado; quando as colunas não cabem, a linha quebra e o texto de cada coluna continua inteiro [pedido: "nada rola de lado"]
- **B-3** — Em cada lista (Por modelo e sessões), a coluna do custo termina no mesmo x em todas as linhas, nas quatro larguras [pedido: "as colunas ficam alinhadas entre as linhas da mesma lista"]
- **B-4** — O cabeçalho fixo da gaveta tem uma linha na base, de 1 px, sólida, na mesma cor do filete das linhas (o token --color-border), a 1248 e a 390 px [pedido: "Uma linha na base do cabeçalho fixo da gaveta"]
- **B-5** — O botão das sessões diz "Ver mais (N)", com N = sessões que faltam (12 - 10 = 2); "e mais N" fica só no fim do nome do modelo, como em "Opus 5.6 e mais 2" [pedido: "viram Ver mais (N)"]
- **B-6** — Concluída e Cancelada dizem "Ver mais (N)", com N = tarefas que faltam (12 - 10 = 2) [pedido: "com N = quantas faltam"]
- **B-7** — A 390 px, a linha de tarefa de uma linha fica centrada na vertical no seu link de 44 px de altura [pedido: "a linha de tarefa de uma linha fica centrada na vertical"]
- **B-8** — Os testes antigos afetados passam a usar o novo nome do botão (BN-3, BN-8, BN-9); os de tela esperam o elemento antes de `.all()`, de contar ou de medir [pedido: "Ache os testes antigos afetados e ajuste-os"]

## Onde mexer (arquivo e função)
1. `src/components/BotGaveta.tsx`:
   - Botão das sessões: `t("Ver mais ({n})", { n: int(sessoesRestantes) })` no lugar de `t("e mais {n}", ...)`. O "e mais {n}" do nome do modelo (`modeloCurto` mais `s.modelos - 1`) fica como está.
   - Botão de cada situação cortada (Concluída, Cancelada): `t("Ver mais ({n})", { n: int(lista.length - LIMITE) })` no lugar de `t("Ver mais")`.
   - Por modelo: a forma das colunas. Não usar `max-content` por linha (cada `li` teria a sua largura e desalinharia, como na BN-11). Os tokens e o custo ficam com o mesmo trilho em todas as linhas da lista, e o nome ocupa o resto.
2. `src/components/bots.css`:
   - `.bots-modelo` (e a grade de `.bots-sessao` se for preciso): trocar a largura fixa e o `repeat(3, minmax(0, 1fr))` de 390 px. Caminho sugerido: a lista é a grade, as colunas são `auto` (iguais em todas as linhas) e cada `li` entra com `subgrid`; onde a soma não cabe, a coluna pula para a linha de baixo, sempre do mesmo jeito em todas as linhas. Alternativa aceita, se o teste BN-14 passar: quebra por `flex-wrap` com a mesma largura mínima por coluna em todas as linhas.
   - `white-space: nowrap` de `tokens` e `custo` continua (regra da terceira folha), e a regra geral de `overflow-wrap: anywhere` não pode vencê-lo.
   - Linha de baixo do cabeçalho: `.bots-gaveta header { ... border-bottom: 1px solid var(--color-border); }`, sem cor fixa.
   - A 390 px, a âncora da tarefa (`.bots-gaveta a` dentro de `li`) vira `display: flex; align-items: center` (ou equivalente) para o texto de uma linha ficar no meio dos 44 px. Sem mexer em outras larguras.
3. `src/i18n/casca.json`: a chave `"Ver mais ({n})"` com espanhol `"Ver más ({n})"` e inglês `"Show more ({n})"`, mesmos lugares. Tirar a chave `"Ver mais"` se nenhum outro arquivo a usa (conferir com grep em `src`).
4. Sem mudança em `src/components/format.ts`, `src/server/*`, `src/app/globals.css` ou `src/i18n/principal.json`.

## Testes
- `tests/unit/bots-nota9.spec.ts` (ajustado):
  - NOVOS: "Ver mais" vira "Ver mais ({n})" (três idiomas).
  - BN-U7 (novo): a regra `.bots-gaveta header` traz `border-bottom: 1px solid var(--color-border)`.
  - Os demais BN-U1 a BN-U6 seguem iguais.
- `tests/e2e/bots-nota9.spec.ts` (ajustado e com novos casos):
  - Mock novo `DEPOSITO` ("Depósito Aurora", inventado): tokens somados a 2.796.369.355 no Opus (US$ 1.865,45) e 1.234.567.890 no Haiku (US$ 900,00), uma linha sem preço, três sessões com o custo grande. A conta dos tokens é a soma dos cinco campos de `tokens` (a de `totalDeTokens` em `BotGaveta.tsx`); se a soma do mock não bater com o texto, ajuste o mock, não o teste.
  - BN-3: o botão da sessão vira `Ver mais (2)`; o "Opus 5.6 e mais 2" da primeira sessão continua.
  - BN-8: o botão de Concluída e o de Cancelada viram `Ver mais (2)`.
  - BN-9: o botão de tarefas e o de sessões viram `Ver mais (2)`.
  - BN-14 (novo): nas quatro larguras (390, 984, 1248, 1272), para cada linha de Por modelo e de sessões, nenhum par de textos de colunas diferentes se cruza, e na mesma linha a folga é de 8 px ou mais. Os textos são medidos com `Range.getClientRects()` sobre cada `[data-col]`, não pela célula. A coluna do custo de Por modelo termina no mesmo x nas três linhas (1 px de tolerância). E a gaveta não rola de lado.
  - BN-15 (novo): a 1248 e a 390 px, o cabeçalho (`header`) tem borda inferior de 1 px sólida, e a cor é igual à do filete `border-top` da primeira linha de tarefa.
  - BN-16 (novo): a 390 px, a tarefa em andamento (`[data-estado="in_progress"] a`) tem uma linha só, o link mede 44 px ou mais, e o centro do texto fica a até 1 px do centro do link.
  - BN-7, BN-10, BN-11, BN-12 e BN-13: sem troca de nome; BN-11 (alinhamento) e BN-13 (uma linha por célula, nowrap, nada de lado) são a guarda da nova forma e seguem valendo.
  - Helper novo `conflitos(li)`: roda dentro da página, sem referência a outro helper do arquivo; recebe `Element` (o `evaluateAll` passa `Element`).
- Antes da assinatura, faça o commit dos testes que mudam (`tests/unit/bots-nota9.spec.ts` e `tests/e2e/bots-nota9.spec.ts`), porque o WORKER do laço não mexe em `tests/`.

## Armadilhas
- Colunas com largura fixa e `nowrap` fazem o texto passar da coluna e cair em cima do vizinho. O nowrap não quebra o texto, então o teste precisa do retângulo do texto, não da célula.
- `max-content` por linha dá larguras diferentes em cada `li`: o custo sai de alinhamento (a coordenação apontou isso contra BN-11).
- O botão novo tem texto com parênteses: o `getByRole` do teste usa o nome inteiro (`Ver mais (2)`).
- O "e mais {n}" do nome do modelo e o "Ver mais ({n})" do botão são textos diferentes; não troque um pelo outro.
- A linha de borda do cabeçalho tem margem negativa (`margin: 0 -16px`): a borda cobre a largura toda da gaveta; não tire a margem para "consertar" a linha.
- Espere o elemento antes de `.all()`, de `evaluateAll` e de medir.

## Context
A terceira folha (T-20261222-bots-nota9-d) está no painel-v1 (PR 582): custo com quatro casas, Cancelada com Ver mais, ordem das situações e `Tokens N` em nowrap. O Designer apontou que, com números grandes, o tokens de Por modelo se sobrepõe ao custo: a coluna tem largura fixa e nowrap. Esta quarta folha corrige isso, põe a linha de base no cabeçalho, troca os textos dos botões para "Ver mais (N)" e centra a linha de tarefa a 390 px.

## Goal
A gaveta do bot mostra Por modelo sem texto sobreposto em nenhuma das quatro larguras, com "Ver mais (N)" nos botões que cortam a lista, uma linha separando o cabeçalho e as tarefas de uma linha centradas a 390 px.

## Mensagens esperadas na base
- Unidade, rodado nesta escrita (sem build, só leitura): BN-U3 vermelho (`Ver mais ({n}): Target cannot be null or undefined`, a chave "Ver mais ({n})" ainda não existe) e BN-U7 vermelho (`.bots-gaveta header` sem border-bottom). Os outros BN-U passam.
- Tela, não rodada nesta escrita (sem `.next`; o build precisa da vaga): esperado vermelho em BN-3, BN-8 e BN-9 (nome do botão), BN-14 (sobreposição de tokens com custo a 390 px, e a folga nas outras larguras), BN-15 (sem borda) e BN-16 (texto no alto do link). BN-1, BN-2, BN-4, BN-5, BN-6, BN-7, BN-10, BN-11 e BN-12 esperados verdes. BN-13 pode passar na base: o texto fica numa linha, só se sobrepõe ao custo; o defeito é pego por BN-14.

## Bordas
- entrada: 13 caracteres de tokens e custo grande (US$ 1.865,45) em Por modelo e nas sessões (tests/e2e/bots-nota9.spec.ts, BN-14, eval_2)
- legado: a tabela, o cartão e a ordem pelo cabeçalho seguem iguais (tests/e2e/bots-ajustes.spec.ts, BA-1, eval_2)
- colisao: "Ver mais (N)" e "e mais N" convivem na gaveta sem trocar de lugar (tests/e2e/bots-nota9.spec.ts, BN-3 e BN-9, eval_2)
- tempo: sessão sem início mostra "sem dado" e não quebra a coluna (tests/e2e/bots-detalhe.spec.ts, BD-2, eval_2)
- falha: texto que se cruza em qualquer largura reprova a folha (tests/e2e/bots-nota9.spec.ts, BN-14, eval_2)
- real: n/a — o repositório é público e os testes usam resposta inventada; a tela é olhada com o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, unidade (textos nos três idiomas, borda do cabeçalho pelo token) e as varreduras (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots.spec.ts tests/unit/bots-nota9.spec.ts tests/unit/bots-tela.spec.ts tests/unit/medidas.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --testTimeout=60000 --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a gaveta no navegador a 390, 984, 1248 e 1272 px (até 3 min de navegador)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bots-nota9.spec.ts tests/e2e/bots-detalhe.spec.ts tests/e2e/bots-ajustes.spec.ts -g "BN-|BD-|BA-1" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, textos nos três idiomas, borda do cabeçalho pelo token e as varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-8]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a gaveta a 390, 984, 1248 e 1272 px: Por modelo sem sobreposição e alinhada, sem rolar de lado, botões Ver mais (N), tarefa centrada a 390 px; a tabela como estava"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Nina | agentspec:python:code-reviewer

## Rollback Plan

Reverter os três arquivos de produto (`src/components/BotGaveta.tsx`, `src/components/bots.css`, `src/i18n/casca.json`) e os dois arquivos de teste desta folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- usar `max-content` por linha, que tira o alinhamento entre as linhas da mesma lista
- deixar texto de coluna com largura fixa e nowrap, que cai sobre o vizinho
- trocar o "e mais N" do nome do modelo pelo "Ver mais (N)" do botão
- trocar a cor da borda do cabeçalho por cor fixa, em vez do token
- editar os testes desta folha depois da assinatura, para fazer a conta passar

## Do-Not-Touch
- `src/server/bots.ts` e `src/server/*` (nenhuma conta nova; o servidor já manda todas as sessões)
- `src/components/format.ts` (as casas do custo já estão certas, da terceira folha)
- `src/app/globals.css`, `src/i18n/principal.json`, `src/i18n/traces.json`, `src/i18n/finops.json`
- `src/components/Bots.tsx`, `src/lib/tarefa.ts`, `src/lib/bots-tela.ts`, `src/lib/medidas.ts`, `src/lib/period.ts`, `src/lib/numero.ts`
- `tests/unit/bots.spec.ts`, `tests/e2e/bots-detalhe.spec.ts`, `tests/e2e/bots-ajustes.spec.ts`, `tests/e2e/bots-tela.spec.ts`, `tests/unit/static.spec.ts`

## Open Questions
- Em 390 px, quando a linha de Por modelo não cabe, a forma escolhida (coluna que pula para a linha de baixo, ou quebra por flex) é desenho: se o dono preferir outra, muda só o CSS, e os testes BN-14 e BN-11 seguem como guarda.
- O texto "Ver mais (N)" repete nas duas listas e em Concluída e Cancelada. Se o dono quiser outro texto para as sessões, muda a chave em `casca.json`, e o teste BN-U3 acompanha.
- O mock `DEPOSITO` soma 2.796.369.355 com os cinco campos de tokens. Se a conta de tokens mudar no servidor, o mock muda junto; o teste não aceita um número antigo.
