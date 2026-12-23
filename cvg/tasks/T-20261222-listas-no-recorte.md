---
id: T-20261222-listas-no-recorte
title: "Tarefas, Execuções e Traces mostram só o que é do recorte"
titulo: "Listas só com o que é do recorte"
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
  - src/components/Caminho.tsx
  - src/components/caminho.css
  - src/components/Runs.tsx
  - src/components/Tarefas.tsx
  - src/components/Traces.tsx
  - tests/e2e/filtro-tarefa.spec.ts
  - tests/e2e/visual-geral.spec.ts
  - tests/e2e/procedencia.spec.ts
creates_paths:
  - tests/e2e/listas-no-recorte.spec.ts
source_note: "F18a listas-no-recorte"
created: 2026-12-23T07:04:04Z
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
accepted_at: 2026-12-23T07:33:21Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/listas-no-recorte.spec.ts
    - tests/e2e/filtro-tarefa.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-23T07:08:29Z
signed_off_sig: hmac-sha256-v3:705d1b9b:348fa373fcb7da776354af69b65dabe082182a85184342d8463ede5f61842fb2
accepted_tier: 1
accepted_attempt_id: 717c06d7-047a-405b-8c46-c7173591ad3d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:348fa373fcb7da776354af69b65dabe082182a85184342d8463ede5f61842fb2
acceptance_record_digest: sha256:599ba0121ec64e7135a769c8e56979e0f433b2bd5e2a7da7ea3eb1d359b68634
---
Papel: worker Isa | especialista-telas; leia a definição dela e atue como tal.

# Tarefas, Execuções e Traces mostram só o que é do recorte

## Pedido do dono
"eu quero que abas se conversem digamos assim / dentro de uma factory eu posso ter tasks, que terão execuçoes com traces e spans. quero acesso fácil a esses caminhos" (22/12). A faixa do caminho e as abas já levam o recorte no endereço (`/traces?tarefa=10`), e o servidor já sabe recortar. Falta a lista usar isso e dizer de quem ela é.

## Behavior
- **B-1** — O recorte da lista vem do endereço, por `useCaminho().alvo` (`"factory=horta"`, `"tarefa=10"`, `"run=2"` ou `null`), e vai em todo pedido da lista: `/api/tarefas?factory=…`, `/api/runs?…&tarefa=…`, `/api/traces?tarefa=…&sort=…`. Sem recorte, os pedidos e os textos são os de hoje [pedido: "eu quero que abas se conversem"]
- **B-2** — Com recorte, a barra de filtros mostra uma pílula (`span.filtro-tarefa-pilula`, `data-testid="recorte"`) que já nasce com o endereço, antes de o caminho responder: "Recorte: Tarefa 10", "Recorte: Factory horta", "Recorte: Execução 2". Com a resposta: "Recorte: Tarefa «<título>»", "Recorte: <nome da factory>", "Recorte: Execução <nome do passo>". O nome comprido cede com reticências (até `48ch`) e fica inteiro no `title` [pedido: "quero acesso fácil a esses caminhos"]
- **B-3** — O × da pílula é um link (`aria-label` "Tirar o recorte de execução", "de tarefa" ou "de factory"), com alvo de 32 px (44 até 600 px de largura). Ele fica na mesma aba e volta um nível: para o passo de cima do caminho que tenha link (execução → tarefa → factory), e da factory para a lista inteira [pedido: "quero acesso fácil a esses caminhos"]
- **B-4** — Execuções: o filtro "Tarefa" continua e escreve o recorte no endereço, sem recarregar; "Todas as tarefas" tira qualquer recorte. Dentro de uma factory, as opções são só as tarefas dela. O contador diz "N execuções desta tarefa" ou "N execuções desta factory". A pílula antiga (`filtro-tarefa-pilula` com botão) sai [pedido: "eu quero que abas se conversem"]
- **B-5** — Traces: os filtros se somam ao recorte, no pedido e no endereço (o recorte vem primeiro: `/traces?tarefa=10&q=…`), e "Limpar filtros" não tira o recorte. `tarefa` em dígitos é recorte; em texto, continua sendo o filtro pelo título da folha. Dentro de uma tarefa, o seletor "Tarefa" não aparece, porque usa o mesmo parâmetro [pedido: "eu quero que abas se conversem"]
- **B-6** — Tarefas: o contador diz "N tarefas desta factory" [pedido: "dentro de uma factory eu posso ter tasks"]
- **B-7** — Recorte sem nada: "Nenhuma tarefa desta factory ainda.", "Nenhuma execução desta factory ainda.", "Nenhuma execução para esta tarefa.", "Nenhum trace neste recorte ainda.", sem o botão "Limpar filtros". Quando há filtro ligado, a culpa é dele: "Nenhuma execução neste filtro" e "Nenhum trace para estes filtros.", com o botão [pedido: "quero acesso fácil a esses caminhos"]
- **B-8** — A lista de Execuções também aparece ao lado de uma execução aberta (`/?run=2` em janela de 1400 px ou mais: o `aside` "Execuções" de `RunTabs.tsx`). Ali o endereço é da execução, não da lista: ela segue com todas as execuções, sem `run=` no pedido, e o filtro "Tarefa" dela vale só dentro dela, sem trocar o endereço nem a faixa do caminho [pedido: "quero acesso fácil a esses caminhos"]

## Onde mexer (arquivo e função)
- `src/components/Caminho.tsx`: novo `RecorteDaLista()`, que lê `useCaminho()` e a rota. O lugar do × sai do passo de cima: `alvoDoEndereco(<href do passo>, new URLSearchParams()).alvo` já devolve `"factory=horta"` para `/factories/horta`
- `src/components/caminho.css`: o nome da pílula (`.recorte-nome`) e o × (`.filtro-tarefa-pilula a`)
- `src/components/Runs.tsx`: a tarefa deixa de ser `useState` e passa a ser o endereço (`useSearchParams`). Para o Next avisar a faixa e as abas, troque o endereço com `window.history.replaceState(null, "", url)`: com `window.history.state` no lugar do `null`, o Next ignora a troca. Com `?run=` no endereço (a lista ao lado da execução aberta), o recorte do endereço não vale: a tarefa escolhida fica num `useState` e o endereço não muda
- `src/components/Traces.tsx`: o recorte entra em `chaveDe`, `paraUrl` e `buscar`, e nas dependências dos dois efeitos
- `src/components/Tarefas.tsx`: só o pedido, a pílula, o contador e o texto vazio

## Medidas e cores
A pílula usa a classe que já existe (`.filtro-tarefa-pilula`, em `globals.css`), que é compartilhada: não mude `globals.css`. Nenhuma cor nova. Ela é o primeiro item da barra em Tarefas e em Traces, e fica depois do filtro "Tarefa" em Execuções.

## Context
Os testes já estão no repositório: `tests/e2e/listas-no-recorte.spec.ts` (novo) e `tests/e2e/filtro-tarefa.spec.ts` (já ajustado para a pílula nova). Leia-os primeiro: dizem o texto exato de cada pílula. O LR-6 usa o servidor de verdade. Dois testes antigos (`visual-geral.spec.ts` e `procedencia.spec.ts`) já vêm ajustados ao número que as abas mostram e à faixa do caminho: não mexa neles.

## Goal
Quem chega a uma lista por dentro de uma factory, tarefa ou execução vê só o que é dali, sabe de quem é e sai do recorte com um clique.

## Mensagens esperadas na base (medidas em 23/12)
Falham 12, por falta do que esta folha cria. Os outros testes destes arquivos já passam e devem continuar passando.
- LR-1: `/tarefas?factory=horta` diz "3 tarefas" no lugar de "2 tarefas desta factory"
- LR-2 e LR-8, FT-2 e FT-3: `getByTestId('recorte')` não existe (a pílula de hoje tem outro nome e outro texto)
- LR-3 e FT-5: o link "Tirar o recorte de …" não existe
- LR-4: o seletor "Tarefa" ainda aparece dentro de uma tarefa (1 em vez de 0)
- LR-5: dentro da factory, as opções trazem também "Horta 12", que é de outra
- LR-6: "30 de 43 traces" no lugar de "3 de 3 traces": a lista ignora o recorte do endereço
- LR-7: "Nenhuma tarefa desta factory ainda." não aparece
- LR-9: escolher a tarefa na lista ao lado da execução aberta muda o endereço para `/?run=2&tarefa=10`

## Rótulos
- texto novo: "Recorte: …", "Tirar o recorte de …", "desta factory", "Nenhuma tarefa desta factory ainda.", "Nenhuma execução desta factory ainda.", "Nenhum trace neste recorte ainda."

## Bordas
- entrada: `/execucoes?tarefa=abc` não pede nada e diz "Nenhuma execução para esta tarefa."; `/traces?tarefa=<texto>` segue filtro (tests/e2e/listas-no-recorte.spec.ts, eval_2)
- legado: sem recorte, as três listas pedem e mostram o mesmo de hoje (tests/e2e/listas-no-recorte.spec.ts, eval_2)
- colisao: folha e tarefa dividem o parâmetro `tarefa` nos Traces: dígito é tarefa, texto é folha (tests/e2e/listas-no-recorte.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo na tela
- falha: sem a resposta do caminho, a pílula fica com o número e o × leva à lista inteira (tests/e2e/listas-no-recorte.spec.ts, eval_2)
- real: com o servidor de verdade, a lista aberta pela aba tem o número que a aba prometeu (tests/e2e/listas-no-recorte.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/listas-no-recorte.spec.ts && npm run typecheck
}
# eval_2: o recorte nas três listas e o que já cobria os filtros delas
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/listas-no-recorte.spec.ts tests/e2e/filtro-tarefa.spec.ts tests/e2e/lista-de-tarefas.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/execucoes-filtros.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "as três listas compilam (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o recorte, a pílula, o × e os filtros nas três listas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 170
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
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
- supervisor: Rosa | agentspec:architect:genai-architect
- worker: Isa | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
