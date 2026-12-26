---
id: T-20261226-relatorio-finops
title: "Baixar o relatório do FinOps em PDF"
titulo: "Baixar o relatório do FinOps em PDF"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261226-relatorios-csv]
supersedes: (none)

touches_paths:
  - src/components/Finops.tsx
  - src/components/TempoECusto.tsx
  - src/components/tokenomics/pdf.tsx
  - src/i18n/relatorios.json
  - tests/fixtures/idioma/relatorios.arquivos
  - README.md
  - README.pt-BR.md
  - README.es.md
creates_paths:
  - src/lib/relatorio.ts
  - src/components/RelatorioFinops.tsx
  - src/components/relatorio.css
  - tests/unit/relatorio.spec.ts
  - tests/e2e/relatorio-finops.spec.ts
source_note: "tarefa 346, folha 2; spec 346 v1, R-5 a R-8"
created: 2026-12-26T08:00:00Z
tags: []
owner: (none)
priority: P2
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
signed_off_at: 2026-12-26T09:44:28Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T10:02:50Z
evidence_refs: []

tests:
  paths:
    - tests/unit/relatorio.spec.ts
    - tests/e2e/relatorio-finops.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:8e9053819444c766beb49fca4c30b7d576fc13e5b25b9d56402316d0afa750db
accepted_tier: 1
accepted_attempt_id: 12fec66e-c772-4a8f-acc5-577cc66587be
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8e9053819444c766beb49fca4c30b7d576fc13e5b25b9d56402316d0afa750db
acceptance_record_digest: sha256:b239ba04b0bfdc9e0d7a849033b1f35104eb5e2efd23f65bbe6f287ea3bed859
---

# Baixar o relatório do FinOps em PDF

## Pedido do dono
Revisão 1, item 24 (spec `~/.local/share/factory/specs/346/v1.md`): "O site não tem relatórios numéricos profissionais." "Onde fizer sentido, mais de um formato: relatório executivo, ou CSV para tabelas só de dados." "Design com a Designer: botão bonito, elegante, profissional, de preferência pequeno e transparente."

E, no mesmo item: "Avaliar o que pode virar análise em relatório para mandar a clientes e empresas, sem precisar de relatório para tudo."

## Behavior
- **B-1** — GIVEN o FinOps com os dados carregados WHEN a pessoa escolhe retrato ou paisagem e clica em "Baixar PDF" THEN a impressão do navegador abre com os gráficos inteiros na largura da folha, em tema claro [pedido: "relatório executivo"]
- **B-2** — GIVEN o papel WHEN ele é lido THEN tem, nesta ordem, cabeçalho (período, factory, projeto, "Gerado em"), equivalente em API, dia a dia, modelo, projeto, factory, quanto leva e quanto custa, e qualidade do dado [pedido: "relatórios numéricos profissionais"]
- **B-3** — GIVEN o papel WHEN há execuções e tarefas na página THEN nenhum título delas sai, nem a lista do cost-state [pedido: "para mandar a clientes e empresas"]
- **B-4** — GIVEN factory, projeto ou a factory do cartão "Últimas operações" escolhidos WHEN imprime THEN não sai bloco que ignora o filtro; sem filtro na página, a tela avisa ao lado do botão que o relatório leva todos os nomes [pedido: "mandar a clientes e empresas"]
- **B-5** — GIVEN a tela WHEN o botão aparece THEN é pequeno, de contorno e fundo transparente, na linha do "ao vivo", com 44 px abaixo de 1200 px [pedido: "de preferência pequeno e transparente"]

## Context
Base `painel-v1` com a folha `relatorios-csv` já dentro (existem `src/i18n/relatorios.json`, já somado em `TEXTOS`, e `tests/fixtures/idioma/relatorios.arquivos`). Sem rota nova, banco novo ou dependência. `PdfBotao` (`src/components/tokenomics/pdf.tsx`) já dá orientação, aviso, tema claro no papel e casca escondida (`pdf.css`). No servidor, `byFactory` ignora a factory escolhida e o bloco `tarefas` ignora o projeto; `byProject` respeita a factory. Testes e lista de idioma já escritos e comitados antes do laço (o WORKER não mexe em `tests/`).

## Goal
O FinOps sai como relatório pela impressão do navegador, sem título e sem número de outro recorte, e os testes da folha passam.

## Onde mexer

### `src/lib/relatorio.ts` (puro)
`export type BlocosDoRelatorio = { porFactory: boolean; tempo: "com-lista" | "sem-lista" | "fora"; semFiltro: boolean }`
`export function blocosDoRelatorio(o: { factory: string; projeto: string; factoryDoCartao: string }): BlocosDoRelatorio` (vazio = não escolhido)

| escolha na página | Por factory | Quanto leva e quanto custa | semFiltro |
|---|---|---|---|
| nada | entra | com a lista por factory | sim |
| só factory | sai | sem a lista por factory | não |
| só projeto | sai | fora | não |
| os dois | sai | fora | não |

`factoryDoCartao` sem factory na página: `tempo` é "fora" (o resto segue a linha "nada" ou a do projeto).

**Achado:** `Finops.tsx:468` passa ao `TempoECusto` `query.factory ?? escolhas.filtro.factory`. O filtro de factory do cartão "Últimas operações" muda só esse bloco; no papel o cabeçalho diria "Todas" sobre números de uma factory.

### `src/components/RelatorioFinops.tsx`
- `useImpressao(): { imprimindo: boolean; quando: string }`: liga em `beforeprint` (com `flushSync`), desliga em `afterprint`; `quando` é a hora do `beforeprint` (`dateTime`).
- `RelatorioBarra({ semFiltro })`: `<div className="rel-barra">` com `PdfBotao prepara={...}` e, se `semFiltro`, `<p className="rel-sem-filtro" data-testid="rel-sem-filtro">`.
- `RelatorioCabecalho({ periodo, factory, projeto, quando })`, só no papel:

```tsx
<div className="rel-cabecalho" data-testid="rel-cabecalho">
  <h1>{t("Relatório de FinOps")}</h1>
  <p className="rel-quando">{t("Gerado em {quando}", { quando })}</p>
  <dl>
    <div><dt>{t("Período")}</dt><dd>{periodo}</dd></div>
    <div><dt>{t("Factory")}</dt><dd>{factory ?? t("Todas")}</dd></div>
    <div><dt>{t("Projeto")}</dt><dd>{projeto ?? t("Todos")}</dd></div>
  </dl>
</div>
```

### Preparar a impressão
- `PdfBotao` ganha a prop opcional `prepara?: (folha: "portrait" | "landscape") => Promise<void>`, esperada antes do `window.print()`. Sem ela, nada muda (Tokenomics e Como trabalhamos).
- `prepara` do FinOps: no `main.finops`, `style.maxWidth` = `688px` (retrato) ou `1017px` (paisagem) e `data-impressao`; espera dois quadros e 100 ms (o `ResponsiveContainer` mede a janela). Em `afterprint`, tira os dois.

### `Finops.tsx`
- `<RelatorioBarra>` dentro de `.ao-cab`, antes do `AoVivo` (que continua à direita), só com `data && !naoExiste && current`.
- `<RelatorioCabecalho>` logo depois do `.ao-cab`. `periodo` = `datas(traduz(data.range.label))`; `factory` é o nome (`nomesDasFabricas`); `projeto` é `projetoDe(...)`.
- No `main`: `data-por-factory="fora"` quando `!porFactory`, e `data-tempo={tempo}`. Os filtros vêm de `mostrado.query` e de `escolhas.filtro.factory`.
- Com `imprimindo`: o aviso do cost-state não é montado (a contagem do título acompanha) e "Qualidade do dado" abre. `open={avisosAbertos || imprimindo}`, e o `onToggle` não grava enquanto imprime.

### `TempoECusto.tsx`
Só a lista "Por factory": `useImpressao()`, `open={aberto || imprimindo}`, e o `onToggle` não grava enquanto imprime.

### CSS (`relatorio.css`, desenho do bot Designer, nota 9,0; copie)
```css
.rel-barra { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 12px; }
.rel-barra .pdf-botao { min-height: 32px; min-width: 136px; padding: 0 12px; background: transparent; border: 1px solid var(--color-control-border); border-radius: var(--radius-md); font-size: 13px; font-weight: 500; }
.rel-barra .pdf-botao:hover { background: color-mix(in srgb, var(--color-ink) 7%, transparent); }
.rel-barra .pdf-folha { display: flex; gap: 12px; margin: 0; padding: 0; border: 0; }
.rel-barra .pdf-folha label { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; font-size: 13px; cursor: pointer; }
.rel-barra .pdf-folha input { width: 16px; height: 16px; margin: 0; accent-color: var(--color-ink); }
.rel-barra .pdf-aviso, .rel-sem-filtro { margin: 0; font-size: 12px; color: var(--color-muted); }
.rel-barra .pdf-aviso:empty { position: absolute; }
@media (max-width: 1199px) { .rel-barra .pdf-botao, .rel-barra .pdf-folha label { min-height: 44px; } }
.rel-cabecalho { display: none; }

body:has(.finops) main { page: rel; }
@page rel { margin: 14mm; @bottom-right { content: counter(page) " / " counter(pages); font: 10pt sans-serif; } }

@media print {
  :root :is(.rel-barra, .rel-sem-filtro, .finops .ao-cab, .finops .filtros, .finops .operacoes, [data-testid="finops-mais-numeros"], .aviso-factory,
    .barras-botao, .barras-faixa, .barras-nota a, .dias-tabela, [data-testid="tempo-como"], .finops dialog) { display: none !important; }
  :root main.finops[data-por-factory="fora"] .barras-fabrica,
  :root main.finops[data-tempo="fora"] [data-testid="finops-tempo"],
  :root main.finops[data-tempo="sem-lista"] [data-testid="tempo-fabricas"] { display: none !important; }
  :root .shell:has(.finops) { margin: 0; }
  :root main.finops { max-width: none; margin: 0; padding: 0; font-size: 10.5pt; }
  :root .rel-cabecalho { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; margin: 0 0 8px; padding-bottom: 8px; border-bottom: 1.5pt solid var(--color-ink); }
  :root .rel-cabecalho h1 { margin: 0; font-size: 18pt; font-weight: 600; }
  :root .rel-cabecalho :is(p, dl, dd) { margin: 0; }
  :root .rel-cabecalho dl { flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 2px 24px; }
  :root .rel-cabecalho dl div { display: flex; gap: 6px; }
  :root .rel-cabecalho dt { color: var(--color-muted); }
  :root .rel-cabecalho dd { font-weight: 600; }
  :root .finops .card { box-shadow: none; border-width: .5pt; padding: 10px 12px; }
  /* o pé do bloco de tempo sangra até a borda do cartão: acompanha o respiro de 12 px, senão passa 4 px da folha */
  :root .finops .tq .pe { margin-inline: -12px; padding-inline: 12px; }
  :root .finops [data-testid="finops-kpis"] { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  :root .finops .barras-par { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 8px 0; }
  :root .finops .barras-par > .card.barras-fabrica { grid-column: 1 / -1; }
  :root :is(.finops .kpi, .dias .painel, .finops .barras li, .tq .linha, .tq .fab, .quality li, .rel-cabecalho) { break-inside: avoid; }
  :root :is(.finops h2, .finops h3, .painel-cab) { break-after: avoid; }
  /* mínimo de 10 pt (13,34 px), como no PDF da Tokenomics */
  :root .finops :is(small, .muted, .nota, .nota-curso, .det, .tq-linha, .barras-nota, .serie-legenda button), :root .finops .recharts-cartesian-axis-tick text { font-size: 13.34px !important; }
  /* legenda: só as séries ligadas; o fio branco separa as fatias sem depender de cor */
  :root .serie-legenda button[aria-pressed="false"] { display: none; }
  :root .dias .recharts-bar-rectangle path { stroke: #fff; stroke-width: 1px; }
  /* Ctrl+P não espera o redesenho: o desenho encolhe junto */
  :root main.finops:not([data-impressao]) :is(.dias .recharts-wrapper, .dias svg.recharts-surface) { width: 100% !important; height: auto !important; }
}
```
O `.pdf-botao` e o `.ver` não mudam fora disso. O "(ver)" de "Sem registro de tempo" sai como está.

### Textos (`src/i18n/relatorios.json`)
Só os novos: "Relatório de FinOps" (Informe de FinOps, FinOps report), "Gerado em {quando}" (Generado el {quando}, Generated on {quando}), "Sem filtro: o relatório leva os nomes de todos os projetos e factories." (Sin filtro: el informe lleva los nombres de todos los proyectos y factories. / No filter: the report includes the names of all projects and factories.). "Período", "Factory", "Projeto", "Todas", "Todos", "Baixar PDF", "Retrato" e "Paisagem" já existem.

### Lista de idioma
`tests/fixtures/idioma/relatorios.arquivos` já vem comitada com `RelatorioFinops.tsx` e `lib/relatorio.ts`.

### README (três)
Uma frase no trecho do FinOps com o nome do relatório: "FinOps report", "Relatório de FinOps", "Informe de FinOps".

## Rótulos
- Relatório de FinOps
- Gerado em {quando}
- Sem filtro: o relatório leva os nomes de todos os projetos e factories.
- Baixar PDF

## Bordas
- entrada: nome de factory e de projeto vindos da fonte entram só como texto; título de execução ou tarefa não vai ao papel (eval_2)
- legado: o PDF da Tokenomics e a ordem, a altura e os avisos do FinOps na tela não mudam, casos PDF-1, PDF-2, D-8, D-10, TO-5 (eval_2)
- colisao: factory da página e factory do cartão ao mesmo tempo; vale a da página (eval_1)
- tempo: o cabeçalho leva o período da faixa e a hora do pedido de impressão (eval_2)
- falha: sem dados carregados o botão não aparece; `afterprint` devolve a tela como estava (eval_2)
- real: gráfico inteiro em A4 retrato e paisagem, tela escura impressa clara, projeto com factory escolhida (eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/relatorio.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/relatorio.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava; até 3 min de tela)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/relatorio-finops.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "RF-|D-8:|D-10:|TO-5:|PDF-1|PDF-2" tests/e2e/relatorio-finops.spec.ts tests/e2e/finops-dias.spec.ts tests/e2e/finops-topo.spec.ts tests/e2e/tokenomics-pdf.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, o que entra no papel, README, tabela de idioma e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "papel em retrato e paisagem com gráficos inteiros, sem títulos, com os filtros; FinOps e Tokenomics como antes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` e apagar os de `creates_paths`; não há dado a desfazer.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- recalcular número para o papel: ele é a própria tela
- mudar `src/server/` para o filtro pegar num bloco: o bloco sai do papel
- cor fixa em `.ts` ou `.tsx`

## Do-Not-Touch
- `src/server/`, `src/app/`, `tests/`, `package.json`

## Open Questions
(none)
