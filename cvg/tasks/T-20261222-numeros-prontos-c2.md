---
id: T-20261222-numeros-prontos-c2
title: "Abas abrem com os números prontos, mesmo depois de atualizar"
titulo: "Abas abrem com os números prontos"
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
  - src/server/prontas.ts
  - src/server/runtime.ts
  - src/components/Finops.tsx
creates_paths: []
source_note: "F18a numeros-prontos"
created: 2026-12-24T03:56:27Z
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
accepted_at: 2026-12-24T04:45:44Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Iara
signed_off_at: 2026-12-24T04:10:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b5f82426d0a1e2f1fca498307a39a5510ef29efddcfb77f586fbad6b50648026
accepted_tier: 1
accepted_attempt_id: f7ee76d1-a434-4cc7-990d-bd7bd6004dec
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b5f82426d0a1e2f1fca498307a39a5510ef29efddcfb77f586fbad6b50648026
acceptance_record_digest: sha256:f90efc49774f0005b24926ac8088a331fbf194a48fd72643fe32c21c9658a3df
---
Papel: worker Davi | especialista-dados-ts; leia a definição dela e atue como tal.

# Abas abrem com os números prontos, mesmo depois de atualizar

## Pedido do dono
"acontece bastante isso no site, já te pedi para resolver" (o aviso de dados que não carregam). Medido em 24/12: depois de ligar, a primeira conta de cada aba leva de 4 a 14 s (as seis juntas, 43 s); com a resposta guardada, 1 s ou menos. O servidor só calcula quando alguém pede, e a resposta guardada vale 10 min.

O que muda: ao ligar, o servidor calcula a resposta padrão de cada aba pesada, uma por vez, nesta ordem. Depois refaz cada uma antes de ela passar de 10 min, também sem ninguém usando o painel; quem abre uma aba continua passando na frente. A chave não leva o host: a conta feita ao ligar serve a quem abre. O FinOps espera 30 s e, se a primeira carga falhar, tenta de novo sozinho, como as outras abas. Falhou uma das contas ao ligar: as outras seguem, e o próximo pedido calcula.

## Behavior
- **B-1** — Ao ligar, o servidor calcula a resposta padrão das abas, uma por vez: `/api/dashboard?periodo=semana`, `/api/quadro?periodo=semana`, `/api/finops?period=mes`, `/api/runs?limit=50`, `/api/factories?periodo=mes`, `/api/desempenho?periodo=mes` [pedido: "uma por vez, nesta ordem"]
- **B-2** — Cada uma é refeita a cada 8 min, antes de passar de 10, também sem ninguém usando; nunca duas contas do aquecimento ao mesmo tempo [pedido: "antes de ela passar de 10 min"]
- **B-3** — Quem abre uma aba sem resposta guardada passa na frente das voltas que faltam [pedido: "quem abre uma aba continua passando na frente"]
- **B-4** — A chave da resposta guardada não leva o host [pedido: "a conta feita ao ligar serve a quem abre"]
- **B-5** — Uma conta que falha não para as outras; a falha não é guardada e o próximo pedido calcula [pedido: "as outras seguem"]
- **B-6** — O FinOps espera até 30 s e, se a carga falhar, mostra o erro com o botão como hoje e tenta de novo sozinho 2 s depois, até dar certo [pedido: "O FinOps espera 30 s"]

## Onde mexer
- `src/server/prontas.ts`: `criaProntas` ganha `atualiza(url): Promise<Pronta>`, que força uma conta nova no fim da fila (rejeita se a linha cai); `pede` não muda. Exporte `REFAZ_MS = 8 * 60_000`. `aquece(itens: { fila: Prontas; url: string }[])` substitui a versão antiga: espera `AQUECE_MS`, chama `atualiza` de cada item em ordem, esperando cada um; depois, em laço serial, refaz o item cujo começo de conta vence primeiro; o que falhou tenta de novo em 1 min. Todos os temporizadores com `unref`. `PADRAO` sai se ficar sem uso.
- `src/server/runtime.ts`: a lista das seis fica ali (desempenho na fila `naHora`, as outras em `prontas`), com a chave `BASE + caminho + busca`; `reply()` passa a usar essa chave para todas as rotas. Nenhuma rota em `src/app/api` muda.
- `src/components/Finops.tsx`: `TIMEOUT_MS = 30_000`; na falha da carga, nova tentativa em 2 s (como `RETRY_MS` de `data.ts`), cancelada na limpeza do efeito; cada tentativa com o seu `AbortController` e limite.

## Context
Os testes já estão no repositório: `tests/unit/prontas-aquece.spec.ts` (AQ-1 a AQ-5), `tests/integration/respostas-prontas.spec.ts` (novos RI-6 e RI-7) e `tests/e2e/finops-espera.spec.ts` (FE-1). Não mexa neles. Fora desta folha: deixar as contas mais rápidas, mudar o que a tela mostra, `db.ts`, `ingest.ts`, `config/prices.json`.

## Ciclo anterior

- causa: NH-3 a NH-5 pediam que só o Desempenho fosse calculado ao ligar, a regra antiga; o código do c1 estava certo
- correcao: teste ajustado para as seis contas ao ligar; o worker não mexe em teste
- skill: factory-licoes

## Goal
Depois de ligar, ou de horas sem uso, o dono abre qualquer aba e vê os números, sem o aviso de erro.

## Mensagens esperadas na base (medidas em 24/12)
- AQ-1 a AQ-5: `TypeError: prontas.pede is not a function`, porque `aquece` recebe uma fila só.
- FE-1: a primeira carga cortada vira erro sem nova tentativa; `finops-total` não aparece.
- RI-6 e RI-7 passam na base com o banco de teste (300 sessões): são guarda, não vermelho.

## Rótulos
- nenhum rótulo muda.

## Bordas
- entrada: o mesmo caminho por outro host (tests/integration/respostas-prontas.spec.ts)
- legado: as respostas prontas de hoje seguem sem mudança (tests/unit/prontas.spec.ts)
- colisao: as duas filas nunca calculam juntas nas voltas (tests/unit/prontas-aquece.spec.ts)
- tempo: 8 e 10 min com relógio falso, e resposta do FinOps com 12 s (tests/unit/prontas-aquece.spec.ts e tests/e2e/finops-espera.spec.ts)
- falha: conta que cai ao ligar e carga do FinOps cortada (tests/unit/prontas-aquece.spec.ts e tests/e2e/finops-espera.spec.ts)
- real: n/a — tempo das seis e uso do processador são medidos na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/prontas-aquece.spec.ts && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/prontas-aquece.spec.ts tests/unit/prontas.spec.ts tests/unit/desempenho-na-hora.spec.ts --maxWorkers=2
}
# eval_2: integração e um caso de tela no servidor compilado
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock sh -c 'npx vitest run tests/integration/respostas-prontas.spec.ts && npx playwright test tests/e2e/finops-espera.spec.ts'; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, aquecimento e voltas (AQ-1 a AQ-5) e respostas prontas sem regressão"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "servidor compilado: as seis abas em até 2 s, mesma chave por host, e o FinOps tenta de novo e aguenta 12 s"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4, B-6]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Iara | agentspec:architect:genai-architect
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
