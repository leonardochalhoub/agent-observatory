---
id: T-20261222-leitura-em-resumo-c2
title: "Leitura em resumo no servidor: situação, fontes, avisos agrupados e tamanho da resposta"
titulo: "Leitura em resumo: servidor"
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
  - src/server/metrics.ts
  - src/server/runtime.ts
  - src/server/dashboard.ts
  - src/app/api/ingest/route.ts
  - src/server/adapters/claude-code.ts
  - src/server/adapters/codex.ts
creates_paths:
  - src/lib/fontes.ts
  - src/server/fontes.ts
  - src/server/adapters/tipo-novo.ts
source_note: "F18a leitura-em-resumo"
created: 2026-12-24T08:52:11Z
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
accepted_at: 2026-12-24T10:25:18Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Elisa
signed_off_at: 2026-12-24T09:10:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:61b7c3d011dd1a0df9016f55777069ad0c2529fa9bac696a7a5f1304cfd8cffd
accepted_tier: 1
accepted_attempt_id: 159d1b55-1f8e-4b0d-b245-d3768e16fa8c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:61b7c3d011dd1a0df9016f55777069ad0c2529fa9bac696a7a5f1304cfd8cffd
acceptance_record_digest: sha256:7fd8e57bb093d5e3f0fdef3093d94a18cc0588784925efea88a504025f18fa0b
---
Papel: worker Ravi | especialista-dados-ts.

# Leitura em resumo, no servidor: situação, fontes, avisos agrupados e tamanho da resposta

## Pedido do dono
"a aba ingestão eu não entendo nada. faça uma nova versão, junte [...] para fazer uma versão melhor, que seja clara em comunicar o que está apresentado ali, como e por quê" (23/12, 11:45). "acontece bastante isso no site, já te pedi para resolver" (23/12, 13:26), sobre o aviso de dados desatualizados. Decisões D2, D5 e D6 da spec SPEC_F69_INGESTAO_CLARA.md (24/12).

## Behavior
- **B-1** — `situacao` é uma só, pela ordem de gravidade: parada (última volta há mais de 120 s), sumiu, nao-abriu, orca, primeira, vazio, em-dia. Com duas ao mesmo tempo, vale a mais grave [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-2** — Uma falha do Orca só vira aviso depois de mais de 120 s, com a hora da primeira falha. Função pura `orcaParadoDesde(desde, agora)` em `src/lib/fontes.ts`: 119 s e exatos 120 s devolvem nada; 121 s devolvem `desde`. Ela é a única conta, usada por `leitura`, por `orcaForaDesde` no Dashboard e pelo aviso do Orca dentro de `ingestStatus` [pedido: "acontece bastante isso no site"]
- **B-3** — A linha de cada fonte de arquivo (`Fonte.quantos`) é a soma das suas partes: Claude, Codex e Fábrica. No Orca, a linha conta só as tarefas (`Fonte.quantos` = `tarefas`); as partes `chats`, `pastas` e `comentarios` (contagem de `item_evento` com `tipo = 'commented'`) aparecem, mas não somam. `total.arquivos` é a soma das linhas das três fontes de arquivo; `total.linhas` e `total.bytes` também contam só essas três [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-4** — `avisos` vem agrupado: um item por (tipo, nome do tipo), com `linhas` = quantidade. Tipo novo com nome agrupa pelo nome; linha antiga sem nome fica num grupo só [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-5** — Cada aviso traz até 10 `exemplos` `{arquivo, linha}`. O `arquivo` sai com a pasta pessoal cortada (nunca `/home/...` cru) [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-6** — Cada aviso diz o efeito em `efeito`: `mexe` para `consumo` e `nao-abriu`; `nao-mexe` para `novo` sem consumo; `sem-dado` para `quebrada` e `incoerente`, porque o painel não sabe se há tokens [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-7** — A resposta de `/api/ingest` com 10 mil avisos no banco tem até 50 KB. A `leitura` sozinha tem até 50 KB, e os campos antigos cortam `issues` em 10 itens (proposta, ver dúvidas) [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-8** — A linha de tipo desconhecido guarda o nome: `tipo desconhecido: <nome>`, e `tipo desconhecido com consumo: <nome>` quando algum campo de consumo tem número maior que zero. Sem cara de nome (fora de `^[a-z][a-z0-9_-]{0,40}$`), fica `tipo desconhecido` cru. Função `motivoDoTipo` em `src/server/adapters/tipo-novo.ts`, usada pelo Claude Code e pelo Codex [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]
- **B-9** — `/api/ingest` devolve `leitura` (tipo `Leitura` de `src/lib/fontes.ts`) e continua devolvendo `files`, `linesRead`, `ignored`, `lastAt`, `issues` e `conversas`. Nenhuma tabela muda [pedido: "seja clara em comunicar o que está apresentado ali, como e por quê"]

## Onde mexer (arquivo e função)
1. `src/lib/fontes.ts` (criar): os tipos `FonteId`, `ParteId`, `Parte`, `Fonte`, `AvisoTipo`, `Aviso` (com `efeito` novo), `Situacao`, `Leitura` e `orcaParadoDesde`. Os tipos da amostra (`~/.local/state/obs-f32/proto/src/lib/fontes.ts`, copiada em `cvg/referencia/213/`) valem, com os dois campos novos.
2. `src/server/fontes.ts` (criar): `leitura(db, config, agora: Date): Leitura`, a partir de `src/server/fontes.ts` da amostra. Mudanças obrigatórias sobre a amostra: (a) a situação `orca` usa `orcaParadoDesde(orcaDesde, agora)` e não a hora crua; (b) a ordem é a de B-1: `orca` vem antes de `primeira`; (c) `Fonte.quantos` é a soma das partes nas três fontes de arquivo e `tarefas` no Orca; `total.arquivos` é a soma de `Fonte.quantos` nas três fontes de arquivo, sem o Orca; (d) `comentarios` entra em Orca com `SELECT count(*) ... FROM item_evento WHERE tipo = 'commented'`; (e) `efeito` vem de B-6.
3. `src/server/adapters/tipo-novo.ts` (criar): `motivoDoTipo(r)` da amostra, sem mudança.
4. `src/server/adapters/claude-code.ts` e `src/server/adapters/codex.ts`: a linha `ignored` usa `motivoDoTipo(r)` no lugar de `"tipo desconhecido"`. Mais nada.
5. `src/server/metrics.ts`: (a) criar `semPrecoCadastrado(db)` (a amostra tem; a conta é a mesma); (b) `ingestStatus(db, agora: Date = new Date(clock()))`: o item `orca` de `issues` só entra quando `orcaParadoDesde` devolve hora; (c) `issues` corta em 10 itens. `files`, `linesRead`, `ignored`, `lastAt` não mudam.
6. `src/server/runtime.ts`: `Runtime` ganha `config: Config`; `store.observatory = { db, config, listeners, prontas, naHora }`. A `config` é a que já está no `start()` (`loadConfig()`), e não se carrega de novo.
7. `src/server/dashboard.ts`, função `leitura` (linha 64-67): `orcaForaDesde` vem de `orcaParadoDesde(orca?.value ?? null, agora)`. `leitura` recebe `agora` de `dashboard(db, periodo, agoraEntrada)`.
8. `src/app/api/ingest/route.ts`: `GET` devolve `{ ...ingestStatus(db, agora), conversas: resumoDasConversas(db), leitura: leitura(db, runtime().config, agora) }`, com `agora = new Date(clock())`. Não use `now()`: a amostra usa, e não existe nesta base. Mantenha `conversas` (CV-12 depende dele).

Não mexer: `src/components/*`, `src/i18n/*`, `src/app/ingestao/*`, `ThemeButton.tsx`, `casca.json`, `Dashboard.tsx` (a tela da folha 2 é a dona). Nenhuma tabela nova nem coluna nova.

## Armadilhas
- `ingestStatus` é usado em `src/app/api/ingest/route.ts`, `src/server/dashboard.ts` (lastAt) e `tests/unit/dados.spec.ts` (linesRead). Os três continuam valendo com a mesma assinatura, porque o novo parâmetro `agora` tem valor padrão.
- O Orca de `issues` e o `orcaForaDesde` precisam usar a MESMA função: um só lugar (`orcaParadoDesde`).
- A resposta pode passar de 50 KB só pelos `issues`: é isso que o corte de 10 resolve. Não corte `issues` por `slice` na tela.
- `semPrecoCadastrado` é consulta agregada: não chame `priceCall` por chamada.
- O relógio é `clock()` de `src/server/metrics.ts` (respeita `OBS_NOW`). `Date.now()` direto quebra o teste de relógio fixo.
- Não tire `conversas` da rota (CV-12, `tests/unit/conversas.spec.ts`, depende dele).
- Não mexa nos testes antigos fora desta lista. `tests/unit/dashboard.spec.ts` já tem DB-5 (Orca desde 21:00Z, com AGORA às 22:00Z: passa de 120 s, então continua verde com a regra nova).
- Nada de build no caminho rápido; o `npm run build` só entra no eval_2.

## Context
Amostra com dados reais (~/.local/state/obs-f32/proto, base a670cf0e), copiada sem dado real em `cvg/referencia/213/` (ver README dentro da pasta). Os testes novos já estão no repositório: `tests/unit/leitura-situacao.spec.ts`, `tests/unit/leitura-avisos.spec.ts`, `tests/unit/tipo-novo.spec.ts`, `tests/unit/leitura-resposta.spec.ts` e `tests/integration/leitura-servidor.spec.ts`; e `tests/unit/dashboard.spec.ts` ganha DB-6.

## Ciclo anterior

- causa: teste de 121 s contradizia a ordem das situações e a cópia de referência em .ts quebrava o typecheck
- correcao: volta recente no teste e referência com sufixo txt; o código do ciclo 1 volta
- skill: eval com cópia de referência: nenhum .ts solto fora do src

## Goal
`/api/ingest` traz a situação, as fontes, os avisos agrupados e o efeito deles, em até 50 KB, e o aviso do Orca só aparece depois de 120 s, no Dashboard e na resposta.

## Mensagens esperadas na base (medidas em 24/12, antes da folha)
- DB-6: `119 s: nada: expected '2026-12-22T21:58:01.000Z' to be null`
- leitura-resposta, R-9: `expected undefined to deeply equal ObjectContaining{…}` (sem `leitura`)
- leitura-resposta, R-18: `expected 816733 to be less than or equal to 51200`
- leitura-resposta, R-21: `expected true to be false` (o aviso do Orca aos 119 s)
- leitura-situacao, leitura-avisos, tipo-novo: `Cannot find module` (o código novo não existe)

## Bordas
- entrada: `orca_error_since` ausente ou vazio; `cursor` sem linha; caminho sem nome de tipo (tests/unit/leitura-situacao.spec.ts, eval_1)
- legado: linha antiga `tipo desconhecido` sem nome continua agrupada e aparece como `novo` sem nome (tests/unit/tipo-novo.spec.ts, eval_1; tests/unit/leitura-avisos.spec.ts, eval_1)
- colisao: Orca parado e nenhuma volta concluída: vence o Orca; arquivo que não abriu e Orca: vence o não abriu (tests/unit/leitura-situacao.spec.ts, eval_1)
- tempo: 119 s, 120 s e 121 s; o relógio é o do pedido, não o da última leitura; a primeira leitura que dá certo tira o aviso (tests/unit/leitura-situacao.spec.ts, tests/unit/dashboard.spec.ts DB-6, tests/unit/leitura-resposta.spec.ts, eval_1)
- falha: a pasta de sessões que sumiu vence o resto (tests/unit/leitura-situacao.spec.ts, eval_1)
- real: 10 mil avisos de um tipo e 3 linhas pela metade, com os exemplos sem `/home/ana` (tests/unit/leitura-avisos.spec.ts, tests/unit/leitura-resposta.spec.ts, tests/integration/leitura-servidor.spec.ts, eval_1 e eval_2)

## Success Criteria

```bash
# eval_1: tipos, e cada arquivo de teste novo ou alterado rodando sozinho (vitest sai 0 se um dos vários existir)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  for f in tests/unit/leitura-situacao.spec.ts tests/unit/leitura-avisos.spec.ts tests/unit/tipo-novo.spec.ts tests/unit/leitura-resposta.spec.ts tests/unit/dashboard.spec.ts; do
    timeout 120 npx vitest run "$f" --maxWorkers=2 2>&1 | tail -40 || return 1
  done
}
# eval_2: integração contra o servidor compilado (precisa do build), com o lock das telas
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -- next-env.d.ts 2>&1 | tail -5
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx vitest run tests/integration/leitura-servidor.spec.ts --maxWorkers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: situação, orca de 120 s, partes e total, avisos agrupados, exemplos, efeito, tamanho, nome do tipo e a rota"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "servidor compilado: /api/ingest com leitura e até 50 KB com 10 mil avisos"
    runnable: bash
    check_type: deterministic
    verifies: [B-7, B-9]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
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
- supervisor: Elisa | agentspec:architect:genai-architect
- worker: Ravi | especialista-dados-ts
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
