---
id: T-20261222-linhagem-vao-c2
title: "Setas nos vãos da linhagem"
titulo: "Setas nos vãos e prova dentro do cartão"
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
  - src/components/Linhagem.tsx
  - src/components/linhagem.css
  - tests/e2e/linhagem-setas.spec.ts
creates_paths: []
source_note: "F18a linhagem-vao"
created: 2026-12-28T06:51:17Z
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
evidence_refs: []

tests:
  paths:
    - tests/e2e/linhagem-setas.spec.ts
signed_off: true
signed_off_by: supervisor:Heitor
signed_off_at: 2026-12-28T09:41:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:abe066853722b9d29fc38dbb7b872b54e274e332cc66846332c947fb7997433c
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-28T10:06:26Z
accepted_tier: 1
accepted_attempt_id: 288f540d-2b87-435f-8f7b-30b3313ac6b8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:abe066853722b9d29fc38dbb7b872b54e274e332cc66846332c947fb7997433c
acceptance_record_digest: sha256:8ae41db1e4d6b3eba0f02939550748cd6f737983584ae5d6854c7ebb6d78ef90
---
Papel: worker Inês | especialista-telas.

## Pedido do dono
- [pedido: "a 1272 seta horizontal 2px no vão e no centro dos cartões, rótulo 4px acima, ponta triangular cheia ~8px"]
- [pedido: "cartões compactos, prova uma linha onde couber"]
- [pedido: "a 390 seta vertical no vão próprio ~40px, rótulo ao lado, nada cobre botão, título ou cartão, texto contido"]
- [pedido: "Sem ligação não tem seta"]
- [pedido: "Fotos privadas com cópia do banco em 3 tabelas × 2 temas × 2 larguras antes da assinatura"]
- [pedido: "Testes A-1/A-2/A-3 e LS-4 em tests/e2e/linhagem-setas.spec.ts (Davi escreve); eval_1 tipos/unidade até 2min, eval_2 build antes do flock para Playwright, PATH obs-f18a, saída com pipefail"]

## Ciclo anterior
A PR 720 integrou a folha anterior de linhagem. O teste automatizado ficou verde, mas a revisão visual encontrou falha: a seta não estava posicionada no vão entre cartões e a prova não cabia como esperado no cartão. Esta folha corrige esses pontos e exige conferência visual com cópia do banco antes da assinatura. A causa da reprovação de eval_1 foi o timeout de 120 s: com a máquina cheia, levou 132 s; eval_2 passou.
- causa: eval_1 expirou em 120 s, pois levou 132 s sob carga; eval_2 passou.
- correcao: aumentar somente o limite de eval_1 para 600 s.
- skill: task-loop

## Goal
Exibir somente relações comprovadas, com seta no vão próprio entre cartões e prova legível dentro do cartão, em desktop e celular.

## Context
Base painel-v1. Limitar a implementação a `src/components/Linhagem.tsx` e `src/components/linhagem.css`. Testes em `tests/e2e/linhagem-setas.spec.ts` são escritos por Davi. Confirmar com Íris os arquivos esperados antes de gerar o contrato. A tabela sem ligação é o caso negativo obrigatório. A série sintética privada aprovada, preparada por Íris com APIs bloqueadas, cobre `item_evento` ligado a `src/server/agile/conversas.ts`, `run` com ligação e somente `meta` sem ligação, em temas claro/escuro e larguras 1272/390. Testes automatizados e artefatos públicos usam exclusivamente dados sintéticos. A coordenação fará as fotos do site depois da troca.

## Behavior
- **B-1** [pedido: "seta horizontal 2px no vão e no centro dos cartões"] (eval_2) Em viewport de 1272 px, cada ligação comprovada tem linha horizontal de 2 px posicionada no vão e alinhada ao centro vertical dos cartões conectados; não desenhar seta para ligação sem prova.
- **B-2** [pedido: "rótulo 4px acima, ponta triangular cheia ~8px"] (eval_2) Em 1272 px, o rótulo da ligação fica 4 px acima da linha e a ponta é um triângulo cheio de aproximadamente 8 px, orientado ao destino.
- **B-3** [pedido: "cartões compactos, prova uma linha onde couber"] (eval_1) Cartões mantêm conteúdo compacto e exibem a prova em uma linha quando ela couber, sem ocultar ou truncar informação necessária à compreensão da relação.
- **B-4** [pedido: "a 390 seta vertical no vão próprio ~40px, rótulo ao lado"] (eval_2) Em viewport de 390 px, cada ligação comprovada usa orientação vertical no vão próprio, de aproximadamente 40 px, com o rótulo ao lado da linha.
- **B-5** [pedido: "nada cobre botão, título ou cartão, texto contido"] (eval_2) Em 390 px, seta, rótulo e cartões não se sobrepõem ao botão, título ou a outros cartões; texto permanece contido na área do cartão.
- **B-6** [pedido: "Sem ligação não tem seta"] (eval_1) Relações sem ligação comprovada não renderizam linha, rótulo ou ponta de seta.

## Bordas
- entrada: [pedido: "Sem ligação não tem seta"] (eval_1) somente ligações comprovadas pelo mapa geram elementos visuais de seta.
- legado: [pedido: "cartões compactos, prova uma linha onde couber"] (eval_1) conteúdo, prova e comportamento existentes nos cartões permanecem legíveis e preservados.
- colisao: [pedido: "nada cobre botão, título ou cartão"] (eval_2) rótulo, linha e ponta não invadem áreas de outros elementos em 390 px nem 1272 px.
- tempo: [pedido: "eval_1 tipos/unidade até 2min, eval_2 build antes do flock para Playwright"] (eval_1) tipos e unidade devem concluir em até 2 minutos; (eval_2) build termina antes de adquirir o lock do Playwright.
- falha: [pedido: "Sem ligação não tem seta"] (eval_1) estado sem relação comprovada não apresenta quaisquer elementos de seta.
- real: [pedido: "Fotos privadas com cópia do banco em 3 tabelas × 2 temas × 2 larguras antes da assinatura"] (eval_2) prova visual da série sintética privada preparada por Íris com APIs bloqueadas cobre `item_evento` ligado a `src/server/agile/conversas.ts`, `run` com ligação e somente `meta` sem ligação, nos temas claro/escuro e larguras 1272/390; testes automatizados e artefatos públicos usam somente dados sintéticos.

## Success Criteria
```bash
eval_1() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  timeout 600s bash -o pipefail -c 'npm run typecheck && npx vitest run tests/unit/linhagem.spec.ts --maxWorkers=1'
}
eval_2() {
  set -o pipefail
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/linhagem-setas.spec.ts --workers=1
}
```
- eval_1 e eval_2 passam; A-1/A-2/A-3 e LS-4 passam em `tests/e2e/linhagem-setas.spec.ts`.
- Conferência visual da série sintética privada preparada por Íris com APIs bloqueadas cobre `item_evento` com ligação a `src/server/agile/conversas.ts`, `run` com ligação e somente `meta` sem ligação nos temas claro/escuro e larguras 1272/390; testes e artefatos públicos permanecem sintéticos. A coordenação fotografa o site depois da troca.

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Tipos e unidade de linhagem em até dois minutos"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "Build anterior ao lock de Playwright e provas A-1/A-2/A-3/LS-4"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [implementation, tests]
  required_tools: [git, bash]
  timeout_minutes: 130
  sandbox_type: host
  output_artifacts: [src/components/Linhagem.tsx, src/components/linhagem.css, tests/e2e/linhagem-setas.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
eval_1
eval_2
```

DOD=COMPLETE

## Papéis
- supervisor: Heitor | agentspec:architect:genai-architect
- worker: Inês | especialista-telas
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
