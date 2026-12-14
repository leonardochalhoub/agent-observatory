---
id: T-20261214-finops-tabela-r
title: "FinOps: dia sem execução não mostra sem dado nas tabelas e nos totais"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
depends_on: [T-20261214-grafico-faixa-r2]

touches_paths:
  - src/components/Finops.tsx
creates_paths:
  - tests/e2e/finops-tabela.spec.ts
tests:
  paths:
    - tests/e2e/finops-tabela.spec.ts
source_note: "dono, prévia da FinOps em 127.0.0.1:4400, período Mês: tabela Quando mostra sem dado em 08/12, 09/12 e 10/12"
created: 2026-12-14T18:00:00Z
tags: []
owner: (none)
priority: P1
severity: bugfix
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T15:40:17Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a9dd7ac7295d8d6c8b3a6699bf6edf65bed057b0c7cad55d11bab20f733859ea
---

# "FinOps: dia sem execução não mostra sem dado nas tabelas e nos totais"

> **Why:** a regra do PR 34 (grafico-faixa-r2) foi aplicada só ao tooltip. A tabela "Quando" e os totais ainda dizem "sem dado" para um dia em que nenhum agente rodou.

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Vega | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Pronto quando a aba FinOps aplica a mesma regra em todo balde (dia ou hora) e no total do período, usando a função do tooltip, e o e2e novo passa com o código. Sem nova regra.

---

## Context

`src/components/Finops.tsx`:
- o tooltip de `Chart` já trata `row.metric.calls === 0` como "nenhuma execução · US$ 0,00" (linha única), e o total com "parcial (N sem dado)" e "sem dado";
- `Rows` (tabela "Quando", "Por modelo", "Por agente", "Por projeto", "Por forma de cobrança") chama `value(m, f)` por célula. Sem chamada, `nanoUsd` e os tokens são nulos e a célula mostra "sem dado";
- o total do período (`data-testid="finops-total"` e as linhas `dl` de tokens) passa por `value(data.total, f)`, com a mesma falha.

`src/components/format.ts` (`usd`, `int`, `value`) é compartilhado com outras abas: não mexer.

### Ponto de partida

O diff abaixo (branch `task/finops-tabela-vazio-c2`, código já julgado) é o ponto de partida: aplique-o em `src/components/Finops.tsx`, confira com o eval e não mude outra coisa. O e2e novo já está no repositório.

```diff
diff --git a/src/components/Finops.tsx b/src/components/Finops.tsx
index caca87d..c28b7dc 100644
--- a/src/components/Finops.tsx
+++ b/src/components/Finops.tsx
@@ -39,6 +39,9 @@ const chartNumber = (m: Metric, field: string) => {
   return field === "input" ? t.input : field === "output" ? t.output : field === "cache_read" ? t.cacheRead : t.cacheWriteShort === null && t.cacheWriteLong === null ? null : (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0);
 };
 
+/** Balde ou total sem execução: o texto que o substitui; `null` quando houve chamada. */
+const idleText = (m: Metric) => (m.calls === 0 ? "nenhuma execução · US$ 0,00" : null);
+
 /** Uma linha por chave, um número por coluna, cada um com a fonte do seu recorte. */
 function Rows({ head, rows, fields, label, source }: { head: string; rows: Row[]; fields: string[]; label: (k: string) => string; source: (k: string) => Source }) {
   const table = (list: Row[]) => (
@@ -56,11 +59,17 @@ function Rows({ head, rows, fields, label, source }: { head: string; rows: Row[]
           {list.map((r) => (
             <tr key={r.key}>
               <th scope="row">{label(r.key)}</th>
-              {fields.map((f) => (
-                <td key={f}>
-                  <Num text={value(r.metric, f)} src={{ ...source(r.key), field: f }} field={f} />
+              {idleText(r.metric) ? (
+                <td colSpan={fields.length}>
+                  <Num text={idleText(r.metric)!} src={{ ...source(r.key), field: fields[0] }} field={fields[0]} />
                 </td>
-              ))}
+              ) : (
+                fields.map((f) => (
+                  <td key={f}>
+                    <Num text={value(r.metric, f)} src={{ ...source(r.key), field: f }} field={f} />
+                  </td>
+                ))
+              )}
             </tr>
           ))}
         </tbody>
@@ -80,7 +89,8 @@ function Chart({ title, rows, series, label, onDay }: { title: string; rows: Row
     // o eixo da hora mostra só "09h"; o tooltip leva o dia junto
     const when = row.key.includes("T") ? `${bucketLabel(row.key.slice(0, 10), false)} ${row.label}` : row.label;
     // sem chamada não é "sem dado": o dia tem uma linha só
-    if (row.metric.calls === 0) return <div className="chart-tip">{when} · nenhuma execução · US$ 0,00</div>;
+    const idle = idleText(row.metric);
+    if (idle) return <div className="chart-tip">{when} · {idle}</div>;
     // o total (só tokens tem 2 ou mais séries) soma todas, ocultas também; nulo nunca vira zero calado
     const known = series.map(([f]) => chartNumber(row.metric, f)).filter((n) => n !== null);
     const nulls = series.length - known.length;
@@ -279,10 +289,13 @@ export function Finops() {
             {data.quality.costStateDiffs > 0 && <li>Há diferença entre o painel e o cost-state do Claude Code.</li>}
           </ul>
           <p className="big" data-testid="finops-total">
-            <Num text={value(data.total, "usd")} src={src({ field: "usd" })} />
+            <Num text={idleText(data.total) ?? value(data.total, "usd")} src={src({ field: "usd" })} />
           </p>
           <dl className="fields wide">
-            {["input", "output", "cache_write", "cache_read", "total", "calls", "agents"].map((f) => (
+            {["input", "output", "cache_write", "cache_read", "total", "calls", "agents"]
+              // sem execução, o total acima já diz tudo: os campos de tokens saem
+              .filter((f) => !idleText(data.total) || f === "calls" || f === "agents")
+              .map((f) => (
               <div key={f} data-field={f}>
                 <dt>{LABELS[f]}</dt>
                 <dd>
```

---

## Pedido do dono

"A tabela e qualquer outra exibição de um balde de dia ou hora na aba FinOps devem seguir a mesma regra, usando a mesma função do tooltip. Não crie uma segunda regra."
"Liste no spec todas as exibições de balde na aba FinOps: o tooltip, a tabela de custo, a tabela de tokens (se houver) e os totais."
"Para cada uma, cubra os mesmos casos da tabela do PR 34: sem execução; zero; nulo; parcial; tudo nulo."
"O executor reaproveita a função do tooltip. O diff fica só na aba FinOps."
Regra: dia sem execução = "nenhuma execução · US$ 0,00"; "sem dado" só com chamadas cujo valor não foi registrado; essa marca vira "parcial (N sem dado)".

---

## Behavior

- **B-1** [pedido: "usando a mesma função do tooltip"] — em `Finops.tsx`, uma função única decide o texto de "sem execução" (`calls === 0` → "nenhuma execução · US$ 0,00"). O tooltip de `Chart` passa a usar essa função. O texto do tooltip não muda.
- **B-2** [pedido: "A tabela e qualquer outra exibição de um balde de dia ou hora na aba FinOps devem seguir a mesma regra"] — em `Rows` (tabelas "Quando", "Por modelo", "Por agente", "Por projeto", "Por forma de cobrança"), uma linha cujo `metric.calls === 0` mantém o `<th scope="row">` e põe UMA única `<td>` com esse texto, com `colSpan={fields.length}` (não `+1`: o `<th>` já ocupa a primeira coluna). Regra de conferência: `th` + soma dos `colSpan` das `td` = número de `th` do `thead`. As outras linhas seguem como estão (`value`, `usd`, "parcial (N sem dado)" no custo, "sem dado" por campo nos tokens).
- **B-2a** [achado do juiz no ciclo 1: "colSpan={fields.length + 1}" cria uma coluna a mais] — o teste `FT-custo`/`FT-tokens` confere a soma das colunas da linha contra o cabeçalho, em todos os casos (tests/e2e/finops-tabela.spec.ts).
- **B-3** [pedido: "Liste no spec todas as exibições de balde na aba FinOps: o tooltip, a tabela de custo, a tabela de tokens (se houver) e os totais."] — o total do período (`finops-total`) com `calls === 0` mostra "nenhuma execução · US$ 0,00" e as linhas `dl` de campos de tokens não aparecem. Com `calls > 0`, o total segue como está.
- **B-4** [pedido: "cubra os mesmos casos da tabela do PR 34: sem execução; zero; nulo; parcial; tudo nulo."] — com `calls > 0`: custo nulo e tudo nulo mostram "sem dado"; custo parcial mostra "≈ US$ X parcial (N sem dado)"; zero mostra "0" ou "≈ US$ 0,00". Tabela de tokens não tem total: a marca de parcial fica só no custo (não é criada no tokens). Cada caso tem teste em `tests/e2e/finops-tabela.spec.ts` (FT-custo, FT-tokens, FT-total) e o tooltip já tem TB-1 a TB-4.
- **B-5** [pedido: "O diff fica só na aba FinOps."] — o diff toca só `src/components/Finops.tsx`. `format.ts`, servidor e as outras abas não mudam.

---

## Bordas

- entrada: balde com `calls` ausente ou não numérico (tests/e2e/finops-tabela.spec.ts, caso "sem execução")
- legado: n/a — sem coluna nova, sem dado persistido
- colisao: n/a — a função é pura, sem estado
- tempo: n/a — sem relógio no caminho
- falha: n/a — a leitura da API já trata erro (`Tentar de novo`)
- real: 08/12 na tabela Quando, prévia em :4400 vista no Windows (tests/e2e/finops-tabela.spec.ts, FT-custo sem execução)

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4 B-5
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test finops-tabela.spec.ts --max-failures=3 && npx playwright test grafico-interativo.spec.ts --max-failures=3 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de finops-tabela-r (tabelas, totais e tooltip seguem a regra)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 240

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças em `src/components/Finops.tsx`.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha.

---

## Anti-Patterns

- **Não crie uma segunda regra de "sem execução"**: use a função que o tooltip usa.
- **Não apague nem afrouxe teste.** Não mude `tests/e2e/finops-tabela.spec.ts` para fazer passar; corrija o código.
- **Só dado sintético em fixtures.**
- **Não mude `src/components/format.ts`.**
- **Não faça commit, push nem remoto fora do que o loop pede.**

---

## Do-Not-Touch

- factory/, cvg/tasks/ (exceto o próprio spec), .claude/, ~/fabrica, ~/.claude, ~/.codex, config do Orca
- src/components/format.ts, src/server/, outras abas (Cartão, Grafo, Spans, Detalhe)
- branch main

---

## Open Questions

(none — this task is fully specified)
