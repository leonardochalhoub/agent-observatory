---
id: T-20261222-sigla-base-c2
title: "Sigla antes do nome da tarefa no Dashboard e nas Factories"
titulo: "O nome da tarefa começa pela sigla no Dashboard e nas Factories"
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
  - src/server/agile/arvore.ts
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/components/Lista.tsx
  - src/components/Factories.tsx
  - src/components/Fluxo.tsx
  - src/i18n/principal.json
  - CLAUDE.md
  - tests/unit/sigla.spec.ts
  - tests/unit/agile-arvore.spec.ts
  - tests/e2e/sigla.spec.ts
  - tests/e2e/quadro-tela.spec.ts
creates_paths:
  - src/server/sigla.ts
  - src/app/api/siglas/route.ts
  - src/components/Sigla.tsx
  - src/components/sigla.css
source_note: "tarefa 333, folha 1 de 5"
created: 2026-12-26T00:00:00Z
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
    - tests/unit/sigla.spec.ts
    - tests/unit/agile-arvore.spec.ts
    - tests/e2e/sigla.spec.ts
signed_off_by: supervisor:Clarice
signed_off_at: 2026-12-26T10:15:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:433ba2a39f8c7774a14e7588f525af7dc1ef284b89075b9f9df5348f6bbcd216
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T10:31:59Z
accepted_tier: 1
accepted_attempt_id: 1824e5b6-9b9f-4bbf-b5d6-da8f207e1305
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:433ba2a39f8c7774a14e7588f525af7dc1ef284b89075b9f9df5348f6bbcd216
acceptance_record_digest: sha256:809b4e6ac73c7d4b175e2031946892a0ebb4f25a9922e5206a8b6804303004aa
---

# O nome da tarefa começa pela sigla no Dashboard e nas Factories

## Pedido do dono
Spec 333, versão 2 (`~/.local/share/agent-observatory-specs/SPEC_333_SIGLA_E_DOIS_QUADROS.md`), palavras copiadas:
- "A sigla no começo do nome em Dashboard, Factories, Tarefas, Execuções, Traces, FinOps, Desempenho e Agile."
- "O nome de toda tarefa e de todo épico **DEVE** começar pela sigla, em toda tela que os lista."
- "A sigla **DEVE** sair de um lugar só. Tarefa sem factory **DEVE** mostrar só o número."
- "Tudo **DEVE** funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."

Decisões do coordenador para esta folha: a sigla é um elemento irmão antes do título, em mono 12px/500 na cor muted, sem reticências; em cartão, linha própria; o nome falado de quem não tem factory é "tarefa N, sem factory"; o `AVU` sai.

## Behavior
- **B-1** — GIVEN uma tarefa WHEN qualquer código do servidor pede a sigla dela THEN a conta é a de `src/server/sigla.ts` (a sigla do registro da factory, ou as três primeiras letras do id, mais `-` e o número), e `GET /api/siglas` responde `{ "chaves": { "<número>": "<chave>" } }` com uma chave por tarefa do Orca [pedido: "A sigla **DEVE** sair de um lugar só"]
- **B-2** — GIVEN uma tarefa sem factory WHEN aparece THEN a chave é só o número (na árvore do Agile também, e a sigla de `sem-factory` é texto vazio), e o leitor de tela diz "tarefa N, sem factory" [pedido: "Tarefa sem factory **DEVE** mostrar só o número"]
- **B-3** — GIVEN o quadro do Dashboard, a lista `/lista/tarefas`, a página das Factories (frase do agora e lista de tarefas) e os itens de tarefa do fluxo WHEN a tarefa aparece THEN a sigla é um irmão logo antes do título, e o texto do título não muda; as lições (etapa `retorno`) não ganham sigla [pedido: "O nome de toda tarefa e de todo épico **DEVE** começar pela sigla, em toda tela que os lista"]
- **B-4** — GIVEN a sigla na tela WHEN desenhada THEN é mono 12px/500 na cor `--color-muted`, sem reticências nem corte; no cartão do quadro e na linha da lista de tarefas da factory fica em linha própria; o botão de tirar o cartão não passa por cima do texto dela [pedido: "A sigla no começo do nome em Dashboard, Factories"]
- **B-5** — GIVEN os três idiomas, os dois temas e 1272, 984 e 390 px WHEN a tela abre THEN o nome falado segue o idioma e não há rolagem lateral [pedido: "nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px"]
- **B-6** — GIVEN `/api/siglas` sem resposta, com erro, ou sem o número WHEN a tela desenha THEN o título aparece como hoje, sem sigla e sem número inventado [pedido: "A sigla **DEVE** sair de um lugar só"]

## Context
Hoje a chave só existe na aba Agile: `siglaDe` em `src/server/agile/arvore.ts`, que dá `AVU` a quem não tem factory. As telas fora do Agile não mostram sigla. A factory de cada tarefa é `factoryDaTarefa` (`src/server/factories.ts`); `donasDe(db)` já entrega tarefas e base. O registro é `lerRegistro()`. As folhas 2 (Tarefas, Execuções, Traces, FinOps, Desempenho) e 3 (Agile) reusam o que esta cria.

## Ciclo anterior

- causa: casos de tela do eval nao rodados na base antes de assinar
- correcao: janela mais alta e faixa do topo nos testes
- skill: factory-licoes

## Goal
`tests/unit/sigla.spec.ts` e `tests/e2e/sigla.spec.ts` passam (já estão escritos; o WORKER não mexe em `tests/`).

## Onde mexer
- `src/server/sigla.ts` (novo): `chaveDaTarefa(factory, numero, registro): string` (para `sem-factory`, `String(numero)`, mesmo que o registro tenha linha com esse id) e `siglas(db): { chaves: Record<string, string> }` com `donasDe` e `factoryDaTarefa`. A função da sigla (`siglaDe`) muda para cá; `sem-factory` devolve `""`.
- `src/server/agile/arvore.ts`: usar as funções de `../sigla`; apagar a `siglaDe` local e o `AVU`.
- `src/app/api/siglas/route.ts` (novo): `GET` com `reply((db) => siglas(db))`, sem passar a `Request` (como `/api/lista`).
- `src/components/Sigla.tsx` (novo) e `sigla.css`: `useSiglas()` (um `useBusca` de `/api/siglas` com `useLiveCalmo(15_000)`), chamado uma vez pelo componente da tela, não por cartão; `<Sigla numero chave />` desenha `<span class="sigla" data-testid="sigla">LAU-7</span>`. Sem factory (chave igual ao número): dentro do span, `<span aria-hidden="true">7</span>` e `<span class="sr-only">{t("tarefa {n}, sem factory")}</span>`. Sem chave: nada. Não usar `aria-label` em `span`.
- `src/components/Quadro.tsx`: a sigla é filha direta do cartão, logo antes de `.quadro-cabeca`. `quadro.css`: só o necessário para o botão de tirar não cobrir o texto dela.
- `src/components/Lista.tsx` (`tipo=tarefas`): `<Sigla/>` é o primeiro filho da célula, antes do título.
- `src/components/Factories.tsx`: antes do link em `TarefaDoAgora` (na própria frase) e antes de `.factory-tarefa-titulo` (linha própria na grade).
- `src/components/Fluxo.tsx`: o número sai do `href` `/tarefas/<n>`; a sigla é o primeiro filho do `li`, menos na etapa `retorno`. O servidor do fluxo não muda.
- `src/i18n/principal.json`: `"tarefa {n}, sem factory": ["tarea {n}, sin factory", "task {n}, no factory"]`.
- `CLAUDE.md`: `siglas` na lista de rotas e `sigla.ts` na tabela "Onde cada conta mora".

## Bordas
- entrada: factory sem linha no registro (três letras) e registro com id `sem-factory` (eval_1, tests/unit/sigla.spec.ts)
- legado: registro sem `sigla` e árvore do Agile com as chaves de antes, menos `AVU` (eval_1, tests/unit/agile-arvore.spec.ts)
- colisao: botão de tirar o cartão e sigla na mesma área; título de 130 letras (eval_2, SG-E2)
- tempo: n/a — sem data; tarefa nova recebe a sigla na próxima busca ao vivo, pela mesma conta
- falha: rota com erro deixa o título como hoje, caso SG-E5 (eval_2)
- real: 1272, 984 e 390 px, claro e escuro, es e en (eval_2, SG-E1 e SG-E2); a sigla real de cada factory não é conferida por teste

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/sigla.spec.ts && ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/sigla.spec.ts tests/unit/agile-arvore.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/sigla.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "SG-E|QT-1:|QT-3:|FT-2:|FT-6:|FL-3 " tests/e2e/sigla.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/factories.spec.ts tests/e2e/fluxo.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, a conta única da sigla, a árvore do Agile sem AVU, idioma e varredura de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a sigla antes do título no quadro, na lista, nas Factories e no fluxo, com as telas de antes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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

## Vermelho na base
- `tests/unit/sigla.spec.ts`: `src/server/sigla.ts` não existe e o `AVU` está em `arvore.ts`.
- `tests/unit/agile-arvore.spec.ts` (AR-9): a base responde `AVU-506` e sigla `AVU` para quem não tem factory.
- `tests/e2e/sigla.spec.ts`: não há `/api/siglas` nem sigla nas telas.

## Papéis
- supervisor: Clarice | claude-best-practices-specialist
- worker: Rui | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` e apagar os de `creates_paths`. Nenhum dado é gravado.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- pôr a sigla dentro do elemento do título, ou juntar as duas num texto só
- buscar `/api/siglas` por cartão
- calcular a sigla na tela

## Do-Not-Touch
- `src/server/quadro.ts`, `src/server/fluxo.ts`, `src/server/lista.ts`, `src/components/Agile.tsx`, `src/components/QuadroAgile.tsx`, `package.json`

## Open Questions
(none)
