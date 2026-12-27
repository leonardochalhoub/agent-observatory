---
id: T-20261222-teste-simples-integracao-361
title: "Integra traduções e guias da aba Teste Simples"
titulo: "Reutiliza traduções e documenta a aba"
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
  - src/components/TesteSimples.tsx
  - src/i18n/teste-simples.json
  - src/lib/idioma.ts
  - README.md
  - README.es.md
  - README.pt-BR.md
  - CLAUDE.md
creates_paths: []
source_note: "Factory 361 v1 e complemento aprovado"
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
accepted_at: 2026-12-27T00:37:39Z
evidence_refs: []

tests:
  na: "testes existentes executados pelos evals e preservados"
signed_off: true
signed_off_by: supervisor:Forte
signed_off_at: 2026-12-27T00:22:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0d258292fcf63f7bcb54f73e275845764166c6059744b8e88f183a3d206f4ad2
accepted_tier: 1
accepted_attempt_id: c84f9725-7184-49d8-8233-b219ec086950
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:0d258292fcf63f7bcb54f73e275845764166c6059744b8e88f183a3d206f4ad2
acceptance_record_digest: sha256:61a4d2e9654f057b58dab3ff82de6d677bf380b7f0a0facd18e9583dca366955
---
Papel: worker Tela | especialista-telas.

## Pedido do dono
"reutilize as traduções que já existem e documente a aba nos READMEs e no CLAUDE.md, sem mexer nos testes nem no comportamento". Complemento autorizado da tarefa 361 após aceite da correção de timeout.

## Goal
Integrar a aba já aceite às tabelas de idioma e aos guias do painel.

## Context
A conferência da tarefa 361 encontrou traduções duplicadas e referências ausentes nos guias da aba recuperada. O BU-1 já inclui a aba nova na lista esperada, com autorização do coordenador.

## Behavior
- **B-1** — GIVEN a aba Teste Simples WHEN carrega os textos em português, espanhol ou inglês THEN reutiliza as traduções das chaves já existentes e registra em src/i18n/teste-simples.json só as chaves próprias da tela, sem duplicar nem sobrescrever outras tabelas. [pedido: "reutilize as traduções que já existem"]
- **B-2** — GIVEN os guias públicos e o guia do repositório WHEN alguém procura a aba Teste Simples THEN os três READMEs listam a aba na seção das telas no idioma de cada guia e CLAUDE.md cita src/app/teste-simples. [pedido: "documente a aba nos READMEs e no CLAUDE.md"]

## Guardrails
- Preserve todos os testes e a interação da aba. Aplique apenas as traduções existentes às chaves compartilhadas e documente a aba.
- Use a tabela TEXTOS compartilhada com o idioma atual da tela. Inclua nela as chaves exclusivas que continuarem na tabela da aba. Preserve chaves e pares de traduções nas outras tabelas.
- O último fechamento encontrou oito chaves duplicadas na tabela nova. As verificações de idioma e guias antigos devem passar intactas. Não relacione o texto da conversa ou dados de exemplos externos nos guias.
- Não altere menu, rota, histórico, adaptador Orca, registros, dependências ou configuração. Prova automática usa a pergunta sintética existente.

## Bordas
- entrada: chaves existentes e chaves próprias da aba (eval_1)
- legado: traduções e posição das abas existentes nos guias (eval_1)
- colisao: oito duplicidades deixam de sobrescrever as traduções existentes (eval_1)
- tempo: n/a — formatação sem alterar medidas
- falha: as verificações existentes denunciam chave duplicada e guia incompleto (eval_1)
- real: n/a — aceite da interface com executor sintético

## Success Criteria
```bash
eval_1() {
  ( set -o pipefail; { npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/conversa-na-tarefa.spec.ts tests/unit/docs.spec.ts tests/unit/bots-tela.spec.ts --maxWorkers=2; } 2>&1 | tail -40 )
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  ( set -o pipefail; npm run build 2>&1 | tail -40 )
  rc=$?
  git checkout -q -- next-env.d.ts
  [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; timeout 180 flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/teste-simples-desligado.spec.ts -g TSD-E1 2>&1 | tail -40 )
}
```

## Exit Check
```bash
eval_1 && eval_2
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: tipos e provas existentes de traduções e guias
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 110
  - id: eval_2
    description: navegação, pergunta e histórico após o ajuste de traduções
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
```

## Papéis
- supervisor: Mussel | agentspec:architect:genai-architect
- worker: Tela | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
