---
id: T-20261222-arquitetura-idioma
title: "Desenho do agente, balão e página da tarefa em espanhol e inglês, com barra de zoom e papéis certos"
titulo: "Desenho, balão e tarefa em três idiomas"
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
  - src/components/Graph.tsx
  - src/components/Balao.tsx
  - src/components/tentativas.css
  - src/app/tarefas/[numero]/page.tsx
  - src/lib/titulo.ts
  - src/lib/foto.ts
  - src/i18n/foto.json
  - src/i18n/spec.json
  - tests/e2e/spec-na-tela.spec.ts
  - tests/e2e/tarefa-pagina.spec.ts
creates_paths:
  - tests/e2e/arquitetura-idioma.spec.ts
  - tests/fixtures/idioma/arquitetura-idioma.arquivos
source_note: "F18a arquitetura-idioma"
created: 2026-12-22T07:10:00Z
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
    - tests/e2e/arquitetura-idioma.spec.ts
    - tests/fixtures/idioma/arquitetura-idioma.arquivos
signed_off: true
signed_off_by: supervisor:Simone
signed_off_at: 2026-12-24T19:57:08Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5083057d50d147a9a32c6262446228e4ed8abe0c4c4c652e578d78b746b7d733
---
Papel: worker Cida | especialista-telas; leia a definição dela e atue como tal.

# O desenho do agente, o balão e a página da tarefa em espanhol e inglês, com a barra de zoom e os papéis certos

## Pedido do dono
"precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si" (23/12). "toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12). Trecho da spec (parte 5, item L): "A regra que dá 44 px a + e − no celular procura" o botão pelo texto em português; "com o painel aberto a 1272 px, a barra fica com 35 px nos três idiomas". "sempre SUPERVISOR maiúsculo, assim como WORKER. e o nome do modelo quero sempre em negrito" (23/12). "toda a UI precisa estar de acordo com o padrão numérico" (23/12).

## Behavior
- **B-1** — No desenho do agente, o nome de cada tipo de ligação sai por chave da tabela `src/i18n/arquitetura.json`: "delegou", "retorno", "avaliação", "passou a tarefa", "participou". O `aria-label` da linha é o nome traduzido, com " · " e "em andamento" quando anda; a legenda usa o mesmo texto [pedido: "tradução é para todo o resto"]
- **B-2** — Estado do agente e custo: `STATE` guarda chaves (o "ocioso" tem chave nova) e o custo sem registro sai por "equivalente não registrado". Resumo do grafo: "{n} WORKERS", "{n} SUB-WORKERS", "{n} JUÍZES" e os vereditos por chave inteira ("1 aceito", "{n} aceitos", "1 refutado", "{n} refutados", "{n} sem veredito") [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-3** — Cartão do agente: o papel sai por `rotuloPapel`, ou por `tipoDoJuiz` no JUIZ; o especialista sai por `catalogoNaTela`; o modelo sai em `<strong title={modelo}>{modeloCurto(modelo)}</strong>`, peso 600, sem a palavra técnica à vista; "próprio:" e "com os filhos:" por chave; o estado do servidor passa por `traduz(estado.texto)`, com ou sem tentativa, e o `title` do estado também [pedido: "o nome do modelo quero sempre em negrito"]
- **B-4** — Lista do celular: "JUÍZES", "WORKERS", "Mais {n} itens" e "Esta execução não delegou a ninguém" saem por `t`. Botões: "Aproximar", "Afastar", "Nada em movimento", "Retomar movimento", "Pausar movimento", "Centralizar tudo", "Ir ao SUPERVISOR", "Recolher os {n} WORKERS", "Abrir os {n} WORKERS" e "Abrir o grafo". Vazio e erro: "Execução não encontrada." e "Voltar às execuções" [pedido: "tradução é para todo o resto"]
- **B-5** — Os dois botões de zoom (+ e −) ganham a classe `barra-zoom`. A regra que dá 44 px a + e − no celular, em `src/components/tentativas.css`, passa a procurar a classe, e não `[aria-label="Aproximar"]`, que deixa de valer em espanhol e inglês. A 390 px, em espanhol e inglês, cada um tem pelo menos 44 px de largura e de altura [pedido: "A regra que dá 44 px a + e − no celular procura"]
- **B-6** — Barra de zoom com o painel do agente aberto: a partir de 900 px, `.graph-bar button` tem `padding-inline: 5px` e `.graph-bar` tem `column-gap: 8px`; a barra segue em uma linha a 1272 px, nos três idiomas. A 168 pôs um limite de largura para "Mais" (`@container desenho`, 819 px): confira que a 826 px ele não dispara [pedido: "com o painel aberto a 1272 px, a barra fica com 35 px nos três idiomas"]
- **B-7** — Página da tarefa (`src/app/tarefas/[numero]/page.tsx`): o estado da tarefa e o do despacho (`estado.texto`, `rotulo`, `motivo`) passam por `traduz` na hora de desenhar, também nos itens do seletor de SUPERVISORES; `paradoHa` por `t`; "{n} de {total}", "agora", "Execução →", "Sem registro da conversa deste SUPERVISOR", "Tarefa não encontrada" e "Voltar às tarefas" por `t`; os dois `title` da faixa; datas por `datas(dia(...))`; "custo não calculado: falta o preço deste modelo" por `t` [pedido: "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si"]
- **B-8** — A dica da aba Arquitetura passa a dizer "A arquitetura aparece quando o SUPERVISOR for chamado." em `src/i18n/spec.json`, nos três idiomas, e a chave antiga, com "supervisor" em minúsculas, sai da tabela [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-9** — Balão (`src/components/Balao.tsx`): tudo por `t`, com o papel e o modelo das regras de B-3. Números com `int`, `usd` e `duration` no lugar de `toLocaleString("pt-BR")` (Balao.tsx perto da linha 40) [pedido: "tradução é para todo o resto"]
- **B-10** — `src/lib/titulo.ts`: "avaliador {modelo}", "sem modelo registrado" e "hora não registrada" por `t`. `src/lib/foto.ts` e `src/i18n/foto.json`: "1 SUPERVISOR", "{n} SUPERVISORES", "1 WORKER", "{n} WORKERS", "1 JUIZ" e "{n} JUÍZES"; saem as quatro chaves em minúsculas. A imagem continua recebendo a chave em português: quem traduz é `foto.ts` [pedido: "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si"]
- **B-11** — Dado nunca passa por `traduz`: o título da tarefa, o nome de agente, o projeto e o nome de despacho saem iguais nos três idiomas. A escolha entre dado e texto do site é feita antes de chamar `t`; `traduz` só recebe texto do site [pedido: "toda operação nunca pode ser traduzida"]

## Onde mexer (arquivo e função)
1. `src/components/Graph.tsx`: `NOME`, `STATE`, `resumo`, o cartão (`rotuloPapel`, `tipoDoJuiz`, `catalogoNaTela`, modelo pela regra de B-3), a lista do celular e os botões de B-4. A classe `barra-zoom` nos dois botões de zoom (B-5). `useIdioma()` no componente.
2. `src/components/tentativas.css`: a regra de 44 px passa a usar `.barra-zoom`; o bloco de B-6 a partir de 900 px; o limite de "Mais" na barra.
3. `src/components/Balao.tsx`: B-9.
4. `src/app/tarefas/[numero]/page.tsx`: B-7. Não mexer na aba Spec e Conversa além das chaves de B-7.
5. `src/lib/titulo.ts` e `src/lib/foto.ts`: B-10. `src/i18n/foto.json`: as quatro chaves novas.
6. `src/i18n/spec.json`: a frase de B-8, nos três idiomas.

## Do-Not-Touch
- `src/components/Caminho.tsx` e `src/components/ThemeButton.tsx` (folha 243 mexe neles na mesma hora).
- `src/app/tarefas/[numero]/tarefa.css`: o `nowrap` das abas do celular é da folha detalhe-idioma; esta folha não reescreve essa regra (o coordenador pediu para não duplicar).
- `src/i18n/arquitetura.json` e `src/i18n/detalhe.json`: as tabelas nascem na folha papeis-e-estados e esta folha só lê.
- `src/lib/idioma.ts`, `src/lib/papel.ts`, `src/lib/estado.ts`, `src/lib/caixa.ts`, `src/lib/tarefa.ts`, `src/lib/esforco.ts`, `src/components/format.ts`.
- `src/components/Quadro.tsx`, `src/server/estado.ts`, `src/server/estados.ts`, `src/server/traces.ts`, `src/server/factories.ts`.
- As telas da folha detalhe-idioma: `Detail.tsx`, `AgentCard.tsx`, `RunTabs.tsx`, `Timeline.tsx`, `Tabela.tsx`, `Spans.tsx`, `Fields.tsx`, `src/lib/detalhe.ts`.
- `tests/e2e/padrao-em-tudo.spec.ts` (R-13): é da folha detalhe-idioma; esta folha não o escreve.

## Armadilhas
- `traduz` só recebe texto do site. "Arrumar A e B" e "Filtros" são dado e passam crus.
- Papel em maiúsculas é letra maiúscula no texto, não `text-transform`.
- Em 390 px o grafo vira lista: o teste de zoom espera a barra, não o nó.
- O "Mais" esconde os botões que não cabem: a checagem da barra olha só os botões à vista.
- Espanhol e inglês no grafo: "Aproximar" em espanhol é "Acercar"; por isso a regra de 44 px usa a classe.
- Testes antigos que mudam nesta folha: `tests/e2e/spec-na-tela.spec.ts` (linha 84) e `tests/e2e/tarefa-pagina.spec.ts` (linha 102), já alterados para "SUPERVISOR". Os demais da lista do anexo (`imagem-arquitetura`, `cartao-das-tentativas`, `grafo-face`, `grafo-tela`, `grafo-abertura`, `cartao-agente`, `cartao-papel`, `papel-estrutural-r`, `arvore-390`, `grafo-enquadramento`, `grafo-layout`, `balao`, `quem-chamou`) são conferidos na primeira rodada do laço, antes da entrega.

## Bordas
- entrada: título de tarefa e nome de despacho vindos do dado saem iguais nos três idiomas (eval_2, AI-3 e AI-4)
- legado: n/a — motivo: a folha não lê dado antigo; o banco e a API não mudam
- colisao: n/a — motivo: a troca de bandeira com pedido de dados no meio é da folha detalhe-idioma
- tempo: n/a — motivo: a folha não tem relógio próprio; "paradoHa" usa o da folha papeis-e-estados
- falha: n/a — motivo: a falha de carga da tarefa ("Tarefa não encontrada") não tem teste novo nesta folha
- real: n/a — motivo: a conferência com dado real fica para a prévia depois da entrega (anexo N)

## Context
Os testes e as frases já estão no repositório (commit anterior desta folha). Novos: `tests/e2e/arquitetura-idioma.spec.ts` (AI-1 a AI-4) e `tests/fixtures/idioma/arquitetura-idioma.arquivos` (os cinco arquivos de tela de B-9, B-10 e B-7, para a varredura ID-4 do texto solto). As frases da folha estão em `tests/fixtures/idioma/197-arquitetura.json` e já estão em `src/i18n/arquitetura.json`.

## Goal
Com a bandeira em espanhol ou inglês, a aba Arquitetura da tarefa e o desenho do agente saem por inteiro, sem texto em português; + e − têm 44 px no celular; a barra segue em uma linha com o painel aberto; e um teste novo reprova o próximo texto solto ou o próximo botão sem a classe.

## Open Questions
- `tests/e2e/spec-na-tela.spec.ts` e `tests/e2e/tarefa-pagina.spec.ts` não carregam na base: `src/lib/idioma.ts` importa JSON sem `with { type: "json" }` e o Playwright recusa ao montar o teste. O mesmo import existe em `painel-v1`, então é anterior a esta folha. Por isso os dois ficam fora do eval desta folha até o harness ser corrigido; a mudança de "supervisor" para "SUPERVISOR" neles não é verificada ainda.
- `src/i18n/arquitetura.json` já tem "A arquitetura aparece aqui quando o SUPERVISOR for chamado." (com "aqui"), e B-8 põe em `spec.json` a versão sem "aqui". São duas frases quase iguais. Decisão do dono: uma só, ou as duas.
- Esta folha começa quando a folha papeis-e-estados estiver em `painel-v1`. Hoje a tarefa 257 já está lá; a 4 ainda não.
- Tamanho: oito caminhos fora de `tests/`, effort S (limite de doze por folha).

## Success Criteria

```bash
# eval_1: tipos e textos. Typecheck, e a varredura de texto solto (ID-4) nos cinco arquivos de tela da folha.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 300 nice -n 10 npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -60 || return 1
}
# eval_2: a tela com o build novo. Só o arquivo novo decide o resultado (os testes antigos ficam de fora: ver Open Questions).
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 600 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock timeout 900 npx playwright test tests/e2e/arquitetura-idioma.spec.ts --reporter=list 2>&1 | tail -60 || return 1
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e a varredura de texto solto (ID-4) nos cinco arquivos da folha: Graph, Balao, a página da tarefa, titulo e foto"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a barra de zoom com a classe nos dois botões e 44 px no celular; o espaçamento largo da barra com o painel aberto; a página da tarefa em espanhol e inglês com o título de tarefa igual; a dica da aba Arquitetura com SUPERVISOR"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-6, B-7, B-8, B-11]
    terminal: true
    expected_duration_sec: 420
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
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Cida | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

