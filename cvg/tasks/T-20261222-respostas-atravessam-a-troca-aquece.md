---
id: T-20261222-respostas-atravessam-a-troca-aquece
title: "Volta de contas antes da troca e leitura do arquivo ao ligar"
titulo: "Volta de contas antes da troca do site"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261222-respostas-atravessam-a-troca]
supersedes: (none)

touches_paths:
  - src/server/runtime.ts
creates_paths: []
source_note: "SPEC_354 folha 2 (respostas-atravessam-a-troca, parte 2b: liga o arquivo ao servidor)"
created: 2026-12-26T16:40:00Z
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
tests:
  na: "teste comitado antes da assinatura"
signed_off: true
signed_off_by: supervisor:Nilo
signed_off_at: 2026-12-26T17:04:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b52f03675c3f2bd8a8df763c54f1653ad0863babd6c0f2395407035f4b4a6370
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T17:50:35Z
accepted_tier: 1
accepted_attempt_id: 8dcaac16-216e-4286-afdf-89e148aaf573
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b52f03675c3f2bd8a8df763c54f1653ad0863babd6c0f2395407035f4b4a6370
acceptance_record_digest: sha256:b6a9870f9bbfd9976dd07b6fb74a68eaaaff44c70c0c54816a2cf2de4055b09b
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# Volta de contas antes da troca e leitura do arquivo ao ligar (parte 2b)

## Pedido do dono
P1 (chat do Professor, 23/12/2026): "acontece bastante isso no site, já te pedi para resolver". Medido no site em 26/12: com a máquina cheia, a aba mais lenta levou até 57,4 s para responder depois de uma atualização (F1 da SPEC_354). Esta é a parte 2b da SPEC_354 (R-1, R-3, R-4 e R-5; provas A-2 e A-3): a volta de contas que roda antes da troca do site e a leitura do arquivo ao ligar. Depende da parte 2a (`T-20261222-respostas-atravessam-a-troca`), que traz `respostas-arquivo.ts`, `semeia` e `guardadas()`.

## Behavior
- **B-1** — com `OBS_SO_CONTAS=1`, o servidor faz uma volta das contas aquecidas (as de `OITO` e as de camadas), uma por vez, grava o arquivo a cada resposta 200 e sai com 0 se pelo menos uma saiu e a última gravação deu certo; não faz ingestão, não sobe vigia e não abre o banco para escrita; o banco e as fontes ficam iguais [pedido: "acontece bastante isso no site"]
- **B-2** — se nenhuma conta sai (banco ilegível ou vazio, por exemplo), a volta sai com 1 e não cria arquivo; uma conta que falha é pulada e as outras seguem [pedido: "acontece bastante isso no site"]
- **B-3** — ao ligar sem `OBS_SO_CONTAS`, o arquivo é lido com `leArquivo` (versão do `.next/BUILD_ID`, até 30 min) e cada resposta lida entra na fila certa, a da hora ou a normal, pela mesma regra de `aquece`; quando uma conta 200 é guardada, o arquivo é regravado com as respostas das duas filas [pedido: "acontece bastante isso no site"]
- **B-4** — ao ligar com arquivo ausente, de outra versão, velho ou estragado, o site sobe, responde 200 fazendo a conta, e nada disso aparece no log [pedido: "acontece bastante isso no site"]

## Context
A parte 2a deixou as funções prontas. Esta parte liga tudo no `runtime()`: o arquivo é lido ao ligar, a volta é a única coisa que roda com `OBS_SO_CONTAS=1`, e a gravação sai de cada conta 200. O `previa.sh` do Professor (fora do repositório) já chama `OBS_SO_CONTAS=1 next start -p <porta>` antes da troca e espera o código de saída; esta parte não o edita.

Sem tela: `E2E=nenhuma`. Os testes de servidor usam o build de `npm run build`.

## Onde mexer (arquivo e função)
1. `src/server/runtime.ts`, função `runtime()`:
   - `caminho = caminhoDoArquivo(dbPath)` e `versao = versaoDoBuild(process.cwd())`;
   - a gravação é `gravaArquivo(caminho, versao, [...prontas.guardadas(), ...naHora.guardadas()])`, passada como `aoGuardar` das duas filas, para que o arquivo leve as respostas das duas;
   - ao ligar normal, `leArquivo(caminho, versao, Date.now())` e cada entrada vai para a fila que `aquece` usaria para o mesmo endereço (`semeia` da fila da hora ou da normal), antes de `aquece` rodar.
2. `src/server/runtime.ts`, volta com `process.env.OBS_SO_CONTAS === "1"`: no lugar do ingest worker, do vigia e de `aquece`, abre o banco só para leitura, pede uma conta nova (`atualiza`) para cada endereço de `OITO` e das camadas, uma por vez, na fila certa; uma falha é pulada. Ao fim, `process.exit(0)` se pelo menos uma conta saiu e a última gravação deu verdadeiro; senão `process.exit(1)`. Se o banco não abre, `process.exit(1)`.

## Armadilhas
- Sem `npm run build` não há `.next/BUILD_ID`: a versão fica vazia, o arquivo não é gravado e a volta sai com 1. Isso é o esperado, não um bug da volta.
- O `next build` (Turbopack) não resolve `next` por `node_modules` com link simbólico: nesta árvore o build precisa de instalação real (ou `npx next build --webpack`). Anote no log da folha se for o caso.
- A volta não pode chamar `ingest`, não pode abrir o banco para escrita e não pode criar o vigia. Um `process.exit` antes da última gravação perde a resposta.
- `respostas-worker.ts` já abre o banco só para leitura: não mexa nele.
- Não logue o caminho do arquivo nem o corpo de resposta; o teste confere isso no log.

## Goal
O servidor deixa, a cada atualização, um arquivo com as respostas prontas ao lado do banco; a volta antes da troca o produz sozinha, e o servidor ligado lê esse arquivo e responde na hora a aba da hora com a hora dela.

## Bordas
- entrada: arquivo ausente, de outra versão, estragado ou velho de mais de 30 min: o site sobe, faz a conta e nada vaza para o log (eval_1: RA-2)
- legado: o servidor ligado sem arquivo, e `respostas-prontas.spec.ts` (RI-1, RI-2, RI-5), seguem como hoje (eval_1: regressão)
- colisao: n/a — um só processo grava o arquivo ao lado do banco por vez; a volta e o servidor não rodam juntos (a volta é antes da troca)
- tempo: n/a — a validade de 30 min já é coberta pela parte 2a (eval_1 da 2a: PA-3); aqui nenhum teste mede tempo, só espera a saída do processo com um limite de segurança
- falha: banco ilegível ou vazio: a volta sai com 1, não cria arquivo e não muda nada (eval_1: RA-3)
- real: a resposta semeada da mesma versão sai na aba da hora com a hora do arquivo (eval_1: RA-4), e a volta grava o arquivo real com as respostas do banco (eval_1: RA-1)

## Success Criteria

```bash
# eval_1: tipos; build do servidor; a volta e o arquivo ao ligar (RA-1 a RA-4); a regressão de prontas segue verde
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/integration/respostas-atravessam-a-troca.spec.ts && ( set -o pipefail; npm run typecheck 2>&1 | tail -40 ) && ( set -o pipefail; timeout 900 npm run build 2>&1 | tail -40 ) && ( set -o pipefail; timeout 900 nice -n 10 npx vitest run tests/integration/respostas-atravessam-a-troca.spec.ts --maxWorkers=1 --testTimeout=240000 2>&1 | tail -60 ) && ( set -o pipefail; timeout 300 nice -n 10 npx vitest run tests/unit/prontas-arquivo.spec.ts --maxWorkers=1 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 300 nice -n 10 npx vitest run tests/unit/prontas-semente.spec.ts --maxWorkers=1 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 600 nice -n 10 npx vitest run tests/integration/respostas-prontas.spec.ts -t "RI-1 |RI-2 |RI-5" --maxWorkers=1 --testTimeout=240000 2>&1 | tail -60 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; build; volta sai com 0 e grava o arquivo sem tocar banco nem fontes (RA-1); arquivo ruim sobe e não loga (RA-2); banco ilegível sai com 1 (RA-3); aba da hora serve o arquivo com a hora dele (RA-4); respostas-prontas RI-1, RI-2 e RI-5 seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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
- supervisor: Nilo | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter `src/server/runtime.ts`; sem a volta e sem a leitura, o servidor volta a responder como hoje e o arquivo deixa de ser gravado. Estacionar com contexto se o eval_1 falhar duas vezes.

## Observability Hooks
(none)

## Anti-Patterns
- editar os testes da folha ou os da parte 2a para fazê-los passar
- deixar a volta chamar a ingestão, o vigia ou abrir o banco para escrita
- sair com 0 antes da última gravação, ou com 0 quando nenhuma conta saiu
- logar o caminho do arquivo ou o corpo de uma resposta
- mexer em `previa.sh`, em `respostas-worker.ts` ou nas rotas

## Do-Not-Touch
- `src/server/prontas.ts` e `src/server/respostas-arquivo.ts` (parte 2a, já aprovada)
- `src/server/respostas-worker.ts` e `src/server/ingest*`
- `previa.sh` e qualquer arquivo fora do repositório
- os testes: `tests/integration/respostas-atravessam-a-troca.spec.ts`, `tests/unit/prontas-arquivo.spec.ts`, `tests/unit/prontas-semente.spec.ts` e os existentes

## Open Questions
(none)
