---
id: T-20261222-ate-o-span
title: "Do desenho da execução ao trace de cada agente, e do trace ao span"
titulo: "O caminho chega ao span"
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
  - src/components/Detail.tsx
  - src/components/Caminho.tsx
  - src/components/TraceDetalhe.tsx
  - src/app/tarefas/[numero]/page.tsx
  - tests/e2e/abrir-trace.spec.ts
  - tests/e2e/arquitetura-da-tarefa.spec.ts
creates_paths:
  - tests/e2e/ate-o-span.spec.ts
source_note: "F18a ate-o-span"
created: 2026-12-23T07:42:00Z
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
accepted_at: 2026-12-23T08:03:43Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/ate-o-span.spec.ts
    - tests/e2e/abrir-trace.spec.ts
    - tests/e2e/arquitetura-da-tarefa.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-23T07:47:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:fbc9005ff6e8524799db99f0f0cafee24e74eaac6d3fd3b6a0fe1f09b0260909
accepted_tier: 1
accepted_attempt_id: ac1e3ee5-9af2-4adb-a036-e8b51e80ef61
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:fbc9005ff6e8524799db99f0f0cafee24e74eaac6d3fd3b6a0fe1f09b0260909
acceptance_record_digest: sha256:3be293177eeefeff4eceabe835f13376bed734cc95d486bbf0412cc4b2a2d30e
---
Papel: worker Noa | especialista-telas; leia a definição dela e atue como tal.

# Do desenho da execução ao trace de cada agente, e do trace ao span

## Pedido do dono
"eu quero que abas se conversem digamos assim / dentro de uma factory eu posso ter tasks, que terão execuçoes com traces e spans. quero acesso fácil a esses caminhos" (22/12). E, antes: "eu consigo ver o trace de dentro dos workers, mas não tem a opção do supervisor e juízes possivelmente não também […] Quando eu cliquei em ver trace, a tela mudou para a arquitetura daquele único worker". Hoje "Abrir o trace" ainda leva a `/?run=<id>`, que é essa arquitetura de um agente só. E o caminho no topo da página para no trace, sem dizer o span aberto.

## Behavior
- **B-1** — No painel do agente (`Detail.tsx`), "Abrir o trace" leva a `/traces/<id>` e aparece para **todo** agente: supervisor, worker, juiz e a própria execução aberta [pedido: "não tem a opção do supervisor e juízes possivelmente não também"]
- **B-2** — Na página da tarefa, o painel do supervisor já traz esse link: sai o "Abrir o trace" avulso que ficava acima do desenho [pedido: "Quando eu cliquei em ver trace, a tela mudou para a arquitetura daquele único worker"]
- **B-3** — Na página do trace, com `?span=<id>` no endereço, o caminho ganha o último passo "Span <nome>" (o atual, sem link), e o passo do trace vira link para `/traces/<id>`. Escolher outro span, por clique ou pelas setas, troca o passo sem recarregar [pedido: "execuçoes com traces e spans. quero acesso fácil a esses caminhos"]
- **B-4** — O painel abre sozinho num span quando a página chega sem `?span=`: isso não é escolha da pessoa, então o caminho termina no trace [pedido: "quero acesso fácil a esses caminhos"]
- **B-5** — Nome comprido de span cede com reticências e fica inteiro no `title`; com cinco passos, a faixa segue com 36 px e a página não rola para o lado [pedido: "quero acesso fácil a esses caminhos"]

## Onde mexer (arquivo e função)
- `src/components/Detail.tsx`, `DetalheAgente`: o endereço do link e a condição (some o `!== run`)
- `src/app/tarefas/[numero]/page.tsx`, `Despacho`: tire `traceDaRaiz` e o parágrafo dele
- `src/components/Caminho.tsx`:
  - o tipo `Valor` ganha `span: { trace: string; nome: string } | null` e `mostraSpan`. `CaminhoProvider` guarda o span num `useState` e entrega por `useCaminho()` o valor e, em `mostraSpan`, o próprio `set` do `useState` (identidade estável: sem isso o efeito de quem chama entra em laço)
  - o span só vale quando o alvo é o trace dele (`alvo === "trace=<id>"`)
  - `itensDe(passos, lista)` passa a receber também o span: põe o passo no fim, do jeito que já põe o nome da lista, com `palavra: "Span"` e `atual: true`. Com ele, o passo do trace deixa de ser o `atual` e vira o link que o servidor já manda no `href`
- `src/components/TraceDetalhe.tsx`, `Cascata`: lê `useSearchParams().get("span")`, acha o nome entre os spans carregados e chama `mostraSpan` num `useEffect`, com limpeza ao sair. `escolher` já troca o endereço com `replaceState(null, …)`, que o Next acompanha

## Context
Os testes já estão no repositório: `tests/e2e/ate-o-span.spec.ts` (novo), `tests/e2e/abrir-trace.spec.ts` (ATE-2) e `tests/e2e/arquitetura-da-tarefa.spec.ts` (AT-3), já ajustados. O AS-1 usa o servidor de verdade.

## Goal
Do desenho da execução, um clique abre o trace de qualquer agente; do trace, o caminho diz qual span está aberto e volta a qualquer nível.

## Mensagens esperadas na base (medidas em 23/12)
Falham 5, por falta do que esta folha faz. Os outros testes destes arquivos já passam e devem continuar passando; o AS-4 é um deles.
- AS-1 (`sup-main`) e ATE-2: `getByTestId('abrir-trace')` não existe no painel da própria execução aberta
- AT-3: esperava `/^\/traces\/\d+$/`, veio `"/?run=11"`
- AS-2: o caminho tem 4 passos em vez de 5 depois de escolher o span
- AS-3: o último passo é "Trace Regador da manhã, o worker do canteiro de trás", e não "Span Ferramenta do canteiro…"

## Rótulos
- texto novo: "Span" (palavra do passo)

## Bordas
- entrada: `?span=` com um id que o trace não tem não cria passo nenhum (tests/e2e/ate-o-span.spec.ts, eval_2)
- legado: sem `?span=`, o painel abre como hoje e o caminho termina no trace (tests/e2e/ate-o-span.spec.ts, eval_2)
- colisao: ao voltar para o trace, sem `?span=` no endereço, o nome do span escolhido antes sai do caminho (tests/e2e/ate-o-span.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo na tela
- falha: sem os spans carregados não há nome, e o caminho termina no trace (tests/e2e/ate-o-span.spec.ts, eval_2)
- real: com o servidor de verdade, todo agente do desenho tem o link do próprio trace, e o caminho volta à execução inteira (tests/e2e/ate-o-span.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/ate-o-span.spec.ts && npm run typecheck
}
# eval_2: o link do trace, o passo do span e o que já cobria a página do trace
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/ate-o-span.spec.ts tests/e2e/abrir-trace.spec.ts tests/e2e/arquitetura-da-tarefa.spec.ts tests/e2e/trace-cascata.spec.ts tests/e2e/caminho-no-topo.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o link e o passo do span compilam (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o trace de todo agente, o span no caminho e a página do trace (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 150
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
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Noa | especialista-telas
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
