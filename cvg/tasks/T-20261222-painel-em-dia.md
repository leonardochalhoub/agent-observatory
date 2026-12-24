---
id: T-20261222-painel-em-dia
title: "Painel em dia: a leitura não espera, e a tela diz quando atrasou"
titulo: "A tarefa muda na hora, e a tela avisa atraso"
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
  - src/server/ingest.ts
  - src/server/watch.ts
  - src/server/fontes.ts
  - src/app/api/stream/route.ts
  - src/components/data.ts
  - src/components/AoVivo.tsx
  - src/components/ao-vivo.css
  - src/app/globals.css
  - src/i18n/ao-vivo.json
creates_paths:
  - tests/unit/leitura-em-fatias.spec.ts
  - tests/unit/leitura-parada.spec.ts
  - tests/e2e/painel-em-dia.spec.ts
source_note: "F18a painel-em-dia"
created: 2026-12-24T19:02:03Z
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
accepted_at: 2026-12-24T19:14:02Z
evidence_refs: []

tests:
  paths:
    - tests/unit/leitura-em-fatias.spec.ts
    - tests/unit/leitura-parada.spec.ts
    - tests/e2e/painel-em-dia.spec.ts
signed_off: true
signed_off_by: supervisor:Talita
signed_off_at: 2026-12-24T19:04:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a216b67e4c048f46a8188431f6e74694f727b24c6d3ab7c6d90b13f48f8e0d6b
accepted_tier: 1
accepted_attempt_id: 0918264a-15d6-4b2e-b0a6-3c8581f42818
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a216b67e4c048f46a8188431f6e74694f727b24c6d3ab7c6d90b13f48f8e0d6b
acceptance_record_digest: sha256:9a25071297bc909c94f55922deb48e273239acf6533aff44a662b1b453b8ee72
---
Papel: worker Otto | especialista-dados-ts.

# Painel em dia: a leitura das tarefas não espera a das conversas, e a tela diz quando os dados atrasaram

## Pedido do dono
"aqui fala que está me esperando, mas nada está me esperando" (24/12, 14h36, na página de uma tarefa já respondida); "continua lá" (24/12, 14h45); "eu quero todas ao vivo, com opção de pausar" (23/12, 19h08); "acontece bastante isso no site, já te pedi para resolver" (23/12, 13h26, sobre o aviso de dados desatualizados).

O que aconteceu: uma versão nova marcou todas as conversas antigas para reler (`cursor.size = -1`). A passada pelos arquivos levou 28 minutos, e o laço dela não devolve a vez ao Node: as duas leituras do Orca ficaram paradas. Uma conversa sozinha também segura: a maior tem 798 MB, e relê-la levou 51 s de uma vez (medido em 24/12, 15h39, numa cópia do banco). A tela seguiu dizendo "Ao vivo", porque o selo só vê falha de rede. Esta folha conserta as duas coisas. Não muda esquema do banco, não apaga linha nenhuma e não cria arquivo em `src/`.

## Behavior
- **B-1** — `ingestAll` devolve a vez ao Node (`await new Promise<void>((r) => setImmediate(r))`) no começo de um arquivo, sempre que já trabalhou 200 ms ou mais desde a última vez que devolveu. Nunca dentro de `ingestFile`, que tem uma transação aberta [pedido: "continua lá"]
- **B-2** — `ingestAll` aceita `opts.relerMs`. Um arquivo **só relê** quando o cursor dele tem `size = -1` e o `inode` e o `mtime` do cursor são os do arquivo agora. Com `relerMs`, a volta relê ao menos um arquivo assim e, depois que o tempo gasto neles passa de `relerMs`, deixa os outros para a próxima volta. `relerMs: 0` relê exatamente um por volta. Sem `relerMs`, tudo é relido na mesma volta, como hoje [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-3** — Arquivo marcado que mudou desde a última leitura (uma conversa em andamento) é lido já, sem contar no teto. Arquivo adiado entra em `present`, não entra em `memo.files` e volta na volta seguinte. No fim das voltas, os dados são os mesmos da releitura de uma vez [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-4** — `watch` chama `ingestAll` com `relerMs: 1_000` e `parteMs: 1_000`, nos dois laços (a função `loop`) [pedido: "continua lá"]
- **B-5** — `leituraParada(db, agora)`, exportada de `src/server/fontes.ts`: a hora de `last_ingest` quando ela tem **mais de** `PARADA_MS` (120.000 ms); com 120.000 exatos, em dia ou sem `last_ingest`, `null`. `leitura()` usa essa função na primeira condição de `situacao`, com o resultado de hoje [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- **B-6** — `/api/stream`: o evento `vivo` de 15 em 15 s leva `data: 1` em dia e `data: {"parada":"<ISO>"}` com a leitura parada. Ao conectar, logo depois de `: ok`, sai um `vivo` a mais só com a leitura parada; em dia, nada a mais [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-7** — Em `data.ts`, o estado do ao vivo ganha `parada` (ms ou `null`), que só o evento `vivo` muda: objeto com `parada` legível vira a hora; `1`, texto ilegível ou campo ausente viram `null`. O aviso `change` não mexe nela. `estadoDaPilula` ganha o estado `"atrasado"`, nesta ordem: pausada, sem conexão, falhas (como hoje) e, com zero falhas, `atrasado` antes de `buscando` e de `vivo` [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-8** — O selo (`AoVivo.tsx`), atrasado: `data-estado="atrasado"`, rótulo "Atrasado", "dados de HH:MM:SS" com a hora de `parada`, o triângulo que `Sinal` já desenha para `velho`, as cores de `velho` e nenhum botão "Tentar agora". O leitor de tela ouve "Atrasado" ao entrar e "Dados atualizados" ao sair [pedido: "acontece bastante isso no site, já te pedi para resolver"]
- **B-9** — O quadro do Dashboard (`LiveStatus`) diz "atrasado · dados de HH:MM:SS" no lugar de "ao vivo · dados de …"; caído, continua "reconectando…". A página não muda de altura [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-10** — Tela sem selo e sem `LiveStatus` (como a página da tarefa): `Stale` mostra `p.stale.atrasada[role=status]` com "Os dados desta tela são das HH:MM. O painel ainda está lendo o que veio depois.". Onde já há selo ou `LiveStatus`, nenhuma faixa. A faixa de falha de rede, que já existe, vence [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-11** — Os três textos novos entram em `src/i18n/ao-vivo.json`, nos três idiomas (tabela em Rótulos) [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-12** — `ingestAll` aceita `opts.parteMs` e o repassa a `ingestFile`: quando a leitura das linhas de um arquivo já levou `parteMs` ou mais e ainda há bytes depois da linha lida, ela para ali. O cursor guarda `offset`, `line`, `state` e `tail` do que foi lido, com `size = -1`, e a volta seguinte continua dali. Arquivo parado no meio não entra em `memo.files`. `parteMs: 0` lê uma linha por volta; sem `parteMs`, o arquivo inteiro, como hoje. Vale para todo arquivo lido por linhas, marcado ou não, e não vale para os lidos por inteiro (`whole`) [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-13** — A leitura a mais que `ingestFile` faz quando `size = -1` (o início errado da versão 1 do banco) roda só no adaptador `fabrica`, o único que devolve `v1StartedAt`, e nunca ao continuar um arquivo parado no meio: uma conversa marcada é lida uma vez, e não duas [pedido: "continua lá"]

## Onde mexer (arquivo e função)
1. `src/server/ingest.ts`: constante `FATIA_MS = 200`; em `ingestAll`, `let desde = performance.now()` antes do laço dos adaptadores e a pausa como primeira coisa dentro do `for await`; `opts` com `relerMs?: number`; uma função pequena, `soMarcado(cursor, path)`, que compara `inode` e `mtime` com `statSync(path)`; a consulta `SELECT inode, mtime FROM cursor WHERE path = ? AND size = -1` preparada uma vez por volta, com `prepare(db, …)`, e chamada com `shown`. Só quem está marcado paga o `statSync` a mais. Em `ingestFile`: último parâmetro `parteMs = Infinity`; a conta do tempo começa logo antes do laço de `completeLines`, e a parada é a última coisa dentro dele (`end < stat.size`); devolve `boolean`, verdadeiro quando leu até o fim (inclusive no `return` do arquivo sem mudança).
2. `src/server/watch.ts`: constante `RELER_MS = 1_000`, passada em `relerMs` e em `parteMs`, junto com `deriveEvery`.
3. `src/server/fontes.ts`: `leituraParada`, logo depois de `PARADA_MS`.
4. `src/app/api/stream/route.ts`: `const { db, listeners } = runtime()`.
5. `src/components/data.ts`: `estado`, `estadoAoVivo`, `desliga` (volta `parada` a `null`), `leituraDaPilula` (devolve `parada`), `estadoDaPilula` (`parada?: number | null`), `rotuloAoVivo(conectado, ultimoMs, parada = null)`, `LiveStatus`, `Stale` e o ouvinte de `vivo`, que continua chamando `rearma(s)` e só chama `mudaEstado` se o valor mudou.
6. `src/components/AoVivo.tsx`: `emFalha`, a fala, o rótulo e a hora mostrada.
7. `src/components/ao-vivo.css`: as duas regras de `velho` ganham `atrasado` **na frente**, nesta forma, porque um teste antigo confere o texto da regra: `.ao-pilula[data-estado="atrasado"] :is(.ao-texto, .ao-sinal), .ao-pilula[data-estado="velho"] :is(.ao-texto, .ao-sinal) { color: var(--espera-t); }` e `.ao-pilula[data-estado="atrasado"] .ao-texto, .ao-pilula[data-estado="velho"] .ao-texto { font-weight: 600; }`.
8. `src/app/globals.css`: uma linha logo depois de `.stale`: `.stale.atrasada { background: var(--color-subtle); color: var(--espera-t); border-color: var(--espera-t); }` (o fundo é preciso: sobre o cinza da página, `--espera-t` do tema claro dá 3,7 de contraste, e o mínimo é 4,5; sobre `--color-subtle` dá 5,1).
9. `src/i18n/ao-vivo.json`: os três textos.

## Armadilhas
- `LiveStatus` montado conta como "já diz a hora", mas não pode somar em `pilulas`: esse número liga a pausa e os tempos. Use um contador ao lado (`rotulos`), que sobe e desce no efeito de `LiveStatus`, com `emit()` nas duas pontas.
- `Stale` hoje só escuta `subscribe`. O estado do ao vivo avisa por `ouvePublica`, com `lePublica` de leitura: escute os dois. `ouvePublica` e `lePublica` são constantes declaradas mais abaixo no arquivo; dentro do componente isso funciona.
- No servidor e na primeira pintura, `Stale` devolve `null`: o valor de servidor de cada `useSyncExternalStore` não pode mostrar a faixa.
- `JSON.parse("1")?.parada` é `undefined`, e `Date.parse(undefined)` é `NaN`: os dois viram `null`.
- `estadoDaPilula` é chamada em testes antigos sem `parada`: o campo é opcional, e a comparação é `!= null`.
- Com a pausa entre arquivos, a passada dos arquivos e a do Orca podem se cruzar. Está certo: cada `ingestFile` é uma transação síncrona, e a segunda acha o cursor atualizado. Não crie trava nem fila.
- `watch` parado com uma passada no meio: ela acorda com o banco fechado e lança; o `catch` do `loop` já cala quando `stopped`. Não acrescente outro.
- Continuar um arquivo parado no meio não pede código novo de retomada: com `tail` do ponto em que parou, `grew` já dá verdadeiro (`stat.size > -1`), e `markStale` não roda de novo. Marca nova tem `tail` vazio, e por isso começa do início. Não crie outro valor de `size` nem mexa em `src/server/db.ts`.
- `ESPERA`, `CALMA_MS` e os tempos do selo não mudam.
- Só as duas letras `var(--espera-t)` que já existem em `ao-vivo.css`: um teste conta que ela aparece **uma** vez.

## Context
Testes já escritos e provados pelo coordenador contra um rascunho: `tests/unit/leitura-em-fatias.spec.ts` (PE-1 a PE-3, PE-10 e PE-11), `tests/unit/leitura-parada.spec.ts` (PE-4 a PE-6) e `tests/e2e/painel-em-dia.spec.ts` (PE-7 a PE-9). Em `ao-vivo-watchdog.spec.ts` e `orca-ritmo.spec.ts` mudou só o `vi.mock` de `runtime`, que ganhou um `db`; as afirmações são as de antes.

## Goal
Uma tarefa que muda no Orca muda no painel mesmo com ele relendo todas as conversas; e, se a leitura passar de 2 minutos sem terminar uma volta, toda tela diz que está atrasada e de que hora são os dados.

## Mensagens esperadas na base (antes da mudança)
- `tests/unit/leitura-em-fatias.spec.ts`: PE-1 `expected 0 to be greater than or equal to 1`; PE-2 `expected +0 to be 2` (a base relê tudo de uma vez); PE-10 `expected 5 to be 1` (lê a conversa inteira); PE-11 `expected 12 to be 8` (lê duas vezes).
- `tests/unit/leitura-parada.spec.ts`: `leituraParada is not a function`; PE-6 `expected 'vivo' to be 'atrasado'`.
- `tests/e2e/painel-em-dia.spec.ts`: PE-7 `data-estado` continua "vivo"; PE-8 o quadro continua "ao vivo"; PE-9 a faixa não aparece.

## Rótulos (chave em português → [espanhol, inglês])
- "Atrasado" → ["Con retraso", "Delayed"]
- "atrasado · dados de {hora}" → ["con retraso · datos de {hora}", "delayed · data as of {hora}"]
- "Os dados desta tela são das {hora}. O painel ainda está lendo o que veio depois." → ["Los datos de esta pantalla son de las {hora}. El panel todavía está leyendo lo que vino después.", "The data on this screen is from {hora}. The panel is still reading what came after."]
- Já existem e não se repetem: "dados de {hora}", "Dados atualizados", "Tentar agora".
- Texto que sai: nenhum.

## Bordas
- entrada: evento `vivo` com `1`, texto ilegível ou sem `parada` não acusa atraso (tests/unit/leitura-parada.spec.ts, PE-5, eval_1; tests/e2e/painel-em-dia.spec.ts, PE-7, eval_2)
- legado: banco sem `last_ingest`, e chamada de `ingestAll` sem `relerMs`, ficam como hoje (tests/unit/leitura-parada.spec.ts, PE-4; tests/unit/tokenomics-queued.spec.ts, TK-Q2, eval_1)
- colisao: conversa marcada para reler que cresce na mesma volta entra já; a que cresce ou é regravada com a leitura no meio não perde nem repete linha (tests/unit/leitura-em-fatias.spec.ts, PE-2, PE-10 e PE-11, eval_1)
- tempo: 120.000 ms ainda é em dia, e 120.001 já é atraso (tests/unit/leitura-parada.spec.ts, PE-4, eval_1)
- falha: com duas falhas de rede vale "parado"; sem rede, "sem conexão"; pausada, "pausado" (tests/unit/leitura-parada.spec.ts, PE-6, eval_1)
- real: a página de uma tarefa, o Dashboard a 1272 × 649 e Factories, com o servidor de verdade e o sinal de atraso mandado pelo teste (PE-7 a PE-9, eval_2)

## Success Criteria

```bash
# eval_1: tipos, a leitura em fatias, a leitura parada e os testes antigos do ao vivo (unidade; até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/leitura-em-fatias.spec.ts tests/unit/leitura-parada.spec.ts tests/unit/ao-vivo-watchdog.spec.ts tests/unit/ao-vivo-base.spec.ts tests/unit/ao-vivo-casos.spec.ts tests/unit/aviso-calmo.spec.ts tests/unit/tokenomics-queued.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: as três telas com o aviso de atraso (navegador, cerca de 1 min)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || { git checkout -q -- next-env.d.ts 2>/dev/null; return 1; }
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/painel-em-dia.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: a leitura longa devolve a vez, a releitura vai em partes sem perder nada, a leitura parada, o aviso do servidor e o que a tela diz"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-9, B-11, B-12, B-13]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "o selo em Factories, o quadro no Dashboard e a faixa na página da tarefa, entrando e saindo do atraso (e2e, três casos PE)"
    runnable: bash
    check_type: deterministic
    verifies: [B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 4
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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
- supervisor: Talita | agentspec:architect:genai-architect
- worker: Otto | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
