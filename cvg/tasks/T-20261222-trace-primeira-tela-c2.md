---
id: T-20261222-trace-primeira-tela-c2
title: "Primeira tela do trace com lista e painel à vista"
titulo: "Primeira tela do trace"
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
  - src/components/TraceDetalhe.tsx
  - src/app/globals.css
  - tests/e2e/trace-cabecalho.spec.ts
creates_paths: []
source_note: "F15b trace-primeira-tela"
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
accepted_at: 2026-12-22T18:55:03Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T18:28:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d7eb080a22d3d2e06f655efa59e220873b94b7c99a61814c55666aa0bf1ed4ee
accepted_tier: 1
accepted_attempt_id: fe113cc8-ef53-47a1-9a7a-851c0cb1bccd
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d7eb080a22d3d2e06f655efa59e220873b94b7c99a61814c55666aa0bf1ed4ee
acceptance_record_digest: sha256:5575aeb5f7174661df78641eaad05ba3f5d68415e37b29af1e83836b58698d84
---
Papel: worker Fio | especialista-telas; leia a definição dela e atue como tal.

# Primeira tela do trace: lista de spans e painel logo abaixo de um cabeçalho compacto

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output

## Behavior
- **B-1** — Em `src/components/TraceDetalhe.tsx` e `src/app/globals.css`, o cabeçalho do trace fica compacto (Designer, `REVISAO_DESIGNER_F15.md`, "Medidas para a janela do dono", item a): linha "← Traces · Voltar à arquitetura" (28 px); título em 1 linha (22/28 px, quebra em 2 só se maior que a largura, nunca cortado); linha de papel · especialista · tarefa · projeto · "Sem pai"/"Pai: …" em até 2 linhas, o projeto com `overflow-wrap: anywhere`; os filhos saem da página e viram o botão `Filhos (N)` (também com N = 0), que abre a lista `data-testid="trace-filhos"` com um link por filho [pedido: "sem muitos cliques"]
- **B-2** — Faixa de números `data-testid="trace-faixa"` em uma linha (até 2 em tela estreita), com 5 chips `data-testid="trace-chip"` na ordem Duração, Custo (`≈ US$`, as casas de `usd()`), Tokens (total), Spans (com "N ferramentas" ao lado em tamanho menor) e Erros ("N erros"), mais `data-testid="trace-modelo"` com "modelo · esforço · temperatura <texto>" sempre visível (dentro de `trace-cabecalho` ou da faixa), nunca atrás de clique [pedido: "as estatísticas"]
- **B-3** — O botão `Mais detalhes` (`aria-expanded`, fechado ao abrir) abre a região `Estatísticas` com os 5 grupos e os pares de hoje (`trace-grupo`, `trace-par`, nada removido): início, fim, duração, as 5 categorias de tokens, custo, modelo, esforço, temperatura, turnos, chamadas, ferramentas, erros e contexto máximo [pedido: "as estatísticas"]
- **B-4** — A lista de spans e o painel Entrada/Saída começam juntos, logo abaixo da faixa; com a fixture de 100 spans, título longo, projeto longo e 2 filhos, aparecem linhas de span inteiras (dentro da janela e não cobertas) em número ≥ 8 a 1248×790, ≥ 5 a 984×662 e ≥ 10 a 1440×900; o primeiro span começa em y ≤ 260 (1248×790). Nenhum texto do cabeçalho ou da faixa cortado (`scrollWidth > clientWidth`, tolerância 0) e nenhuma rolagem horizontal; a 390 nada piora (axe nos 2 temas, sem rolagem horizontal) [pedido: "sem muitos cliques"]
- **B-5** — Ao abrir, fica selecionado o primeiro span que tem Entrada ou Saída: o cliente pede a Entrada e Saída dos candidatos na ordem de hoje (erro primeiro, depois o primeiro modelo, depois a ordem do grupo), até 10, e escolhe o primeiro cujo `input` ou `output` não é vazio nem `semLigacao`; se nenhum tiver conteúdo, abre o primeiro candidato de hoje. Com `?span=` na URL, vale a URL [pedido: "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes"]

## Context
Os testes `tests/e2e/trace-cabecalho.spec.ts` TC-2..TC-5 já foram migrados para o botão `Filhos (N)` e `Mais detalhes`; `tests/e2e/trace-primeira-tela.spec.ts` (TPT-1..4) prova a folha. Cores só por tokens existentes. O painel, a cascata e os testids de `trace-painel-io`, `trace-painel-altura` e `trace-cascata` não mudam.

## Ciclo anterior

- causa: o teste TPT-3 tinha span com erro como primeiro candidato (B-5 põe erro primeiro): esperava modelo; executor parou em 6 de 8 linhas a 1248 e 0 a 984
- correcao: fixture sem span com erro; o executor segue de onde parou: 984x662 ainda tem 0 linhas inteiras (layout empilha), 1440 passa de 300 px até o 1º span
- skill: fabrica-licoes: fixture do supervisor não pode contradizer a regra de ordem da própria spec (erro primeiro)

## Goal
Na janela do dono (1248×790) o trace abre com a lista de spans e o primeiro span com conteúdo já aberto no painel, sem rolar nem clicar.

## Mensagens esperadas na base (medidas antes do bind)
- `trace-primeira-tela.spec.ts` TPT-1 falha com `expect(locator).toBeVisible() failed` ou `expect(received).toBeGreaterThanOrEqual(expected)`; TPT-2, TPT-3 e TPT-4 com `locator('[data-testid="trace-faixa"]')`/`getByTestId('trace-chip')` não encontrado; `trace-cabecalho.spec.ts` TC-2 e TC-3 falham com `getByRole('button', { name: 'Filhos (2)' })` não encontrado

## Rótulos
- `Filhos (N)`, `Mais detalhes`, `Estatísticas` (região), "N ferramentas", "N erros"

## Bordas
- entrada: 0 e 2 filhos, trace sem pai, nenhum span com conteúdo (trace-primeira-tela.spec.ts TPT-3, trace-cabecalho.spec.ts TC-4)
- legado: os 5 grupos e todos os pares seguem na página, atrás de Mais detalhes (trace-cabecalho.spec.ts TC-3, trace-primeira-tela.spec.ts TPT-2)
- colisao: n/a — layout de leitura
- tempo: n/a — sem dado temporal novo
- falha: trace que não existe segue com "Tentar de novo" (trace-cabecalho.spec.ts TC-4)
- real: trace-primeira-tela.spec.ts TPT-1 (3 janelas, 100 spans) e a captura 1248×790 do supervisor na prévia

## Success Criteria

```bash
# eval_1: tipos, unidade e só os arquivos que a folha cria ou muda (alvo de 2 min)
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/static.spec.ts && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-primeira-tela.spec.ts tests/e2e/trace-cabecalho.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "primeira tela do trace em 3 janelas, cabeçalho compacto, Mais detalhes, seleção inicial e a 390 (e2e dos dois arquivos da folha)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 150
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
- worker: Fio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
