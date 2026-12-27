---
id: T-20261227-pagina-pergunta-420c
title: "link Ver resposta no mapa e contraste do texto de exemplo"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/PercursoPergunta.tsx
  - src/components/TesteSimples.tsx
  - src/components/teste-simples.css
  - src/components/fluxo.css
  - src/i18n/teste-simples.json
creates_paths:
  - tests/unit/teste-simples-link.spec.ts
source_note: "tarefa 420: nota 8,5 da Designer"
created: 2026-12-27T17:56:24Z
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
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T17:57:21Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T18:01:26Z
evidence_refs: []

titulo: "Ir do mapa direto para a resposta e clarear o texto de exemplo"
tests:
  paths:
    - tests/unit/teste-simples-link.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:6a9e2a642d42398b447f22841d4b9f3c5c41d77daf030acd7cb51ad19d61adcf
accepted_tier: 1
accepted_attempt_id: 0674fa67-187e-4da3-a816-e125428cc0ab
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6a9e2a642d42398b447f22841d4b9f3c5c41d77daf030acd7cb51ad19d61adcf
acceptance_record_digest: sha256:1bba1d38e83596b5def7ada34073b94229b9917316ec9f452d98fc0bda3659ba
---
Papel: worker Lia | frontend-developer.

## Pedido do dono
"continua feião" (27/12). A Designer deu 8,5 e pediu: um link sublinhado "Ver resposta" junto ao horário, que role a página e leve o foco à resposta daquele teste, e o contraste do texto de exemplo.

## Behavior
- **B-1** — Em `PercursoPergunta.tsx`, quando há resposta registrada, o `data-testid="percurso-resposta"` passa a ser um `<span>` com o MESMO texto de hoje ("Resposta registrada · HH:MM:SS", nada a mais dentro dele) e, ao lado dele no mesmo `<p>`, um `<a className="percurso-ver" data-testid="percurso-ver-resposta" href={`#resposta-${registro.id}`}>` com o texto `t("Ver resposta")`. No clique: `preventDefault`, pegar `document.getElementById(`resposta-${registro.id}`)`, `scrollIntoView({ block: "center" })` e `focus({ preventScroll: true })`. Sem resposta registrada, não há link. [pedido: "leve o foco à resposta daquele teste"]
- **B-2** — Em `TesteSimples.tsx`, o bloco `.pergunte-resposta` de cada cartão ganha `id={`resposta-${registro.id}`}` e `tabIndex={-1}`. CSS: em `teste-simples.css`, `.pergunte-resposta:focus { outline: 2px solid var(--accent); outline-offset: 2px; }`; em `fluxo.css`, `.percurso-pergunta .percurso-ver{margin-left:8px;text-decoration:underline}`. [pedido: "link sublinhado"]
- **B-3** — Em `teste-simples.css`: `.pergunte-form textarea::placeholder { color: var(--color-muted); opacity: 1; }`. [pedido: "o contraste do texto de exemplo"]

## Context
Chave nova em `src/i18n/teste-simples.json`: `"Ver resposta": ["Ver respuesta", "View answer"]` (antes confira se já existe em outro JSON de `src/i18n`; se existir, não repita). Escreva `tests/unit/teste-simples-link.spec.ts` (vitest, sem JSX: `createElement`; `renderToStaticMarkup` de `react-dom/server`): `PercursoPergunta` com registro concluído (dados inventados, `tempos.respostaMs` numérico) tem `href="#resposta-<id>"` e "Ver resposta"; com `respostaMs: null` não tem o link. Não rode Playwright nem `npm run build`; não mude mais nada.

## Goal
Do topo do mapa o dono chega à resposta com um clique; o texto de exemplo se lê.

## Bordas
- entrada: tests/unit/teste-simples-link.spec.ts — sem resposta, sem link
- legado: n/a — o texto de percurso-resposta não muda
- colisao: eval_1 — chave de idioma sem repetição
- tempo: n/a — a hora não muda
- falha: n/a — sem o alvo na tela o clique não faz nada
- real: n/a — clique e prints conferidos uma vez no fim

## Success Criteria

```bash
# eval_1: peças, tipos, componente e idioma
eval_1() {
  test -f tests/unit/teste-simples-link.spec.ts && grep -q '::placeholder' src/components/teste-simples.css && grep -q 'tabIndex={-1}' src/components/TesteSimples.tsx && npm run typecheck && npx vitest run tests/unit/teste-simples-link.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, componente e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 10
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

## Rollback Plan

Reverter o commit.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Lia | frontend-developer
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- mudar o texto de percurso-resposta

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
