---
id: T-20261222-tokenomics-apresentacao-e
title: "Tokenomics: rótulos do slide da semana sem encostar"
titulo: "Rótulos da semana na apresentação sem encostar"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/lib/apresentacao.ts
creates_paths: []
source_note: "F18a tokenomics-apresentacao"
created: 2026-12-25T09:24:27Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T12:42:32Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Bianca
signed_off_at: 2026-12-25T12:31:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3b18c49f64b64417b66fd145569ab1ca569f479db6a5817dc5208bf9f1e2941f
accepted_tier: 1
accepted_attempt_id: c622c73d-5f4c-4152-98f1-ea734cd60dc0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3b18c49f64b64417b66fd145569ab1ca569f479db6a5817dc5208bf9f1e2941f
acceptance_record_digest: sha256:1b78f0fdf27c81e027f91f15fead711a947f04c26ed91c8d8c026878f1cfcbcc
---
Papel: worker Caio | especialista-telas.

# Tokenomics: rótulos do slide da semana sem encostar (tarefa 293, parte 5)

## Success Criteria

```bash
# eval_1: tipos e unidade do gerador. Até 2 min.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 75 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 45 npx vitest run tests/unit/tokenomics-apresentacao.spec.ts 2>&1 | tail -40
}
# eval_2: só os casos de tela que o slide 6 toca. Build fora da trava.
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-apresentacao.spec.ts -g "TD-1|TC2-4|TP-4" 2>&1 | tail -60
}
```

## Pedido do dono
"um botão bonito para baixar o conteúdo do tokenomics como uma presentation em html javascript linda, pede pra escolher entre deitado ou em pé" (tarefa 293).

## Context
O gerador `src/lib/apresentacao.ts` monta o arquivo; o resto da apresentação já está pronto no ramo e passa. O teste TD-1 já existe e falha neste código.

## Behavior
- **B-1** — No slide 6 do arquivo, os valores dos dias não se encostam (folga de 4 px ou mais) e a frase "sem dado" fica abaixo do hachurado, fora dele, deitado a 1272 e em pé a 390. [pedido: "presentation em html javascript linda"] Prova: TD-1 (eval_2).
- **B-2** — Em pé a 390, todas as barras da semana têm a mesma linha de base, todos os rótulos a mesma altura e o valor de cada dia fica em uma linha. [pedido: "deitado ou em pé"] Prova: TC2-4 (eval_2).
- **B-3** — Em pé, o texto segue com 12 px reais ou mais e nada sai cortado. [pedido: "em pé"] Prova: TP-4 (eval_2).

O resto do arquivo não muda.

## Onde mexer
Só `src/lib/apresentacao.ts`: o slide 6 (`colunasSemana`, `.faixaSem`, `.graf`, `.glbl` e a grade desse slide).
- A faixa `.faixaSem` passa a ter dois filhos: `<i class="hach">` (só a hachura, na linha das barras) e `<span class="glbl">` com a frase, na linha dos rótulos, abaixo da hachura, sem sobrepor. A frase pode quebrar linha.
- O rótulo visível do dia leva só o número, sem " h" ("qui<br>124,0"): o título do gráfico já diz "horas". O `aria-label` continua com a unidade. Com " h" não cabe: em pé, 160 px de texto numa coluna de 154 px.
- Letra só deste gráfico, em variável própria: 24 px no deitado e 42 px no em pé (menos que isso no em pé dá menos de 12 px reais a 1272 × 649, e TP-4 cai). Não mude `--rotulo`.
- Espaço entre colunas deste gráfico em pé: 40 px (o texto de 120 px precisa de passo de 132 px ou mais para sobrar 4 px reais a 390). Deitado: 8 px.
- A frase "sem dado" quebra linha; o rótulo de dia não (`nowrap`), e tem duas linhas.
- Não mude o CSS dos outros slides.

## Armadilhas
- Sem `innerHTML`; cor só por token; os três idiomas saem do mesmo código.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade do gerador"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "slide 6: rótulos sem encostar, frase fora do hachurado, mesma linha de base e 12 px"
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
  produce: [code, tests]
  required_tools: [git, bash]
  timeout_minutes: 150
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

## Goal
Na apresentação baixada, o slide da semana se lê sem rótulos encostados, deitado e em pé.

## Bordas
- entrada: semana com um, três e sete dias com dado (tests/e2e/tokenomics-apresentacao.spec.ts, TD-1).
- legado: n/a — o arquivo é gerado na hora, não há arquivo antigo a ler.
- colisao: n/a — função pura, sem escrita concorrente.
- tempo: n/a — os dias já vêm calculados da aba.
- falha: dia sem dado vira faixa "sem dado", nunca zero (tests/unit/tokenomics-apresentacao.spec.ts, eval_1).
- real: arquivo baixado da página compilada com dados inventados, 1272 × 649 e 390 × 844 (eval_2).

## Rótulos
Nenhum texto novo.

## Papéis
- supervisor: Bianca | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
