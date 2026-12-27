---
id: T-20261222-traces-encaixe-07
title: "Encaixe de Traces em 984 px"
titulo: "Mantém a tabela e os filtros no recorte aprovado"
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
  - src/app/globals.css
  - tests/e2e/traces-cabe.spec.ts
  - tests/e2e/traces-estatisticas.spec.ts
creates_paths: []
source_note: "F18a traces-encaixe-07"
created: 2026-12-27T07:29:12Z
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
accepted_at: 2026-12-27T08:07:49Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-cabe.spec.ts
    - tests/e2e/traces-estatisticas.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T07:41:02Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9e25921037360edc64fadce25d6ef7762bc4d5a3e5a8182efa9d0e8a4c82c53b
accepted_tier: 1
accepted_attempt_id: c8847392-9666-4fa7-998a-e691b1e6b0be
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9e25921037360edc64fadce25d6ef7762bc4d5a3e5a8182efa9d0e8a4c82c53b
acceptance_record_digest: sha256:9e9b5cc04ac44602d1f4879409c06bd39ea6575ef0cc4b63597e8b36ddac7c1c
---
Papel: worker Nina | especialista-telas.

## Pedido do dono
> conserte os defeitos de tela confirmados no corte da versão 0.7

## Context
TCB-2 reproduz a primeira linha de Traces em y391,094 contra teto y366 em 984×662. A faixa de 93 px tem o período aprovado. O bloco de estatísticas mantém duas linhas e está em y201–274,594. A tabela a 1248 mede y236,891 e já atende ao teto de 262 px. O CSV e o contador estão juntos da busca, e a prova confirma as medidas horizontais sem mudança. A amostra isolada em 901–984 px preservou as três colunas e recuperou 28 px de espaçamento vertical: .trace-recorte { margin-bottom: 2px; } .trace-stats { gap: 4px 8px; } .trace-stat { padding-block: 2px; } .traces-filtros { margin-block: 2px; }. A tabela passa a começar em y363,094.

Caso 6 de Traces clicava fora da janela a 390 px. O alvo começava em y765,391 e o ponto na borda inferior excedia os 800 px. Colocar o rótulo no viewport antes de medir manteve a prova de clique na borda, a marca e o tamanho de 44 px nos dois recortes. A prova temporária passou nos dois testes, registrada em prova-traces-cabe-amostra.log.

## Goal
Manter a primeira linha da tabela visível no limite aprovado e preservar o clique no rótulo.

## Behavior
- **B-1** — TCB-2 preserva y≤262 em 1248×790 e y≤366 em 984×662. Busca e contador continuam na mesma linha e nas posições aprovadas. [pedido: "conserte os defeitos de tela confirmados"]
- **B-2** — Somente a geometria vertical de Traces entre 901 e 984 px pode mudar. Preservar estatísticas, pílula, período, exportação, contraste, tipografia e todos os alvos. [pedido: "conserte os defeitos de tela confirmados"]
- **B-3** — Caso 6 de Traces rola até o rótulo antes de medir. Preservar clique manual na borda, desenho e estado do checkbox nos dois recortes. [pedido: "conserte os defeitos de tela confirmados"]

## Bordas
- entrada: fixture sintética de Traces populada. (eval_2)
- legado: seis estatísticas a 1440 e duas colunas a 390. (eval_2)
- colisao: busca e contador alinhados, preservando o controle CSV. (eval_2)
- tempo: medir após a resposta da lista e posição do rótulo após rolagem. (eval_2)
- falha: nenhuma tolerância de altura ou interação é relaxada. (eval_2)
- real: medir no Chromium nos recortes do contrato. (eval_2)

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-cabe.spec.ts tests/e2e/traces-estatisticas.spec.ts -g "TCB-[26]:|TE-[456]:" --workers=1 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Altura da tabela, interação e guardas das estatísticas
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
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
eval_1 && eval_2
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
