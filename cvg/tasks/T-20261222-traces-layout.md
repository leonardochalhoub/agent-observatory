---
id: T-20261222-traces-layout
title: "A aba Traces não corta nada na tela"
titulo: "Aba Traces sem corte de layout"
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
  - src/components/Traces.tsx
  - src/app/globals.css
creates_paths:
  - tests/e2e/traces-layout.spec.ts
source_note: "F15b traces-layout"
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
accepted_at: 2026-12-22T11:33:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-layout.spec.ts
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T10:56:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a89149c5b280e5bb9b766b9285535f73e8cb32765ebfebb00f69dce03f9f80d9
accepted_tier: 1
accepted_attempt_id: c30016b5-b129-4d8a-8ed7-6b775a7b6376
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a89149c5b280e5bb9b766b9285535f73e8cb32765ebfebb00f69dce03f9f80d9
acceptance_record_digest: sha256:8aa97c7ba5cce48695c35edc1c852d1a0c9fd98b960b9cd092a0185cdf1d093a
---
Papel: worker Fio | agentspec:python:python-developer; leia a definição dela e atue como tal.

# A aba Traces não corta nada na tela

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

## Behavior
- **B-1** — A 1440 e a 1867 px a tabela de `/traces` cabe na largura: nenhum `h1`, rótulo, `th`, `td`, botão ou link de `main` e do menu fica fora de `0..innerWidth` (`getBoundingClientRect`), e as 11 colunas (de `Agente` a `Estado`) aparecem. Hoje, medido na prévia, a tabela vai de x=80 a x=1719 a 1440 px (127 elementos fora da tela) e o título `Traces` e os rótulos dos filtros ficam cortados na borda esquerda: a causa é a tabela mais larga que a coluna da página, centralizada e cortada pelo `overflow` do pai. Conserte a causa (largura da tabela e do contêiner da página, `table-layout`, reticências nos textos longos com o texto inteiro no `title`), sem esconder coluna e sem mudar os textos [pedido: "clara e estruturada"]
- **B-2** — A tabela fica num contêiner `data-testid="traces-rolagem"` com `overflow-x: auto` (tabela dentro dele). Quando a largura não basta (entre 600 e ~1300 px, por exemplo 984), o contêiner rola na horizontal por conta própria, visível, a página não rola, o cabeçalho (`th` com `position: sticky; top`) e a coluna `Agente` (`th` e `td` com `position: sticky; left`, com fundo do tema) ficam fixos. O contêiner tem `tabindex="0"` e `aria-label="Tabela de traces"` para rolar pelo teclado [pedido: "clara e estruturada"]
- **B-3** — A 390 px (cartões) segue sem corte nem rolagem lateral. A garantia vale nos 2 temas, com axe sem violação grave, e `document.documentElement.scrollWidth <= innerWidth` em todas as larguras [pedido: "clara e estruturada"]
- **B-4** — Guarda (já cumprida na base, sem código novo): clicar em qualquer célula de uma linha, ou `Enter` no nome dela, leva a `/traces/<id>` do trace daquela linha, também depois de ordenar uma coluna (TL-3 prova; hoje nenhum teste da F15a provava) [pedido: "útil"]

## Context
`src/components/Traces.tsx` renderiza `<table>` com `COLUNAS` e as linhas; as classes `.traces-*` e a tabela estão em `src/app/globals.css`. Nenhum `max-width` ou `overflow` do layout da página deve ser alargado: o conserto fica na tabela da aba e no contêiner dela. O `main` e o menu das outras abas não mudam.

## Goal
O dono abre Traces em qualquer tela (1440, 1867 ou celular) e vê o título, os filtros e todas as colunas inteiros; em tela estreita a tabela rola sozinha, com o cabeçalho e o nome do agente à vista.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/e2e/traces-layout.spec.ts` TL-1 a 1440 e a 1867 falham na base com `Error: expect(received).toEqual(expected) // deep equality … Received + 97` (a lista de elementos fora da tela: `th:Custo@…`, `h1:Traces@…`) e TL-2 com `expect(locator).toBeVisible() failed … getByTestId('traces-rolagem')`. TL-1 a 390 e TL-3 (clique e Enter na linha) já passam na base e ficam como guarda.

## Rótulos
- nenhum rótulo muda (`Agente`, `Tarefa / Projeto`, …, `Estado`); `traces-tabela`, `traces-filtros`, `traces-filtros-mais`, `traces-nomes`, `traces-estatisticas`, `traces-temperatura` e `menu-390` seguem valendo sem edição

## Bordas
- entrada: textos longos de agente, especialista, tarefa e projeto (a fixture do TL-1 usa nomes compridos; eval_1)
- legado: ordem, `Mostrar mais`, filtros, pílulas e estatísticas iguais (os e2e antigos, eval_1)
- colisao: n/a — a largura é só CSS
- tempo: n/a — sem dado temporal
- falha: n/a — sem I/O novo
- real: medida do supervisor na prévia com dado real a 1440 e 1867 depois do merge, e tests/e2e/traces-layout.spec.ts TL-1 (axe nos 2 temas)

## Success Criteria

```bash
# eval_1: layout (e2e) mais as telas antigas da aba
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/traces-layout.spec.ts && npm run typecheck && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-layout.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-filtros-mais.spec.ts tests/e2e/traces-nomes.spec.ts tests/e2e/traces-estatisticas.spec.ts tests/e2e/traces-temperatura.spec.ts tests/e2e/menu-390.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "sem corte a 1440, 1867 e 390 nos 2 temas, rolagem própria a 984, clique e Enter na linha (e2e) e as telas antigas da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou o teste da folha
- mudar `src/server/*`, textos ou colunas da tabela, o menu das outras abas; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
