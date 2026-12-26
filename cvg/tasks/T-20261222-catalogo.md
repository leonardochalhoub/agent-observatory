---
id: T-20261222-catalogo
title: "Catálogo do banco e dos arquivos do painel"
titulo: "Catálogo do banco e dos arquivos"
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
  - src/server/painel-arquivo.ts
  - src/server/agile/sprints.ts
  - src/server/agile/rituais.ts
  - src/server/vigia.ts
  - scripts/reconcile.ts
  - scripts/horas.ts
  - CLAUDE.md
creates_paths:
  - src/server/catalogo.ts
  - tests/unit/catalogo-banco.spec.ts
  - tests/unit/catalogo-arquivos.spec.ts
  - tests/unit/catalogo-escritores.spec.ts
  - tests/unit/catalogo-comum.ts
source_note: "F18a catalogo"
created: 2026-12-26T14:43:17Z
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
accepted_at: 2026-12-26T15:00:10Z
evidence_refs: []

tests:
  paths:
    - tests/unit/catalogo-banco.spec.ts
    - tests/unit/catalogo-arquivos.spec.ts
    - tests/unit/catalogo-escritores.spec.ts
signed_off: true
signed_off_by: dono:item-352:e5113
signed_off_at: 2026-12-26T14:45:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:13c39d8c9612f29a4127ee50094d22cbf0eaf2ef992ba4204bf009db0101c7c4
accepted_tier: 1
accepted_attempt_id: 14a87021-88d3-49ba-95d0-e96e74eb606c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:13c39d8c9612f29a4127ee50094d22cbf0eaf2ef992ba4204bf009db0101c7c4
acceptance_record_digest: sha256:3ad18644ce202af8141a3974c04cec6430b0fec058223f415748023777247f00
---
Papel: worker Cora | especialista-dados-ts; leia a definição dela e atue como tal.

# Catálogo do banco e dos arquivos do painel

## Pedido do dono
"Tudo documentado. Toda tabela criada, com Opus 5.6 em effort médio, com todos os metadados catalogados: comentários em todas as tabelas e colunas, explicando o porquê; coluna derivada diz de onde vem e para onde vai." (Revisão 1, item 21) e "Sim, e também os arquivos json do painel" (26/12, tarefa 352). Spec 352 v2, R-1 a R-6.

## Behavior
- **B-1** — `src/server/catalogo.ts` (novo) exporta `CATALOGO.banco` com um texto do porquê para cada uma das 11 tabelas e das 131 colunas que `openDb` cria, em banco novo e em banco antigo migrado; tabela ou coluna sem texto, ou texto de coluna que não existe, reprova [pedido: "comentários em todas as tabelas e colunas, explicando o porquê"]
- **B-2** — Coluna ou campo que o painel calcula (derivado) é `{ porque, de, para }`: `de` cita o arquivo que o escreve e `para` o arquivo que o lê [pedido: "coluna derivada diz de onde vem e para onde vai"]
- **B-3** — `CATALOGO.arquivos` tem um texto para cada campo, também os aninhados, de cada tipo de linha dos 8 arquivos json e jsonl que o painel grava [pedido: "também os arquivos json do painel"]
- **B-4** — O catálogo fica preso aos tipos das linhas gravadas: campo ou tipo de linha novo sem texto não compila (`npm run typecheck`). Para isso, os tipos abaixo passam a existir e a ser exportados, sem mudar nenhum byte do que é gravado [pedido: "todos os metadados catalogados"]
- **B-5** — Arquivo gravado por um escritor novo reprova a conferência (o teste já existe e passa na base: é a trava; não mude a conta dele) [pedido: "Tudo documentado"]
- **B-6** — Nada muda no banco, no esquema, nos arquivos gravados nem na tela; os textos são inventados ou descrevem o código, sem caminho pessoal, e-mail ou dado real [pedido: "Tudo documentado"]
- **B-7** — A tabela "Onde cada conta mora" do `CLAUDE.md` ganha a linha de `catalogo.ts` [pedido: "Tudo documentado"]

## Forma exata (o teste importa isto)
```ts
export interface Derivado { porque: string; de: string; para: string }
export type Campo = string | Derivado; // string = o porquê
export interface Catalogo {
  banco: Record<string, { porque: string; colunas: Record<string, Campo> }>;
  arquivos: Record<string, { porque: string; tipos: Record<string, Record<string, Campo>> }>;
}
export const CATALOGO = { banco: { run: { porque: "…", colunas: { id: "…", billing: { porque: "…", de: "…", para: "…" } } } }, arquivos: { … } } satisfies Catalogo;
```
Use `satisfies`, nunca `export const CATALOGO: Catalogo`: a anotação apaga as chaves e o typecheck dos testes falha. Campos que se repetem entre tipos de linha podem vir de uma constante espalhada (`...COMUNS`).

`arquivos` tem exatamente estas 8 chaves, cada uma com estes `tipos` (arquivo sem `tipo` usa a chave `linha`):
| chave | tipos | campos |
|---|---|---|
| `painel.jsonl` | `ordem`, `tag`, `pontos`, `epico-da-tarefa`, `epico`, `comentario` | todos com `v`, `id`, `em`, `quem`, `tipo`; mais os de cada tipo em `entra()`/`grava*` |
| `sprints.jsonl` | `sprint-iniciou`, `historia-entrou`, `historia-saiu`, `sprint-fechou` | `v`, `tipo`, `factory`, `ano`, `numero`, `em`; `historia`; em `sprint-fechou`, `feitas`, `feitas[].numero`, …, `naoTerminadas`, `naoTerminadas[].destino`, … |
| `rituais.jsonl` | `ritual-aceito`, `ritual-cancelado`, `ritual-apagado`, `ritual-desfeito`, `ritual-editado` | `v`, `tipo`, `factory`, `ano`, `numero`, `chave`, `em`; só em `ritual-editado`, `campos`, `campos.dia`, `campos.inicio`, `campos.duracao`, `campos.titulo`, `campos.pauta` |
| `subtarefas.jsonl` | `linha` | as chaves de `Subtarefa` |
| `pessoas.json` | `linha` | `proximo`, `pessoas`, `pessoas[].id`, `pessoas[].nome`, `pessoas[].papel`, `pessoas[].contato` (dado pessoal: explique, sem exemplo) |
| `ligado.json` | `linha` | `ligado`, `desde` |
| `reconcile.json` | `linha` | `ok`, `diffs`, `diffs[].externalId/field/app/oracle`, `external`, `checked`, e em `external[]` e `checked[]` `externalId/source/app/reference/diff/missing` |
| `horas.json` | `linha` | `versao`, `horas`, `data` |

Campo aninhado: a chave é o caminho inteiro (`naoTerminadas[].destino`, `campos.dia`), e o próprio `feitas`/`campos` também tem texto.

Têm de ser `{ porque, de, para }`, no mínimo:
- banco: `run` role, kind, project, billing, outcome, inferred, name, papel, especialista, catalogo, fontes, origin_removed, src_path, src_line, read_at, start_path, start_line, start_read_at, end_path, end_line, end_read_at; `event` key, mark, truncated; `usage` effort, origins; `decision` key; `judgment`, `edge`, `cursor` e `ingest_issue` todas as colunas; `item_evento` ordem.
- arquivos: `painel.jsonl` id e em em todo tipo, mais `ordem` moveu, lista; `pontos` e `epico-da-tarefa` antes, depois; `epico` chave; `comentario` texto. `sprints.jsonl` ano, numero, em em todo tipo, mais feitas e naoTerminadas. `rituais.jsonl` ano, numero, chave, em. `subtarefas.jsonl` id. `pessoas.json` proximo, pessoas[].id. `ligado.json` desde. `reconcile.json` ok, diffs, external, checked, checked[].diff. `horas.json` versao, horas, data.

Regra de `de` e `para`: cada um cita ao menos um caminho do repositório a partir da raiz (`src/server/derive.ts`, `scripts/horas.ts`, `tests/…`), todo caminho citado existe, e ao menos um deles contém o nome da coluna ou do campo. Quando nada lê, `para` começa com "ninguém" (ex.: `quem` e `moveu` de `painel.jsonl`, campos de `reconcile.json`): só depois de um `grep` confirmar.

## Tipos a exportar (sem mudar o gravado)
| arquivo | exporta |
|---|---|
| `src/server/painel-arquivo.ts` | `LinhaDoPainel`: união por `tipo` da linha inteira gravada (`v: 1`, `id`, `em`, `quem: "dono"` mais os campos de cada tipo), usada em `grava()`. A ordem das chaves escritas não muda |
| `src/server/agile/sprints.ts` | `LinhaDeSprint`: a linha gravada, com `v: 1`; `Feita` e `NaoTerminada` já são exportadas |
| `src/server/agile/rituais.ts` | `LinhaDeRitual` (a `interface Linha` de hoje) |
| `src/server/vigia.ts` | `Ligado = { ligado: boolean; desde: string }`, usado em `gravaLigado` |
| `scripts/reconcile.ts` | `Divergencia`, `Conferido`, `Relatorio`, usados nas variáveis de hoje |
| `scripts/horas.ts` | `Horas = { versao: string; horas: number; data: string }` |

## Onde estão as respostas
Esquema em `src/server/db.ts` (leia, não mude). Quem escreve as colunas: `ingest.ts`, `derive.ts`, `papel.ts`, `adapters/`. Quem lê: procure com `grep -rn` em `src` cada coluna derivada antes de escrever o `para`; não escreva de memória. Banco: 11 tabelas (`run`, `event`, `usage`, `decision`, `judgment`, `edge`, `cost_state`, `cursor`, `ingest_issue`, `meta`, `item_evento`). No texto de `meta.key`, diga quais chaves existem.

## Armadilhas
- `static.spec.ts` recusa em `src`, mesmo dentro de texto: `exec(` sem ponto antes, `shell:` e `innerHTML`.
- Texto curto, em português, dizendo por que o dado existe, não repetindo o nome.
- A spec pede os textos escritos com Opus 5.6 em effort médio.

## Context
Testes já no repositório: `tests/unit/catalogo-banco.spec.ts` (CB-1 a CB-3), `tests/unit/catalogo-arquivos.spec.ts` (CA-1 a CA-7 e a trava de tipos `presoAosTipos`), `tests/unit/catalogo-escritores.spec.ts` (CE-1) e `tests/unit/catalogo-comum.ts`. SQLite não tem `COMMENT ON`, e comentário novo no `CREATE TABLE` não chega a banco já criado: por isso o catálogo fica no código (decisão D1). Sem tela.

## Goal
Cada tabela e coluna do banco, e cada campo dos arquivos que o painel grava, tem um texto que diz por que existe, e a conferência falha quando falta.

## Mensagens esperadas na base (medidas em 26/12)
- `npm run typecheck`: `TS2307: Cannot find module '../../src/server/catalogo'` e `TS2305` para `LinhaDoPainel`, `LinhaDeSprint`, `LinhaDeRitual`, `Ligado`, `Divergencia`, `Conferido`, `Relatorio` e `Horas`.
- `catalogo-banco.spec.ts` e `catalogo-arquivos.spec.ts`: `Cannot find module '../../src/server/catalogo'`. CE-1 passa.

## Bordas
- entrada: opcionais preenchidos na cena (`campos`, `missing`), listas com item (`feitas`, `naoTerminadas`, `diffs`) e campos de dado pessoal de `pessoas.json` (CA-3 a CA-6, eval_1)
- legado: banco da versão 2 migrado, com esquema congelado e inventado no teste (CB-2, eval_1); linha antiga de `painel.jsonl` sem `escala` continua lida (`painel-escala.spec.ts`, eval_1)
- colisao: mesmo nome de campo em tipos e arquivos diferentes tem a sua própria entrada (CA-2 a CA-7, eval_1)
- tempo: n/a — o catálogo é texto fixo, sem relógio nem concorrência
- falha: escritor novo de arquivo (CE-1) e campo novo sem texto (`presoAosTipos`, typecheck) reprovam (eval_1)
- real: n/a — nenhum dado real; as cenas gravam com as funções do painel em pasta temporária

## Success Criteria

```bash
# eval_1: tipos, o catálogo contra o banco e os arquivos, a trava e os testes antigos de quem grava
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail &&
  test -f tests/unit/catalogo-banco.spec.ts && test -f tests/unit/catalogo-arquivos.spec.ts && test -f tests/unit/catalogo-escritores.spec.ts &&
  npm run typecheck 2>&1 | tail -30 &&
  npx vitest run tests/unit/catalogo-banco.spec.ts tests/unit/catalogo-arquivos.spec.ts tests/unit/catalogo-escritores.spec.ts \
    tests/unit/static.spec.ts tests/unit/horas.spec.ts tests/unit/ordem-arquivo.spec.ts tests/unit/painel-escala.spec.ts \
    tests/unit/agile-rotas.spec.ts tests/unit/sprints.spec.ts tests/unit/sprints-pertenca.spec.ts tests/unit/agenda-rituais.spec.ts \
    tests/unit/agenda-edicao.spec.ts tests/unit/pessoas-e-subtarefas.spec.ts tests/unit/vigia-servidor.spec.ts 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "catálogo igual ao banco (novo e migrado) e aos 8 arquivos, derivados com origem e destino, preso aos tipos, sem escritor novo, e os testes antigos verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 90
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
```

## Papéis
- supervisor: Rui | agentspec:architect:genai-architect
- worker: Cora | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/db.ts`, `config/prices.json`, `config/observatory.json`
- `src/server/metrics.ts`, `src/server/derive.ts`, `src/server/ingest.ts`, `src/server/papel.ts`, `src/server/redact.ts`, `src/server/pricing.ts`
- `src/server/adapters/claude-code.ts`, `src/server/adapters/codex.ts`, `src/server/adapters/orca.ts`, `src/server/adapters/fabrica.ts`
- `src/server/agile/pessoas.ts`, `src/server/agile/subtarefas.ts`, `src/server/agile/registro.ts`, `src/server/agile/conversas.ts`
- `tests/oracle/reconcile.py`, `docs/horas.json`, os testes

## Open Questions
(none)
