---
id: T-20261222-agile-epico
title: "Aba Agile: a página de cada épico, aberta pelo nome dele"
titulo: "Agile: a página do épico"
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
  - src/lib/idioma.ts
  - src/components/Agile.tsx
  - tests/e2e/agile-epico.spec.ts
  - tests/fixtures/idioma/agile-epico.arquivos
  - tests/fixtures/agile-epico/agile-epico.json
creates_paths:
  - src/app/agile/epicos/[chave]/page.tsx
  - src/components/PaginaDoEpico.tsx
  - src/components/epico.css
  - src/i18n/agile-epico.json
source_note: "F18a agile-epico"
created: 2026-12-24T20:32:05Z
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
accepted_at: 2026-12-24T22:01:59Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/agile-epico.spec.ts
    - tests/fixtures/idioma/agile-epico.arquivos
    - tests/fixtures/agile-epico/agile-epico.json
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-24T21:23:30Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b7974621d60e2c8c012f7c021b9bf3f371df5b1264443bd89e41adcbcc9cf451
accepted_tier: 1
accepted_attempt_id: 12c6f795-637d-41db-96c9-9c5ce8892cf0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b7974621d60e2c8c012f7c021b9bf3f371df5b1264443bd89e41adcbcc9cf451
acceptance_record_digest: sha256:cf458d6f68b6f72f511fc6c443cc997c8d83076d7545b4c99c84661978fa5581
---
Papel: worker Elisa | especialista-telas; leia a definição dela e atue como tal.

# Página do épico: `/agile/epicos/<chave>`, com o nome da árvore que leva a ela

## Pedido do dono
P1 (23/12): "Precisamos criar uma aba de Agile, onde seja possível ter essa visão de Product Management. Nesta aba podem existir Épicos, e dentro dos épicos, histórias. Quero isso bem completo [...] ser muito bonito é fundamental"
P2 (23/12): "quero uma cópia personalizada do Jira. [...] A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)"
P3 (23/12, aprovado na tarefa 249): "Backlog por épico, linha do tempo com cada passagem de situação, página do épico e seis relatórios"
P4 (23/12): "eu quero todas ao vivo, com opção de pausar"
P6 (23/12): "Em todas as visões eu quero poder filtrar pela factory como padrão esse botão"
P7 (22/12): "que traduza tudo, menos os inputs do usuário e os traces etc."
P8 (23/12): "toda a UI precisa estar de acordo com o padrão numérico"
P9 (23/12, sobre a busca): "acontece bastante isso no site, já te pedi para resolver"

Esta folha entrega a página do épico e o nome da árvore que leva a ela. Não entrega a linha do tempo (folha `agile-tempo`), nem a rota `/api/agile/trabalho` (folha `agile-trabalho`, que deve estar no `painel-v1` antes de esta folha ir para produção; os testes desta folha usam essa rota mockada).

## Behavior
- **B-1** — Cada épico tem a sua página, aberta pelo nome dele na árvore: `/agile/epicos/EP-1`. Só o nome é link (`<b><a href>`, com `stopPropagation`); o resto da linha continua abrindo e fechando, e o clique com o botão do meio abre outra aba. A página tem um `h1` só, o nome do épico, e o título da aba do navegador é "EP-1 · <nome>". [pedido: "Quero isso bem completo"]
- **B-2** — A página mostra o nome, o objetivo, o andamento em histórias ("7 de 9") e em pontos ("23 de 33", na medida de pontos) e o "Pronto quando" só quando o épico tem esse campo. [pedido: "ser muito bonito é fundamental"]
- **B-3** — As histórias vêm em grupos na ordem: Em andamento, Esperando você, Esperando, Com erro, Planejada, Concluída, Cancelada. Concluída e Cancelada mostram cinco, com `button.ep-mais` "Ver mais {n}"; o clique mostra todas, o botão some e o foco vai para o link da primeira história nova. [pedido: "A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)"]
- **B-4** — Os detalhes trazem factory, período, responsáveis, custo, agentes e comentários. Custo: "nenhum gasto" com zero agentes; "custo não calculado" com `nanoUsd` nulo; senão o valor, "pelo preço oficial da API" e, com `semPreco`, "falta o custo de {n} chamadas". Agente que serviu a duas histórias conta uma vez, e custo que falta nunca vira zero. [pedido: "página do épico"]
- **B-5** — "← Anterior" e "Próximo →" andam pelos épicos da mesma factory, pelo número. Links de verdade, com `title` "Próximo épico: <nome>" e "Épico anterior: {nome}". Sem vizinho, o bloco não existe. [pedido: "página do épico"]
- **B-6** — Endereço de épico que não existe (`/agile/epicos/EP-99`, `/agile/epicos/abc`) diz "Não achei o épico {chave}." e leva de volta por "Voltar à aba Agile", sem erro de página. [pedido: "já te pedi para resolver"]
- **B-7** — O caminho do alto é "Agile › factory › marca e chave", com a factory como link para `/agile?factory=<id>`. A factory escolhida no alto da aba é a mesma nas duas telas: escolher outra na página do épico leva à aba Agile com ela aberta. [pedido: "poder filtrar pela factory como padrão esse botão"]
- **B-8** — A página atualiza sozinha (`useLiveCalmo(30_000)` e `useBatida(30_000)`, como a árvore), respeita a pausa e não fecha o que o dono abriu (as passagens e os grupos). A pílula do ao vivo fica à direita, na mesma linha. [pedido: "com opção de pausar"]
- **B-9** — Se a resposta falha e não há nada guardado, a página mostra "Não foi possível carregar os dados." com "Tentar de novo", que refaz o pedido. [pedido: "acontece bastante isso no site"]
- **B-10** — Os textos de tela passam por `t("...")` com a chave em `src/i18n/agile-epico.json`; nome, objetivo e "Pronto quando" do épico não são traduzidos; os números seguem o padrão do idioma. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."]
- **B-11** — `src/components/epico.css` é cópia byte a byte de `tests/fixtures/agile-epico/epico.css`, e as cores são tokens (`var(--...)`), nunca cor fixa em `.ts` ou `.tsx`. [pedido: "ser muito bonito é fundamental"]

## Onde mexer (arquivo e função)
1. `src/app/agile/epicos/[chave]/page.tsx` (novo): a rota; lê o parâmetro `chave` sem tratamento antes de mostrar; épico não achado vai para B-6.
2. `src/components/PaginaDoEpico.tsx` (novo): a página (item C da spec). Usa as peças da árvore, não copia.
3. `src/components/epico.css` (novo): `cp` de `tests/fixtures/agile-epico/epico.css` (sha256 `a433474413cd7587b10216ceb7f6449661697e74d7e28cb4d241aaa819eced00`).
4. `src/i18n/agile-epico.json` (novo): `cp` de `tests/fixtures/agile-epico/agile-epico.json`.
5. `src/lib/idioma.ts`: um `import agileEpico from "../i18n/agile-epico.json"` e o espalhar em `TEXTOS`, depois de `agile`.
6. `src/components/Agile.tsx`: exporta `LinhaDaHistoria`, `Sinal`, `Icone`, `iniciais`, `conta`, `textoDoPeriodo`, `NOMES` (hoje são funções locais; `agile-pecas.tsx` ainda não existe, e não criar); extrai `Barra({ historias, medida })` de `Andamento` e a usa nas duas telas; o nome do épico vira link; importa `epico.css` (as regras do link estão no fim dele).
7. `tests/fixtures/idioma/agile-epico.arquivos` já está no repositório: não edite.

São 6 arquivos fora de `tests/`, abaixo do teto de 12.

## Armadilhas
1. **"Ver mais {n}"** já existe em `src/i18n/tokenomics.json` e é a que vale; a linha já saiu de `tests/fixtures/agile-epico/agile-epico.json`.
2. **O mock de hoje** (`/\/api\/agile(\?.*)?$/`) não pega `/api/agile/trabalho`. Cada teste da página mocka as duas rotas.
3. **As cores moram em variáveis de `.agile`:** a página fica dentro de um `<div className="agile"><div className="ep" data-cor-epico={cor}>`. A cor não aparece se `data-cor-epico` ficar no próprio `.agile`.
4. **`.agile button` zera todo botão**, e `globals.css` dá borda a todo `th` e `td`. O CSS pronto conta com isso: importe `epico.css` antes do da tela.
5. **"Comentários" não vai por `t`:** a chave só existe em `fontes.json`. Use `palavraComentarios()`, de `Conversa.tsx`.
6. **Até 700 px, a barra do título vira uma linha só** (`ao-vivo.css:42`). O CSS pronto conserta.
7. **O `Agile.tsx` é mexido também pela tarefa 280** (quadro e backlog). Junte o `painel-v1` antes de assinar esta folha.

## Context
- Base: `painel-v1` (`0163bae9` no dia 24/12/2026). O merge de hoje na branch `spec/agile-epico` conflita em `cvg/tasks/_state.yaml` e foi abortado; a branch está como estava.
- Os testes e a cena já estão no repositório: `tests/fixtures/agile-epico/` (cena, `esperado.json`, CSS, textos e `contas.mjs`). Os testes desta folha são escritos pela Dalva antes do bind, não por este executor: `tests/e2e/agile-epico.spec.ts` (PE-1 a PE-8, na seção H da spec) e as chaves de tela novas.
- Testes antigos que podem mudar nesta folha (a Dalva ajusta):
  - `tests/e2e/agile-epicos.spec.ts:207`: o clique em `.agile-epico-linha` com o nome "Pão quente na hora certa" pode cair no link do nome. Se cair, o clique passa a ser no resto da linha. Precisa mudar só se o teste falhar.
  - `tests/e2e/agile-epicos.spec.ts:174`: o seletor `.agile-epico-nome b` continua valido, porque o `<b>` fica em volta do `<a>`. Não precisa mudar.
  - `tests/e2e/acertos-no-celular.spec.ts:66` e `tests/e2e/agile-epicos.spec.ts:53` abrem `/agile`; não mudam nesta folha.
  - `tests/e2e/como-trabalhamos.spec.ts`: é da folha `agile-tempo`, não desta.
- Dependências: a rota `/api/agile/trabalho` (folha `agile-trabalho`) e o `/api/agile` atual. O tipo `Trabalho` vem de `src/server/agile/trabalho.ts`.

## Goal
`/agile/epicos/<chave>` mostra a página do épico com grupos, custo, vizinhos, erro e atualização ao vivo, com os dados da cena inventada; a árvore leva a ela pelo nome do épico, e a aba Agile segue igual para o resto.

## Mensagens esperadas na base
`eval_1` falha porque `src/components/PaginaDoEpico.tsx` e `src/components/epico.css` não existem; `eval_2` falha porque a rota `/agile/epicos/<chave>` responde 404 e o link do nome não existe.

## Rótulos
- Pronto quando
- Ver mais
- Anterior
- Próximo
- Voltar à aba Agile
- Tentar de novo
- custo não calculado
- nenhum gasto
- pelo preço oficial da API

## Bordas
- entrada: nome de épico com `<b>` e com 70 letras; objetivo vazio; chave em minúsculas (`ep-3`), com zero à esquerda, e com barra (tests/e2e/agile-epico.spec.ts, PE-6).
- legado: épico sem "Pronto quando" (EP-2); épico sem preço (EP-5, "custo não calculado"); épico sem trabalho (EP-7, "nenhum gasto") (tests/e2e/agile-epico.spec.ts, PE-4 e PE-6).
- colisao: "Ver mais {n}" repetido em `tokenomics.json` (Armadilha 1); `Agile.tsx` mexido pela 280 (Armadilha 7) (tests/unit/idioma.spec.ts, eval_1).
- tempo: épico com histórias só concluídas; a mesma história nova aparece duas vezes na lista de detalhes; a data sai em hora de Brasília, com `OBS_NOW` em 24/12/2026 12:00 (tests/e2e/agile-epico.spec.ts, PE-1 e PE-3).
- falha: a página mostra "Tentar de novo" quando a rota falha, e volta quando ela volta; `/api/agile` continua respondendo como hoje (tests/e2e/agile-epico.spec.ts, PE-7).
- real: n/a — a prévia com os dados reais e a foto do Designer ficam fora do repositório, na conferência da supervisora (`ensaio.mjs`, que não vai ao repositório).

Fora do alcance desta folha:
- `src/server/**`, `src/app/api/agile/**`, `src/app/agile/page.tsx` (não mudam aqui)
- `src/components/LinhaDoTempo.tsx`, `src/components/ComoTrabalhamos.tsx`, `src/components/tempo.css`, `src/components/visoes.css`, `src/lib/passagens.ts`, `src/i18n/agile-tempo.json` (folha `agile-tempo`)
- `tests/fixtures/agile-epico/*` (só `cp` para fora; nunca editar; a Dalva ou a supervisora mexem nelas)
- `tests/e2e/agile-epicos-cena.ts`, `tests/e2e/agile-epicos.spec.ts` (a Dalva ajusta só a linha 207, se precisar)
- `next-env.d.ts` (o build reescreve; não vai ao commit)

## Chaves e fontes (decidido)
- Os grupos vêm de `historias` de `/api/agile`, na ordem em que vêm; `Concluída` e `Cancelada` cortam em cinco.
- As passagens e o custo vêm de `/api/agile/trabalho`, pela chave do número da tarefa (texto) e pela chave do épico (`EP-1`).
- `prontoQuando` vem de `epicos[chave]`.

## Success Criteria

```bash
# eval_1: tipos, o CSS copiado e os textos (unidade, sem tela; até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  cmp src/components/epico.css tests/fixtures/agile-epico/epico.css || return 1
  npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma-principal.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: a página e a árvore no navegador de teste (tela). O build roda fora da trava; depois, só os casos que cobrem B-1 a B-9.
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>&1 | tail -5
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-epico.spec.ts tests/e2e/agile-epicos.spec.ts -g "PE-|AG-1|AG-4|AG-5|AG-6|AG-7|AG-8|AG-9" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, CSS copiado byte a byte e textos (idioma e estática): B-10 e B-11"
    runnable: bash
    check_type: deterministic
    verifies: [B-10, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a página do épico no navegador de teste, com a árvore que leva a ela e a falha com Tentar de novo (depois do build): B-1 a B-9"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Elisa | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
