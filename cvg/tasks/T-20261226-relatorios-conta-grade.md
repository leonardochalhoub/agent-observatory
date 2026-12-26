---
id: T-20261226-relatorios-conta-grade
title: "FinOps: o rodapé e o topo saem da mesma leitura, e a grade não passa atrás dos rótulos"
titulo: "Conta do FinOps numa leitura só e grade fora dos rótulos"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261226-relatorios-acabamento]
supersedes: (none)

touches_paths:
  - src/app/api/finops/route.ts
  - src/components/DiaADia.tsx
  - src/app/globals.css
creates_paths: []
source_note: "tarefa 346, folha final pedida pela supervisora Lia (sup-346-fim): conta e grade"
created: 2026-12-26T13:00:00Z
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
evidence_refs: []

tests:
  na: "testes comitados antes da assinatura: tests/unit/finops-conta-uma-leitura.spec.ts e tests/e2e/finops-grade-rotulos.spec.ts"
signed_off: true
signed_off_by: supervisor:Lia
signed_off_at: 2026-12-26T13:19:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2144f42f982de6b5143d8683b6352bd804012d94b29b76d6eb6c9c3a9c7981dd
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:44:32Z
accepted_tier: 1
accepted_attempt_id: 3a1b471d-024b-4028-9351-d0e40bf423fc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2144f42f982de6b5143d8683b6352bd804012d94b29b76d6eb6c9c3a9c7981dd
acceptance_record_digest: sha256:0617746ac7828370619b42b17d029b35d6f6ae3e3718356354ed74f9bc786261
---

# FinOps: a conta do topo e do rodapé numa leitura, e a grade fora dos rótulos

## Pedido do dono
Supervisora Lia, 26/12 (`sup-346-fim`): "1. O rodapé "A conta fecha" e o topo saem do mesmo retrato dos dados, na tela e no PDF. 2. As linhas de grade dos gráficos não passam atrás dos rótulos. Nada além disso." O Designer deu 8,5 à folha impressa; falta o 9 com estes dois pontos.

## Behavior
- **B-1** — GIVEN a rota `/api/finops` respondendo para um período WHEN entra uma chamada com preço no banco enquanto a resposta é montada THEN o total do rodapé "A conta fecha" (`soma.totalNano` do bloco de tarefas) é igual à soma de "Por factory" (o total do topo), porque as duas saem da mesma leitura do banco [pedido: "saem do mesmo retrato dos dados"]
- **B-2** — GIVEN um dos três gráficos de dia a dia do FinOps, em 1248 × 790 ou 984 × 662 WHEN os rótulos de valor aparecem THEN nenhuma linha horizontal da grade aparece atrás de um `.rotulo-valor`: ou não cai dentro da caixa dele, ou um `rect.fundo-rotulo` opaco (cor do fundo do cartão, por token) cobre a caixa inteira [pedido: "as linhas de grade dos gráficos não passam atrás dos rótulos"]
- **B-3** — GIVEN o FinOps com dados e "Baixar PDF" clicado WHEN o papel sai em retrato THEN o critério de B-2 vale nos três gráficos impressos [pedido: "na tela e no PDF"]

## Context
**Causa de B-1 (lida no código, 26/12).** `GET /api/finops` (`src/app/api/finops/route.ts`) monta a resposta com duas leituras separadas do mesmo banco: `finops(db, …)` (topo: total e "Por factory") e, depois, `blocoDasTarefas(db, …)` (rodapé: `soma.totalNano`, calculado em `dadosDoBloco`, `src/server/metrics.ts`). Cada uma faz suas consultas em `usage` sem transação. A ingestão grava em outra conexão com `BEGIN IMMEDIATE` (`src/server/ingest.ts`) e o banco é WAL (`src/server/db.ts`): uma chamada gravada entre as duas leituras entra só na segunda, e por isso o rodapé costuma ser o maior. Sem gravação, as duas somas batem (CU-2). A tela não tem conta própria: o rodapé lê `data.tarefas` (`Finops.tsx`) e o topo lê `byFactory` da mesma resposta.

**Conserto esperado de B-1.** Envolver as duas leituras de `GET` em uma transação de leitura (`BEGIN` antes, `COMMIT` no fim, `ROLLBACK` no caminho de erro), só na rota. Preço, conta de custo, esquema e gravação ficam como estão. A transação é só leitura; não é o risco "banco" de COMUM_PAINEL (esquema, preço, apagar dado). Se a leitura pedir mais que isso, pare e diga.

**Causa de B-2 e B-3 (sonda na base, dados inventados).** `DiaADia.tsx` desenha a grade (`CartesianGrid`, perto da linha 289) e cada rótulo de valor (`RotuloDaBarra`, `.rotulo-valor`, perto da linha 99). `globals.css` (perto das linhas 827 a 829) pinta a grade com 20% da cor e dá ao rótulo um contorno de 4 px na cor `--color-subtle` (`paint-order: stroke`). O contorno apaga a grade em volta das letras, mas a linha continua cruzando a caixa do rótulo: a 1248 × 790, a grade em y = 411 cai dentro de "≈ US$ 211,00" (caixa de 406 a 422). A 984 × 662 e no papel, o mesmo acontece. O modo de tirar a linha de dentro da caixa (deslocar o rótulo, cortar a grade em volta, outro) é escolha do WORKER, dentro dos três arquivos de `touches_paths`.

**Vermelho que já existia antes desta folha.** `TC-3` (`tests/e2e/tempo-e-custo.spec.ts`) falha na base: "top10" mostra "sem dado" no cenário de teste. Não tem relação com o rodapé nem com a grade; fica fora do eval_2 (a regressão usa `TC-3b`). Ele deve entrar na lista de vermelhos conhecidos.

**Dados.** Inventados (loja fictícia "Loja Aurora" nas fixtures). Nenhum número real entra neste contrato, nem em commit, teste ou relatório.

## Goal
CU-1 a CU-3 passam (B-1) e GR-1 a GR-3 passam (B-2 e B-3), sem mudar número, texto, preço, conta, banco ou esquema, e com as regressões da seção de evals verdes.

## Onde mexer
- `src/app/api/finops/route.ts`: `GET` abre uma transação de leitura antes de `finops(...)` e a fecha depois de `blocoDasTarefas(...)`, com `ROLLBACK` no caminho de erro. A forma da resposta não muda.
- `src/components/DiaADia.tsx`: a posição ou o desenho dos rótulos de valor e da grade para que nenhuma linha horizontal caia dentro da caixa de um `.rotulo-valor`. Nada de cor fixa em `.ts` ou `.tsx`.
- `src/app/globals.css`: as regras de `.dias .recharts-cartesian-grid` e de `.dias .rotulo-valor` (tela), e, dentro de `@media print`, as que o papel precisar. Print fica aqui, não em `relatorio.css`, para a folha ficar em três arquivos.

## Bordas
- entrada: n/a — nenhum dado ou parâmetro novo entra; a rota responde os mesmos campos (CU-2, eval_1)
- legado: as contas e o papel de hoje seguem, com D-3, D-4, D-6, TC-3b, RF-1 e RF-2 (eval_2)
- colisao: a gravação entre as duas leituras (CU-1 e CU-3, eval_1); rótulos vizinhos e barras finas com grade cortando a caixa (GR-1 a GR-3, eval_2)
- tempo: o dia em curso segue hachurado e o balão segue igual (D-4, D-6, eval_2)
- falha: se uma leitura falhar, a rota responde "falha interna" como hoje e a transação fecha com `ROLLBACK`; conferido pela unidade da rota (eval_1)
- real: rota e tela com o banco de verdade numa cópia (com-dado-real.py) e na prévia 4400 com o PDF em retrato, depois da entrega; a regressão do papel roda antes (eval_2)

## Success Criteria

```bash
# eval_1: tipos e unidade (B-1). Roda em checkout limpo, dentro de 2 min.
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/finops-conta-uma-leitura.spec.ts && ( set -o pipefail; { timeout 120 npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/finops-conta-uma-leitura.spec.ts --maxWorkers=2 --testTimeout=60000; } 2>&1 | tail -40 )
}

# eval_2: telas (B-2 e B-3). O build vem antes e fora da trava; só o playwright usa flock.
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/finops-grade-rotulos.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-grade-rotulos.spec.ts tests/e2e/finops-dias.spec.ts tests/e2e/tempo-e-custo.spec.ts -g "GR-|D-3|D-4|D-6|TC-3b" 2>&1 | tail -40 ) && ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/relatorio-finops.spec.ts -g "RF-1|RF-2" 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "rodapé e topo da mesma leitura com gravação no meio (CU-1), controles sem gravação (CU-2 e CU-3); typecheck verde"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "grade fora dos rótulos a 1248 × 790 e 984 × 662 (GR-1, GR-2) e no papel em retrato (GR-3); regressões D-3, D-4, D-6, TC-3b, RF-1 e RF-2"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 600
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

## Vermelhos na base, provados antes de assinar (26/12)
- CU-1 falha pelo motivo previsto: `rodapé e topo saem da mesma leitura do banco: expected 170134000 to be 151132000` (valores inventados). CU-2 e CU-3 passam na base (controles).
- GR-1 falha: `finops-grafico-usd: linha de grade passa atrás de rótulo`, com "≈ US$ 211,00 @ 411 em [406, 422]". GR-2 e GR-3 falham pelo mesmo critério (984 × 662 e papel em retrato).
- Regressões verdes na base: D-3, D-4, D-6, TC-3b, RF-1 e RF-2. TC-3 já estava vermelho (ver Context).

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Lia | agentspec:architect:genai-architect
- worker: Fio | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Guardrails
- Não editar nenhum arquivo de `tests/` depois do commit de contrato; o WORKER não mexe em testes.
- Não mexer em preço, conta de custo, esquema, nem na gravação da ingestão.
- Não criar texto novo; nenhum número ou rótulo muda de texto.
- Cor só por token (`var(--...)`), nunca fixa em `.ts` ou `.tsx`.

## Do-Not-Touch
- `src/server/metrics.ts`
- `src/server/db.ts`
- `src/server/ingest.ts`
- `src/server/pricing.ts`
- `config/prices.json`
- `src/components/relatorio.css`
- `src/components/RelatorioFinops.tsx`
- `src/components/TempoECusto.tsx`
- `src/components/Finops.tsx`
- `package.json`
- `tests/`

## Anti-Patterns
- trocar a grade ou o rótulo por imagem ou por SVG fixo
- criar rota, campo ou endpoint novo para fazer a conta
- contar de novo a soma no cliente para tapar a diferença (o conserto é do servidor)
- editar `signed_off*` ou qualquer campo de aceite à mão

## Rollback Plan
Reverter os três arquivos de `touches_paths`. Nenhum dado, preço ou esquema muda.

## Observability Hooks
(none)

## Open Questions
(none) — critério de B-2 decidido pela supervisora: vale o que se vê (linha fora da caixa ou coberta por fundo opaco). A transação de B-1 é só leitura, sem esquema nem escrita: sem risco.
