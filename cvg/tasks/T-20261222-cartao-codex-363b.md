---
id: T-20261222-cartao-codex-363b
title: "Cartão Codex com título curto"
titulo: "Cartão de worker Codex"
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
  - src/server/metrics.ts
  - src/server/derive.ts
  - src/components/Graph.tsx
  - src/components/AgentCard.tsx
  - src/app/globals.css
  - tests/unit/supervisor-codex-nascimento.spec.ts
  - tests/e2e/cartao-codex-363.spec.ts
creates_paths: []
source_note: "F18a cartao-codex-363b"
created: 2026-12-27T00:01:16Z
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
accepted_at: 2026-12-27T03:28:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/supervisor-codex-nascimento.spec.ts
    - tests/e2e/cartao-codex-363.spec.ts
signed_off: true
signed_off_by: supervisor:humpback
signed_off_at: 2026-12-27T03:24:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4336f67353766d577ad0ab46b3f598951cdea89032e0ee8c43f2e03207ae88d0
accepted_tier: 1
accepted_attempt_id: e3cf0041-256e-41e7-835d-af3fa8eed933
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4336f67353766d577ad0ab46b3f598951cdea89032e0ee8c43f2e03207ae88d0
acceptance_record_digest: sha256:a3b8bf1aa1a7e4832188d419d191cf95b2421d8721a6be045af1df3fefefa456
---
Papel: worker Caio | especialista-telas.

## Goal

Corrigir e cobrir por regressão sintética a identidade, o título curto, a altura e a exportação do cartão de worker Codex.

## Context

A base já cobre a ingestão unitária, mas o teste E2E anterior fabricava o nó interceptando a API e não atravessava ingestão, renderização nem download. O escopo do produto para a correção posterior é `derive` → `runTree` em `src/server/metrics.ts` → `Graph`/`AgentCard`; esta folha corrige essa cadeia nos arquivos de produto declarados.

## Pedido do dono

[pedido: "compare nome, especialista, título, altura Claude e fluxo real de download/imagem."] O cartão do worker Codex deve mostrar a identidade e o título curto do despacho encontrado a partir do `--dispatch-id` do pedido. A cadeia de ingestão é fixture JSONL Codex → `derive` (papel e vínculo do worker) → `runTree` em `src/server/metrics.ts` (dados do nó e título) → `Graph`/`AgentCard` (apresentação); o teste não injeta resposta de API. Preserve o nome declarado e a especialidade ao resolver o título pelo despacho. Use o padrão visual do cartão Claude e compartilhe a apresentação com a exportação.

## Behavior

- **B-1** [pedido: "compare nome, especialista, título"] — com supervisor e worker Codex sintéticos ingeridos e `meta.orca` contendo o título ligado ao dispatch id do preâmbulo, o nó/cartão do worker apresenta `Luna`, `python-developer` e `Cartão Codex`. O dado vem do fluxo real de ingestão e associação de dispatch, sem interceptar API. Verificado por `eval_2`, caso `C363-1`.
- **B-2** [pedido: "altura Claude"] — abertos na mesma viewport, os cartões WORKER folha Codex e Claude com os mesmos campos de identidade e título têm exatamente a mesma altura em pixels. Nos cartões com título, use um controle de detalhes com o mesmo espaço reservado nos dois motores. Os avisos longos de precificação e temperatura devem ficar acessíveis por esse controle; modelo, esforço, especialista e custo continuam visíveis no cartão fechado. Preserve a altura exata no teste e os cartões sem título e com descendentes. A altura medida com o primeiro patch foi 508,265625 px para Codex e 430,6875 px para Claude; trate texto e agrupamento dos campos, sem usar essas alturas como dimensões fixas. Preserve o PNG e seus três campos. Verificado por `eval_2`, caso `C363-1`.
- **B-3** [pedido: "fluxo real de download/imagem"] — o clique no controle de baixar produz download PNG válido e a imagem/SVG exportada contém nome, especialista e título do worker Codex. Verificado por `eval_2`, caso `C363-1`.

## Bordas

- entrada: fixture Codex JSONL com prefixo Orca e `--dispatch-id`; metadado Orca sintético ingerido pelo executável stub (`eval_2`, `C363-1`)
- legado: cartão Claude folha em `tree-main` com a mesma identidade e título sintéticos serve de referência de altura (`eval_2`, `C363-1`)
- colisao: dispatch id do pedido precisa corresponder ao `ref` no item Orca; título diferente não pode ser escolhido (`eval_2`, `C363-1`)
- tempo: worker Codex em andamento precisa estar visível após ingestão inicial (`eval_2`, `C363-1`)
- falha: erro de exportação não conta como download bem-sucedido (`eval_2`, `C363-1`)
- real: n/a — a fonte conectada real não é usada; o caso é isolado com fixture sintética (`eval_2`, `C363-1`)

## Success Criteria

A referência Claude pode ser normalizada no teste; a árvore Codex é ingerida sem substituição. A regressão unitária `supervisor-codex-nascimento.spec.ts` passa após a correção. O navegador comprova as três bordas comportamentais pelo fluxo sintético ingerido e pelo download real gerado pela aplicação.

```bash
eval_1() {
  timeout 120 nice -n 10 npx vitest run tests/unit/supervisor-codex-nascimento.spec.ts --maxWorkers=2
}
eval_2() { npm run build && export PATH="$HOME/.local/state/obs-f18a/bin:$PATH" LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao-codex-363.spec.ts -g 'C363-1'; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: A cobertura unitária da ingestão de worker Codex e despacho segue verde.
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 30
  - id: eval_2
    description: A tela mostra identidade e título, compara altura Claude e exporta imagem real.
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 180

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce: [code, evidence]
  required_tools: [git, bash, node]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter os commits de teste e contrato desta folha; marcar a folha como estacionada com o motivo e preservar as evidências em `~/.local/state/obs-363b/evidence/`.

## Observability Hooks

(none)

## Anti-Patterns

- substituir a resposta de árvore para montar o nó Codex
- usar imagem construída à mão em vez do clique e download real

## Open Questions

(none)

## Papéis
- supervisor: humpback | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, config e testes

## Open Questions
(none)
