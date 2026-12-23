---
id: T-20261222-desempenho-rota
title: "Estimativa e realidade de cada tarefa, com as causas da demora"
titulo: "Rota de desempenho"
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
  - src/server/respostas-worker.ts
  - src/server/relogio.ts
creates_paths:
  - src/server/desempenho.ts
  - src/app/api/desempenho/route.ts
  - tests/unit/desempenho-rota.spec.ts
  - tests/unit/desempenho.spec.ts
  - tests/unit/relogio-comeco.spec.ts
source_note: "F18a desempenho-rota"
created: 2026-12-23T23:13:31Z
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
accepted_at: 2026-12-23T23:27:06Z
evidence_refs: []

tests:
  paths:
    - tests/unit/desempenho-rota.spec.ts
    - tests/unit/desempenho.spec.ts
    - tests/unit/relogio-comeco.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-23T23:19:09Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e32dfbaf6e212a9ff9c01e65d41e116cf659cfc447c41737f9dc9d2a4020e299
accepted_tier: 1
accepted_attempt_id: 61143773-c468-473e-98af-ca5307a9b36b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e32dfbaf6e212a9ff9c01e65d41e116cf659cfc447c41737f9dc9d2a4020e299
acceptance_record_digest: sha256:e9e039a4f016d6d478c34d091916f0527701e2a9bf019e6183e39703392988b4
---
Papel: worker Davi | especialista-dados-ts.

# A rota /api/desempenho: estimativa, realidade, causas e lições

## Pedido do dono
"precisamos aprender lições com tarefas que demoraram demais em relação à complexidade que você vai mensurar. Isso deve ficar escrito em tabelas. para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim, tempo ocioso, testes demais desnecessários, juízes desnecessários para certos processos ou pressa. daí o fluxo é: você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras. A factory precisa internalizar isso [...] Uma tarefa que a estimativa é complexa 4 horas, e na realidade foi complexa e 3:45 , faz sentido. Agora uma tarefa que a estimativa seria 5 minutos demorar 2 horas, é estranho" (23/12, 18h33)

Só dados, sem tela. Só leitura. `etapas.ts` (`etapasPorTarefa`) e `relogio.ts` (`relogioPorTarefa`, tipos `Relogio`, `Faixa`, `Parte`) já estão no repositório: use. No `relogio.ts` muda só a linha do B-7; no `etapas.ts`, nada.

## Behavior
- **B-1** — Uma linha por tarefa que tem relógio, com estimativa (a primeira), início, fim, relógio, tempo real e partes; sem dado, `null`, nunca zero [pedido: "para cada tarefa, uma estimativa de esforço e tempo, data e time início e fim"]
- **B-2** — Resultado: `real = relógio − esperando`; `|real − previsto| < 15` é `dentro`; senão `r = Math.round(real * 10 / previsto) / 10`: `< 0.5` abaixo, `<= 1.5` dentro, `<= 2` passou, acima disso muito-acima. `vezes = r`. Aberta ou sem estimativa: `vezes` e `resultado` `null` [pedido: "Uma tarefa que a estimativa é complexa 4 horas, e na realidade foi complexa e 3:45 , faz sentido"]
- **B-3** — Em `passou` e `muito-acima`, cada minuto acima entra em uma causa só; o resto é `semExplicacaoMin` [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-4** — Tabelas de causas e lições, e os quatro números [pedido: "Isso deve ficar escrito em tabelas"]
- **B-5** — Arquivo de fatos ausente ou com linha quebrada: responde com aviso e com as outras tarefas [pedido: "A factory precisa internalizar isso"]
- **B-6** — `GET /api/desempenho?periodo=&factory=`, com a resposta pronta (`ROTAS`) [pedido: "compara a sua estimativa com a realidade"]
- **B-7** — Tarefa retomada conta desde o primeiro pedido, e não desde a última retomada [pedido: "você compara a sua estimativa com a realidade"]

## Onde mexer
1. `src/server/desempenho.ts` (novo): tipos, `lerFatos`, `montaDesempenho` (pura: sem banco, disco ou relógio) e a casca `desempenho`.
2. `src/app/api/desempenho/route.ts` (novo): como `api/quadro/route.ts`.
3. `src/server/respostas-worker.ts`: `import { GET as desempenho } from "@/app/api/desempenho/route";` e a linha `["/api/desempenho", desempenho],` em `ROTAS`.
4. `src/server/relogio.ts`, em `relogioPorTarefa`, na linha `const comeco = Date.parse(d.startedAt);` (e só nela): no despacho retomado (`d.latest` existe e é diferente de `d.ref`), o `startedAt` é o da última retomada. Vale o menor entre ele e o 1º registro das sessões de `supervisorasDe.get(d.ref)`:
   `const comeco = Math.min(Date.parse(d.startedAt), ...(d.latest && d.latest !== d.ref ? (supervisorasDe.get(d.ref) ?? []) : []).map((s) => resumo(s).pontos[0] ?? Infinity));`
   Sem retomada nada muda (o R-5 de `relogio.spec.ts` depende disso). As sessões de `d.latest` e os workers não puxam o começo.

```ts
export type Causa = "vaga"|"parada"|"outra"|"juiz"|"testes"|"preparo"|"codigo"|"pressa"|"escopo"|"partes"|"ferramenta"; // nesta ordem
export interface Desempenho {
  numeros: { comparadas: number; dentro: number; minutosAcima: number; causa: Causa | null; base: "antes" | "depois" };
  tarefas: Linha[]; causas: LinhaCausa[]; licoes: LinhaLicao[];
  avisos: { tipo: "sem-arquivo" | "linha-ilegivel" | "espera-nao-registrada"; n?: number }[];
}
export interface Linha {
  tarefa: number; titulo: string; factory: string | null; aberta: boolean;
  pontos: number | null; razao: string | null; parecidas: { tarefa: number; pontos: number }[];
  previstoMin: number | null; tetoMin: number | null; quando: "antes" | "depois" | null;
  revisoes: { hora: string; pontos: number; previstoMin: number; causa: Causa; motivo: string }[];
  inicio: string; fim: string | null; relogioMin: number; realMin: number;
  vezes: number | null; resultado: "abaixo" | "dentro" | "passou" | "muito-acima" | null;
  partes: Record<Parte, number | null>; paradaMin: number; testes: { minutos: number; vezes: number }; juizes: number;
  causas: { causa: Causa; minutos: number; de: string | null; ate: string | null; origem: "medida" | "anotada" }[];
  semExplicacaoMin: number | null;
  licao: { estado: "escrita" | "falta" | "nao-precisa"; frase: string | null; onde: string | null; motivo: string | null };
}
export interface LinhaCausa { causa: Causa; tarefas: number[]; minutos: number; parte: number }
export interface LinhaLicao { causa: Causa; licao: string; onde: string; desde: string; tarefa: number; antesMin: number | null; depoisMin: number | null }

export function lerFatos(): { fatos: Fato[]; semArquivo: boolean; ilegiveis: number };
export function montaDesempenho(e: {
  tarefas: { numero: number; titulo: string; factory: string | null }[];
  relogios: Map<number, Relogio>; etapas: Map<number, Etapa[]>;
  fatos: ReturnType<typeof lerFatos>; agora: number;
}): Desempenho;
export function desempenho(db: Db, filtro: { periodo: Periodo; factory: string | null }, agora: Date): Desempenho;
```

## Arquivo de fatos
`(process.env.FABRICA_DESEMPENHO_DIR ?? join(homedir(), ".local/share/factory"))/desempenho.jsonl`, uma linha JSON por fato, `hora` ISO UTC. Todos têm `fato`, `projeto`, `tarefa`, `hora`:
- `estimativa`: `quando` ("antes"|"depois"), `pontos`, `previsto_min`, `teto_min`, `parecidas` [{tarefa,pontos}], `razao`
- `revisao`: `pontos`, `previsto_min`, `teto_min`, `causa`, `motivo`
- `causa`: `causa`, `minutos`, `nota` · `licao`: `causa`, `licao`, `onde` · `sem-licao`: `motivo` · `assume`: ignorado
Linha que não é JSON ou sem `fato`, `tarefa` numérica ou `hora`: conta em `ilegiveis`; linha vazia não conta. Ligue pelo número `tarefa` (é o do Orca). Vale a `estimativa` de menor `hora` entre as com `previsto_min` > 0 (sem isso é ignorada). Fato `causa` com causa fora da lista, ou `minutos` negativo ou não numérico, é ignorado; 0 vale e zera a causa. Havendo várias `licao` ou `sem-licao` da tarefa, vale a de maior `hora`. Qualquer erro ao ler o arquivo = `semArquivo`.

## Regras de conta
- Linhas: só tarefas de `tarefas` que estão em `relogios`. `aberta`, início e fim vêm do relógio (`fim` `null` se aberta). `relogioMin = round((fim − inicio)/60000)`.
- `partes`: minutos das `faixas` por parte, arredondando de modo que a soma não passe de 1 min de `relogioMin` (maiores restos). Sem `esperaRegistrada`, `esperando: null`. `realMin = relogioMin − (partes.esperando ?? 0)`. `paradaMin = partes.parada ?? 0`. `testes` = minutos e quantidade de `repetidas`; `juizes` = quantidade de intervalos em `juizes`.
- Causas: excesso = `realMin − previstoMin`. Percorra a lista na ordem; cada causa leva `min(o que é dela, excesso que sobra)`; com 0 não aparece; uma entrada por causa. O tempo de um intervalo já contado por causa anterior, e o das faixas `esperando`, não conta de novo (recorte os intervalos). Nas causas, todo intervalo é recortado a `[inicio, fim]` do relógio; os minutos da causa são `Math.round` da soma do que sobrou dela.
  - `vaga`: `relogio.vaga` · `parada`: faixas `parada` · `juiz`: `relogio.juizes`, só do trecho a partir de `2026-12-14T03:00Z` · `testes`: `relogio.repetidas`
  - `preparo`, `codigo`: etapas com essa `recusa`, de `inicio` a `fim`
  - `partes`: só se há mais de 5 `folha` diferentes: as faixas `conferindo` que sobraram
  - `outra`, `pressa`, `escopo`, `ferramenta`: só anotadas
  - Fato `causa` (de cada (tarefa, causa) vale o de `hora` mais nova, esteja onde estiver no arquivo; não somam) substitui a medida da mesma causa, no lugar dela na ordem: `origem: "anotada"`, `de`/`ate` `null`; os trechos medidos dessa causa continuam contados (não passam à causa seguinte). Medida: `de` = menor início e `ate` = maior fim dos trechos usados.
- `licao` da linha: há fato `licao` → `escrita` (frase, onde); senão há `sem-licao` → `nao-precisa` com o `motivo`; senão `muito-acima` → `falta`; o resto `nao-precisa`. Campos sem valor: `null`.
- "Comparada" = fechada e com estimativa. `base` = `"antes"` quando há 10 ou mais comparadas com `quando: "antes"`, e então `numeros` usa só essas; senão `"depois"` e usa todas. `dentro` conta `resultado === "dentro"`; `minutosAcima` soma o excesso das `passou` e `muito-acima`; `causa` = a de mais minutos nessas, ou `null`.
- `causas` (tabela): todas as linhas; `tarefas` da que perdeu mais minutos para a que perdeu menos; `parte` = minutos / excesso total das linhas (0 a 1); ordem por minutos, empate pela ordem da lista.
- `licoes`: um item por fato `licao` de tarefa que tem linha; `desde` = `hora`, mais nova primeiro. `antesMin`/`depoisMin` = média arredondada, por comparada (quem não teve a causa conta 0), dos minutos daquela causa nas tarefas com `inicio` antes / a partir de `desde`; sem tarefa do lado, `null`.
- Ordem das linhas: `muito-acima`, `passou`, `abaixo`, `dentro`, sem resultado; dentro do grupo, maior `|real − previsto|`; empate, número maior.
- Avisos, nesta ordem: `sem-arquivo`; `linha-ilegivel` (`n`); `espera-nao-registrada` (`n` = linhas sem registro). Só os que valem.

## Casca e rota
- `desempenho`: `tarefasDoOrca(db)` sem as `canceled`; com `factory`, `tarefasDaFactory` (`recorte.ts`). `Linha.factory` = `factoryDaTarefa(t, factoryDasExecucoes(db, lerDeclaracao().declaradas))`, e `SEM_FACTORY` vira `null`. Período (`periodRange(periodo, agora)`): entra a aberta, e a fechada com `relogio.fim` em `[from, to)`. O filtro vem antes de `montaDesempenho`, então números e tabelas seguem o período. `relogios = relogioPorTarefa(db, agora.getTime())`, `etapas = etapasPorTarefa(db)`.
- Rota: `periodo` ausente = `semana`; fora de `PERIODOS` = `badRequest()`. `factory` por `lerRecorte({ factory })`; `null` = `badRequest()`. `reply((db) => desempenho(db, …, now()), request)`. O corpo é o `Desempenho`.

## Armadilhas
- Não mude banco, adaptador, `etapas.ts`, `prontas.ts` (do `relogio.ts`, só a linha do B-7). Não grave o arquivo de fatos.
- Erro e log sem caminho nem conteúdo. A resposta não leva `sessao`, `orca`, `nota` nem caminho do arquivo de fatos.
- Leia o arquivo de fatos uma vez por pedido. A conta roda na linha à parte, e quase todo o tempo é das funções que já existem: a sua parte (`lerFatos` e `montaDesempenho`) cabe em 50 ms com 200 tarefas.

## Context
Os testes já estão no repositório: `tests/unit/desempenho.spec.ts` (D-1 a D-19), `tests/unit/desempenho-rota.spec.ts` (R-1 a R-4) e `tests/unit/relogio-comeco.spec.ts` (C-a a C-d), tudo inventado.

## Goal
A rota devolve, por período e factory, a estimativa contra a realidade de cada tarefa, onde foi o excesso e o que se aprendeu.

## Mensagens esperadas na base (medidas em 23/12, com o `etapas.ts` de `task/desempenho-etapas` e o `relogio.ts` ainda em protótipo)
- Typecheck, 10 erros, só nos dois testes novos: `TS2307` em `desempenho-rota.spec.ts(5,21)` (`Cannot find module '../../src/app/api/desempenho/route'`) e `desempenho.spec.ts(5,43)` (`'../../src/server/desempenho'`); em `desempenho.spec.ts`, `TS7006` em `(43,75)`, `(68,26)`, `(73,26)`, `(84,36)`, `(94,36)`, `(95,36)`, `(171,27)` e `TS2365` em `(115,70)`.
- `vitest` dos dois testes novos: `Cannot find module '/src/app/api/desempenho/route'` e `Cannot find module '../../src/server/desempenho'`; `Test Files 2 failed (2)`, `Tests no tests`.
- `relogio-comeco.spec.ts` sobre o `painel-v1` com o `relogio.ts`: C-a e C-d vermelhos por asserção, C-b e C-c verdes (guardas); com a linha do B-7, os 4 e os de `relogio.spec.ts` verdes (17).

## Bordas
- entrada: período ou factory inválidos (R-3, eval_1); tarefa sem estimativa (D-8, eval_1)
- legado: espera não registrada e estimativa feita depois (D-7, D-10, eval_1)
- colisao: intervalos sobrepostos de causas diferentes; duas estimativas da mesma tarefa (D-3, D-9, eval_1)
- tempo: tarefa aberta, corte por período, juiz antes de 14/12 (D-4, D-8, R-1, eval_1)
- falha: arquivo ausente e linha quebrada (D-13, D-14, eval_1)
- real: arquivo lido do disco e rota com banco (D-14, R-2, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, os testes novos (cada um tem de existir) e os vizinhos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/desempenho.spec.ts && npx vitest run tests/unit/desempenho-rota.spec.ts && npx vitest run tests/unit/relogio-comeco.spec.ts && npx vitest run tests/unit/relogio.spec.ts && npx vitest run tests/unit/etapas.spec.ts tests/unit/quadro.spec.ts tests/unit/prontas.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "contas de estimativa, causas e lições com dados inventados; período, factory, 400 e ROTAS"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
