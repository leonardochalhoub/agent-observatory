---
id: T-20261222-r1-periodos
title: "Os períodos novos no calendário e nas rotas"
titulo: "Os períodos novos no calendário e nas rotas"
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
  - src/lib/period.ts
  - src/lib/anterior.ts
  - src/server/camadas-tempo.ts
  - src/app/api/agentes/route.ts
  - src/app/api/finops/route.ts
  - src/app/api/finops/tarefas/route.ts
  - src/app/api/provenance/route.ts
  - src/app/api/tokenomics/camadas/route.ts
  - src/app/api/traces/route.ts
  - tests/unit/periodos-nove.spec.ts
  - tests/unit/periodos-nove-rotas.spec.ts
creates_paths: []
source_note: "tarefa 327, folha A: períodos"
created: 2026-12-26T00:00:00Z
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
signed_off: true
evidence_refs: []

tests:
  paths:
    - tests/unit/periodos-nove.spec.ts
    - tests/unit/periodos-nove-rotas.spec.ts
signed_off_by: supervisor:Caio
signed_off_at: 2026-12-26T04:31:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ce442579979434fbbb7e47067bb28231aaf0fab460c6d03518dd80c3b20a696b
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T04:40:52Z
accepted_tier: 1
accepted_attempt_id: c35f5e6f-be1d-4130-8cce-56e0f6c14e24
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ce442579979434fbbb7e47067bb28231aaf0fab460c6d03518dd80c3b20a696b
acceptance_record_digest: sha256:15ce364d06e6557f3899684cc3dec164abb0dacb659f8156143976a2228f64d8
---

# Os períodos novos no calendário e nas rotas

## Pedido do dono
Revisão 1, itens 6, 7 e 15: "últimas 24 horas, hoje, ontem, semana, mês, 6 meses, 12 meses, geral e um filtro personalizado. Os botões atuais são grandes e feios." e "Colocar na mesma linha de todas as factories, com os filtros [...] As abas precisam compartilhar o mesmo filtro. Conferir também Traces e FinOps."

## Behavior
- **B-1** — `periodRange("24h")` são as 24 h que acabam no fim do minuto de agora, por hora (no mesmo minuto a janela não muda) [pedido: "últimas 24 horas"]
- **B-2** — `periodRange("ontem")` é o dia civil anterior de São Paulo, por hora [pedido: "ontem"]
- **B-3** — `periodRange("12meses")` é o mês atual e os 11 anteriores, por semana [pedido: "12 meses"]
- **B-4** — `periodRange("geral")` vai de 01/01/2020 ao fim de hoje, por semana [pedido: "geral"]
- **B-5** — `trechoAnterior`: 24h compara com as 24 h antes, ontem com anteontem, 12 meses com os 12 anteriores; geral devolve trecho vazio [pedido: "últimas 24 horas, hoje, ontem"]
- **B-6** — `/api/agentes`, `/api/finops`, `/api/finops/tarefas`, `/api/provenance`, `/api/tokenomics/camadas` e `/api/traces` aceitam as quatro chaves; chave que não existe segue 400 [pedido: "As abas precisam compartilhar o mesmo filtro. Conferir também Traces e FinOps."]
- **B-7** — A série no tempo sai por hora em 24h e ontem, como em hoje; em 24h a janela começa no meio de uma hora, e a hora de agora também tem balde (25) [pedido: "últimas 24 horas, hoje, ontem"]

## Context
Primeira parte da tarefa 327: calendário e as seis rotas com lista própria. Nada muda na tela: os botões vêm na folha seguinte (`PERIODOS` não muda aqui; as rotas que o usam passam a aceitar junto com os botões). A conta dos números não muda; só há janelas novas.

## Goal
O calendário e as rotas sabem as quatro janelas que faltam.

## Onde mexer
1. `src/lib/period.ts`: `PeriodKey` e `periodRange` ganham `24h`, `ontem`, `12meses` e `geral`. Exporte daqui uma lista única das chaves de calendário mais `intervalo` e use-a nas seis rotas, no lugar da lista de cada uma.
2. `src/lib/anterior.ts`: rótulos "as 24 horas anteriores", "anteontem" e "os 12 meses anteriores". Em 24h e ontem o anterior não sai de `periodRange(chave, inicio - 1)`: ontem usa `periodRange("dia", inicio - 1)`; 24h é `[inicio - 24 h, inicio)`.
3. `src/server/camadas-tempo.ts`: `porHora` também em 24h e ontem. Os baldes por hora começam na hora cheia de `de`: hoje o passo parte de `de` e perderia a hora de agora em 24h.
4. As seis rotas em `src/app/api`: só a lista de períodos aceitos.

## Bordas
- entrada: chave desconhecida segue 400 nas rotas e `RangeError` no calendário (tests/unit/periodos-nove-rotas.spec.ts, eval_1)
- legado: hoje, semana, mês, 6 meses e intervalo não mudam (tests/unit/anterior.spec.ts, eval_1)
- colisao: "dia" continua sendo Hoje; "24h" é outra chave (tests/unit/periodos-nove.spec.ts, eval_1)
- tempo: virada do ano em ontem; mesmo minuto em 24h; horário de São Paulo, qualquer TZ da máquina (tests/unit/periodos-nove.spec.ts, eval_1)
- falha: n/a — função pura e validação de entrada
- real: n/a — sem serviço externo

## Success Criteria

```bash
# eval_1: as janelas novas, o trecho anterior e as rotas (tipos e unidade)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/periodos-nove.spec.ts && test -f tests/unit/periodos-nove-rotas.spec.ts && npm run typecheck 2>&1 | tail -20 && npx vitest run tests/unit/periodos-nove.spec.ts tests/unit/periodos-nove-rotas.spec.ts tests/unit/period.spec.ts tests/unit/anterior.spec.ts tests/unit/periodo-rotas.spec.ts tests/unit/finops-periodo-rota.spec.ts tests/unit/camadas-fundo.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as janelas novas, o trecho anterior e as rotas (tipos e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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

## Rollback Plan

Reverter o commit da folha; não há dado nem banco envolvido.

## Papéis
- supervisor: Caio | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar o teste para passar
- mudar `PERIODOS` ou uma conta que já existe

## Do-Not-Touch
- `cvg/`
- `src/components/`
- `src/server/metrics.ts`

## Open Questions
(none)
