---
id: T-20261222-tokenomics-chaves
title: "Tokenomics: chaves da revisão de idioma de volta na tabela"
titulo: "Chaves de idioma de volta"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/i18n/tokenomics.json
creates_paths: []
source_note: "F18a tokenomics-chaves"
created: 2026-12-25T06:46:11Z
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
accepted_at: 2026-12-25T06:58:06Z
evidence_refs: []

tests:
  na: "Sem teste novo: RA-1 e os testes de idioma já existem e a eval_1 só os roda, sem escrever neles."
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T06:53:50Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e2ebd70f67012ef16c7454ae3fe48299082563e90c2e74d407f542c481f045d4
accepted_tier: 1
accepted_attempt_id: d867ecf3-425d-4739-ac1a-0c34df9cf8f3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e2ebd70f67012ef16c7454ae3fe48299082563e90c2e74d407f542c481f045d4
acceptance_record_digest: sha256:012bdc762e7965cb27cb875756ecedd229fa819d6a188360ad240654ee928f93
---
Papel: worker Nora | task-architect.

# Chaves de tokenomics que a revisão de idioma pede de volta (tokenomics-chaves, folha XS da 308)

## Pedido do dono
"Conserto: repor só essas 4 linhas, com o texto `sugerida` da fixture e a outra coluna como era antes de 363d92b0 (git show 363d92b0). Não mexa em nenhuma outra linha nem na fixture (outra tarefa escreve nela)." (pedido do supervisor, 25/12, para a folha tokenomics-chaves).

## Behavior
- **B-1** — `src/i18n/tokenomics.json` tem "Quadro por situação" com coluna 0 "Tablero por situación" e coluna 1 "Board by status" [pedido: "repor só essas 4 linhas"]. Prova: eval_1 (RA-1).
- **B-2** — `src/i18n/tokenomics.json` tem "Abrir o quadro" → ["Abrir el tablero", "Open the board"] e "Fechar o quadro" → ["Cerrar el tablero", "Close the board"] [pedido: "repor só essas 4 linhas"]. Prova: eval_1 (RA-1).
- **B-3** — `src/i18n/tokenomics.json` tem "{n} constroem (preenchidas)" → ["{n} construyen (rellenas)", "{n} building (filled)"], com a coluna 1 que a fixture exige [pedido: "repor só essas 4 linhas"]. Prova: eval_1 (RA-1).
- **B-4** — As demais linhas ficam como estão; cada entrada tem dois textos com os mesmos `{lugares}` da chave, e as tabelas de idioma seguem verdes [pedido: "Não mexa em nenhuma outra linha"]. Prova: eval_1 (`tests/unit/idioma.spec.ts`, `tests/unit/idioma-principal.spec.ts`).

## Context
- A causa do vermelho não é 363d92b0: esse commit tirou `{n} agente`, `{n} tarefa`, `{n} tarefas` e `hoje`. As quatro chaves desta folha saíram em d665e7a1 (folha 293). Os testes e2e `tests/e2e/tokenomics-historia.spec.ts` e `tests/e2e/tokenomics-acertos.spec.ts` dizem que o "Quadro por situação" saiu de propósito. Os textos repostos são os de d665e7a1^ (o mesmo que d1b9e137 pôs).
- Nenhum arquivo de `src` usa essas quatro chaves hoje. A "constroem" de `src/components/tokenomics/como.tsx` é outra chave e não muda.
- Pergunta aberta: se a fixture deve perder essas quatro entradas, é decisão do dono em outra folha. Esta folha não edita a fixture.

## Goal
RA-1 verde na base com só as quatro entradas repostas; `idioma.spec.ts` e `idioma-principal.spec.ts` seguem verdes.

## Mensagens esperadas na base (`task/agentes-conta-d` de hoje)
- RA-1 falha com quatro entradas: `src/i18n/tokenomics.json [0] Quadro por situação`, `[0] Abrir o quadro`, `[0] Fechar o quadro` e `[1] {n} constroem (preenchidas)`.
- Verdes, e não podem quebrar: os 25 testes de `idioma.spec.ts` e `idioma-principal.spec.ts`.

## Rótulos
Sem tela: nenhum `t()` novo, nenhuma tela nova. As quatro entradas são só da tabela.

## Bordas
- entrada: n/a — são só strings de tabela, sem entrada do usuário
- legado: as demais chaves de `tokenomics.json` e as colunas delas (eval_1, `tests/unit/idioma.spec.ts`)
- colisao: n/a — sem escrita concorrente nem fila
- tempo: n/a — nenhuma destas chaves usa relógio
- falha: chave faltando ou coluna trocada faz RA-1 falhar (eval_1)
- real: n/a — as strings são conferidas pela fixture de RA-1, não há dado de produção

## Onde mexer (arquivo e função)
1. `src/i18n/tokenomics.json`: inserir `"{n} constroem (preenchidas)"` logo depois da linha de "Você pede. Vários agentes fazem ao mesmo tempo. Você decide o que é arriscado."; inserir "Quadro por situação", "Abrir o quadro" e "Fechar o quadro" logo antes de "Em espera". São quatro linhas acrescentadas, nenhuma alterada.

## Armadilhas
- Não mude `tests/fixtures/revisao-idioma-aplicada.json`: outra tarefa escreve nela.
- Não use as quatro chaves em tela. Se a fixture estiver errada, a correção é outra folha.
- Os textos têm que ser iguais aos da fixture (comparação exata). Não traduza, não corrija acento.
- O JSON precisa continuar válido: vírgula no fim de cada linha, exceto a última do objeto.

## Success Criteria

```bash
# eval_1: RA-1 (as correções da revisão estão na tabela) e as tabelas de idioma; até 2 min
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 120 npx vitest run tests/unit/revisao-idioma-aplicada.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "RA-1 e as tabelas de idioma verdes com as quatro entradas repostas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Do-Not-Touch
- `tests/fixtures/revisao-idioma-aplicada.json` (outra tarefa escreve nela)
- `tests/unit/` e `tests/e2e/`
- `src/components/`, `src/lib/`, `src/server/` e `src/app/`
- as outras tabelas de tradução, e as linhas da tabela da aba que não estão em "Onde mexer"

## Papéis
- supervisor: Yolanda | agentspec:architect:genai-architect
- worker: Nora | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Open Questions
(none)
