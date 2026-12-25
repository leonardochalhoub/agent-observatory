---
id: T-20261222-risco-primeiro
title: "Tokenomics: o cartão de começar a render diz o tempo medido até o primeiro especialista"
titulo: "Tokenomics: tempo até o primeiro especialista"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-risco-licoes]
supersedes: (none)

touches_paths:
  - src/server/tokenomics.ts
  - src/lib/tokenomics.ts
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/risco.tsx
  - src/i18n/tokenomics.json
creates_paths:
  - src/server/risco.ts
source_note: "tarefa 295, R-20 e R-22: o primeiro especialista"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "risco-licoes no painel-v1"
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-25T10:08:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:45d25d46fe494c5729acfdd4e0320d282115c85ef01ecb3358c9213828f73257
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T10:17:24Z
accepted_tier: 1
accepted_attempt_id: f94470b2-cb40-43fb-b1ab-e77f0e8c2a71
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:45d25d46fe494c5729acfdd4e0320d282115c85ef01ecb3358c9213828f73257
acceptance_record_digest: sha256:33bc519a5922c89c5f979e0212e375fa9d3899361c9b605c3a50cbdee0097e38
---

Papel: worker Lia | especialista-telas.

# Tokenomics: o tempo até o primeiro especialista no cartão de risco

## Pedido do dono

Mostrar o risco medido da factory no bloco de contratar. Nesta folha: quanto tempo passa até o primeiro especialista trabalhar.

## Behavior

- **B-1** — A resposta traz, por SUPERVISOR que abriu especialista, o dia, a factory e os segundos até a primeira chamada ao modelo do primeiro especialista. [pedido: "até o primeiro especialista trabalhar"]
- **B-2** — O cartão "Até começar a render" mostra a mediana do período e da factory da página, com p90, p99 e quantos; com menos de dez casos, o maior e quantos; sem caso, "sem dado". [pedido: "o risco medido da factory"]

## Context

src/lib/medidas.ts já tem medidas(valores): { casos, mediana, p90, p99, maior } | null (p90 e p99 nulos com menos de dez). Não crie outra conta.

## Goal

O cartão mostra o tempo medido.

## Onde mexer (arquivo e função)

- src/server/risco.ts (novo, puro, sem importar o banco): `export function primeiroEspecialista(runs: { id: number; papel: string | null; role: string | null; inicio: number | null }[], primeiraChamada: Map<number, number>, filhos: [number, number][]): { id: number; inicio: number; segundos: number }[]`. Só run com papel "supervisor" e inicio não nulo. Entre os filhos dele (par [pai, filho]) cujo role não é "judge" e que têm primeiraChamada >= inicio, a menor; segundos = arredondado de (chamada - inicio) / 1000. Sem filho assim, o supervisor não entra.
- src/server/tokenomics.ts, montaContas: leia com db.raw.prepare: runs (SELECT id, papel, role, started_at FROM run; inicio = Date.parse(started_at) ou null), primeira chamada por run (SELECT run_id, MIN(ts) AS ts FROM usage WHERE ts IS NOT NULL GROUP BY run_id) e filhos (SELECT from_id, to_id FROM edge WHERE kind = 'spawn'). Na resposta, `risco: { primeiro }`, cada item { dia: diaBR(inicio), factory: dona.get(id) ?? SEM_FACTORY, segundos }, só dos dias dentro da janela (naJanela).
- src/lib/tokenomics.ts: em ContasJson, `risco?: { primeiro: { dia: string; factory: string; segundos: number }[] }`.
- src/app/tokenomics/page.tsx: passe a <Risco> a prop primeiro={(dados.risco?.primeiro ?? []).filter((x) => x.dia >= de && x.dia <= ate && (!e.f || x.factory === e.f)).map((x) => x.segundos)}.
- src/components/tokenomics/risco.tsx: prop primeiro?: number[]; const m = medidas(primeiro ?? []). Tempo: menos de 120 s → tk("{n} s", { n: numero(Math.round(s)) }); senão tk("{n} min", { n: numero(Math.round(s / 60)) }). No cartão data-cartao="render", valor = tempo(m.mediana) quando m não é null (senão r("render")); notas em <p>: tk("até o primeiro especialista começar (mediana)") e, com p90 não nulo, tk("p90 {a}, p99 {b}, {n} casos", ...), senão tk("o maior foi {a}, {n} casos", ...). O LadoFactory já aceita valor; para as notas, siga o jeito da nota do cartão "sair".
- src/i18n/tokenomics.json: as chaves novas em espanhol e inglês. Antes, veja com grep se "{n} s", "{n} min" ou outra já existe em algum src/i18n/*.json: chave repetida reprova.

## Behavior (testes que provam)

- B-1 → eval_1 (RP-1, RP-2). B-2 → eval_2 (RL-3, RL-4, LA-5).

## Bordas

- tempo: chamada antes do começo do supervisor não conta (eval_1: RP-1).
- falha: resposta sem risco mostra "sem dado" (eval_2: LA-5).
- real: conferido com o banco real depois de entrar, pela rota da prévia (tests/unit/risco-primeiro.spec.ts cobre a regra).
- entrada: supervisor sem começo não entra (eval_1: RP-2).
- legado: os outros cartões não mudam (eval_2: RL-1, RL-2).
- colisao: n/a — só leitura.

## Rótulos

"até o primeiro especialista começar (mediana)", "p90 {a}, p99 {b}, {n} casos", "o maior foi {a}, {n} casos".

## Success Criteria

```bash
# eval_1: tipos, a regra pura e a tabela de idioma.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 90 npx tsc --noEmit 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/risco-primeiro.spec.ts --maxWorkers=2 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o cartão no servidor compilado.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-risco.spec.ts 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-lado-a-lado.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a tabela de idioma sem chave repetida nem texto solto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 110
  - id: eval_2
    description: "as telas (lado-a-lado, régua, cartões, equipe montada, 390 e 1272 px, escuro) no servidor compilado, com dados inventados"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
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
```

## Rollback Plan
Reverter o commit da folha.

## Papéis
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Teo | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- copiar os números de A-8 e A-9 da spec (que são reais) para config, teste ou comentário
- escrever "superior" em texto, título ou aria-label
- trocar a rampa de 6 meses por uma reta de 6 meses sem o x − 3 depois, ou o mês de contratação por zero dias
- mostrar 174 mil, 61,6 mil ou qualquer número de tela escrito à mão, fora de `corrida.ts` ou da config
- arredondar o `aria-valuetext` ou a faixa de vezes antes da conta (arredonda só a tela, no fim)
- ligar a régua a `Math.round` no dia: o dia de término é o primeiro que chega a 1, e nele tem todas
- mexer em `tests/unit/corrida.spec.ts` ou em `tests/e2e/tokenomics-lado-a-lado.spec.ts` para passar

## Do-Not-Touch
- `src/lib/equipe.ts` (folha equipe-conta; esta folha só importa)
- `src/server/codigo.ts` (folha codigo-por-dia)
- `src/server/ingest-worker.ts` (folha codigo-por-dia)
- `src/components/tokenomics/equipe.tsx` (folha equipe-na-tela)
- `src/components/tokenomics/engenheiro.tsx` (folha equipe-na-tela)
- `src/components/tokenomics/como.tsx` (folha equipe-na-tela)
- `src/components/tokenomics/cena.tsx`
- `src/components/tokenomics/saiu.tsx`
- `src/components/tokenomics/autonomia.tsx`
- `src/components/tokenomics/onde.tsx`
- `tests/unit/equipe-conta.spec.ts` (congelado)
- `tests/unit/equipe-tela.spec.ts` (congelado)
- `tests/unit/tokenomics-equipe.spec.ts`
- `tests/unit/tokenomics-historia.spec.ts`
- `tests/e2e/tokenomics-equipe-tela.spec.ts` (congelado)
- `tests/e2e/app.ts` (harness)
- `tests/fixtures/tokenomics-amostra.html`
- `next-env.d.ts`

## Open Questions
(none)

