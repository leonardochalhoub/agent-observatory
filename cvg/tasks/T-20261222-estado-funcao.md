---
id: T-20261222-estado-funcao
title: "Estado verdadeiro: a função pura"
titulo: "Estado: função pura"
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
  - src/lib/estado.ts
creates_paths:
  - src/server/estado.ts
  - tests/unit/estado-verdadeiro.spec.ts
source_note: "F18a estado-funcao"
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
accepted_at: 2026-12-22T20:43:01Z
evidence_refs: []

tests:
  paths:
    - tests/unit/estado-verdadeiro.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T20:39:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1e8ef99f33f28880537467e321f600948343ef0de1737141c2c29058f2cab8b6
accepted_tier: 1
accepted_attempt_id: 77b128b8-06c0-44a9-a5be-5429f6118755
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1e8ef99f33f28880537467e321f600948343ef0de1737141c2c29058f2cab8b6
acceptance_record_digest: sha256:3b1e0fe7a007da9eaa28116ed495b8356d6160a2ab3ff345a3076424936f50cc
---
Papel: worker Fio | especialista-dados-ts; leia a definição dela e atue como tal.

# Estado verdadeiro de um agente: a função pura

## Pedido do dono
"cada status uma leitura visual clara" (22/12). "deve ter brilho de uma cor para ocioso, outro para em andamento, outro para finalizado com sucesso etc." O estado verdadeiro vem antes do brilho. Hoje "concluído" é só fim de turno e "em andamento" é só arquivo mexido há menos de 60 s: em 22/12 as caixas de 4095 e 4364 (supervisores trabalhando) apareciam como "ocioso". O estado precisa sair de uma função só.

## Behavior
- **B-1** — Nova função pura `calcularEstado(e: EntradaEstado): EstadoAgente` em `src/server/estado.ts` (arquivo novo, sem I/O, sem relógio próprio: o tempo vem em `e.agora`). O tipo `EstadoAgente`, os códigos e os textos já estão em `src/lib/estado.ts` (contrato fixo: não editar). [pedido: "cada status uma leitura visual clara"]
- **B-2** — `EntradaEstado` (exportada de `src/server/estado.ts`) tem exatamente: `agora:number; papel:string; nascido:boolean; respondeu:boolean; turnoAberto:boolean; ferramentaPendente:boolean; ultimaEscrita:number|null; podeContinuar:boolean; aceita:boolean|null; superada:boolean; despacho:"completed"|"failed"|"stopped"|"working"|null; resultadoPai:"ok"|"erro"|null; filhosAtivos:boolean; veredito:"aceito"|"refutado"|null; origem:string`. [pedido: "cada status uma leitura visual clara"]
- **B-3** — A primeira regra que servir, nesta ordem: (1) `veredito` (aceito → concluido, texto "Aceito"; refutado → falhou, texto "Refutado"); (2) falhou: `aceita===false`, `superada`, `despacho` failed ou stopped, `resultadoPai==="erro"` (cada um com `motivo` em português simples); (3) concluido: `aceita===true`, `despacho==="completed"` ou `resultadoPai==="ok"`; (4) esperando: `filhosAtivos` e (turno encerrado ou calado há mais de 60 s); (5) criado: `nascido` e não `respondeu`; (6) turno aberto: calado há mais de 30 min → sem-sinal, texto `Sem sinal há N min` (N inteiro, minutos; sem nenhuma escrita registrada, `ultimaEscrita` nulo, o texto é só `Sem sinal`), `motivo` "sem escrita há mais de 30 min"; senão andamento (ferramenta pendente não muda nada: um comando de 3 min sem escrever segue em andamento); (7) `podeContinuar` → ocioso; (8) senão sem-resultado, motivo "terminou, resultado não registrado: sucesso não confirmado". [pedido: "cada status uma leitura visual clara"]
- **B-4** — `prova`: nas regras com prova (1 a 6) é `e.origem`; ocioso e sem-resultado dizem que é dedução (texto começa com "dedução: "). [pedido: "cada status uma leitura visual clara"]
- **B-5** — Nenhum texto, motivo ou prova gerado pela função traz inglês nem código interno (working, completed, failed, stopped, idle, running, UPHELD, REFUTED). [pedido: "cada status uma leitura visual clara"]
- **B-6** — Fim de turno sozinho nunca dá concluído; tentativa que não passou nunca dá concluído, mesmo com despacho completed. [pedido: "cada status uma leitura visual clara"]

## Onde mexer (arquivo e função)
- `src/server/estado.ts` (novo): `export interface EntradaEstado`, `export function calcularEstado`. Importa `TEXTO_ESTADO`, `CodigoEstado` e `EstadoAgente` de `../lib/estado`.
- Nada mais. A ligação com a lista, a tarefa, o grafo e o trace é de outra folha.

## Context
O teste já está no repositório: `tests/unit/estado-verdadeiro.spec.ts` (18 casos, relógio fixo, fixtures sintéticas). Não edite testes.

## Goal
`npx vitest run tests/unit/estado-verdadeiro.spec.ts` passa e `npm run typecheck` fica limpo.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/estado-verdadeiro.spec.ts`: falha ao carregar, `Failed to resolve import "../../src/server/estado"` (o arquivo não existe); é o vermelho esperado de um arquivo novo.

## Bordas
- entrada: `ultimaEscrita` nulo conta como calado, sem número no texto (tests/unit/estado-verdadeiro.spec.ts, eval_1)
- legado: n/a — função nova, ainda sem uso
- colisao: n/a — função pura sobre uma entrada só, sem nomes
- tempo: relógio só por `e.agora` (estado-verdadeiro.spec.ts, eval_1)
- falha: n/a — função pura
- real: n/a — função sem uso ainda; as contagens com dado real vêm na folha que a liga

## Success Criteria

```bash
# eval_1: typecheck e a unidade da folha
eval_1() { cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/estado-verdadeiro.spec.ts && npm run typecheck && npx vitest run tests/unit/estado-verdadeiro.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "função pura do estado: uma fixture por estado e as regras que não falham (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
