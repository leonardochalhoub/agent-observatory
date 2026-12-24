---
id: T-20261222-um-supervisor-por-vez-c2
title: "A página da tarefa mostra um SUPERVISOR por vez"
titulo: "Um supervisor por vez"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-tarefa-cabe-e]
supersedes: (none)

touches_paths:
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/SeletorSupervisor.tsx
  - src/i18n/spec.json
  - src/lib/graph-layout.ts
  - src/components/Graph.tsx
  - src/app/globals.css
creates_paths:
  - src/components/SeletorSupervisor.tsx
source_note: "SPEC_F64 folha um-supervisor-por-vez (tarefa 264)"
created: 2026-12-24T12:00:00Z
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
accepted: false
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T08:51:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:674462e27db395488b664ca87bf816b02d49f2c488a23b1d7853326b56cde44f
---
Papel: worker Lia | especialista-telas; leia a definição dela e atue como tal.

# A página da tarefa mostra um SUPERVISOR por vez

## Pedido do dono
"essas páginas também podem caber numa tela, com o footer" (23/12, 23h48). "quando expandir, expanda tudo e a página se ajusta" (23/12, 23h09).

Contexto: Com vários SUPERVISORES a página vira uma pilha e não cabe na tela. Ela passa a mostrar um por vez, com um seletor, e "Ver todos" para quem quiser a pilha (SPEC_F64, R-19 a R-22).

## Behavior
- **B-1** — De 900 px de largura em diante, com 2 ou mais supervisores, há um só `despacho` na página, sem cabeçalho e sem "Execução →": o primeiro de `ordemDosDespachos` (quem trabalha; sem ninguém, o mais novo). "Expandir tudo" e "Recolher tudo" saem. Com um supervisor só não há seletor [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-2** — O seletor (`data-testid="seletor-supervisor"`), entre os números e o trilho, mostra "{n} de {total}" (n pela ordem de início) e o nome (`nomeDoDespacho`); o nome falado contém "Trocar de SUPERVISOR", a contagem e o nome. A lista (`lista-supervisores`, `popover` nativo como `Idioma.tsx`, largura até 440 px, altura até 360, rola por dentro, sem busca) tem um botão `supervisor-item` por supervisor, na ordem de `ordemDosDespachos`, com nome, situação (símbolo e palavra), "início dd/mm HH:mm" e custo (sem valor, não aparece), e `aria-current="true"` no que está à vista [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-3** — Pelo teclado: Enter no seletor abre e leva o foco ao supervisor à vista, as setas andam, Enter escolhe, Esc fecha; escolher ou fechar devolve o foco ao seletor [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-4** — Na lista, o botão `ver-todos` ("Ver todos ({n})") mostra todos, um embaixo do outro, com cabeçalho e "Execução →", e a página cresce. O seletor passa a ler "Todos · {n}", com nome falado "Mostrar um por vez", e o clique volta ao supervisor que estava à vista, sem abrir a lista [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-5** — Em "Ver todos" até 12 começam abertos; acima de 12, os 12 primeiros da ordem abertos e os outros só com a faixa do cabeçalho [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-6** — `Graph` só é montado no supervisor à vista ou no grupo aberto: com um por vez, uma arquitetura só é buscada [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-7** — A escolha guarda o `ref`, nunca a posição, e o ao vivo não a muda. Sem escolha e sem painel aberto, a página acompanha quem trabalha; com o painel aberto fica onde está. Supervisor novo entra na lista aberta sem fechá-la. Escolher outro fecha o painel do agente [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-8** — A página com um por vez cabe como a de um só (anexo I: topo 169 e caixa 414 a 1272 × 649; 213 e 383 a 984 × 662; 665 a 1440 × 900; 845 a 1920 × 1080). O seletor fica na linha dos números: a 1272 e acima, 40 px de altura com o nome e no máximo 447 px; a 984, 28 px e só "{n} de {total}" (96 px ou mais), com o nome na lista e no nome falado [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-9** — Até 899 px não há seletor: os grupos ficam um embaixo do outro, com cabeçalho, como hoje; a página reage à mudança de largura [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-10** — Com o painel aberto num agente da camada 1 (o SUPERVISOR), `reenquadra` devolve a `abertura`: ele a ~16 px do alto e a primeira fileira de workers inteira na altura. Worker escolhido segue a regra de hoje [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-11** — Na página da tarefa, com a legenda na barra, o meio do texto dela ("delegou", "retorno") é o meio dos botões, com 1 px de tolerância (hoje 3 px acima). A 984 × 662 nada muda [pedido: "essas páginas também podem caber numa tela, com o footer"]
- **B-12** — Textos novos em `src/i18n/spec.json`, nos três idiomas, como no anexo H: "{n} de {total}", "Todos · {n}", "Trocar de SUPERVISOR", "Ver todos ({n})", "Mostrar um por vez", "início {quando}" [pedido: "essas páginas também podem caber numa tela, com o footer"]

## Onde mexer (arquivo e função)
- novo: `src/components/SeletorSupervisor.tsx` (botão e lista), listado em `tests/fixtures/idioma/spec.arquivos` (criar se não existir; se a folha paralela já criou, acrescentar a linha).
- `src/app/tarefas/[numero]/page.tsx` e `tarefa.css`: a escolha, "Ver todos", a montagem só do que está à vista ou aberto; tiram-se os botões `.tarefa-grupos`. O `total` de `fotoDoDespacho` continua sendo o número de supervisores (a imagem diz "grupo n de total").
- `src/lib/graph-layout.ts`, função `reenquadra`: escolhido na camada 1 devolve a `abertura`, que já existe.
- `src/components/Graph.tsx` ou `src/app/globals.css` (`.tarefa-cabe .legenda[data-lugar="barra"]`): o alinhamento vertical. `right` 172/188 px fica.

## Folha paralela
`spec-na-tela` mexe ao mesmo tempo em `page.tsx`, `tarefa.css` e `spec.json`: no conteúdo da aba Spec e no trilho da tarefa sem SUPERVISOR. Esta folha mexe SÓ no painel da aba Arquitetura (e na linha dos números, para o seletor). Não tocar o bloco do trilho, a aba Spec, nem o bloco do título (a folha E leva as abas para lá). Em `spec.json`, só acrescentar as seis chaves.

## Bordas
- entrada: 1, 3, 5 e 14 supervisores, sem custo, nome de 130 letras, es e en (tests/e2e/um-supervisor.spec.ts, US-2, US-3, US-7, US-9, US-11)
- legado: supervisor sem conversa registrada segue com a frase de hoje; a página da execução não muda fora do B-10 (tests/e2e/arquitetura-da-tarefa.spec.ts, AT-1; tests/e2e/grafo-reenquadra.spec.ts)
- colisao: supervisor novo chega com a lista aberta ou com o painel aberto (tests/e2e/um-supervisor.spec.ts, US-5)
- tempo: ao vivo sem escolha acompanha quem trabalha; a janela muda de 899 para 900 px (tests/e2e/um-supervisor.spec.ts, US-5, US-10)
- falha: janela baixa 1272 × 560 rola com a caixa em 377; até 899 px sem seletor e sem rolagem lateral (tests/e2e/um-supervisor.spec.ts, US-9, US-10)
- real: no servidor compilado, a imagem baixada é a do supervisor à vista, e o painel no SUPERVISOR mostra a equipe (tests/e2e/imagem-arquitetura.spec.ts, IA-6; tests/e2e/um-supervisor.spec.ts, US-12)

## Context
- SPEC_F64, anexos F, G, H e I; decisões 23 a 31 do coordenador (valem sobre a resposta 6 do Designer): sem busca na lista (24), "Ver todos" é um rótulo só (25), "Execução →" só em "Ver todos" (29), seletor até 447 px (31).
- Testes antigos ajustados nesta folha: TP-2, TP-5, TP-6 (só a contagem de grupos), TP-7, AT-1 a AT-4, IA-6; `tests/e2e/imagem.ts` ganha `verTodos`. AT-5 não muda (390 px).
- Vermelho confirmado em 24/12 na base: US-1 a US-11 e os ajustados falham por falta do seletor (US-12: SUPERVISOR 67,5 px fora dos 16 esperados; US-13: legenda 3 px fora do meio); guardas TP-1, TP-3, TP-4, TP-8, AT-5, AT-6 passam.
- Repositório público: só dados inventados.

## Ciclo anterior

- causa: consertos de teste entraram depois do contrato e o aceite os contou fora do escopo
- correcao: base nova com os testes corrigidos antes do contrato
- skill: Conserto de teste se comita antes do bind, com contrato novo
- código guardado: o desta folha é reposto na sua árvore com marcas de conflito (`<<<<<<<`) em `src/app/tarefas/[numero]/page.tsx`, `src/i18n/spec.json` e `tests/fixtures/idioma/spec.arquivos`, porque a aba Spec (`spec-na-tela`) entrou antes no `painel-v1`. Resolva todas as marcas mantendo os dois comportamentos: a aba e o endereço da spec como estão no `painel-v1` (lado "ours") e o seletor desta folha (lado "theirs"; a `escolha` do seletor precisa de outro nome, e o `useState` de `aba` do lado "theirs" sai). Em `spec.json` e `spec.arquivos` ficam as linhas dos dois lados. Não reescreva o resto.

## Goal
Uma tarefa com vários SUPERVISORES cabe na tela como a de um só, e a pessoa escolhe qual ver.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/components/SeletorSupervisor.tsx && grep -qx 'src/components/SeletorSupervisor.tsx' tests/fixtures/idioma/spec.arquivos && npm run typecheck && npx vitest run tests/unit/reenquadra-supervisor.spec.ts && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts && npx vitest run tests/unit/graph-layout.spec.ts
}
# eval_2: telas (cada arquivo sozinho, com o lock, compilando antes)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && { npm run build > /tmp/b-build.txt 2>&1 || { tail -40 /tmp/b-build.txt; git checkout -q -- next-env.d.ts; false; }; } && git checkout -q -- next-env.d.ts && test -f tests/e2e/um-supervisor.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/um-supervisor.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-pagina.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/arquitetura-da-tarefa.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/imagem-arquitetura.spec.ts -g "IA-(1|5|6):" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-cabe.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-reenquadra.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cabecalho-compacto.spec.ts -g "K-(2|4):" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-layout.spec.ts -g "L-6 "
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, reenquadrar no SUPERVISOR e tabelas de idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-10, B-12]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "um por vez, seletor, lista, Ver todos, ao vivo, medidas do anexo I, 899/390, painel no SUPERVISOR, legenda e as guardas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 540
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 90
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
- supervisor: Teresa | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- esconder os outros supervisores só por CSS, deixando as arquiteturas montadas
- guardar a posição em vez do `ref`
- campo de busca na lista, ou biblioteca de menu no lugar do `popover`
- mexer na aba Spec, no trilho ou no bloco do título
- piso novo em `caixaDaTarefa` (cancelado)

## Do-Not-Touch
- `src/lib/tarefa-cabe.ts`, `src/lib/tarefa.ts`, `src/lib/caixa.ts`, `src/lib/foto.ts`, `src/components/Detail.tsx`
- `tests/e2e/app.ts`, `tests/e2e/tarefa-cabe.spec.ts`, `tests/e2e/grafo-reenquadra.spec.ts`, `tests/e2e/cabecalho-compacto.spec.ts`, `tests/e2e/grafo-layout.spec.ts`

## Open Questions
- Com 1272 px e nomes compridos, o painel aberto ainda pode rolar 3 px (652 em 649): fica para a folha E, que sobe as abas para o título.
- "digitar filtra" (resposta 6, item 4) não entrou: a decisão 24 tira o campo de busca.
