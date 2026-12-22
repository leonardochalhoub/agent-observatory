---
id: T-20261222-traces-barra-filtros
title: "Traces: a barra de filtros volta para o lugar dela"
titulo: "Traces: barra de filtros"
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
  - src/components/TraceDetalhe.tsx
  - src/app/globals.css
creates_paths:
  - tests/e2e/trace-barra-filtros.spec.ts
source_note: "F18a traces-barra-filtros"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T20:17:29Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/trace-barra-filtros.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T19:29:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:52912e5f4f0a917675c24bc58d4eafbbd8465d78ed808a29799bdecf0e37a00d
accepted_tier: 1
accepted_attempt_id: 1396ed14-ee4c-4cb5-a98f-bf8eb5fb7ab7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:52912e5f4f0a917675c24bc58d4eafbbd8465d78ed808a29799bdecf0e37a00d
acceptance_record_digest: sha256:f4b1450a16f3e431beab030a7a2cc9ecfb94eaa7464d3cb0d047b983480e1c37
---
Papel: worker Fio | especialista-telas; leia a definição dela e atue como tal.

# Traces: a barra de filtros volta para o lugar dela

## Pedido do dono
"a barra com Tipo, Só com erro e Buscar aparece em y = -7, por cima do menu do site, com uma faixa azul atrás" (coordenador, 22/12 16:15, prévia a 1248, 1440 e 1867). A PR 258 pôs os filtros num `<div className="span-barra">`; essa classe já era a barra azul de duração de cada linha, com posição absoluta. A folha pedida: "um nome próprio para o contêiner dos filtros, nos dois arquivos". Testes pedidos: "o topo da barra de filtros fica abaixo da base do menu do site"; "as barras de duração das linhas continuam iguais"; "os de `trace-primeira-tela.spec.ts` passam sem mudança".

## Behavior
- **B-1** — O contêiner dos filtros (`Tipo`, `Só com erro`, `Buscar`) ganha um nome próprio, `trace-filtros-barra`, em `src/components/TraceDetalhe.tsx` (o `<div className="span-barra">` que envolve `.traces-filtros`) e nas três regras de `src/app/globals.css` que hoje usam `.span-barra` com `.traces-filtros` ou `.span-regua` (linhas 583 a 585). `.span-barra` fica só com a barra de duração das linhas [pedido: "um nome próprio para o contêiner dos filtros, nos dois arquivos"]
- **B-2** — A barra de filtros fica no fluxo, abaixo do menu do site, sem fundo e sem posição absoluta, e cada controle (Tipo, Só com erro, Buscar e cada aba do menu) recebe o clique [pedido: "o topo da barra de filtros fica abaixo da base do menu do site"]
- **B-3** — As barras de duração das linhas não mudam: absolutas, 8 px, com cor [pedido: "as barras de duração das linhas continuam iguais"]
- **B-4** — Com a barra de volta ao fluxo, os testes de `tests/e2e/trace-primeira-tela.spec.ts` passam sem mudança (TPT-1: primeira linha de span com topo em até 260 px a 1248×790 e em até 300 px a 984×662 e a 1440×900). Medido numa cópia descartável só com a troca de nome (B-1): a barra fica com 118 px de altura a 1248 (a régua `.span-regua` aperta a 0 px ao lado dos filtros e empilha os rótulos), a primeira linha cai a 352 px e TPT-1 falha nos 3 tamanhos. Ocultando a régua (mesma regra visual que já vale entre 600 e 1099 px) e deixando os filtros numa linha, a barra fica com 50 px e a linha a 284 px (1248) e 314 px (984): faltam cerca de 24 px e 14 px, que vêm de compactar o espaço vertical do cabeçalho do trace (`trace-cabecalho`, 145 px) ou da barra, sem tirar nenhum dado dele [pedido: "os de `trace-primeira-tela.spec.ts` passam sem mudança"]

## Onde mexer (arquivo e função)
- `src/components/TraceDetalhe.tsx`: o `<div className="span-barra">` do bloco dos filtros (perto da linha 653), no componente que monta `corpo`
- `src/app/globals.css`: as regras `.span-barra` das linhas 583 a 585 (`display`, `flex`, `.span-regua` oculta) e, para B-4, as margens e alturas de `.trace-cabecalho`, `.trace-faixa` e `.traces-filtros` (só nas páginas de trace)
- Não mexer em `.span-barra` das linhas 560 a 570 (barra de duração) nem em `Traces.tsx` (a lista usa `.traces-filtros` com outro contêiner)

## Context
O teste novo já está no repositório: `tests/e2e/trace-barra-filtros.spec.ts` (TBF-1 nos 3 tamanhos, TBF-2 guarda a barra de duração). Não edite testes. Na base, TBF-1 falha com `Expected: >= 48 / Received: 2` (topo da barra a 2 px, menu até 48 px).

## Goal
A barra de filtros aparece abaixo do menu, sem faixa azul, nos 3 tamanhos, e TPT-1 continua verde.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/e2e/trace-barra-filtros.spec.ts` TBF-1 nos 3 tamanhos: `expect(received).toBeGreaterThanOrEqual(expected)`, `Expected: >= 48`, `Received: 2`. TBF-2 passa (guarda).

## Bordas
- entrada: trace sem spans ou com o filtro vazio não muda (tests/e2e/trace-primeira-tela.spec.ts, eval_1)
- legado: barra de duração e as outras telas com `.traces-filtros` ficam como estão (TBF-2 e tests/e2e/trace-primeira-tela.spec.ts, eval_1)
- colisao: n/a — nome novo de classe, única no projeto (`grep trace-filtros-barra` só devolve os dois arquivos)
- tempo: n/a — só CSS e nome de classe
- falha: n/a — sem I/O
- real: n/a — o supervisor abre a prévia real a 1248×790 depois do merge e olha o screenshot

## Success Criteria

```bash
# eval_1: build e os e2e do trace (a folha cria TBF e guarda TPT)
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/trace-barra-filtros.spec.ts && npm run typecheck && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-barra-filtros.spec.ts tests/e2e/trace-primeira-tela.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "barra de filtros abaixo do menu e a primeira tela do trace intacta (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 25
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
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
