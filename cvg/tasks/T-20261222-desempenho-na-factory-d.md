---
id: T-20261222-desempenho-na-factory-d
title: "Desempenho segue a factory da faixa, com o número de cada linha"
titulo: "Desempenho na factory"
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
  - src/components/Desempenho.tsx
  - src/i18n/listas.json
creates_paths: []
source_note: "F18a desempenho-na-factory"
created: 2026-12-24T21:12:03Z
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
accepted_at: 2026-12-25T04:00:14Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lídia
signed_off_at: 2026-12-25T03:25:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:33be2935b3b6296ba6bb3db40f1afc84c48d9f8e57a0cefca9017ef3c42ea91b
accepted_tier: 1
accepted_attempt_id: 3ac05b4b-3136-45a9-ad1d-b92b2a652d99
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:33be2935b3b6296ba6bb3db40f1afc84c48d9f8e57a0cefca9017ef3c42ea91b
acceptance_record_digest: sha256:9e9cdfbb68cfcedc5b22d83049f8dffa526c375068996bf736afe8c3e867249b
---
Papel: worker Davi | especialista-telas.

# Desempenho segue a factory da faixa, com o número de cada linha

> **Why:** a aba Desempenho precisa mostrar só a factory escolhida na faixa, sem a tela ficar vazia enquanto a conta do servidor roda, e com o número de cada linha da lista igual ao que a aba mostra depois da escolha.

## Pedido do dono

Trechos literais (23/12/2026, mensagem ao dono):

- "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão [...] deve ter uma setinha do lado, que ao clicar aparece a lista das outras factories, para mudar"

Decisões que valem aqui: D1 (o título mora na faixa), D2 (um número por linha, o da aba aberta), D3 (a escolha fica no endereço), D5 (a tela guarda o último dado enquanto o pedido novo chega).

## Ciclo anterior

- causa: DN-1, DN-2 e DN-8 pediam linhas que as fixtures nao tem, e DN-1 e DN-3 dependiam do tempo
- correcao: tarefas inventadas pela rota, pedido seguro e clique repetido
- skill: teste de tela inventa o dado que precisa ver

## Goal

Com a factory escolhida na faixa, a aba Desempenho mostra só ela: o pedido sai com `factory=`, o último dado fica marcado como antigo até o novo chegar, o erro e a frase de vazio aparecem quando cabem, o nome da aba fica na faixa, e cada linha da lista diz o número dela.

## Behavior

- **B-1** (R-9, D5): GIVEN Desempenho com dados WHEN a pessoa escolhe uma factory THEN o pedido novo sai com `factory=`, e a tela muda na hora para o dado que já estava, marcado como antigo (`aria-busy="true"`, conteúdo com opacidade .55) até o novo chegar [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"]
- **B-2** (R-16): GIVEN um pedido novo com factory que falha WHEN a resposta chega com erro THEN o dado antigo sai e entra o erro com "Tentar de novo"; número de uma factory nunca fica sob o nome de outra sem estar apagado [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"]
- **B-3** (R-14, E): GIVEN uma factory sem tarefa medida no mês WHEN a pessoa a escolhe THEN a aba diz "A factory «{nome}» não tem tarefas medidas em {período}." com o nome entre «» (sem o prefixo "Factory "), e oferece "Todas as factories"; a frase vale nos três idiomas [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"]
- **B-4** (R-3, D1): GIVEN a página Desempenho WHEN ela abre THEN o nome da aba é o único `h1` da página e está dentro da faixa, no alto (`h1.faixa-titulo`, distância do topo menor que 40 px); o `h1` que está dentro de `.desempenho-cab` sai [pedido: "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"]
- **B-7** (R-7, R-10, A-4): GIVEN Desempenho com uma factory escolhida WHEN a lista da faixa abre THEN cada linha mostra o número dela em tarefas (o `porFactory` do servidor, pedido sem `factory=`), "Todas as factories" mostra o total e "Sem factory" o que sobra; a linha vem vazia, nunca com zero, enquanto o número não chega [pedido: "que ao clicar aparece a lista das outras factories, para mudar"]

## Bordas

- entrada: `factory=` com 64 letras é ignorada, e `factory=` desconhecida diz a frase com o id e oferece "Todas as factories" (DN-9, eval_2).
- legado: `/desempenho?tarefa=312` abre a visão de Tarefas como hoje; o caso já está em `tests/e2e/desempenho-acabamento.spec.ts` (DA-2) e não muda.
- colisao: três trocas seguidas em menos de 1 s mostram só a última, com o dado antigo marcado até ela chegar (DN-8, eval_2).
- tempo: n/a — a factory de cada tarefa vem pronta do servidor (`src/server/desempenho.ts`); a tela só mostra o que chega.
- falha: pedido novo com factory que falha: o antigo sai e entra o erro (DN-2, eval_2); resposta sem `porFactory` deixa a linha sem número, sem zero (DN-7, eval_2).
- real: factory declarada sem tarefa medida no mês diz a frase com o nome (DN-3, eval_2).

## Context

- Dependências (ler antes de começar; a folha para se faltar uma delas na painel-v1 quando o laço rodar, sem criar cópia):
  - `trocando` em `src/components/data.ts`, criado pela folha `execucoes-e-traces`. Interface, pelo corpo da folha 3 (`body-3.md`): `useBusca(url, version)` devolve `data: null` quando a URL muda; a opção nova `trocando: true` mantém o último dado e devolve `trocando` para a página pôr `aria-busy` e a opacidade .55. Esta folha só usa a opção e **não toca** em `data.ts`.
  - `mostraTitulo`, `mostraNumeros` e `faixa-numero` (folha `numero-na-lista`) já estão no base em `Caminho.tsx` e `FactoryNoTopo.tsx`. Não crie de novo.
  - `/api/desempenho` já devolve `porFactory` quando não há `factory=` (`src/server/desempenho.ts`). Esta folha não muda `src/server`.
- Estado do código: `Desempenho.tsx` tem `<h1>{t("Desempenho")}</h1>` dentro de `.desempenho-cab`; o recorte vem de `alvo` (`recorte = alvo?.startsWith("factory=") ? alvo : null`) e entra na URL do `useBusca`.
- Mudanças em `src/components/Desempenho.tsx`:
  1. Tira o `h1`. Um `useEffect` com `mostraTitulo("Desempenho")` e limpeza `mostraTitulo(null)`, como `Tarefas.tsx`.
  2. A busca da aba passa a `useBusca(url, aoVivo, { trocando: true })`. O elemento com `aria-busy={trocando}` é o conteúdo abaixo dos filtros (não a faixa nem os períodos); a opacidade .55 vai no CSS da aba.
  3. Com `recorte`, uma segunda busca só para a conta da lista: `useBusca(recorte ? `/api/desempenho?periodo=${periodo}` : null, aoVivo)`. Sem `recorte`, a conta vem do `data` da própria aba. `numeros = { texto, total, porId }`: `total` é `tarefas.length` sem factory; `porId` vem do `porFactory`; `porId["sem-factory"]` é o total menos a soma das declaradas. `texto` é uma função de módulo, `contagem(n, "{n} tarefa", "{n} tarefas")`, como `escreve` em `Tarefas.tsx`.
  4. `useEffect` que entrega `mostraNumeros(numeros)` e limpa com `mostraNumeros(null)`.
  5. Frase de vazio: com `recorte`, `data` chegou e `data.tarefas` está vazio, o `Estado` mostra a frase de B-3 (nome por `fabricas` de `useCaminho()`, `{período}` pelo rótulo do botão de período escolhido) e o botão "Todas as factories", que leva a `/desempenho` com o período e sem `factory=`, por `enderecoDaFactory(window.location.search, null)` de `FactoryNoTopo`.
  6. Erro (B-2): quando o pedido com factory falha, o dado sai (`data` fica `null`), e o `Estado` de erro com "Tentar de novo" já existente aparece (`!data && falhou`). Confira que `trocando` não segura o dado antigo nesse caso.
- Textos: nova chave em `src/i18n/listas.json`: "A factory «{nome}» não tem tarefas medidas em {período}." com espanhol "La factory «{nome}» no tiene tareas medidas en {período}." e inglês "The “{nome}” factory has no measured tasks in {período}.". Antes, `grep` para não repetir a chave em outro JSON (`tests/unit/idioma.spec.ts` proíbe).
- Testes:
  - `tests/e2e/desempenho-na-factory.spec.ts` (criado aqui): DN-1 a DN-9 cobrem B-1, B-2, B-3, B-4, B-7, colisão e entrada. Usa o servidor de prova com `OBS_FACTORIES` gerado no teste; seis factories inventadas de `tests/e2e/agile-epicos-cena.ts` (Padaria com o repositório `f-tree`, as outras com repositórios que não existem nas fixtures). Janela 1440 × 900.
  - `tests/e2e/desempenho-tela.spec.ts` (DT-1) e `tests/e2e/desempenho-acabamento.spec.ts` (DA-1 e DA-2): o `h1` sai de `main h1` para o `h1` da faixa, que mora fora de `<main>`.
  - `tests/e2e/menu-da-barra.spec.ts` (A-7, só a linha do loop com `/desempenho`): a mesma troca de `main h1` para `h1`. A folha `abas-no-servidor` troca a mesma linha do loop, com o mesmo texto: sem conflito.
- Conferir depois de rodar: `tests/e2e/controles-tipografia.spec.ts` e `tests/e2e/aba-escondida.spec.ts` contam `main h1`. Se quebrarem pelo `h1` de Desempenho, a folha para e pede re-bind; não muda `touches_paths` por conta própria.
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
    flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/desempenho-na-factory.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos (typecheck) da troca do h1 para a faixa e da opção trocando; sem tela, não prova comportamento"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "DN-1 a DN-9 na tela com o servidor de produção, e os três arquivos antigos de h1 e de desempenho"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-7]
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
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/desempenho-na-factory.spec.ts 2>&1 | tail -40
```

## Papéis
- supervisor: Lídia | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
