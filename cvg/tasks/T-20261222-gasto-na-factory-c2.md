---
id: T-20261222-gasto-na-factory-c2
title: "O gasto de uma tarefa aparece na factory dela"
titulo: "Gasto da tarefa na factory dela"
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
  - src/server/factories.ts
  - src/server/recorte.ts
  - src/server/quadro.ts
  - src/server/desempenho.ts
  - src/server/agile/arvore.ts
creates_paths: []
source_note: "F18a gasto-na-factory"
created: 2026-12-24T12:20:29Z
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
accepted_at: 2026-12-24T12:45:41Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-24T12:38:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ce3cee0481e31551a30808e3c2c42ccdaa095eedc28d9f2499c0fd109f840390
accepted_tier: 1
accepted_attempt_id: 8fdb9a0a-3971-4d78-a39e-194a73b107e6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ce3cee0481e31551a30808e3c2c42ccdaa095eedc28d9f2499c0fd109f840390
acceptance_record_digest: sha256:c12bf96f8fdfac81540dd0cc6552f4bff1122b4541e8c22dc5e1b9e7dfb4f0e9
---
Papel: worker Caio | especialista-dados-ts.

# Gasto na factory: o gasto de uma tarefa segue a factory dela, em todas as abas, e o total não muda

## Pedido do dono
"O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda." (pedido literal do dono, pelo coordenador). Hoje a factory de uma execução é a de quem a chamou ou a do próprio repositório, e a factory de uma tarefa é a do último supervisor. Assim, o gasto de uma tarefa pode aparecer numa factory e a tarefa em outra.

## Ciclo anterior

- causa: GF-4 lia x.agents; o byFactory do FinOps guarda em x.metric.agents
- correcao: teste corrigido e rodado verde contra o código do WORKER antes de assinar
- skill: rodar o teste novo contra um protótipo quando ele lê forma de resposta já existente

## Goal
Cada execução ligada a uma tarefa do Orca conta na factory dessa tarefa, e a mesma regra vale em todas as abas (factories, FinOps, sessões, horas, quadro, desempenho e árvore da Agile). A soma das factories continua igual ao total do FinOps.

## Context
Desenho (copiado da spec aprovada, sem redesenho):
- `donasPeloProjeto(db, declaradas, repos?)`: a função de hoje, com o corpo intacto e outro nome. A factory de uma tarefa sai sempre dela, com `factoryDaTarefa(t, base)`. Assim uma tarefa nunca muda de factory por dividir um SUPERVISOR com outra.
- `seguemATarefa(base, tarefas)`, pura: uma cópia da base em que cada execução de `t.despachos[].execucoes` fica com `factoryDaTarefa(t, base)`. Execução em mais de uma tarefa: vale o despacho de `inicio` mais novo; no empate, a tarefa de número maior; despacho sem `inicio` perde para qualquer um com hora.
- `factoryDasExecucoes(db, declaradas, repos?)` passa a ser `seguemATarefa(donasPeloProjeto(…), tarefasDoOrca(db))`, com a mesma assinatura.
- Quem só pergunta pela tarefa (`quadro.ts` em `donaDe`, `desempenho.ts`, `agile/arvore.ts`, `tarefasDaFactory` em `recorte.ts`) chama `donasPeloProjeto`: mesmo resultado e mesmo tempo.
- `factories()` lê as tarefas uma vez, antes; os números, "trabalhando agora" e a atividade usam a nova, e `factoryDaTarefa` usa a base.
- `caminho()` em `recorte.ts` já lê as tarefas: a tarefa pela base, a lista de execuções e de traces pela nova.
- `sessoesDe`, `horas.ts`, `api/finops/route.ts` e `api/provenance/route.ts` não mudam: recebem a regra pela função.

Dados reais (medidos pelo dono, não entram no repositório): 242 de 7.205 execuções mudam de factory e as 275 tarefas têm épico.

## Behavior
- **B-1** — Cada execução ligada a uma tarefa conta na factory dela: a da tarefa com épico de outra factory conta lá; a que serviu a uma tarefa e a uma mais nova de outra factory conta na mais nova; a sem tarefa segue a base [pedido: "O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda."] (GF-1)
- **B-2** — No empate de `inicio`, vale a tarefa de número maior; despacho sem `inicio` perde para qualquer um com hora [pedido: "O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda."] (GF-2)
- **B-3** — Os workers de um despacho vão junto com o supervisor; o que está fora de todo despacho fica na base [pedido: "O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda."] (GF-3)
- **B-4** — `factories()`, o `byFactory` do FinOps, `sessoesDe({ tipo: "factory" })` e `horasDaFactory` põem as mesmas execuções no mesmo lugar, e a soma das factories mais "Sem factory" é o total, com diferença zero [pedido: "O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda."] (GF-4)
- **B-5** — Tarefa sem épico que dividiu o supervisor com outra mais nova, de outra factory, continua na factory dela em `tarefasDaFactory`, no quadro, no desempenho e na árvore da Agile [pedido: "O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda."] (GF-5)
- **B-6** — Tarefa de épico `sem-factory`, feita dentro do projeto de uma factory: o gasto vai para "Sem factory", na parte "Outras pastas", e a soma fecha [pedido: "O gasto de uma tarefa aparece na factory dela, em todas as abas, e o total não muda."] (GF-6)

## Onde mexer (arquivo e função)
Só estes cinco arquivos, todos em `src/server`:
1. `factories.ts`: `donasPeloProjeto` (corpo de `factoryDasExecucoes` de hoje, outro nome, exportado), `seguemATarefa` (pura, exportada), `factoryDasExecucoes` vira `seguemATarefa(donasPeloProjeto(…), tarefasDoOrca(db))`; `factories()` lê `tarefasDoOrca(db)` uma vez e usa a nova para os números, "trabalhando agora" e a atividade.
2. `recorte.ts`: `tarefasDaFactory` chama `donasPeloProjeto`; `caminho()` pega a tarefa pela base e as listas de execuções e de traces pela nova.
3. `quadro.ts`: `donaDe` chama `donasPeloProjeto`.
4. `desempenho.ts`: a chamada de `factoryDasExecucoes` vira `donasPeloProjeto`.
5. `agile/arvore.ts`: a chamada de `factoryDasExecucoes` vira `donasPeloProjeto`.

## Armadilhas
- Não mude `factoryDaTarefa`: ela continua a regra de tarefa (épico, depois supervisor) e recebe sempre a base.
- Não use `Date.now()` nem relógio novo: a regra não tem tempo; a hora vem do despacho.
- `seguemATarefa` não pode alterar o mapa que recebe: devolve uma cópia.
- `tarefasDoOrca` sem Orca devolve `[]`: a regra nova então é a base, como hoje.
- Os testes trocam o registro com `OBS_AGILE` e a declaração com `OBS_FACTORIES`: `factoryDaTarefa` lê o registro a cada chamada, e não pode cachear por tarefa.
- Não edite nenhum teste antigo para caber a regra nova: se um antigo mudar, a conta certa vai no `testes.patch` com comentário.
- Não mexa em `horas.ts`, `api/finops/route.ts`, `api/provenance/route.ts`, `sessoesDe` nem no filtro de período.

## Mensagens esperadas na base
Medidas com o arquivo de teste rodado na base (cópia de trabalho, sem alterar o repositório):
- GF-1, GF-2, GF-3 e GF-8: `src/server/factories.ts exporta seguemATarefa: expected 'undefined' to be 'function'`
- GF-4: `expected { horta: 3, padaria: 1, …(1) } to deeply equal { horta: 1, 'loja-aurora': 2, …(1) }`, ou seja, a base põe as execuções que a tarefa de Loja Aurora levou na factory do repositório (Horta).
- GF-6: `expected { horta: 1, padaria: +0, …(1) } to deeply equal { horta: +0, 'loja-aurora': +0, …(1) }`
- GF-5, GF-7 e GF-9 passam na base. São guardas: a regra nova não pode mudá-los.
- Total na base: 6 vermelhos, 3 verdes.

## Rótulos
Nenhum texto de tela muda. Não há entrada nova em `src/i18n`.

## Bordas
- entrada: factory que não existe não tem tarefa nenhuma, e a leitura não quebra (tests/unit/gasto-na-factory.spec.ts, GF-9, eval_1)
- legado: sem Orca, `tarefasDoOrca` devolve `[]` e tudo sai como hoje; épico de factory não declarada cai no supervisor, como hoje (tests/unit/gasto-na-factory.spec.ts, GF-7, eval_1)
- colisao: execução em duas tarefas: o despacho mais novo vence; no empate, o número maior (tests/unit/gasto-na-factory.spec.ts, GF-1 e GF-2, eval_1)
- tempo: tarefa que muda de épico aparece na chamada seguinte, sem reiniciar (tests/unit/gasto-na-factory.spec.ts, GF-8, eval_1)
- falha: épico de factory não declarada cai no supervisor, como hoje (tests/unit/gasto-na-factory.spec.ts, GF-7, eval_1)
- real: n/a — os dados reais não entram no repositório público; o dado real (242 de 7.205 execuções mudam de factory, 275 tarefas com épico) é conferido na prévia, só leitura, antes e depois da entrega

## Context (testes antigos)
Lidos antes do contrato. Os que montam tarefas do Orca e checam factory são `tests/unit/factories.spec.ts` (FD-5 e FD-6), `tests/unit/factories-periodo.spec.ts` (FP-1), `tests/unit/desempenho-acertos.spec.ts` e `tests/unit/desempenho-aprendeu.spec.ts`. Nenhum deles confere um número por factory que a regra nova muda:
- FD-6: a execução 1 (pasta da padaria) passa a contar na horta, por ser do despacho `ctx_b2`; o teste confere só tarefas, e as tarefas não mudam.
- FD-5 e FP-1: as tarefas e os estados não mudam.
- Os demais (`factories-principal`, `factories-tela`, `finops-fabrica`, `finops-leve`, `fonte-por-factory`, `desempenho-na-hora`, `agile-factory-epico`, `desempenho-factory` e as integrações `finops` e `respostas-prontas`) não montam tarefas do Orca ou mockam a função.
Por isso `testes.patch` fica vazio.

Lacuna declarada: o desempenho não tem asserção no GF-5. Ele lê o relógio das tarefas a partir do Orca gravado no banco (meta e memória das sessões), que este teste não monta. A parte da factory do desempenho é o `tarefasDaFactory` que o GF-5 confere, e os testes do desempenho antigos (`desempenho-acertos`, `desempenho-aprendeu`) cobrem o resto.

## Goal de arquivos
- Teste novo: `tests/unit/gasto-na-factory.spec.ts`, sem navegador, com dados inventados ("Factory Horta", "Loja Aurora", "Factory Padaria").

## Success Criteria

```bash
# eval_1: typecheck e o teste novo, sozinho (um arquivo, para não passar por um vizinho que existe)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/gasto-na-factory.spec.ts 2>&1 | tail -40
}
# eval_2: os testes antigos que leem factory, um por vez, e depois a integração (o build vem antes, porque ela usa o .next)
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  for f in tests/unit/factories.spec.ts tests/unit/factories-principal.spec.ts tests/unit/factories-tela.spec.ts tests/unit/finops-fabrica.spec.ts tests/unit/finops-leve.spec.ts tests/unit/fonte-por-factory.spec.ts tests/unit/agile-factory-epico.spec.ts tests/unit/desempenho-factory.spec.ts tests/unit/desempenho-na-hora.spec.ts tests/integration/finops.spec.ts tests/integration/respostas-prontas.spec.ts; do
    [ -f "$f" ] || { echo "falta $f"; return 1; }
    npx vitest run "$f" 2>&1 | tail -40 || return 1
  done
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e o teste novo sozinho: a regra das tarefas (GF-1 a GF-4, GF-6, GF-8), e as guardas que não podem mudar (GF-5, GF-7, GF-9)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "os testes antigos que leem factory e a integração (build antes): nenhum número antigo muda sem o testes.patch"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5]
    terminal: true
    expected_duration_sec: 600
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
- supervisor: Marta | agentspec:architect:genai-architect
- worker: Caio | especialista-dados-ts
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
