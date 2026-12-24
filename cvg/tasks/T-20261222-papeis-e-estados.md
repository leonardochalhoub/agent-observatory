---
id: T-20261222-papeis-e-estados
title: "Papéis, estados e frases da tarefa em três idiomas"
titulo: "Papéis e estados em três idiomas"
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
  - src/i18n/principal.json
  - src/lib/idioma.ts
  - src/lib/papel.ts
  - src/lib/estado.ts
  - src/lib/caixa.ts
  - src/lib/tarefa.ts
  - src/lib/esforco.ts
  - src/server/estado.ts
  - src/server/estados.ts
  - src/components/Quadro.tsx
  - tests/unit/tarefa-texto.spec.ts
  - tests/unit/todos-com-especialista.spec.ts
  - tests/unit/estados-ligacao.spec.ts
  - tests/unit/estado-verdadeiro.spec.ts
  - tests/unit/espera-do-github.spec.ts
  - tests/unit/idioma.spec.ts
  - tests/e2e/quadro-tela.spec.ts
  - tests/e2e/caixa-brilho.spec.ts
  - tests/e2e/cartao-papel.spec.ts
  - tests/e2e/grafo-face.spec.ts
  - tests/fixtures/idioma/principal.json
creates_paths:
  - src/i18n/arquitetura.json
  - src/i18n/detalhe.json
  - tests/unit/papeis-e-estados.spec.ts
  - tests/fixtures/idioma/197-arquitetura.json
  - tests/fixtures/idioma/197-detalhe.json
source_note: "F18a papeis-e-estados"
created: 2026-12-24T18:08:33Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/papeis-e-estados.spec.ts
    - tests/unit/tarefa-texto.spec.ts
    - tests/unit/todos-com-especialista.spec.ts
    - tests/unit/estados-ligacao.spec.ts
    - tests/unit/estado-verdadeiro.spec.ts
    - tests/unit/espera-do-github.spec.ts
    - tests/unit/idioma.spec.ts
    - tests/e2e/quadro-tela.spec.ts
    - tests/e2e/caixa-brilho.spec.ts
    - tests/e2e/cartao-papel.spec.ts
    - tests/e2e/grafo-face.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Raul | especialista-telas; leia a definição dela e atue como tal.

# Papéis, estados e frases da tarefa em três idiomas

## Pedido do dono
"adicione a seu lado esquerdo toggle pt-br/spanish spain/english usa with flags, que traduza tudo, menos os inputs do usuário e os traces etc. toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12/2026 21:11). "ao mudar de idioma no toggle, só mudam os nomes das opções na upper bar. precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si" (23/12 11:08). "sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (23/12 16:10). "Se é Beatriz, então é SUPERVISORA em PT-BR . precisa seguir e manter padrões" (23/12 17:29).

Decisão do dono (24/12, D3): a regra "SUPERVISORA Beatriz" vale nos textos que os bots escrevem; no painel nenhuma tela mostra o papel ao lado do nome de um agente. Esta folha não mexe nos bots.

## Behavior
- **B-1** — Os oito estados da caixa têm texto nos três idiomas, e o estado "esperando" é "Esperando WORKER" em português ("Esperando a un WORKER" em espanhol, "Waiting for a WORKER" em inglês). O motivo e a origem do veredito do JUIZ ("o JUIZ não aceitou o resultado", "veredito do JUIZ", "veredito do JUIZ no registro da Factory", "registro da Factory") saem pela tabela, e o português volta igual [pedido: "tradução é para todo o resto"]
- **B-2** — Papel sai sempre em maiúsculas e pela tabela: SUPERVISOR, WORKER, SUB-WORKER, JUIZ. Executor conta como WORKER. Nos três idiomas o papel fica igual em maiúsculas [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-3** — O tipo do juiz e o catálogo saem na tela pelas funções novas `tipoDoJuiz` e `catalogoNaTela`: "Fábrica" sai "Factory", "JUIZ (tipo não registrado)" para o tipo vazio, e um tipo desconhecido sai como veio depois de "JUIZ · ". O valor gravado no banco (`TIPO_JUIZ`, `catalogOf`, `judgment.judge_type`, `run.catalogo`) não muda; um teste prova isso [pedido: "toda operação nunca pode ser traduzida"]
- **B-4** — Nas frases da tarefa, `semSupervisor` e a frase "A arquitetura aparece aqui quando o SUPERVISOR for chamado." saem por `t`, com SUPERVISOR em maiúsculas e as datas por `datas`. O nome do agente e o título do despacho são dado: "Arrumar A e B" e "Filtros" saem iguais nos três [pedido: "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si"]
- **B-5** — "Supervisor chamado", "Supervisor chamado às {hora}" e "Supervisor chamado em {dia} às {hora}" saem por `t` em espanhol e em inglês. Se as três frases não estiverem nas tabelas quando a folha rodar, a folha para e volta ao dono; a folha não inventa tradução [pedido: "tradução é para todo o resto"]
- **B-6** — O effort que a fonte não deu sai "não registrado" traduzido; "medium", "low" e "high" são valores da fonte e ficam como estão [pedido: "tradução é para todo o resto"]
- **B-7** — O quadro conta com "1 WORKER" e "{n} WORKERS" pela função `contagem`, e saem de `principal.json` as chaves "1 worker" e "{n} workers". Nenhuma chave aparece em duas tabelas (ID-1) [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]

## Onde mexer (arquivo e função)
Só os doze arquivos fora de `tests/` abaixo. O restante é teste já commitado nesta branch.

1. `src/i18n/arquitetura.json` (novo): as 113 frases de `tests/fixtures/idioma/197-arquitetura.json`, copiadas com `cp` do arquivo de frases, sem as seis chaves que a `traces.json` já tem. Os textos não mudam. Não redigite.
2. `src/i18n/detalhe.json` (novo): as 88 frases de `tests/fixtures/idioma/197-detalhe.json`, do mesmo jeito, sem "modelo não registrado" e "Mostrar mais {n}".
3. `src/i18n/principal.json`: sai "1 worker" e "{n} workers". Nada mais.
4. `src/lib/idioma.ts`: importa as duas tabelas novas e soma em `TEXTOS`. Nada mais.
5. `src/lib/papel.ts`: `NOME_DO_PAPEL` sai por `t`; `tipoDoJuiz` e `catalogoNaTela` são funções novas (B-3); `especialistaRotulo` usa `catalogoNaTela`; `semEspecialistaTexto` diz "SUPERVISOR da Factory" (linha de `supervisor da Fábrica`); `rotuloPapel` devolve `t(NOME_DO_PAPEL[papel])` e traduz "chamada direta" e "conversa direta"; `tiposDoGrupo` devolve `t("{n} de código e SQL")` e `t("{n} de fidelidade dos números")`. `TEXTO_FONTE`, `TIPO_JUIZ`, `catalogOf` e `cabecalho` não mudam (o cabeçalho é da parte 6).
6. `src/lib/estado.ts`: `TEXTO_ESTADO.esperando` vira "Esperando WORKER".
7. `src/lib/caixa.ts`: "o juiz não aceitou o resultado" vira "o JUIZ não aceitou o resultado" e "veredito do juiz" vira "veredito do JUIZ" (o motivo e a origem, nas duas linhas do veredito).
8. `src/lib/tarefa.ts`: `DEPOIS` e as frases de `semSupervisor` passam por `t`, com SUPERVISOR em maiúsculas; `desde` e `quando` entram nas chaves "Na fila desde {hora}", "Na fila desde {dia} às {hora}", "Supervisor chamado às {hora}", "Supervisor chamado em {dia} às {hora}"; `nomeDoDespacho` devolve "Supervisor chamado" pela tabela, e o título que é dado volta como veio. A data passa por `datas`.
9. `src/lib/esforco.ts`: "não registrado" por `t`.
10. `src/server/estado.ts`: "o juiz não aceitou a entrega" vira "o JUIZ não aceitou a entrega" (linha 58).
11. `src/server/estados.ts`: "registro da Fábrica" vira "registro da Factory" (linha 310) e "veredito do juiz no registro da Fábrica" vira "veredito do JUIZ no registro da Factory" (linha 446). O servidor continua escrevendo português; a tela troca pelo `traduz`.
12. `src/components/Quadro.tsx`: linha 118 usa `contagem(c.workers, "1 WORKER", "{n} WORKERS")`, do mesmo jeito que `format.ts` já exporta `contagem`.

Não entram: `src/components/Caminho.tsx` e `src/components/ThemeButton.tsx` (são da tarefa 243, que mexe neles ao mesmo tempo); `src/server/factories.ts` (já tem "Agentes sem SUPERVISOR conhecido"); `src/i18n/traces.json`, `spec.json`, `foto.json`, `desempenho.json` (ficam como estão).

## Armadilhas
- `traduz` só recebe texto do site. Dado (nome do agente, título, projeto, tipo de juiz desconhecido, valor do effort) sai cru: a troca é feita antes, por `t` só no ramo do texto.
- O valor do papel na API e no endereço (`papel=worker`, `papel: "worker"`) continua em minúsculas. Só o texto que a pessoa lê vira maiúscula.
- `t` lê o idioma de agora e não redesenha sozinho: quem desenha o quadro já chama `useIdioma()`; não se muda isso aqui.
- A chave "Supervisor chamado" não está na tabela de frases que o dono aprovou. O laço não cria tradução: se faltar, para e pergunta.
- Chave repetida entre tabelas reprova o ID-1. Cada uma das 113 + 88 frases entra uma vez só.
- O teste ID-4 varre só os arquivos listados em `tests/fixtures/idioma/*.arquivos`; esta folha não adiciona arquivo de tela, então não mexe nessas listas.

## Context
Testes já commitados nesta branch (`testes e frases da folha papeis-e-estados`): `tests/unit/papeis-e-estados.spec.ts` (PE-1 a PE-7, e PE-4b), mais os testes antigos que citam o texto que muda, ajustados na mesma linha: `tests/unit/tarefa-texto.spec.ts` (linhas 30 a 36), `tests/unit/todos-com-especialista.spec.ts` (109, 117, 139), `tests/unit/estados-ligacao.spec.ts` (260, 261), `tests/unit/estado-verdadeiro.spec.ts` (25), `tests/unit/espera-do-github.spec.ts` (23), `tests/e2e/cartao-papel.spec.ts` (39), `tests/e2e/quadro-tela.spec.ts` (79), `tests/e2e/caixa-brilho.spec.ts` (7), `tests/e2e/grafo-face.spec.ts` (43). Fixtures: `tests/fixtures/idioma/197-arquitetura.json`, `tests/fixtures/idioma/197-detalhe.json` e `tests/fixtures/idioma/principal.json` (sem "1 worker" e "{n} workers").

Frases: as duas tabelas vêm de `~/.local/share/agent-observatory-specs/frases/197-arquitetura.json` (119) e `197-detalhe.json` (90). O detalhe é da parte 6 e entra aqui só pelo acordo de não mexer em `idioma.ts` duas vezes.

## Goal
Quem olha a arquitetura, a tarefa e o quadro vê papel, estado, motivo e frase da tarefa no idioma da bandeira; o valor que está no banco continua igual; e nada de português aparece em espanhol e em inglês nessas frases.

## Mensagens esperadas na base (medidas antes da folha)
- PE-1: `expected 'Esperando worker' to be 'Esperando WORKER'`.
- PE-3: `rotuloPapel` devolve "worker" em minúsculas; PE-4: `tipoDoJuiz` ainda não existe.
- PE-6: `expected 'Supervisor chamado às 21:13' not to match /chamado/` (as três frases da família ainda não estão nas tabelas).
- TT-3: `expected [ 'Na fila desde 21:13', …(1) ]` (a frase de "sem supervisor" ainda em minúsculas).
- ID-1: `197-arquitetura.json: delegou: expected undefined` (a tabela nova ainda não existe).

## Rótulos
- texto trocado: Esperando worker
- texto trocado: o juiz não aceitou o resultado
- texto trocado: veredito do juiz
- texto trocado: registro da Fábrica
- texto trocado: supervisor da Fábrica
- texto trocado: sem supervisor até agora
- texto trocado: chamar um supervisor
- texto trocado: 1 worker
- texto trocado: 3 workers
- texto novo: Esperando WORKER
- texto novo: SUPERVISOR da Factory
- texto novo: Supervisor chamado às {hora}

## Bordas
- entrada: título de despacho que é dado, "Filtros", e agente com nome "Arrumar A e B", iguais nos três (tests/unit/papeis-e-estados.spec.ts, eval_1)
- legado: tipo de juiz vazio ou não registrado vira "JUIZ (tipo não registrado)" sem quebrar a conta (tests/unit/papeis-e-estados.spec.ts, eval_1)
- colisao: um nome que é texto do site ("Factory", "Fábrica") como dado do banco continua igual; e a contagem de WORKER com executor junto (tests/unit/papeis-e-estados.spec.ts, eval_1)
- tempo: tarefa na fila de hoje e de outro dia, 21/12 e 23/12, com a data por `datas` (tests/unit/papeis-e-estados.spec.ts, eval_1)
- falha: tipo de juiz que o banco não conhece sai como veio, depois de "JUIZ · " (tests/unit/papeis-e-estados.spec.ts, eval_1)
- real: o quadro com dados da tela de verdade, nos três idiomas, e a conta do WORKER (tests/e2e/quadro-tela.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade. Tudo que muda de texto nesta folha, com o typecheck antes.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/papeis-e-estados.spec.ts tests/unit/tarefa-texto.spec.ts tests/unit/todos-com-especialista.spec.ts tests/unit/estados-ligacao.spec.ts tests/unit/estado-verdadeiro.spec.ts tests/unit/espera-do-github.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a tela (quadro, caixa, cartão e grafo) com o build novo; o playwright sozinho no flock
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 600 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock timeout 600 npx playwright test tests/e2e/quadro-tela.spec.ts tests/e2e/caixa-brilho.spec.ts tests/e2e/cartao-papel.spec.ts tests/e2e/grafo-face.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e os testes de unidade que citam papel, estado e frase da tarefa, com os três idiomas, a tabela e o valor do banco"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "quadro, caixa, cartão e grafo na tela, com o build novo: textos e WORKER em maiúsculas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-7]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 5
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
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Raul | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/components/Caminho.tsx` (tarefa 243 mexe nele ao mesmo tempo)
- `src/components/ThemeButton.tsx` (tarefa 243)
- `src/components/Graph.tsx` (parte 5)
- `src/i18n/traces.json` (tarefa de traces já pronta)
- `src/i18n/desempenho.json` (a chave "não registrado" fica como está)
- `src/i18n/spec.json` e `src/i18n/foto.json` (parte 5)
- `src/server/label.ts`
- `src/server/derive.ts`
- `src/server/factories.ts` ("Agentes sem SUPERVISOR conhecido" já está certo)

## Open Questions
- A família "Supervisor chamado" (três frases: sem hora, às {hora}, em {dia} às {hora}) não está em 197-arquitetura.json nem em 197-detalhe.json nem nas tabelas. Sem ela, B-5 não fecha. Decisão do dono: incluir as traduções nas frases, ou tirar B-5 do escopo.
- "registro da Factory" e "SUPERVISOR da Factory" saem assim também em português (o anexo K pede; o site mistura "Fábrica" e "Factory" hoje). Confirmar o rótulo.
- "padrão do provedor · não ajustável no Codex" fica com a tradução de traces.json (a frase nova diz "valor del proveedor"). A de lá fica.
- Tamanho: 10 caminhos de escrita e 2 criados, effort S. A tabela de tamanho prevê S com até 2 caminhos e folha.py aceita só XS ou S; decisão do dono sobre dividir a folha ou aceitar.

