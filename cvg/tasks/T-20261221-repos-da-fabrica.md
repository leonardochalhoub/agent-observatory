---
id: T-20261221-repos-da-fabrica
title: "a ingestão descobre sozinha os repositórios com factory/runs.jsonl"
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
  - src/server/ingest.ts
  - tests/unit/repos-da-fabrica.spec.ts
creates_paths: []
source_note: "F12b: 287 executores de repositórios fora do factory_repos da prévia (vagas-autopilot, escola-sem-diploma e outros) não achavam o runs.jsonl"
created: 2026-12-21T05:53:55Z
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-21T06:31:20Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-21T06:37:54Z
evidence_refs: []

tests:
  paths:
    - tests/unit/repos-da-fabrica.spec.ts
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7f626ea4e466bd7b4c36b54bcd874e603d481a2667af3ab658f1ea4c4f9ff2a9
signed_off_sig: hmac-sha256-v3:705d1b9b:7f626ea4e466bd7b4c36b54bcd874e603d481a2667af3ab658f1ea4c4f9ff2a9
accepted_tier: 1
accepted_attempt_id: 5e92e0cb-f2c0-4a3a-85fe-0b325b866297
acceptance_record_digest: sha256:c89a77725dab6aa5651c08589b12a5d780dfc2a7f73435d11a6320cd60bd108b
---

Papel: worker Nina | agentspec:python:python-developer; leia a definição dele e atue como tal.

# a ingestão descobre sozinha os repositórios com factory/runs.jsonl

## Pedido do dono
temos muitos workers soltos, e modelo não declarado. está estranho isso. sua orientação é usar um supervisor que receba tarefas e envie para workers especialistas, que podem chamar outros workers especialistas

## Behavior
- **B-1** — `src/server/ingest.ts` passa a exportar `descobreRepos(db, config): Promise<string[]>`, que devolve os repositórios com `factory/runs.jsonl` que não estão em `config.factory_repos` (comparação por caminho real), ordenados, vindos de duas fontes: (a) os caminhos de `orca repo list --json` (`result.repos[].path`), só quando `config.orca_bin` existe, executado sem shell e com tempo máximo; (b) o repositório principal (git comum, `git rev-parse --path-format=absolute --git-common-dir`, sem shell) de cada pasta (`cwd`) das sessões Claude já no banco que não são subagente nem `cvg-wt-*` nem `cvg-judge-*` [pedido: "workers soltos"]
- **B-2** — repositório sem `factory/runs.jsonl`, pasta sem git, pasta que não existe e falha ou resposta fora do formato do Orca são ignorados sem erro e sem gravar `orca_error_since`; a resposta de uma pasta fica guardada em memória para não repetir o git a cada ciclo [pedido: "workers soltos"]
- **B-3** — `ingestAll`, só com os adaptadores padrão (quando nenhum é passado), lê a Fábrica com `factory_repos` do config seguido dos descobertos, depois de as sessões Claude do ciclo entrarem no banco, e usa essa configuração ampliada no arquivo, no sidecar e na escrita; os configurados mantêm a ordem e o primeiro segue sendo a casa (`factory_home`); repositório configurado achado de novo (inclusive por um worktree dele) não duplica os runs [pedido: "supervisor que receba tarefas e envie para workers especialistas"]
- **B-4** — nenhum caminho de repositório novo fica fixo no código [pedido: "modelo não declarado"]

## Testes antigos
`tests/integration/orca.spec.ts` (E-ORCA) limitava as chamadas a `bot list`, `bot chats` e `worktree ps`; a regex da linha 35 já inclui `repo list --json` e o título diz "subcomandos de leitura" (migração feita antes do bind; nenhuma asserção de dado foi retirada). O eval não o roda (precisa de build); a conferência o roda depois do build. Os testes `fabrica.spec.ts` e `dados.spec.ts` usam `factory_repos` explícito e `orca_bin: null`, e seguem iguais.

## Context
Medido na F12b: 287 executores de repositórios fora do `factory_repos` da prévia (vagas-autopilot, cf-fatura, quiz-banco, lia-seal-tools, pastas em `/tmp`) ficaram sem linha no `runs.jsonl` para a prova da folha e sem registro. A prévia lê os repositórios de um arquivo local; os repositórios novos dependiam de editar o config. O `ingestAll` já chama o Orca por `readOrca`; a descoberta é uma chamada separada, porque falha do `repo list` não pode marcar o Orca como indisponível. O teste da folha tem a fixture com Orca falso (script que responde `repos`), três repositórios descobertos de formas diferentes e quatro casos ignorados.

## Goal
Os repositórios com Fábrica que o Orca ou as sessões de supervisor já conhecem entram na ingestão sem editar o config, e o que não tem Fábrica passa sem erro.

## Bordas
- entrada: Orca com resposta fora do formato, caminho que não existe, repositório sem runs.jsonl e pasta sem git não quebram a ingestão (tests/unit/repos-da-fabrica.spec.ts)
- legado: repositório configurado e também achado por worktree não duplica; os testes antigos da Fábrica seguem iguais (tests/unit/repos-da-fabrica.spec.ts)
- colisao: n/a — repositório achado pelo Orca e por sessão entra uma vez (dedupe por caminho real, tests/unit/repos-da-fabrica.spec.ts)
- tempo: n/a — a descoberta roda a cada ciclo; o git por pasta fica guardado em memória
- falha: Orca ausente ou com erro não grava `orca_error_since` por causa da descoberta (tests/unit/repos-da-fabrica.spec.ts)
- real: n/a — a prévia passa a ler vagas-autopilot e escola-sem-diploma sem mexer no config; confirmado no relatório da F12b

## Success Criteria

```bash
# eval_1: o teste da folha. Na base falha na asserção das folhas (esperava configurado, via-orca e via-sessao; veio só configurado).
eval_1() {
  test -f tests/unit/repos-da-fabrica.spec.ts && npx vitest run tests/unit/repos-da-fabrica.spec.ts
}
# eval_2: guarda da área (a base já cumpre)
eval_2() {
  npx vitest run tests/unit/fabrica.spec.ts tests/unit/dados.spec.ts tests/unit/ligar-executores.spec.ts tests/unit/ligar-por-comando.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/exec-lista.spec.ts tests/unit/dispatch.spec.ts tests/unit/tree.spec.ts
}
# eval_3: tipos
eval_3() {
  npm run typecheck
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "repositórios do Orca e dos worktrees dos supervisores entram na ingestão; sem runs.jsonl, sem git, inexistente ou Orca com defeito passam sem erro; o configurado não duplica"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "guarda: testes da área seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_3
    description: "guarda: typecheck"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
  required_tools: [git, bash]
  timeout_minutes: 30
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
eval_3
```

## Rollback Plan

Reverter `ingest.ts`; estacionar a folha com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- caminho de repositório fixo no código, ou ler algo do repositório além de existir `factory/runs.jsonl`
- tratar falha do `repo list` como Orca indisponível
- cor nova fixa ou texto de mensagem real em fixture

## Do-Not-Touch
- os testes existentes e o teste novo da folha, que já está escrito e não se altera

## Open Questions
(none)

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
