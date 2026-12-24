---
id: T-20261222-horas-da-factory
title: "As horas desta factory, atualizadas a cada versão nova"
titulo: "Horas da factory a cada versão"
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
  - package.json
creates_paths:
  - src/server/horas.ts
  - scripts/horas.ts
  - factory/versao.sh
  - tests/unit/horas.spec.ts
  - docs/horas.json
source_note: "F18a horas-da-factory"
created: 2026-12-23T23:55:40Z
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
accepted_at: 2026-12-24T00:40:46Z
evidence_refs: []

tests:
  paths:
    - tests/unit/horas.spec.ts
signed_off: true
signed_off_by: supervisor:Inês
signed_off_at: 2026-12-23T23:58:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ded599d09e839958e86ed2c04f983ddc1677ebad0394d5d8defea8858ddef6e2
accepted_tier: 1
accepted_attempt_id: 19117710-4bb3-4293-a6b4-62aad5e16f08
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ded599d09e839958e86ed2c04f983ddc1677ebad0394d5d8defea8858ddef6e2
acceptance_record_digest: sha256:5e7695a6043c0b94c65fc75a89b670c5228e3f3b695bb40776b64f315c021b5b
---
Papel: worker Caio | agentspec:python:python-developer.

# As horas desta factory, atualizadas a cada versão nova

## Pedido do dono
"Quero o número total de horas desta factory atualizado a cada novo bump de versão."

## Behavior
- **B-1** — As horas são a soma de `ended_at - started_at` de cada execução com ao menos uma linha em `usage` cuja factory é `agent-observatory`, pela mesma regra da aba Factories. Sem começo, sem fim ou com fim antes do começo não soma. Duas ao mesmo tempo contam cada uma. Sem recorte de período. Em horas, com 2 casas [pedido: "o número total de horas desta factory"]
- **B-2** — `npm run horas` grava a versão, as horas e a data em `docs/horas.json` e troca só o que está entre as marcas dos três README, cada um no padrão do seu idioma [pedido: "atualizado"]
- **B-3** — Sem banco, sem a factory declarada, com soma zero ou com marca errada em qualquer README, o comando erra em uma linha e não grava nem cria nada [pedido: "o número total de horas"]
- **B-4** — A versão nova atualiza as horas sozinha, pelo `npm version` e pela entrega da Factory (`factory/versao.sh`). Se as horas falham, a versão para. Uma trava de teste recusa `package.json` e `docs/horas.json` com versões diferentes [pedido: "a cada novo bump de versão"]

## Onde mexer (arquivo e função)
1. `src/server/horas.ts` (novo), duas funções puras:
   - `horasDaFactory(db: Db, id: string, declaradas: DeclaradaFactory[]): number`. A factory de cada execução vem de `factoryDasExecucoes(db, declaradas)`, de `src/server/factories.ts`: não refaça a regra. A duração é a de `clippedRuns` (`src/server/metrics.ts`), sem o recorte; não mexa nesses dois arquivos. Arredonde a 2 casas; sem nada, `0`.
   - `trocaMarcas(texto: string, valores: { horas: number; versao: string; data: string }, idioma: Idioma): string`. `data` chega `AAAA-MM-DD`. Troca só o miolo de `<!-- horas -->…<!-- /horas -->`, `<!-- versao -->…<!-- /versao -->` e `<!-- data -->…<!-- /data -->`; o resto fica byte a byte igual. Marca que falta, repetida ou invertida: erro com o nome da marca (`horas`, `versao` ou `data`). Horas sempre com 2 casas e separador de milhar: `3.386,14` em pt e es, `3,386.14` em en. Data: `23/12/2026` em pt e es, `2026-12-23` em en.
2. `scripts/horas.ts` (novo). Trabalha na pasta atual:
   - lê `version` do `package.json`; o banco é `OBS_DB`, ou `data/obs.db`, aberto com `openDb(caminho, { readOnly: true })`;
   - banco que não existe: confira ANTES de abrir; o erro é uma linha que manda apontar `OBS_DB`, e nenhum arquivo ou pasta é criado;
   - declaração por `lerDeclaracao()`; factory `agent-observatory` não declarada, ou soma zero: erro;
   - data: `OBS_NOW` quando houver, como `now()` de `src/server/runtime.ts` (não importe o runtime), no fuso `America/Sao_Paulo`;
   - calcule tudo e rode `trocaMarcas` nos três (`README.md` en, `README.pt-BR.md` pt, `README.es.md` es) ANTES de gravar qualquer arquivo;
   - grava `docs/horas.json` como `{ "versao", "horas", "data" }`, nessa ordem, 2 espaços e quebra no fim, e os três README;
   - saída: uma linha com as horas, a versão e a data;
   - erro: `process.on("uncaughtException", …)` com `redact`, como em `scripts/ingest.ts`.
3. `package.json`, só em `scripts`: `"horas": "tsx scripts/horas.ts"` e `"version": "npm run horas && git add docs/horas.json README.md README.pt-BR.md README.es.md"`. O número da versão não muda nesta folha.
4. `factory/versao.sh` (novo): `set -euo pipefail`, `cd "$(dirname "$0")/.."`, `npm run --silent horas`. A entrega chama `bash factory/versao.sh <nova>` depois de trocar o número; o script não precisa do argumento.

## Armadilhas
- `docs/horas.json` e `tests/unit/horas.spec.ts` já estão no repositório: não mexa neles.
- Os README ainda não têm as marcas e outro trabalho os escreve: não mexa neles e não rode `npm run horas` no repositório.
- `toLocaleString("es")` não põe ponto em número de 4 algarismos: use o formato `pt-BR` para pt e es, com `useGrouping: "always"`.
- Nunca troque o total por zero: soma zero é erro.
- Sem coluna nova no banco, sem leitura fora do computador, sem tela e sem dependência nova.

## Context
`tests/unit/horas.spec.ts` (H-1 a H-10) roda o comando de ponta a ponta numa pasta temporária, com três README de mentira, `OBS_DB`, `OBS_FACTORIES` e `OBS_NOW`. H-10 é a trava das versões e já passa na base.

## Goal
Cada versão nova sai com o total de horas desta factory atualizado nos README, sem ninguém fazer conta.

## Mensagens esperadas na base (medidas em 23/12)
- H-1 a H-3: `Cannot find module '/src/server/horas' imported from …/tests/unit/horas.spec.ts`.
- H-4 a H-7: `ERR_MODULE_NOT_FOUND`, `Cannot find module '…/scripts/horas.ts'`.
- H-8: `ENOENT: no such file or directory, copyfile '…/factory/versao.sh'`.
- H-9: `expected undefined to be 'tsx scripts/horas.ts'`.
- H-10 passa. Total: 9 falham e 1 passa.

## Rótulos
- texto novo: só o do comando no terminal (a linha de saída e os erros); nenhuma tela

## Bordas
- entrada: marca que falta, repetida ou invertida dá erro com o nome (tests/unit/horas.spec.ts, eval_1)
- legado: README ainda sem marcas não é gravado pela metade: nenhum arquivo muda (tests/unit/horas.spec.ts, eval_1)
- colisao: duas execuções ao mesmo tempo contam cada uma; várias chamadas da mesma execução contam uma vez (tests/unit/horas.spec.ts, eval_1)
- tempo: `2026-12-24T02:00Z` é dia 23 em São Paulo; execução sem começo, sem fim ou com fim antes do começo não soma (tests/unit/horas.spec.ts, eval_1)
- falha: sem banco, sem factory ou soma zero, erro de uma linha e nada gravado (tests/unit/horas.spec.ts, eval_1)
- real: o número depende do banco do dono, que o teste não lê; o teste usa banco inventado (tests/unit/horas.spec.ts, eval_1)

## Success Criteria

```bash
# eval_1: typecheck, a conta, as marcas, o comando e a trava de versão; vizinhos: a regra das factories e o código-fonte
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/horas.spec.ts tests/unit/factories.spec.ts tests/unit/static.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conta das horas, os formatos, o comando de ponta a ponta e a trava de versão (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 60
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
```

## Papéis
- supervisor: Inês | agentspec:architect:genai-architect
- worker: Caio | agentspec:python:python-developer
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
