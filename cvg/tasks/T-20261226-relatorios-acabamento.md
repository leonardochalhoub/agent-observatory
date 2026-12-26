---
id: T-20261226-relatorios-acabamento
title: "Acabar o botão do CSV, a barra do PDF e o relatório impresso"
titulo: "Acabamento dos botões e do relatório impresso"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261226-relatorios-csv, T-20261226-relatorio-finops]
supersedes: (none)

touches_paths:
  - src/components/Traces.tsx
  - src/components/baixar.css
  - src/components/relatorio.css
  - src/components/RelatorioFinops.tsx
  - src/components/TempoECusto.tsx
  - src/components/DiaADia.tsx
creates_paths: []
source_note: "tarefa 346, acabamento pela nota do bot Designer (botão 7, folha 8; meta 9)"
created: 2026-12-26T12:30:00Z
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
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T11:49:58Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T11:57:36Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off_sig: hmac-sha256-v3:705d1b9b:288b64fdeb07723a1f57329797c7529d6a6a1cc31b213e5ffe26113e1ec13521
accepted_tier: 1
accepted_attempt_id: b1b63679-8582-40db-b14d-660469280bc9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:288b64fdeb07723a1f57329797c7529d6a6a1cc31b213e5ffe26113e1ec13521
acceptance_record_digest: sha256:3e7ae2e400291ab030184ea488436233fe94c9e2e1b17c51fb47c7dc71d37302
---

# Acabamento dos botões e do relatório impresso

## Pedido do dono
Revisão 1, item 24 (spec `~/.local/share/factory/specs/346/v1.md`): "relatórios numéricos profissionais" e "Design com a Designer: botão bonito, elegante, profissional, de preferência pequeno e transparente." A spec (R-8) pede nota 9 ou mais do bot Designer; o que está no ar levou 7 no botão e 8 na folha.

## Behavior
- **B-1** — GIVEN a aba Traces a 1248×790 ou 984×662 WHEN a lista aparece THEN "Baixar CSV" está na linha da busca, junto e à esquerda do contador, o contador segue encostado à direita e a primeira linha da tabela não desce por causa do botão [pedido: "pequeno e transparente"]
- **B-2** — GIVEN o FinOps na tela WHEN o "Baixar PDF" aparece THEN a barra fica à direita na linha dela [pedido: "botão bonito, elegante, profissional"]
- **B-3** — GIVEN o relatório impresso WHEN é lido THEN "Dia a dia" e "Quanto leva e quanto custa" não se partem entre páginas, a nota do hachurado não fica sozinha, a legenda é só quadrado e nome, não há seta de recolher, "(ver)" nem sublinhado pontilhado, e a contagem continua [pedido: "relatórios numéricos profissionais"]
- **B-4** — GIVEN o papel em preto e branco WHEN há Saída e Escrita de cache THEN a Saída tem hachura própria, no gráfico e na legenda, só no papel [pedido: "relatórios numéricos profissionais"]

## Context
Só aparência; nenhum número, rota ou texto novo. Testes já escritos (o WORKER não mexe em `tests/`): BC-4 (mudou de lugar) e BC-5 em `tests/e2e/baixar-csv.spec.ts`, RF-4 em `tests/e2e/relatorio-finops.spec.ts`.

## Goal
BC-1 a BC-5 e RF-1 a RF-4 passam, sem mudar número nem o que a tela mostra.

## Onde mexer

### Traces (`Traces.tsx`, `baixar.css`)
O `div.baixar-cab` (aviso e `BaixarCsv`, mesmas props e mesma condição) sai da `.ao-cab` e vai para dentro de `span.traces-busca-linha`, entre `label.busca` e `p.contador`. A `.ao-cab` volta a ter só o `<AoVivo>`. Em `baixar.css`, a regra de `.baixar-cab` vira:
```css
.baixar-cab { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 4px 12px; margin-left: auto; position: relative; z-index: 4; }
/* como .traces-sentido: o botão (32 ou 44 px) não faz a fileira crescer */
@media (min-width: 601px) { .baixar-cab { margin-block: -10px; } }
.traces-busca-linha .baixar-cab + .contador { margin-left: 0; }
```
`z-index: 4`: o botão passa uns px sobre o cabeçalho fixo da tabela, como a caixa "Só com erro".

### FinOps na tela (`relatorio.css`)
`.rel-barra` ganha `margin-left: auto`.

### Papel (`relatorio.css`)
Os gráficos ficam mais baixos no papel **pelo componente, não por CSS**: o desenho do recharts tem altura fixa em número e não encolhe com a caixa. `prepara` dispara `window.dispatchEvent(new Event("rel-preparar"))` antes de esperar os dois quadros; `useImpressao` liga `imprimindo` (com `flushSync`) também nesse evento (desliga no `afterprint`, como hoje). Em `DiaADia.tsx`, com `imprimindo`, a `altura` dos três gráficos é 150 (US$), 90 (chamadas) e 120 (tokens); fora disso, a de hoje.

Dentro do `@media print`:
```css
  :root .finops :is(.dias, .tq) { break-inside: avoid; }
  :root .finops .nota-curso { break-before: avoid; }
  :root .serie-legenda button { border: 0 !important; background: none !important; box-shadow: none !important; }
  :root .finops summary { list-style: none !important; }
  :root .finops summary::-webkit-details-marker { display: none; }
  :root .finops summary::marker { content: ""; }
  :root .finops summary::before { content: none !important; }
  :root .finops button.num { text-decoration: none !important; border: 0 !important; }
  :root .finops .tq .ver-dica { display: none; }
  :root .dias .recharts-bar-rectangle path[fill="var(--serie-saida)"] { fill: url(#rel-hachura-saida) !important; }
  :root .serie-legenda button:nth-of-type(2) i { background: repeating-linear-gradient(0deg, var(--serie-saida) 0 3px, var(--color-canvas) 3px 5px) !important; }
```

### `RelatorioFinops.tsx`
`RelatorioCabecalho` devolve também, fora do `div.rel-cabecalho` (que é `display: none` na tela), o desenho da hachura:
```tsx
<svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
  <defs>
    <pattern id="rel-hachura-saida" width="5" height="5" patternUnits="userSpaceOnUse">
      <rect width="5" height="5" fill="var(--serie-saida)" />
      <rect width="5" height="2" fill="var(--color-canvas)" />
    </pattern>
  </defs>
</svg>
```

### `TempoECusto.tsx`
No número "Sem registro de tempo", o "(ver)" vira um `<span className="ver-dica">` dentro do mesmo botão: `Numero` ganha a prop opcional `sufixo`. O texto do botão e o `aria-label` ficam iguais aos de hoje.

## Bordas
- entrada: n/a — nenhum dado novo entra; só posição e estilo (eval_2)
- legado: a linha do ao vivo, os filtros, a tela do FinOps e o nome do botão "(ver)" seguem, casos AT-2, TF-1, D-8, D-10 e TO-5 (eval_2)
- colisao: botão, contador e busca na mesma linha sem sobrepor; hachura da Saída diferente da do dia em curso (eval_2)
- tempo: o dia em curso continua hachurado em diagonal; a nota dele não se separa do cartão (eval_2)
- falha: o aviso de falha e o de divergência do CSV seguem no grupo do botão, casos BC-3 e CSV-9 (eval_1) (eval_2)
- real: 984 e 1248 px sem a tabela descer, 390 px com 44 px, papel em retrato e paisagem (eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/csv.spec.ts && test -f tests/unit/relatorio.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/csv.spec.ts tests/unit/relatorio.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/baixar-csv.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "BC-|RF-|AT-2 |TF-1|D-8:|D-10:|TO-5:" tests/e2e/baixar-csv.spec.ts tests/e2e/relatorio-finops.spec.ts tests/e2e/ao-vivo-em-todas.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/finops-dias.spec.ts tests/e2e/finops-topo.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do CSV e do relatório, tabela de idioma e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "o botão na linha da busca, a barra à direita, o papel acabado e o que já estava verde"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 360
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
eval_1 && eval_2
```

## Papéis
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os cinco arquivos.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- mudar número, texto de tela ou o desenho do botão
- cor fixa em `.ts` ou `.tsx`

## Do-Not-Touch
- `src/server/`, `src/app/`, `tests/`, `package.json`

## Open Questions
(none)
