---
id: T-20261222-finops-acabamento-c2
title: "Acabamento do FinOps e o alto do painel sem rolagem"
titulo: "Acabamento do FinOps"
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
  - src/components/barras.css
  - src/components/Barras.tsx
  - src/components/Finops.tsx
  - src/lib/barras.ts
  - src/components/operacoes.css
  - src/components/mais-paginas.css
  - src/components/UltimasOperacoes.tsx
creates_paths: []
source_note: "F18a finops-acabamento"
created: 2026-12-24T08:53:28Z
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
accepted_at: 2026-12-24T09:22:26Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Iara
signed_off_at: 2026-12-24T09:12:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a7dd210acbdad0168b96653bd614f0de0cb2e7867d9f9c1db0856966c143009b
accepted_tier: 1
accepted_attempt_id: 6b3ec47a-6f06-4ce9-af02-2800613b9692
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a7dd210acbdad0168b96653bd614f0de0cb2e7867d9f9c1db0856966c143009b
acceptance_record_digest: sha256:af129707db70c7767b33d56cc348c844e4baf30a14b7e080c489c9e8b288a0e5
---
Papel: worker Ravi | especialista-telas.

# Acabamento do FinOps (pé dos cartões, Sem factory, barra mínima, campo Factory, nomes inteiros) e o alto do painel sem 1 px de rolagem

## Pedido do dono
"em finops nesta parte, pode colocar um terceiro, diminuindo os outros dois. Um por consumo por fábrica" (23/12, 13:53, chat do Professor).

Acabamento pedido na revisão do Designer e conserto junto, texto da spec F68 v4:
- R-4: a linha Sem factory é a última, com barra cinza e hachurada e uma frase embaixo.
- R-7: os três cartões têm o botão do pé na mesma linha.
- R-9: o nome da factory escolhida aparece inteiro no campo.
- R-16: a barra de quem gastou pouco tem pelo menos 3 px.
- R-17: o nome que não cabe numa linha quebra em outra.
- R-18: o alto do painel não tem nada para rolar na vertical.

## Behavior
- **B-1** — De 1200 px para cima, os botões do pé dos três cartões ("Ver todos (N)" / "Ver como tabela") começam na mesma altura (até 1 px), com os três fechados e com um aberto. Cada `.barras-par > .card` usa `subgrid` (três linhas: título, lista, pé); `margin-top: auto` não serve. O respiro entre título, lista e pé continua 8 px (na grade as margens não se fundem). Período sem execução segue só com título e frase [pedido: "os três cartões têm o botão do pé na mesma linha"]
- **B-2** — A barra de "Sem factory" é hachurada em cinza (`repeating-linear-gradient` com `var(--color-muted)`), sem a cor das outras. Embaixo da barra (depois do valor), em 12/16 e na cor de texto secundário, a frase "Conversas com os bots, agentes sem SUPERVISOR conhecido e outras pastas", inteira um link para `/factories/sem-factory`, com área de toque de 24 px ou mais, 44 abaixo de 900 px. Entra por uma propriedade nova de `Barras`, ligada à linha `fixa`; os outros dois cartões não mudam [pedido: "barra cinza e hachurada e uma frase embaixo"]
- **B-3** — Em `largura()`, o piso passa de 0,5 para 1: quem gastou um milésimo da maior tem barra de 3 px ou mais; quem não gastou nada continua sem barra [pedido: "a barra de quem gastou pouco tem pelo menos 3 px"]
- **B-4** — A 1272 px, com uma factory escolhida, o campo Factory tem base de 170 px e Ordem de 128, os dois sem encolher: o nome de 18 letras e "Mais recentes" cabem inteiros entre a beirada e a seta, e os sete campos com "Limpar filtros" seguem numa linha. De 900 a 1099 px (quatro por linha) e abaixo de 900 (pares), nada muda [pedido: "o nome da factory escolhida aparece inteiro no campo"]
- **B-5** — Em "Últimas operações", o nome da operação e o do projeto que não cabem quebram em outra linha, sem reticências, a 1272, 984 e 390 px (no celular, a linha de detalhes usa `flex-wrap: wrap`), sem empurrar o valor para fora; a linha de nome curto continua com 37 px. O nome inteiro segue no `title` [pedido: "o nome que não cabe numa linha quebra em outra"]
- **B-6** — O alto do painel não tem nada para rolar na vertical a 1248, 1100 e 984 px, mantém 48 px de altura (92 abaixo de 1100) e a área de toque do botão de três pontos tem 44 px ou mais [pedido: "o alto do painel não tem nada para rolar na vertical"]

## Onde mexer
- `src/components/barras.css`: subgrid (`grid-row: span 3; display: grid; grid-template-rows: subgrid`, respiro de 8), hachura e frase da linha fixa.
- `src/components/Barras.tsx`: a propriedade nova da linha `fixa`. `src/components/Finops.tsx`: só a chamada do terceiro cartão.
- `src/lib/barras.ts`: o piso em `largura()` (e o comentário).
- `src/components/operacoes.css`: saem `overflow: hidden`, `text-overflow` e `nowrap` de `.operacao > a`, `td.projeto > span` e `.detalhe > .encolhe`; entra `overflow-wrap: anywhere` (no celular, `.detalhe > *` tem `white-space: pre`: o `.encolhe` precisa quebrar). Bases dos campos só a partir de 1100 px.
- `src/components/UltimasOperacoes.tsx`: só se precisar de uma classe nos campos Ordem e Factory (não dependa da posição: sem o filtro Factory, o terceiro campo é Projeto).
- `src/components/mais-paginas.css` (anexo E): `header.top button.mais::after { inset: -8px 0; }` (era `-8px 0 -10px`) e, em `@media (min-width: 721px) and (max-width: 1240px)`, `header.top:has(.marca) nav:has(.mais) { padding-block: 8px 6px; margin-block: -2px 0; }`. Os comentários que dizem "48" passam a "46". Até 720 px não muda.

## Bordas
- entrada: factory com um milésimo do gasto, factory com gasto zero e nomes de 130 e 45 caracteres (tests/e2e/finops-acabamento.spec.ts, A-9 e A-10, eval_2; tests/unit/barras.spec.ts, BU-5, eval_1)
- legado: período sem execução continua só com título e frase; os outros dois cartões não ganham a frase (tests/e2e/finops-barras.spec.ts, BA-8, eval_2; tests/e2e/finops-acabamento.spec.ts, A-9)
- colisao: cartão aberto não desce o botão dos outros; "Limpar filtros" divide a linha com os sete campos (tests/e2e/finops-acabamento.spec.ts, A-9 e A-10, eval_2)
- tempo: a lista chega depois da página e a fonte termina de carregar antes da medida (tests/e2e/finops-acabamento.spec.ts, A-10, eval_2)
- falha: gasto nulo ou zero não vira barra; `largura` com maior 0 dá 0 (tests/unit/barras.spec.ts, BU-5, eval_1)
- real: a 1272 × 649 (fator 1,5), 1440, 1248, 1100, 984 e 390 px (tests/e2e/finops-acabamento.spec.ts; tests/e2e/logo-acende.spec.ts, LA-1; tests/e2e/barra-e-menu.spec.ts, A-5, eval_2)

## Ciclo anterior

- causa: o laco em Haiku mudou so o piso da barra e encerrou
- correcao: implemente TODOS os B-1 a B-6 seguindo Onde mexer; o comando de teste do worker so mostra o eval_1 (tipos e unidade), e TESTE=VERDE nao prova as telas do eval_2, que rodam depois: nao pare no piso da barra
- skill: factory-licoes

## Goal
Os três cartões terminam na mesma linha, "Sem factory" se explica, nada some nem é cortado no FinOps, e o alto do painel não rola.

## Context
- Contas: 1.189 de miolo dos filtros a 1272 − 100 do botão − 7 vãos de 16 = 977; 977 − 170 − 128 = 679 (189 para Buscar, 122 para cada um dos outros quatro). Margem e seta do campo: 37,5 px. Hoje o campo tem 91,75 px de texto e o nome pede 121.
- Barra: 1% do miolo de 363 px = 3,6 px; hoje o piso de 0,5 dá 1,8.
- Testes antigos ajustados (`testes.patch`): BU-5 (piso 1); UO-8 (`cortado: false`, título e nome inventado); OA-2 e OA-6 passam a usar nomes curtos (`curtas`), porque o dado deles tinha título e projeto compridos, que agora quebram; LA-1 ganha a largura 1100 e a área de toque.
- A página do FinOps é só em português (tarefa 197): a frase não entra em `src/i18n`; `Finops.tsx` e `Barras.tsx` não estão em nenhum `tests/fixtures/idioma/*.arquivos`.
- A frase é link depois do valor na mesma `li`: FT-1 usa o primeiro `button, a` da linha.
- Viabilidade ensaiada injetando o estilo pretendido no navegador (sem tocar em `src`): os testes novos, os antigos ajustados e o LA-1 passam.
- Os testes de tela usam o `.next` compilado. Dados inventados; o repositório é público.

## Open Questions
- Nenhuma.

## Success Criteria

```bash
# eval_1: tipos e unidade do piso da barra
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck && timeout 90 npx vitest run tests/unit/barras.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: as telas novas e as antigas que abrem o mesmo lugar (build e navegador, um por vez)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-acabamento.spec.ts tests/e2e/finops-barras.spec.ts tests/e2e/finops-tres-cartoes.spec.ts tests/e2e/ultimas-operacoes.spec.ts tests/e2e/operacoes-acabamento.spec.ts tests/e2e/logo-acende.spec.ts tests/e2e/barra-e-menu.spec.ts -g "\bA-9:|\bA-10:|BA-4:|BA-5:|BA-7:|BA-8:|TC-1:|TC-3:|TC-2 \(1272|UO-1:|UO-8:|OA-1:|OA-2:|OA-6:|LA-1:|\bA-5: de" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; a barra de quem gastou pouco tem piso de 1%"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "pé dos cartões, Sem factory, barra mínima, campo Factory, nomes inteiros, alto sem rolagem e as telas antigas do mesmo lugar"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 50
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
- supervisor: Iara | agentspec:architect:genai-architect
- worker: Ravi | especialista-telas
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
