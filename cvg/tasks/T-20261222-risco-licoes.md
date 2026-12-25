---
id: T-20261222-risco-licoes
title: "Tokenomics: o cartão de quando alguém sai diz quantas lições a factory escreveu"
titulo: "Tokenomics: lições no cartão de risco"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-equipes-lado-a-lado-e]
supersedes: (none)

touches_paths:
  - src/i18n/tokenomics.json
  - src/components/tokenomics/risco.tsx
creates_paths: []
source_note: "tarefa 295, R-20: só a parte das lições escritas"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "equipes-lado-a-lado no painel-v1"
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
signed_off_at: 2026-12-25T09:51:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8c0bb025f14ff9fcaf1e15b2e9e9fcb96a54ce83506e336fa99243444d76d440
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T09:58:36Z
accepted_tier: 1
accepted_attempt_id: dad87462-5bfb-44fd-b268-5634784b8a9c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8c0bb025f14ff9fcaf1e15b2e9e9fcb96a54ce83506e336fa99243444d76d440
acceptance_record_digest: sha256:819a70d33bdc1358b07ef0e9aa5c6ba46977c8b11dc90e41de4bc8838fb0686e
---

Papel: worker Lia | especialista-telas.

# Tokenomics: as lições escritas no cartão de risco

## Pedido do dono

Mostrar o risco medido da factory no bloco de contratar, que hoje aparece sem dado. Nesta folha: as lições escritas.

## Behavior

- **B-1** — No cartão "Quando alguém sai", o lado da factory diz quantas lições estão escritas e o que isso quer dizer. [pedido: "as lições escritas"]
- **B-2** — Sem a medida, continua "sem dado"; nunca zero. [pedido: "hoje aparece sem dado"]

## Context

GET /api/agile/como já devolve { estado: "ok", medida: { numeros: { licoes: number | null } } } ou { estado: "sem-medida" }.

## Goal

O cartão mostra o número que o painel já tem.

## Onde mexer (arquivo e função)

- src/components/tokenomics/risco.tsx: no topo do arquivo ponha "use client"; na função Risco, leia `const como = useJson<RespostaComo>("/api/agile/como");` (useJson de "../data"; o tipo RespostaComo é o mesmo que src/components/ComoTrabalhamos.tsx importa, use import type). `const n = como?.estado === "ok" ? como.medida.numeros.licoes : null;`. No cartão data-cartao="sair", passe ao LadoFactory valor = n === null ? r("sair") : tk("{n} lições escritas", { n: numero(n) }) e uma nota tk("o que uma tentativa ensina fica escrito para a próxima") mostrada em <p> quando n não é null. Os outros dois cartões não mudam.
- src/i18n/tokenomics.json: acrescente "{n} lições escritas": ["{n} lecciones escritas", "{n} lessons written down"] e "o que uma tentativa ensina fica escrito para a próxima": ["lo que un intento enseña queda escrito para el siguiente", "what one attempt teaches is written down for the next"]. Antes, confira que essas duas chaves não existem em outro src/i18n/*.json.

## Behavior (testes que provam)

- B-1 → eval_2 (RL-1). B-2 → eval_2 (RL-2 e LA-5). Tabela de idioma → eval_1.

## Bordas

- tempo: n/a — um número lido uma vez.
- falha: rota sem resposta ou sem medida mostra "sem dado" (eval_2: RL-2).
- real: n/a — o número vem de um arquivo já validado pela rota.
- entrada: licoes null mostra "sem dado" (eval_2: RL-2).
- legado: os outros cartões não mudam (eval_2: LA-5).
- colisao: n/a — só leitura.

## Rótulos

"{n} lições escritas" e "o que uma tentativa ensina fica escrito para a próxima".

## Success Criteria

```bash
# eval_1: tipos e a tabela de idioma.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 90 npx tsc --noEmit 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o cartão no servidor compilado (arquivo novo sozinho, depois o bloco antigo).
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
    verifies: [B-1, B-2]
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
- `src/lib/tokenomics.ts`
- `src/server/tokenomics.ts`
- `src/server/risco.ts` (folha risco-medido, ainda não existe)
- `src/server/codigo.ts` (folha codigo-por-dia)
- `src/server/ingest-worker.ts` (folha codigo-por-dia)
- `src/lib/medidas.ts` (folha risco-medido)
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

