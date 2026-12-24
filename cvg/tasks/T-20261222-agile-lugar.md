---
id: T-20261222-agile-lugar
title: "Aba Agile: o servidor diz o lugar de cada história"
titulo: "Lugar de cada história no servidor"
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
  - src/server/quadro.ts
  - src/server/agile/arvore.ts
creates_paths:
  - tests/unit/agile-lugar.spec.ts
  - tests/unit/quadro-agile-trecho.spec.ts
source_note: "F18a agile-lugar"
created: 2026-12-24T18:06:17Z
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
accepted_at: 2026-12-24T18:20:07Z
evidence_refs: []

tests:
  paths:
    - tests/unit/agile-lugar.spec.ts
    - tests/unit/quadro-agile-trecho.spec.ts
signed_off: true
signed_off_by: supervisor:Diana
signed_off_at: 2026-12-24T18:10:22Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9a1c907c7c1a8656a527656c7450e4539a92883fc73f9c70b6f207b682e3a9c0
accepted_tier: 1
accepted_attempt_id: bb3d5853-776b-4dec-a643-ce1bb7d2a259
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9a1c907c7c1a8656a527656c7450e4539a92883fc73f9c70b6f207b682e3a9c0
acceptance_record_digest: sha256:040731e5244676c6cdc274f5812c8f30455cae27616f224f7c7355326978529b
---
Papel: worker Nilo | especialista-dados-ts; leia a definição dela e atue como tal.

# O servidor diz o lugar de cada item (folha 1 da tarefa 280)

## Pedido do dono
"quero uma cópia personalizada do Jira. [...] A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)" (23/12). "eu quero que os cards nos quadros kanban (dashboard e Project Management) possam ser movidos com clique do mouse, para eu poder alterar sua ordem de prioridade se quiiser" (23/12). "Quero isso bem completo [...] ser muito bonito é fundamental" (23/12).

Fonte: Task-Spec `SPEC_F84_QUADRO_POR_EPICO.md` v1 (fora do repositório), itens B, D, G, H e I do anexo técnico, e R-2, R-15, A-10 e D1. Só servidor: nenhuma tela, nenhuma rota nova, nenhum campo antigo sai. Base: `origin/painel-v1`.

Trechos do anexo técnico (item B), que o pedido manda cumprir:
- tiradas de `quadro()` sem mudar a conta
- 1 = a primeira da coluna dela, na ordem do Dashboard; null se cancelada ou em Revisão
- tem a tag Revisão: conta na árvore, não aparece no quadro nem no backlog
- o mesmo código do cartão do Dashboard, também sem-sinal e a espera do GitHub
- a mesma hora do cartão do Dashboard
- pedidaEm: string | null; // t.criadaEm
- e, no alto, `ordem: { versao: number; lista: number[] }`, igual à de `/api/quadro`
- `emAndamentoDe` só para as da coluna Em andamento
- `montaArvore` continua pura
- Nada sai da resposta de hoje

## Behavior
- **B-1** — `quadro.ts` exporta `entradaDe(t, pos)` (devolve `desde` e `primeiro`), `ordenaColunas(entradas, lista)` (o `sort` de hoje, a retirada de quem está em Revisão e o `aplicaOrdem`) e `emAndamentoDe(db, tarefas, agora)` (o `quemTrabalha` com os passos vivos). Saem de `quadro()` sem mudar a conta: `quadro()` devolve o mesmo JSON de antes para o mesmo banco e a mesma ordem guardada. `quadro()` e `arvore()` chamam as mesmas três funções. [pedido: "tiradas de `quadro()` sem mudar a conta"] Prova: AL-1 (eval_1).
- **B-2** — Cada história de `arvore(db)` ganha `lugar: number | null`: 1 é a primeira da coluna dela na ordem do Dashboard, contando a coluna inteira (sem filtro de factory, épico ou pessoa); `null` se cancelada ou em Revisão. Concluída conta todas, desde o começo (não há período na árvore). Em cada coluna a ordem é `ordenaColunas` sobre todas as tarefas da coluna. [pedido: "1 = a primeira da coluna dela, na ordem do Dashboard; null se cancelada ou em Revisão"] Prova: AL-2 (eval_1).
- **B-3** — Cada história ganha `revisao: boolean`, `true` quando tem a tag Revisão. Essas contam na árvore e não entram no quadro nem no backlog. [pedido: "tem a tag Revisão: conta na árvore, não aparece no quadro nem no backlog"] Prova: AL-3 (eval_1).
- **B-4** — Cada história ganha `estado: Estado["codigo"]` com o mesmo código do cartão do Dashboard, incluindo `sem-sinal` e a espera do GitHub. [pedido: "o mesmo código do cartão do Dashboard, também sem-sinal e a espera do GitHub"] Prova: AL-4 (eval_1).
- **B-5** — Cada história ganha `desde: string | null` com a mesma hora que o cartão do Dashboard mostra, inclusive a da espera do GitHub. [pedido: "a mesma hora do cartão do Dashboard"] Prova: AL-4 (eval_1).
- **B-6** — Cada história ganha `pedidaEm: string | null`, igual a `t.criadaEm`. [pedido: "pedidaEm: string | null; // t.criadaEm"] Prova: AL-3 (eval_1).
- **B-7** — `arvore(db)` ganha no alto `ordem: { versao: number; lista: number[] }`, igual ao de `/api/quadro` (sem arquivo: versão 0 e lista vazia). [pedido: "e, no alto, `ordem: { versao: number; lista: number[] }`, igual à de `/api/quadro`"] Prova: AL-5 (eval_1).
- **B-8** — `emAndamentoDe(db, tarefas, agora)` responde pelas tarefas que recebe. `quadro()` continua passando todas as que passa hoje a `quemTrabalha` (o JSON dele não muda); `arvore(db)` passa só as da coluna Em andamento, para não pagar a leitura nas outras. [pedido: "`emAndamentoDe` só para as da coluna Em andamento"] Prova: AL-6 (eval_1).
- **B-9** — `montaArvore` continua pura: `EntradaAgile` ganha `painel: { versao, lista }` e `emAndamento`; quem lê o disco é só `arvore(db)`. [pedido: "`montaArvore` continua pura"] Prova: AL-5 (eval_1), e `static.spec.ts` (eval_2).
- **B-10** — Nenhum campo de hoje sai da resposta de `arvore(db)`; a árvore e a Conversa seguem ignorando os campos novos. [pedido: "Nada sai da resposta de hoje"] Prova: AL-7 (eval_2).

## Onde mexer (arquivo e função)
1. `src/server/quadro.ts`: tire de `quadro()` as funções `entradaDe`, `ordenaColunas` e `emAndamentoDe` (B-1), exportadas. `quadro()` passa a chamá-las sem mudar para quais tarefas pergunta (B-8). A ordem e as contas não mudam.
2. `src/server/agile/arvore.ts`: os campos `lugar`, `revisao`, `estado`, `desde`, `pedidaEm` por história e `ordem` no alto (B-2 a B-7). `EntradaAgile` ganha `painel` e `emAndamento` (B-9). `arvore(db)` lê o painel e chama `ordenaColunas` com as entradas da coluna inteira, como o Dashboard. Tipos de `Historia` e `Agile` recebem os campos novos como opcionais só se o código antigo precisar; senão obrigatórios.

Nenhum outro arquivo muda. Não crie pasta, rota, componente, nem arquivo de teste.

## Armadilhas
1. `lugar` é a posição na coluna inteira, depois de `aplicaOrdem`. Não calcule posição dentro da faixa ou do filtro: isso é do quadro, na folha 3.
2. O `sort(ordem)` usa `desde` de `entradaDe`. Se `arvore` calcular `desde` por outra regra, o lugar sai diferente do Dashboard. Use só `entradaDe`.
3. Revisão sai antes do `aplicaOrdem`. Quem está em Revisão tem `lugar: null` mesmo que esteja na lista guardada.
4. Em `arvore`, `estado` e `desde` seguem o cartão de `quadro()`: em andamento sem ninguém é `ESTADO.semNinguem`; esperando o GitHub é `ESTADO.github` com a hora da espera; nos outros casos, `pos.estado` e `desdeDe`. `quemTrabalha` precisa das folhas em teste (`lerPassos`): é `emAndamentoDe` que as lê.

## Context
- `src/server/quadro.ts` (base): `quadro()` faz `sort(ordem)`, separa Revisão, chama `aplicaOrdem(keys, lista)` e `quemTrabalha`; `desdeDe` e `ordem` são locais.
- `src/server/agile/arvore.ts` (base): `montaArvore` é pura e recebe `EntradaAgile`; `arvore(db)` monta a entrada (tarefas, etapas, fatos, eventos, registro, declaradas) e usa `colunaDe` de `quadro.ts`.
- Dado: `lePainel()` devolve `{ versao, lista }`.

`EntradaAgile.emAndamento` é o `Map` que `emAndamentoDe` devolve (o mesmo de `quemTrabalha`). `painel` e `emAndamento` são obrigatórios. Os testes antigos já foram ajustados.

## Sem prova
- Tela e E2E: nenhuma. A tela do quadro e do backlog é da folha 3 e da folha 4.
- A integração `tests/integration/agile-api.spec.ts` já espera a chave `ordem`; roda no fechamento, com o build.

## Goal
`arvore(db)` devolve, para cada história, o lugar, a Revisão, o estado, a hora e o pedido, todos com a mesma conta de `quadro()`, sem mudar nenhum campo que já existia.

## Mensagens esperadas na base
- eval_1: `npm run typecheck` falha por `TS2305` nos imports de `entradaDe`, `ordenaColunas` e `emAndamentoDe`; o teste `agile-lugar.spec.ts` não carrega.

## Rótulos
Nenhum texto de tela nesta folha. `i18n` não muda.

## Bordas
- entrada: painel sem arquivo (versão 0, lista vazia), história sem épico, número na lista que não existe (tests/unit/agile-lugar.spec.ts, eval_1)
- legado: as chaves de hoje da árvore continuam; tags e ordem antigas relidas do painel (tests/unit/agile-arvore.spec.ts e tests/unit/ordem-quadro.spec.ts, eval_2)
- colisao: n/a — a folha só lê; duas ordens seguidas já são resolvidas pelo lePainel (última linha)
- tempo: desde e ordem por data, relógio fixo; o lugar é recalculado a cada leitura (tests/unit/agile-lugar.spec.ts, eval_1)
- falha: sem arquivo do painel, versão 0 e lista vazia; lugar nunca é 0, falta é null (tests/unit/agile-lugar.spec.ts, eval_1)
- real: n/a — conferido pela SUPERVISORA na prévia, comparando /api/agile com /api/quadro

## Success Criteria

```bash
# eval_1: tipos e os testes de unidade do lugar
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/agile-lugar.spec.ts tests/unit/quadro-agile-trecho.spec.ts 2>&1 | tail -40
}
# eval_2: o que já existia de árvore, quadro e ordem segue igual
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npx vitest run tests/unit/agile-arvore.spec.ts tests/unit/quadro.spec.ts tests/unit/ordem-quadro.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto e os testes de unidade do lugar, pelo mesmo painel e pela mesma regra do Dashboard"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "proibições de src e a resposta antiga da árvore sem mudança de nome"
    runnable: bash
    check_type: deterministic
    verifies: [B-9, B-10]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 45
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
- supervisor: Diana | agentspec:architect:genai-architect
- worker: Nilo | especialista-dados-ts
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
