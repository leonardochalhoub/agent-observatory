---
id: T-20261222-agentes-medidas
title: "Um só quantil: a conta de percentil fica num lugar só"
titulo: "Um só quantil, sem cópias"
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
  - src/lib/medidas.ts
  - src/server/contas-tarefas.ts
  - src/lib/relatorios.ts
  - tests/unit/medidas.spec.ts
  - tests/unit/contas-tarefas.spec.ts
creates_paths: []
source_note: "F18a agentes-medidas"
created: 2026-12-25T05:54:09Z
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
accepted_at: 2026-12-25T06:03:44Z
evidence_refs: []

tests:
  paths:
    - tests/unit/contas-tarefas.spec.ts
    - tests/unit/medidas.spec.ts
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T05:59:11Z
signed_off_sig: hmac-sha256-v3:705d1b9b:29a7060e44a8f72be3a0f8a309874c9afd04fcde03c9766d10db11b0014e7dbb
accepted_tier: 1
accepted_attempt_id: 85d9f0f1-09ee-48e5-bae2-dc6ffd57765f
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:29a7060e44a8f72be3a0f8a309874c9afd04fcde03c9766d10db11b0014e7dbb
acceptance_record_digest: sha256:ca398444441e0831ca4eccdd7061d3992fa8804cc8552789dd929902443f45d2
---
Papel: worker Ada | especialista-dados-ts; leia a definição dela e atue como tal.

# Um só quantil: src/lib/medidas.ts, sem cópia (308, parte 1a)

## Pedido do dono
"porém o p90 e o p99 são muito importantes também" (regra do dono, 24/12, 19h30, sobre os números de todas as apresentações). Da mesma regra, para o código: "as cópias saem" (COMUM_PAINEL, seção Números). Esta folha é a metade A da parte 1 da tarefa 308. A metade B (`agentes-conta`) usa `medidas()`, que já existe, e não espera esta folha.

## Behavior
- **B-1** — `quantil(ordenados, p)` mora em `src/lib/medidas.ts`, exportado, com a conta de hoje: posição `(n − 1) × p`, interpolada entre os dois vizinhos. Com `p` de 0,5, 0,9 e 0,99 e os números 1 a 100, dá 50,5; 90,1 e 99,01 (MD-5) [pedido: "porém o p90 e o p99 são muito importantes também"]
- **B-2** — `src/server/contas-tarefas.ts` não define mais `quantil`: importa de `src/lib/medidas.ts`. `resumoDaMedida` e o tipo `Medida` seguem com os mesmos números e as mesmas exportações (CT-1 e CT-2; `src/components/TempoECusto.tsx` importa o tipo) [pedido: "as cópias saem"]
- **B-3** — `src/lib/relatorios.ts`: `noveEmDez` deixa de ter a sua própria interpolação; usa `quantil` de `./medidas`, arredonda ao milissegundo como antes e segue `null` com menos de dez valores [pedido: "as cópias saem"]
- **B-4** — `medidas(valores)` segue igual: vazio é `null`; com menos de dez casos `p90` e `p99` são `null`, e a mediana e o maior continuam (MD-1 a MD-4) [pedido: "porém o p90 e o p99 são muito importantes também"]

## Context
- Hoje a conta está em duas cópias: `quantil` em `src/server/contas-tarefas.ts` (`(ordenados.length - 1) * p`) e `noveEmDez` em `src/lib/relatorios.ts` (`(o.length - 1) * 0.9`, com `Math.round`). `src/lib/medidas.ts` importa `quantil` do servidor: a biblioteca de `src/lib` não deve depender de `src/server`.
- `tests/fixtures/agile-relatorios/contas.mjs` é a referência independente dos relatórios (um oráculo de teste): fica como está. Não é cópia de produto.
- MD-6 é a guarda: o padrão `.length - 1) *` só pode aparecer em `src/lib/medidas.ts`.

## Goal
Um só lugar para o quantil, e nenhum número que já está no ar muda.

## Mensagens esperadas na base (`origin/painel-v1` de hoje, com os testes desta folha)
- CT-1: `TypeError: quantil is not a function` (o import novo, de `src/lib/medidas.ts`, ainda não exporta a função).
- MD-5: `TypeError: quantil is not a function`.
- MD-6: `AssertionError: expected [ 'lib/relatorios.ts', …(1) ] to deeply equal []` (duas cópias: `relatorios.ts` e `server/contas-tarefas.ts`).
- Verdes na base, e não podem quebrar: MD-1 a MD-4, CT-2 e `tests/unit/relatorios.spec.ts`.

## Rótulos
Sem tela: nenhum texto novo, nenhuma chave em `src/i18n`.

## Bordas
- entrada: lista vazia e um só número (MD-4, eval_1)
- legado: `resumoDaMedida` e `noveEmDez` com os mesmos números de antes (CT-2 e `tests/unit/relatorios.spec.ts`, eval_1)
- colisao: n/a — funções puras, sem escrita e sem fila
- tempo: n/a — nenhuma destas contas usa relógio
- falha: n/a — a folha não muda o que acontece quando não há dado; `quantil` com `p` fora de 0 a 1 não é pedido
- real: n/a — funções puras; a conta com números reais é conferida na parte 1b (tests/unit/agentes-conta.spec.ts, AG-8)

## Onde mexer (arquivo e função)
1. `src/lib/medidas.ts`: exportar `quantil(ordenados: number[], p: number): number`, com o corpo de hoje (movido de `contas-tarefas.ts`); `medidas()` passa a usar a função local; sem `import` de `src/server`.
2. `src/server/contas-tarefas.ts`: sai a definição de `quantil`; entra `import { quantil } from "../lib/medidas";`. `resumoDaMedida`, `Medida`, `Trecho`, `duracaoUnida`, `trechosDe` e `papeisDasArvores` ficam como estão.
3. `src/lib/relatorios.ts`: `noveEmDez(v)` vira: `null` com menos de dez; senão `Math.round(quantil([...v].sort((a, b) => a - b), 0.9))`. Importa `quantil` de `./medidas`.

## Armadilhas
- Não arredonde dentro de `quantil`: o arredondamento a milissegundo é só de `noveEmDez`. Arredondar na função muda os números do FinOps.
- `src/lib/medidas.ts` não pode importar nada de `src/server`.
- Os testes desta folha já estão comitados: não os edite. O laço não mexe em `tests/`.

## Success Criteria

```bash
# eval_1: tipos e unidade (medidas, contas de tarefas e relatórios); até 2 min no total (80 s de tipos e 40 s de unidade)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/medidas.spec.ts tests/unit/contas-tarefas.spec.ts tests/unit/relatorios.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "quantil só em src/lib/medidas.ts; contas de tarefas e relatórios com os mesmos números; tipos e unidade"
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
- `src/server/metrics.ts`, `src/server/pricing.ts`, `src/server/db.ts`, `src/server/tarefas.ts`, `src/server/factories.ts` e `src/server/runtime.ts`
- `src/app/api/finops/route.ts`, e tudo em `src/app/api/agentes/` (é da parte 1b)
- `src/components/TempoECusto.tsx`; tudo em `src/components/` e `src/i18n/` (esta folha não tem tela)
- `tests/fixtures/agile-relatorios/contas.mjs`
- `config/prices.json`

## Papéis
- supervisor: Yolanda | agentspec:architect:genai-architect
- worker: Ada | especialista-dados-ts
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
