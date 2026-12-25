---
id: T-20261222-codigo-por-dia
title: "Tokenomics: as linhas de código prontas por dia e por factory, e a segunda conta do Engenheiro N vezes"
titulo: "Tokenomics: o Engenheiro N vezes pelo tamanho do código"
status: ready
format_version: 3
profile: standard
effort: L
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/ingest-worker.ts
  - src/server/tokenomics.ts
  - src/lib/tokenomics.ts
  - src/components/tokenomics/engenheiro.tsx
  - src/app/tokenomics/page.tsx
  - src/i18n/tokenomics.json
  - config/tokenomics.json
creates_paths:
  - src/server/codigo.ts
  - src/lib/codigo.ts
source_note: "SPEC F93: R-10, R-11, R-14; A-5, A-6; anexo D (as linhas de código)"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "nenhuma: a folha risco-recusada mexe nos mesmos arquivos de tokenomics, mas os testes desta folha não dependem dela"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
evidence_refs: []

tests:
  na: "testes escritos antes do bind: tests/unit/codigo-por-dia.spec.ts, tests/e2e/tokenomics-codigo.spec.ts, tests/unit/tokenomics.spec.ts (TK-12) e tests/fixtures/tokenomics-config.json"
signed_off: false
---

Papel: worker Otto | task-architect.

# Tokenomics: as linhas de código prontas por dia, e a segunda conta do Engenheiro N vezes

## Pedido do dono

Uma segunda conta do Engenheiro N vezes, pelo tamanho do código que ficou pronto no período: quantas linhas (código e teste), a fórmula, a fonte e o que a enfraquece. Ela não vira o número grande (R-10). Com uma factory escolhida, as linhas são só dela, e o N é o de todas (R-11). Nenhum nome de repositório, de tarefa ou de arquivo do dono entra no código publicado (R-14).

## Tamanho e divisão (decidir antes do bind)

Esta folha tem 9 caminhos de escrita. O L aceita no máximo 5 (3.8), e o dono pediu uma folha só. Para passar na validação, dividir em duas folhas L, nesta ordem:

- **codigo-por-dia-servidor** (4 caminhos): `src/server/codigo.ts` (novo), `src/server/ingest-worker.ts`, `src/server/tokenomics.ts`, `src/lib/tokenomics.ts`. Prova: CD-1 a CD-8, CD-14. Behaviors B-1 e B-4.
- **codigo-por-dia-tela** (5 caminhos): `src/lib/codigo.ts` (novo), `config/tokenomics.json`, `src/components/tokenomics/engenheiro.tsx`, `src/app/tokenomics/page.tsx`, `src/i18n/tokenomics.json`. Prova: CD-9 a CD-13, CG-1 a CG-4. Behaviors B-2 e B-3. Depende da folha de servidor (o tipo `codigo` em `ContasJson`).

Os testes são os mesmos nas duas. Os caminhos listados abaixo são o total.

## Behavior

- **B-1** — Por factory do registro e por dia de São Paulo, a resposta traz `[código, teste]` no fim de cada dia, do dia anterior a 12/12 até hoje. Dia fechado conta uma vez, no fim dele. Hoje conta no máximo de hora em hora. Sem `codigo.json` legível, a meta sai e a resposta traz `codigo: null`, sem erro. [R-10: "linhas prontas por dia"]
- **B-2** — A conta, pura: linhas do período = fim menos começo, por factory, nunca abaixo de zero; pessoas-mês por factory, somadas; horas = pessoas-mês × 21 × 6,5; N = horas da equipe de código ÷ suas horas, com a mesma cruzada da conta principal. Com factory escolhida, as linhas são só dela; o N é de todas. [R-10, R-11, A-6]
- **B-3** — A tela: o bloco `data-n="codigo"` mostra o N vezes provável com a palavra "estimativa", a faixa, as linhas do período, a fórmula, a fonte (link), o que enfraquece e a frase da hipótese do fator. Sem dado quando `codigo` é null. Nunca vira o número grande. [R-10, R-12]
- **B-4** — Nada seu no código publicado: nenhum caminho pessoal, nome de repositório, de tarefa ou de arquivo em `src/server/codigo.ts`, `src/lib/codigo.ts` ou `config/tokenomics.json`. [R-14]

## Context

- A conta de referência fica fora do repositório (pasta de contas do dono). Ela é a fonte da fórmula, dos expoentes e do procedimento de linhas. **Não copie nomes nem números dela para o repositório.** Os valores de teste são inventados (Padaria Aurora e Horta Vizinha, com 10.000 e 3.000 linhas).
- Registro das pastas: `codigo.json` em `tokenomics/` sob `FABRICA_DESEMPENHO_DIR` (ou `~/.local/share/factory`), igual a `caminhoDasEstimativas` em `src/server/tokenomics.ts`. Formato: `{ "<id da factory>": { "pasta": "…", "ramo": "…" } }`. Não imprima o conteúdo do arquivo real.
- `DE = "2026-12-12"` em `src/server/tokenomics.ts`: vira `export const DE`.
- Já existem: `numero`, `vezes`, `tk` (components/format), a chave "Fonte" (`src/i18n/fonte.json`), "sem dado" (`principal.json`), "Provável", "estimativa", "entre {a} e {b}", "Pelo tamanho do código" e "Engenheiro sozinho, sem a equipe" (`tokenomics.json`).
- Ler só com comandos de leitura do git: `rev-list`, `ls-tree`, `cat-file --batch`. Nenhum `fetch`, `checkout`, `gc` ou escrita nas pastas do registro.

## Goal

O Engenheiro N vezes mostra a segunda conta com linhas, fórmula, fonte e o que a enfraquece, e ela nunca vira o número grande. As provas abaixo passam, e nenhuma delas é alterada para passar.

## Onde mexer (arquivo e função)

### Servidor

- **`src/server/codigo.ts`** (novo). Assinaturas exatas, usadas pelos testes:
  - `export const CHAVE_META = "codigo_por_dia";`
  - `export function caminhoDoCodigo(): string` → `join(process.env.FABRICA_DESEMPENHO_DIR ?? join(homedir(), ".local/share/factory"), "tokenomics", "codigo.json")`.
  - `export function lerRegistroDoCodigo(caminho: string): { factory: string; pasta: string; ramo: string }[] | null` — `null` se ausente, ilegível ou se o topo não é objeto. Entrada sem `pasta` ou `ramo` (strings) é ignorada. Nunca lança.
  - `export function classificaArquivo(caminho: string): "codigo" | "teste" | null` — EXT `/\.(ts|tsx|js|jsx|mjs|cjs|py|sql|css|sh)$/`; FORA `/(^|\/)(cvg|factory|data|node_modules|dist|build|\.next|public|vendor|supabase\/types)\/|package-lock|\.min\.|database\.types|\.d\.ts$|generated/`; TESTE `/(^|\/)(tests?|e2e|__tests__|fixtures|evals?)\/|\.(test|spec)\./`. Fora de EXT ou dentro de FORA: `null`. Dentro de TESTE: `"teste"`. Senão: `"codigo"`.
  - `export function linhasDeCodigo(caminho: string, texto: string): number` — a regra da conta de referência (fora do repositório): linha vazia (após trim) não conta. `.ts/.tsx/.js/.jsx/.mjs/.cjs/.css`: linha que começa com `//`; bloco `/* … */` (linha que começa com `/*` sem `*/` abre o bloco, e a linha que contém `*/` fecha e não conta). `.py/.sh`: linha que começa com `#`. `.sql`: linha que começa com `--`, linha que casa `^\(.*\)[,;]?$` (dado) e linha que começa com `comment on` (sem diferença de caixa). O resto conta.
  - `export function fimDoDia(dia: string): number` → `Date.parse(`${dia}T00:00:00-03:00`) + 86_400_000` (00h de São Paulo do dia seguinte).
  - `export function contaRepositorio(pasta: string, ramo: string, ateMs: number, cache?: Map<string, [number, number]>): [number, number] | null` — `null` se o git não lê (pasta sem repositório, ramo ausente, tempo esgotado); `[0, 0]` se não há commit do ramo antes de `ateMs`. Com `execFileSync` (sem shell, `timeout` 60 s, `maxBuffer` 512 MB): `rev-list -1 --before=<ISO sem milissegundos> <ramo>`; `ls-tree -r -z <commit>` (só `blob`, só caminhos com `classificaArquivo` não nulo); `cat-file --batch` só para os blobs que faltam no cache. A chave do cache é `${sha}|${tipo}|${extensão}`.
  - `export function atualizaCodigo(db: Db, agora: Date, de: string, caminho: string = caminhoDoCodigo()): { status: "lido" | "sem-registro"; contados: number }`:
    - Sem registro: `DELETE FROM meta WHERE key = CHAVE_META`; devolve `{ status: "sem-registro", contados: 0 }`.
    - Com registro: os dias vão de `diaAnterior(de)` até hoje (dia de São Paulo de `agora`), inclusive. Para cada factory do registro e cada dia:
      - dia anterior a hoje: recontar só se não há entrada ou a entrada não está `fechado`. Instante = `fimDoDia(dia)`. Grava `fechado: true`.
      - dia de hoje: recontar se não há entrada ou se `agora − em ≥ 1 h`. Instante = `agora`. Grava `fechado: false`.
      - `contaRepositorio` devolveu `null`: não grava nada para o par e segue (log só com o código do erro, nunca com o caminho).
    - A meta fica `{ dias: { [factory]: { [dia]: { c, t, em, fechado } } } }`, só com as factories do registro (as que saíram somem). Grava com `INSERT OR REPLACE`.
    - Orçamento de 240 s por chamada: ao estourar, para, grava o que tem e segue no próximo ciclo.
    - `contados` = pares (factory, dia) gravados nesta chamada. Não lança por erro de arquivo ou de git.
  - `export function codigoDaResposta(db: Db, de: string, ate: string): DiasCodigo | null` — `null` se não há meta (ou se o JSON não lê). Senão `{ [factory]: { [dia]: [c, t] } }` só para os dias entre `diaAnterior(de)` e `ate`.
  - O dia de São Paulo é uma função própria desta pasta (`new Date(ms − 3 h).toISOString().slice(0, 10)`). Não importar de `tokenomics.ts`: haveria ciclo.
  - `DiasCodigo` vem de `src/lib/codigo.ts`.
- **`src/server/tokenomics.ts`** — só duas coisas: `export const DE` (era `const DE`) e, em `montaContas`, o campo `codigo: codigoDaResposta(db, DE, ate)` no retorno, depois de `risco`.
- **`src/server/ingest-worker.ts`** — depois de `watch(...)`: `const codigo = () => { try { atualizaCodigo(db, new Date(), DE); } catch (e) { console.error(`código por dia falhou (${(e as NodeJS.ErrnoException).code ?? "erro"})`); } };` e `setTimeout(codigo, 5_000).unref(); setInterval(codigo, 600_000);`. Roda na thread do vigia, nunca na resposta da página.
- **`src/lib/tokenomics.ts`** (tipo) — em `ContasJson`: `codigo?: DiasCodigo | null;`. Em `TokenomicsConfig`: `codigo: CodigoCfg;`. Ambos vêm de `./codigo`.

### Conta (pura)

- **`src/lib/codigo.ts`** (novo, sem DOM, sem disco, sem rede). Assinaturas exatas:
  - `export type Linhas = { codigo: number; teste: number }`
  - `export type DiasCodigo = Record<string, Record<string, [number, number]>>`
  - `export type Cenario = "baixo" | "provavel" | "alto"`
  - `export type CodigoCfg = { de?: string; pessoasMes: number; fator: number; cenarios: Record<Cenario, { B: number; E: number }>; fonte: { titulo: string; url: string } }`
  - `export type ContaCodigo = { linhas: Linhas | null; soDeUma: boolean; horas: [number, number, number] | null; N: [number, number, number] | null }`
  - `export function diaAnterior(dia: string): string`
  - `export function linhasPorFactory(dias: DiasCodigo, de: string, ate: string): Record<string, Linhas | null>` — por factory: `max(0, fim de ate − fim de diaAnterior(de))`, código e teste à parte. `null` se falta o fim de um dos dois dias.
  - `export function linhasDoPeriodo(dias: DiasCodigo, de: string, ate: string, factory: string | null): Linhas | null` — com `factory` null, soma todas (`null` se alguma for `null` ou se não há factory). Com `factory`, só a dela (`null` se ela não está em `dias` ou é `null`).
  - `export function pessoasMes(codigo: number, cfg: CodigoCfg, cenario: Cenario): number` — `codigo ≤ 0` → `0`; senão `cfg.pessoasMes × cfg.cenarios[cenario].E × (cfg.fator × (codigo / 1000)) ** cfg.cenarios[cenario].B`.
  - `export function contaDoCodigo(dias: DiasCodigo | null, cfg: CodigoCfg, filtro: { de: string; ate: string; f: string | null; dono: readonly (number | null)[]; horasPorMes: number }): ContaCodigo | null` — `null` se `dias` é `null` ou não tem factory. `horas[c]` = soma de `pessoasMes(codigo de cada factory, cfg, c)` × `horasPorMes`, na ordem baixo, provável, alto. Se alguma factory tem `linhasPorFactory` nulo: `horas` e `N` são `null`. `N = [horas[0] ÷ dono[2], horas[1] ÷ dono[1], horas[2] ÷ dono[0]]`, e `null` se algum `dono` não for número > 0. `soDeUma = filtro.f !== null`. `linhas = linhasDoPeriodo(dias, de, ate, f)`.
  - Assim, `horasPorMes` = `diasMes × horasUteisDia` = 21 × 6,5 = 136,5 (de `config.equipe`).
- **`config/tokenomics.json`** — uma chave nova `codigo`, igual ao bloco de `tests/fixtures/tokenomics-config.json` (que já está na folha de testes):

```json
  "codigo": {
    "de": "Pessoas-mês, expoentes e escala: COCOMO II (1997), equações 1 e 12 e Apêndice D. O fator 0,7 é hipótese nossa, sem fonte. E é o produto dos seis pesos de experiência 'alto' (0,83 × 0,87 × 0,89 × 0,88 × 0,91 × 0,86 = 0,4426), arredondado a 0,443. B = 1,01 + 0,01 × 14,30, a soma dos cinco pesos médios.",
    "pessoasMes": 2.45,
    "fator": 0.7,
    "cenarios": {
      "baixo": { "B": 1.01, "E": 0.443 },
      "provavel": { "B": 1.153, "E": 0.443 },
      "alto": { "B": 1.153, "E": 1 }
    },
    "fonte": {
      "titulo": "COCOMO II Model Definition Manual, versão 1.4 (Universidade do Sul da Califórnia, 1997)",
      "url": "https://www.cs.montana.edu/courses/spring2004/352/public/cocomo/modelman.pdf"
    }
  },
```

### Tela

- **`src/components/tokenomics/engenheiro.tsx`** — o bloco `data-n="codigo"` (hoje diz "sem dado" e "ainda não medimos…"). Novas props: `codigo: ContaCodigo | null` e `cfgCodigo: CodigoCfg`. Sem `codigo`: "sem dado" e "Falta o registro do código por dia.". Com `codigo`:
  - título "Pelo tamanho do código" (já existe), depois `tk("Provável")` e o N vezes provável em `<b>` (com `vezes`), a etiqueta "estimativa" e a faixa "entre {a} e {b}" (N baixo e N alto com `vezes`). Sem `N`: "sem dado" no lugar.
  - "{c} linhas de código e {t} de teste no período" (com `numero`). Com `soDeUma`: "Linhas só desta factory; o número é de todas, porque as suas mensagens não dizem de qual factory são.".
  - fórmula, com `numero(cfgCodigo.pessoasMes, 2)`, `numero(cfgCodigo.fator, 1)`, `numero(diasMes)` e `numero(horasUteisDia, 1)` vindos de `cfg` (a prop `cfg` do bloco já existe).
  - a linha de B e E por cenário, com os números de `cfgCodigo.cenarios` (vírgula, sem zeros à direita: 1,01; 1,153; 0,443; 1).
  - "O fator {f} é hipótese nossa, sem fonte." (com `numero(fator, 1)`).
  - fonte: `tk("Fonte")` e um link com `fonte.url` e o texto `fonte.titulo`.
  - "O que enfraquece: …" (texto da tabela abaixo).
  - Nada de `.gigante` neste bloco. Nenhum número escrito à mão: tudo vem de `codigo` ou de `cfgCodigo`. Não mexer no resto do bloco (contra a equipe, só mão na massa, suas horas).
- **`src/app/tokenomics/page.tsx`** — só duas linhas: o import `contaDoCodigo` de `@/lib/codigo`, e nas props de `<Engenheiro …>` o `codigo={contaDoCodigo(dados.codigo ?? null, CONFIG.codigo, { de, ate, f: e.f || null, dono: c.dono, horasPorMes: CONFIG.equipe.diasMes * CONFIG.equipe.horasUteisDia })}` e `cfgCodigo={CONFIG.codigo}`.
- **`src/i18n/tokenomics.json`** — tirar "ainda não medimos o tamanho do código por dia" (não é mais usada) e acrescentar as chaves abaixo. Cada chave só em um arquivo de `src/i18n` (o teste ID-1 reprova repetição); conferir com grep antes.

## Rótulos (novos, pt → [es, en])

- "{c} linhas de código e {t} de teste no período" → ["{c} líneas de código y {t} de prueba en el período", "{c} lines of code and {t} of test in the period"]
- "Linhas só desta factory; o número é de todas, porque as suas mensagens não dizem de qual factory são." → ["Líneas solo de esta factory; el número es de todas, porque sus mensajes no dicen de qué factory son.", "Lines of this factory only; the number is for all factories, because your messages do not say which factory they are from."]
- "Fórmula: pessoas-mês = {p} × E × ({f} × k)^B, somadas entre factories; horas = pessoas-mês × {d} × {h}, com k em mil linhas de código." → ["Fórmula: personas-mes = {p} × E × ({f} × k)^B, sumadas entre factorías; horas = personas-mes × {d} × {h}, con k en miles de líneas de código.", "Formula: person-months = {p} × E × ({f} × k)^B, summed across factories; hours = person-months × {d} × {h}, with k in thousands of lines of code."]
- "B e E por cenário: baixo {bb} e {be}; provável {pb} e {pe}; alto {ab} e {ae}." → ["B y E por escenario: bajo {bb} y {be}; probable {pb} y {pe}; alto {ab} y {ae}.", "B and E by scenario: low {bb} and {be}; probable {pb} and {pe}; high {ab} and {ae}."]
- "O que enfraquece: a fórmula é de 1997, linha de código não é valor, e o agente escreve mais linhas que gente para a mesma coisa." → ["Lo que la debilita: la fórmula es de 1997, una línea de código no es un valor, y el agente escribe más líneas que una persona para lo mismo.", "What weakens it: the formula dates from 1997, a line of code is not a value, and an agent writes more lines than a person for the same thing."]
- "O fator {f} é hipótese nossa, sem fonte." → ["El factor {f} es una hipótesis nuestra, sin fuente.", "The factor {f} is our assumption, with no source."]
- "Falta o registro do código por dia." → ["Falta el registro del código por día.", "The per-day code record is missing."]

Já existentes e reaproveitados: "Pelo tamanho do código", "Provável", "estimativa", "entre {a} e {b}", "Fonte", "sem dado".

## Behavior → provas

- B-1 → CD-1 a CD-8 (`tests/unit/codigo-por-dia.spec.ts`)
- B-2 → CD-9 a CD-13 (`tests/unit/codigo-por-dia.spec.ts`) e TK-12 (`tests/unit/tokenomics.spec.ts`, com a config e a fixture)
- B-3 → CG-1 a CG-4 (`tests/e2e/tokenomics-codigo.spec.ts`) e TH-3 de `tests/e2e/tokenomics-historia.spec.ts` ("sem dado" sem o registro)
- B-4 → CD-14 (`tests/unit/codigo-por-dia.spec.ts`)

## Bordas

- Fim de dia: 23h59 entra no dia; 00h01 do dia seguinte não entra (CD-3).
- Dia fechado não é recontado, mesmo com commit datado nele depois (CD-4). O dia que fecha é contado uma vez, no fim (CD-5).
- Sem `codigo.json`, ou ilegível: nada na meta, resposta `null`, sem erro (CD-6, CD-7).
- Pasta que não é repositório: some da resposta, sem erro (CD-3).
- Teste que cai não vira negativo (CD-9).
- Sem o fim do dia de começo ou de fim: "sem dado", nunca zero (CD-9, CD-12).
- N com uma factory escolhida: é de todas (CD-11, CG-2). Faixa de horas zero ou sem suas horas: N `null` (CD-12).
- 390 px: o bloco não rola para o lado (CG-4).

## Rollback Plan

Reverter os commits da folha. A chave `codigo_por_dia` na meta pode ficar (sem leitor) ou sair com `DELETE FROM meta WHERE key = 'codigo_por_dia'`.

## Success Criteria

```bash
# eval_1: tipos; a conta, o registro e a contagem; a config e a fixture; a tabela de idioma (um arquivo de teste por vez: vitest com vários arquivos pode sair 0 com um faltando)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 110 npx tsc --noEmit 2>&1 | tail -40 \
  && timeout 110 npx vitest run tests/unit/codigo-por-dia.spec.ts --maxWorkers=2 2>&1 | tail -40 \
  && timeout 110 npx vitest run tests/unit/tokenomics.spec.ts --maxWorkers=2 2>&1 | tail -40 \
  && timeout 110 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o bloco no servidor compilado, com dados inventados; a tela de história e a de equipe continuam como estão
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" \
  && npm run build 2>&1 | tail -40 \
  && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-codigo.spec.ts 2>&1 | tail -40 \
  && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-historia.spec.ts 2>&1 | tail -40 \
  && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-equipe-tela.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; CD-1 a CD-14 (contagem, conta, config, R-14); TK-12 com a config; tabela de idioma sem chave repetida nem texto solto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4]
    terminal: true
    expected_duration_sec: 150
  - id: eval_2
    description: "o bloco no servidor compilado: CG-1 a CG-4, o sem dado da história e a tela de equipe, com dados inventados"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 300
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
! grep -rq "ainda não medimos o tamanho" src
```

## Papéis

- worker: Otto | task-architect (contrato e testes).
- supervisor e juiz: a definir pelo dono.

## Observability Hooks

(none)

## Anti-Patterns

- Copiar número real (da conta de referência, do banco, de foto ou de fala) para config, teste, comentário, tela ou i18n.
- Nome de repositório, de pasta, de arquivo ou de produto real em arquivo commitado (CD-14 confere).
- Git com shell, ou com comando que escreve (`fetch`, `checkout`, `gc`, `stash`). Só `rev-list`, `ls-tree` e `cat-file`.
- Recontar dia fechado, ou marcar o dia de hoje como fechado antes do fim dele.
- Coleta dentro da resposta de `/api/tokenomics`. Só na thread do vigia.
- Arredondar antes da conta. Arredonda só a tela (`vezes`, `numero`).
- Mostrar zero onde faltou o começo ou o fim do dia.
- Número grande (`.gigante`) para a segunda conta.
- 2,45, 0,7 ou expoentes escritos dentro de `.tsx` (vêm de `cfgCodigo`).
- Mexer em `tests/unit/codigo-por-dia.spec.ts`, `tests/e2e/tokenomics-codigo.spec.ts`, `tests/unit/equipe-conta.spec.ts` ou `tests/e2e/tokenomics-equipe-tela.spec.ts` para passar.
- `git stash`, em qualquer pasta.

## Do-Not-Touch

- `src/lib/equipe.ts`, `src/components/tokenomics/equipe.tsx`, `src/components/tokenomics/como.tsx`, `src/components/tokenomics/cena.tsx`, `src/components/tokenomics/saiu.tsx`, `src/components/tokenomics/autonomia.tsx`, `src/components/tokenomics/onde.tsx`, `src/components/tokenomics/risco.tsx`, `src/components/tokenomics/corrida.tsx`, `src/lib/corrida.ts`, `src/lib/medidas.ts`, `src/server/risco.ts`, `src/components/tokenomics.css`.
- Testes congelados: `tests/unit/equipe-conta.spec.ts`, `tests/unit/equipe-tela.spec.ts`, `tests/unit/corrida.spec.ts`, `tests/e2e/tokenomics-equipe-tela.spec.ts`, `tests/e2e/tokenomics-lado-a-lado.spec.ts`, `tests/e2e/app.ts`, `tests/fixtures/tokenomics-amostra.html`.
- `src/server/tokenomics.ts`, fora o campo `codigo` e `export const DE`. `src/app/tokenomics/page.tsx`, fora as duas props e o import.
- `next-env.d.ts`.

## Open Questions

1. **Tamanho (ver a seção acima).** Nove caminhos de escrita, o L aceita cinco. Dividir antes do bind, ou o `taskspec validate` reprova.
2. **Pasta de produto fora da lista.** A conta de referência exclui também uma pasta que é de um dos produtos do dono. Ela não entra na lista desta folha, porque o nome é de pasta real (R-14). Se essa pasta tiver código, a conta de origem dá um número diferente. Confirmar com o dono se a lista genérica basta; a tolerância de A-5 é de 2%.
3. **N com factory escolhida.** Pelo pedido, o N do código é o de todas, mesmo com uma factory. O N principal do mesmo bloco continua "sem dado" com factory escolhida (folha equipe-na-tela, `equipe.tsx`). Os dois blocos ficam diferentes até essa folha entrar.
4. **Data de consulta da fonte F6.** A spec não dá a data. A tela não mostra "consultado em" para essa fonte.
5. **Fator 0,7.** É hipótese nossa, sem fonte. A tela diz isso (B-3).
