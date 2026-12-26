---
id: T-20261226-relatorios-csv
title: "Baixar em CSV as operações do FinOps e a lista de Traces"
titulo: "Baixar em CSV as operações do FinOps e a lista de Traces"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S  # LEAF: XS|S|M|L. NODE: XL|XXL (must declare children; never delegated directly).
budget_iterations: 5
agent: any
parent: (none)  # FEATURE-altitude PRD/SDD this task decomposes from (path or url); the task DISTILLS it, never embeds it
depends_on: []
supersedes: (none)  # explicit replanning only; downstream dependencies are never rewritten automatically

touches_paths:
  - src/components/UltimasOperacoes.tsx
  - src/components/Traces.tsx
  - src/lib/idioma.ts
  - README.md
  - README.pt-BR.md
  - README.es.md
creates_paths:
  - src/lib/csv.ts
  - src/components/BaixarCsv.tsx
  - src/components/baixar.css
  - src/i18n/relatorios.json
  - tests/unit/csv.spec.ts
  - tests/e2e/baixar-csv.spec.ts
  - tests/fixtures/idioma/relatorios.arquivos
source_note: "tarefa 346, folha 1; spec 346 v1, R-1 a R-4 e R-8"
created: 2026-12-26T07:27:06Z
tags: []
owner: (none)
priority: P2
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: any  # OPEN STRING naming the executor. L must use a backend listed in TASKSPEC_LONG_HORIZON_BACKENDS.
signed_off: false  # flipped true by safe-to-delegate.sh — the autonomy contract; nothing runs unattended without it
signed_off_by: (none)  # who/what signed off (e.g. luan, safe-to-delegate.sh)
signed_off_at: (none)  # ISO-8601 timestamp of sign-off
accepted: false  # flipped true by accept-task.sh AFTER execution — closes the loop (evals re-run from clean checkout + blast-radius + envelope)
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/csv.spec.ts
    - tests/e2e/baixar-csv.spec.ts
---

---

# Baixar em CSV as operações do FinOps e a lista de Traces

## Pedido do dono
Revisão 1, item 24 (spec `~/.local/share/factory/specs/346/v1.md`): "Onde fizer sentido, mais de um formato: relatório executivo, ou CSV para tabelas só de dados (ex.: auditoria, aplica o filtro e exporta)." E: "Design com a Designer: botão bonito, elegante, profissional, de preferência pequeno e transparente."

## Behavior
- **B-1** — GIVEN o cartão "Últimas operações" do FinOps com busca, filtros e ordem escolhidos WHEN a pessoa clica em "Baixar CSV" THEN baixa `finops-operacoes-AAAA-MM-DD.csv` com todas as linhas do filtro (não só as visíveis), na ordem da tela [pedido: "aplica o filtro e exporta"]
- **B-2** — GIVEN a aba Traces com período, recorte, filtros e ordem WHEN a pessoa clica em "Baixar CSV" THEN baixa `traces-AAAA-MM-DD.csv` com todas as linhas do filtro, juntando as páginas de 200; se uma página falha, avisa e não baixa nada [pedido: "CSV para tabelas só de dados"]
- **B-3** — GIVEN qualquer um dos dois arquivos WHEN ele é aberto numa planilha THEN não há título, nome, tarefa, pedido nem resposta; célula que começa com `=`, `+`, `-`, `@`, TAB ou CR vem com `'` na frente; dado que falta vem vazio, nunca zero [pedido: "tabelas só de dados"]
- **B-4** — GIVEN as duas telas WHEN aparecem THEN o botão é pequeno, de fundo transparente, visível, com 44 px de altura abaixo de 1200 px e sem rolagem lateral a 390 px [pedido: "de preferência pequeno e transparente"]

## Context
Base `painel-v1`. Só dados que a tela já mostra; sem rota nova, banco novo ou dependência. FinOps: `UltimasOperacoes.tsx` já tem a lista inteira (`filtrada`). Traces: `GET /api/traces` aceita `limit` até 200 e `offset`. Testes já escritos (o WORKER não mexe em `tests/`): `tests/unit/csv.spec.ts`, `tests/e2e/baixar-csv.spec.ts`, `tests/fixtures/idioma/relatorios.arquivos`.

## Goal
Os dois CSV saem do navegador com o filtro da tela, e `tests/unit/csv.spec.ts` e `tests/e2e/baixar-csv.spec.ts` passam.

## Onde mexer

### `src/lib/csv.ts` (novo, puro, sem DOM e sem `fetch`)
O idioma é o de agora (`t`, `traduz`, `localAtual`). Exporta exatamente:

- `type Celula = string | number | null`
- `celulaCsv(valor: Celula): string`: `null` vira vazio; número usa vírgula decimal em pt e es e ponto em en, sem separador de milhar; texto que começa com `= + - @` TAB ou CR ganha `'`; célula com o separador, aspas, `\n` ou `\r` vai entre aspas, com as aspas dobradas.
- `montaCsv(cabecalho: string[], linhas: Celula[][]): string`: BOM (U+FEFF), separador `;` em pt e es e `,` em en, CRLF em toda linha, inclusive a última.
- `nomeDoCsv(base: "finops-operacoes" | "traces", agora: Date): string`: `<base>-AAAA-MM-DD.csv`, dia de São Paulo.
- `csvDasOperacoes(lista: Operacao[], o: { projeto: (k: string) => string; fabricas: Map<string, string>; modelo: string }): string`: na ordem recebida.
- `csvDosTraces(linhas: TraceRow[], projeto: (x: TraceRow) => string): string` (`TraceRow` só como `import type`).
- `todasAsLinhas<T extends { id: number }>(pagina: (offset: number) => Promise<{ count: number; rows: T[] }>): Promise<T[]>`: começa em 0, avança `offset` pelo tamanho da página recebida, para quando a página vem vazia ou `offset >= count`, não repete `id`; erro da página passa adiante.
- `COBRANCA: Record<string, Chave>`: o mapa que hoje está em `UltimasOperacoes.tsx` muda para cá (o componente importa daqui).

Datas (Quando, Início): `AAAA-MM-DD HH:MM` de São Paulo. US$: `nanoUsd / 1e9` com até 6 casas, sem símbolo.

### Colunas do CSV das operações, nesta ordem
| pt | es | en | valor |
|---|---|---|---|
| Execução | Ejecución | Run | `id` |
| Quando | Cuándo | When | `quando` |
| Projeto | Proyecto | Project | `o.projeto(k)` |
| Factory | Factory | Factory | nome em `fabricas`; `sem-factory` é "Sem factory"; sem nome é "(sem nome)" |
| Papel | Rol | Role | `NOME_DO_PAPEL` traduzido |
| Modelo | Modelo | Model | id técnico; vários unidos por ` + `; com `modelo` escolhido, só ele |
| Cobrança | Cobro | Billing | `COBRANCA` traduzido |
| Tokens | Tokens | Tokens | `tokens` |
| Equivalente em US$ | Equivalente en US$ | US$ equivalent | `nanoUsd` |
| Custo parcial | Costo parcial | Partial cost | "sim" ou "não" (`missing > 0`); vazio sem custo |

Fora: `titulo`, `agente`, `calls`, `porModelo` (já aplicado pelo `filtra`).

### Colunas do CSV dos Traces, nesta ordem
| pt | es | en | valor |
|---|---|---|---|
| Execução | Ejecución | Run | `id` |
| Papel | Rol | Role | `NOME_DO_PAPEL` traduzido |
| Especialista | Especialista | Specialist | `especialista` |
| Projeto | Proyecto | Project | o argumento `projeto(x)` (o `projeto` que `Traces.tsx` já exporta) |
| Modelo | Modelo | Model | id técnico |
| Esforço | Esfuerzo | Effort | `effort` |
| Temperatura | Temperatura | Temperature | `traduz(temperature)` |
| Início | Inicio | Start | `startedAt` |
| Duração (s) | Duración (s) | Duration (s) | `durationMs` em segundos inteiros |
| Tokens | Tokens | Tokens | `tokens` |
| Equivalente em US$ | Equivalente en US$ | US$ equivalent | `nanoUsd` |
| Situação | Estado | Status | `STATUS` de `components/format` traduzido |
| Erros | Errores | Errors | `errors` |
| Spans | Spans | Spans | `spans` |
| Ferramentas | Herramientas | Tools | `tools` |

Fora: `name` (é montado com o título da folha ou da tarefa) e `tarefa`.

### `src/components/BaixarCsv.tsx` e `baixar.css`
`export function BaixarCsv({ base, linhas, gera, desligado }: { base: "finops-operacoes" | "traces"; linhas: number; gera: () => string | Promise<string>; desligado?: boolean })`. Baixa por `Blob` (`text/csv;charset=utf-8`) e `a.download`. Falha: mostra o erro e o botão volta. Segue a marcação e o CSS do desenho abaixo, com um acréscimo: o `<button>` leva `data-testid="baixar-csv"`. Desligado (`desligado` ou ocupado) é por `aria-disabled`, e o clique não faz nada.

### Desenho do bot Designer (nota 9,3; copie, não refaça)
Uma peça só, nas duas telas.
Contorno de 1 px, fundo transparente, ícone de baixar de 14 px + "Baixar CSV" + quantas linhas saem ("· 134").
Uma peça só (`src/components/BaixarCsv.tsx` + `baixar.css`), igual nas duas telas. Sem cor nova, sem transição.
A contagem existe porque o cartão mostra 10 e o arquivo leva o filtro inteiro (R-1).

### Medidas
| | 1200 px ou mais | abaixo de 1200 |
|---|---|---|
| altura mínima | 32 px | 44 px |
| largura mínima | 136 px | 136 px |
| padding | 0 12px | 0 12px |
| texto | 13 px / 500 | igual |
| ícone, vão | 14 px, 6 px | igual |
| raio | var(--radius-md) = 6 px | igual |

### Marcação
```tsx
<span className="baixar">
  <span className="baixar-erro" role="alert">{erro}</span>
  <button type="button" className="baixar-botao" aria-disabled={ocupado || undefined} onClick={baixa}>
    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2v8M4.5 7 8 10.5 11.5 7M3 13.5h10" />
    </svg>
    <span>{ocupado ? t("Baixando…") : t("Baixar CSV")}</span>
    {!ocupado && <span className="baixar-n">· {int(linhas)}</span>}
  </button>
  <span className="sr-only" role="status">{ocupado ? t("Baixando…") : ""}</span>
</span>
```
`onClick` não faz nada se `ocupado`. Usar `aria-disabled`, nunca `disabled` (o foco não se perde).
`erro` = "Não foi possível gerar o CSV. Tente de novo." (vazio quando não há erro). Limpa no clique seguinte.

### CSS (baixar.css)
```css
.baixar { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 12px; max-width: 100%; }
/* a especificidade vence ".finops .card.operacoes button:not(.num)" */
:root :is(.finops .card.operacoes, .baixar-linha) button.baixar-botao {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 32px; min-width: 136px; padding: 0 12px;
  background: transparent; border: 1px solid var(--color-control-border); border-radius: var(--radius-md);
  color: var(--color-body); font-size: 13px; font-weight: 500; white-space: nowrap;
}
:root :is(.finops .card.operacoes, .baixar-linha) button.baixar-botao:hover { background: color-mix(in srgb, var(--color-ink) 7%, transparent); }
:root :is(.finops .card.operacoes, .baixar-linha) button.baixar-botao[aria-disabled="true"] { cursor: progress; border-style: dashed; }
.baixar-n { color: var(--color-muted); font-weight: 400; }
.baixar-erro { font-size: 12px; color: var(--color-expense); }
.baixar-erro:empty { display: none; }
@media (max-width: 1199px) {
  :root :is(.finops .card.operacoes, .baixar-linha) button.baixar-botao { min-height: 44px; }
}
/* Traces: linha própria entre os filtros e a tabela */
.baixar-linha { display: flex; justify-content: flex-end; margin: 4px 0; }
/* FinOps: no cabeçalho do cartão, à direita */
.finops .card.operacoes .operacoes-acoes { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; margin: -4px 0 4px auto; }
```
O foco é o anel global (`:focus-visible`, globals.css).

### Onde entra
- **FinOps** (`UltimasOperacoes.tsx`, `cab`): `<div className="operacoes-acoes">` com o "← Voltar" (quando houver) e depois o botão.
  Só com `filtrada.length > 0` (o `cab` é montado antes: mover para depois ou passar o botão por parâmetro). Em 390 px pode quebrar para baixo do título.
- **Traces** (`Traces.tsx`): `<div className="baixar-linha">` depois de `.traces-filtros` e antes de `.traces-tabela`.
  Renderizar com `linhas.length > 0` (não some a cada atualização ao vivo); `aria-disabled` também quando `!pronto`; contagem = `lista.count`.
- Se o total baixado divergir de `count` (lista mudou entre páginas): `role="status"` com "O CSV saiu com {x} de {n} linhas. Baixe de novo." (chave nova, es/en).


### `UltimasOperacoes.tsx`
Botão dentro de `.operacoes-cab`, num `<div className="operacoes-acoes">` junto do "← Voltar" (quando houver), só com a lista carregada e não vazia; `desligado` quando o filtro não deixa nenhuma linha. `linhas` é `filtrada.length`. Passa `filtrada`, `projeto`, `fabricas` e `efetivo.modelo`.

### `Traces.tsx`
Botão num `<div className="baixar-linha">` logo depois de `.traces-filtros` e antes de `.traces-tabela` (fora de `.traces-filtros`; `linhas` é `lista.count`; `aria-disabled` também quando `!pronto`; se o total baixado divergir de `count`, mostre com `role="status"` "O CSV saiu com {x} de {n} linhas. Baixe de novo.", chave nova nos três idiomas) (fora dela e fora de `.ao-cab`, que têm testes de medida), só com o recorte pronto e com linhas. Usa a mesma consulta de `buscar` (tire a montagem da `URLSearchParams` para uma função e reuse), com `limit=200`. Não usa o `AbortController` da lista nem muda o que está na tela.

### `src/i18n/relatorios.json` e `src/lib/idioma.ts`
Some a tabela em `TEXTOS`. Só as chaves novas (não repita as que já existem): "Baixar CSV" (Descargar CSV, Download CSV), "Baixando…" (Descargando…, Downloading…), "Não foi possível gerar o CSV. Tente de novo." (No se pudo generar el CSV. Inténtalo de nuevo. / Could not build the CSV. Try again.), "Equivalente em US$", "Custo parcial", "Duração (s)", "Erros" (nas tabelas acima).

### README (três)
Uma frase sobre o download no trecho do FinOps e dos Traces, com o nome do botão: "Download CSV", "Baixar CSV", "Descargar CSV".

## Rótulos
- Baixar CSV
- Baixando…
- Não foi possível gerar o CSV. Tente de novo.

## Bordas
- entrada: texto vindo da fonte que começa como fórmula, ou com separador, aspas e quebra de linha (CSV-1, CSV-2, CSV-6, CSV-8)
- legado: a tela e os filtros de hoje não mudam (UO-2, UO-4, TF-1, TF-2 na eval_2)
- colisao: a lista de Traces muda entre páginas e repete linha; não repete `id` (CSV-9)
- tempo: dia e hora de São Paulo, inclusive perto da virada (CSV-3, CSV-5)
- falha: página que falha mostra o aviso e não baixa arquivo pela metade (CSV-9, BC-3)
- real: mais de 200 linhas, custo e tokens sem dado (CSV-6, CSV-8, BC-2)

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/csv.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/csv.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava; até 3 min de tela)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/baixar-csv.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "BC-|UO-2|UO-4|TF-1|TF-2" tests/e2e/baixar-csv.spec.ts tests/e2e/ultimas-operacoes.spec.ts tests/e2e/traces-filtros.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do CSV, tabela de idioma e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "os dois downloads com filtro, a falha de página, o botão a 984 e 390 e os filtros de antes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, docs]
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
eval_1 && eval_2
```

## Papéis
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas

Sem juiz nesta folha.

## Rollback Plan
Reverter os arquivos de `touches_paths` e apagar os de `creates_paths`; não há dado a desfazer.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- pôr título, nome, tarefa ou agente no CSV
- criar rota, subir o teto de `limit` ou instalar dependência
- cor fixa em `.ts` ou `.tsx`

## Do-Not-Touch
- `src/server/`, `src/app/`, `tests/`, `package.json`

## Open Questions
(none)
