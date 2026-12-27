---
id: T-20261222-operacoes-respiro
title: "Alinhar o título de Últimas operações"
titulo: "Alinhar o título de Últimas operações"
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
  - src/components/operacoes.css
  - tests/e2e/finops-topo.spec.ts
creates_paths: []
source_note: "F18a operacoes-respiro"
created: 2026-12-26T19:44:31Z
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
accepted_at: 2026-12-26T20:15:02Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/finops-topo.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-26T19:51:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8126ffc3aa0bd99be26652168e700d775b98727084d3eb47e90a7693b9e872ad
accepted_tier: 1
accepted_attempt_id: c18b4a7f-a824-420e-8d39-6bcf52866f0d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8126ffc3aa0bd99be26652168e700d775b98727084d3eb47e90a7693b9e872ad
acceptance_record_digest: sha256:0d5ffbbe1910a23c2e1f14372322d17f62550cf1cdb86a423527161e37123c21
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
> o que a mudança altera (altura, número, texto, cor, clique)

## Context
Conferência da primeira entrega do painel. A prova direcionada registra uma falha na base da conferência.

## Goal
Os comportamentos abaixo passam nas provas direcionadas, com o resultado verificável na prévia.

## Behavior
- **B-1** — O cabeçalho de Últimas operações mantém o topo do título a no máximo 18 px da borda do cartão, com exportação, controles e contraste preservados. [pedido: "o que a mudança altera (altura, número, texto, cor, clique)"]

## Evidência e causa
No SHA `a3f6f356`, o teste existente `tests/e2e/finops-topo.spec.ts` falha a 1248 px: `h2.top - card.top = 19.203125 px`, limite 18. A fileira `.operacoes-cab` alinha no centro o título e a ação Baixar CSV. O botão mais alto desloca o título para baixo. A borda de 1 px mais padding de 16 px deixa 1 px de folga até o teto de 18 px. Corrigir o alinhamento do cabeçalho de Últimas operações e preservar área de toque, sem mexer nos filtros ou na margem do rodapé da lista.

## Contrato
Em 1248×790 escuro e 984×662 claro, o título dentro de `finops-operacoes` começa a no máximo 18 px do topo do card. Em 390×800 mantém o mesmo limite; os controles continuam com alvo mínimo de 44 px, não há rolagem horizontal, a hierarquia do topo não muda e axe segue sem violações.

## Provas existentes
`npm run typecheck` e `npx vitest run tests/unit/finops-topo.spec.ts` se o arquivo existir; a prova principal é o e2e existente, sem criar um teste redundante. O guard deve aceitar que o e2e atual falha antes da correção e passa depois.

## Bordas
- entrada: cena sintética antiga, assinatura [976,98], desconhecida [24,2,1], `ignoredLines: 3`; sem dados externos. (eval_2)
- legado: não muda contrato de custo, formas de cobrança, filtros nem paginação; preserva `TO-1` a `TO-6`. (eval_2)
- colisao: largura 984 pode quebrar filtros em mais de uma linha; não aplicar correção com largura fixa que cause sobreposição. (eval_2)
- tempo: sem relógio nem espera nova; usar as três janelas já existentes. (eval_2)
- falha: axe, alvos e overflow horizontal existentes continuam obrigatórios; nenhuma mudança na cena de API. (eval_2)
- real: demonstrar na prévia com o painel local (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return
  npx vitest run --maxWorkers=2 tests/unit/finops-leve.spec.ts 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-topo.spec.ts -g 'TO-7:' --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos e regressão de unidade
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: Prova direcionada de navegador
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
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

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
