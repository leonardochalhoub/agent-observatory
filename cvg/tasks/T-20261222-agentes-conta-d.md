---
id: T-20261222-agentes-conta-d
title: "A conta por agente no servidor, igual ao FinOps"
titulo: "Conta por agente no servidor"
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
  - src/server/metrics.ts
creates_paths:
  - src/server/agentes.ts
  - src/app/api/agentes/route.ts
source_note: "F18a agentes-conta"
created: 2026-12-25T06:01:16Z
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
accepted_at: 2026-12-25T06:23:25Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Yolanda
signed_off_at: 2026-12-25T06:19:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7d266ecbf3b6ba01345046f3aeb1812578984885c1936f4abfecba161e0d76a4
accepted_tier: 1
accepted_attempt_id: 5c844da4-c57d-4925-a59d-21a0c9ece314
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7d266ecbf3b6ba01345046f3aeb1812578984885c1936f4abfecba161e0d76a4
acceptance_record_digest: sha256:0974ae32222a3e7d07ddaf73307ef9e4ceab55259a305a9084c99d25c5bc84e2
---
Papel: worker Ada | especialista-dados-ts; leia a definição dela e atue como tal.

# A conta por agente no servidor, igual ao FinOps (308, parte 1b)

## Pedido do dono
"eu quero em algum lugar ter um ranking de agentes, com dados diversos", "Quero saber quais agentes temos, lista ordenada com filtro que pegue até metadados", "quais papéis são mais chamados", "tokens processados", "modelos usados", "temperaturas", "custos" e "tudo sobre nossos agentes" (dono, 24/12, perto das 21h20). Esta folha é só a conta no servidor e a rota; a lista, os rankings e o detalhe são as partes 2 e 3.

## Behavior
- **B-1** — Uma linha por especialidade e papel. O nome sem o prefixo de catálogo (`agentspec:<família>:<nome>` vira `<nome>`) junta as execuções; nome sem esse padrão fica como veio. Papel é o da regra `papeisDoGrafo` (Context) [pedido: "Quero saber quais agentes temos"]
- **B-2** — Catálogo nunca chamado no período aparece com `chamadas` 0, `chamadasModelo` 0, `tarefas` [], `tokens` zerados, `nanoUsd` 0, `papel` null, `tempo` null e `ultimaVez` null. É zero provado (o nome existe no catálogo e não houve execução no período), não falta de dado [pedido: "Quero saber quais agentes temos"]
- **B-3** — Quem não declarou especialidade tem uma linha por papel, com `especialidade` null e `semEspecialidade` true. Nunca soma com um agente nomeado [pedido: "tudo sobre nossos agentes"]
- **B-4** — `chamadas` é quantas vezes o agente foi chamado: as execuções da linha que começaram no período (é o que o dono pergunta em "quais papéis são mais chamados"); `chamadasModelo` são as chamadas de modelo do período (o `calls` do FinOps); `tarefas` são as tarefas do Orca (número e título) em que uma execução da linha trabalhou no período; `tokens` são entrada, saída, escrita de cache (curta e longa) e leitura de cache, a soma das chamadas, sem total inventado; `ultimaVez` é o `ts` da última chamada do período. Execução sem nenhuma chamada de modelo registrada deixa `tokens`, `nanoUsd` e `ultimaVez` null (sem dado), nunca zero [pedido: "tokens processados"]
- **B-5** — `nanoUsd` é a soma das chamadas com preço. Sem nenhuma com preço, `null`. `semPreco` conta as chamadas sem preço. Nunca zero no lugar de dado que falta [pedido: "custos"]
- **B-6** — `modelos` divide a linha por modelo: `[{ modelo, chamadas, nanoUsd, semPreco }]`; a soma das `chamadas` é a `chamadasModelo` da linha. Modelo ausente vira `"sem modelo"` [pedido: "modelos usados"]
- **B-7** — `temperaturas` divide a linha pelo `effort` de cada chamada: `[{ temperatura, chamadas, nanoUsd }]`; chamada sem `effort` vai para a linha `temperatura: null` (sem temperatura), nunca para um valor inventado [pedido: "temperaturas"]
- **B-8** — `tempo` é `medidas()` de `src/lib/medidas.ts`, em segundos, sobre uma medida por execução do período com chamadas: a união dos trechos das chamadas (uma pausa de até 10 min conta como trabalho, a regra de `trechosDe` e `duracaoUnida`). Duração zero não entra. Sem caso, `null` [pedido: "tudo sobre nossos agentes"]
- **B-9** — A soma das linhas bate com `finops()` no mesmo período e na mesma factory: `chamadasModelo` (o `calls` do `total`), tokens e `nanoUsd` (o `total` do FinOps) [pedido: "custos"]
- **B-10** — Só entram execuções e chamadas do período e da factory escolhida; `factory` vem de `donasDe(db).dona` da rota, e `"sem-factory"` é a factory das execuções sem dona [pedido: "com dados diversos"]
- **B-11** — A linha traz o que o filtro e o detalhe vão usar: `formas` (nome como veio, catálogo declarado e `chamadas` de cada forma), `descricao` e `origem` do catálogo (ou null), `projetos`, `factories` e `tarefas` [pedido: "filtro que pegue até metadados"]
- **B-12** — O catálogo sai do arquivo `OBS_AGENTES` (padrão `~/fabrica/agentes/indice.jsonl`), e só com `nome`, `especialidade` e `fonte`. Sem arquivo, `lerCatalogo` devolve `null` e a conta sai sem as linhas de zero [pedido: "Quero saber quais agentes temos"]
- **B-13** — `GET /api/agentes` aceita `period`, `from`, `to` e `factory` como o `/api/finops`; período que não existe é 400; a resposta é `{ rows, catalogoLido }` [pedido: "tudo sobre nossos agentes"]
- **B-14** — A ordem é: `chamadas` (execuções) do maior para o menor; empate: nomeados antes dos sem especialidade, depois por especialidade (ordem de `localeCompare`) e papel; catálogo nunca chamado por último [pedido: "lista ordenada"]

## Context
- Interface (`src/server/agentes.ts`): `contaDosAgentes(db, q, apoio)` com `q = { period, from?, to?, factory?, now }` e `apoio = { dona, tarefas, projetos, catalogo }`, onde `dona` é `Map<número, factory>`, `tarefas` é `{ numero, titulo, execucoes }[]` (a forma de `tarefasDoOrca`), `projetos` é `Map<número, nome>` (o `repositorios(db)` de `metrics.ts`) e `catalogo` é `{ nome, especialidade, fonte }[] | null`. A linha é `LinhaDoAgente`: `chamadas`, `chamadasModelo`, `tarefas`, `tokens`, `nanoUsd`, `semPreco`, `modelos`, `temperaturas`, `ultimaVez`, `tempo`, `formas`, `descricao`, `origem`, `projetos`, `factories`, `especialidade`, `papel`, `semEspecialidade`. Quem chama com o banco real é a rota, que passa esses dados já lidos. A função não chama `tarefasDoOrca` nem `donasDe`.
- Papel: `papeisDoGrafo(db, runs)` de `src/server/papeis.ts`, com `runs` com as colunas `id`, `role` e `papel` como estão, exatamente como o FinOps chama em `finops()`. A coluna `run.papel` é uma entrada da regra (marca de supervisor), não a resposta: a resposta é o que a regra devolve.
- Custo e tokens: `calls()` e `metric()` de `src/server/metrics.ts` (que passam a ser exportadas nesta folha) e `priceCall` de `pricing.ts`. Nenhuma outra conta de custo.
- Tempo: `trechosDe`, `duracaoUnida` (de `contas-tarefas.ts`) e `medidas` (de `src/lib/medidas.ts`, já existente).
- `finops()` devolve `total` com `calls`, `tokens` e `nanoUsd` direto (não há `.metric`).
- Testes: `tests/unit/agentes-conta.spec.ts` (AG-1 a AG-12 e AR-1, AR-2) usa só dados inventados e o banco de cada teste em pasta temporária. Os números de cada expectativa estão ao lado.

## Ciclo anterior

- causa: teste com erros de tipo que só aparecem com o módulo pronto
- correcao: tipos do teste corrigidos; mesmo código do c1
- skill: task-spec

## Goal
Quem abre a conta de agentes no servidor encontra uma linha por agente com chamadas (execuções), chamadas de modelo, tarefas, tokens, custo, modelos, temperaturas, última vez e tempo, e o total bate com o FinOps.

## Mensagens esperadas na base (`origin/painel-v1` de hoje, com os testes desta folha)
- Os 14 casos (AG-1 a AG-12, AR-1 e AR-2) caem com a mesma razão: `Error: src/server/agentes.ts não carrega: Cannot find module '/src/server/agentes' …`. Cada um cai pelo seu próprio `pronto()`, não por um erro de arquivo.

## Rótulos
Sem tela: nenhum texto novo, nenhuma chave em `src/i18n`.

## Bordas
- entrada: execução sem especialidade e sem chamada de modelo, como as da Fábrica sem uso (AG-1, AG-3, AG-5; eval_1); catálogo sem nenhuma execução no período vira zero provado (AG-2; eval_1)
- legado: `agentspec:<família>:<nome>` e o mesmo nome sem prefixo na mesma especialidade (AG-1 e AG-4); nome com dois-pontos que não segue o padrão (AG-11; eval_1)
- colisao: n/a — a conta só lê o banco e nunca escreve; não disputa com a ingestão
- tempo: pausa de 10 min cravados conta como trabalho, uma chamada só não tem tempo medido (AG-7; eval_1); chamada de 5 de novembro fora do período (AG-8; eval_1)
- falha: modelo sem preço deixa o custo null e conta `semPreco` (AG-5; eval_1); catálogo que não lê vira `null`, nunca lista vazia (AG-10; eval_1)
- real: a conta sobre o banco real bate com o FinOps no mesmo período (B-9): conferida na prévia depois do merge, com cópia do banco e sem publicar nada real; aqui, tests/unit/agentes-conta.spec.ts (AG-8) prova o mesmo com dados inventados

## Onde mexer (arquivo e função)
1. `src/server/metrics.ts`: exportar `calls` (a função que lê `usage` e precifica) e `metric` (a soma de um conjunto de chamadas). Nenhuma outra mudança nela.
2. `src/server/agentes.ts` (novo): `contaDosAgentes`, `nomeBase` (regra `^agentspec:[^:]+:(.+)$`), `lerCatalogo(caminho = process.env.OBS_AGENTES ?? ~/fabrica/agentes/indice.jsonl)` e o tipo `LinhaDoAgente`. A conta só usa `metric`, `calls`, `papeisDoGrafo`, `medidas`, `trechosDe` e `duracaoUnida`.
3. `src/app/api/agentes/route.ts` (novo): `GET` com a mesma leitura de período e factory de `src/app/api/finops/route.ts`; monta `apoio` com `donasDe(db).dona`, `tarefasDoOrca(db)`, `repositorios(db)` e `lerCatalogo()`; devolve `{ rows, catalogoLido }` com `catalogoLido = lerCatalogo() !== null`.

## Armadilhas
- A linha de cada agente é a soma das execuções e das chamadas de modelo de cada execução dela. Não some por tarefa nem por factory fora do filtro.
- Não leia `~/fabrica/factories.yaml` nos testes: a rota usa `OBS_FACTORIES`, e o teste aponta para um arquivo que não existe.
- Nada de zero no lugar de dado: tokens, custo e última vez de execução sem chamada de modelo são `null`; zero só para catálogo nunca chamado (zero provado).
- `papeisDoGrafo` precisa da mesma entrada que o FinOps; não copie a regra para dentro de `agentes.ts`.
- O catálogo é lido de um arquivo do dono. Nada do conteúdo dele entra em teste, commit ou log: os testes escrevem o seu próprio arquivo com nomes inventados.

## Success Criteria

```bash
# eval_1: tipos e a conta por agente (unidade), com o total igual ao FinOps; até 2 min no total (80 s de tipos e 40 s de unidade)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export FABRICA_VAGAS=8 FABRICA_VAGAS_PROJETO=8 && timeout 80 npm run typecheck 2>&1 | tail -40 && timeout 40 npx vitest run tests/unit/agentes-conta.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conta por agente no servidor: linhas, zeros, sem especialidade, tokens, custo, modelos, temperaturas, tempo, total igual ao FinOps, catálogo e rota (unidade e tipos)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 15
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

## Do-Not-Touch
- `src/lib/medidas.ts` e `src/server/contas-tarefas.ts` (são da parte 1a, `agentes-medidas`)
- `src/lib/relatorios.ts`
- `src/server/tarefas.ts`, `src/server/factories.ts`, `src/server/pricing.ts`, `src/server/db.ts` e `src/server/runtime.ts`
- `src/server/papeis.ts`
- `src/app/api/finops/route.ts`
- `config/prices.json` e `config/observatory.json`
- `src/components/` e `src/i18n/` (esta folha não tem tela)

## Papéis
- supervisor: Yolanda | agentspec:architect:genai-architect
- worker: Ada | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Open Questions
(none)
