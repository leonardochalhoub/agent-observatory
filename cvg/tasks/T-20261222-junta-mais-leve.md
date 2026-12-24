---
id: T-20261222-junta-mais-leve
title: "Ligar os agentes sem segurar a leitura das tarefas"
titulo: "A tarefa muda na hora também quando o painel liga os agentes"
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
  - src/server/derive.ts
creates_paths:
  - tests/unit/junta-mais-leve.spec.ts
source_note: "F18a junta-mais-leve"
created: 2026-12-24T19:44:14Z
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
accepted_at: 2026-12-24T19:52:45Z
evidence_refs: []

tests:
  paths:
    - tests/unit/junta-mais-leve.spec.ts
signed_off: true
signed_off_by: supervisor:Talita
signed_off_at: 2026-12-24T19:46:09Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cb2ef06bf3eb62e467c7925241cfc30255d4c0166ce42c34517175be5cffe195
accepted_tier: 1
accepted_attempt_id: 1bf68353-1ddd-4e45-bf78-fa114f84fd51
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cb2ef06bf3eb62e467c7925241cfc30255d4c0166ce42c34517175be5cffe195
acceptance_record_digest: sha256:bc7fa5648aa48d7825a01e84ff0106dd5ab117cd83c1938fc34cc36b6cbe632e
---
Papel: worker Otto | especialista-dados-ts.

# Ligar os agentes sem segurar a leitura das tarefas

## Pedido do dono
"aqui fala que está me esperando, mas nada está me esperando" (24/12, 14h36, na página de uma tarefa já respondida); "continua lá" (24/12, 14h45); "eu quero todas ao vivo, com opção de pausar" (23/12, 19h08).

O que falta: a primeira folha da tarefa (`painel-em-dia`) fez a leitura das conversas devolver a vez. Sobrou um trecho que segura tudo: `derive()`, que junta as execuções (quem chamou quem) numa transação só, sem devolver a vez. No painel de verdade ele levou de 22 a 41 s, de 2 em 2 minutos (medido em 24/12, das 16h15 às 16h33), e nesse tempo a situação das tarefas não anda. Metade do tempo vai em ler os mesmos resultados de ferramenta duas vezes e em percorrer listas inteiras para cada juiz e cada executor. Esta folha tira essas repetições. **O resultado é o mesmo, linha por linha:** nenhuma ligação, prova, papel ou julgamento muda. Não muda esquema do banco, não apaga linha nenhuma e mexe em um arquivo só.

## Behavior
- **B-1** — Numa volta de `derive()`, a consulta `FIRST_USER` roda uma vez só. A lista vai para quem a usa: a marca de juiz (`isVerifierPrompt`), `deriveDispatch` e `deriveJudges` [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-2** — `declaraNaHora` continua lendo só as mensagens das execuções dela (`e.run_id IN (…)`), com o resultado de hoje [pedido: "eu quero todas ao vivo, com opção de pausar"]
- **B-3** — Numa volta, os resultados de ferramenta que provam juiz e executor saem de **uma** consulta, com duas marcas por linha (`juiz` e `executor`). `deriveJudges` recebe as linhas marcadas `juiz`, e `deriveExecutors`, as marcadas `executor`: cada um vê exatamente as linhas que via, na mesma ordem [pedido: "continua lá"]
- **B-4** — Achar quem mostrou o parecer de um juiz olha só os resultados em que algum parecer começa com as mesmas 30 letras, e neles confere o bloco inteiro, como hoje [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-5** — Achar o executor que o registro da folha cita pela pasta é uma busca num mapa por `cwd`, montado uma vez por volta [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-6** — Achar o supervisor pela folha (`proveByFolha`) olha só as sessões do repositório daquela linha, achadas uma vez por repositório e por nome de projeto [pedido: "aqui fala que está me esperando, mas nada está me esperando"]
- **B-7** — Os instantes dos comandos de uma sessão (`BASH_CALLS`) viram milissegundos uma vez, ao ler, e não a cada comparação [pedido: "aqui fala que está me esperando, mas nada está me esperando"]

## Onde mexer (só `src/server/derive.ts`)
1. **Primeira mensagem (B-1, B-2).** `interface Primeira { run_id: number; body: string }`. Em `derive`, `const primeiras = q(FIRST_USER()) as Primeira[]` antes do laço que marca `run.verifier`, e o laço passa a usá-la. `despachados(primeiras: Primeira[], byId)` perde `db` e `so`. `deriveDispatch` e `deriveJudges` ganham `primeiras` como último parâmetro. Em `declaraNaHora`, a consulta filtrada fica ali: `FIRST_USER(" AND e.run_id IN (SELECT value FROM json_each(?))")` com `JSON.stringify([...so])`.
2. **Uma leitura só (B-3).** `CALLER_RESULTS` e `EXECUTOR_RESULTS` viram `PROVAS`:
   ```sql
   SELECT tr.run_id, tc.ts AS called, tr.ts AS returned, tr.body,
       tr.body LIKE '%CHECK_VERIFY=%' OR tr.body LIKE '%TASK_LOOP=%' OR tr.body LIKE '%cvg-wt-%' AS juiz,
       tr.body LIKE '%cvg-wt-%' OR tr.body LIKE '%cvg/execution/T-%' OR tr.body LIKE '%TASK_LOOP=%' OR tr.body LIKE '%FUNDO=%' OR tr.body LIKE '%worktree removed%' AS executor
     FROM event tr LEFT JOIN event tc ON tc.ref = tr.ref AND +tc.run_id = tr.run_id AND tc.type = 'tool_call'
     WHERE tr.type = 'tool_result' AND (tr.body LIKE '%cvg-wt-%' OR tr.body LIKE '%TASK_LOOP=%' OR tr.body LIKE '%CHECK_VERIFY=%'
       OR tr.body LIKE '%cvg/execution/T-%' OR tr.body LIKE '%FUNDO=%' OR tr.body LIKE '%worktree removed%')
   ```
   `interface Prova extends Result { juiz: number; executor: number }`. Em `derive`, logo antes de `deriveJudges`: `const provas = (q(PROVAS) as Prova[]).filter((r) => !isJudge(byId.get(Number(r.run_id))!))`. `deriveJudges` recebe `provas.filter((r) => r.juiz)`, e `deriveExecutors`, `provas.filter((r) => r.executor)`; as consultas de dentro deles saem.
3. **Parecer (B-4), em `deriveJudges`.** Constantes `PARECER = "reasoning    "` (quatro espaços) e `COMECO = 30`; o `block` usa `PARECER`. Depois de `pareceres`, um `Map<string, Result[]>`: para cada resultado, cada posição em que `PARECER` aparece dá a chave `body.slice(i, i + COMECO)`; um resultado entra uma vez só por chave. `seen` troca `pareceres.filter(…)` por `(porComeco.get(block.slice(0, COMECO)) ?? []).filter(…)`, com as mesmas duas condições.
4. **Registro (B-5), em `deriveRegistro`.** `porPasta: Map<string, Run[]>` com as execuções que têm `cwd` e passam em `isLoopExecutor`, montado antes do laço dos registros.
5. **Folha (B-6).** Uma função `supervisoresPorRepositorio(byId)` devolve `(linha: Run) => Run[]`. Ela separa uma vez as sessões `claude-code` que não são subagente, têm `cwd` e estão fora de `cvg-wt-` e `cvg-judge-`; e guarda, por `${linha.cwd}\n${linha.project}`, as que estão no repositório (`cwd` igual, ou começando com `repo + "/"`) ou no workspace (`/orca/workspaces/<projeto>/`). `proveByFolha` recebe essa função no lugar de `byId` e filtra só o resto: não é a própria execução, e a janela cobre a do executor.
6. **Comandos (B-7).** `interface Comando { called: number; returned: number }`, em ms, `NaN` sem instante. `comandosDe` converte ao ler; `sessaoDoBot` compara direto.

## Armadilhas
- Use `LIKE`, como está: `instr` foi medido e é mais lento aqui (5,3 s contra 2,0 s).
- `COMECO` precisa ser menor que o menor bloco possível: `"reasoning    "` (13) + 1 letra + `"\nCHECK_VERIFY=UPHELD"` (20) = 34. Com 30, um parecer de uma letra ainda é achado (JL-5, "curto").
- `(tr.body LIKE …) AS juiz` vem `0`, `1` ou `null`; `filter((r) => r.juiz)` serve aos três.
- `tr.body` nulo não entra em nenhuma das duas, como hoje.
- A ordem das linhas importa em `deriveExecutors` (o primeiro que prova dá o texto da prova): `filter` a mantém. Não ordene nada.
- `Date.parse("")` é `NaN`, e toda comparação com `NaN` é falsa: é o que o código de hoje já faz.
- Não mexa em `proveExecutor`, `proveByComando`, `indiceDe`, `READY_RESULTS` nem em `papel.ts`. Não crie arquivo, trava, cache entre voltas nem `await` dentro de `derive`.
- Comentário só onde o porquê não se vê, em português, no tom dos que já existem.

## Context
O teste `tests/unit/junta-mais-leve.spec.ts` (JL-1 a JL-5) já está escrito e provado pelo coordenador: num rascunho, os cinco passam (a cena mais longa leva 1,0 s de processador); no código de hoje, quatro caem e o JL-5, que confere as ligações, passa. Na cópia do banco de verdade o rascunho deu as mesmas 6.058 ligações, 8.843 execuções e 991 julgamentos, em 13,0 s de processador contra 21,5 s. Os 16 arquivos de teste antigos desta etapa passam no rascunho sem mudança.

## Goal
Uma volta de `derive()` gasta cerca de 40% menos processador na base de verdade e deixa as mesmas ligações: a situação das tarefas volta a andar dentro dos 30 segundos prometidos.

## Mensagens esperadas na base (antes da mudança)
- JL-1 `leituras de todos os resultados: expected 2 to be 1`.
- JL-2, JL-3 e JL-4 `ms de CPU de uma volta com …: expected <5.000 a 9.000> to be less than 2000`.
- JL-5 já passa: as ligações não mudam.

## Bordas
- entrada: parecer de uma letra, e parecer que a ferramenta cortou no meio, ligam como hoje (tests/unit/junta-mais-leve.spec.ts, JL-5 "curto" e "cortado", eval_1)
- legado: comando e execução sem instante não ligam, como hoje (tests/unit/dispatch.spec.ts e tests/unit/ligar-por-comando.spec.ts, eval_1)
- colisao: pareceres que começam com as mesmas 40 letras, o mesmo parecer de dois juízes e o mesmo parecer mostrado por duas sessões (JL-5 "ig1", "ig2", "rep1", "dois", eval_1)
- tempo: parecer mostrado antes de o juiz acabar não liga; mostrado só depois, liga como inferida (JL-5 "depois", eval_1)
- falha: resultado com o parecer certo e o veredito trocado não liga (JL-5 "veredito", eval_1)
- real: cenas do tamanho do banco de verdade: 700 juízes e 2.800 pareceres, 6.000 sessões com 1.500 executores no registro, 1.000 executores com 6.500 sessões (JL-2 a JL-4, eval_1)

## Success Criteria

```bash
# eval_1: tipos, o teste novo e os 16 arquivos antigos desta etapa (unidade; até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/junta-mais-leve.spec.ts tests/unit/derive-espacado.spec.ts tests/unit/derive-folga.spec.ts tests/unit/derive-leve.spec.ts tests/unit/dispatch.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/juiz-faltando.spec.ts tests/unit/juiz-sessao.spec.ts tests/unit/ligar-executores.spec.ts tests/unit/ligar-por-comando.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/quem-chamou-rapido.spec.ts tests/unit/quem-chamou.spec.ts tests/unit/supervisor-na-hora.spec.ts tests/unit/tipo-juiz.spec.ts tests/unit/todos-com-especialista.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; uma leitura só dos resultados e das primeiras mensagens; três cenas do tamanho real dentro do limite de processador; e as mesmas ligações nos casos difíceis e nos testes antigos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 4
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
eval_1
```

## Papéis
- supervisor: Talita | agentspec:architect:genai-architect
- worker: Otto | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, os testes

## Open Questions
(none)
