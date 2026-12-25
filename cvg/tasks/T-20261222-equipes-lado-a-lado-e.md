---
id: T-20261222-equipes-lado-a-lado-e
title: "Tokenomics: chave de tradução repetida e texto solto no bloco das equipes"
titulo: "Tokenomics: tradução sem chave repetida"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-equipes-lado-a-lado-d]
supersedes: (none)

touches_paths:
  - src/i18n/tokenomics.json
  - src/components/tokenomics/corrida.tsx
creates_paths: []
source_note: "tarefa 295: idioma.spec vermelho depois da junção"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "branch com a folha equipes-lado-a-lado-d e o painel-v1 juntos"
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
signed_off_at: 2026-12-25T09:20:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:180878a0e4ddb8415c5a4b34d4448af796cf33db2e2952548dbfe060bf385720
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T08:57:36Z
accepted_tier: 1
accepted_attempt_id: 77d70d73-986e-4998-99ca-0ef1259298ac
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3198c43d4e449dc398a0f604dea4c028cff89fd47b75177ea793db10b4707718
acceptance_record_digest: sha256:99a3466f389be67b2039fffc985751bfc0a7893e184918e40e2093ccec50f7c1
---

Papel: worker Lia | especialista-telas.

# Tokenomics: tradução sem chave repetida e sem texto solto

## Pedido do dono

Fazer a folha curta que deixa o idioma.spec verde.

## Behavior

- **B-1** — cada chave de tradução existe em um arquivo só: a chave "{a} e {b}" sai de src/i18n/tokenomics.json (já existe igual em traces.json). [pedido: "deixa o idioma.spec verde"]
- **B-2** — src/components/tokenomics/corrida.tsx não tem texto solto: o literal "UTC" sai e a data continua a mesma. [pedido: "deixa o idioma.spec verde"]

## Context

A junção com o painel-v1 trouxe a chave repetida; o texto solto é do bloco novo.

## Goal

tests/unit/idioma.spec.ts verde sem mudar a tela.

## Onde mexer (arquivo e função)

- src/i18n/tokenomics.json: apague só a linha da chave "{a} e {b}".
- src/components/tokenomics/corrida.tsx, função dataDoDia: apague a opção timeZone do Intl.DateTimeFormat e troque `new Date(Date.UTC(a, m - 1, d + mais))` por `new Date(a, m - 1, d + mais)`. Nada mais.

## Behavior (testes que provam)

- B-1 e B-2 → eval_1 (unidade). eval_2 confere que a tela continua igual.

## Bordas

- tempo: a data é montada e formatada no mesmo fuso, então o dia não muda (eval_2: LA-2).
- falha: n/a — nenhuma gravação nem leitura nova.
- real: n/a — só texto de tabela e formato de data, sem dado.
- entrada: n/a — nenhuma entrada nova.
- legado: a chave continua em traces.json, com a mesma tradução (eval_1).
- colisao: n/a — sem escrita concorrente.

## Rótulos

Nenhum novo.

## Success Criteria

```bash
# eval_1: tipos e a tabela de idioma.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 90 npx tsc --noEmit 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: as telas do bloco no servidor compilado.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-lado-a-lado.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a tabela de idioma sem chave repetida nem texto solto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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

## Ciclo anterior

- causa: a junção com o painel-v1 repetiu uma chave de tradução, e o eval da folha anterior não rodava o idioma.spec.
- correcao: apagar a chave repetida e o literal de fuso; idioma.spec no eval.
- skill: folha que cria tela põe idioma.spec no eval.
