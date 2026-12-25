---
id: T-20261222-equipe-unidades-c2
title: "Tokenomics: unidade em todo valor, tabela da equipe e fontes sem texto interno"
titulo: "Tokenomics: unidade em todo valor em reais"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-equipe-conta]
supersedes: (none)

touches_paths:
  - src/components/tokenomics/equipe.tsx
  - src/components/tokenomics/engenheiro.tsx
  - src/i18n/tokenomics.json
  - config/tokenomics.json
  - tests/fixtures/tokenomics-config.json
creates_paths: []
source_note: "tarefa 295: três defeitos vistos na prévia depois do PR 464"
created: 2026-12-25T00:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "folha equipe-conta aceita (base painel-v1 com src/lib/equipe.ts e a chave equipe na config)"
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
signed_off_at: 2026-12-25T07:35:50Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T07:54:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:058b904225a6cb0c881a013b510c0a960bba09eb3bfb809643950037775a35ae
accepted_tier: 1
accepted_attempt_id: ddd371b5-5422-4e2c-80ba-a06954d0d9c3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:058b904225a6cb0c881a013b510c0a960bba09eb3bfb809643950037775a35ae
acceptance_record_digest: sha256:a67e9855c3408a1ae2095d7ec56f8cd68275f6f412426893712227f12fca52de
---
Papel: worker Lia | especialista-telas.

# Unidade em todo valor, tabela da equipe e fontes limpas

## Pedido do dono
"todo valor em reais com a unidade ao lado (por mês, por ano ou no período; foi queixa do dono)"
"a tabela do N vezes com a conta certa sob o número da equipe"
"nenhum texto interno nas fontes dos descontos"

## Behavior
- **B-1** — Todo "R$" do bloco da equipe e do cartão do Engenheiro N vezes é seguido, logo depois do número, de "por mês", "por ano" ou "no período" [pedido: "todo valor em reais com a unidade ao lado (por mês, por ano ou no período; foi queixa do dono)"]
- **B-2** — A tabela do cartão ganha a coluna "Horas da equipe" (mantém "Horas de pessoa" e "Suas horas"); a coluna "N vezes" é a da equipe (`eq.N`), e a legenda diz "horas da equipe ÷ suas horas" [pedido: "a tabela do N vezes com a conta certa sob o número da equipe"]
- **B-3** — As fontes dos itens e dos descontos não mostram "nesta folha", "F2" a "F11" nem "seção", e saem traduzidas nos três idiomas [pedido: "nenhum texto interno nas fontes dos descontos"]

## Context
O PR 464 já está no `painel-v1`. A conta (`src/lib/equipe.ts`) não muda: `eq.horasEquipe` e `eq.N` já existem, em ordem baixo, provável, alto (linha i usa `dono[j]`, como hoje).

## Ciclo anterior

- causa: EQ-4 e TH-3 cobravam o texto antigo
- correcao: os dois testes no texto novo; o codigo do c1 entra na pasta do laco
- skill: factory-licoes

## Goal
`tests/e2e/tokenomics-unidades.spec.ts` verde, sem quebrar os testes antigos da aba.

## Onde mexer
- `equipe.tsx`: linha "Salário · Encargos · Benefícios" (cada valor com "por mês"), itens abertos ("por mês por pessoa"), férias e rampa ("no período"), e `Fonte: {de}` passa por `tk(de as ChaveTk)`, assim como `descontos.espera.texto`.
- `engenheiro.tsx`: a frase vira "As suas {h} horas valem {r} no período, pelo custo de um Lead."; tabela como no B-2.
- `config/tokenomics.json` (e a cópia idêntica em `tests/fixtures/tokenomics-config.json`): só o texto dos campos `de` mostrados na tela: itens `"lei"`, `"lei: 20% + 2% + 5,8%"`, `"dono"`, `"Marsh, 2025"` (saude), `"IBGE, Censo 2022"` (familia), `"hipótese"` (odonto e ppr); descontos `"lei: CLT, art. 130"`, `"hipótese"`, `"hipótese: a pessoa leva 6 meses para render tudo e, nesse tempo, rende metade"`. Nenhum número muda.
- `src/i18n/tokenomics.json`: cada texto novo ou mostrado como fonte, com espanhol e inglês, sem repetir chave de outra tabela.

## Bordas
- entrada: item sem valor continua "sem dado", sem unidade inventada. (eval_2)
- legado: os números na tela não mudam; TT, TH, TA e TE continuam verdes. (eval_2)
- colisao: chave nova que já existe em outra tabela de idioma não se repete. (eval_1: idioma)
- tempo: custo do período diz "no período", custo do mês diz "por mês". (eval_2: UN-1)
- falha: sem N da equipe a coluna diz "sem dado", e não o número só mão na massa. (eval_2)
- real: nenhum texto novo traz nome de projeto ou caminho. (eval_1)

## Success Criteria

```bash
# eval_1: tipos e a unidade ligada à config e aos textos.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 90 npx tsc --noEmit 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/equipe-conta.spec.ts tests/unit/tokenomics.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas no servidor compilado; build fora da trava.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && git checkout -q -- next-env.d.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-unidades.spec.ts tests/e2e/tokenomics-equipe-tela.spec.ts tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-acertos.spec.ts 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, config e textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "unidade em todo valor, tabela da equipe, fontes limpas e os testes antigos da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 420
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
- mudar a conta de `src/lib/equipe.ts` para o teste passar (a conta é da folha anterior)
- ajustar número esperado sem refazer a conta no comentário
- pôr horas reais, salário real, nome de projeto ou caminho pessoal em teste, config ou texto
- deixar "5 horas úteis" em qualquer texto, inclusive na cena
- afrouxar TT-9 (rolagem lateral) ou TT-11 (tracejado) para passar

## Do-Not-Touch
- `src/lib/equipe.ts`
- `src/lib/tokenomics.ts`
- `src/app/tokenomics/page.tsx`
- `next-env.d.ts`

## Open Questions
(none)
