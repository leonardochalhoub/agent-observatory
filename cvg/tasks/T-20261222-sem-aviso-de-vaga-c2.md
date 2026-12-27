---
id: T-20261222-sem-aviso-de-vaga-c2
title: "Quadro sem aviso de vaga livre"
titulo: "Retirar aviso de vaga livre"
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
  - src/components/Quadro.tsx
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a sem-aviso-de-vaga"
created: 2026-12-27T00:44:26Z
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
accepted_at: 2026-12-27T01:34:26Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Codex-367
signed_off_at: 2026-12-27T01:18:23Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a2bb2bd036728fced0f8636d0efd4e796038db060f9fe71157c347c030efaea8
accepted_tier: 1
accepted_attempt_id: 0a404225-e6c6-46a4-aeb0-6f5b8862b04c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a2bb2bd036728fced0f8636d0efd4e796038db060f9fe71157c347c030efaea8
acceptance_record_digest: sha256:f8a80257ce29ab8909713e14d4619e9b1fb38d5c8091b5937e56b6fe58a1e670
---
Papel: worker Luana | especialista-telas.

## Context

O Quadro recebe o resumo e as vagas livres pela resposta existente. Esta folha remove apenas a linha visual de vaga livre e preserva o resumo e a fila.

## Pedido do dono

"essa linha não está legal, retire-a"

## Ciclo anterior

- causa: O primeiro ciclo chegou a 30 minutos após ajuste do contrato ao preflight e reinício da máquina às 22h, que interrompeu o primeiro laço.
- correcao: Partir do patch guardado do Quadro e remover de src/i18n/principal.json as chaves exclusivas do aviso, preservando as traduções do resumo e rodando FV-1 a FV-3.
- skill: especialista-telas

## Goal

Retirar o aviso de vaga livre do Quadro sem espaço residual, preservando o resumo de ocupação e a lógica da fila.

## Behavior

- **B-1** [pedido: "essa linha não está legal, retire-a"] Com vagas livres na resposta, em pt/es/en, não aparece nenhuma linha de vaga livre (A-1, FV-1 e FV-2; eval_2).
- **B-2** [pedido: "essa linha não está legal, retire-a"] Com 5 de 7 vagas ocupadas, o resumo continua visível com o texto correto em pt/es/en (A-1, FV-1 e FV-2; eval_2).
- **B-3** [pedido: "essa linha não está legal, retire-a"] A remoção da linha não deixa espaço residual e o cartão segue visível no fluxo do Quadro (A-1, FV-1 e FV-2; eval_2).
- **B-4** [pedido: "essa linha não está legal, retire-a"] A lógica de fila permanece inalterada: quando a capacidade libera, a próxima tarefa elegível pode iniciar; nenhum arquivo da fila muda (eval_1).

## Bordas

- entrada: duas vagas livres com resumo de 5/7 e resposta sem conta de vagas (FV-1, FV-3; eval_2).
- legado: sem dados de vagas, o Quadro continua sem painel de vagas (FV-3; eval_2).
- colisao: n/a — não há mudança em chave, ordenação ou identidade da fila.
- tempo: n/a — não há mudança em relógio ou temporização.
- falha: n/a — não há mudança em leitura ou gravação de dados.
- real: n/a — esta mudança visual usa apenas fixture sintética; fila é preservada sem alteração (eval_1).

## Success Criteria

```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck && npx vitest run tests/unit/fila-vagas.spec.ts --maxWorkers=2 || return 1
  python3 - <<'PY_CHECK'
import json
from pathlib import Path
catalogo = json.loads(Path("src/i18n/principal.json").read_text())
exclusivas = [
    "Vaga livre {quando}: {motivo}",
    "Vaga livre, sem a hora: {motivo}",
    "a fila está vazia",
    "falta memória na máquina",
    "a vaga está guardada para outro projeto",
    "a próxima da fila espera outra tarefa",
    "a fila está abrindo a próxima",
    "motivo não registrado pela fila",
    "passou de 1 minuto",
]
presentes = [chave for chave in exclusivas if chave in catalogo]
if presentes:
    print("FALHA: chaves exclusivas do aviso ainda estão em src/i18n/principal.json:")
    for chave in presentes:
        print(f"  - {chave}")
    raise SystemExit(1)
print("OK: as duas frases de Vaga livre e todos os motivos exclusivos foram removidos do catálogo.")
PY_CHECK
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="/home/leochalhoub/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git restore -- next-env.d.ts
  export LD_LIBRARY_PATH="/home/leochalhoub/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fila-vagas.spec.ts -g FV-
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e unidade da fila preservada"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "A-1 e FV-2: ausência do aviso e resumo nos três idiomas e larguras estreitas; FV-3 legado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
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
eval_2
```

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar a lógica da fila
- alterar arquivos fora dos dois arquivos de produto e do teste declarado

## Open Questions
(none)

## Papéis
- supervisor: Codex-367 | agentspec:architect:genai-architect
- worker: Luana | especialista-telas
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
