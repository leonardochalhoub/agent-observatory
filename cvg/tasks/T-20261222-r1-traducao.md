---
id: T-20261222-r1-traducao
title: "Nada sobe sem os três idiomas: endereços e cobertura"
titulo: "Endereços no idioma escolhido"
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
  - next.config.ts
  - src/components/Idioma.tsx
  - src/components/ThemeButton.tsx
  - src/components/Caminho.tsx
  - src/components/FactoryNoTopo.tsx
  - src/components/Runs.tsx
  - src/components/Marca.tsx
  - src/components/Titulo.tsx
  - src/components/QuadroAgile.tsx
  - src/components/TextoDoItem.tsx
  - src/i18n/principal.json
creates_paths:
  - src/lib/endereco.ts
  - tests/unit/endereco.spec.ts
  - tests/unit/idioma-cobertura.spec.ts
  - tests/e2e/endereco.spec.ts
  - tests/fixtures/idioma/cobertura.arquivos
source_note: "F18a r1-traducao"
created: 2026-12-25T23:52:24Z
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
accepted_at: 2026-12-26T00:03:39Z
evidence_refs: []

tests:
  paths:
    - tests/unit/endereco.spec.ts
    - tests/unit/idioma-cobertura.spec.ts
    - tests/e2e/endereco.spec.ts
signed_off: true
signed_off_by: supervisor:Ivo
signed_off_at: 2026-12-25T23:53:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f07b5c0c94f6b4276417b4d251552df80037bc3ec6482bfa2dfe929f80b364de
accepted_tier: 1
accepted_attempt_id: 929a189f-aed1-45df-b70a-838d1e24a2cf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f07b5c0c94f6b4276417b4d251552df80037bc3ec6482bfa2dfe929f80b364de
acceptance_record_digest: sha256:7ac6794234661d328bd9a74638ebfacf5fe31901ff328936dafc0225221b0d71
---
Papel: worker Davi | especialista-telas; leia a definição dele e atue como tal.

# Nada sobe sem os três idiomas: endereços no idioma escolhido e teste de cobertura

## Pedido do dono
"toda novidade precisa estar traduzida antes do deploy. Há lugares sem tradução, como links: em espanhol o topo diz tareas mas o link diz tarefas (em inglês deveria ser tasks)." (Revisão 1, item 20)

## Behavior
- **B-1** — O `href` de todo link de página e o endereço da barra saem no idioma escolhido (tarefas, tareas, tasks), também depois de navegar, voltar e trocar o idioma [pedido: "em espanhol o topo diz tareas mas o link diz tarefas"]
- **B-2** — Os endereços antigos em português continuam abrindo, e o de qualquer um dos três idiomas abre a mesma tela, com a aba atual marcada, título e caminho certos [pedido: "em inglês deveria ser tasks"]
- **B-3** — Um teste reprova chave ou texto de tela sem os três idiomas; os textos soltos de hoje ("Ler menos", "Ler tudo") vão para a tabela [pedido: "toda novidade precisa estar traduzida antes do deploy"]

## Onde mexer
1. `src/lib/endereco.ts` (novo, puro): `local(url, idioma)` e `canonico(url)`. Só segmentos de caminho; query, hash, `/api/...` e URL externa não mudam. pt→es/en: agentes→agentes/agents, desempenho→desempeno/performance, execucoes→ejecuciones/runs, ingestao→ingesta/ingestion, tarefas→tareas/tasks, tipos-de-tarefas→tipos-de-tareas/task-types, vigia→vigia/watcher, agile/epicos→agile/epicas/epics.
2. `next.config.ts`: `rewrites()` leva cada caminho traduzido (com ou sem id) ao interno. **Não toque em `src/middleware.ts`** (guarda de Host e Origin).
3. Um lugar só na tela, dentro de `src/components/Idioma.tsx` (já montado no layout): põe no idioma os `href` dos `<a>` internos (também os que aparecem depois) e o endereço da barra (`pushState`, `replaceState`, `popstate`, troca de idioma). Não edite os arquivos que montam links um a um.
4. Quem lê `usePathname` compara o `canonico` dele (ThemeButton, Caminho, FactoryNoTopo, Runs, Marca, Titulo), inclusive os `href` que o `ThemeButton` regrava pelo DOM. O seletor `a[href="/tarefas/…"]` de `QuadroAgile.tsx` precisa continuar achando o cartão.
5. `src/components/TextoDoItem.tsx`: "Ler menos" e "Ler tudo" pelo `t`, em `src/i18n/principal.json`.

## Armadilhas
- Sem erro de hidratação: no servidor o caminho é o interno, no navegador o traduzido.
- `src` sem `innerHTML` nem cor fixa. Os parâmetros (`?visao=`, `?aba=`) ficam como estão.
- Um observador que grava `href` não pode entrar em laço: só grave quando muda.

## Context
Base `painel-v1`. O idioma vive no cookie `obs-idioma-escolhido` (`src/lib/idioma.ts`).

## Goal
Nenhum endereço de página nem texto de tela fica num idioma só.

## Mensagens esperadas na base (medidas antes do bind)
`endereco.spec.ts` falha por falta de `src/lib/endereco.ts`; o de cobertura acusa `TextoDoItem.tsx`.

## Rótulos
Nenhum muda em português.

## Bordas
- entrada: endereço com id, query e hash; `/api` e externo intactos (eval_1)
- legado: endereços em português continuam abrindo (eval_2)
- colisao: nenhum slug repete outro nem uma rota (eval_1)
- tempo: links que chegam depois do primeiro desenho também são traduzidos (eval_2)
- falha: endereço desconhecido segue como veio (eval_1)
- real: aba atual, título e caminho certos em /tareas e /tasks (eval_2)

## Success Criteria

```bash
# eval_1: tipos, a tabela de endereços, a cobertura dos três idiomas e as traduções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/endereco.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts
}
# eval_2: os links e os endereços na tela, nos três idiomas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=${PIPESTATUS[0]}; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/endereco.spec.ts tests/e2e/casca.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tabela de endereços nos três idiomas e cobertura das traduções"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "links, barra e endereços antigos na tela (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 5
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
- supervisor: Ivo | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
