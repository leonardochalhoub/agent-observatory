---
id: T-20261222-agile-sprints-tela-c2
title: "Sprint na aba Agile: barra, Iniciar, Fechar e a revisão"
titulo: "Sprint na aba Agile: barra e revisão"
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
  - src/components/Agile.tsx
  - src/i18n/agile.json
creates_paths:
  - src/components/sprints.css
source_note: "F18a agile-sprints-tela"
created: 2026-12-25T03:51:23Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T05:07:48Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lúcia
signed_off_at: 2026-12-25T04:57:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b62da30e1ecfdddcba26aa8dfb8833d33b3f41032d098695a40e014a11947201
accepted_tier: 1
accepted_attempt_id: 6714f74c-5190-4ce2-9ec9-2ec854700ab9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b62da30e1ecfdddcba26aa8dfb8833d33b3f41032d098695a40e014a11947201
acceptance_record_digest: sha256:c0a713e01c7feb533ba2cedfa2103a4337686af37ceda29bb944c162f78740e0
---
Papel: worker Bia | especialista-telas.

# Sprint na aba Agile: barra, Iniciar, Fechar e a revisão (tarefa 302, folha 2 de 2)

## Pedido do dono
- "se em 22/12/2026 iniciou uma sprint (botão de iniciar, depois botão de Fechar a sprint, depois review do que foi feito, quais histórias vão de uma sprint pra outra" (chat do Professor, 24/12/2026 21:10)
- "faça sprints automáticas com Número nos nomes" (mesmo chat, 21:10)

Fonte: `SPEC_T302.md` v2 e a amostra aprovada `amostra-agile.html` (fora do repositório). Esta folha depende da folha `agile-sprints-dados`: ela chama `GET` e `POST` em `/api/agile/sprints`, que a folha de dados cria.

## Behavior
- **B-1** — No topo da aba Agile, a barra mostra "Sprint N", as datas ("dd/mm – dd/mm"), o estado ("Planejada" antes de iniciar, "Em andamento" enquanto está aberta, "Fechada" depois), o progresso em pontos ("{a} de {b} pontos", somando as histórias não canceladas da factory; a pertença de cada história a uma sprint é da tarefa 305) e o botão principal. [pedido: "botão de iniciar"] Prova: S-1.
- **B-2** — Iniciar: o botão "Iniciar a Sprint N" grava e vira "Fechar a sprint", aparece "Sprint N iniciada" e o foco fica no botão principal. Outro início, mesmo com a tela desatualizada, volta 409 e não grava. [pedido: "botão de iniciar"] Prova: S-2, S-4.
- **B-3** — Fechar a sprint abre a gaveta "Revisão do fechamento", com "Feitas (n)" e "Não terminadas (m): para onde vão?". Cada não terminada tem uma caixa com "Sprint N+1" marcada por padrão e "Voltar ao backlog". "Fechar a Sprint N" grava e mostra "Sprint N fechada: k histórias passaram adiante". Antes das duas listas, a frase "{a} pts prontos de {b}. {c} pts seguem adiante." faz a conta: a são os pontos das feitas, b os de todas as histórias da sprint e c os das não terminadas que seguem para a próxima sprint; c muda na hora quando uma vai ao backlog. História sem pontos não soma e aparece como "sem dado". [pedido: "botão de Fechar a sprint, depois review do que foi feito"] Prova: S-3.
- **B-4** — Depois de fechada, a revisão continua consultável: o botão "Revisão da Sprint N" abre a mesma gaveta só para leitura, sem caixas, como ficou no dia. Recarregar a página não muda nada. [pedido: "depois review do que foi feito"] Prova: S-3.
- **B-5** — Tudo se faz pelo teclado: Tab chega ao botão, Enter age, o foco entra na gaveta, Esc fecha e devolve o foco ao botão. [pedido: "botão de Fechar a sprint"] Prova: S-4.
- **B-6** — Idioma (pt, es, en) pela tabela `src/i18n/agile.json`; tema claro e escuro por token `var(--...)`; números e datas só pelo `src/components/format.ts`; em 1272 × 649 com o rodapé e em 390 × 844 nada rola para o lado, e abaixo de 900 px os botões têm 44 px. [pedido: "botão de Fechar a sprint"] Prova: S-5.
- **B-7** — O desenho é o da amostra: a barra e a gaveta com as mesmas partes na mesma ordem. Sem as abas Agenda, Quadro e Pontos, que são das tarefas 303, 305 e 301. [pedido: "botão de Fechar a sprint"] Prova: S-1 (ordem). A fidelidade visual não é provada por teste: ver Sem prova.

## Onde mexer
1. `src/components/Agile.tsx` (muda): o componente `SprintBarra({factory})` fica neste arquivo, junto das peças da aba, e entra na linha do título (`.agile-cab`) da visão padrão de `/agile` (a árvore), sem criar linha própria (uma linha a mais corta o rodapé a 1272 × 649). Não entra em `?visao=como` nem na página do épico. Lê `GET /api/agile/sprints?factory=` (sem `?factory=`, usa a factory que a rota devolve como padrão); o botão principal faz `POST` com `acao`. A gaveta de revisão é um `<dialog>` nativo aberto com `showModal()`. As caixas de passagem são `select` com o nome `OBS-{n}`, pela chave `"OBS-{n}"` da tabela (`aria-label={t("OBS-{n}", { n })}`; texto solto é reprovado pelo ID-4), valores `27` (proxima) e `b` (backlog). `data-testid="sprint-barra"`. Textos por `t()`; datas por `diaCurto`; números por `numero` do `format.ts`. Importa `./sprints.css`. Este arquivo já está na lista de idioma `agile-epicos.arquivos`: não é preciso lista nova. CSS que resolve (em `sprints.css`): no desktop, `.agile-cab > .sprint-barra { flex: 1 1 0; min-width: 0; overflow: hidden }` com `flex-wrap: nowrap`, e os filhos com `white-space: nowrap`; o aviso ganha `flex: 1 1 0` e `text-overflow: ellipsis`. Abaixo de 900 px, `.agile-cab > .sprint-barra { flex-basis: 100%; flex-wrap: wrap; overflow: visible }`, que ocupa uma linha própria. Assim a barra divide a linha do título e nunca cria uma linha a mais a 1272 px. Cada não terminada mostra os seus pontos ao lado do título (`{n} pts`), como na amostra; a gaveta da sprint aberta e a revisão lêem o mesmo.
2. `src/components/sprints.css` (novo): só tokens `var(--...)`, sem cor fixa; em telas de até 900 px, alvo de 44 px nos botões.
3. `src/i18n/agile.json` (muda): os textos novos em três idiomas, no formato `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{lugares}`. Texto que já existe em outra tabela não se repete (idioma.spec).

## Armadilhas
- `static.spec.ts` reprova cor fixa em `.ts` e `.tsx`: cor só por token.
- `src/i18n/agile.json` já é importado por `src/lib/idioma.ts`: não crie JSON novo, o loader é por import explícito.
- Nada de `innerHTML`, `dangerouslySetInnerHTML` nem shell.
- A tela não usa `atendeGravacao` (ele grava no painel): os `POST` vão para `/api/agile/sprints`.
- Os e2e usam o `.next` compilado: `npm run build` antes da trava. Sem o build, o erro é "servidor não subiu".
- `Playwright` `request.post` não manda `Origin`: o caso S-2 passa `origin` igual ao do servidor.
- O `OBS_NOW` tem fuso (`-03:00`) e o caso usa `timezoneId: America/Sao_Paulo`.
- Os testes antigos que abrem `/agile` (ver Lista E2E) ganham uma barra no topo: a altura muda.
- O caso S-3 não pode contar com a fixture: o harness não tem histórias (o stub de Orca não responde `bot item list`). O `prepare` do caso troca `bin/orca` por um stub que lista três itens do bot-a: 101 `done` com `closedAt` (concluída), 102 e 103 `ready` (planejadas). Confirme no quadro que `ready` cai em Planejada; se não cair, use o status que cai. A factory dessas histórias é a que a API devolve (sem épico e sem factory declarada: `sem-factory`); o caso a declara no registro antes de abrir a página.
- A regra da frase: pontos vêm do registro (`historia` com `pontos`, escala de Fibonacci), não do Orca. 3, 5 e 2 somam 10.

## Context
- A aba Agile é `src/app/agile/page.tsx` → `src/components/Agile.tsx` (épicos e histórias, com `/api/agile`). Vários testes de `/agile` mockam `/api/agile` com `page.route(/\/api\/agile(\?.*)?$/)`: a barra chama `/api/agile/sprints`, que esse padrão não pega.
- Formato de datas: `diaCurto` em `src/components/format.ts`.
- Padrão de gaveta e foco: o da amostra (foco volta ao botão que abriu, Esc fecha).

## Rótulos
- Iniciar a Sprint {n}
- Fechar a sprint
- Sprint {n} iniciada
- Revisão do fechamento
- Feitas ({n})
- Não terminadas ({n}): para onde vão?
- Voltar ao backlog
- Fechar a Sprint {n}
- Sprint {n} fechada. Passaram adiante: {k}
- Revisão da Sprint {n}
- Planejada
- Em andamento
- Fechada
- {a} de {b} pontos
- {a} pts prontos de {b}. {c} pts seguem adiante.

## Ciclo anterior

- causa: o teste contava o registro de chamadas do stub do Orca como fonte alterada
- correcao: a assinatura deixa bin/orca.log de fora e confere que só há leituras
- skill: task-spec

## Goal
Quem está na aba Agile vê a sprint de hoje, inicia, fecha, lê a revisão e passa as não terminadas, sem sair do teclado, em três idiomas e dois temas.

## Medidas de uma linha
Medidas com `mede-texto.mjs` (fonte do corpo, 1272 px, sem o padding do botão), nos três idiomas: "Iniciar a Sprint 26" 113 px (es 116, en 94); "Fechar a sprint" 97 (es 94, en 78); "Revisão da Sprint 26" 136 (es 142, en 128). Aviso de fechamento: "Sprint 26 fechada: 3 histórias passaram adiante" 309 px (es 291, en 254). O aviso cabe em 390 px (95 vw = 370 px). Botões de uma linha, sem quebra, até 170 px com o padding.

## Mensagens esperadas na base
- eval_1: `tests/unit/sprints-textos.spec.ts` (TXT-1) acusa as dez chaves novas que faltam em `src/i18n/agile.json`.
- eval_2: `sprint-barra` não aparece: o caso S-1 falha por tempo (`toBeVisible`), e S-2 a S-5 pelo mesmo motivo.

## Bordas
- entrada: sem `?factory=` a barra usa a primeira factory (S-1); factory desconhecida: a barra não aparece e a rota responde 404 (folha de dados, ROTA-3) (tests/e2e/sprints.spec.ts)
- legado: sem `sprints.jsonl`, a barra mostra "Planejada" e "Iniciar a Sprint 26" (S-1), com zero linhas gravadas (tests/e2e/sprints.spec.ts)
- colisao: segundo início já com a sprint aberta responde 409 e a barra não grava de novo (S-2) (tests/e2e/sprints.spec.ts)
- tempo: 23:30 de 25/12 em São Paulo continua na Sprint 26 (folha de dados, CAL-7); S-1 usa o `OBS_NOW` de 22/12 (tests/e2e/sprints.spec.ts)
- falha: 409 e 403 pela rota (S-2) (tests/e2e/sprints.spec.ts)
- real: n/a — nenhum dado real; a conferência com a Factory é do dono, na prévia.

## Success Criteria

```bash
# eval_1: tipos, a tabela de textos e as proibições de cor e de HTML cru (sem tela)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && timeout 120 nice -n 10 npx vitest run tests/unit/sprints-textos.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: a barra, o início, o fechamento, a revisão, o teclado e as duas medidas no navegador, com o build e a trava do e2e
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sprints.spec.ts --workers=2 2>&1 | tail -40
}
```


## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tabela de textos, proibições de cor e de HTML cru, e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-6]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a barra, o início, o fechamento, a revisão, o teclado e as duas medidas, no navegador (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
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

## Sem prova
- Fidelidade visual à amostra (A-7: nota 9 ou mais do Designer, e fotos conferidas na prévia). Nenhum teste compara pixels.
- O registro real da Factory e o Chromium do Windows: o dono confere na prévia depois do merge.
- Lista E2E do fechamento (só os casos que a barra no topo da visão padrão de `/agile` altera; rodam na conferência final, não por folha; não rodei nenhum nesta entrega). Comando: `npx playwright test tests/e2e/agile-epicos.spec.ts -g "AG-1 |AG-1b|AG-2 |AG-3 |AG-5 |AG-11"` (com a trava `flock` e o build antes, como na eval_2). Motivo de cada um:
  - AG-1 (ordem das abas): a barra entra no meio da página e pode mudar a ordem dos controles.
  - AG-1b (360 e 1272, sem rolagem para o lado): a barra pode estourar a largura em 360.
  - AG-2 (1272 × 649 com o rodapé, três idiomas e dois temas): a barra come altura e pode cortar o rodapé.
  - AG-3 (só a página rola): a barra muda o que rola.
  - AG-5 (palavras das situações): a barra mostra "Planejada" e "Em andamento", e o teste pode contar as palavras da página.
  - AG-11 (setas e foco na árvore): a barra põe botões antes da árvore; o foco inicial não pode mudar.
  Tempo estimado: uns 2 a 3 minutos de navegador, com 1272 e 360 px. Não medido.


## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- Cor fixa em `.ts` ou `.tsx`, `innerHTML`, `dangerouslySetInnerHTML` ou shell.
- Mostrar as abas Agenda, Quadro ou Pontos, ou uma meta de sprint.
- Criar JSON novo em `src/i18n` (o loader é por import em `src/lib/idioma.ts`).
- Mudar um teste desta folha ou da folha de dados para passar.

## Do-Not-Touch
- `src/lib/sprint.ts`
- `src/server/agile/sprints.ts`
- `src/app/api/agile/sprints/route.ts`
- `src/server/painel-arquivo.ts`
- `src/server/agile/registro.ts`
- `src/server/agile/arvore.ts`
- `src/server/runtime.ts`
- `src/lib/idioma.ts`
- `src/lib/period.ts`
- `src/components/format.ts`
- `src/components/agile-pecas.tsx`
- `src/components/agile.css`
- `src/middleware.ts`
- `src/components/revisao.ts`
- `src/app/api/quadro/revisao/route.ts`
- `tests/unit/helpers.ts`
- `tests/unit/sprints.spec.ts`
- `tests/e2e/app.ts`
- `tests/fixtures/make.ts`
- `tests/fixtures/expected.json`

## Open Questions
- **Sprint 27 na amostra.** A amostra escreve "28/12 – 08/01"; a R-1 e a folha de dados dão "28/12 – 01/01". Esta folha segue a R-1.
- **Estado inicial.** A amostra abre com a Sprint 26 "Em andamento" e o botão Fechar. Esta folha abre "Planejada" com o botão Iniciar, porque o pedido diz que a sprint começa com o botão de iniciar.
- **Fechar na Sprint 27.** A amostra some com o botão Fechar depois de iniciar a Sprint 27. Esta folha mantém Fechar enquanto qualquer sprint está aberta (R-2).
- **Botão "Revisão da Sprint N".** A amostra não mostra onde ver a revisão depois de fechada, e a R-4 pede. Esta folha põe o botão na barra.
- **Meta.** A amostra mostra "Meta: ..." na barra. Não há campo de meta na spec: esta folha não mostra meta.
- **Factory.** A tela usa `?factory=` ou a primeira factory do registro. Se houver mais de uma, confirmar o seletor.
- **Abas.** As abas Agenda, Quadro e Pontos ficam de fora (303, 305 e 301).
