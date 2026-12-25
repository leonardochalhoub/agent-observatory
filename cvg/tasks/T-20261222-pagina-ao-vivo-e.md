---
id: T-20261222-pagina-ao-vivo-e
title: "A página da tarefa se atualiza sozinha, com pausa e tempos"
titulo: "Tarefa ao vivo, com pausa"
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
  - src/app/tarefas/[numero]/page.tsx
  - src/components/AoVivo.tsx
  - src/components/Caminho.tsx
  - src/components/FactoryNoTopo.tsx
  - src/components/Spec.tsx
  - src/components/ao-vivo.css
  - src/components/data.ts
  - src/components/factory-no-topo.css
  - tests/e2e/painel-em-dia.spec.ts
creates_paths:
  - tests/unit/tarefa-ao-vivo.spec.ts
  - tests/e2e/pagina-ao-vivo.spec.ts
source_note: "F18a pagina-ao-vivo-d"
created: 2026-12-25T05:55:58Z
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
accepted_at: 2026-12-25T06:29:51Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tarefa-ao-vivo.spec.ts
    - tests/e2e/pagina-ao-vivo.spec.ts
    - tests/e2e/painel-em-dia.spec.ts
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-25T06:19:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1ab7d1000c8065e027625d63b78b4ce0807a0a0d38658cbb02b91e2a32b198a9
accepted_tier: 1
accepted_attempt_id: 81cf65c7-c469-4fee-a15a-aa7ff2fb0071
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1ab7d1000c8065e027625d63b78b4ce0807a0a0d38658cbb02b91e2a32b198a9
acceptance_record_digest: sha256:32d72938368e601eb837af25d80d9c12a969a1636047e8b430fa85cb9545b931
---
Papel: worker Davi | especialista-telas; o motor carrega a definição.

# A página da tarefa se atualiza sozinha, com pausa e tempos

## Ciclo anterior

- causa: PA-5 segurava a primeira busca quando a máquina estava cheia, e a pausa a descartava
- correcao: o teste espera o primeiro dado na tela antes de segurar
- skill: factory-licoes

## Pedido do dono
- "tarefas não são Live" (24/12), sobre a página de uma tarefa: [pedido: "tarefas não são Live"]
- "esta tela está ao vivo? eu quero todas ao vivo, com opção de pausar" (23/12): [pedido: "eu quero todas ao vivo, com opção de pausar"]
- "Se pausar o timer, muda o ícone e o texto com os dados da última foto, e quero poder mudar o tempo padrão do refresh, me dê 6 opções ao lado do botão de pausar" (23/12): [pedido: "muda o ícone e o texto com os dados da última foto"; "me dê 6 opções ao lado do botão de pausar"]
- Pronto: "A página /tarefas/<n> se atualiza sozinha, tem pausa, e o que está na tela é o de agora."
- Decisão do coordenador (24/12): a pílula fica na faixa do topo, à direita do nome da factory, em `/tarefas/<n>`, em todas as larguras (não mais na página).

Fonte: `~/.local/share/agent-observatory-specs/SPEC_F78_AO_VIVO.md`, só R-1, R-2, R-4 a R-8, A-1 a A-5 e o parágrafo "O lugar da pílula na página da tarefa", com o lugar trocado pela decisão acima. Fora desta folha: R-9 e R-17 (o "Pausar movimento" do quadro e da arquitetura), R-10 (datas) e as outras telas.

Trechos do pedido e da SPEC_F78 (aprovada) que valem aqui:
- "tarefas não são Live"
- "eu quero todas ao vivo"
- "O Dashboard e a página da tarefa DEVEM continuar cabendo na sua tela"
- "DEVE dizer isso na própria pílula"
- "muda o ícone e o texto com os dados da última foto"
- "Retomar DEVE trazer os dados de agora em até um segundo"
- "me dê 6 opções ao lado do botão de pausar"
- "a hora e a largura da pílula NÃO DEVEM mudar: só o sinal gira"
- "Com o computador pedindo menos movimento, nada se mexe"
- "Spec não pode voltar a 'carregando' ao refazer nem trocar a versão que a pessoa escolheu"

## Behavior
- **B-1** — Um aviso ao vivo troca o dado na tela sem recarregar, dentro do mínimo desta tela (10 s), e a hora da pílula acompanha. [pedido: "tarefas não são Live"] (PA-1)
- **B-2** — Sem aviso nenhum, a página busca sozinha a cada máximo entre 10 s e o tempo escolhido, rodada após rodada; o que muda com o relógio (estado do agente, "parado há", frase do agora) aparece. [pedido: "tarefas não são Live"] (PA-2, TA-1)
- **B-3** — A pílula ao vivo é a AoVivo, a mesma das outras telas: sinal com dois anéis, sem vermelho, e nome acessível "Ao vivo, dados de HH:MM:SS. Abrir a pausa e os tempos". A 1272 e a 984 a hora aparece na própria pílula ("dados de HH:MM:SS"), como na lista de Tarefas. A 1272 e a 984 a pílula tem 28 px de altura e a mesma borda do seletor de factory (inclusive no claro). A 390 a pílula vira só o sinal e a seta, com 44 px de área de toque; o sinal fica num anel parado e visível quando ao vivo, e é a forma da pausa (duas barras) quando pausada; o nome acessível continua completo, com estado e hora. Como a 390 não mostra a hora na pílula, o painel aberto tem no topo uma linha "Ao vivo · dados de HH:MM:SS" (ou "Pausado · dados de HH:MM:SS"), com os textos já existentes; não muda a altura da página (PA-14). A página não desenha a pílula; ela vive na faixa do topo. [pedido: "eu quero todas ao vivo"] (PA-3, TA-2, TA-3)
- **B-4** — Lugar: a pílula fica na faixa do topo, à direita do nome da factory, só na página de uma tarefa (`/tarefas/<n>`), em todas as larguras. A faixa não cresce: 40 px a 1272 e a 984, 48 px a 390 (o mínimo da faixa no celular, igual à base). A 1272 × 649, 984 × 662 e 390 × 844 a página não rola de lado, e a pílula não encosta na seta da factory nem no caminho. A 390 o nome da factory fica com 100 px ou mais, legível. Em `/tarefas/<n>?factory=<id>` o caminho não repete a factory que o seletor já mostra: o passo da factory sai, e fica só o da tarefa (PA-13). Com o nome de factory mais comprido e a lista aberta, a pílula segue dentro da faixa (PA-13). [pedido: "O Dashboard e a página da tarefa DEVEM continuar cabendo na sua tela"] (PA-3, PA-13)
- **B-5** — Falha de atualização: a pílula diz "Sem atualizar" com a hora dos dados que a tela mostra; o conteúdo não sai do lugar (0 px); o aviso de faixa não aparece. [pedido: "DEVE dizer isso na própria pílula"] (PA-4)
- **B-6** — Pausar: a pílula diz "Pausado" com "última foto HH:MM:SS", o sinal vira a pausa e o botão diz que os agentes continuam. Pausada, a página faz zero pedidos e nenhuma animação roda por 10 s; a volta da aba, um aviso e a resposta que saiu antes da pausa não mexem na tela; a conexão ao vivo fecha. [pedido: "muda o ícone e o texto com os dados da última foto"] (PA-5)
- **B-7** — Retomar pede os dados na hora (em até 1 s de relógio); recarregar a página volta ao vivo, porque a pausa não sobrevive. [pedido: "Retomar DEVE trazer os dados de agora em até um segundo"] (PA-6)
- **B-8** — Seis tempos ao lado da pausa: 2 s, 5 s, 15 s, 30 s, 1 min e 5 min. O padrão é 2 s, que nesta tela vale 10 s, o mínimo. A escolha de 30 s vale na outra tarefa e depois de recarregar, e entre duas buscas passam ao menos 27 s (30 s menos 10%). [pedido: "me dê 6 opções ao lado do botão de pausar"] (PA-7)
- **B-9** — Enquanto a busca espera, a pílula mantém a hora e a largura de antes; só o sinal gira. [pedido: "a hora e a largura da pílula NÃO DEVEM mudar: só o sinal gira"] (PA-8)
- **B-10** — Com o computador pedindo menos movimento, o sinal não anima e nada na página anda. [pedido: "Com o computador pedindo menos movimento, nada se mexe"] (PA-9)
- **B-11** — A Spec acompanha a página: sem aviso nem relógio ela não volta a "carregando", mostra a versão mais nova quando não há escolha, e a versão que a pessoa escolheu não é trocada. [pedido: "Spec não pode voltar a 'carregando' ao refazer nem trocar a versão que a pessoa escolheu"] (PA-10)

## Onde mexer (arquivo e função)
1. `src/components/data.ts`:
   - `useBusca(url, version, opcoes: { minimo?, trocando? })`: a base já tem `trocando` (usado por Runs e Desempenho, que não mudam); o retorno leva `nao` e `trocando`; a página chama com `{ minimo: 10_000 }`.
   - a busca desta tela entra na janela única da conexão: aviso, relógio e retomada contam da última busca de qualquer causa, e a pausa não pede nada; retomar fura a janela (`jaJa`).
   - `alvoDaUrl` passa a reconhecer `/api/tarefas/<n>`, para o aviso atingir a tarefa (hoje devolve `undefined`).
   - 404 não entra em nova tentativa a cada 2 s, como a busca de hoje trata 404 como falha.
   - sem pílula montada, tudo como hoje (D14).
2. `src/app/tarefas/[numero]/page.tsx`: sai `AO_VIVO_MS`, sai `useBatida` local (o de `data.ts` fica) e sai `useArquitetura` com `useLive`; a arquitetura passa pela busca de `data.ts`. A página não desenha a pílula. "Tarefa não encontrada" e "Tentar de novo" ficam como estão.
3. `src/components/Caminho.tsx`, `Caminho`: em `/tarefas/<n>?factory=<id>`, o passo `factory` cujo `href` é `/factories/<id>` sai da lista (só esse passo; `useAcima` não muda). Nas outras telas o caminho fica como está.
4. `src/components/FactoryNoTopo.tsx`: importa `AoVivo` e desenha `{naTarefa && <AoVivo />}` logo depois do nome da factory, com `naTarefa` = página de uma tarefa (`secao === "tarefas"` com `sub`) e fora da leitura (ingestão e como trabalhamos).
5. `src/components/factory-no-topo.css`: `.faixa > .ao-vivo { flex: none; margin: 0 12px; }`, a pílula na linha da faixa sem grade de título (a página da tarefa não tem título na faixa); a pílula com 28 px e a borda do seletor (`.faixa > .ao-vivo .ao-pilula`); e, até 600 px, a compacta (44 px, sem `.ao-rotulo`, `.ao-filete` e `.ao-texto`, anel do sinal parado), tudo por seletor da faixa, sem tocar `ao-vivo.css`.
6. `src/components/AoVivo.tsx`: o resumo do topo do painel (`<p className="ao-resumo">`), com `rotulo` e `t("dados de {hora}")`, sem texto novo.
7. `src/components/ao-vivo.css`: só `.ao-resumo` (no fim do arquivo).
8. `src/components/Spec.tsx`, `useSpec`: a busca do aviso e do relógio não põe "carregando" (só a primeira carga põe); `fixa` (a versão escolhida) não muda; a volta à aba só busca com a tela não pausada; a resposta que saiu antes da pausa é descartada.

Os demais arquivos ficam como estão, `tarefa.css` inclusive. `Caminho.tsx`, `AoVivo.tsx` e `ao-vivo.css` saem do Do-Not-Touch só para os trechos acima.

## Armadilhas
1. Um relógio só: nada de `setInterval` local. A página, a Spec e a conversa seguem `data.ts`, o que faz a pausa e o tempo valerem para todas as buscas da tela (TA-1).
2. A tarefa tem mínimo de 10 s: o tempo escolhido vale quando é maior (30 s vira 30 s). Um aviso não pede na hora se a última busca foi há menos da janela.
3. Pausa: a resposta que saiu antes da pausa é descartada; um pedido que já saiu não troca a tela depois (PA-5).
4. "Sem atualizar" vem com duas falhas ou com 30 s sem dado novo, e a hora mostrada é a última boa, não a da falha (PA-4).
5. Largura na faixa: a 1272 e a 984 a pílula com a hora ocupa 253 px, com 12 px de cada lado; com o nome de factory comprido e o caminho presente, o caminho encurta e não encosta na pílula (PA-3, PA-13). A 390 a pílula é compacta (sinal e seta, 44 px de área): com o nome comprido, o nome fica com 134 px e o caminho com 71 px (medido em 24/12 na cópia de `origin/painel-v1` c04e0b60). Não encolha o texto da pílula nem mexa no caminho; a regra da compacta é `factory-no-topo.css`, não `ao-vivo.css`.
6. O "Pausar movimento" do quadro e da arquitetura não entra aqui (R-9): PA-5 não testa esse botão.
7. Do-Not-Touch, um a um (sem `AoVivo.tsx` e `ao-vivo.css`, que mudam só no resumo e na regra do item 7): `src/components/Graph.tsx`, `src/components/Detail.tsx`, `src/components/Quadro.tsx`, `src/components/spec.css`, `src/app/layout.tsx`, `src/i18n/principal.json`, `src/i18n/casca.json`, `src/i18n/fonte.json`, `src/lib/idioma.ts`. Nenhum arquivo de `src/server/` entra. O WORKER não edita testes; a PE-9 (`tests/e2e/painel-em-dia.spec.ts`) já vem ajustada pela SUPERVISORA: a pílula diz o atraso, no lugar da faixa `.stale`.
8. TP-5 ("uma busca só em 10 s" com cinco avisos), US-5 e SN-13 só passam com a janela única: não editar o teste para acomodar o código.
9. O LiveStatus de `data.ts` continua para o Dashboard até a parte 4.
10. A pílula da faixa não recebe `dados`: mostra a hora mais antiga entre as buscas da tela (a da faixa e a da página). Ela relê esse estado a cada 500 ms e não reage à chegada da busca: ao abrir a página, por até 500 ms, diz "Ao vivo" sem hora. PA-3 espera a hora (`toHaveText`), e a foto só é tirada depois dela. Os testes trazem a mesma hora em todas as buscas.

## Context
Testes desta folha, já escritos na pasta de rascunho e a serem comitados pela supervisora: `tests/unit/tarefa-ao-vivo.spec.ts` (TA-1 a TA-3) e `tests/e2e/pagina-ao-vivo.spec.ts` (PA-1 a PA-14). Guardas que ficam verdes na base (24/12): `tests/unit/aba-escondida.spec.ts`, `tests/unit/aviso-calmo.spec.ts`, `tests/unit/static.spec.ts`; e2e `tests/e2e/tarefa-cabe.spec.ts` (CB-1:, CB-5b) e `tests/e2e/tarefa-pagina.spec.ts` (TP-5:).

Outros testes que abrem a tarefa e rodam no protótipo com a pílula na faixa: `spec-na-tela`, `conversa-na-tarefa`, `um-supervisor`, `tarefa-pagina`, `tarefa-cabe`, `arquitetura-da-tarefa`, `caminho-no-topo`, `painel-em-dia`, e os arquivos que testam a faixa do topo. Se algum quebrar, é a janela única ou o lugar da pílula; corrija o código, não o teste, salvo o que a mudança altera de propósito (ver o relatório).

Dados dos testes: inventados (Loja Aurora, `bot-aurora`); o registro de specs é uma pasta temporária, nunca o da máquina.

## Goal
Quem abre `/tarefas/<n>` vê o que está acontecendo agora, sem recarregar, e pausa, escolhe o tempo ou volta a ver a pausa quando quiser; a pílula está na faixa do topo, à direita do nome da factory.

## Mensagens esperadas na base
Na base: PA-* e TA-* não têm a pílula na faixa; PE-9 não acha `.ao-pilula` na página da tarefa.

## Rótulos
Nenhum texto novo. A pílula e o painel já têm os textos nos três idiomas (`src/i18n/*.json`). Se a tela precisar de um texto que não existe, pare e escreva na entrega, sem inventar.

## Bordas
- entrada: tarefa que não existe responde 404 e a tela diz "Tarefa não encontrada", sem nova tentativa (tests/e2e/pagina-ao-vivo.spec.ts)
- legado: sem pílula montada, data.ts se comporta como hoje (tests/unit/aviso-calmo.spec.ts)
- colisao: aviso e volta da aba com a tela pausada, e resposta presa que sai antes da pausa (tests/e2e/pagina-ao-vivo.spec.ts)
- tempo: 10 s do mínimo mais 10% e 30 s escolhidos com intervalos de 27 s ou mais (tests/e2e/pagina-ao-vivo.spec.ts)
- falha: duas falhas depois de dados bons, e a primeira carga que falha (tests/e2e/pagina-ao-vivo.spec.ts)
- real: título comprido e nome de factory comprido com caminho, a 1272, 984 e 390 (tests/e2e/pagina-ao-vivo.spec.ts); a prévia é conferida depois da entrega

## Success Criteria

```bash
# eval_1: typecheck, a forma da página e da faixa (um relógio, a pílula AoVivo na faixa) e os guardas de data.ts e do aviso
# eval_2: a página da tarefa ao vivo na tela (lugar na faixa, pausa, tempos, Spec, falha, 404) e os testes antigos de tarefa que o lugar da pílula toca
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  # shellcheck source=/dev/null
  source ~/miniconda3/etc/profile.d/conda.sh && conda activate dev-env
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/tarefa-ao-vivo.spec.ts tests/unit/aba-escondida.spec.ts tests/unit/aviso-calmo.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  # shellcheck source=/dev/null
  source ~/miniconda3/etc/profile.d/conda.sh && conda activate dev-env
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/pagina-ao-vivo.spec.ts tests/e2e/tarefa-cabe.spec.ts tests/e2e/tarefa-pagina.spec.ts tests/e2e/painel-em-dia.spec.ts -g "PA-|CB-1:|CB-5b|TP-5:|PE-9 " --reporter=line 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a página sem relógio próprio, a pílula AoVivo na faixa do topo, e os guardas de data.ts e do aviso (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a página da tarefa ao vivo na tela: lugar na faixa nas três janelas e com nome comprido, aviso, relógio, falha, pausa, retomada, tempos, busca presa, menos movimento, Spec, 404 e primeira falha; mais CB-1, CB-5b, TP-5 e PE-9 (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 170
retry_policy:
  max_iterations: 5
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
- supervisor: Helena | agentspec:architect:genai-architect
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
