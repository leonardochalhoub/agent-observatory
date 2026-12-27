---
id: T-20261222-agenda-altura-07-c2
title: "Altura de Agenda"
titulo: "Preserva o conteúdo e a altura da tela"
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
  - src/components/agenda.css
  - tests/e2e/agenda.spec.ts
creates_paths: []
source_note: "F18a agenda-altura-07-c2"
created: 2026-12-27T07:06:36Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/agenda.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Lia | especialista-telas.

## Pedido do dono
> a Agenda não deve fazer a página rolar no recorte AG-13; preserve o contrato das outras larguras.

## Context
Corte `4c646d08`; asserção recuperada em `tests/e2e/agenda.spec.ts:307`; evidência em `~/.local/state/obs-279/prova-triagem-corte-browser.log` e contexto recuperado. A triagem mede 46 px de excesso em 984×662. O recorte de 1272×649 integra a mesma asserção e deve continuar aceito.

## Ciclo anterior

- causa: reduzir apenas o corpo causou recorte dos marcadores extremos e sobreposição entre Daily e Planning.
- correcao: preservar o piso de 148 px e ajustar apenas o espaçamento e a régua dessa grade, com prova verde.
- skill: especialista-telas

A amostra em 984×662 mede a faixa em 93 px, o corpo da grade em 186 px e o rodapé termina em y708 (46 px de excesso). Amostra verde em AG-11/12/13 em ambos os recortes: na mídia de 901–1150 px, .agenda { --corpo: clamp(148px, calc(100dvh - 514px), 444px); row-gap: 6px; } e .agenda .horas { line-height: 10px; }. A régua com 16 px de linha sobrepõe os dois rótulos extremos na grade menor. Os 148 px mantêm a caixa de Daily de 16 px antes de Planning.

## Goal
Eliminar a rolagem vertical do documento em 984×662 por ajuste restrito à geometria da Agenda, mantendo o calendário utilizável e preservando as demais larguras.

## Behavior
- **B-1** — Em 984×662, com a Agenda carregada e visível, o documento não tem rolagem vertical. [pedido: "a Agenda não deve fazer a página rolar no recorte AG-13"]
- **B-2** — Em 1272×649, AG-13 continua sem rolagem e preserva geometria e comportamento atuais. [pedido: "a Agenda não deve fazer a página rolar no recorte AG-13"]
- **B-3** — Na faixa 901–1150 px, o ajuste restringe-se à altura, espaçamento e entrelinhas da régua da grade em `.agenda`; mantém visíveis calendário, cabeçalho, legenda, notas e controles. Não assumir que subtrair 46 px do corpo resolve: medir a altura efetiva e a posição/fim da grade, pois corpo, piso do `clamp` e grade contribuem de forma dispersa para a altura total. [pedido: "a Agenda não deve fazer a página rolar no recorte AG-13"]
- **B-4** — Acima de 900 px permanece a grade desktop; até 900 px permanece a lista e os alvos de toque de pelo menos 44 px. [pedido: "a Agenda não deve fazer a página rolar no recorte AG-13"]
- **B-5** — O ajuste não muda outras larguras nem regras de telas irmãs. CSS global só pode ser dependência se a prova demonstrar isso; a hipótese de trabalho e o único toque autorizado são `src/components/agenda.css`. [pedido: "a Agenda não deve fazer a página rolar no recorte AG-13"]

## Bordas
- entrada: tela carregada com os dados de agenda usados pelo teste AG-13; medir 984×662 e 1272×649. (eval_2)
- legado: registrar corpo/piso do clamp e altura real da grade antes/depois em 984×662; confirmar calendário e conteúdo inferior visíveis, sem adotar 46 px como valor de redução. (eval_2)
- colisao: manter grade acima de 900 px; manter lista e alvos de toque ≥44 px até 900 px. (eval_2, guardas imediatos)
- tempo: não alterar resultado nem geometria aceita a 1272×649 e fora da faixa 901–1150 px. (eval_2)
- falha: único arquivo de produto autorizado é `src/components/agenda.css`; nenhuma regra global ou seletor compartilhado novo. (eval_2)
- real: tipos e guardas imediatos do componente/estilo da Agenda permanecem verdes. (eval_1, eval_2)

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
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agenda.spec.ts -g "AG-(5|11|12|13|14) " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: AG-13 nos dois recortes e guardas e2e imediatas da Agenda
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 480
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
- worker: Lia | especialista-telas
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

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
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
