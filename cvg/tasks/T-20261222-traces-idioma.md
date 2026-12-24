---
id: T-20261222-traces-idioma
title: "A lista de Traces e a página de um trace em três idiomas, com papéis, modelo e números no padrão"
titulo: "Traces em três idiomas"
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
  - src/components/TraceNaOrdem.tsx
  - src/app/traces/page.tsx
  - src/server/traces.ts
  - src/server/factories.ts
  - src/i18n/traces.json
  - src/i18n/principal.json
  - src/i18n/desempenho.json
  - src/i18n/listas.json
  - tests/e2e/trace-cabecalho.spec.ts
  - tests/e2e/traces-estatisticas.spec.ts
  - tests/e2e/traces-filtros-mais.spec.ts
  - tests/e2e/traces-filtros.spec.ts
  - tests/e2e/traces-idioma.spec.ts
  - tests/e2e/traces-nomes.spec.ts
  - tests/e2e/traces-tabela.spec.ts
  - tests/fixtures/aprendeu-textos.json
  - tests/fixtures/idioma/principal.json
  - tests/fixtures/idioma/traces.arquivos
  - tests/fixtures/idioma/traces.json
  - tests/unit/factories-selos.spec.ts
  - tests/unit/factories.spec.ts
  - tests/unit/listas-frases.spec.ts
  - tests/unit/traces-nomes.spec.ts
creates_paths: []
source_note: "F18a traces-idioma"
created: 2026-12-24T14:44:06Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/e2e/traces-idioma.spec.ts
signed_off: true
signed_off_by: supervisor:Antônia
signed_off_at: 2026-12-24T14:50:37Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0f8d48d1d9f8ce05f73d4c14eb66b68ad19e4d79d843764335f2110dbc18226e
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# A lista de Traces e a página de um trace em três idiomas, com papéis, modelo e números no padrão

## Pedido do dono
"você troca a bandeira e o painel inteiro muda" (SPEC_F79, parte 2 de 5). Pedidos literais do chat do Professor, 22/12 a 23/12/2026: "adicione a seu lado esquerdo toggle pt-br/spanish spain/english usa with flags, que traduza tudo, menos os inputs do usuário e os traces etc. toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12, 21h11); "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si" (23/12, 11h08); "sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (23/12, 16h10); "toda a UI precisa estar de acordo com o padrão numérico" (23/12, 17h26); "Se é Beatriz, então é SUPERVISORA em PT-BR . precisa seguir e manter padrões" (23/12, 17h29).

Medido em 24/12/2026 contra o `painel-v1` (base `6d7886d2`): a lista de Traces e a página de um trace ainda escrevem em português; `Estatísticas`, `Recorte atual`, `Papel: {valor}`, `Mostrar mais {n}`, `Taxa de erro` e os nomes de JUIZ são texto solto ou montado à mão. Papéis em minúsculas (`supervisor`, `worker`, `juiz`) na lista, no filtro, na pílula e no cabeçalho. O JUIZ sai como "Juiz (tipo não registrado) · …", com "Juiz" em minúsculas. A taxa de erro sai "5,0%" e o total de tokens usa uma casa só. Os pontos de partida do código estão em "Onde mexer".

## Behavior
- **B-1** — Todo texto da lista de Traces e da página de um trace sai pela tabela: pílulas, opções, colunas, ordens, estados, contagens, "Estatísticas", "Recorte atual", "Mostrar mais {n}", "Tentar de novo" e o botão "Mais detalhes". A chave é o texto em português, com as 64 frases de `197-traces.json` copiadas para `src/i18n/traces.json`. "0 erros" é `t("{n} erros", { n: 0 })`. Sem chave repetida entre as tabelas (ID-1) [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."]
- **B-2** — Agente, tarefa, projeto e o nome de trace são dado e entram cru. `tarefa(t)` e `projeto(t)` traduzem por dentro, só a reserva ("sem tarefa", "tarefa não identificada", o motivo de `semProva`). A chamada que traduz a tarefa por cima, `traduz(tarefa(x))` em `TraceNaOrdem.tsx`, sai: hoje "Arrumar A e B" vira "Arrumar A and B" (o spec cita a linha 126; no painel-v1 ela está na 157) [pedido: "toda operação nunca pode ser traduzida"]
- **B-3** — Números da lista e da página seguem o idioma por `curto` (forma curta, 3 algarismos) e `porcento` (uma casa, sem casa fixa): tokens "9,7 bi" em português, "9.700 M" em espanhol, "9.7B" em inglês; taxa de erro "5%" em português (era "5,0%"), "5 %" em espanhol (com espaço antes do sinal), "5%" em inglês. Custo continua em `usd`, já coberto pela parte 1 [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-4** — SUPERVISOR, WORKER, SUB-WORKER, JUIZ e Agente saem por `NOME_DO_PAPEL` (`src/lib/papel.ts`, da folha 1) em todo texto da lista e da página: selo de papel, opções do filtro Papel, pílula "Papel: {valor}", "Agentes chamados" e o papel do cabeçalho. Em espanhol e inglês o papel sai pela tabela (JUIZ vira JUEZ e JUDGE, em `listas.json`). O valor da URL e do `<select>` (`papel=worker`, `#filtro-papel`) continua em minúsculas: só o texto da tela muda [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-5** — Nome de JUIZ, no servidor (`src/server/traces.ts`): "JUIZ de código e SQL · {tarefa}", "JUIZ de fidelidade dos números · {tarefa}" e "JUIZ (tipo não registrado) · {tarefa}"; sem tarefa, a reserva "JUIZ (tipo não registrado) · tarefa não identificada". Na tela, o nome só passa por `traduz` quando o papel é `juiz` e o nome começa com "JUIZ"; qualquer outro nome sai cru [pedido: "toda operação nunca pode ser traduzida"]
- **B-6** — O modelo da página de um trace fica em `<b>` com o nome curto (já é `<b>` em `TraceNaOrdem.tsx`, com o técnico no `title`); o nome e o esforço não mudam de idioma [pedido: "o nome do modelo quero sempre em negrito"]
- **B-7** — Em português, o que muda à vista é só: papéis em maiúsculas (B-4), o JUIZ e os nomes de JUIZ da B-5, a taxa sem casa decimal fixa (B-3) e o modelo em negrito na página (B-6). Todo o resto fica como está [pedido: "tradução é para todo o resto"]
- **B-8** — Trocar o idioma com filtro, ordem e rolagem na lista não muda os filtros da URL, a ordem da tabela nem a posição da página, e não refaz o pedido de dados só por causa da troca [pedido: "precisa traduzir tudo que é técnico"]
- **B-9** — Palavras a acertar nas tabelas prontas, nas três colunas: `principal.json`: "trace" → es "trace", "traces" → es "traces" (era "traza"/"trazas"); "factories trabajando ahora" e "Ver todas las factories" (era "factorías"); "Agentes sem supervisor conhecido" → "Agentes sem SUPERVISOR conhecido", com "Agentes sin SUPERVISOR conocido" e "Agents with no known SUPERVISOR". `desempenho.json`: "Costo:" → "Coste:" nas duas chaves de "Custo:". `listas.json`: "dashboard" → "panel" na frase "começou antes de o painel registrar quem chama quem" (en) [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]

## Onde mexer (arquivo e função)
1. `src/i18n/traces.json`: acrescentar as 64 chaves de `~/.local/share/agent-observatory-specs/frases/197-traces.json`, letra por letra. A mesma cópia já está em `tests/fixtures/idioma/traces.json` (150 chaves no total).
2. `src/components/Traces.tsx`: `COMPACTO` (linha 215) vira `curto`; `taxaErro` (linha 217) usa `porcento`; `Estatistica` e `Recorte` (linhas 232-247): "Estatísticas", "Recorte atual", "Traces", "Spans", "Tokens", "Custo", "Tempo total", "Taxa de erro" por `t`; `PapelSelo` (linha 119) mostra `NOME_DO_PAPEL`; o `Seletor` do Papel (linha 375) passa `nome={NOME_DO_PAPEL}` e `todos` por `t`; `Pilula` (linhas 412-413): `t("Papel: {valor}")` e `t("Tarefa: {titulo}")`, e o aria-label do × por `t("Remover filtro {nome}")`; `tarefa(t)` e `projeto(t)` (linhas 115 e 117) só traduzem a reserva; `trace-nome` (linha 141) passa por `traduz` só para JUIZ (B-5); "Mostrar mais" (linha 486) por `t("Mostrar mais {n}")`; `aria-label` e título da tabela por `t`.
3. `src/components/TraceNaOrdem.tsx`: linha 157 (`traduz(tarefa(x))`) sai (B-2); linha 106 (`data-dado="papel"`) e linha 175 (papel de "Agentes chamados") por `NOME_DO_PAPEL` (B-4); linha 109 mantém `<b>` no modelo (B-6); "Tentar de novo", "Mais detalhes" e "Agentes chamados" já estão em `t`.
4. `src/app/traces/page.tsx`: só se tiver texto de tela (título ou descrição); senão fica como está.
5. `src/server/traces.ts`: `SEM_TIPO` (linha 195) vira "JUIZ (tipo não registrado)"; `nomeDoJuiz` e `nomeResolvido` (linha 239) escrevem os nomes de JUIZ da B-5 e usam `NOME_DO_PAPEL` para o papel genérico.
6. `src/server/factories.ts`: linha 283 (`categoria: "temporaria"`, "Agentes sem supervisor conhecido") vira "Agentes sem SUPERVISOR conhecido". O spec citava a linha 250; no painel-v1 o texto está na 283.
7. `src/i18n/principal.json`, `src/i18n/desempenho.json`, `src/i18n/listas.json`: as trocas da B-9.

Total fora de `tests/`: 9 arquivos (Traces.tsx, TraceNaOrdem.tsx, page.tsx, traces.ts, factories.ts, traces.json, principal.json, desempenho.json, listas.json). Limite: 12.

## Armadilhas
1. `traduz` casa a frase inteira com as chaves: "Arrumar A e B" casa "{a} e {b}" e vira "Arrumar A and B". Dado nunca passa por `traduz` nem por `t`; só a reserva passa, por igualdade, dentro de `tarefa(t)`/`projeto(t)`.
2. "Filtros" é projeto, e também é chave de `finops.json` (folha 1). Por isso o projeto não passa por `traduz` em nenhum caminho: se passar, o nome do projeto vira "Filters" na tela.
3. O papel em maiúsculas é letra maiúscula no texto. A URL (`papel=worker`), o valor do `<select>` (`#filtro-papel`) e o `data-*` ficam em minúsculas.
4. Para não repetir chave: as 64 frases não estão em nenhuma tabela de hoje (conferido). "SUPERVISOR", "WORKER" e "JUIZ" já existem em `listas.json` e "Agente" em `finops.json` (folha 1). Não crie chave nova para papel.
5. `ID-4` (`tests/unit/idioma.spec.ts`) passa a varrer `src/components/Traces.tsx` (listado em `tests/fixtures/idioma/traces.arquivos`). Todo texto solto dele precisa de chave; "Traces" como rótulo de estatística precisa de chave própria.
6. A troca de idioma nos testes é `.dispatchEvent("click")` no radio: o clique do Playwright leva a página ao topo e a rolagem da TI-5 se perde.
7. `porcento` não escreve casa decimal quando o valor é inteiro: "5%", não "5,0%". `TE-1` e `TE-2` foram ajustados; o total de tokens "9,7 bi" não muda neste mock.
8. A lista de Traces mostra o modelo como "Sonnet 5.5 · low" sem negrito; a B-6 vale para a página, como no spec (F). Se a lista também deve ter negrito, é decisão de produto (ver Dúvidas no relatório).
9. Dependência: esta folha só entra no `painel-v1` depois de `finops-idioma` (folha 1), que cria `numero.ts`, `NOME_DO_PAPEL` e `finops.json`. Os testes escritos aqui contam com isso.

## Context
- Testes antigos que mudam (21 trocas, conferidas por contagem): `traces-filtros` (TF-1, TF-2, TF-3: opções, pílulas e papel do texto em maiúsculas); `traces-filtros-mais` (pílula "Papel: WORKER"); `traces-tabela` (TT-3: selo do papel); `traces-estatisticas` (TE-1 e TE-2: taxa "5%"); `traces-nomes` (tela: mock com "JUIZ"; unidade: `nomeResolvido` com "JUIZ de código e SQL"); `trace-cabecalho` (TC-1: "WORKER"); `factories-selos` e `factories` (unidade): "Agentes sem SUPERVISOR conhecido"; `listas-frases` (unidade): "panel" em en; `aprendeu-textos.json` (fixture de desempenho): "Coste:" em es.
- `traces-temperatura` não muda: as asserções são de temperatura, que já está na tabela, e nenhuma delas tem papel. Conferido, sem edição.
- Testes novos: `tests/e2e/traces-idioma.spec.ts` (TI-1 a TI-5), `tests/fixtures/idioma/traces.json` e `traces.arquivos`.
- Rodar também, sem mudança esperada: `tests/unit/desempenho-aprendeu.spec.ts`, `tests/unit/listas-frases.spec.ts`, `tests/e2e/trace-na-ordem*.spec.ts`, `tests/e2e/traces-acertos.spec.ts`, `tests/e2e/traces-cabe.spec.ts`. Se um deles quebrar por causa desta folha, avisar a SUPERVISORA antes de mexer no teste.
- Fora desta folha (folha 4, `papel(tipo, nome)`): os papéis de `Graph.tsx`, `Detail.tsx`, `RunTabs.tsx`, `Tabela.tsx`, `Timeline.tsx` e `Quadro.tsx`. Os testes `papel-estrutural-r`, `cartao-papel`, `execucao-cabecalho` e `tabela-b` continuam em minúsculas nesta folha.

## Goal
Trocar a bandeira na lista de Traces e na página de um trace muda os textos, os números, os papéis e os nomes de JUIZ, e mais nada. A varredura do anexo A, na prévia com dados inventados, acha zero texto, número ou papel fora do padrão nessas duas telas.

## Rótulos
- SUPERVISOR
- WORKER
- JUIZ
- Papel:
- Tarefa:
- Taxa de erro
- Agentes sem SUPERVISOR conhecido
- Mostrar mais

## Bordas
- entrada: projeto "Filtros", tarefa "Arrumar A e B" e agente "Aurora" saem iguais nos três idiomas (tests/e2e/traces-idioma.spec.ts TI-1 e TI-3); o valor de "Mostrar mais {n}" sai com o número inteiro, pelo lugar `{n}` (tests/e2e/traces-idioma.spec.ts TI-1).
- legado: resposta sem o campo `tarefa` continua com "sem tarefa", e papel que o painel não conhece sai como veio (tests/e2e/traces-nomes.spec.ts TNM-3; tests/unit/traces-nomes.spec.ts).
- colisao: trocar o idioma com filtro `papel=worker`, ordem por tokens e 400 px de rolagem mantém os três, e as linhas são as mesmas (tests/e2e/traces-idioma.spec.ts TI-5).
- tempo: n/a — a lista de Traces e a página de um trace não têm relógio nesta parte; o tempo é da parte 3.
- falha: a página de um trace que não carrega mostra "Não foi possível ler este trace." e "Tentar de novo" no idioma de agora (`TraceNaOrdem.tsx` linhas 304-305). Teste: n/a — pendente, não escrito nesta folha; a SUPERVISORA pode acrescentar um TI-6 com a rota de `/api/traces/9501` em 500.
- real: varredura do anexo A na lista e na página de um trace, com dados inventados, nos três idiomas e nas três janelas (tests/e2e/traces-idioma.spec.ts TI-1 e TI-2, por `confereTela`).

## Success Criteria

```bash
# eval_1: typecheck e três arquivos de unidade, um por vez (cada um precisa passar sozinho)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/traces-nomes.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/factories-selos.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
}
# eval_2: a lista e a página de um trace na tela, nos três idiomas e nas três janelas; e os testes antigos que mudam (cada arquivo sozinho com o build antes)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-idioma.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-cabecalho.spec.ts -g "TC-1" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-estatisticas.spec.ts -g "TE-1|TE-2" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-filtros.spec.ts -g "TF-1|TF-2|TF-3" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-tabela.spec.ts -g "TT-3" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-filtros-mais.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-nomes.spec.ts 2>&1 | tail -40 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: papel, JUIZ, números da taxa e do total, e a tabela de idioma sem chave repetida nem texto solto em Traces.tsx"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a lista e a página de um trace na tela, nos três idiomas, com filtro, ordem e rolagem mantidos; e os testes antigos que mudam (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 5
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
