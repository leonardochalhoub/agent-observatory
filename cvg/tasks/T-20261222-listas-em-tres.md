---
id: T-20261222-listas-em-tres
title: "Tarefas e Execuções em três idiomas, e a lista de Tarefas ao vivo"
titulo: "Tarefas e Execuções em três idiomas, Tarefas ao vivo"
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
  - src/components/Tarefas.tsx
  - src/components/Runs.tsx
  - src/components/format.ts
  - src/components/tarefas.css
  - src/lib/period.ts
  - src/lib/idioma.ts
  - src/app/tarefas/page.tsx
  - src/app/execucoes/page.tsx
  - src/components/MaisPaginas.tsx
  - src/components/mais-paginas.css
  - tests/e2e/exec-lista.spec.ts
  - tests/e2e/execucoes-lista.spec.ts
  - tests/e2e/idioma-principal.spec.ts
  - tests/e2e/lista-cartao.spec.ts
  - tests/e2e/menu-da-barra.spec.ts
  - tests/e2e/soltos-grupo.spec.ts
  - tests/e2e/soltos-no-fim.spec.ts
  - tests/unit/idioma-principal.spec.ts
  - tests/unit/projeto-e-papel.spec.ts
creates_paths:
  - src/i18n/listas.json
  - src/components/CabecaDaLista.tsx
  - tests/unit/listas-numeros.spec.ts
  - tests/e2e/listas-idioma.spec.ts
  - tests/fixtures/idioma/listas.arquivos
source_note: "F18a listas-em-tres"
created: 2026-12-24T09:43:11Z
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
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/listas-numeros.spec.ts
    - tests/e2e/listas-idioma.spec.ts
    - tests/fixtures/idioma/listas.arquivos
    - tests/e2e/exec-lista.spec.ts
    - tests/e2e/execucoes-lista.spec.ts
    - tests/e2e/idioma-principal.spec.ts
    - tests/e2e/lista-cartao.spec.ts
    - tests/e2e/menu-da-barra.spec.ts
    - tests/e2e/soltos-grupo.spec.ts
    - tests/e2e/soltos-no-fim.spec.ts
    - tests/unit/idioma-principal.spec.ts
    - tests/unit/projeto-e-papel.spec.ts
signed_off: true
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-24T09:49:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4c5feebc169ec4660d89295e7092268c76a5aa593645413402943a9504e412a6
---
Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# Tarefas e Execuções em três idiomas, e a lista de Tarefas ao vivo

## Pedido do dono
"adicione a seu lado esquerdo toggle pt-br/spanish spain/english usa with flags, que traduza tudo, menos os inputs do usuário e os traces etc. toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12/2026 21:11, chat do Professor).

"às vezes você escreve SUPERVISOR e às vezes supervisor. Vamos determinar um padrão geral. sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (23/12, 16:10).

"toda a UI precisa estar de acordo com o padrão numérico. Em PT-BR, 3386,14 é US$ 3.386,14" (23/12, 17:26).

"eu quero todas ao vivo, com opção de pausar" (23/12, 19:08, chat do Tech Lead). Pausar não entra aqui (tarefa 232).

"ali dentro, um card deve aparecer contando Performance e Ingestão" (24/12, 01:26, sobre o menu de três pontos; o clique que fecha o cartão é o acerto do mesmo pedido).

Decisões que valem aqui (anexo da folha, D1 a D4): "pai desconhecido" vira "não ficou registrado quem chamou"; uma situação tem um nome só no painel, e quem manda é o quadro da página principal; 30 segundos de atualização; o aviso "ao vivo" divide a linha do título.

## Goal
As listas de Tarefas e de Execuções saem inteiras em português, espanhol e inglês, com os números e as datas do idioma, e a lista de Tarefas se atualiza sozinha; o menu de três pontos só fecha quando se clica fora dele.

## Behavior
- **B-1** — Todo texto de tela das duas listas, inclusive o que só o leitor de tela fala, passa por `t(...)` e tem espanhol e inglês na tabela `src/i18n/listas.json`. Título de tarefa, de execução, nome de agente, de projeto, de factory e de bot ficam iguais nos três idiomas [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."]
- **B-2** — Operação não se traduz: "Trace" fica igual nos três idiomas, e o texto que alguém escreveu aparece idêntico, mesmo quando é uma palavra da tela ("Esperando") [pedido: "toda operação nunca pode ser traduzida"]
- **B-3** — Trocar o idioma não recomeça a lista: filtro, ordem escolhida, quantidade à vista (10, 25, 50 ou Tudo), rolagem e busca digitada ficam como estavam [pedido: "tradução é para todo o resto"]
- **B-4** — SUPERVISOR, WORKER e JUIZ aparecem em maiúsculas nos três idiomas (JUEZ e JUDGE para o juiz em espanhol e inglês), e o nome do modelo fica em `<strong>` no subtítulo do cartão, como o único trecho em negrito [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-5** — A lista de Execuções diz "{n} WORKER(S) sem SUPERVISOR" no grupo de soltos, e no grupo de antes de 21/12/2026 diz "De antes de 21/12/2026: {n} WORKER(S) sem SUPERVISOR conhecido". O motivo sai em palavras simples pela tabela pequena de Runs.tsx (`pai desconhecido` → "não ficou registrado quem chamou"; `dois candidatos` → "duas conversas podem ter chamado"; `lançado por script, antes do registro de nascimento` → "começou antes de o painel registrar quem chama quem"); o que não está na tabela aparece como veio [pedido: "Vamos determinar um padrão geral"]
- **B-6** — O filtro de estado de Tarefas usa as palavras do quadro: "Esperando você" (no lugar de "Precisa de você") e "Esperando" (no lugar de "Aguardando"), com os textos que `principal.json` já tem [pedido: "Vamos determinar um padrão geral"]
- **B-7** — Contagens, custos e horas seguem o idioma com separador a partir de 1.000 também em espanhol (`int`, `dolar` e `duration` com `useGrouping: "always"`): 3.386,14 em português e espanhol, 3,386.14 em inglês; em português e inglês o resultado de hoje não muda [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-8** — Em inglês o mês vem antes do dia nas datas da lista (pelo `datas()` que já existe), e "21/12/2026 a 22/12/2026" vira "12/21/2026 to 12/22/2026" [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-9** — A lista de Tarefas se atualiza sozinha, no máximo uma vez a cada 30 segundos (`useLiveCalmo(30_000)` como em Factories): o primeiro aviso sobe na hora, e os que chegam na mesma janela viram um pedido só, no fim dela [pedido: "eu quero todas ao vivo"]
- **B-10** — A atualização não mexe no que a pessoa faz: filtro, ordem, quantidade à vista, rolagem e cartão em foco continuam; o número novo aparece sem recarregar [pedido: "eu quero todas ao vivo"]
- **B-11** — O aviso "ao vivo · dados de HH:MM:SS" (`LiveStatus dados={certo}`) fica na linha do título, à direita, nas duas listas, e diz de que horário são os números; a linha não desce por causa dele, e o título quebra para baixo só se não couber [pedido: "eu quero todas ao vivo"]
- **B-12** — Com um cartão da barra aberto (o de três pontos ou o de idiomas), o clique na página só fecha o cartão: a regra `body:has(header.top [popover]:popover-open) > :not(header), body:has(header.top [popover]:popover-open) > :not(header) * { pointer-events: none !important; }` vale em `src/components/mais-paginas.css` (o `*` e o `!important` porque cartões com `pointer-events: all` venciam a regra simples), e até 720 px o escurecido começa abaixo da barra (`#mais-paginas::backdrop { top: var(--barra) }`, com `--barra` posto por `posiciona()` em `MaisPaginas.tsx`). Os três pontos e as abas ficam com a cor cheia e funcionam [pedido: "ali dentro, um card deve aparecer"]
- **B-13** — Esc fecha o cartão e devolve o foco ao botão de três pontos; clicar nos três pontos fecha; as abas da barra continuam abrindo as páginas com o cartão aberto [pedido: "ali dentro, um card deve aparecer"]

## Armadilhas
Não fazer:
- traduzir um título, um nome de agente, de bot ou de projeto, ou "Trace"
- montar frase por pedaço ("{x} de {conta}"): `traduz()` casa o texto inteiro, e uma chave sem texto fixo casa com nome de gente
- afrouxar o `i` da negação em exec-lista (`/worker|juiz|200k/i`) para o teste passar
- cor fixa nova em `.ts`/`.tsx`; altura de linha, cor e coluna da lista não mudam
- aviso ao vivo com `setInterval` próprio: a atualização é `useLiveCalmo(30_000)`
- esperar 30 s de verdade no teste de ao vivo: o relógio é do teste
- encurtar uma frase do anexo A para caber numa linha: se reprovar, relate a medida

Fora do alcance desta folha:
- `src/server/**`, `src/components/Idioma.tsx`, `Marca.tsx`, `Titulo.tsx`, `Detail.tsx`, `RunTabs.tsx` (o aviso lateral fica como está)
- `src/lib/factories.ts` (`plural`), `src/lib/indicadores.ts` (`num`), `src/lib/dias.ts`
- `src/i18n/*.json` fora de `listas.json`; a chave "{n} tarefa" continua em `desempenho.json`
- as telas Desempenho, Ingestão, Traces, FinOps e a página de tarefa e de execução (fora do escopo, cada uma na sua tarefa)
- `config/`, `docs/`, o botão de pausar (tarefa 232) e o filtro por factory no topo (tarefa 243)

## Context
Anexos da folha (SPEC_F74_LISTAS_EM_TRES_IDIOMAS.md, v3, lidos no `painel-v1` em `978daa7b`): A (as frases), B (o que muda por arquivo), C (testes antigos), D (testes novos), E (bordas), F (medidas na prévia). Conferido contra o código de hoje; o que mudou está na seção "Onde mexer".

Fontes: `src/components/Tarefas.tsx` (filtros, cartão, contadores), `src/components/Runs.tsx` (lista, grupos, selos, atalhos), `src/components/format.ts` (`papel`, `subtitulo`, `int`, `dolar`, `duration`), `src/lib/period.ts` (`formatDuration`), `src/lib/idioma.ts` (`t`, `traduz`, `datas`), `src/components/data.ts` (`LiveStatus`, `useLiveCalmo`, `useBusca`), `src/components/tarefas.css`, `src/app/tarefas/page.tsx`, `src/app/execucoes/page.tsx`.

Medido nesta conferência (`~/.local/state/professor/bin/mede-texto.mjs`, prévia em 4400, 1272 px, fonte do corpo): as 14 frases mais longas de A nos três idiomas cabem em 458 px ou menos (a maior: "De antes de 21/12/2026: {n} WORKERS sem SUPERVISOR conhecido", 458 px em português; "From before 12/21/2026: {n} WORKERS with no known SUPERVISOR", 451 px em inglês). Nenhum lugar de linha foi passado à ferramenta; a conferência de coluna é a A-1 (estouro em 1248, 984 e 390 px). As outras 45 frases não foram medidas.

## Onde mexer (arquivo e função)
1. **`src/i18n/listas.json`** (novo): as 58 chaves do anexo A. Sai a chave `"{n} tarefa"`, que `src/i18n/desempenho.json` já tem com a mesma tradução (o teste `ID-1` recusa repetida).
2. **`src/components/CabecaDaLista.tsx`** (novo): `useIdioma()`, o `<h1>` com `t(titulo)` e, na mesma linha, à direita, `<LiveStatus dados={dados} />`. Props: `titulo: Chave`, `dados?: number | null`.
3. **`src/app/tarefas/page.tsx`**: sai o `<h1>Tarefas</h1>`; `Tarefas.tsx` desenha a cabeça com a hora dos números.
4. **`src/app/execucoes/page.tsx`**: sai o `<h1>` e o `<LiveStatus />` soltos; entra `<CabecaDaLista titulo="Execuções" />`.
5. **`src/components/Tarefas.tsx`**: `useIdioma()` na primeira linha; textos por `t`; `useBusca(url, useLiveCalmo(30_000))` e `certo` para a cabeça; `semExecucao(...)` passa por `traduz`; `periodoDe` passa por `datas`; contagens por `int`; `ESTADOS` com os rótulos do quadro (B-6); `plural` com `t` e a palavra em chave; a opção "Tudo ({n})" e as opções de quantas por `t`.
6. **`src/components/Runs.tsx`**: `useIdioma()`; textos por `t` (Buscar, Só com WORKERS, Tarefa, Todas as tarefas, Nenhuma execução..., Carregar mais ({n}), Atualizar, Tarefa: {titulo}, Abrir a tarefa); tabela pequena de motivos (B-5), com o que não está nela como veio; o grupo e o título de antes em `t`; o subtítulo em pedaços, com o modelo em `<strong>` (`subtitulo` continua devolvendo o texto inteiro para o `title`); `Selo` recebe o texto já escrito com o número (`texto`), sem `children.slice(String(num).length + 1)`, que corta "1.234 WORKERS" errado.
7. **`src/components/format.ts`**: `papel()` devolve `t("WORKER")`, `t("JUIZ")` e `t("SUPERVISOR")`; `subtitulo` ganha, ao lado, uma função que devolve os pedaços; `int` e `dolar` com `useGrouping: "always"` (o mesmo que `src/server/horas.ts` já usa); `duration` passa `localAtual()`.
8. **`src/lib/period.ts`**: `formatDuration(ms, local = "pt-BR")`, com `h.toLocaleString(local, { useGrouping: "always" })`. Sem o `useGrouping`, `es-ES` mostra "1234 h" e a A-4 reprova. O servidor continua chamando sem o segundo valor. As unidades "h", "min" e "s" são iguais nos três idiomas: não precisam de chave.
9. **`src/lib/idioma.ts`**: a linha do `import` e a da soma das tabelas (`...listas`).
10. **`src/components/tarefas.css`**: a linha do título (`.cab-lista`): título à esquerda, aviso à direita, quebrando para baixo só se não couber. Altura de linha, cores e colunas não mudam.
11. **`src/components/MaisPaginas.tsx`**: `posiciona()` põe `--barra` no cartão (`barra.getBoundingClientRect().bottom`). Não estava na tabela B; a regra do escurecido precisa dele (B-12).
12. **`src/components/mais-paginas.css`**: `#mais-paginas::backdrop { top: var(--barra) }` até 720 px. Não estava na tabela B.
13. **`src/components/mais-paginas.css`** também: a regra do clique fora (B-12), com o seletor acima. `src/app/globals.css` NÃO muda (o repositório recusa mais de 12 arquivos; se o código anterior a pôs lá, mova).
14. **`tests/fixtures/idioma/listas.arquivos`** (novo): as cinco telas que ID-4 confere, uma por linha: `CabecaDaLista.tsx`, `Tarefas.tsx`, `Runs.tsx`, `format.ts`, `tarefas-lista.ts`.

Fora deste contrato: `src/lib/factories.ts` (`plural`), `src/lib/indicadores.ts` (`num`), `src/lib/dias.ts`, `src/components/RunTabs.tsx` (aviso lateral).

## Textos
Os do anexo A, letra por letra. Nenhuma frase é montada por pedaço: `{n}`, `{x}`, `{titulo}` são os únicos lugares. A tabela de motivos (B-5) tem três chaves: "não ficou registrado quem chamou", "duas conversas podem ter chamado" e "começou antes de o painel registrar quem chama quem", com o espanhol e o inglês do anexo A.

## Rótulos
- Estado
- Todos os estados
- Esperando você
- Esperando
- Em andamento
- Precisa de você
- Aguardando
- worker solto
- workers soltos
- executor da fábrica
- pai desconhecido
- Antes do registro de nascimento
- Só com workers
- Carregar mais
- ao vivo

## Testes que mudam (anexo C, com o grep de hoje)
- `tests/unit/projeto-e-papel.spec.ts` (P-2): "executor da fábrica" → "WORKER", "juiz" → "JUIZ", "supervisor" → "SUPERVISOR". O motivo "pai desconhecido" continua cru no `subtitulo`: a tradução é da tela (Runs.tsx).
- `tests/unit/idioma-principal.spec.ts` (linha 22): es "1491" → "1.491" (int).
- `tests/e2e/idioma-principal.spec.ts` (IP-2, linha 58 e 63; IP-5, linha 153): es "1491" → "1.491", "1640" → "1.640" (o aviso do painel usa `int`). O anexo cita só IP-2; IP-5 tem o mesmo número.
- `tests/e2e/exec-lista.spec.ts`: "2 workers" → "2 WORKERS", "1 juiz" → "1 JUIZ"; a negação ganha o `i` (`/worker|juiz|200k/i`).
- `tests/e2e/execucoes-lista.spec.ts` (L-1): `/painel\s*·\s*supervisor/` → `SUPERVISOR`; "2 workers" → "2 WORKERS", "1 juiz" → "1 JUIZ".
- `tests/e2e/lista-cartao.spec.ts` (LC-7): `/12 WORKERS/`, `/3 JUÍZES/`.
- `tests/e2e/soltos-grupo.spec.ts` (SG-1, SG-2): título "3 WORKERS sem SUPERVISOR · painel · 20/12"; motivos exibidos ("começou antes…", "não ficou registrado…") nas linhas do grupo e no `run-projeto`.
- `tests/e2e/soltos-no-fim.spec.ts` (SF-3, SF-4): "De antes de 21/12/2026: 3 WORKERS sem SUPERVISOR conhecido"; "2 WORKERS sem SUPERVISOR · painel · 20/12"; "1 WORKER sem SUPERVISOR · painel · 19/12".
- Conferidos sem mudança: `tests/e2e/lista-de-tarefas.spec.ts` e `tests/e2e/alvos-390-tarefas.spec.ts` (só citam Estado, Bot, Período, Ordem, Mais recentes, Esperando a primeira execução, "Nenhuma tarefa registrada ainda.", que não mudam em português).

## Testes novos (anexo D)
- `tests/unit/listas-numeros.spec.ts` (A-4): 999, 1.000, 1.234, 12.345 e 3386,14 em `int`, `dolar` e `duration`, nos três idiomas. Vermelho na base: es e en (ver "Medido" em Context).
- `tests/e2e/listas-idioma.spec.ts`: LI-1 (Tarefas, 1.234 tarefas, `confereTela`, com o título "Esperando" como colisão), LI-2 (Execuções, `confereTela`), LI-3 (troca sem recomeçar), LI-4 (frases exatas e modelo em negrito, filtro de estado), LI-5 (ao vivo, EventSource falso como em FPE-2, relógio na mão como em aviso-calmo).
- `tests/e2e/menu-da-barra.spec.ts`: A-7 nos casos novos (1272, 984 e 390 px, mouse e toque: "6 meses", cartão do quadro e rodapé fecham; três pontos fecham; Esc devolve o foco), e a aba que abre a página com o cartão aberto. O roteiro de ensaio é `~/.local/state/obs-273/clique-fora.mjs`.

## Bordas
- entrada: 1.234 tarefas, 60 com filtro e 25 à vista, e uma tarefa só (tests/e2e/listas-idioma.spec.ts)
- legado: motivos antigos ("pai desconhecido", antes do registro de nascimento) e subtítulo sem tradução conhecida (tests/unit/projeto-e-papel.spec.ts)
- colisao: título de tarefa igual a um texto do painel ("Esperando") não se traduz (tests/e2e/listas-idioma.spec.ts)
- tempo: dois avisos na mesma janela viram um pedido só (tests/e2e/listas-idioma.spec.ts)
- falha: n/a — a folha não muda como a busca trata erro; o aviso de dados antigos já é do LiveStatus
- real: n/a — dado real não entra em teste; a SUPERVISORA usa as duas listas na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos e unidade (tabela, números, papel, espelho de idioma e a varredura de src)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40; rc=${PIPESTATUS[0]}; [ "$rc" -eq 0 ] || return "$rc"
  timeout 120 nice -n 10 npx vitest run tests/unit/listas-numeros.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/projeto-e-papel.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40; return "${PIPESTATUS[0]}"
}
# eval_2: a tela de verdade, com o build feito; só as telas que a mudança altera
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  for f in tests/e2e/listas-idioma.spec.ts tests/e2e/menu-da-barra.spec.ts; do test -f "$f" || return 1; done
  npm run build 2>&1 | tail -40; rc=${PIPESTATUS[0]}; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/listas-idioma.spec.ts tests/e2e/menu-da-barra.spec.ts tests/e2e/exec-lista.spec.ts tests/e2e/execucoes-lista.spec.ts tests/e2e/lista-cartao.spec.ts tests/e2e/soltos-grupo.spec.ts tests/e2e/soltos-no-fim.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/lista-de-tarefas.spec.ts -g "LI-|A-7|lista: nome|L-1|LC-7|SG-1|SG-2|SF-3|SF-4|IP-2|IP-5|LT-1|LT-4|LT-5" 2>&1 | tail -40
  return "${PIPESTATUS[0]}"
}
```

Limite de navegador: 3 minutos para o eval_2 (o `-g` já corta a lista). Não medido nesta conferência; LI-1 e LI-2 carregam três idiomas e três larguras cada uma.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: typecheck, números (A-4), tabela e espelho de idioma (ID-1, ID-4), papel e subtítulo (P-2) e a varredura de src (static)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4, B-7]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "tela: listas em espanhol e inglês com textos traduzidos e operação intacta, troca sem recomeçar, frases exatas, ao vivo de 30 s, menu que só fecha, e os testes antigos que mudam"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-8, B-9, B-10, B-11, B-12, B-13]
    terminal: true
    expected_duration_sec: 180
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

## Papéis
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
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
