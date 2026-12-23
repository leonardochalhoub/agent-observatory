---
id: T-20261222-caminho-no-topo
title: "O caminho no topo da página, e as abas que levam o recorte junto"
titulo: "Caminho no topo e abas que conversam"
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
  - src/app/layout.tsx
  - src/components/ThemeButton.tsx
creates_paths:
  - src/components/Caminho.tsx
  - src/components/caminho.css
  - tests/e2e/caminho-no-topo.spec.ts
source_note: "F18a caminho-no-topo"
created: 2026-12-23T06:06:36Z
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
accepted_at: 2026-12-23T06:53:38Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/caminho-no-topo.spec.ts
signed_off: true
signed_off_by: supervisor:Rosa
signed_off_at: 2026-12-23T06:15:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5ea9f4d9fd6bc114ec4ca36d23111ae55ff71ab8c255041dd5a2764d42483ae4
accepted_tier: 1
accepted_attempt_id: 8c5c0c6f-95f7-405a-bdfb-8037fef875d7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5ea9f4d9fd6bc114ec4ca36d23111ae55ff71ab8c255041dd5a2764d42483ae4
acceptance_record_digest: sha256:6a3a4806c6a7b92f8657ec9510656dde084d368133aa8fa46d448fc5c07d7b9e
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# O caminho no topo da página, e as abas que levam o recorte junto

## Pedido do dono
"eu quero que abas se conversem digamos assim / dentro de uma factory eu posso ter tasks, que terão execuçoes com traces e spans. quero acesso fácil a esses caminhos" (22/12). Os dados já existem: `/api/caminho` diz o caminho até onde a pessoa está e aonde cada aba leva. Esta folha mostra isso em toda página.

## Behavior
- **B-1** — Uma faixa logo abaixo da barra do topo, com 36 px de altura e letra de 13 px: `<nav aria-label="Caminho" class="caminho" data-testid="caminho">` com um `<ol>`. Cada passo é um `<li>`: a palavra do tipo em cor fraca ("Tarefa", "Execução", "Trace"; a factory não leva palavra, porque o nome já traz) e o nome, que é um link com o nome inteiro no `title`. Entre dois passos, "›" (por CSS, fora do texto). O último passo é onde a pessoa está: sem link, `aria-current="page"`, peso 600 [pedido: "quero acesso fácil a esses caminhos"]
- **B-2** — A faixa aparece em `/factories/<id>`, `/tarefas/<n>`, `/traces/<id>` e `/?run=<id>`, e nas listas com recorte no endereço: `/tarefas?factory=`, `/execucoes?tarefa=` ou `?factory=`, `/traces?run=`, `?tarefa=` (só dígitos) ou `?factory=`. Na lista, o último passo é o nome da aba ("Traces"), e quem a recorta continua com link [pedido: "eu quero que abas se conversem"]
- **B-3** — Na raiz de uma aba, sem recorte, não há faixa, e a tela **não pede** `/api/caminho` [pedido: "eu quero que abas se conversem"]
- **B-4** — Com caminho, as abas Tarefas, Execuções e Traces levam ao `href` de `abas`, mostram o `n` depois do nome ("Traces 1.199", `span.aba-n`, 12 px, cor fraca) e têm `aria-label` "Execuções 2, só de Tarefa <título>". A que não é a atual ganha um ponto de 6 px antes do nome (`::before`). As outras quatro abas não mudam [pedido: "eu quero que abas se conversem"]
- **B-5** — Passo com `href: null` é texto fraco, sem link e sem a palavra do tipo ("Sem tarefa registrada") [pedido: "quero acesso fácil a esses caminhos"]
- **B-6** — Os passos de cima cedem espaço com reticências (até `22ch` cada um); a página nunca rola para o lado. Até 600 px a faixa é uma linha de 44 px: "‹ " e o passo de cima com link, e o botão "Caminho" (`aria-expanded`, `aria-controls`), que abre a lista inteira, um passo por linha de 44 px [pedido: "quero acesso fácil a esses caminhos"]
- **B-7** — Alvo desconhecido (`passos` vazio) não mostra faixa, e as abas ficam como na raiz. A faixa se atualiza com os avisos do servidor por `useLiveCalmo(30_000)`, e só quando há caminho [pedido: "quero acesso fácil a esses caminhos"]

## Onde mexer (arquivo e função)
- novo `src/components/Caminho.tsx`, com os estilos em `src/components/caminho.css` (`import "./caminho.css"`, como `Factories.tsx` faz):
  - `alvoDoEndereco(rota, params)`: puro; devolve `{ alvo, lista }`, com `alvo` pronto para a consulta (`"tarefa=10"`) ou `null`, e `lista` com o nome da aba quando a página é uma lista. Com mais de um parâmetro, vale o mais específico que aquela lista aceita. Valor fora do formato conta como ausente
  - `CaminhoProvider`: um contexto com o alvo e a resposta, buscada **uma vez** para a faixa e para as abas: `useBusca(alvo && `/api/caminho?${alvo}`, versao)`
  - `useCaminho()` e `Caminho`, a faixa
  - o ritmo ao vivo fica num componente filho, que só existe quando há alvo: `useLiveCalmo` abre a conexão ao vivo de quem o chama
- `src/app/layout.tsx`: `CaminhoProvider` em volta do conteúdo do `body`, e `<Caminho />` logo depois do `header.top`
- `src/components/ThemeButton.tsx`: só `Abas`, com `useCaminho()` e `int` (`format.ts`)

Os tipos vêm de `src/server/recorte.ts` com `import type` (não leva código do servidor para a tela). `useBusca` e `useLiveCalmo` estão em `src/components/data.ts`.

## Medidas e cores
- A faixa tem a largura do conteúdo: `max-width: 1280px` e `calc(100% - 32px)`; a partir de 900 px, `calc(100% - 48px)`, centrada. Borda de baixo `1px solid var(--color-border)`: com ela, 36 px.
- Com a faixa, o conteúdo começa 8 px abaixo dela, em vez de 16 (`.caminho ~ .shell`).
- A coluna da lista da execução aberta perde altura com a faixa: lá o cartão de filtros passa a ter 12 px de respiro em cima e embaixo, em vez de 16 (`.caminho ~ .shell .zona-lista .run-filtros { padding-block: 12px; }`). Sem isso, a 1440×900 cabem 8 execuções inteiras, e o teste LC-3 (`tests/e2e/lista-cartao.spec.ts`) pede 9.
- Até 600 px as abas ficam numa grade de quatro colunas iguais, e a 360 px "Traces 1.199" não cabe na dela. Com número nas abas, as colunas seguem o conteúdo: `header.top nav:has(.aba-n) { grid-template-columns: repeat(4, auto); }`. Os estilos vão todos em `caminho.css`; `globals.css` não muda.
- Cor fraca: `var(--color-muted)`; passo atual: `var(--color-ink)`; ponto: `var(--ocioso)`. Nenhuma cor nova.
- `globals.css` tira animação e transição de tudo: não use nenhuma.

## Context
Os testes já estão no repositório: `tests/e2e/caminho-no-topo.spec.ts`. Seis deles trocam a resposta de `/api/caminho`; o CM-6 usa o servidor de verdade. Leia-os primeiro: dizem o texto exato de cada passo.

## Goal
De qualquer página de uma factory, tarefa, execução ou trace, um clique leva a qualquer passo acima, e as abas mostram só o que é dali.

## Mensagens esperadas na base (medidas em 23/12)
- CM-1: `Locator: getByRole('navigation', { name: 'Caminho' })` · `Expected: 1` · `Received: 0`
- CM-3: nas abas, esperava "Tarefas 13", "Execuções 2" e "Traces 1.199"; vieram os nomes sem número (`- Expected - 3`, `+ Received + 3`)
- CM-4 e CM-6: `Locator: getByRole('navigation', { name: 'Caminho' }).getByRole('listitem')`, lista vazia (`- Expected - 5`, `+ Received + 1`)
- CM-5: o mesmo lugar, `Expected: 4` · `Received: 0`
- CM-2 e CM-7 **já passam** na base e têm de continuar passando: na raiz de cada aba nada muda, e alvo desconhecido não mostra caminho nem aviso

## Rótulos
- texto novo: "Caminho" (nome da faixa e botão do celular), "Tarefa", "Execução", "Trace"

## Bordas
- entrada: `/traces?tarefa=<texto>` é filtro por título, não recorte: sem faixa (tests/e2e/caminho-no-topo.spec.ts, eval_2)
- legado: na raiz de cada aba, a barra segue igual, sem pedido novo (tests/e2e/caminho-no-topo.spec.ts, eval_2)
- colisao: a faixa e as abas dividem um pedido só (tests/e2e/caminho-no-topo.spec.ts, eval_2)
- tempo: n/a — nenhuma conta de tempo na tela; o texto da hora vem do servidor
- falha: alvo desconhecido não mostra faixa nem o aviso de dado velho (tests/e2e/caminho-no-topo.spec.ts, eval_2)
- real: com o servidor de verdade, o número de cada aba é o da lista no mesmo endereço (tests/e2e/caminho-no-topo.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/caminho-no-topo.spec.ts && npm run typecheck
}
# eval_2: a faixa, as abas recortadas e o que já cobria a barra do topo
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock bash -c 'npx playwright test tests/e2e/caminho-no-topo.spec.ts tests/e2e/casca.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/tarefa-pagina.spec.ts && npx playwright test tests/e2e/lista-cartao.spec.ts -g LC-3'; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a faixa e as abas compilam (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o caminho em cada página, as abas recortadas, o celular e a barra de sempre (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 150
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
- worker: Bia | especialista-telas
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
