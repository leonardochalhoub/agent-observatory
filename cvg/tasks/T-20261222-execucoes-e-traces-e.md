---
id: T-20261222-execucoes-e-traces-e
title: "Execuções e Traces obedecem à factory escolhida, com o número de cada linha da lista"
titulo: "Execuções e Traces na factory"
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
  - src/components/Tarefas.tsx
  - src/components/data.ts
  - src/components/Runs.tsx
  - src/components/Traces.tsx
  - src/app/execucoes/page.tsx
  - src/app/traces/page.tsx
  - src/i18n/factory-na-aba.json
creates_paths: []
source_note: "F18a execucoes-e-traces"
created: 2026-12-24T21:11:58Z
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
accepted_at: 2026-12-25T03:37:50Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lídia
signed_off_at: 2026-12-25T03:16:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1c183d9d7521e30f2ae51cb5945004931a27eaebccf0bf58eea2e5bebf4d77f0
accepted_tier: 1
accepted_attempt_id: a5bacabd-8d32-4ab0-b0ba-9b22a3feece6
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1c183d9d7521e30f2ae51cb5945004931a27eaebccf0bf58eea2e5bebf4d77f0
acceptance_record_digest: sha256:a0a808044a703eca4f72abeae007656a2c6c504510d84293fe2f45aba85549b8
---
Papel: worker Guto | especialista-telas.

# Execuções e Traces obedecem à factory escolhida, com o número de cada linha da lista

> **Why:** a factory escolhida na faixa precisa valer também em Execuções e Traces, sem a tela ficar vazia enquanto a conta roda, e com o número de cada linha igual ao que a aba mostra depois da escolha.

## Pedido do dono

Trechos literais (23/12/2026, mensagem ao dono):

- "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

Decisões que valem aqui: D2 (um número por linha, o da aba aberta), D3 (a escolha fica no endereço), D5 (a tela guarda o último dado enquanto o pedido novo chega), D11 (execução de mais de uma factory conta em cada uma).

## Ciclo anterior

- causa: AS-7 cobrava 200 ms e caiu duas vezes no aceite com a máquina carregada
- correcao: o pedido já fica seguro pelo teste; prazo de 5 s
- skill: teste com pedido seguro não cobra prazo curto

## Goal

Com a factory escolhida na faixa, Execuções e Traces mostram só ela; as duas guardam o último dado na tela até o novo chegar, e a lista da faixa tem em cada linha o número da aba aberta.

## Behavior

- **B-1** (R-9, D5): GIVEN Execuções ou Traces com dados WHEN a pessoa escolhe uma factory THEN o pedido novo sai com `factory=`, e a tela muda na hora para o dado que já estava, marcado como antigo (`aria-busy="true"`, conteúdo com opacidade .55) até o novo chegar [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-2** (R-16): GIVEN um pedido novo com factory que falha WHEN a resposta chega com erro THEN o dado antigo sai e entra o erro com "Tentar de novo"; número de uma factory nunca fica sob o nome de outra sem estar apagado [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-3** (R-14, E): GIVEN uma factory sem nada na aba (sem os outros filtros) WHEN a pessoa a escolhe THEN a aba diz a frase do anexo E com o nome entre «»: Execuções "A factory «{nome}» ainda não tem execuções.", Traces "A factory «{nome}» ainda não tem traces.", e oferece "Todas as factories"; a frase vale nos três idiomas [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-4** (R-3, D1): GIVEN Execuções ou Traces WHEN a página abre THEN o nome da aba é o único `h1` da página e está dentro da faixa, no alto (`y` até 40 px abaixo do topo da faixa) [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]
- **B-7** (R-7, R-10, A-4): GIVEN Execuções ou Traces com uma factory escolhida WHEN a lista da faixa abre THEN cada linha mostra o número dela naquela aba (execuções ou traces, pelo `porFactory` do servidor), "Todas as factories" mostra o total, e a linha vem vazia, nunca com zero, enquanto o número não chega [pedido: "que ao clicar aparece a lista das outras factories, para mudar"]
- **B-8** (Execuções, R-10, D11): GIVEN Execuções com uma factory escolhida WHEN a lista de execuções aparece THEN o pé diz "Uma execução que trabalhou para mais de uma factory conta em cada uma." e uma execução de duas factories conta nas duas [pedido: "que ao clicar aparece a lista das outras factories, para mudar"]
- **B-11** (Tarefas, painel vazio): GIVEN uma factory escolhida e nenhuma tarefa no painel WHEN a aba Tarefas abre THEN ela diz a frase da factory, e não "Nenhuma tarefa registrada ainda."; em `src/components/Tarefas.tsx` a condição `tarefas.length === 0` passa a `tarefas.length === 0 && factory === null` [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão"]

## Bordas

- entrada: `factory=` com 65 letras é ignorada na página (tests/e2e/execucoes-e-traces.spec.ts, AS-1, eval_2), porque o id tem no máximo 64 caracteres; `factory=` desconhecida diz a frase com o id e oferece "Todas as factories" (AS-1, eval_2); id malformado continua 400 na API.
- legado: `/execucoes?tarefa=10` abre como hoje e `/traces?factory=padaria` leva o `factory=` ao pedido (AS-2, eval_2).
- colisao: três trocas em menos de 1 s mostram só a última (AS-4, eval_2).
- tempo: n/a — o servidor já devolve `porFactory` na conta dele, e a tela só mostra o que chega; nada de conta de factory no navegador nesta folha.
- falha: pedido novo com factory que falha: o antigo sai e entra o erro, nas duas abas (AS-5, eval_2).
- real: factory declarada sem execução nem trace no período diz a frase com o nome (AS-6, eval_2).

## Context

- O mecanismo do número da lista é o da folha `numero-na-lista` (já na base desta folha): o `CaminhoProvider` tem `mostraNumeros`, e `FactoryNoTopo.tsx` escreve `data-testid="faixa-numero"` em cada linha. Esta folha só liga `Runs.tsx` e `Traces.tsx` a `mostraNumeros` com a lista da faixa, no mesmo padrão de `Tarefas.tsx` (linhas 119 a 173).
- O título da aba vai para a faixa pelo `mostraTitulo` de `Caminho.tsx`, como `Dashboard.tsx` faz. Em `src/app/execucoes/page.tsx` e `src/app/traces/page.tsx` o `h1` sai do `<main>`. Esta folha não cria arquivo de faixa.
- `src/components/data.ts`: `useBusca(url, version)` devolve `data: null` quando a URL muda. A opção nova é `trocando: true`, que mantém o último dado e devolve `trocando` para a página pôr `aria-busy` e opacidade .55. `Runs.tsx` usa essa opção.
- `Traces.tsx` tem busca própria (`fetch` perto da linha 325), não passa por `useBusca`. Hoje a lista fica vazia enquanto o recorte novo chega (`lista.chave`). Esta folha muda para manter as linhas antigas com `aria-busy` (a tabela já tem `aria-busy={!pronto}`), e para mostrar o erro com "Tentar de novo" quando o pedido com factory falha.
- Servidor: `/api/runs` (com `limit`) e `/api/traces` devolvem `porFactory` quando não há `factory=`. `count` é o total sem o recorte da factory. Esta folha não muda `src/server`.
- Quando a página abriu com `factory=`, a lista faz, ao abrir, um pedido sem `factory` (com `limit=1` em Execuções) e lê o `porFactory`. Esse pedido é só para o número da lista.
- Textos novos vão em `src/i18n/factory-na-aba.json` (a tabela da folha 1, já na base depois do merge de `task/numero-na-lista`), como `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{nome}`. Frase que já está em outra tabela não se repete: "Tentar de novo" (`principal.json`), "Todas as factories" (`casca.json`) e "Nenhuma execução desta factory ainda." (`listas.json`) são reusadas.
- Testes desta folha: `tests/e2e/execucoes-e-traces.spec.ts`, com os casos AS-1 a AS-8, AS-10 e AS-13 (os de Execuções e Traces). Ficam fora: AS-9 (Factories), AS-11 (FinOps), AS-12 (Ingestão), e B-5, B-6, B-9, B-10. Desempenho também fica fora desta folha.
- Regressões de h1 e de `main h1` que mexem nessas abas: `tests/e2e/aba-escondida.spec.ts`, `tests/e2e/execucoes-rota.spec.ts`, `tests/e2e/traces-layout.spec.ts`, `tests/e2e/traces-idioma.spec.ts`, `tests/e2e/traces-tabela.spec.ts`. Se quebrarem pelo `h1` novo, o caso é desta folha e o arquivo entra em touches antes do laço.
- Servidor de prova: as seis factories inventadas de `tests/e2e/agile-epicos-cena.ts` (Padaria com o repositório `f-tree`, as outras com repositórios que não existem nas fixtures), gerado em `OBS_FACTORIES` pelo próprio teste. Janela 1440 × 900.
- Nada real: só nomes inventados, nada de caminho pessoal.

## Success Criteria

```bash
# eval_1: tipos e a tabela de textos; sem tela
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
    timeout 110 npm run typecheck 2>&1 | tail -40 && \
    timeout 110 nice -n 10 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o site compilado e a tela da folha, em uma entrada só na fila do navegador; os testes antigos rodam no fechamento
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
    npm run build 2>&1 | tail -40 && \
    git checkout -q -- next-env.d.ts && \
    flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/execucoes-e-traces.spec.ts tests/e2e/listas-no-recorte.spec.ts -g "AS-|LR-7:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e a tabela de textos (idioma.spec, idioma-principal.spec); sem tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "AS-1 a AS-8, AS-10 e AS-13 na tela com o servidor de produção, e as cinco regressões de h1 e de traces"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-7, B-8, B-11]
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
  timeout_minutes: 70
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
# o mesmo eval_1 e eval_2 do Success Criteria, na ordem
set -o pipefail
cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && \
  timeout 110 npm run typecheck 2>&1 | tail -40 && \
  timeout 110 nice -n 10 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -40 && \
  npm run build 2>&1 | tail -40 && \
  git checkout -q -- next-env.d.ts && \
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/execucoes-e-traces.spec.ts tests/e2e/listas-no-recorte.spec.ts -g "AS-|LR-7:" 2>&1 | tail -40
```

## Papéis
- supervisor: Lídia | agentspec:architect:genai-architect
- worker: Guto | especialista-telas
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
