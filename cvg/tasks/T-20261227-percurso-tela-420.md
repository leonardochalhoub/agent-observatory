---
id: T-20261227-percurso-tela-420
title: "mostrar a pergunta do Teste Simples andando no mapa da Factory"
titulo: "Mostrar a pergunta do Teste Simples andando no mapa da Factory"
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
  - src/components/TesteSimples.tsx
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
  - src/i18n/principal.json
  - tests/fixtures/idioma/principal.arquivos
creates_paths:
  - src/lib/percurso.ts
  - src/components/PercursoPergunta.tsx
  - tests/unit/percurso.spec.ts
  - tests/e2e/teste-simples-percurso.spec.ts
source_note: "tarefa 420, requisito R-19, amostra do Designer de 27/12/2026; os testes são escritos antes do bind e não mudam no laço"
created: 2026-12-27T15:30:00Z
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
evidence_refs: []
tests:
  paths:
    - tests/unit/percurso.spec.ts
    - tests/e2e/teste-simples-percurso.spec.ts
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-27T15:32:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4e04cb9cbb6a7321468dc8bf07ab270271c5733c7ebd3aefa4146e6082aaf4c3
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T15:58:51Z
accepted_tier: 1
accepted_attempt_id: 2b9fc09e-c99d-4015-909c-e28552a6442a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4e04cb9cbb6a7321468dc8bf07ab270271c5733c7ebd3aefa4146e6082aaf4c3
acceptance_record_digest: sha256:b543447ce136564d0942cf325798306e1c3dc1a4dddbc60cf1e57ab95cc67b3c
---
Papel: worker Rui | frontend-developer.

## Pedido do dono
"Teste Simples DEVE mostrar o mapa da Factory com a pergunta andando etapa por etapa, pelos registros reais, e a escolha entre ver tudo ou só o teste."
"Terminar rápido: corte o que não for isso."

## Behavior
- **B-1** — `src/lib/percurso.ts` (puro) exporta `percursoDe(registro)` → `{ etapa, marco, hora }[]`: sempre `pedido` (etapa `pedido`, `em`), depois só os tempos numéricos: `supervisorMs` → `plano`, `primeiroWorkerMs` → `implementa`, `respostaMs` → `release`; `hora` = ISO de `em` mais o tempo. [pedido: "pelos registros reais"]
- **B-2** — GIVEN a tela `/teste-simples` THEN há uma seção `data-testid="percurso"` com o título "Percurso da pergunta", a escolha `percurso-modo-teste` ("Só este teste", ligada por padrão, `aria-pressed`) e `percurso-modo-tudo` ("Tudo"), o texto da pergunta e `percurso-ultimo` = "Último registro · {etapa} · HH:MM:SS" (America/Sao_Paulo); sem registro, "Aguardando registro". [pedido: "a escolha entre ver tudo ou só o teste"]
- **B-3** — GIVEN um registro THEN o mapa (o mesmo de `Fluxo`, com a propriedade nova `percurso`) marca cada etapa provada com `data-percurso="passou"` e ✓, a última com `data-percurso="aqui"` e "Pergunta aqui", e um balão "?" (`percurso-balao`, `data-etapa`) que anda até ela com transição CSS; sem transição com `prefers-reduced-motion` ou quando falta um marco anterior (lacuna, texto "sem registro" na etapa pulada). Clicar numa etapa provada mostra a hora dela em `fluxo-lista`. Em "Só este teste" não há `fluxo-numero`; em "Tudo" os números das outras tarefas aparecem. Trocar o modo não muda a posição. [pedido: "mostrar o mapa da Factory com a pergunta andando etapa por etapa"]
- **B-4** — GIVEN uma pergunta em andamento (enviada agora ou a mais recente do histórico) THEN a tela relê `GET /api/teste-simples` a cada 2 s e o percurso anda; ao terminar, para de reler. [pedido: "andando etapa por etapa"]
- **B-5** — GIVEN 390 px de largura THEN o mapa do percurso fica em pé (etapas em coluna, sem as linhas SVG), sem rolagem lateral. Fora do percurso (tela Factories) o mapa não muda. [pedido: "mostrar o mapa da Factory"]

## Context
`src/components/Fluxo.tsx` desenha o mapa (`FICHAS`, `LINHAS`, botões `fluxo-etapa-<id>`) e busca `/api/factories/fluxo`. Receba a propriedade opcional `percurso?: { passos: PassoDaPergunta[]; soTeste: boolean }`; sem ela nada muda. Com ela: sem o botão "Recolher fluxo" e sem ler o `localStorage`. O balão é um `span` absoluto no palco com `left`/`top` da ficha atual (`horizontal((x0+x1)/2)`, `y`) e `transition: left .8s, top .8s`. `PercursoPergunta.tsx` monta o título, a escolha, a pergunta, o último registro e `<Fluxo percurso=... />`. `TesteSimples.tsx` mostra `<PercursoPergunta registro={...} />` logo abaixo do formulário, com o registro em andamento, o atual ou o mais recente do histórico; o resto da tela fica como está. Cores só por token (`var(--fluxo-*)`, `var(--color-*)`). Texto novo: chave em português em `src/i18n/principal.json` com `[espanhol, inglês]`, sem repetir chave de outro arquivo; liste `src/components/PercursoPergunta.tsx` em `tests/fixtures/idioma/principal.arquivos`. Sem `dangerouslySetInnerHTML`. Amostra do Designer (só estilo, celular): `~/.local/share/agent-observatory-specs/amostras/fluxo-celular-em-pe.html`; não a copie para o repositório. Os testes já estão escritos: leia-os primeiro.

## Goal
Quem pergunta vê no mapa por onde a pergunta passou e onde está, nos dois modos.

## Rótulos
"Percurso da pergunta", "Só este teste", "Tudo", "Pergunta aqui", "Aguardando registro"

## Bordas
- entrada: tests/unit/percurso.spec.ts — tempos nulos não entram
- legado: eval_2 — mapa da tela Factories e tela desligada seguem iguais
- colisao: n/a — uma pergunta por vez
- tempo: tests/e2e/teste-simples-percurso.spec.ts — hora de São Paulo
- falha: eval_2 — registro que parou no meio mostra só o provado
- real: n/a — GET e POST simulados; a pergunta real é conferida depois, na tela

## Vermelho na base
`tests/unit/percurso.spec.ts` e `tests/e2e/teste-simples-percurso.spec.ts`: a base não tem o percurso; é o que a folha cria.

## Success Criteria

```bash
# eval_1: tipos, conta pura, idioma e proibições do repositório
eval_1() {
  test -f tests/unit/percurso.spec.ts && npm run typecheck && npx vitest run tests/unit/percurso.spec.ts && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts
}

# eval_2: telas tocadas
eval_2() {
  test -f tests/e2e/teste-simples-percurso.spec.ts && npm run build && npx playwright test tests/e2e/teste-simples-percurso.spec.ts tests/e2e/teste-simples-desligado.spec.ts tests/e2e/fluxo.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, percursoDe, idioma e proibições"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "percurso na tela nos dois modos, no celular, e mapa antigo igual"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5]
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
  timeout_minutes: 20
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

## Rollback Plan

Reverter o commit: a tela volta a ter só a pergunta e o histórico.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Duda | agentspec:test:test-generator
- worker: Rui | frontend-developer
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes para passarem
- marcar etapa sem registro

## Do-Not-Touch
- `cvg/`

## Open Questions
(none)
