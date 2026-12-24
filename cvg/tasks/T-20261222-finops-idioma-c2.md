---
id: T-20261222-finops-idioma-c2
title: "O FinOps em três idiomas, com números, papéis em maiúsculas e modelo em negrito"
titulo: "FinOps em três idiomas"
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
  - src/lib/idioma.ts
  - src/lib/dias.ts
  - src/lib/papel.ts
  - src/components/Finops.tsx
  - src/components/Barras.tsx
  - src/components/DiaADia.tsx
  - src/components/UltimasOperacoes.tsx
  - src/components/CappedRemoto.tsx
  - src/components/Factories.tsx
creates_paths:
  - src/i18n/finops.json
  - src/lib/numero.ts
source_note: "F18a finops-idioma"
created: 2026-12-24T13:22:13Z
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
accepted_at: 2026-12-24T14:15:56Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Antônia
signed_off_at: 2026-12-24T14:05:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4635882c4e24060d94453e42b0d7e08d988cd35db6471124fae3b5c4b5317d08
accepted_tier: 1
accepted_attempt_id: 689f6a38-ba42-4eec-ab8f-9919b01cda41
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4635882c4e24060d94453e42b0d7e08d988cd35db6471124fae3b5c4b5317d08
acceptance_record_digest: sha256:10efb4b8582427a1494de3da791805e024855588f63f444c12a73c43677243df
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# O FinOps em três idiomas, com números, papéis em maiúsculas e modelo em negrito

## Pedido do dono
"você troca a bandeira e o painel inteiro muda" (SPEC_F79, parte 1 de 5). Pedidos literais do chat do Professor, 22/12 a 23/12/2026: "adicione a seu lado esquerdo toggle pt-br/spanish spain/english usa with flags, que traduza tudo, menos os inputs do usuário e os traces etc. toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12, 21h11); "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si" (23/12, 11h08); "sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (23/12, 16h10); "toda a UI precisa estar de acordo com o padrão numérico" (23/12, 17h26); "Se é Beatriz, então é SUPERVISORA em PT-BR . precisa seguir e manter padrões" (23/12, 17h29).

Medido em 24/12/2026 contra o `painel-v1` (base `a67bba5a` na conferência): ainda em português, cerca de 70 textos do FinOps; em inglês, 110 números no formato do português (F1); papéis em minúsculas nos filtros e sem negrito no modelo de 15 lugares (F1). Os pontos de partida do código estão em "Onde mexer".

## Behavior
- **B-1** — Todo texto do FinOps sai na língua da bandeira, inclusive `<h1>`, `aria-label`, `title` e a opção de select. Nada corta nem ganha linha a mais em 1248, 984 e 390 px. Projeto, factory, tarefa e o título de operação são dado e não mudam [pedido: "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si"]
- **B-2** — Número do FinOps sai de um lugar só, `src/lib/numero.ts`: `curto(n)` (forma curta, 3 algarismos) e `porcento(p)` (uma casa). Em português: "1,25 mil", "13,2 mi", "98,1%"; em espanhol: "13,2 M", "1.580 M", "98,1 %"; em inglês: "1.25K", "13.2M", "98.1%". O valor é a mesma conta, só a escrita muda [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-3** — Dinheiro, contagem, tokens e eixo do gráfico do FinOps seguem o idioma: "US$ 3.386,14" em português e espanhol, "US$ 3,386.14" em inglês. Eixo `US$` a partir de 1 milhão usa `curto` ("US$ 200 mi", "US$ 200 M", "US$ 200M"); "<1%" em qualquer idioma vira "<" + `porcento(1)` [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-4** — Datas da tela (`period-label`, "dados desde", rótulo de balde e o "conferida") passam por `datas`. Em inglês, o intervalo "conferida de" leva o mês no começo ("from 12/01 to 12/03/2026"); em português e espanhol leva só o dia quando o mês é o mesmo [pedido: "precisa traduzir tudo que é técnico"]
- **B-5** — SUPERVISOR, WORKER, SUB-WORKER e JUIZ aparecem em maiúsculas em todo texto do FinOps, em todos os idiomas; "Agente" segue como "Agente" (es) e "Agent" (en) [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]. O valor do filtro (`papel=worker`) continua em minúsculas: só o texto da tela muda
- **B-6** — O nome do modelo fica em `<strong>` com peso 600 em "Últimas operações" (coluna e detalhe). Nos três cartões de barras, todo nome fica em 600 e todo número em 400 [pedido: "o nome do modelo quero sempre em negrito"]
- **B-7** — No português, o que muda à vista é só: papéis em maiúsculas, o negrito do modelo e a opção do filtro Factory "Todas" (no lugar de "Todos"). Nada mais [pedido: "tradução é para todo o resto"]
- **B-8** — O nome de projeto ou factory é dado: entra cru, nunca por `traduz`. Só as quatro reservas que o servidor escreve no lugar de projeto ("cópia temporária", "tarefa não identificada", "não registrado", "pasta temporária sem folha registrada") passam por `t`, por igualdade [pedido: "toda operação nunca pode ser traduzida"]
- **B-9** — "custo" com fonte parcial sai como número com espaços que não quebram e, à parte, `t("parcial ({n} sem dado)", { n })`. O mesmo no balão do gráfico (DiaADia) e em "Últimas operações" [pedido: "precisa traduzir tudo que é técnico"]

## Onde mexer (arquivo e função)
1. `src/lib/numero.ts` (novo): `curto(n)` = `n.toLocaleString(localAtual(), { notation: "compact", maximumSignificantDigits: 3, useGrouping: "always" })`; `porcento(p)` = `(p / 100).toLocaleString(localAtual(), { style: "percent", maximumFractionDigits: 1 })`. `localAtual()` vem de `src/lib/idioma.ts`.
2. `src/i18n/finops.json` (novo): cópia de `~/.local/share/agent-observatory-specs/frases/197-finops.json` sem "Ver todos ({n})", que já está em `spec.json` (ID-1 recusa a repetição). São 108 chaves. Copie, não redija. A mesma tabela é `tests/fixtures/idioma/finops.json`.
3. `src/lib/idioma.ts`: `finops` entra em `TEXTOS` com as outras tabelas.
4. `src/lib/dias.ts`: `rotuloContagem` sai e `rotuloUsd`/`fatia` passam por `curto` e `porcento`; `fatia` abaixo de 1 escreve `"<" + porcento(1)`; `NOME_DO_BALDE` vira `Record<Bucket, { titulo: string; usd: string; chamadas: string; tokens: string; curso: string }>`, com as frases inteiras da tabela: day = "Dia a dia", "Equivalente em API por dia", "Chamadas por dia", "Tokens novos por dia", "Hachurado = dia em curso"; hour e week iguais, com as chaves da tabela.
5. `src/lib/papel.ts` (já existe): `NOME_DO_PAPEL`: `supervisor` → SUPERVISOR, `worker` e `executor` → WORKER, `sub-worker` → SUB-WORKER, `juiz` → JUIZ, `agente` → Agente. Sai por `t`. O papel com gênero, `papel(tipo, nome)`, é da parte 4: não entra aqui.
6. `src/components/Finops.tsx`: `custoDoCartao` (linha 58) deixa de procurar a palavra " parcial" e vira estrutura (número + `t("parcial ({n} sem dado)")`); `conferida` (linha 37) e `bucketLabel` passam por `datas`; `{data.range.label}` (linha 359) e "dados desde" (linha 361) passam por `datas(traduz(...))`; `<option value="">Todos</option>` do filtro Factory vira `t("Todas")` (o projeto segue "Todos"); `De` e `Até` levam `lang={IDIOMAS[idioma].lang}`; a lista de projetos mantém "Todos (projeto)" só se o nome real for "Todos".
7. `src/components/Barras.tsx`: `parcial` (linha 41) e `title` (linha 37, 84, 98) passam por `t`; nome em 600, número em 400.
8. `src/components/DiaADia.tsx`: `NOME_DO_BALDE` nas frases (linha 63), `Hachurado = {…}` (linha 176) vira a frase inteira; `soma` (linha 90) usa `t("parcial ({n} sem dado)")`; o eixo (linha 230) usa `rotuloUsd`/`rotuloContagem` do novo `curto`.
9. `src/components/UltimasOperacoes.tsx`: `PAPEL` (linha 35) sai, passa a ser `NOME_DO_PAPEL` (linha 311, opções do filtro Papel); `rotuloContagem` (linha 6, 66) vira `curto`; `<option value="">Todos</option>` do filtro Factory (linha 298) vira `t("Todas")`; o modelo em `<strong>` com peso 600 (linha 96); "parcial" (linha 106) passa por `t`.
10. `src/components/CappedRemoto.tsx`: textos de "Ver tudo" e "parcial" que o componente monta passam por `t`.
11. `src/components/Factories.tsx`: `tokensCurtos` (linha 26) usa `curto`; `data.range.label` (perto da 223) já passa por `datas(traduz(...))`, o padrão do arquivo.
12. Testes: `tests/unit/numero.spec.ts` (novo), `tests/unit/dias.spec.ts` (ajuste), `tests/fixtures/idioma/finops.json` e `finops.arquivos` (novos), `tests/e2e/finops-idioma.spec.ts` (novo), `tests/e2e/finops-tres-cartoes.spec.ts` (TC-3: "Todos" → "Todas"), `tests/e2e/procedencia.spec.ts` (E-PROV: `finops-fontes` entra na lista de isentos, só no teste).

## Armadilhas
1. `traduz` só recebe texto do site, nunca dado. Ele casa a frase inteira com as chaves: "{a} e {b}" é uma delas, e um título com " e " perderia o "e" (F4). Onde o texto pode ser um ou outro, a escolha é feita antes.
2. Texto que vem pronto do servidor passa por `traduz`, não por `t`. Texto com número dentro precisa do lugar `{n}`.
3. O papel em maiúsculas é letra maiúscula no texto, não `text-transform`: leitor de tela e cópia levam o texto. O valor da API e do endereço continua minúsculo.
4. Frase não se monta por pedaço. As únicas divididas são as que têm a mesma ordem nos três idiomas: a fatia seguida de " do equivalente", e os textos com `{n}` no meio.
5. `ID-4` (`tests/unit/idioma.spec.ts`) recusa texto solto no JSX dos arquivos de `tests/fixtures/idioma/finops.arquivos`. Antes de a folha verde, cada texto novo de tela tem chave na tabela.
6. Dicas, eixos e legendas dos gráficos são desenhados pela biblioteca: a varredura olha também o `svg`.
7. Dentro de `<select>` o navegador não deixa pôr negrito: opção de modelo não conta na regra do negrito. A regra vale para `<strong>` na lista e nos cartões.
8. No máximo 12 arquivos fora de `tests/` por folha: esta tem 11 (9 existentes, 2 novos).
9. O repositório é público: nos testes, tarefas, agentes e factories são inventados ("Aurora", "Filtros", "Arrumar A e B"). Nenhum número real, nenhum caminho pessoal.
10. "Todas" já existe em `desempenho.json` (["Todas", "All"]): é chave reaproveitada, não nova. "Ver todos ({n})" já existe em `spec.json`: fica de fora de `finops.json`.

## Context
- Testes antigos que mudam: `finops-tres-cartoes` (TC-3, "Todos" → "Todas" na opção Factory); `dias.spec.ts` (o português continua igual; ganha espanhol e inglês; `rotuloContagem` vira `curto`); `procedencia` (E-PROV, só o teste, causa em `~/.local/state/obs-f18a/fechar/VERMELHOS_CONHECIDOS.md`).
- Rodar também, sem mudança esperada: `finops-acabamento`, `finops-barras`, `finops-tabelas`, `factories-*`. Se um deles quebrar por causa desta folha, avisar a SUPERVISORA antes de mexer no teste.

## Ciclo anterior

- causa: teste errado: o auxiliar de idioma e o FI-1 foram corrigidos depois da assinatura
- correcao: rodar o teste novo contra um código antes de assinar; conserto de auxiliar entra no contrato
- skill: factory-licoes

## Goal
Trocar a bandeira no FinOps muda os textos, os números, os papéis e as datas, e mais nada. A varredura da parte 5 passa a achar zero coisa fora do padrão nesta tela.

## Rótulos
- Todas
- Worker
- parcial

## Bordas
- entrada: projeto "Filtros", tarefa "Arrumar A e B", factory "Aurora" e valor "{n}" no dado saem iguais nos três (tests/e2e/finops-idioma.spec.ts FI-3; tests/unit/numero.spec.ts).
- legado: resposta antiga sem `rowsTotal` ou sem a tarefa continua como hoje; papel que o painel não conhece sai como veio (tests/unit/dias.spec.ts; tests/e2e/finops-tres-cartoes.spec.ts).
- colisao: trocar a bandeira com lista rolada, filtro e período não pede `/api/finops` de novo (tests/e2e/finops-idioma.spec.ts FI-2).
- tempo: n/a — sem relógio nesta parte; a sigla e o relógio são da parte 3
- falha: n/a — sem I/O nem gravação nova; a tela de erro já existente não muda de regra
- real: varredura do anexo A nas telas do FinOps, com os dados da prova, nos três idiomas e nas três janelas (tests/e2e/finops-idioma.spec.ts FI-1).

## Success Criteria

```bash
# eval_1: typecheck e os três arquivos de unidade, um por vez (cada um precisa passar sozinho)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/numero.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/dias.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
}
# eval_2: o FinOps na tela, nos três idiomas e nas três janelas; TC-3 e E-PROV; cada arquivo sozinho com o build antes
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-idioma.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-tres-cartoes.spec.ts -g "TC-3" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/procedencia.spec.ts -g "E-PROV" 2>&1 | tail -40 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: o numero, o eixo e a fatia nos três idiomas, e a tabela do FinOps sem chave repetida"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-7]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "o FinOps na tela nos três idiomas, a lista com papel, modelo e projeto, e as duas provas antigas que abrem o FinOps (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4, B-5, B-6, B-8, B-9]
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
- supervisor: Antônia | agentspec:architect:genai-architect
- worker: Lara | especialista-telas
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
