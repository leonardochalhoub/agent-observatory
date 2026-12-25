---
id: T-20261222-config-neutra-orca
title: "Configuração neutra e Orca opcional: sem pasta do dono e sem aviso de falha"
titulo: "config-neutra: configuração e Orca opcional"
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
  - src/server/ingest.ts
  - src/server/fontes.ts
  - src/lib/fontes.ts
  - src/components/Fontes.tsx
  - src/i18n/fontes.json
  - config/observatory.json
  - src/server/config.ts
creates_paths: []
source_note: "SPEC_F82 (tarefa 278), parte 1 inteira numa folha S: configuração sem pasta do dono (R-4) e o Orca opcional, na ingestão e na tela (A-4)"
created: 2026-12-25T12:00:00Z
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
execution_backend: claude
pontos: 3
tests:
  na: "testes commitados antes do bind: tests/unit/config-neutra-cfg.spec.ts, tests/unit/config-neutra-orca.spec.ts e tests/e2e/fontes-orca-ausente.spec.ts"
signed_off: true
signed_off_by: supervisor:Raquel
signed_off_at: 2026-12-25T15:00:16Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T15:06:55Z
circuit_breaker_no_progress: 2
signed_off_sig: hmac-sha256-v3:705d1b9b:f098f71e7f62e4eb2ed063fc9ae97bc3cdd521268de2c9e89441ce398b11406b
accepted_tier: 1
accepted_attempt_id: e4e27eae-ca07-43b0-b062-23f4dd0655ef
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f098f71e7f62e4eb2ed063fc9ae97bc3cdd521268de2c9e89441ce398b11406b
acceptance_record_digest: sha256:c9d251dcbc77a34856590aefc3774f7e07e535e9b2c7d7a4303aafb06a4ce079
---

Papel: worker Hugo | especialista-dados-ts.

## Success Criteria

```bash
export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
# eval_1: typecheck e os testes ORCA- e CFG- dos dois arquivos novos (vitest). Até 2 min: typecheck 75 s + vitest 45 s.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 75 npm run typecheck 2>&1 | tail -40 || return 1
  test -f tests/unit/config-neutra-orca.spec.ts || return 1
  test -f tests/unit/config-neutra-cfg.spec.ts || return 1
  timeout 45 nice -n 10 npx vitest run tests/unit/config-neutra-orca.spec.ts tests/unit/config-neutra-cfg.spec.ts -t "ORCA-|CFG-" --maxWorkers=2 2>&1 | tail -40
}
# eval_2: testes antigos que leem a marca do Orca, a tabela de textos e as proibições de src (vitest), depois a tela: build fora da trava, a trava só em volta do playwright.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  test "$(git grep -l default_project_filter -- src ':!src/server/config.ts' | wc -l)" -eq 0 || return 1
  timeout 150 nice -n 10 npx vitest run tests/unit/nascimentos-til.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/tarefas-do-orca.spec.ts tests/unit/leitura-situacao.spec.ts tests/unit/leitura-avisos.spec.ts tests/unit/dashboard.spec.ts tests/unit/repos-da-fabrica.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  npm run build 2>&1 | tail -40 || return 1
  git diff --quiet -- next-env.d.ts || git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock timeout 150 npx playwright test tests/e2e/fontes-orca-ausente.spec.ts -g "TELA-" 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock timeout 90 npx playwright test tests/e2e/fontes-situacoes.spec.ts -g "situação orca" 2>&1 | tail -40
}
```

## Pedido do dono

- "ensinando passo a passo como usar o repo localmente" (SPEC_F82, P1; o Orca opcional vem de A-4 e da decisão D1 da mesma spec)

## Context

Papel: worker Hugo | especialista-dados-ts.

- Hoje, toda falha do Orca na ingestão grava `meta.orca_error_since` (`src/server/ingest.ts`, no `catch` da leitura do Orca). A tela e o painel tratam essa marca como "o Orca parou" (`fontes.ts`, `dashboard.ts`, `metrics.ts`, `watch.ts`).
- Quem não tem o Orca instalado vê esse aviso desde o primeiro minuto, sem nada que o aviso descreva. É o que a SPEC_F82 chama de "ler que ele parou".
- A regra nova: a falha só vira "ausente" quando o programa não existe (`ENOENT` do `execFile`, que `run()` em `src/server/adapters/orca.ts` repassa) **e** nunca houve leitura guardada (`meta` sem a chave `orca`). Permissão negada (`EACCES`), saída com erro e demora de mais de 10 s são falha: aviso de hoje.
- `dashboard.ts`, `metrics.ts` e `watch.ts` leem só `orca_error_since`. Não mudam: não veem `orca_ausente`, e por isso o Orca ausente não gera aviso nas outras contas. O ritmo do `watch.ts` também não muda.
- `src/server/fontes.ts` (função `leitura`) expõe a marca no campo `orcaAusente` da resposta. A aba Ingestão mostra o campo na linha do Orca.
- A frase de cima da aba (`fala()`, `data-testid="fontes-situacao"`) não muda: o Orca ausente não é aviso. As marcas são as de `estadoDa` (`ok`, `alerta`, `espera`, `nota`); a do Orca ausente é `nota`, a mesma do "Nenhum registro".
- Configuração: `config/observatory.json` traz em `factory_repos` duas pastas do autor e em `default_project_filter` um filtro do autor; os padrões de `src/server/config.ts` também. A prévia do dono copia `origin/painel-v1` e acrescenta a lista local de pastas (fora do projeto e do git), então tirar as pastas daqui não tira nada da lista dela.
- `default_project_filter` só é lido em `src/server/config.ts` (conferido com `git grep` no `painel-v1`); nenhuma tela ou conta o usa.
- `orca_bin` continua `"orca"` (teste `nascimentos-til` N-2).

## Goal

Sem Orca instalado e sem nada lido antes, a ingestão grava `orca_ausente` (aviso neutro, sem hora de falha) e não `orca_error_since`, e a aba Ingestão diz que o Orca é opcional, em marca neutra e sem hora. Quem já leu o Orca e o perdeu continua com o aviso de hoje. Quando a leitura volta, as duas marcas saem.

E o config que vem no projeto não tem pasta nem filtro do dono: `factory_repos` e `default_project_filter` são `[]`, e os padrões do código também. Quem baixa o projeto pode rodar o painel sem editar pasta nenhuma.

## Behavior

Ingestão e contas:

- **B-1** — Programa do Orca inexistente (`ENOENT`) e nenhuma leitura guardada: grava `orca_ausente` em `meta`, não grava `orca_error_since`, e apaga `orca_error_since` se houver. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-1 (eval_1).
- **B-2** — Orca que já foi lido e some (`ENOENT` com `meta.orca` guardado): aviso de hoje, `orca_error_since` com a hora da primeira falha, sem `orca_ausente`. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-2 (eval_1, guarda).
- **B-3** — Quando a leitura volta, a ingestão apaga `orca_error_since` e `orca_ausente` e grava o estado. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-3 (eval_1).
- **B-4** — `leitura()` em `src/server/fontes.ts` devolve `orcaAusente: true` só quando a marca existe; sem a marca, a chave não aparece. Com a marca, a situação de cima não vira `orca` nem `parada`. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-1 (eval_1).
- **B-5** — Sem Orca, o aviso do alto da página inicial (`orcaForaDesde` de `dashboard()`) fica vazio. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-1 (eval_1).
- **B-6** — Programa que existe e falha: saída com erro, permissão negada (`EACCES`) ou demora de mais de 10 s (`timeout` do `execFile`) dá aviso de hoje e nunca `orca_ausente`. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-4, ORCA-5 e ORCA-9 (eval_1, guardas).
- **B-7** — `orca_bin: null` (desligado): nenhuma marca. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-7 (eval_1, guarda).
- **B-8** — `orca_bin` com `~` é expandido antes da leitura; caminho inexistente com `~` vale como ausente. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-8 (eval_1).
- **B-9** — Banco antigo com `orca_error_since` gravado por ausência: a primeira leitura troca a marca por `orca_ausente`. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: ORCA-6 (eval_1).

Aba Ingestão:

- **B-10** — Com `orcaAusente`, a linha do Orca mostra no `summary` (sem abrir a linha) a frase "O Orca não foi encontrado. Ele é opcional: sem ele, Tarefas e Quadro ficam vazios.", com marca `nota` e sem hora. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: TELA-1 (eval_2).
- **B-11** — Com `orcaAusente`, a frase de cima fica como está ("Tudo em dia") e sem marca de alerta nem de espera. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: TELA-1 (eval_2).
- **B-12** — Orca que já foi lido e parou continua com "O Orca não responde desde {hora}..." e marca `espera` (guarda). [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: TELA-2 (eval_2) e `fontes-situacoes` "situação orca" (eval_2, antigo).
- **B-13** — A frase existe em português, espanhol e inglês, numa chave só de `src/i18n/fontes.json`, e sai traduzida em espanhol e inglês. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: TELA-3 (eval_2) e `tests/unit/idioma.spec.ts` (eval_2, antigo).
- **B-14** — A 390 px a frase aparece inteira na linha e a página não rola para o lado. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: TELA-3 (eval_2).
- **B-15** — Sem o campo `orcaAusente` ou com `false`, a linha do Orca fica igual a hoje. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: TELA-4 (eval_2).
- **B-16** — Sem a chave `factory_repos` ou `default_project_filter` no arquivo, o padrão é `[]`. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: CFG-1 (eval_1).
- **B-17** — `config/observatory.json` traz `"factory_repos": []` e `"default_project_filter": []`, com as demais chaves iguais. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: CFG-2 (eval_1).
- **B-18** — Os outros padrões não mudam: `orca_bin` é `"orca"` e `orca_dados` é `~/.orca`. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: CFG-3 (eval_1) e `nascimentos-til` N-2 (eval_2).
- **B-19** — `default_project_filter` não é usado fora de `src/server/config.ts`, então zerar o filtro não muda nenhuma conta. [pedido: "ensinando passo a passo como usar o repo localmente"] Prova: procura do `git grep` (eval_2, deve dar 0).

## Bordas

- entrada: `orca_bin: null` e caminho com `~`, e `orcaAusente` ausente da resposta de um servidor antigo (tests/unit/config-neutra-orca.spec.ts, ORCA-7 e ORCA-8; tests/e2e/fontes-orca-ausente.spec.ts, TELA-4); arquivo `{}` no config: padrões `[]` (tests/unit/config-neutra-cfg.spec.ts, CFG-1)
- legado: banco de antes desta folha, com `orca_error_since` de ausência (tests/unit/config-neutra-orca.spec.ts, ORCA-6); painel do dono com as duas pastas no config antigo: n/a no repositório, a prévia repõe a lista local (conferência fora do repositório, ver Open Questions)
- colisao: Orca que já foi lido e some, e Orca parado com `orcaAusente` falso (tests/unit/config-neutra-orca.spec.ts, ORCA-2; tests/e2e/fontes-orca-ausente.spec.ts, TELA-2); `orca_bin` e `orca_dados` padrão não mudam (tests/unit/config-neutra-cfg.spec.ts, CFG-3)
- tempo: programa que demora mais de 10 s não é ausência; a frase da tela não tem hora (tests/unit/config-neutra-orca.spec.ts, ORCA-5)
- falha: programa que existe e sai com erro ou sem permissão de execução não é ausência; texto em espanhol ou inglês faltando cai no português (tests/unit/config-neutra-orca.spec.ts, ORCA-4 e ORCA-9; tests/unit/idioma.spec.ts)
- real: n/a — os testes usam programas falsos, pastas temporárias e dados inventados; a conferência com o Orca real e com a lista de pastas do dono fica fora do repositório

## Formato

- `src/server/ingest.ts`, no `catch` da leitura do Orca: se o erro tem `code === "ENOENT"` e `getMeta(db, "orca")` é `undefined`, apaga `orca_error_since` e grava `orca_ausente` com a data de agora (`INSERT OR REPLACE`). Em qualquer outro caso, a linha de hoje (`INSERT OR IGNORE` de `orca_error_since`). Na leitura certa, apaga as duas chaves (hoje apaga só `orca_error_since`).
- `src/server/fontes.ts`, em `leitura()`: lê `meta.orca_ausente` e acrescenta `orcaAusente: true` à resposta só quando a chave existe. A `situacao` não muda.
- `src/lib/fontes.ts`: `Leitura` ganha `orcaAusente?: boolean`. O campo é opcional para as fixtures de tela que já existem continuarem tipando.
- `src/components/Fontes.tsx`: a linha do Orca recebe `orcaAusente` de quem a desenha. Em `estadoDa`, quando for o Orca e `orcaAusente` for verdadeiro, devolve `{ marca: "nota", texto: <chave nova> }`. `fala()` não muda.
- `src/i18n/fontes.json`: uma chave nova, sem `{lugares}`, no formato `"Português": ["Espanhol", "Inglês"]`:
  - "O Orca não foi encontrado. Ele é opcional: sem ele, Tarefas e Quadro ficam vazios." → "No se encontró Orca. Es opcional: sin él, Tareas y Tablero quedan vacíos." / "Orca was not found. It is optional: without it, Tasks and Board stay empty."
- Se o tipo `Chave` for uma lista fechada, a chave nova entra nele também.
- Sem tabela nova, sem coluna nova, sem cor fixa: a marca é uma linha de `meta` e o token `nota` que já existe.
- `config/observatory.json`: só as duas listas viram `[]`; as outras chaves e a ordem ficam iguais.
- `src/server/config.ts`: o padrão de `factory_repos` e o de `default_project_filter` viram `[]`. Nada mais muda nesse arquivo.

## Textos (pt é o texto de tela; es e en entram em `src/i18n/fontes.json`)

- "Tarefas" e "Quadro" seguem os nomes que as outras telas usam: "Tareas" e "Tablero" em espanhol (`casca.json`, `quadro-agile.json`); "Tasks" e "Board" em inglês.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e os testes ORCA- de tests/unit/config-neutra-orca.spec.ts e CFG- de tests/unit/config-neutra-cfg.spec.ts (arquivos novos)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-16, B-17, B-18]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "procura de default_project_filter (0), testes antigos (nascimentos-til, idioma, static, tarefas-do-orca, leitura-situacao, leitura-avisos, dashboard, repos-da-fabrica) e a tela: TELA- no arquivo novo e o guarda antigo 'situação orca', com build fora da trava"
    runnable: bash
    check_type: deterministic
    verifies: [B-10, B-11, B-12, B-13, B-14, B-15, B-18, B-19]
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
eval_2
```

## Do-Not-Touch

- `src/server/dashboard.ts`
- `src/server/metrics.ts`
- `src/server/watch.ts`
- `src/server/adapters/orca.ts`
- `src/components/avisos.ts`
- `src/components/Dashboard.tsx`
- `src/i18n/casca.json`
- `src/i18n/quadro-agile.json`
- `README.md`
- `README.pt-BR.md`
- `README.es.md`
- `tests/unit/config-neutra-cfg.spec.ts`
- `tests/unit/config-neutra-orca.spec.ts`
- `tests/e2e/fontes-orca-ausente.spec.ts`
- `tests/e2e/fontes-leitura.ts`
- `tests/e2e/fontes-situacoes.spec.ts`
- `tests/e2e/app.ts`

## Anti-Patterns

- Tratar qualquer falha como ausência (timeout, saída de erro, permissão negada): só `ENOENT` do programa conta.
- Apagar `meta.orca` (o estado lido) ou o histórico do Orca para forçar a ausência.
- Mudar `dashboard.ts`, `metrics.ts` ou `watch.ts` para ler `orca_ausente`: o Orca ausente não gera aviso nessas contas, e o ritmo do `watch` fica como está.
- Gravar a data da falha como hora em `orca_ausente`, ou mostrar hora na frase da tela.
- Pôr a frase na frase de cima (`fontes-situacao`) ou num aviso de canto: A-4 pede sem aviso no alto.
- Mudar a frase de parada, "Nada encontrado" ou o texto das outras fontes.
- Pôr cor fixa em `.tsx` ou `.ts`, ou afrouxar o teste de largura de 390 px para passar.
- Mexer em `tests/`: o executor não altera testes; eles já estão no commit desta folha.
- Pôr pasta, filtro ou nome de projeto do autor em qualquer arquivo do repositório, nem como exemplo ou comentário; escrever a lista local do dono, ou o caminho dela, em commit, texto ou comentário.

## Open Questions

- Textos em espanhol e inglês são propostas; o Designer revisa, como nas outras folhas de tela.
- A marca neutra (`nota`) aparece como ○ no painel; confirmar com o Designer que é o neutro esperado.
- Painel do dono, conferência fora do repositório, antes da entrega: (1) montar a lista com o mesmo passo do script de prévia (lista do repositório mais a lista local) e comparar com a atual: as mesmas entradas, na mesma ordem; (2) comparar `/api/dashboard`, `/api/tarefas` e `/api/factories` antes e depois, sobre a mesma cópia do banco. `default_project_filter` muda de valor no painel do dono, para `[]`, mas nada o lê (B-19).

## Papéis

- supervisor: Raquel | agentspec:architect:genai-architect
- worker: Hugo | especialista-dados-ts
- juiz: a definir pelo coordenador | agentspec:python:code-reviewer

## Rollback Plan

Reverter os cinco arquivos da folha. A marca `orca_ausente` que já tiver sido gravada fica em `meta` sem efeito (a leitura antiga a ignora) e pode ser apagada à mão; nenhum dado de tarefa ou de execução muda.

## Observability Hooks

(none)
