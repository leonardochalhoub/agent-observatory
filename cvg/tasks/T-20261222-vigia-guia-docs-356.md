---
id: T-20261222-vigia-guia-docs-356
title: "Documentação da nova guia do Vigia"
titulo: "Documentação e menu da guia Vigia"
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
  - README.md
  - README.pt-BR.md
  - README.es.md
  - tests/unit/bots-tela.spec.ts
  - tests/unit/idioma.spec.ts
  - tests/unit/docs.spec.ts
creates_paths: []
source_note: "F18a vigia-guia-docs-356"
created: 2026-12-26T18:20:40Z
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
accepted_at: 2026-12-26T18:24:00Z
evidence_refs: []

tests:
  paths:
    - tests/unit/bots-tela.spec.ts
    - tests/unit/docs.spec.ts
    - tests/unit/idioma.spec.ts
signed_off: true
signed_off_by: supervisor:vigia-guia
signed_off_at: 2026-12-26T18:21:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:863b23c06528023eed1265ed22f53c8ff32b0cf3588fbcbd0f88ba3fda487875
accepted_tier: 1
accepted_attempt_id: 29d7b688-cf3c-424b-835c-60ffffefc526
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:863b23c06528023eed1265ed22f53c8ff32b0cf3588fbcbd0f88ba3fda487875
acceptance_record_digest: sha256:40569a97cb36e7a59639ed5437ffdbd9323e276c72dafe3d7ec3c0947ab42ffa
---
Papel: worker documentacao-vigia | especialista-telas.

## Pedido do dono
"adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"

## Behavior
- **B-1** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] A seção de telas dos três READMEs inclui a guia do Vigia, com a chave do menu traduzida e uma frase factual sobre período, ordens observadas, custos das chamadas e propostas. Mantenha a ordem das telas e os links e comandos existentes.

## Context
Continuação do fechamento da guia 356. A base local desta folha já contém a implementação aceita e os testes de produto sintéticos do menu, período e apresentação. O fechamento ampliado encontrou a expectativa textual incompleta de navegação e a seção de telas dos READMEs sem Vigia. A prova BU-1 foi atualizada antes da assinatura e E-DOC-ABAS exige a tela no idioma correspondente. Esta folha só acrescenta a linha/documentação nos três READMEs e preserva o código do produto. Use português Vigia, espanhol Vigía e a chave em inglês do catálogo. Nenhuma foto ou dado real.

## Goal
Fechar a guia já validada com a navegação e a documentação em sincronia.

## Bordas
- entrada: seções de telas nos três idiomas, com o título e a chave esperados (eval_1).
- legado: ordem de telas, paridade de comandos e referências existentes preservadas (eval_1).
- colisao: uma entrada de Vigia por README na posição correspondente (eval_1).
- tempo: n/a — documentação estática sem relógio.
- falha: a ausência de qualquer uma das três apresentações falha na prova de documentação (eval_1).
- real: n/a — a descrição usa apenas funcionalidades públicas, sem dados ou imagens.

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npx vitest run tests/unit/bots-tela.spec.ts tests/unit/docs.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Menu, documentação em três idiomas e catálogo de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 30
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
```

## Papéis
- supervisor: vigia-guia | agentspec:architect:genai-architect
- worker: documentacao-vigia | especialista-telas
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
