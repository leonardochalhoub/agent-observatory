---
id: T-20261222-historia-na-gaveta
title: "Agile: a história abre numa gaveta à direita, sem sair da visão"
titulo: "História na gaveta da Agile"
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
  - src/components/Agile.tsx
  - src/components/agile.css
  - src/components/MudaHistoria.tsx
  - src/components/Conversa.tsx
  - src/i18n/agile.json
  - tests/e2e/agile-epicos.spec.ts
  - tests/e2e/agile-relatorios.spec.ts
creates_paths:
  - tests/e2e/historia-na-gaveta.spec.ts
source_note: "SPEC Agile folha 3 (historia-na-gaveta), v2"
created: 2026-12-25T22:00:00Z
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
accepted_at: 2026-12-26T03:54:44Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/historia-na-gaveta.spec.ts
    - tests/e2e/agile-epicos.spec.ts
    - tests/e2e/agile-relatorios.spec.ts
signed_off: true
signed_off_by: supervisor:Heloísa
signed_off_at: 2026-12-26T03:35:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:244d1f187d71d35bdf1ca13d073f19dac9668f182522074df114f382773eec35
accepted_tier: 1
accepted_attempt_id: 58f41d7c-888c-4aa4-8cb1-26e8d26756f5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:244d1f187d71d35bdf1ca13d073f19dac9668f182522074df114f382773eec35
acceptance_record_digest: sha256:f3ca3f4e79268595fbbc24710ba692ee408ea6b0076035f94f816a4ee800dfb0
---
Papel: worker Bruna | especialista-jira.

# A história abre numa gaveta à direita, sem sair da visão

## Pedido do dono
Spec de Agile, folha 3, requisitos R-1 a R-7 e R-12, e critérios A-1 a A-4 e A-7 (a amostra aprovada é a referência visual). A folha não traz os números de tarefa nem o texto do chat: só o que a spec exige.

Trechos da spec:

> "o clique numa história DEVE abrir uma gaveta à direita, por cima da visão, sem sair dela."
> "A gaveta DEVE mostrar chave, título, situação, épico, pontos, responsável, quem pediu, datas, tempo do pedido ao fim, custo, descrição, critério de aceite e a conversa."
> "Pontos e épico DEVEM mudar ali com um clique, como já mudam na página da tarefa."
> "O endereço DEVE guardar a história aberta. Esc, o X, o clique fora e o Voltar do navegador DEVEM fechar, com o foco de volta na história."
> "Abrir e fechar NÃO DEVE mudar a visão por baixo: rolagem, busca, filtros e épicos abertos ficam como estavam. Arrastar um cartão NÃO DEVE abrir a gaveta."
> "O clique fora NÃO DEVE acionar o que está embaixo, nem no celular."
> "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado e a 1272, 984 e 390 px."
> "A gaveta DEVE ter um link para a página da tarefa"
> "título, situação, pontos e épico aparecem sem rolar"
> "Sem botão Comentar (nenhum botão parado)"

## Context

- Base: `origin/painel-v1` com as folhas `agenda-na-hora` (PR 531) e `quadro-com-cartoes` (PR 533). As peças já existem e são reusadas; nenhuma rota nova.

## Goal

Um clique numa história, em qualquer das cinco visões da aba Agile, abre a história numa gaveta por cima da visão, como na amostra aprovada.

## Behavior
- **B-1** — Num clique simples (botão esquerdo, sem Ctrl, Meta, Shift ou Alt) em link de história, nas visões Épicos, Quadro, Backlog, Linha do tempo e Relatórios, abre a gaveta `<dialog class="gaveta">` (`aria-label` "CHAVE: título"), por cima da visão, e a visão continua atrás. Reconhecer o link: `canonico(href)` de `src/lib/endereco.ts` (usado hoje em `QuadroAgile.tsx:164` e `Caminho.tsx:108`), sem a query, igual a `/tarefas/<n>`; a tabela `PAGINAS` já traz `tarefas`, `tareas` e `tasks`. O ouvinte é um só: `document`, fase de bolha, montado por `HistoriaNaGaveta` (peça nova em `Agile.tsx`) e ativo só nas cinco visões. Não ativo em `visao=agenda` nem em `visao=como`. [pedido: "o clique numa história DEVE abrir uma gaveta à direita, por cima da visão, sem sair dela."]
- **B-2** — A gaveta mostra: chave (link), título, situação (pílula), épico, pontos, responsável, quem pediu, as datas da conversa (Pedida, Começou, Esperando desde, Concluída/Cancelada ou Atualizada, Do pedido ao fim ou Aberta há), custo, descrição (até 6 linhas), critério de aceite (uma linha por linha de `prontoQuando`) e a conversa. Fontes: `GET /api/agile/historias/<n>` (descrição, critério, conversa), `GET /api/agile` (épico, situação, pontos, responsável), `GET /api/agile/trabalho` (`custos[n]`, nano dólar). "Quem pediu" é o `autor` do acontecimento `criada` (dono: "Você"; bot: o nome). Falta de dado aparece como falta: custo sem valor é "sem execução", nunca zero; descrição ou critério vazios é "sem dado". [pedido: "A gaveta DEVE mostrar chave, título, situação, épico, pontos, responsável, quem pediu, datas, tempo do pedido ao fim, custo, descrição, critério de aceite e a conversa."]
- **B-3** — Pontos e épico mudam na gaveta com as escolhas que a página da tarefa já tem (`CampoPontos` e `CampoEpico`, de `MudaHistoria.tsx`). Quando a gravação responde, a árvore de trás pede de novo: `useEscolha` dispara `MUDOU_HISTORIA` (constante nova em `MudaHistoria.tsx`, junto com o `reler()`), e a aba Agile escuta esse evento e chama o `tentar()` do `/api/agile`. [pedido: "Pontos e épico DEVEM mudar ali com um clique, como já mudam na página da tarefa."]
- **B-4** — A gaveta tem o link "Abrir em página" (`href="/tarefas/<n>"`). Ctrl ou Meta com clique abre a página em outra aba e não abre a gaveta: a gaveta só dá `preventDefault` no clique simples. [pedido: "A gaveta DEVE ter um link para a página da tarefa"]
- **B-5** — Abrir grava `ver=<n>` no endereço com `window.history.pushState` (estado `{ gaveta: n }`). Quem fecha: Esc (o `close` nativo), o X "Fechar", o toque fora (B-7) e o Voltar do navegador (`popstate`). Fechar pelo X ou pelo Esc: se o estado atual é o da gaveta, `history.back()`; se a gaveta abriu direto pelo endereço (`?ver=` na carga), `replaceState` sem `ver`. O foco volta ao link que abriu a gaveta (com `preventScroll`, para a visão não rolar no HG-6); se ela abriu pelo endereço, ao link `a[href="/tarefas/<n>"]` da visão, se existir. O `ver` vem de estado local, sincronizado na carga e no `popstate`: `useSearchParams` não enxerga o `pushState` cru. [pedido: "O endereço DEVE guardar a história aberta. Esc, o X, o clique fora e o Voltar do navegador DEVEM fechar, com o foco de volta na história."]
- **B-6** — Abrir e fechar não muda a visão por baixo: a rolagem, o valor da busca, os filtros (medida e "Abrir todos") e os épicos abertos ficam como estavam. Arrastar um cartão no Quadro e soltar não abre a gaveta: o `onClickCapture` de `QuadroAgile.tsx:449-451` já dá `preventDefault` no clique que vem do arrasto, e a gaveta sai quando `ev.defaultPrevented` é verdadeiro (por isso o ouvinte é de bolha, não de captura). [pedido: "Abrir e fechar NÃO DEVE mudar a visão por baixo: rolagem, busca, filtros e épicos abertos ficam como estavam. Arrastar um cartão NÃO DEVE abrir a gaveta."]
- **B-7** — Toque ou clique fora (pointerdown com `target` igual à própria gaveta e `clientX` menor que `rect.left`) fecha a gaveta no pointerdown. O clique que vem depois não aciona o link que está embaixo: o fechamento acontece antes do clique. A 390 px a gaveta tem `width: calc(100vw - 24px)` e deixa 24 px de fundo à esquerda para o toque fora (OQ-1). [pedido: "O clique fora NÃO DEVE acionar o que está embaixo, nem no celular."]
- **B-8** — Teclado e idiomas: Enter num link abre a gaveta (o clique de teclado tem `detail` 0); o Tab fica preso na gaveta (é `showModal`); Esc fecha. Em espanhol e inglês a gaveta abre do mesmo jeito, com os textos no idioma (`t()` e `obs-idioma-escolhido` no cookie). [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado e a 1272, 984 e 390 px."]
- **B-9** — Tela do dono, 1272 × 649: título, situação, pontos e épico visíveis sem rolar (a base de cada um fica em no máximo 649 px, e `scrollTop` da gaveta é 0). Também a 984 e a 390: a gaveta não cria rolagem de lado. Nos dois temas o fundo não é transparente. A 1272 a gaveta tem 640 px e começa em x = 1272 − 640 = 632; a 984, min(640, 984) = 640; a 390, 390 − 24 = 366. [pedido: "título, situação, pontos e épico aparecem sem rolar"]
- **B-10** — A gaveta não tem botão Comentar (ele vem numa folha própria, com risco). O botão "Copiar link" copia o endereço da história com `ver=<n>` para a área de transferência (`navigator.clipboard.writeText`) e mostra "Link copiado" por alguns segundos; sem permissão, mostra "Não foi possível copiar" (um botão que não faz nada não entra). [pedido: "Sem botão Comentar (nenhum botão parado)"]

## Onde mexer (arquivo e função)
- `src/components/Agile.tsx`: a peça nova `HistoriaNaGaveta({ dados })` (o `<dialog>`, o ouvinte de clique, o `pushState`, o foco e a busca de `/api/agile/historias/<n>`). Montada uma vez em cada uma das cinco ramificações de `Agile()` (tempo, relatórios, quadro, backlog e a árvore), não na agenda nem em "Como trabalhamos". Escuta `MUDOU_HISTORIA` e chama `tentar()`. A linha de filtros (`cab`, `.agile-cab`, `.agile-busca`, `.agile-medida`, `.agile-todos`) não muda.
- `src/components/MudaHistoria.tsx`: `export const MUDOU_HISTORIA = "agile:mudou-historia"`, e `useEscolha` dispara esse evento junto de `reler()`, depois de gravar (linha 57).
- `src/components/Conversa.tsx`: `Conversa({ busca, gaveta? })`. Com `gaveta` (`{ custo: number | null; pediu: string | null; corpo: ReactNode }`), a conversa não mostra o `PainelPontos` (os pontos já estão em `DoAgile`), põe "Custo" e "Quem pediu" na lista de Detalhes e mostra `corpo` (descrição e critério) depois de `Espera`. Sem `gaveta`, a página da tarefa fica igual.
- `src/components/agile.css`: as regras da amostra (abaixo), todas com prefixo `.agile ` para não vazar.
- `src/i18n/agile.json`: os textos novos (abaixo). Antes de cada chave, `grep` em `src/i18n/*.json`: chave que já existe em outro arquivo se reusa, não se repete (ID-1 de `idioma.spec.ts`).
- `tests/e2e/historia-na-gaveta.spec.ts` (criado, de HG-1 a HG-9), e os dois testes antigos que clicam na história e esperavam a página: `agile-epicos.spec.ts` (AG-6) e `agile-relatorios.spec.ts` (RL-6). Já ajustados na folha; a folha só os roda.

### Amostra aprovada (CSS, colada do contrato de origem)
```css
dialog{color:inherit;border:0;padding:0} dialog::backdrop{background:rgb(0 0 0/.4)} .gaveta{position:fixed;inset:0 0 0 auto;margin:0;width:min(640px,100vw);height:100dvh;max-height:none;max-width:none;background:var(--canvas);overflow-y:auto;box-shadow:var(--sombra2);animation:entra .22s ease-out} @keyframes entra{from{transform:translateX(48px);opacity:0}} .g-topo{position:sticky;top:0;z-index:8;display:flex;align-items:center;gap:8px;height:48px;padding:0 12px 0 20px;background:var(--canvas);border-bottom:1px solid var(--linha)} .g-topo .fim{margin-left:auto;display:flex;gap:4px} .gaveta h2 título:22px/28px. .gaveta .detalhes{position:static} .gaveta .sec{padding:16px 18px} detalhes vêm antes da descrição (.t-lado order:-1, cabeçalho order:-2); .gaveta .detalhes dl{grid-template-columns:84px minmax(0,1fr) 84px minmax(0,1fr);gap:0 14px}. Celular: .gaveta{inset:0;width:100%} .g-topo{height:56px}; dl vira 96px minmax(0,1fr).
```
Estrutura (JS da amostra): `<dialog class="gaveta" aria-label="CHAVE: título">`: fita da cor do épico; `.g-topo` com a chave (link), "Copiar link", "Abrir em página" (link para a tarefa) e o X "Fechar"; depois o artigo: épico, título `h2` com a pílula de situação, cartão "o que está esperando" se houver, Descrição (6 linhas), Critério de aceite (lista), conversa, e Detalhes em três listas: [Pontos, Épico, Responsável, Pediu, Factory] [Pedida, Começou, Esperando desde, Concluída/Cancelada, Atualizada, Do pedido ao fim/Aberta há] [Custo (sem execução se não houver), Time (OQ-2)].

### Mapeamento: nomes da amostra para os que o repo já tem
| Amostra | No repo |
|---|---|
| `var(--canvas)` | `var(--color-canvas)` (o token existe em `globals.css`; `--canvas` só existe local em `agenda.css`) |
| `var(--linha)` | `var(--linha)`, já definido em `.agile` (`agile.css:3`) |
| `var(--sombra2)` | não existe: a sombra de `.agile-dialogo` (`muda.css:22`), `0 16px 48px rgb(0 0 0 / .3)` |
| `.gaveta` | `.agile .gaveta` (`.agenda-gaveta` é da agenda; não reusar) |
| `dialog::backdrop` | igual a `.agile-dialogo::backdrop` (`muda.css:23`) |
| `.detalhes`, `.t-lado` | `.conversa-detalhes` (`Conversa.tsx`); `.t-lado` não existe |
| `.cabecalho` | `.g-topo` (novo, sem colisão no repo) |
| `.sec` | `.gaveta .sec` (novo) |
| `@keyframes entra` | novo, escopo `.agile .gaveta` |
| `dl` de Detalhes em duas colunas | a grade de `.conversa` (`minmax(0,1fr) 280px`) vira `1fr` dentro da gaveta, com `.conversa-detalhes{order:-1}` |

Só `.agile .gaveta` e `.g-topo` são novos. Cor só por `var(--...)` no CSS; nada de cor fixa em `.ts` ou `.tsx`.

### Textos novos (`src/i18n/agile.json`, chave em português; espanhol; inglês)
- "Abrir em página": ["Abrir en página", "Open page"]
- "Copiar link": ["Copiar enlace", "Copy link"]
- "Link copiado": ["Enlace copiado", "Link copied"]
- "Não foi possível copiar": ["No se pudo copiar", "Could not copy"]
- "Descrição": ["Descripción", "Description"]
- "Critério de aceite": ["Criterio de aceptación", "Acceptance criteria"]
- "sem execução": ["sin ejecución", "no execution"]
- "sem dado": já existe em `principal.json` (["sin datos", "no data"]); reusa, não repete.
- Reusa sem repetir: "Fechar" (`fonte.json`), "Custo" e "Quem pediu" (`traces.json`; a prova do ID-1 em `idioma.spec.ts` acusou a repetição), "Pontos", "Épico", "Responsável", "Factory", "Detalhes", "Aberta há", "Atualizada".

## Bordas
- entrada: história sem descrição ou sem critério mostra "sem dado" (eval_2, HG-2); `ver` que não é dígitos não abre a gaveta (n/a: sem teste novo, o ouvinte ignora o parâmetro; o juiz confere o código).
- legado: link `/tarefas/<n>` sem query, o de Ctrl+clique e o de página sem `ver`, continuam como hoje (eval_3, HG-4).
- colisao: dois cliques seguidos: vale o último `ver` (eval_1)
- tempo: história sem resposta ainda mostra "carregando" dentro da gaveta, sem travar a visão (eval_1)
- falha: `GET /api/agile/historias/<n>` que responde 404 mostra o erro da conversa com "Tentar de novo"; POST de pontos que falha volta o valor de antes (eval_1)
- real: nada real vai ao repositório; a fixture é a "Padaria" inventada da cena de `agile-epicos-cena.ts`, com "Avisar quando a fornada sair" e "Mestre Padeiro" (todos os testes) (eval_1)


## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/endereco.spec.ts 2>&1 | tail -40
}
# build: antes de qualquer tela, fora da fila de vagas
build() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; return "$rc"
}
# eval_2: telas, um arquivo por comando, sob flock (até 3 min)
eval_2() {
  build || return 1
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/historia-na-gaveta.spec.ts -g "HG-(1|2|3|5|7|9)" 2>&1 | tail -40
}
# eval_3: telas, sob flock (até 3 min): HG-4, HG-6, HG-8 e os dois testes antigos ajustados, cada um num comando
eval_3() {
  build || return 1
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/historia-na-gaveta.spec.ts -g "HG-(4|6|8)" 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-epicos.spec.ts -g "AG-6" 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-relatorios.spec.ts -g "RL-6" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, varreduras do repositório, idioma e cálculo de endereço"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-8, B-10]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "gaveta nas cinco visões, campos, pontos na lista, endereço e fechamentos, tamanhos (1272, 984, 390) (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5, B-7, B-9]
    terminal: true
    expected_duration_sec: 180
  - id: eval_3
    description: "link e Ctrl+clique, rolagem e busca, arrasto, teclado e idiomas, e os dois testes antigos ajustados (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4, B-6, B-8, B-10]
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
eval_3
```

## Papéis

- supervisor: Heloísa | agentspec:architect:genai-architect
- worker: Bruna | especialista-jira
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos de produto da folha (`Agile.tsx`, `agile.css`, `MudaHistoria.tsx`, `Conversa.tsx`, `agile.json`) e os dois testes antigos; o teste novo sai junto. Estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- usar `.agenda-gaveta` ou `.gaveta-*` da agenda na gaveta nova
- botão sem ação (Comentar, ou Copiar link que falha em silêncio)
- ouvinte de captura para o clique da gaveta (ele roda antes do `defaultPrevented` do arrasto)
- fechar por `history.back()` quando a gaveta abriu pelo endereço direto (sai da Agile)
- zero ou palpite onde falta dado: custo, descrição e critério ausentes aparecem como "sem execução" ou "sem dado"
- editar teste fora da lista de touches, ou os testes das outras folhas

## Do-Not-Touch
- `src/components/QuadroAgile.tsx`, `Backlog.tsx`, `LinhaDoTempo.tsx`, `Relatorios.tsx`, `Quadro.tsx`, `arrasto.ts` (só lidos: o guarda do arrasto já existe)
- `src/components/RitualGaveta.tsx`, `NovoEpico.tsx`, `PainelPontos.tsx`, `AgendaDaSprint.tsx`, `agenda.css`, `muda.css` (reusar, não editar)
- `src/components/ComoTrabalhamos.tsx` e os nomes das visões (`VisoesDaAgile`) e suas chaves de i18n
- `src/components/sprint-quadro.*` (a sprint é lida, não muda)
- `src/lib/endereco.ts` (usa `canonico`, não muda), e `src/lib/*` em geral
- `src/server/**` (nenhuma rota nova: a gaveta lê as que já existem)
- `src/app/tarefas/[numero]/page.tsx` (a página da tarefa não muda)
- `src/i18n/agentes-desenho.json`, `src/i18n/agentes-rankings.json`, `src/i18n/agentes.json`, `src/i18n/agile-epico.json`, `src/i18n/agile-muda.json`, `src/i18n/agile-relatorios.json`, `src/i18n/agile-tempo.json`, `src/i18n/ao-vivo.json`, `src/i18n/apresentacao.json`, `src/i18n/arquitetura.json`, `src/i18n/backlog.json`, `src/i18n/casca.json`, `src/i18n/como.json`, `src/i18n/conversa.json`, `src/i18n/desempenho.json`, `src/i18n/detalhe.json`, `src/i18n/factory-na-aba.json`, `src/i18n/finops.json`, `src/i18n/fonte.json`, `src/i18n/fontes.json`, `src/i18n/foto.json`, `src/i18n/listas.json`, `src/i18n/periodo.json`, `src/i18n/principal.json`, `src/i18n/quadro-agile.json`, `src/i18n/spec.json`, `src/i18n/sprint-quadro.json`, `src/i18n/tokenomics.json`, `src/i18n/traces.json`
- `tests/e2e/agile-quadro-sprint.spec.ts`, `cartao-arrasta.spec.ts`, `agile-muda.spec.ts` (só lidos)
- `tests/fixtures/idioma/*.arquivos` (a varredura dos textos já cobre `Agile.tsx`)
- `next-env.d.ts`, `tasks/_state.yaml`, `cvg/INDEX.md`

## Open Questions
- OQ-1: A-4 pede "a 390 px, o toque fora só fecha", mas a amostra põe a gaveta em largura total a 390 (`inset:0;width:100%`), sem fora. A folha entrega 24 px de fundo à esquerda (`calc(100vw - 24px)`), que é a única diferença da amostra e, pela regra de A-7, vai ao Designer (só fica se a nota for 9 ou mais). Sem resposta, a folha segue com os 24 px.
- OQ-2: "Time" aparece na amostra, mas não está no R-2. A folha não mostra "Time" até o dono dizer o que é (equipe de Tokenomics? responsável?).
- OQ-3: "Quem pediu" foi lido como o autor do acontecimento `criada`. Se o dono quiser outra fonte, muda só essa linha.
- OQ-4: "Copiar link" está na amostra, mas não está no R-2. Entrou (B-10) porque a amostra o traz; se o dono não quiser, sai junto com o teste HG-4 (só a asserção do clipboard).
- OQ-5: R-8 e R-9 (Quadro sem sprint) são da folha `quadro-com-cartoes`. Os testes desta folha criam a sprint 26 com as histórias 12 e 14 nos mocks, então não dependem dela.

## Notas da prova antes da assinatura
- Protótipo descartável (5 arquivos de produto, fora do commit; diff em `~/.local/state/obs-249/proto-gaveta.diff`). Não entra no repositório: a folha de produto é outra.
- Corrigido nos testes (erro de teste, não de contrato): seletores da Linha do tempo (o épico vem fechado; a história abre por `button.agile-abre` do épico, e então `.lt-nome a[href="/tarefas/12"]`); Backlog com `lugar` nos mocks (a tela espera todas as histórias terem `lugar`), e a história do Backlog é OFI-32 (PAD-14 está na sprint mockada); HG-3 aceita o texto "5 pontos, medido até agora"; `toBeCloseTo(…, 0)` nas medidas de x e largura, e espera de animação (`assentou`); HG-8 e HG-1 esperam o `ver` sair do endereço depois de cada Esc (`fechaComEsc`), senão o `goto` seguinte corta a volta do histórico; relatórios com `passagens` no mock de trabalho.
- Contas: as de cada número estão no teste, em comentário.

## Mensagens esperadas na base (não medidas)
Na base (`origin/painel-v1`), não há `dialog.gaveta`: todo teste HG-n falha. A história abre a página da tarefa (`/tarefas/<n>`), como em `AG-6` e `RL-6` antes do ajuste. O Quadro, sem sprint, mostra só a sprint (com os mocks desta folha, mostra 12 e 14). Nenhum vermelho é "protótipo": o vermelho na base basta.

## Contas dos números (no teste, em comentário)
- 1272 − 640 = 632 (x da gaveta); min(640, 984) = 640; 390 − 24 = 366; 24 / 2 = 12 (o meio da faixa de toque); y + altura ≤ 649 (a tela do dono).
- 1 000 000 nano dólar = US$ 0,001 (o custo da PAD-12 no mock de `/api/agile/trabalho`).
- Scroll (não medido): com todos os épicos abertos, a árvore da cena (sete factories, 15 histórias) deve passar de 400 px. Se não passar, `expect(rolou).toBeGreaterThan(0)` reprova: aí a janela do HG-6 diminui, não a asserção.
