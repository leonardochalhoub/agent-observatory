---
id: T-20261222-respostas-atravessam-a-troca
title: "Respostas prontas guardadas em arquivo e lidas ao ligar"
titulo: "Respostas prontas sobrevivem à atualização do site"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: [T-20261222-nada-segura-o-site-tarefa, T-20261222-nada-segura-o-site-lista]
supersedes: (none)

touches_paths:
  - src/server/prontas.ts
creates_paths:
  - src/server/respostas-arquivo.ts
source_note: "SPEC_354 folha 2 (respostas-atravessam-a-troca, parte 2a: arquivo e semente)"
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
signed_off_at: 2026-12-26T16:50:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d3e44a83e836db5fd5c8e011b496229def8ea4287003e53ad2e7e0fac2dca6ed
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T17:47:49Z
accepted_tier: 1
accepted_attempt_id: def8cf28-abac-4111-95f7-8e00bde5d644
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d3e44a83e836db5fd5c8e011b496229def8ea4287003e53ad2e7e0fac2dca6ed
acceptance_record_digest: sha256:fea99b39f2ebc7456dd7561b5ae08e776bf9a91eebf0e414cd22fb3b7926e184
---
Papel: worker Nina | especialista-dados-ts; leia a definição dela e atue como tal.

# Respostas prontas guardadas em arquivo e lidas ao ligar (parte 2a)

## Pedido do dono
P1 (chat do Professor, 23/12/2026): "acontece bastante isso no site, já te pedi para resolver". Medido no site em 26/12: com a máquina cheia, a aba mais lenta levou até 57,4 s para responder depois de uma atualização (F1 da SPEC_354). Esta é a parte 2a da SPEC_354 (`respostas-atravessam-a-troca`, R-1 a R-4): as respostas prontas precisam atravessar a atualização do site. A parte 2b, que liga isto ao servidor, é `T-20261222-respostas-atravessam-a-troca-aquece` e vem depois desta.

## Behavior
- **B-1** — `leArquivo` devolve só as respostas com status 200 da mesma versão do build, com hora de até 30 min atrás e não no futuro; outra versão, arquivo velho, arquivo estragado, sem arquivo ou com versão vazia dão lista vazia, sem lançar e sem log; uma entrada mal formada não derruba as outras [pedido: "acontece bastante isso no site"]
- **B-2** — `gravaArquivo` grava em `<arquivo>.novo`, em modo 600, e troca pelo nome final de uma vez; um `.novo` sobrando de uma queda não atrapalha; pasta inexistente ou versão vazia devolvem falso, sem lançar e sem log; o arquivo fica na pasta do banco, com nome fixo, e a pasta `data/` (banco padrão) segue no `.gitignore` [pedido: "acontece bastante isso no site"]
- **B-3** — `semeia` põe as respostas lidas como anteriores: uma semeada de até 30 min sai com a hora dela depois de no máximo ESPERA_MS (na aba normal) ou na hora (na aba da hora), e a conta nova roda igual; semear não avisa as telas, não chama a gravação e não muda a versão [pedido: "acontece bastante isso no site"]
- **B-4** — `criaProntas` chama `aoGuardar` uma vez por resposta 200 guardada, depois de guardar; `guardadas()` devolve as respostas 200 na ordem de uso, a mais antiga primeiro, com endereço, status, corpo e hora [pedido: "acontece bastante isso no site"]

## Context
Hoje as respostas prontas moram só na memória (`src/server/prontas.ts`) e somem a cada atualização do site (F3 da SPEC_354). Esta parte põe no código o que não depende de rota nem de ligação: o arquivo ao lado do banco (`src/server/respostas-arquivo.ts`, novo), a leitura por versão e validade, e as filas que aceitam respostas lidas e as devolvem. A ligação ao servidor (ler ao ligar, gravar a cada conta e a volta `OBS_SO_CONTAS=1`) fica na parte 2b.

Decisão de validade (D1 da SPEC_354, com o prazo dela): uma resposta lida do arquivo vale na espera de ESPERA_MS até 30 min, em vez dos 10 min de VELHA_MS. As respostas que a própria conta gerou continuam com VELHA_MS, sem mudança. Os valores VALE_MS, ESPERA_MS, VELHA_MS, GUARDA, REFAZ_MS e a função `aquece` não mudam.

Sem tela: `E2E=nenhuma`.

## Onde mexer (arquivo e função)
1. `src/server/respostas-arquivo.ts` (novo). Exporta:
   - `ARQUIVO = "respostas-prontas.json"` e `VALE_ARQUIVO_MS = 30 * 60_000`;
   - `interface Guardada { url: string; status: number; corpo: string; em: number }`;
   - `caminhoDoArquivo(dbPath: string): string`: a pasta do banco mais `ARQUIVO`;
   - `versaoDoBuild(raiz: string): string`: o conteúdo de `<raiz>/.next/BUILD_ID`, sem espaço nas bordas; vazio se faltar ou não ler;
   - `gravaArquivo(caminho: string, versao: string, guardadas: Guardada[]): boolean`: grava `{"versao": …, "guardadas": [...]}` em `<caminho>.novo` com modo 600, troca pelo nome final com `rename`, e devolve verdadeiro; com `versao` vazia, ou qualquer falha, devolve falso. Nunca lança e nunca escreve no console;
   - `leArquivo(caminho: string, versao: string, agora: number): Guardada[]`: lê e valida cada entrada (status 200, corpo texto, hora número com `0 <= agora - em <= VALE_ARQUIVO_MS`); qualquer falha do arquivo, de versão ou de formato devolve `[]`. Nunca lança e nunca escreve no console.
2. `src/server/prontas.ts`:
   - `criaProntas(calcula, avisa, relogio = Date.now, naHora = false, aoGuardar: () => void = () => {})`: `aoGuardar` roda uma vez por resposta 200 guardada, depois de guardá-la;
   - o objeto devolvido ganha `semeia(entradas: Guardada[]): void`: guarda como resposta anterior as entradas de status 200 cuja hora está entre 0 e VALE_ARQUIVO_MS atrás, na ordem dada, sem avisar, sem mudar a versão e sem chamar `aoGuardar`;
   - o objeto devolvido ganha `guardadas(): Guardada[]`: as respostas 200 guardadas, na ordem de uso;
   - em `pede`, uma resposta semeada espera ESPERA_MS e sai mesmo com mais de VELHA_MS, até VALE_ARQUIVO_MS; as outras seguem como hoje. Marque a semeada para isso, sem campo novo na resposta devolvida.

## Armadilhas
- O arquivo é só leitura para o servidor de hoje: não grave nada que não seja a resposta lida pela rota (sem conversa, sem caminho de fonte).
- Modo 600 é exigido pelo teste. Não use `writeFileSync` direto no arquivo final: a troca tem de ser pelo `.novo`.
- O teste de tipos olha `tests/`: `next build` falha enquanto `respostas-arquivo.ts` não existe. Por isso esta parte entra antes da 2b.
- Os testes da folha usam relógio falso. Não meça tempo de parede nem durma de verdade.

## Goal
As respostas prontas viram arquivo ao lado do banco, com versão e hora, e a leitura delas volta às filas com a hora certa, sem mudar nada que a rota responde.

## Bordas
- entrada: arquivo ausente, de outra versão, estragado ou com entradas mal formadas: só as boas entram, sem erro (eval_1: PA-2, PA-3)
- legado: `prontas.spec.ts` e `prontas-aquece.spec.ts` seguem verdes com o `criaProntas` de antes, sem as novas opções (eval_1: regressão)
- colisao: `.novo` sobrando de uma queda é trocado sem erro e não impede a gravação (eval_1: PA-4)
- tempo: 30 min entram no limite exato e 30 min mais 1 ms ficam de fora; hora no futuro fica de fora. Relógio falso, nenhum tempo medido (eval_1: PA-3, PS-2)
- falha: pasta inexistente ou falha de escrita devolvem falso, nada lança, nada vai para o log (eval_1: PA-4)
- real: n/a — o arquivo gravado pelo servidor de verdade e a volta são da parte 2b, com o servidor compilado (eval_1 da 2b: RA-1 a RA-4)

## Success Criteria

```bash
# eval_1: tipos; os dois arquivos novos de teste passam; as regressões de prontas seguem verdes
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/server/respostas-arquivo.ts && test -f tests/unit/prontas-arquivo.spec.ts && test -f tests/unit/prontas-semente.spec.ts && ( set -o pipefail; npm run typecheck 2>&1 | tail -40 ) && ( set -o pipefail; timeout 180 nice -n 10 npx vitest run tests/unit/prontas-arquivo.spec.ts --maxWorkers=1 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 180 nice -n 10 npx vitest run tests/unit/prontas-semente.spec.ts --maxWorkers=1 --testTimeout=30000 2>&1 | tail -40 ) && ( set -o pipefail; timeout 180 nice -n 10 npx vitest run tests/unit/prontas.spec.ts tests/unit/prontas-aquece.spec.ts --maxWorkers=1 --testTimeout=30000 2>&1 | tail -40 )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; arquivo e semente passam (PA-1 a PA-6, PS-1 a PS-5); prontas.spec e prontas-aquece.spec seguem verdes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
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
```

## Papéis
- supervisor: Nilo | agentspec:architect:genai-architect
- worker: Nina | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter `src/server/prontas.ts` e apagar `src/server/respostas-arquivo.ts`; nada no banco nem na tela muda nesta parte. Estacionar com contexto se o eval_1 falhar duas vezes.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os testes da folha, para fazê-los passar
- gravar com modo diferente de 600, ou gravar direto no nome final sem o `.novo`
- ler o banco, abrir conexão ou chamar ingestão dentro de `respostas-arquivo.ts`
- escrever no console ou em log o conteúdo, o caminho ou a versão do arquivo
- medir tempo de parede num teste novo, ou usar `sleep` real

## Do-Not-Touch
- `src/server/runtime.ts` e `src/server/respostas-worker.ts` (são da parte 2b e das partes de rota)
- as rotas em `src/app/api/` e `src/server/ingest*`
- `previa.sh` e qualquer arquivo fora do repositório
- os testes: `tests/unit/prontas-arquivo.spec.ts`, `tests/unit/prontas-semente.spec.ts`, `tests/integration/respostas-atravessam-a-troca.spec.ts` e os existentes

## Open Questions
(none)
