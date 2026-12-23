---
id: T-20261222-sem-voltar
title: "Uma volta só: o caminho no topo no lugar dos voltar repetidos"
titulo: "Uma volta só em cada página"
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
  - src/components/RunTabs.tsx
  - src/components/TraceDetalhe.tsx
  - src/app/globals.css
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - tests/e2e/arquitetura-da-tarefa.spec.ts
  - tests/e2e/cabecalho-compacto.spec.ts
  - tests/e2e/execucao-cabecalho.spec.ts
  - tests/e2e/execucoes-rota.spec.ts
  - tests/e2e/trace-cabecalho.spec.ts
  - tests/e2e/traces-tabela.spec.ts
creates_paths: []
source_note: "F18a sem-voltar"
created: 2026-12-23T08:48:51Z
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
accepted_at: 2026-12-23T09:20:25Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/arquitetura-da-tarefa.spec.ts
    - tests/e2e/cabecalho-compacto.spec.ts
    - tests/e2e/execucao-cabecalho.spec.ts
    - tests/e2e/execucoes-rota.spec.ts
    - tests/e2e/trace-cabecalho.spec.ts
    - tests/e2e/traces-tabela.spec.ts
signed_off: true
signed_off_by: supervisor:Alma
signed_off_at: 2026-12-23T08:55:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b5c4ee2576ed8e06c909f6b35d3645f6e06a2c2b6bd31367312a771b44f5b2e7
accepted_tier: 1
accepted_attempt_id: a48c1436-8225-4c40-b129-a13a8554e331
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b5c4ee2576ed8e06c909f6b35d3645f6e06a2c2b6bd31367312a771b44f5b2e7
acceptance_record_digest: sha256:5d97a0cb7ad9315acd7bf0ae3e5eab806830fd4f4fe769efbe019ed930617e02
---

Papel: worker Eva | especialista-telas; leia a definição dela e atue como tal.

# Uma volta só: o caminho no topo no lugar dos "voltar" repetidos

## Pedido do dono
"eu quero que abas se conversem digamos assim / […] quero acesso fácil a esses caminhos" (22/12). E, antes: "Quando eu cliquei em ver trace, a tela mudou para a arquitetura daquele único worker". O caminho no topo já leva a cada nível, e as abas levam às listas. Os botões antigos de voltar ficaram repetidos ao lado dele, e um deles ("Voltar à arquitetura") ainda abre a arquitetura de um agente só.

## Behavior
- **B-1** — Execução aberta: sai "← Execuções" do cartão do cabeçalho, que começa pelo título. A partir de 900 px, a linha 1 tem título, aviso ao vivo e abas. O aviso "Execução não encontrada." continua com "Voltar às execuções" [pedido: "quero acesso fácil a esses caminhos"]
- **B-2** — Trace: saem "← Traces" e "Voltar à arquitetura", na página carregada e enquanto ela carrega. O título e os botões "Filhos (N)" e "Mais detalhes" ficam na mesma linha; até 600 px os botões descem para a linha deles [pedido: "a tela mudou para a arquitetura daquele único worker"]
- **B-3** — Tarefa: saem "← Tarefas" e o link "N execuções" da faixa de números, porque a aba Execuções do topo já diz esse número e leva a essa lista. Abaixo de 900 px, o estado continua acima do título, como hoje [pedido: "quero acesso fácil a esses caminhos"]
- **B-4** — O que não é repetido fica: "← Factories" (leva o período escolhido) e o link de cada grupo para a execução do supervisor dele [pedido: "quero acesso fácil a esses caminhos"]
- **B-5** — Nada desce: o topo de cada página fica igual ou mais alto que hoje, sem rolagem lateral [pedido: "quero acesso fácil a esses caminhos"]

## Onde mexer (arquivo e função)
- `src/components/RunTabs.tsx`: o `<a className="ghost" href="/execucoes">` do `run-cabecalho`
- `src/components/TraceDetalhe.tsx`: em `Cabecalho`, o `nav.trace-voltar` vira `div.trace-topo` com o `h1` e `.trace-botoes` dentro (o painel dos filhos continua ali: ele se posiciona por esse bloco); em `TraceDetalhe`, enquanto carrega, fica só o `h1`
- `src/app/tarefas/[numero]/page.tsx`: o link do topo, o `li` com `tarefa-execucoes` e a função `plural`, que fica sem uso
- `src/app/globals.css`: em `.run-cabecalho.card` (a partir de 900 px), as áreas passam a `"titulo aviso abas" "linha linha linha"`, com três colunas; `.trace-voltar` sai e entra `.trace-topo` (flex, itens no topo, `h1` com `flex: 1 1 0`; até 600 px quebra a linha e o `h1` ocupa 100%)
- `src/app/tarefas/[numero]/tarefa.css`: as regras de `.tarefa-topo .ghost` e de `.tarefa-faixa a`, que ficam sem uso. Abaixo de 900 px, mantenha `order: 3` no título: sem ele o estado desce e a página passa do limite do TP-6

## Medidas e cores
Nenhuma cor, animação ou transição nova.

## Context
Os testes já estão no repositório, ajustados: `execucao-cabecalho` (H-2, H-5, H-6), `cabecalho-compacto` (K-1), `execucoes-rota` (ER-2), `trace-cabecalho` (TC-2), `traces-tabela` (TT-6) e `arquitetura-da-tarefa` (AT-4).

## Goal
Cada página tem uma volta só, a do caminho no topo, e o título ganha o espaço dos botões que saíram.

## Mensagens esperadas na base (medidas em 23/12)
Falham 3, por falta do que esta folha faz. Os outros testes destes arquivos já passam e devem continuar passando.
- H-2: o cartão tem 1 link com "Execuções", esperava 0
- TC-2: o cabeçalho do trace tem 2 links de voltar, esperava 0
- AT-4: a faixa de números tem 1 link, esperava 0

## Rótulos
- texto novo: n/a — só sai texto

## Bordas
- entrada: execução e trace que não existem continuam com a saída deles ("Voltar às execuções", "Tentar de novo") (tests/e2e/execucao-cabecalho.spec.ts, eval_2)
- legado: a aba Execuções leva à lista, com ou sem recorte (tests/e2e/execucoes-rota.spec.ts, eval_2)
- colisao: n/a — só sai link repetido
- tempo: n/a — nenhuma conta de tempo na tela
- falha: sem a resposta do caminho, a aba do topo continua levando à lista (tests/e2e/execucoes-rota.spec.ts, eval_2)
- real: n/a — nenhum número muda; os testes usam o servidor de teste

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/components/Caminho.tsx && npm run typecheck
}
# eval_2: os cabeçalhos da execução, do trace e da tarefa, e a altura do topo de cada um
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/execucao-cabecalho.spec.ts tests/e2e/cabecalho-compacto.spec.ts tests/e2e/execucoes-rota.spec.ts tests/e2e/trace-cabecalho.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/arquitetura-da-tarefa.spec.ts tests/e2e/tarefa-pagina.spec.ts tests/e2e/trace-painel-altura.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as três páginas compilam (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "sem volta repetida na execução, no trace e na tarefa, e nada desce (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 170
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- supervisor: Alma | agentspec:architect:genai-architect
- worker: Eva | especialista-telas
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
