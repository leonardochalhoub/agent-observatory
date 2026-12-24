---
id: T-20261222-factories-no-periodo-c2
title: "Aba Factories: tudo segue o período, Sem factory vira cartão e a principal mostra o registro dela"
titulo: "Factories no período"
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
  - src/app/api/runs/route.ts
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/components/Runs.tsx
  - src/components/Tarefas.tsx
  - src/lib/factories.ts
  - src/lib/period.ts
  - src/lib/tarefas-lista.ts
  - src/server/factories.ts
  - src/server/metrics.ts
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a factories-no-periodo"
created: 2026-12-24T03:29:54Z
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
accepted_at: 2026-12-24T04:11:00Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Manuela
signed_off_at: 2026-12-24T03:45:19Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a1351a6ef1ad9a4fce04d1c738e92a0e1dc54a823d969213557fa738ab2393ca
accepted_tier: 1
accepted_attempt_id: 2ddb8fe9-32fb-4cd6-9819-cfaa53fcc0a1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a1351a6ef1ad9a4fce04d1c738e92a0e1dc54a823d969213557fa738ab2393ca
acceptance_record_digest: sha256:3731b50daec1bbcb9385de9d65ae994f1e016d107d36e37903b4bbbb8c674bb1
---
Papel: worker Nina | especialista-telas.

# Factories no período (folha A) e atividade da Fábrica (folha B): o período vale para todo número, Sem factory é um cartão igual aos outros, e a Factory principal mostra o registro dela

## Pedido do dono
"na aba factories, mudando o filtro, algumas informações como o total de tarefas concluídas não se atualizam" (23/12), e "o sem factory está feio dentro da página de Factories como um todo. Ele precisa seguir o padrão. Considere 'Sem Factory' como uma factory" (23/12). Os itens "O que fica pronto" 1 a 6 vêm da mesma conversa (texto do dono, reescrito pelo task-architect).

Pronto pedido na tarefa: "Concluídas, agentes, custo, tokens e os três botões do cartão mudam juntos com o período"; "a lista que cada botão abre vem no mesmo período"; "o resto diz o período"; "A soma dos cartões bate com o topo"; "a ordem passa a ser fixa enquanto a página está aberta"; "a aba hoje só fala português".
Folha B: "A Factory principal aparece 'Parada há 9 dias' com gente trabalhando nela o dia todo"; "Corrija onde a execução ganha a factory".

## Behavior
Folha A: B-1 a B-6. Folha B: B-7 e B-8 (pedido da coordenação, 24/12: "a Factory principal aparece 'Parada há 9 dias' com gente trabalhando nela o dia todo").
- **B-1** — Concluídas, agentes, custo, tokens, os três atalhos de cada cartão e a lista que cada atalho abre mudam juntos com o período; a lista traz o mesmo número do cartão [pedido: "mudando o filtro, algumas informações como o total de tarefas concluídas não se atualizam"]
- **B-2** — O que é de agora ("em andamento", "esperando você", "trabalhando agora") diz "agora"; o que é do período diz o período, como "28 nesta semana" [pedido: "o resto diz o período"]
- **B-3** — "Sem factory" é um cartão igual aos outros, sempre o último, com os três atalhos filtrados pelo período, e entra na conta do topo ("N de M", com Sem factory no M) [pedido: "Considere 'Sem Factory' como uma factory"]
- **B-4** — A soma dos cartões bate com a faixa do topo: em andamento, esperando você e concluídas [pedido: "A soma dos cartões bate com o topo"]
- **B-5** — Com a página aberta, a ordem dos cartões não muda quando a tela se atualiza; se o servidor manda outra ordem, a tela segue a que já mostrava [pedido: "a ordem passa a ser fixa enquanto a página está aberta"]
- **B-7** — A atividade de cada factory (`ultimaAtividade`, e o estado "parada" em vez de "sem registro") considera também o fim das linhas da Fábrica (`fabrica_role`) dos repositórios dela. Essas linhas não entram em execuções, custo, tokens nem listas [pedido: "com gente trabalhando nela o dia todo"]
- **B-8** — Uma sessão citada como executor no registro (evento `registro`) de um repositório declarado, sem factory própria nem de quem a chamou, fica com a factory desse repositório. Sem citação, continua em `sem-factory` [pedido: "Corrija onde a execução ganha a factory"]
- **B-6** — Os textos da aba saem da tabela de idioma, nos três idiomas: "agora", "hoje", "nesta semana", "neste mês", "em 6 meses" e "Sem factory". O código chama `t("...")`, sem o texto em português solto; números só por `src/components/format.ts` [pedido: "a aba hoje só fala português"]

## Onde mexer (arquivo e função)
1. **`src/lib/period.ts`**: `PERIODOS`, `Periodo` e `lePeriodo` (lista única dos períodos da aba e das listas).
2. **`src/lib/tarefas-lista.ts`**: `intervalos` e `cruza` (: uma tarefa entra no período se algum dos seus trechos cruza o período.
3. **`src/server/factories.ts`**: `factories()` acrescenta `concluidas` por factory (tarefa `done` com fim dentro do período) e filtra `tarefas` pelo período; `listas` vem de `contaListas(db, sessoes, { from, to })`.
4. **`src/server/metrics.ts`**: `listRuns` ganha `trecho` (só na lista com página); `contaListas` ganha `trecho` opcional. Sem trecho, o comportamento é o de hoje.
5. **`src/app/api/runs/route.ts`**: lê `?periodo=` na lista com página, 400 para período desconhecido; `reply(..., request)` continua como está na base.
6. **`src/lib/factories.ts`**: `contagem` devolve só `andamento` e `esperando`; `noPeriodo` devolve `t("hoje")`, `t("nesta semana")`, `t("neste mês")`, `t("em 6 meses")` (a referência tem o texto em português aqui: é o que FP-3 recusa).
7. **`src/components/Factories.tsx`**: `Quantas` mostra o número e `t(...)` do período ou `t("agora")`; `todas = [...factories, sem]` com Sem factory por último; **ordem fixa** (B-5): guardar a ordem dos ids da primeira resposta em `useRef` e ordenar as respostas seguintes por ela (ids novos vão no fim). A referência não tem B-5.
8. **`src/components/Runs.tsx`**, **`src/components/Tarefas.tsx`**: leem `periodo` da URL e mandam para a API (o recorte `?factory=…&periodo=…` do atalho).
9. **`src/i18n/principal.json`**: textos novos no formato `"Português": ["Espanhol", "Inglês"]`; só o que falta (as chaves de período já existem).

## Onde mexer da folha B
10. **`src/server/factories.ts`, `factories()`**: a leitura de `runs` continua sem `fabrica_role`; uma segunda leitura das linhas `fabrica_role` alimenta só `ultima` (e `comRegistro`) da factory de cada uma (`dona.get(id)`). Não entram em `agentesAgora`, `sessoesDaFactory` nem nos números.
11. **`src/server/factories.ts`, `factoryDasExecucoes()`**: lê os eventos `registro` (com `run_id`); a repo da linha do registro é `repos.get(run_id)`; cada executor citado (`sessao` = `external_id`, ou `pasta` = `cwd` quando única) recebe a factory desse repo, se a factory dele não vier de um pai (`herdada`) nem do próprio repositório (`propria`). Não muda `derive.ts`.

Causa conferida no banco da prévia (coordenação): (1) `WHERE kind <> 'fabrica_role'` tira o registro de `ultimaAtividade`; (2) sessões `/tmp/cvg-wt-*` citadas no registro ficam com projeto `-tmp-cvg-wt-…` e caem em `sem-factory`, porque o supervisor não está no banco.

## Armadilhas
- A ordem que o servidor manda muda com a atividade mais recente (`ORDEM_ESTADO` e `porAtividade` em `src/server/factories.ts`). A tela é quem fixa a ordem (B-5), não o servidor.
- Mês é o padrão e fica fora da URL dos botões (`qs`), mas os atalhos sempre levam `periodo=` no endereço (AL-1 e FPE-1 esperam isso).
- Folha B: `trabalhando` continua só com execução de verdade (agentes agora). Uma factory cujo trabalho aparece só nas linhas `fabrica_role` fica "parada" com a atividade certa, não "trabalhando": é lacuna declarada, não decisão escondida.
- Os atalhos só viram link quando o número é maior que zero; zero não vira link.
- `concluidas` usa `terminadaEm ?? atualizadaEm`; tarefa `done` sem data não entra em período nenhum.
- Não mexer em `config/prices.json`, no esquema do banco, nem em `tests/` além dos arquivos de `touches_paths`.
- Sem factory não tem estado de factory: a página dela mostra "Parada há …" e o agora (FT-7), mas a faixa do topo a conta como factory.

## Context
Referência só de leitura, quase completa (falta B-5, B-7, B-8 e os textos com `t()`): `~/.local/state/obs-f36/hoje/src`, sobre a base 4f20f7b7. A sua base é mais nova: aplique as mudanças arquivo por arquivo, sem copiar por cima.

Testes: `tests/unit/factories-periodo.spec.ts` (FP-1 a FP-3, novo), `tests/e2e/factories-periodo.spec.ts` (FPE-1 e FPE-2, novo), e os três do protótipo já ajustados: `tests/unit/factories-tela.spec.ts` (FL-3), `tests/e2e/factories.spec.ts` (FT-2 a FT-10), `tests/e2e/atalhos.spec.ts` (AL-1). `tests/unit/factories.spec.ts` (FD-1 a FD-7) não muda e é regressão.

## Rótulos
- trabalhando agora
- Nenhuma tarefa ligada a ela ainda.

## Ciclo anterior

- causa: eval_2 sem as bibliotecas do navegador
- correcao: eval_2 exporta LD_LIBRARY_PATH do dev-env
- skill: factory-licoes

## Goal
Trocar o período da aba Factories muda todo número e toda lista juntos, e o que não é de nenhuma factory vira um cartão igual aos outros.

## Mensagens esperadas na base (medidas em 24/12, base 4f20f7b7)
- Folha B, `tests/unit/factories-principal.spec.ts`: FQ-1 `expected null to be '2026-12-15T12:00:00.000Z'` (a linha da Fábrica não entra em `ultimaAtividade`); FQ-2 `"citada": "sem-factory"` (esperado `principal`). A sessão sem citação passa na base, como controle.
- `tests/unit/factories-periodo.spec.ts`: FP-1 `expected [ undefined, undefined, …] to deeply equal [ 1, 1, 2, 3 ]` (sem `concluidas`); FP-2 `expected { execucoes: 3, traces: 3 } to deeply equal { execucoes: 1, traces: 1 }` (listas ignoram o período); FP-3 `t("agora") na aba` não encontrado.
- `tests/unit/factories-tela.spec.ts` FL-3: `contagem` ainda devolve `concluidas`.
- `tests/unit/factories.spec.ts` FD-1 a FD-7: passam na base e têm que continuar passando.
- E2E: não rodado nesta preparação (sem build, como pedido).

## Bordas
- entrada: período desconhecido segue 400 (FD-7 em `tests/unit/factories.spec.ts`, eval_1)
- legado: Execuções e Traces sem `periodo` continuam mostrando a lista inteira (`tests/e2e/listas-no-recorte.spec.ts`, eval_2)
- colisao: ordem nova do servidor com a página aberta (`tests/e2e/factories-periodo.spec.ts` FPE-2, eval_2)
- tempo: a semana começa na segunda; concluída de 18/12 não entra na semana (`tests/unit/factories-periodo.spec.ts` FP-1, eval_1)
- falha: tarefa `done` sem data não conta em período nenhum (eval_1, `tests/unit/factories-periodo.spec.ts`)
- entrada da folha B: executor citado sem `sessao` e sem pasta única fica em `sem-factory` (FQ-2, eval_1, lacuna: o caso ainda não tem teste)
- legado da folha B: a linha `fabrica_role` não soma execução, custo nem token (FQ-1, eval_1)
- colisao da folha B: executor já com factory de quem chamou não troca de factory por causa do registro (lacuna: sem teste ainda)
- real: textos em espanhol e inglês da tabela (`tests/unit/idioma-principal.spec.ts`, eval_1)

## Success Criteria

```bash
# eval_1: tipos e unidade (factories e textos da tabela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/factories-periodo.spec.ts tests/unit/factories-tela.spec.ts tests/unit/factories.spec.ts tests/unit/factories-principal.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2
}
# eval_2: a tela de verdade, com o build feito; só os casos que a mudança altera (número, texto, ordem, clique)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/factories-periodo.spec.ts tests/e2e/factories.spec.ts tests/e2e/atalhos.spec.ts -g "FPE-1|FPE-2|FT-2:|FT-3:|FT-7:|AL-1:"
}
```

Limite de navegador: 3 minutos para o eval_2. Se passar disso, o motivo fica escrito aqui antes da entrega.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: período (dia, semana, mês, 6 meses) nas contagens e nas listas, Sem factory, textos da tabela, atividade do registro da Fábrica e executor citado"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "tela: troca de período muda os números e os atalhos; agora e período nos rótulos; Sem factory por último e na soma; ordem fixa com aviso ao vivo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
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

## Papéis
- supervisor: Manuela | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
