---
id: T-20261222-desempenho-acertos
title: "Desempenho diz a causa certa e mostra as horas antes da estimativa"
titulo: "Causa certa e horas antes da estimativa"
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
  - src/server/desempenho.ts
  - src/components/Desempenho.tsx
  - src/components/desempenho.css
  - src/components/desempenho-causas.css
  - src/i18n/desempenho.json
  - tests/e2e/desempenho-tela-cena.ts
creates_paths:
  - src/lib/desempenho.ts
  - tests/unit/desempenho-acertos.spec.ts
  - tests/e2e/desempenho-acertos.spec.ts
source_note: "F18a desempenho-acertos"
created: 2026-12-24T03:35:53Z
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
accepted_at: 2026-12-24T03:44:38Z
evidence_refs: []

tests:
  paths:
    - tests/unit/desempenho-acertos.spec.ts
    - tests/e2e/desempenho-acertos.spec.ts
signed_off: true
signed_off_by: supervisor:Olívia
signed_off_at: 2026-12-24T03:37:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f031688def867728c9b6102a2076fcfa530fa3e9a8ca120f6bdd77ec5611b3fa
accepted_tier: 1
accepted_attempt_id: d8f9582f-56e5-4cf6-b0bf-31d3c1de7e91
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f031688def867728c9b6102a2076fcfa530fa3e9a8ca120f6bdd77ec5611b3fa
acceptance_record_digest: sha256:4e60da4741b3b6c9fc461539cba9ddf5bb23d49a8648294869d95facd44f9571
---
Papel: worker Lia | especialista-telas.

# Desempenho diz a causa certa e mostra as horas antes da estimativa

## Pedido do dono
"você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras. A factory precisa internalizar isso" (23/12, 18h33). Antes: "que as tarefas forneçam de forma rápida essa informação: onde as horas e minutos foram, como, quais motivos".

## Behavior
- **B-1** — Função pura `causaPrincipal(l)` em `src/lib/desempenho.ts` (arquivo novo, o único). Recebe `Pick<Linha, "causas" | "semExplicacaoMin">` e devolve `{ causa: Causa | null; minutos: number } | null`. A causa é a de mais minutos. Se `semExplicacaoMin` é maior que ela, ou se não há causa e há minutos sem explicação, devolve `{ causa: null, minutos: semExplicacaoMin }`. Empate: fica a causa. Sem nada: `null`. A coluna "Causa principal" (`LinhaDaTarefa`, `td.c-c`) escreve "Sem explicação" e os minutos quando `causa` é `null`; `null` segue "–" [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-2** — `Linha` ganha `retomada: { desde: string; minutos: number } | null` (`src/server/desempenho.ts`). `desde` é a hora do primeiro `in_progress` do `historico` do item (`meta` `orca`, tipo `OrcaState`); `minutos` é `Math.round((inicio - desde) / 60000)`. Só existe quando a estimativa que vale é `quando: "antes"` e a diferença é de 15 min ou mais. Estimada depois, sem estimativa, sem histórico ou menos de 15 min: `null`. Nada mais na linha muda: `inicio`, `relogioMin`, `realMin`, `vezes`, `resultado`, `partes`, `causas` e os quatro números do alto continuam sendo só da parte estimada [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-3** — Com `retomada`: o início escrito embaixo do título é `retomada.desde`; embaixo do tempo real (`td.c-rr`), uma `span.nota` "+ {tempo} antes da estimativa" (tempo por `estreito`), em até três linhas e sem partir palavra nos três idiomas; abaixo de 1200 px, onde essa coluna some, a mesma frase embaixo da barra (`td.c-b`, classe `desempenho-antes`, escondida a partir de 1200); no selo, a `span.nota` "estimada na retomada", também na tarefa em andamento [pedido: "que as tarefas forneçam de forma rápida essa informação"]
- **B-4** — A Ficha mostra início e fim das horas de antes. Em "Início e fim": `retomada.desde` → fim e, numa `span.bloco`, "+ {tempo} antes da estimativa: {desde} → {inicio}" (o segundo horário é `inicio`) [pedido: "onde as horas e minutos foram"]
- **B-5** — Igual à amostra. (a) `.desempenho-cartoes`: 20 px embaixo (16 abaixo de 700), 12 em cima como hoje. (b) Causas: colunas "Tarefas" e "Parte" alinhadas à esquerda. (c) Lições: texto comprido quebra dentro da célula "Onde ficou" (`overflow-wrap: anywhere` no `td.k-onde`; posta na `tr`, a regra não chega à célula). (d) Causas abaixo de 700: a célula da barra (`td.k-tempo`) com 8 px à direita. (e) Na linha aberta, o item "Sem explicação" ganha a `span.nota` "Minutos sem registro." [pedido: "que as tarefas forneçam de forma rápida essa informação"]

## Textos novos
Só estes dois, em `src/i18n/desempenho.json`:
- `"+ {tempo} antes da estimativa": ["+ {tempo} antes de estimar", "+ {tempo} before the estimate"]`
- `"estimada na retomada": ["estimada al retomar", "estimated on resuming"]`

"Sem explicação" e "Minutos sem registro." já existem: conferir com `grep` e não repetir.

## Context
A aba Desempenho já tem a rota, a tela, Causas e Lições (folhas anteriores). `relogioPorTarefa` já recebe `comecos` (a estimativa "antes" faz o relógio começar nela). Esta folha só acrescenta a pergunta "quando a tarefa começou de verdade", sem mudar o relógio.

## Onde mexer (arquivo e função)
- `src/lib/desempenho.ts` (novo): `causaPrincipal`.
- `src/server/desempenho.ts`: o campo `retomada` em `Linha`, logo depois de `factoryNome`; uma função que lê `meta` `orca` e devolve `Map<number, string>` (número do item → hora do primeiro `in_progress`; o `historico` já vem do mais velho ao mais novo); `montaDesempenho` recebe esse mapa em `emAndamento?: Map<number, string>` e passa a hora a `monta` num último parâmetro `desde?: string`; `desempenho()` preenche o mapa. Data ilegível também dá `null`. Nada mais.
- `src/components/Desempenho.tsx`: `LinhaDaTarefa` (`td.c-c`, `td.c-rr`, subtítulo com `retomada.desde`, `td.c-b`), `Selo` ("estimada na retomada"), `Detalhe` ("Início e fim" e "Sem explicação").
- `src/components/desempenho.css`, cada regra no lugar das vizinhas, sem bloco novo no fim: (a) `.desempenho-cartoes` com `margin: 12px 0 20px`, e `margin-bottom: 16px` na regra dela que já existe em `max-width: 699.9px`; `.desempenho-tabela td.c-rr .nota { white-space: normal; overflow-wrap: anywhere; }`, porque a célula do tempo real não quebra linha; `.desempenho-lin .desempenho-antes { display: none; }` depois da regra de `.desempenho-lin .nota`, e `display: block` no `@media (max-width: 1199.9px)` que já existe.
- `src/components/desempenho-causas.css`: (b) sai a regra `.dc-causas :is(.k-qtas, .k-parte)`, que alinha "Tarefas" e "Parte" à direita; (c) `.desempenho .dc-licoes .k-onde { overflow-wrap: anywhere; }`; (d) no `@media (max-width: 699.9px)` que já existe, `.desempenho .desempenho-tabela.dc-causas tbody .desempenho-lin > td.k-tempo { padding-right: 8px; }` (com menos classes, a regra geral da célula vence).
- `src/i18n/desempenho.json`: os dois textos novos.

## Não faça nesta folha
- mexer em `src/server/relogio.ts`, `src/server/tarefas.ts`, no nome da factory, nos quatro cartões, na ordem da tabela ou no banco
- contar as horas de antes no tempo real, no resultado ou nas horas perdidas
- criar arquivo além de `src/lib/desempenho.ts` (e os dois testes novos)

## Goal
O dono vê, numa linha só, a causa que mais pesou (ou "Sem explicação" com os minutos) e quando a tarefa começou de verdade, quando a estimativa foi feita na retomada.

## Rótulos
- "Causa principal", "Sem explicação", "antes da estimativa", "estimada na retomada", "Início e fim", "Minutos sem registro."

## Bordas
- entrada: sem causa e sem minutos vira "–" (`tests/unit/desempenho-acertos.spec.ts`, DA-1; `eval_1`)
- legado: item sem histórico não tem retomada (`tests/unit/desempenho-acertos.spec.ts`, DA-2; `eval_1`)
- colisao: empate fica com a causa (`tests/unit/desempenho-acertos.spec.ts`, DA-1; `eval_1`)
- tempo: 14 min não conta, 15 conta, e vale o primeiro "in_progress" (`tests/unit/desempenho-acertos.spec.ts`, DA-2; `eval_1`)
- falha: estimada depois não tem retomada (`tests/unit/desempenho-acertos.spec.ts`, DA-2; `eval_1`)
- real: a frase cabe na célula nos três idiomas e a 390 nada rola para o lado (`tests/e2e/desempenho-acertos.spec.ts`, DA-T1; `eval_2`)

## Mensagens esperadas na base
- `eval_1` para no typecheck: `src/lib/desempenho` não existe e `retomada` não existe em `Linha`.
- `eval_2` falha no `DA-T1`.

## Success Criteria

```bash
# eval_1: typecheck e os testes de unidade (causa principal, retomada, números)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/desempenho-acertos.spec.ts && test -f tests/e2e/desempenho-acertos.spec.ts && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/desempenho-acertos.spec.ts tests/unit/desempenho.spec.ts tests/unit/desempenho-factory.spec.ts
}
# eval_2: a linha, a frase de antes, o selo, a Ficha e os acabamentos (e2e)
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/desempenho-acertos.spec.ts tests/e2e/desempenho-causas.spec.ts tests/e2e/desempenho-causas-acabamento.spec.ts tests/e2e/desempenho-acabamento.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, os testes de unidade e a tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "a linha, a frase de antes, o selo, a Ficha e os acabamentos (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
eval_1
eval_2
```

## Não faça nesta folha
- editar os testes; inventar campo que a rota não dá; mostrar zero onde a rota diz `null`; cor fixa fora das medidas; contar as horas de antes no tempo real
- tocar em `src/server/*` (menos `retomada` em `desempenho.ts`), `src/lib/*` (menos `desempenho.ts`), os testes

## Papéis
- supervisor: Olívia | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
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
