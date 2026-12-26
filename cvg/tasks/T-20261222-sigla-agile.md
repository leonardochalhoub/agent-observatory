---
id: T-20261222-sigla-agile
title: "Sigla no começo do nome de histórias e épicos na aba Agile"
titulo: "Toda história e todo épico começam pela sigla na aba Agile"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-sigla-base-c2]
supersedes: (none)

touches_paths:
  - src/components/Agile.tsx
  - src/components/Backlog.tsx
  - src/components/PaginaDoEpico.tsx
  - src/components/Relatorios.tsx
  - src/components/LinhaDoTempo.tsx
  - src/components/MudaHistoria.tsx
  - src/components/Sigla.tsx
  - src/components/sigla.css
  - src/components/agile.css
  - src/components/backlog.css
  - src/components/tempo.css
  - src/components/muda.css
  - tests/unit/sigla.spec.ts
  - tests/e2e/agile-tempo.spec.ts
  - tests/e2e/agile-muda.spec.ts
creates_paths:
  - tests/e2e/sigla-agile.spec.ts
source_note: "tarefa 333, folha sigla-agile"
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
    - tests/e2e/sigla-agile.spec.ts
    - tests/e2e/agile-tempo.spec.ts
    - tests/e2e/agile-muda.spec.ts
signed_off_by: supervisor:Clarice
signed_off_at: 2026-12-26T13:09:16Z
signed_off_sig: hmac-sha256-v3:705d1b9b:200a83fe3585994a2ab3694429b51f413ed33223500d31698e80ca39799996f2
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T13:44:03Z
accepted_tier: 1
accepted_attempt_id: b2be50c5-a47f-4889-b5dd-c00d78a56baf
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:200a83fe3585994a2ab3694429b51f413ed33223500d31698e80ca39799996f2
acceptance_record_digest: sha256:20dd3e5cf6f0d8b3dd9457836a101a255cdbfdc6174cc3db6df8e5d5701930f8
---

# Toda história e todo épico começam pela sigla na aba Agile

## Pedido do dono
Spec 333, versão 2 (`~/.local/share/agent-observatory-specs/SPEC_333_SIGLA_E_DOIS_QUADROS.md`), palavras copiadas:
- "A sigla no começo do nome em Dashboard, Factories, Tarefas, Execuções, Traces, FinOps, Desempenho e Agile."
- "O nome de toda tarefa e de todo épico **DEVE** começar pela sigla, em toda tela que os lista."
- "A sigla **DEVE** sair de um lugar só. Tarefa sem factory **DEVE** mostrar só o número."
- "Tudo **DEVE** funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."

Desenho (o mesmo da folha sigla-base-c2): a sigla é um elemento irmão logo antes do título, em mono 12px/500 na cor muted, sem reticências; o texto do título não muda. Aqui ela fica na mesma linha do título, encostada (até 12 px), e a chave que hoje está em outra coluna ou depois do nome muda para lá, sem ficar nos dois lugares.

## Behavior
- **B-1** — GIVEN uma história ou um épico WHEN aparece na árvore, na página do épico (nome e histórias), no backlog (linha e cabeçalho do grupo), nos relatórios ("As cinco mais antigas" e "Onde está o que falta") ou na linha do tempo (linha do épico, linha da história, passagens e lista do celular) THEN o nome começa pela sigla, uma vez só [pedido: "O nome de toda tarefa e de todo épico **DEVE** começar pela sigla, em toda tela que os lista."]
- **B-2** — GIVEN a lista ao lado e o seletor de épico do backlog, o campo e a lista de épicos e a lista de pontos (nome da pronta de referência) WHEN aparecem THEN o nome começa pela sigla; no `option`, o texto é "EP-1 Nome" [pedido: "O nome de toda tarefa e de todo épico **DEVE** começar pela sigla, em toda tela que os lista."]
- **B-3** — GIVEN a revisão do fechamento da sprint WHEN lista as histórias THEN cada nome começa pela sigla, e o nome falado do seletor de destino é a chave da história (sai o `OBS-{n}` escrito na tela) [pedido: "A sigla **DEVE** sair de um lugar só."]
- **B-4** — GIVEN uma história sem factory (chave igual ao número) WHEN aparece THEN mostra só o número e o leitor de tela diz "tarefa N, sem factory"; "Ainda sem épico" não ganha sigla [pedido: "Tarefa sem factory **DEVE** mostrar só o número."]
- **B-5** — GIVEN a sigla na tela WHEN desenhada THEN é `data-testid="sigla"`, mono 12px/500 em `--color-muted`, inteira; a 1272, 984 e 390 px, claro e escuro, sem rolagem lateral [pedido: "nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."]

## Context
A chave já chega pronta de `server/agile/arvore.ts` (`h.chave`, e `epico.chave`); nenhuma tela monta sigla. `src/components/Sigla.tsx` (`<Sigla numero chave />`) já resolve o "sem factory" e o desenho. `QuadroAgile.tsx` é da folha quadro-de-projeto. A gaveta da história fica fora ("A gaveta da história: tarefa 249").

## Goal
`tests/unit/sigla.spec.ts` e os casos SGA-1 a SGA-6, LT-1, LT-2, LT-4, AM-1 e AM-3 passam (já escritos; o WORKER não mexe em `tests/`).

## Onde mexer
- `Sigla.tsx`: aceitar uma classe a mais, para quem hoje tem `agile-chave` continuar com ela (os testes antigos acham a linha por `.agile-chave`). Para épico, o mesmo componente ou um irmão nele, com `data-testid="sigla"`.
- `sigla.css`: `.sigla` vence `.agile-chave` na cor (muted); não mudar a regra `.agile-chave` de `agile.css`, que o quadro usa. Estilo novo dos invólucros mora aqui ou nos quatro CSS liberados (`relatorios.css` e `epico.css` não estão).
- `Agile.tsx`, `LinhaDaHistoria`: sigla e `a.agile-titulo` na mesma célula, também no celular (hoje `.agile-historia > .agile-chave { order: -1 }`).
- `Agile.tsx`, `BlocoDoEpico`: sigla irmã antes do `<b>`; sai de dentro do `<p>`. O foco no épico recém-criado procura `p .agile-chave`: atualizar o seletor junto.
- `Agile.tsx`, `SprintBarra`: chave vinda de `historias` pelo número; sem a história na lista, sem sigla.
- `PaginaDoEpico.tsx`: sigla irmã antes de `.ep-nome`, na mesma linha. O caminho do alto fica como está.
- `Backlog.tsx`: antes de `.bl-titulo` (mesma célula), antes do `.bl-cab b`, dentro do botão da lista ao lado, e no texto do `option`.
- `Relatorios.tsx`: antes do link em `.rel-velhas`; antes do nome dentro do link em `.rel-falta`.
- `LinhaDoTempo.tsx`: antes do nome em `.lt-nome`, primeiro filho do `h3` das passagens, antes do `b` no cartão do celular. `data-de` e o `aria-label` da faixa não mudam.
- `MudaHistoria.tsx`: antes do nome no campo e na lista de épicos; antes do `.refere` na lista de pontos (a chave que vinha depois sai).

## Bordas
- entrada: história sem factory e "Ainda sem épico" (eval_2, SGA-1)
- legado: testes antigos que acham a linha por `.agile-chave` (eval_2, AG-9); os mocks de `agile-muda.spec.ts` ganharam `faixas`, `marcos` e `detalhes`, sem os quais a página já quebrava na base
- colisao: chave antiga e sigla nova no mesmo bloco, contada uma vez (eval_2, SGA-1, SGA-3 a SGA-6)
- tempo: n/a — sem data; a chave vem da mesma resposta que o nome
- falha: n/a — sem I/O nova; história de sprint fora da lista fica sem sigla
- real: 1272, 984 e 390 px, claro e escuro (eval_2, SGA-1); 390 no backlog e na linha do tempo (SGA-3, SGA-5); es e en só pelo dicionário já existente (eval_1)

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && ( set -o pipefail; { npm run typecheck && timeout 90 nice -n 10 npx vitest run tests/unit/sigla.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: tela (build fora da trava; só o playwright usa a trava)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/sigla-agile.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "SGA-|LT-1 |LT-2 |LT-4 |AM-1 |AM-3 |AG-9 " tests/e2e/sigla-agile.spec.ts tests/e2e/agile-tempo.spec.ts tests/e2e/agile-muda.spec.ts tests/e2e/agile-epicos.spec.ts 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, as seis telas usando Sigla.tsx, varredura de src e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a sigla no começo do nome nas telas da aba Agile, com casos antigos verdes na base"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
- `tests/unit/sigla.spec.ts` (SG-4): as seis telas não usam `Sigla.tsx`.
- SGA-1 a SGA-6, LT-1, LT-2, LT-4, AM-1 e AM-3: não há sigla no começo do nome.
- Verdes na base e fora do eval pelo teto de 3 min (o coordenador pode rodar no fechamento): `agile-epico` PE-1 a PE-10, `agile-backlog` BL-1 e BL-2, `agile-relatorios` RL-1 a RL-11, `agile-tempo` LT-3 e LT-5 a LT-7, `agile-muda` AM-2, AM-4, AM-6 a AM-9 e AM-3b.
- Fora do eval, por já estarem vermelhos na base: `agile-epicos` AG-1 a AG-5, AG-7, AG-8, AG-10 e AG-12; `agile-backlog` BL-3 e BL-4; `agile-muda-arvore` AM-5; `sprints` S-3.

## Papéis
- supervisor: Clarice | claude-best-practices-specialist
- worker: Lia | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos de `touches_paths` e apagar os de `creates_paths`. Nenhum dado é gravado.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer arquivo de `tests/`
- pôr a sigla dentro do elemento do título, ou juntar as duas num texto só (fora o `option` e o `h3` das passagens)
- montar a sigla na tela, ou buscar `/api/siglas` nestas telas
- deixar a chave antiga e a sigla nova no mesmo bloco

## Do-Not-Touch
- `src/components/QuadroAgile.tsx`, `src/components/Quadro.tsx`, `src/server`, `src/components/relatorios.css`, `src/components/epico.css`, `package.json`

## Open Questions
(none)
