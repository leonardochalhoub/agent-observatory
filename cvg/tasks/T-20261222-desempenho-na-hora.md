---
id: T-20261222-desempenho-na-hora
title: "A aba Desempenho abre na hora"
titulo: "desempenho-na-hora"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/server/prontas.ts
  - src/server/runtime.ts
creates_paths:
  - tests/unit/desempenho-na-hora.spec.ts
source_note: "F18a desempenho-na-hora"
created: 2026-12-23T23:22:00Z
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
accepted_at: 2026-12-23T23:33:20Z
evidence_refs: []

tests:
  paths:
    - tests/unit/desempenho-na-hora.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-23T23:29:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:93048ab663447403254ba1082d735233542887c6f0d643b697c66da975fafb75
accepted_tier: 1
accepted_attempt_id: a5b171ff-8534-4657-8ce8-1aacc8e1aaa0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:93048ab663447403254ba1082d735233542887c6f0d643b697c66da975fafb75
acceptance_record_digest: sha256:6c989972bf70a9fe6fccab8ff0bb2d7a3cf53221eeb4f1891a8f9c1551cf5653
---
Papel: worker Davi | especialista-dados-ts.

# A aba Desempenho abre na hora, e já vem calculada quando o painel liga

## Pedido do dono
"Nova spec para nova aba: performance/desempenho/disempeño para entrar agora na fila com opus 5.6 max como supervisor e ele pode summon workers haiku, sonnet 5.6 ou opus 5.6 em qualquer temperatura, para tentar agilizar nossos processos.." (23/12, 18h33)

Só o caminho da resposta de `/api/desempenho`. Nenhuma conta muda, e as outras rotas não mudam em nada. A rota já está no repositório.

## Behavior
- **B-1** — Em `/api/desempenho`, havendo resposta guardada, ela sai na hora, de qualquer idade; a conta nova roda ao lado e `avisa()` sai se o corpo mudou, mesmo que o banco tenha mudado de novo no meio (quem pediu naquele aviso levou a anterior) [pedido: "nova aba: performance/desempenho/disempeño"]
- **B-2** — Cinco segundos depois de ligar, o painel calcula sozinho `/api/desempenho?periodo=mes`, uma vez só. A chave guardada não leva o host de quem pediu: o navegador acha essa resposta [pedido: "nova aba: performance/desempenho/disempeño"]
- **B-3** — A aba tem fila e linha (Worker) próprias: a conta longa não segura nenhuma outra tela. Quem abre a aba enquanto a primeira conta roda, sem nada guardado, leva essa conta, ainda que o banco tenha mudado [pedido: "para tentar agilizar nossos processos"]
- **B-4** — A conta de ligar que falha não derruba nada, e o próximo pedido calcula de novo [pedido: "para tentar agilizar nossos processos"]

## Onde mexer
1. `src/server/prontas.ts`:
   - `export const AQUECE_MS = 5_000; BASE = "http://painel"; PADRAO = \`${BASE}/api/desempenho?periodo=mes\``.
   - `criaProntas(calcula, avisa, relogio = Date.now, naHora = false)`. Com `naHora`: em `pede`, depois do `junta`, havendo guardada ela é devolvida; em `junta`, sem guardada, a conta em curso do mesmo endereço serve em qualquer versão; em `acaba`, o aviso não exige a mesma versão. Sem `naHora`, tudo como hoje.
   - `export function aquece(prontas: Prontas): void`: `setTimeout` de `AQUECE_MS`, com `unref()`, que faz `prontas.pede(PADRAO).catch(() => {})`.
2. `src/server/runtime.ts`:
   - `linhaPesada` passa a guardar o `aguardam`, o Worker e o contador dentro dela (hoje são do módulo): cada chamada dela é uma linha independente.
   - `Runtime.naHora?: Prontas` = `criaProntas(linhaPesada(dbPath), avisa, Date.now, true)`; `aquece(naHora)` ao ligar; a mudança do banco chama `mudou()` nas duas.
   - `reply`: `pathname === "/api/desempenho"` usa `naHora`, com o endereço `BASE + pathname + search`. O resto como hoje.

## Armadilhas
- `respostas-worker.ts` não muda: ele escolhe a rota pelo `pathname`. Dentro da linha, `aquiMesmo` segue sem respostas prontas (senão ela se aqueceria e se chamaria em círculo).
- Não mude rota, conta, tela, banco nem os testes que já existem.

## Context
Exigência do coordenador: a aba abre em até 300 ms. Medido em 23/12 numa cópia do banco, com protótipos: 1ª conta 8,8 s, as seguintes 1,1 s, guardada 0,01 ms. Hoje, com guardada de mais de 10 s, a rota espera até 1 s; com mais de 10 min, ou sem nenhuma, a conta inteira.

Na fila única, a conta de ligar seguraria as outras telas por até 8,8 s; começar mais tarde só muda a hora em que isso acontece. Daí a linha própria, ao custo de mais um Worker e uma conexão do banco (memória e processador não medidos).

Continuam acima de 300 ms: a aba antes de a conta de ligar terminar (cerca de 14 s depois de ligar) e um período ou factory ainda não aberto. A tela da aba precisa pedir exatamente `?periodo=mes` por padrão. A resposta pode ser antiga; a hora dela vai em `x-dados-de`.

Os testes já estão no repositório: `tests/unit/desempenho-na-hora.spec.ts` (NH-1 a NH-5), com linhas de mentira.

## Goal
A aba Desempenho mostra a última resposta na hora, a primeira já está pronta quando o dono chega, e as outras telas não esperam por ela.

## Mensagens esperadas na base (medidas em 23/12, no `painel-v1` sem a rota, que os testes não carregam)
- Typecheck: um erro, `desempenho-na-hora.spec.ts(36,128): error TS2554: Expected 2-3 arguments, but got 4.`
- `vitest`: 5 de 5 falham. NH-1 `expected '' to be 'um'`; NH-2 `expected "vi.fn()" to be called 1 times, but got 0 times`; NH-3 `expected [] to deeply equal [ '/api/desempenho?periodo=mes' ]`; NH-4 `expected [ [ '/api/quadro' ] ] to deeply equal [ …(2) ]`; NH-5 também falha.

## Bordas
- entrada: outra rota, e o mesmo endereço por outro host (NH-1 e NH-3, eval_1)
- legado: as outras telas esperam como antes (NH-1 e `tests/unit/prontas.spec.ts`, eval_1)
- colisao: a aba e outra tela pedidas durante a conta de ligar (NH-4, eval_1)
- tempo: 5 s para começar, 1 s de espera das outras, 10 min de idade (NH-1 e NH-3, eval_1)
- falha: a linha da aba cai na conta de ligar (NH-5, eval_1)
- real: o `runtime()` de verdade, com banco em disco e Workers de mentira (NH-3 a NH-5, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, o teste novo (tem de existir) e a fila que já existia
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/desempenho-na-hora.spec.ts && npx vitest run tests/unit/prontas.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a guardada sai na hora só na aba, ao ligar pede uma vez, linha própria e falha sem queda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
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

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
