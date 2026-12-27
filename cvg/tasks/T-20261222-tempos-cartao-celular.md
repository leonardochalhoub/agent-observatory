---
id: T-20261222-tempos-cartao-celular
title: "Números grandes no cartão de três tempos"
titulo: "tempos-cartao-celular"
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
  - src/components/TempoDosAgentes.tsx
  - src/components/dashboard.css
  - src/i18n/tempos.json
  - tests/e2e/dashboard-tres-tempos.spec.ts
creates_paths: []
source_note: "F18a tempos-cartao-celular"
created: 2026-12-27T11:38:44Z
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
accepted_at: 2026-12-27T13:17:03Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/dashboard-tres-tempos.spec.ts
signed_off: true
signed_off_by: supervisor:Marina
signed_off_at: 2026-12-27T12:42:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1440e7b41e87753dd2f22d3727a1699e22c491433eae57bee9db09693260ac5a
accepted_tier: 1
accepted_attempt_id: cc019288-d1ed-4bd7-abc1-43c7b895833c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1440e7b41e87753dd2f22d3727a1699e22c491433eae57bee9db09693260ac5a
acceptance_record_digest: sha256:6dc0273b3a36ca9388593eb2078b25b8c8e40ea2c655e483204b424ca40c5616
---
Papel: worker Clara | especialista-telas.

# Números grandes no cartão de três tempos

## Pedido do dono
"Em 390 px, em português, espanhol e inglês, 1.060, 2.503 e 12.345 com h não podem quebrar, nem a palavra conversas, sem overflow lateral. Prove agentes + conversas = total exibido tanto global quanto filtrado; global sem vínculo é detalhe dentro de conversas, filtro deixa sem vínculo nomeado fora da soma. Desktop 1272 × 649, 82 px e página cabe. Use cena sintética com números prontos: agentes 1060 e conversas 11285 total 12345, das quais 2503 sem vínculo; na factory agentes 1060 e conversas vinculadas 8782 total 9842 e sem vínculo 2503 fora da soma. Use o formato de payload da base, com valores localizados."

## Goal
O cartão Tempo dos agentes acomoda números grandes em 390 px nos três idiomas sem quebra nem overflow lateral, e apresenta com clareza a soma global e filtrada, preservando o detalhe sem vínculo. No desktop, a grade mantém 82 px, amplia a coluna conversas e mantém o detalhe dentro dela com número e h juntos; a 390 px, usa duas colunas sem rolagem própria, mantendo o detalhe de factory como anotação fora da grade, arranjado no mesmo conjunto desktop.

## Context
A folha herda a implementação e os casos de `dashboard-tres-tempos.spec.ts`. A prova usa payload sintético no formato da base: no global, agentes 1060 e conversas 11285 totalizam 12345, com 2503 sem vínculo como detalhe; na factory, agentes 1060 e conversas vinculadas 8782 totalizam 9842, com sem vínculo fora dessa soma. O cartão já separa o tempo aberto, que também recebe 2503 h na cena. Desktop: coluna conversas ampliada, detalhe como filho direto dentro dela com número e h juntos, em faixa de 82 px. Celular: duas colunas sem rolagem própria; detalhe filtrado como anotação fora da grade, acomodado no conjunto desktop.

## Behavior
- **B-1** [pedido: "Em 390 px, em português, espanhol e inglês, 1.060, 2.503 e 12.345 com h não podem quebrar, nem a palavra conversas, sem overflow lateral."] Em 390 px PT/ES/EN, números e unidade h ficam em uma linha cada, palavra de conversas sem quebra, sem overflow lateral; a grade usa duas colunas e não tem rolagem própria. Prova TD-C2-1 e TD-4.
- **B-2** [pedido: "Prove agentes + conversas = total exibido tanto global quanto filtrado; global sem vínculo é detalhe dentro de conversas"] Global: agentes 1.060 + conversas 11.285 = total 12.345; sem vínculo 2.503 é detalhe descendente de conversas, não parcela adicional. Aberto é 2.503 h. Prova TD-C2-1.
- **B-3** [pedido: "filtro deixa sem vínculo nomeado fora da soma"] Em `?factory=fa-loja&periodo=semana`, agentes 1.060 + conversas vinculadas 8.782 = total 9.842; sem vínculo 2.503 está nomeado fora do grupo de parcelas como anotação, acomodada junto ao arranjo desktop. Prova TD-C2-1.
- **B-4** [pedido: "Desktop 1272 × 649, 82 px e página cabe."] Em 1272 × 649 a faixa tem 82 px e a página cabe em ambos eixos. Prova TD-C2-1. No desktop, use exatamente `minmax(0, 1.5fr) minmax(0, 2fr) repeat(2, minmax(0, 1fr))` em `grid-template-columns`. O detalhe sem vínculo usa `font-size: 12px`. O candidato reposto pelo SUPERVISOR passou os oito casos. O executor deve preservá-lo: não introduza wrapper para o detalhe ou para o rótulo da conversa, nem ajuste a geometria que já foi provada. Ao começar, confira git diff e valide a implementação reposta, sem redesenhar. A avaliação oficial do host fornece a prova de navegador quando o sandbox não alcança as fontes do build.

## Bordas
- entrada: 390 px em pt/es/en; leitura de horas, unidade e nomes via `Range.getClientRects` (eval_2).
- legado: manter TD-1 a TD-7 e casos anteriores; detalhe sem vínculo global é filho de conversas (eval_2).
- colisao: global detalhe sem vínculo dentro de conversas e fora do grupo de parcelas no filtro (eval_2).
- tempo: valores localizados 1060, 11285, 2503, 12345 e 8782/9842; desktop 1272 × 649 (eval_2).
- falha: a cena usa formato do payload da base, aberto separado em 2503 h (eval_2).
- real: dados sintéticos; nenhum dado real de usuário (eval_2).

## Success Criteria

```bash
eval_1() {
  npm run typecheck
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts --workers=1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "build e casos TD do cartão, com Playwright serializado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [tests]
  required_tools: [git, bash, node]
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
eval_2
```

## Papéis
- supervisor: Marina | agentspec:architect:genai-architect
- worker: Clara | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
