---
id: T-20261222-tempo-real-comparativo-359
title: "Comparativo real de tempo 359"
titulo: "comparação de trabalho e espera"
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
  - src/server/tarefas.ts
  - src/server/contas-tarefas.ts
  - src/server/desempenho.ts
  - tests/unit/tempo-real-dados359.spec.ts
creates_paths: []
source_note: "spec v3 do item 359: /home/leochalhoub/.local/share/factory/specs/359/v3.md; contrato espelhado em cvg/contracts/359/dados-e-intervalo.md"
created: 2026-12-26T22:13:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "base 39cd7777, catálogo atual de painel-v1"
blocked_reason: (none)
security_class: (none)
source_action_item: 359
tracker_ref: (none)
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T01:59:57Z
evidence_refs:
  - cvg/contracts/359/dados-e-intervalo.md

tests:
  paths:
    - tests/unit/tempo-real-dados359.spec.ts
signed_off: true
signed_off_by: supervisor:Leo
signed_off_at: 2026-12-27T01:40:02Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9682b31655d33fb6005b14666b5b1b3ad4ad0935d2ff9016ae5933540f1369c8
accepted_tier: 1
accepted_attempt_id: e1ce7269-048d-4d4b-8dd5-a743e6e639a4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9682b31655d33fb6005b14666b5b1b3ad4ad0935d2ff9016ae5933540f1369c8
acceptance_record_digest: sha256:c573caf49cf67b4420c1017d004eb9af5e9263397a52bc273f124686283d9001
---
Papel: worker comparativo | task-architect.

## Pedido do dono
O item 359 v3 pede "Comparação com a aba Desempenho usando o cálculo e os grupos existentes." Trabalho e espera são distribuições independentes, calculadas a partir do mesmo conjunto de casos elegíveis.

## Goal
Preencher `runTree.tempo.comparacao` com as medidas de trabalho e espera dos mesmos casos e filtros de Desempenho, sem duplicar seleção, agrupamento ou estatística.

## Context
`tempoDoGrupo` já produz `trabalhoMs` e `esperaMs`, mas sempre devolve `comparacao: null`. A aba Desempenho seleciona tarefas pelo período e pela factory (`src/server/desempenho.ts`, `/api/desempenho`); `medidas` em `src/lib/medidas.ts` é o cálculo compartilhado de contagem, mediana, p90 e p99. A rota atual de Desempenho aceita `periodo` e `factory`, não um parâmetro de tarefa. A implementação pode extrair o recorte já selecionado por `desempenho()` para um helper compartilhado consumido por `runTree` e `tarefaArquitetura`, preservando a resposta pública da aba e evitando importação circular. O item corrente identifica o grupo de referência; a coorte comparada é a lista real de casos de Desempenho que o recorte inclui.

A prova sintética committed usa banco e eventos inventados. Nenhuma linha, identidade, caminho ou valor de banco real pode entrar em fixture, log, evidence ref ou commit. Depois que a prova sintética estiver verde, eval_2 abre read-only a cópia privada `~/.local/state/obs-f18a/359-prova-real/snapshot.db` para confirmar a coorte real sem imprimir ou persistir seus dados.

## Behavior
- **B-1** [pedido: "Comparação com a aba Desempenho usando o cálculo e os grupos existentes."] `runTree` preenche `tempo.comparacao` e cada `tarefaArquitetura().despachos[].tempo.comparacao` da mesma tarefa com o mesmo objeto de comparação e amostra; grupo não elegível ou coorte com menos de 8 casos medíveis retorna `null` nos dois consumidores.
- **B-2** [pedido: "usando o cálculo e os grupos existentes."] A coorte é selecionada pelo mesmo código e pelas mesmas regras de Desempenho. O teste chama a entrada de produção de Desempenho com período e factory, chama `runTree` e `tarefaArquitetura` para a referência, e demonstra que casos fora de cada filtro não participam; não se cria query, regra de grupo ou filtro paralelo. O grupo de referência conta uma vez na coorte.
- **B-3** [pedido: "Trabalho e espera são distribuições independentes"] Cada caso mantém o par `{trabalhoMs, esperaMs}` de `tempoDoGrupo`; atividade paralela é unida antes de somar trabalho, espera é decorrido menos trabalho e o caso sem qualquer medida necessária é excluído. A validação compara os dois lados do par com a mesma amostra elegível.
- **B-4** [pedido: "usando o cálculo e os grupos existentes."] Contar exatamente os casos elegíveis e chamar `medidas` da produção separadamente para os valores de trabalho e de espera. Retornar `mediana`, `p90` e `p99` como pares; cada campo corresponde ao resultado do helper (inclusive `null` quando o helper não calcula cauda). Não calcular percentil ou arredondamento próprio.
- **B-5** [pedido: "Comparação com a aba Desempenho"] Os limites são 7, 8, 19 e 20: 7 casos não produzem comparação; 8 e 19 produzem contagem e medidas compartilhadas; 20 produz contagem, medianas, p90 e p99 do helper. A visibilidade de caudas em 8–19 permanece escolha da folha visual.
- **B-6** [pedido: "os grupos existentes."] `href` leva à `/desempenho` com o mesmo período e factory usados na seleção. Sem factory, omite `factory`; não adiciona `tarefa` à query porque a API atual não aceita esse filtro.
- **B-7** [pedido: "usando o cálculo e os grupos existentes."] Preservar `Node.startedAt`, `runTree.total`, duração, elegibilidade e filtros legados de Desempenho. A comparação não muda a resposta de métricas além de `tempo.comparacao`.

## Bordas
- entrada: sem tarefa associada ou sem amostra de oito casos medíveis, retornar comparação nula (eval_1)
- legado: preservar os totais de execução e os campos já retornados pelo Desempenho (eval_1)
- colisao: execuções simultâneas do mesmo grupo contam seu intervalo de trabalho uma vez; os dois consumidores usam a mesma coorte (eval_1)
- tempo: respeitar a janela de Desempenho e excluir tarefas encerradas fora dela (eval_1)
- falha: caso sem registros temporais suficientes não entra na amostra como zero (eval_1)
- real: conferir a coorte sobre a cópia privada em modo somente leitura (eval_2)
- **grupo real:** amostra sintética monta tarefas/execuções e valida os IDs elegíveis contra a resposta da entrada real `desempenho()`; `runTree` e `tarefaArquitetura` recebem a mesma coorte, e cada despacho retorna o mesmo objeto que a árvore correspondente.
- **filtros:** tarefa de outra factory e tarefa fora do período são controles negativos; nenhuma entra em `casos`, trabalho, espera ou percentis.
- **limiares:** n=7, 8, 19 e 20; contagem exata, medianas e caudas conferidas com `medidas` para os dois lados.
- **dados:** falta de atividade ou valor temporal incompleto exclui o caso, não vira zero; lista vazia ou grupo sem coorte retorna `null`.
- **paralelo:** intervalos sobrepostos de execuções do mesmo caso contam uma vez em trabalho; espera é calculada a partir do decorrido do mesmo caso.
- **compatibilidade:** totais legados e filtros atuais de Desempenho permanecem iguais.
- **real:** não usar dados locais do dono em teste ou artefato; todos os valores e identificadores persistidos são inventados.

## eval_1
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
```
Teste backend rápido com `runTree`, `tarefaArquitetura`, `desempenho`, os grupos elegíveis, filtros período/factory e `medidas` compartilhado. A fixture sintética deve fazer as duas entradas de resumo da mesma tarefa devolverem o mesmo objeto, provar trabalho e espera de cada caso e excluir controles fora do período/factory. Na base 39cd7777, deve falhar funcionalmente porque `tempo.comparacao` vem `null`; a implementação deve tornar a prova verde sem alterar totais legados.

## eval_2
```bash
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  TEMPO359_SNAPSHOT_DB="$HOME/.local/state/obs-f18a/359-prova-real/snapshot.db" npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=1 -t "R-2 confirmação local sem exportar dados"
}
```
Só roda depois que eval_1 estiver verde. Abre a cópia privada `snapshot.db` read-only, confirma comparação em `runTree` e `tarefaArquitetura` para grupo real e usa os filtros da amostra real de Desempenho. A prova não pode imprimir nem gravar linhas, identificadores, nomes ou medidas reais; nenhum dado real entra no repositório.

## Success Criteria
```bash
eval_1() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=2
}
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  TEMPO359_SNAPSHOT_DB="$HOME/.local/state/obs-f18a/359-prova-real/snapshot.db" npx vitest run tests/unit/tempo-real-dados359.spec.ts --maxWorkers=1 -t "R-2 confirmação local sem exportar dados"
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "runTree compara a coorte real do Desempenho com pares de trabalho/espera, filtros e limites"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 30
  - id: eval_2
    description: "Confirmação read-only nos grupos reais, sem dados no git"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-6]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [tests]
  required_tools: [git, bash]
  timeout_minutes: 15
  sandbox_type: host
  output_artifacts: [tests/unit/tempo-real-dados359.spec.ts]
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check
```bash
  eval_1 && eval_2
```

## Papéis
- supervisor: Leo | agentspec:architect:genai-architect
- worker: comparativo | task-architect
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter a folha e o teste da comparação; deixar a interface `tempo.comparacao` nula até uma nova folha autorizada.

## Observability Hooks
(none)

## Anti-Patterns
- Duplicar os filtros de período/factory ou selecionar linhas diferentes das de Desempenho.
- Reimplementar mediana, quantil, p90 ou p99 fora de `src/lib/medidas.ts`.
- Agregar os valores de trabalho e espera como se fossem uma só distribuição ou perder o par por caso.
- Gravar dados, IDs, nomes ou caminhos reais de execução no repositório.

## Do-Not-Touch
- `src/lib/medidas.ts`: consumir o helper compartilhado, sem alterar sua regra.
- `src/components/RunTabs.tsx`, `src/components/Graph.tsx`, `src/components/foto.ts` e catálogos de interface: pertencem à folha visual.
- Dados locais do dono, credenciais e arquivos fora dos cinco paths declarados.

## Open Questions
(none)
