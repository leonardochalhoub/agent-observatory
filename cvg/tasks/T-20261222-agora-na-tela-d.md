---
id: T-20261222-agora-na-tela-d
title: "A página da tarefa diz o que acontece agora: frase, cartão do quadro e caixa Na fila"
titulo: "O que acontece agora: fila, teste ou entrega"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/agora.ts
  - src/components/Graph.tsx
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/i18n/principal.json
creates_paths:
  - src/lib/agora-texto.ts
  - src/components/Agora.tsx
  - src/components/agora.css
source_note: "F18a agora-na-tela"
created: 2026-12-24T17:52:42Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T19:08:27Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Rita
signed_off_at: 2026-12-24T19:00:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:26de91509e4c35333985550ea6893338b842ec40945251cc120147b2d3e83098
accepted_tier: 1
accepted_attempt_id: a636fe10-eead-483a-851b-936f99bf369d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:26de91509e4c35333985550ea6893338b842ec40945251cc120147b2d3e83098
acceptance_record_digest: sha256:6fe5b2138d76b37328181285d6412182ead567892717dc60c6ca62342d6a9629
---
Papel: worker Lia | especialista-telas.

# O que acontece agora: a frase na página da tarefa, o nó "Na fila" no grafo e a linha do cartão do quadro

## Pedido do dono
"o que tem errado aqui. demorando muito" (23/12, 21h53, na página da tarefa 221); "essa também só o supervisor" (23/12, 21h38, na mesma página); "por que essa está em andamento como sem ninguém" (23/12, 18h04, com foto do quadro); "crie nova spec para que as tarefas forneçam de forma rápida essa informação: onde as horas e minutos foram, como, quais motivos" (23/12, 15h50). Hoje, com o código em teste, a página diz "Sem resultado" e a espera por vaga não aparece em lugar nenhum (SPEC_F62_AGORA.md, §2 e F2).

A Factory já grava o passo (folha 1, `passo-de-agora`). O servidor já põe o campo `agora` nas respostas de `/api/tarefas/<n>`, `/api/quadro` e `/api/runs/<id>/tree` (folha 2, `agora-na-resposta`). Esta folha muda a tela e corrige, no servidor, o nome do especialista (B-7). Não muda dado, rota nem total.

Regras suas para todas as telas (SPEC_F62_AGORA.md, D2): "três idiomas, papéis em maiúsculas e o botão de pausa, que para tudo".

## Behavior
- **B-1** — Tarefa em andamento com um passo vivo: uma linha `p[data-testid="agora-frase"]`, `aria-live="polite"`, logo abaixo do título e acima da faixa de números, margem de cima 6 px e de baixo 10 px, sem caixa e sem fundo, largura máxima 720 px. A tela ordena os passos pelo mais antigo e mostra o primeiro; os outros vão para a dica (`title`) do `p`, sem `**`. Sem passo, ou com a tarefa fora de em andamento, a linha não existe e a página fica como hoje, com zero de altura a mais [pedido: "onde as horas e minutos foram"]
- **B-2** — A frase vem de `fraseDoPasso` em `src/lib/agora-texto.ts`, com a chave da tabela do passo (`fila`, `escrevendo`, `testando`, `conferindo`, `entregando`). O artigo concorda com o gênero do nome da WORKER: `generoDoNome` é feminino quando o nome termina em "a" (menos Juca, Luca e Joca) ou está na lista Alice, Iris, Beatriz, Raquel, Ester, Isabel, Ines, Ruth, Lis, Carmen; os outros são masculinos. Com Nina: "A WORKER **Nina** está escrevendo o código há **3 min**."; com Caio: "O WORKER **Caio** está escrevendo o código há **3 min**." e "O código do WORKER **Caio** está em teste há **3 min**.". Sem nome, o sujeito é "A folha" nos passos de escrita e entrega, e "O código" nos outros; nunca um nome genérico. Na fila, com `na_frente` 0 termina em "é a próxima"; com `na_frente` ausente (`null`) a frase não diz quantos estão na frente e termina no tempo: nunca um zero nem um palpite [pedido: "o que tem errado aqui. demorando muito"]
- **B-3** — Tempo, em `tempoDoPasso(desde, agoraMs, t)`: "menos de 1 min" (inclusive tempo negativo, de relógio 1,5 s adiantado); de 1 min a 59 min, "N min"; a partir de 60 min, "H h MM min" (ex.: "1 h 05 min"). O "há" fica fora do tempo, na frase. Os minutos se atualizam a cada 60 s, sem animação [pedido: "onde as horas e minutos foram"]
- **B-4** — O nó "Na fila" no grafo (`src/components/Graph.tsx`): um nó sintético por passo `fila`, do mesmo tamanho das caixas, ligado à raiz por uma aresta "delegou" (`kind` spawn) igual às outras, com `data-testid="agora-fila"` e `data-external-id="agora-fila-<i>"`. Conteúdo: ampulheta e "Na fila"; "WORKER Nome"; o especialista; "há 12 min · 2 na frente" (sem a cauda quando `na_frente` é `null`); "ainda sem custo" em muted, nunca "US$ 0,00". Sem anel, com a borda de caixa comum (sem tracejado), sem painel no clique. Fica fora de `trabalhos`: não entra em `data-workers`, nem no total, nem no número de caixas `node`. Só aparece quando a raiz está `running`, e só quando `agora` traz o passo. Também aparece na lista em árvore da tela estreita, como uma linha "Na fila" de nível 1 [pedido: "essa também só o supervisor"]
- **B-5** — Cartão do quadro, `[data-testid="quadro-cartao"][data-numero="<n>"]`, em Em andamento com passo vivo: o último trecho da linha de números ("há 3 min", que é `ha(desde)`) vira o trecho do passo ("na fila · 12 min", "escrevendo · 3 min", "em teste · 3 min", "conferindo · 3 min", "entregando · 1 min"). A altura do cartão é a mesma com e sem o passo a 1272, 984 e 390 px. Quando faltar largura na linha (ver Armadilhas), "N workers" sai dela e vai para a dica (`title`) do cartão [pedido: "por que essa está em andamento como sem ninguém"]
- **B-6** — O anel de Em andamento não muda por causa do passo: a coluna gira como hoje, porque a regra do dono para Em andamento fica como está [pedido: "por que essa está em andamento como sem ninguém"]
- **B-7** — Nome do especialista: o `especialista` do passo chega cortado no primeiro `;`, `,` ou espaço ("especialista-telas; leia a definição dela…" vira "especialista-telas"). Corrigido em `src/server/agora.ts` (`cortaEspecialista`), e provado em tests/unit/agora-especialista.spec.ts (AE-1 e AE-2) [pedido: "crie nova spec para que as tarefas forneçam de forma rápida essa informação"]
- **B-8** — Pausar a atualização (botão "Pausar atualização", que só existe na execução e nas listas) congela os minutos: o nó "Na fila" fica como estava. A frase da página da tarefa respeita a pausa global (`leituraDaPilula().pausada`). Não se cria botão novo nem linha "pausado às" [pedido: "o botão de pausa, que para tudo"]
- **B-9** — Textos nos três idiomas, em `src/i18n/principal.json` (chave em português, `[espanhol, inglês]`). "Na fila" e "WORKER" já existem em `src/i18n/listas.json` e não se repetem. Os artigos masculinos e femininos têm chaves próprias, em espanhol "El"/"La" e "del"/"de la"; em inglês, o texto não muda com o gênero [pedido: "três idiomas, papéis em maiúsculas"]

## Onde mexer (arquivo e função)
1. `src/server/agora.ts`: `cortaEspecialista(s)`, usado em `passoDe` no campo `especialista`. Nada mais: o resto do arquivo é da folha `agora-na-resposta` e fica como está.
2. `src/lib/agora-texto.ts` (novo, puro, sem React): `generoDoNome(nome)`, `tempoDoPasso(desde, agoraMs, t)`, `fraseDoPasso(p, agoraMs, t)`, `linhaDaFila(p, agoraMs, t)`, `naFrenteDoPasso(p, t)`, `cartaoDoPasso(p, agoraMs, t)`, `partesDoTexto(s)`. `Tradutor = (chave: Chave, valores?) => string`, que é a `t` de `@/lib/idioma`; as chaves são literais, então o `tsc` confere cada uma contra `TEXTOS`.
3. `src/components/Agora.tsx` (novo): `Frase({ passos })`, para a página, e `ConteudoFila({ passo, agoraMs })`, para o nó do grafo. `Frase` usa `useIdioma()`, um `setInterval` de 60 s e `leituraDaPilula().pausada` de `./data` (B-8).
4. `src/components/agora.css` (novo): `.agora-fila` (cor muted e estado em ink); importado por `Agora.tsx`.
5. `src/components/Graph.tsx`: `noDaFila(tree)` (novo, perto de `build`) devolve os nós e as arestas; `build` junta esses nós a `visiveis` antes do `layoutGraph`, sem tocar em `juntada.nodes` (assim `trabalhos` e `data-workers` ficam iguais). `face()` desenha `ConteudoFila` para o nó com passo; `flowNodes` não põe `caixa-<estado>` nele; `abrirNo` sai sem abrir nada para ele; a lista em árvore ganha a linha "Na fila" de nível 1.
6. `src/app/tarefas/[numero]/page.tsx`: só `<Frase passos={carga.dados.agora} />`, logo depois do `</div>` de `tarefa-topo`, com `t.estado === "in_progress"`. Não renderiza caixa.
7. `src/app/tarefas/[numero]/tarefa.css`: `.agora-frase` (28 px de linha, 15/500, `margin: 6px 0 10px`, `max-width: 720px`). Abaixo de 900 px, até 3 linhas.
8. `src/components/Quadro.tsx`: em `Meta`, `passo` = `c.agora?.[0]` quando em andamento; o trecho `ha(c.desde, agora)` vira `cartaoDoPasso(passo, agora, t)`. Em `CartaoQuadro`, com passo e `N workers`, o `title` do cartão recebe o texto dos workers.
9. `src/components/quadro.css`: `@container (max-width: 320px)` esconde o trecho dos workers na linha de números (ele segue no `title`).
10. `src/i18n/principal.json`: as chaves novas (lista em Rótulos).

## Armadilhas
- Cartão do quadro: com o passo, o cartão cresce 18 px a 984 e a 390 px se os workers ficam na linha. Ponha `container-type: inline-size` na linha `.quadro-meta` e esconda o trecho dos workers com `@container (max-width: 320px)` (medido no protótipo: passa a 1272, 984 e 390 px), só quando há passo; a dica (`title`) leva "N workers".
- `agora` pode vir `null` ou `[]`: o caminho tem de ser o mesmo da página de hoje (B-1 e AG-7).
- Dois passos da mesma tarefa: o mais antigo primeiro, o outro na dica (AG-8). Não some.
- O nó "Na fila" é sintético: id negativo (`FILA_BASE`), fora de `trabalhos`. Ninguém pode contar o nó no `data-workers`, no total nem em `node` (AG-6).
- Na raiz que terminou, o nó não aparece (AG-6, segunda parte).
- `titulo` e `folha` vêm cortados em 120 letras do servidor; a tela só põe em texto, nunca em HTML.
- Números só pelas funções de número (`int`, `dataCurta`, `ha`). Nada de `toFixed` na tela.
- Sem cor fixa em `.ts` ou `.tsx`: `var(--...)` de `globals.css` e `quadro.css`.
- O teste não depende do `Date.now()` real: `page.clock` fixa a hora (`AGORA` em `dashboard-cena.ts`).
- A tela do grafo é `/?run=<id>` (`RunTabs` em `src/app/page.tsx`), não `/execucoes`, que renderiza a lista. O helper `openRun` de `tests/e2e/app.ts` já faz esse caminho.

## Context
Testes novos: `tests/unit/agora-texto.spec.ts` (AT-1 a AT-6), `tests/unit/agora-especialista.spec.ts` (AE-1 e AE-2), `tests/e2e/agora-tela.spec.ts` (AG-1 a AG-8). Ajustes em testes antigos: `tests/fixtures/idioma/principal.arquivos` ganha `src/components/Agora.tsx` (ver `draft/testes.patch`). Os testes do grafo e do quadro sem o campo `agora` não mudam: caem no caminho de hoje.

## Ciclo anterior

- causa: AG-7 comparava a posição absoluta da faixa e caía no aceite com a máquina cheia
- correcao: o caso mede o vão entre o título e a faixa
- skill: task-spec

## Goal
Quem abre uma tarefa em andamento lê em uma frase quem faz o quê agora e desde quando; quem olha o grafo vê a WORKER na fila como um nó, sem mexer na conta; e o quadro diz o mesmo, sem ficar mais alto.

## Mensagens esperadas na base (antes da mudança)
- `tests/unit/agora-texto.spec.ts`: `Failed to resolve import "../../src/lib/agora-texto"` (arquivo novo).
- `tests/unit/agora-especialista.spec.ts`, AE-1: `expected 'especialista-telas; leia a definição dela e atue como tal.' to be 'especialista-telas'`.
- `tests/e2e/agora-tela.spec.ts`: AG-1 `agora-frase` não encontrado; AG-4 `quadro-meta` sem "escrevendo · 3 min"; AG-6 `agora-fila` não encontrado; AG-8 frase com "A WORKER Caio" (o masculino ainda não existe).

## Rótulos (chave em português → [espanhol, inglês]; `{}` são variáveis)
- Feminino, com WORKER (já existentes, mantidos): "A WORKER **{nome}** espera vaga da máquina há **{tempo}**, {fila}." → ["La WORKER **{nome}** espera turno en la máquina desde hace **{tempo}**, {fila}.", "WORKER **{nome}** has been waiting for a machine slot for **{tempo}**, {fila}."]; "A WORKER **{nome}** espera vaga da máquina há **{tempo}**." → ["La WORKER **{nome}** espera turno en la máquina desde hace **{tempo}**.", "WORKER **{nome}** has been waiting for a machine slot for **{tempo}**."]
- Masculino, novo: "O WORKER **{nome}** espera vaga da máquina há **{tempo}**, {fila}." → ["El WORKER **{nome}** espera turno en la máquina desde hace **{tempo}**, {fila}.", "WORKER **{nome}** has been waiting for a machine slot for **{tempo}**, {fila}."]; "O WORKER **{nome}** espera vaga da máquina há **{tempo}**." → ["El WORKER **{nome}** espera turno en la máquina desde hace **{tempo}**.", "WORKER **{nome}** has been waiting for a machine slot for **{tempo}**."]
- Sem nome, novo: "O código espera vaga da máquina há **{tempo}**, {fila}." → ["El código espera turno en la máquina desde hace **{tempo}**, {fila}.", "The code has been waiting for a machine slot for **{tempo}**, {fila}."]; "O código espera vaga da máquina há **{tempo}**." → ["El código espera turno en la máquina desde hace **{tempo}**.", "The code has been waiting for a machine slot for **{tempo}**."]
- Escrita, feminino: "A WORKER **{nome}** está escrevendo o código há **{tempo}**." → ["La WORKER **{nome}** está escribiendo el código desde hace **{tempo}**.", "WORKER **{nome}** has been writing the code for **{tempo}**."]
- Escrita, masculino: "O WORKER **{nome}** está escrevendo o código há **{tempo}**." → ["El WORKER **{nome}** está escribiendo el código desde hace **{tempo}**.", "WORKER **{nome}** has been writing the code for **{tempo}**."]
- Escrita, sem nome: "A folha está escrevendo o código há **{tempo}**." → ["La hoja está escribiendo el código desde hace **{tempo}**.", "The leaf has been writing the code for **{tempo}**."]
- Teste, feminino: "O código da WORKER **{nome}** está em teste há **{tempo}**." → ["El código de la WORKER **{nome}** está en prueba desde hace **{tempo}**.", "The code from WORKER **{nome}** has been in testing for **{tempo}**."]
- Teste, masculino: "O código do WORKER **{nome}** está em teste há **{tempo}**." → ["El código del WORKER **{nome}** está en prueba desde hace **{tempo}**.", "The code from WORKER **{nome}** has been in testing for **{tempo}**."]
- Teste, sem nome: "O código está em teste há **{tempo}**." → ["El código está en prueba desde hace **{tempo}**.", "The code has been in testing for **{tempo}**."]
- Conferência, feminino: "O código da WORKER **{nome}** está sendo conferido em cópia limpa há **{tempo}**." → ["El código de la WORKER **{nome}** se está revisando en una copia limpia desde hace **{tempo}**.", "The code from WORKER **{nome}** has been checked in a clean copy for **{tempo}**."]
- Conferência, masculino: "O código do WORKER **{nome}** está sendo conferido em cópia limpa há **{tempo}**." → ["El código del WORKER **{nome}** se está revisando en una copia limpia desde hace **{tempo}**.", "The code from WORKER **{nome}** has been checked in a clean copy for **{tempo}**."]
- Conferência, sem nome: "O código está sendo conferido em cópia limpa há **{tempo}**." → ["El código se está revisando en una copia limpia desde hace **{tempo}**.", "The code has been checked in a clean copy for **{tempo}**."]
- Entrega, feminino: "A WORKER **{nome}** está entregando o código há **{tempo}**." → ["La WORKER **{nome}** está entregando el código desde hace **{tempo}**.", "WORKER **{nome}** has been delivering the code for **{tempo}**."]
- Entrega, masculino: "O WORKER **{nome}** está entregando o código há **{tempo}**." → ["El WORKER **{nome}** está entregando el código desde hace **{tempo}**.", "WORKER **{nome}** has been delivering the code for **{tempo}**."]
- Entrega, sem nome: "A folha está entregando o código há **{tempo}**." → ["La hoja está entregando el código desde hace **{tempo}**.", "The leaf has been delivering the code for **{tempo}**."]
- Fila e tempo: "{n} na frente" → ["{n} delante", "{n} ahead"]; "é a próxima" → ["es la próxima", "is next"]; "menos de 1 min" → ["menos de 1 min", "less than 1 min"]; "{n} min" → ["{n} min", "{n} min"]; "{h} h {m} min" → ["{h} h {m} min", "{h} h {m} min"]; "há {tempo}" → ["desde hace {tempo}", "for {tempo}"]
- Cartão e nó: "na fila · {tempo}" → ["en cola · {tempo}", "in queue · {tempo}"]; "escrevendo · {tempo}" → ["escribiendo · {tempo}", "writing · {tempo}"]; "em teste · {tempo}" → ["en prueba · {tempo}", "in testing · {tempo}"]; "conferindo · {tempo}" → ["revisando · {tempo}", "checking · {tempo}"]; "entregando · {tempo}" → ["entregando · {tempo}", "delivering · {tempo}"]; "ainda sem custo" → ["aún sin costo", "no cost yet"]
- Já existem em `src/i18n/listas.json` e não se repetem: "Na fila" e "WORKER".
- Texto que sai: nenhum.

## Bordas
- entrada: passo sem `worker`, `especialista` ou `naFrente`, e etapa fora da lista (tests/unit/agora-texto.spec.ts, AT-1 e AT-3, eval_1; tests/e2e/agora-tela.spec.ts, AG-1, eval_2)
- legado: resposta sem o campo `agora`, ou com `agora: null` ou `[]`: a página e o grafo ficam como hoje (tests/e2e/agora-tela.spec.ts, AG-7, eval_2; o grafo antigo em `grafo.spec.ts`, eval_2)
- colisao: dois passos da mesma tarefa: o mais antigo na frase, o outro na dica (tests/e2e/agora-tela.spec.ts, AG-8, eval_2)
- tempo: menos de 1 min, 59 min, 60 min (1 h 00 min), 65 min, e tempo negativo de 1,5 s (tests/unit/agora-texto.spec.ts, AT-2, eval_1)
- falha: tarefa fora de em andamento não mostra a frase, mesmo com passo; raiz que terminou não mostra o nó "Na fila"; pausa congela os minutos (tests/e2e/agora-tela.spec.ts, AG-1, AG-6 e AG-3, eval_2)
- real: escrita de 3 min a 1272 × 649 com título de duas linhas; cartão do quadro a 1272, 984 e 390 px; grafo com a WORKER na fila e `data-workers` igual (AG-2, AG-4 e AG-6, eval_2)

## Success Criteria

```bash
# eval_1: tipos, a frase, o tempo, o gênero, o cartão e o nome do especialista (unidade; até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/agora-texto.spec.ts tests/unit/agora-especialista.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a tela (página, grafo, quadro) nos oito casos AG, mais três casos antigos que medem o grafo e a página (navegador, até 3 min)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || { git checkout -q -- next-env.d.ts 2>/dev/null; return 1; }
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agora-tela.spec.ts tests/e2e/cartao-das-tentativas.spec.ts tests/e2e/grafo.spec.ts tests/e2e/tarefa-pagina.spec.ts -g "AG-|A-6|E-ARCH F-SUP|TP-1" 2>&1 | tail -40
}
```

Escolha dos casos antigos (medidos pelo que muda no grafo e na página): `cartao-das-tentativas` "A-6" (sete cartões e `data-workers` de 6, com a equipe; é a conta que o nó da fila não pode mudar); `grafo.spec` "E-ARCH F-SUP" (caixas e arestas do supervisor com dois workers; pega a mudança de layout); `tarefa-pagina` "TP-1" (a barra de arquitetura a 190 px do topo; pega a linha nova da frase quando ela aparece com a tarefa em andamento). O tempo de navegador é estimado em 3 min para os oito AG mais os três antigos; a medida real fica com quem assina.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: a frase nos cinco passos e nos dois gêneros, o tempo, o negrito, o cartão e o nome do especialista cortado"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-5, B-7, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a frase na página em 1272 × 649, o nó Na fila no grafo (aresta, data-workers, sem painel), o cartão e os três idiomas (e2e, oito casos AG e três antigos com -g)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5, B-8, B-9, B-6]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- supervisor: Rita | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
