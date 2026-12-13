# CONTRACT: interfaces entre evals e implementação

Fonte: DESIGN_AGENT_OBSERVATORY.md. Quem escreve eval e quem implementa seguem este arquivo sem se ler. Mudança aqui é do supervisor.

## Layout e comandos

`src/server/*` (TS puro, sem import do Next), `src/lib/*` (puro, usável no cliente), `src/app/*`, `src/components/*`, `middleware` (`src/middleware.ts`), `config/`, `tests/{fixtures,unit,integration,e2e,oracle}`.
Imports relativos com extensão omitida; alias `@/` = `src/`. TypeScript strict, ESM (`"type":"module"`).
`npm run typecheck | test | build | e2e | ingest | reconcile | dev | start`. `test` = vitest (unit + integration). Integration e e2e exigem `npm run build` antes.

## Ambiente

| Env | Significado |
|-----|-------------|
| `OBS_CONFIG` | caminho de um `observatory.json` (default `config/observatory.json`) |
| `OBS_PRICES` | caminho de `prices.json` (default `config/prices.json`) |
| `OBS_DB` | arquivo SQLite (default `data/obs.db`, modo 0600) |
| `OBS_NOW` | ISO; relógio fixo para testes |
| `PORT` | porta (default 4317); o servidor escuta só em 127.0.0.1 |

`observatory.json`: `{ port, claude_projects: string, codex_roots: string[], factory_repos: string[], orca_bin: string|null, default_project_filter: string[], timezone: "America/Sao_Paulo", max_body_bytes: 32768, billing_override: {[projectDirName]: "api"|"subscription"} }`. `~` é expandido. `orca_bin: null` desliga o Orca; o default é `"orca"`.

`prices.json`: `{ rows: [{ provider: "anthropic"|"openai", model, tier: "standard"|"fast", valid_from: "YYYY-MM-DD", min_prompt_tokens: number, input, cache_write_short, cache_write_long, cache_read, output, source_url, checked_at }] , multipliers: [{provider, key:"geo_us", value:1.1, source_url, checked_at}] }`. Preços em US$ por milhão; `null` onde a fonte não publica.
`min_prompt_tokens` é o menor prompt da faixa: Haiku 5.5 tem 0 e 100001; gpt-6.3-astra tem 0 e 272001. Prompt = input+cache_write+cache_read. Os preços são os das tabelas do DESIGN (inclua fable-5, 5.1, 5.2 e sonnet-5 da página oficial somente se já citados; não invente). `valid_from` das linhas atuais = "2026-01-01".

## Tipos (`src/server/types.ts`)

```ts
type Provider = "anthropic" | "openai";
type Source = "claude-code" | "codex" | "orca" | "fabrica";
type Billing = "subscription" | "api" | "unknown";
interface Tokens { input: number|null; output: number|null; cacheWriteShort: number|null; cacheWriteLong: number|null; cacheRead: number|null; reasoning: number|null }
```

## Módulos

```ts
// src/server/redact.ts
redact(text: string): string                  // troca cada segredo por "[REDIGIDO:<tipo>]"
truncate(text: string, maxBytes: number): { body: string; truncated: boolean }

// src/lib/period.ts
type PeriodKey = "dia"|"semana"|"mes"|"6meses"|"intervalo";
periodRange(key: PeriodKey, now: Date, custom?: {from: string; to: string}): { from: Date; to: Date; bucket: "hour"|"day"|"week"; label: string }  // to exclusivo; limites à meia-noite de São Paulo; custom yyyy-mm-dd inclusivo, invertido é corrigido
bucketKey(at: Date, bucket): string           // "2026-12-12T13" | "2026-12-12" | segunda-feira "2026-12-07", sempre em São Paulo
formatDateTime(at: Date): string              // "12/12/2026 12:05:22" (São Paulo)
formatDuration(ms: number): string            // "1 min 55 s", "2 h 03 min", "9 s"

// src/server/pricing.ts
loadPrices(path): PriceTable
priceCall(t: PriceTable, c: { provider; model: string; at: Date; tokens: Tokens; speed?: string|null; geo?: string|null }): { nanoUsd: number|null; assumptions: string[]; reason: string|null }
// nanoUsd inteiro (US$ 1 = 1e9). null se sem preço, se alguma de input/output/cacheRead for null, ou speed "fast" sem preço de cache. cacheWrite null conta como sem dado. Codex: assumptions inclui "standard" e "cache-30min".

// src/server/db.ts
openDb(path: string): Db                      // cria schema; node:sqlite; expõe .raw (DatabaseSync) e .close()

// src/server/ingest.ts
ingestAll(db: Db, config: Config): Promise<IngestReport>   // { files, linesRead, inserted, ignored }
loadConfig(path?: string): Config             // em src/server/config.ts

// src/server/metrics.ts
interface Metric { tokens: Tokens & { total: number|null }; nanoUsd: number|null; missing: number; calls: number; startedAt: string|null; endedAt: string|null; durationMs: number|null; agents: number }
listRuns(db, f?: { project?: string }): RunSummary[]
runTree(db, rootRunId: number): { root: number; nodes: Node[]; edges: Edge[]; total: Metric }
runDetail(db, runId: number): { run: RunSummary; events: EventRow[]; decisions: Decision[]; byModel: {model: string; metric: Metric}[] }
finops(db, q: { period: PeriodKey; from?: string; to?: string; project?: string; now: Date }): { range; total: Metric; buckets: {key; metric}[]; byModel; byAgent; byProject; byBilling /* cada um {key, metric}[] */; quality: {unpricedCalls; ignoredLines; costStateDiffs}; dataSince: string|null }
provenance(db, q: { runId?: number; callId?: string }): { sourcePath: string; line: number; rule: string; readAt: string; originRemoved: boolean }[]
```

`RunSummary`: `{ id, externalId, source, kind: "main"|"subagent"|"bot"|"fabrica_role", name, role, project, cwd, branch, taskId, model, models: string[], status: "running"|"done"|"failed"|"idle"|"unknown", statusInferred: boolean, billing: Billing, startedAt, endedAt, originRemoved: boolean }`. Instantes ISO UTC.
`Node`: `RunSummary & { own: Metric; subtree: Metric; hasChildren: boolean }`. `Edge`: `{ from: number; to: number; kind: "spawn"|"handoff"|"participated"; evidence: string; inferred: boolean }`.
Somente `spawn` entra em `subtree` e em `total` (união, cada chamada uma vez). `participated` aparece no grafo e fica fora de `subtree`.
`missing` = chamadas sem preço ou com contagem ausente. Soma com tudo ausente é `null`, nunca 0. `total` de tokens = input+output+cacheWriteShort+cacheWriteLong+cacheRead (reasoning já está em output).
`externalId`: Claude = sessionId; subagente = `agent-<id>` (nome do arquivo sem extensão); Codex = `session_meta.payload.session_id`.

## Ingestão

- Claude: `<claude_projects>/<projeto>/<sessionId>.jsonl` e `<projeto>/<sessionId>/subagents/agent-*.jsonl` + `.meta.json` (`agentType`, `toolUseId`, `description`). `project` = nome da pasta. Uso: `assistant.message.usage`, chave `message.id`; `cache_creation.ephemeral_5m_input_tokens` / `ephemeral_1h_input_tokens` (sem o detalhe, `cache_creation_input_tokens` vai para short); `output_tokens_details.thinking_tokens` = reasoning. `model: "<synthetic>"` não gera chamada. `api-request-route.credential` `login` = subscription. `cost-state` vai para a tabela `cost_state`. Contexto: `api-request-shape.shape.system` e `api-request-blob.message` viram blobs redigidos.
- Codex: ver Decision 13 do DESIGN. Uso só de `token_usage_record` (`response_id`, `usage`); `token_count` é fallback. `session_meta` dá cwd, branch (`git.branch`), id. `project` = basename do cwd. `rate_limits.plan_type` presente = subscription.
- Evento: `type` ∈ `message|tool_call|tool_result|decision|handoff|gate|context`, `body` redigido e truncado, `name`, `ts`, `src_path`, `src_line`. Pensamento vazio não gera corpo; a UI mostra "Não registrado pela fonte".
- Só linhas terminadas em `\n`. Cursor por arquivo. `ingest_issue(path,line,reason)`, sem conteúdo. Arquivo sumido: `origin_removed`.
- Fábrica: `<repo>/factory/runs.jsonl`, `cvg/tasks/T-*.md` (frontmatter), `cvg/docs/lessons/*.md`, `docs/adr/*.md`, acceptance e receipts. Decisão: `{ who, what, why: string|null, evidenceRef, at, taskId }`.
- Orca: `execFile(orca_bin, ["bot","list","--json"] | ["bot","chats","--bot",name,"--json"] | ["worktree","ps","--json"])`. Edge `spawn` de bot→filho por `parentWorktreeId`, ligando runs pelo cwd.

## HTTP

Todas as rotas passam pelo middleware: `Host` ∈ {`127.0.0.1:PORT`,`localhost:PORT`}; `Origin`, se houver, igual; senão 403. CSP com nonce conforme DESIGN. O processo do servidor roda `ingestAll` ao subir e vigia os arquivos.

| Rota | Resposta |
|------|----------|
| `GET /api/runs?project=` | `{ runs: RunSummary[], total: Metric }` |
| `GET /api/runs/:id` | `runDetail` |
| `GET /api/runs/:id/tree` | `runTree` |
| `GET /api/finops?period=&from=&to=&project=` | `finops` |
| `GET /api/provenance?runId=` | `{ items }` |
| `GET /api/ingest` | `{ files, linesRead, ignored, lastAt, issues }` |
| `GET /api/stream` | SSE `event: change`, `data: {"ts":...}` |

`:id` só dígitos (senão 400). Nenhum parâmetro vira caminho.

## Páginas e DOM (para os e2e)

`/` execuções (`?run=<id>`), `/finops`, `/ingestao`. `<html lang="pt-BR">`. Tema por `prefers-color-scheme` e botão `data-testid="tema"` que grava `data-theme` no `<html>`.

| data-testid | Onde |
|-------------|------|
| `run-list`, `run-item` (`data-run-id`) | lista; busca `run-search` |
| `tab-arquitetura`, `tab-linha`, `tab-tabela` | vistas |
| `graph`, `node` (`data-external-id`, `data-status`), `node-group` | grafo |
| `edge` (`data-kind`) | um elemento por aresta (pode ser invisível na legenda acessível, além do traço) |
| `node-own-usd`, `node-subtree-usd` | face do card |
| `agent-card` (role="tooltip" ou dialog), `card-own`, `card-subtree`, `card-open` | cartão no hover, foco ou toque; dentro, linhas `data-field="usd|input|output|cache_write|cache_read|total|inicio|fim|duracao"` |
| `detail` e `detail-tab-contexto|io|decisoes|tokens` | painel (folha inferior no celular) |
| `run-total-usd` | total da execução no topo |
| `period-dia|semana|mes|6meses`, `period-from`, `period-to`, `period-label`, `finops-project`, `finops-total`, `data-since`, `finops-refresh` ("Atualizar"), `finops-retry` ("Tentar de novo"), `loaded-at` ("dados de dd/mm/aaaa hh:mm:ss") | FinOps |

Todo número de métrica fica em elemento com `data-metric="<nome>"` e é botão ou tem um ao lado (`data-testid="ver-fonte"`) que abre `data-testid="provenance"` (arquivo, linha, regra, hora da leitura). Sem valor: texto "sem dado" (ou "parcial (N sem dado)").
Textos fixos: "Equivalente em API (estimativa)", "não é cobrança", "Não registrado pela fonte", "ainda não rodou", "sem descendentes", "Só este agente", "Com os filhos". Proibido nos rótulos: "custo", "gasto", "mensalidade". Dinheiro: `≈ US$ 0,42` (pt-BR).

## Fixtures e oráculo

`tests/fixtures/make.ts` exporta `makeFixtures(dir: string): { configPath: string; dir: string }` criando `claude/`, `codex/`, `fabrica/`, um stub `orca` executável e `observatory.json` apontando para eles, com os cenários de EVALS (nomes de projeto: `f-solo`, `f-sup`, `f-dirty`, `f-sec`, `f-xss`, `f-bill`, `f-time`, `f-tree`, `f-codex` no cwd). CLI: `node tests/fixtures/make.ts <dir>`. `tests/fixtures/expected.json` é escrito à mão: `{ sessions: { [externalId]: { project, calls, tokens:{input,output,cacheWriteShort,cacheWriteLong,cacheRead,total}, nanoUsd: number|null, missing, startedAt, endedAt } }, edges: [{from: externalId, to: externalId, kind}], totals: {...} }`.
`tests/oracle/reconcile.py --config <observatory.json> [--json]` (stdlib, env `dev-env`, tabela de preços própria, nada de `src/`) imprime `{ sessions: { [externalId]: {calls, tokens, nanoUsd, missing, startedAt, endedAt, project} } }` com o mesmo formato. `npm run reconcile` roda o oráculo e compara com o banco, gravando `data/reconcile.json` (script em `scripts/reconcile.ts`).

## Emendas do supervisor (durante a fábrica)

- `ingestAll(db, config, adapters?: SourceAdapter[])`; `SourceAdapter { id: string; files(config): Iterable<string>|AsyncIterable<string>; parseLine(line, ctx: { path: string; line: number; db: Db }): Row[] }`; `Row = { kind: "run", externalId, project, startedAt } | { kind: "usage", runExternalId, callId, provider, model, at, tokens }` (os adapters internos podem produzir mais tipos).
- `scripts/reconcile.ts` grava o relatório em `OBS_REPORT` (default `data/reconcile.json`): `{ ok, diffs: [{externalId, field, app, oracle}], external: [{externalId, source: "cost-state"|"codex-state", app, reference}] }`. Roda o oráculo com o `python3` do ambiente.
- `observatory.json` aceita `codex_state: string|null` (gabarito externo; só a reconciliação lê, sobre uma cópia).
- Suposições fixadas pelos evals: `project` é filtro exato e `/api/runs` sem filtro dá o total geral; `linesRead` conta o ciclo; `ingest_issue` tem `path` e linha a partir de 1; CSP também na API, nonce novo por requisição; `reconcile` não ingere no `OBS_DB` e compara também arestas (`field` contém "edge"); `Row.startedAt`/`at` em ISO; decisões da Fábrica usam `what` = `signed_off` | `pass` | `accepted` e o `evidenceRef` que os testes declaram. Em caso de dúvida, os testes em `tests/` mandam.
- `ingest_issue.path` é absoluto; `runTree(x)` traz só o que sai de x; `listRuns`, árvores e `/api/runs` contam TODAS as chamadas, inclusive sem instante; só o FinOps (por período) as deixa fora e as informa em `quality.undatedCalls`; `auth.json` pode ter o nome resolvido, nunca ser aberto.
- SSE (corrige desvio do contrato em relação ao DESIGN, Decision 6): `event: change`, `data: {"ts": ISO, "runIds": number[]}` com as execuções alteradas; sem mudança, nenhum evento com `runIds` não vazio.
- Exigências dos evals: cada item de `external[]` do relatório tem `diff`; chats de bots viram runs `kind: "bot"`; CSP `script-src` só `'self'` e nonce; README cita os comandos `npm` e a autenticação exigida antes de deploy.
- O relatório de reconciliação tem também `checked: [{externalId, source, app, reference, diff}]` com todas as comparações externas (`diff` = |app − reference|); `external` é o subconjunto com diff ≠ 0. O DOM de F-CODEX é provado pelos e2e (E-SEC-3).
- `Metric.agents` = número de execuções distintas cujas chamadas entram na métrica. Reconciliação sem divergência sai com código 0 e `ok: true`; com divergência só externa, idem, e `external` não vazio.
- Precisão de P19 (a redação "em qualquer língua" era inexequível): servidor e reconciliação rodam com `LC_ALL=C` nos evals; erro de permissão = código de saída ≠ esperado ou EACCES, EPERM, EROFS, PermissionError, "permission denied", "read-only file system", "operation not permitted", sem diferenciar caixa.
- `Metric.startedAt`, `endedAt` e `durationMs` derivam das chamadas: sem chamada (nós da Fábrica sem sessão), os três são `null`.
- DOM fixado pelos evals de navegador: abas com `aria-selected`; tabelas FinOps em `<tr>`; gráficos Recharts (`.recharts-wrapper`, `.recharts-yAxis`); aresta de retorno é `svg path` tracejado; painel de procedência mostra `arquivo.jsonl:linha` (ou "linha N"), "regra" e data/hora; status em palavras pt-BR; dinheiro com 2 ou mais casas. Em caso de dúvida, os testes em `tests/e2e/` mandam.
- Dinheiro: 2 casas a partir de US$ 0,01; abaixo disso e diferente de zero, casas suficientes para 2 algarismos significativos (ex.: US$ 0,00048). Zero real é `US$ 0,00`.
- Cada gráfico tem tabela visível no próprio bloco; `/ingestao` não usa `data-metric`; nas demais telas número de métrica fora de `data-metric` é proibido; a procedência lista todas as linhas, sem truncar.
- `data-field` obrigatório em todo `data-metric` numérico sem testid próprio (`usd|input|output|cache_write|cache_write_short|cache_write_long|cache_read|reasoning|total|calls|agents|inicio|fim|duracao|instante`); o texto do `data-metric` é só o valor (mais "parcial (N sem dado)"); arestas têm `data-testid="edge"`, `data-from`, `data-to`; abas têm `aria-controls` para um `role="tabpanel"`; Esc fecha a procedência; a aba Tokens tem uma linha por `data-field` com "sem dado" no campo ausente e "Não registrado" quando falta; Contexto/Decisões sem conteúdo dizem "Não registrado". Os testes em `tests/e2e/` definem os detalhes.
- Procedência mostra `Lido em: dd/mm/aaaa hh:mm:ss` (relógio real da ingestão, não `OBS_NOW`) e `Regra: …`; traços do grafo com `marker-end` no destino, sem `marker-start`; campos ausentes "sem dado", zeros reais "0"; a 390 px as colunas do cartão cabem na largura. Isenções de número fora de `data-metric`: ver `tests/e2e/`.
- Gráficos sem `Tooltip`/`title` (a tabela dá os números); linhas `Regra: …` exatas como em `tests/e2e/procedencia.spec.ts`; sem reticências nem corte; `card-own`/`card-subtree` com nome acessível e título visível; linha do tempo e tabela com `data-field` usd, tokens e total; handoff e participação: um traço tracejado; criação: cheio mais retorno tracejado.
- "parcial (N sem dado)" só dentro do `data-metric`; grupo de agentes recolhido mostra contagem e equivalente em `data-metric` com procedência; campo ausente é um `data-metric` com texto exato "sem dado"; `marker` com `orient="auto"`/`auto-start-reverse`, `refX` dentro da forma, ponta única no +x, sem `transform`.
