---
id: T-20261222-listas-frases-c2
title: "Frases das listas como no anexo, letra por letra"
titulo: "Frases das listas letra por letra"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/i18n/listas.json
  - src/components/Runs.tsx
creates_paths: []
source_note: "F18a listas-frases"
created: 2026-12-24T11:22:16Z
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
accepted_at: 2026-12-24T12:29:40Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-24T12:15:07Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6657e286e6610429cfec2fa91e828a238fa7f84ce87d6b7849116c16fb764903
accepted_tier: 1
accepted_attempt_id: 928fb67a-3513-42b3-a933-fef4dd5b8726
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6657e286e6610429cfec2fa91e828a238fa7f84ce87d6b7849116c16fb764903
acceptance_record_digest: sha256:435a64005a7c93749ff137bf9ab0ca18834175f2cb16895aee6b3de5c6cca9b8
---
Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# Frases de listas-em-tres seguem o anexo A letra por letra, e "Só com WORKERS"

## Pedido do dono
"tradução é para todo o resto" (22/12/2026 21:11, chat do Professor). "sempre SUPERVISOR maiúsculo, assim como WORKER" (23/12/2026 16:10, chat do Professor).

Motivo: a tabela `src/i18n/listas.json` entregue na folha `listas-em-tres` (já no `origin/painel-v1`) não segue o anexo A da folha letra por letra. Medido contra o anexo: 19 chaves com espanhol ou inglês reescrito, "Só com WORKERS" trocado por "Só com workers" e 2 chaves do anexo ausentes ("{x} de {n} tarefa desta factory" e "{x} de {n} tarefas desta factory").

## Ciclo anterior

- causa: teste recusava duas chaves que o código precisa
- correcao: duas chaves liberadas por nome no teste
- skill: especialista-telas

## Goal
`src/i18n/listas.json` tem, para cada chave do anexo A da folha, o espanhol e o inglês do anexo, sem reescrita, e a tela de Execuções mostra "Só com WORKERS" em português.

## Behavior
- **B-1** — Cada chave do anexo A (menos "{n} tarefa", que já está em `desempenho.json` com a mesma tradução) existe em `src/i18n/listas.json` com o espanhol e o inglês do anexo, letra por letra; onde o código nomeia o lugar de outro jeito (`{n} de {total}`, título de grupo com " · {repo} · {dia}"), a comparação é do texto equivalente [pedido: "tradução é para todo o resto"]
- **B-2** — A caixa de Execuções diz "Só com WORKERS" em português (chave "Só com WORKERS", com espanhol "Solo con WORKERS" e inglês "With WORKERS only"), e a chave "Só com workers" sai da tabela [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]

## Context
Anexo A da folha, lido como está (59 chaves). Diferenças medidas contra `listas.json` de `origin/painel-v1`: 
- espanhol e inglês reescritos em: "Estado", "Todos los estados", "Por situación" (pede "Por estado"), "Limpiar filtros", "Na fila", "tiempo no medido", "coste no calculado…", "Ninguna tarea de esta factory…", "Todas ({n})", "{n} ejecución/ejecuciones desta tarefa" (inglês "for this task"), "dos conversaciones…" (inglês "may have called it"), "empezó… / started before…", "Ninguna ejecución para esta tarea.", "Ninguna ejecución de esta factory todavía.", "Ninguna ejecución registrada.";
- chaves ausentes: "{x} de {n} tarefa desta factory" e "{x} de {n} tarefas desta factory";
- "Só com workers" no lugar de "Só com WORKERS".
A comparação é feita pelo teste `tests/unit/listas-frases.spec.ts`, com o bloco do anexo copiado por script. Ele já está vermelho na base: 21 casos em 60.

Testes antigos: nenhum cita o espanhol ou o inglês das chaves que mudam (grep em `tests/`). "Só com workers" aparece só em `getByLabel` e `filter({ hasText })`, que são sem diferença de maiúsculas no Playwright: nada a mudar. `draft2/testes.patch` sai vazio por isso.

## Onde mexer (arquivo e função)
1. **`src/i18n/listas.json`**: refazer as entradas que divergem do anexo (lista acima), acrescentar as duas chaves "desta factory" que faltam, trocar "Só com workers" por "Só com WORKERS". Nenhuma chave nova além do anexo.
2. **`src/components/Runs.tsx`**: o rótulo do filtro passa a `t("Só com WORKERS")` (hoje o texto é "Só com workers").

## Textos
O anexo A, letra por letra. Nenhuma frase montada por pedaço.

## Rótulos
- Só com workers
- Só com WORKERS
- Nenhuma execução registrada.
- Todas as tarefas

## Bordas
- entrada: as 58 chaves do anexo A, com o espanhol e o inglês de cada uma (tests/unit/listas-frases.spec.ts)
- legado: n/a — tabela estática, sem execução antiga
- colisao: "{n} tarefa" existe em desempenho.json com a mesma tradução; a tabela não aceita repetida, fica fora do teste (tests/unit/listas-frases.spec.ts)
- tempo: n/a — tabela estática, sem horário
- falha: n/a — sem caminho de erro: a tabela não é lida em tempo de execução além do `t`
- real: n/a — a tela com essas chaves é conferida em tests/e2e/listas-idioma.spec.ts (LI-1 a LI-4)

## Success Criteria

```bash
# eval_1: tipos e unidade (tabela contra o anexo, idioma e a varredura de src)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/listas-frases.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a tela de verdade, com o build feito; só a caixa de Execuções e as frases da lista
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/listas-idioma.spec.ts tests/e2e/exec-lista.spec.ts -g "LI-|lista: nome" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tabela contra o anexo A (listas-frases), idioma (ID-1, ID-4) e a varredura de src (static)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "caixa de Execuções em português com Só com WORKERS, e as frases das listas nos três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
eval_1
eval_2
```

## Papéis
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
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
