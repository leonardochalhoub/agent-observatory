---
id: T-20261222-tipos-tela
title: "Mostrar os tipos de tarefa no menu de três pontos"
titulo: "Tipos de Tarefas no menu"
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
  - README.md
  - README.pt-BR.md
  - README.es.md
  - CLAUDE.md
  - src/components/MaisPaginas.tsx
  - src/i18n/casca.json
creates_paths:
  - src/app/tipos-de-tarefas/page.tsx
  - src/components/TiposDeTarefas.tsx
  - src/components/tipos-de-tarefas.css
  - src/lib/tipos-tela.ts
  - src/i18n/tipos.json
  - tests/unit/tipos-tela.spec.ts
  - tests/e2e/tipos-tela.spec.ts
  - tests/fixtures/idioma/tipos-tela.json
  - tests/fixtures/idioma/tipos-tela.arquivos
source_note: "F18a tipos-tela"
created: 2026-12-25T16:49:48Z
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
accepted_at: 2026-12-25T17:16:19Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tipos-tela.spec.ts
    - tests/e2e/tipos-tela.spec.ts
    - tests/fixtures/idioma/tipos-tela.json
    - tests/fixtures/idioma/tipos-tela.arquivos
signed_off: true
signed_off_by: supervisor:Teo
signed_off_at: 2026-12-25T16:51:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d1fa565fa651738fc876d52af9010369b8d8b277c2a804848ad1f8390cc14924
accepted_tier: 1
accepted_attempt_id: 72c06897-6273-4c6b-917f-0a99a9dbeeb0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d1fa565fa651738fc876d52af9010369b8d8b277c2a804848ad1f8390cc14924
acceptance_record_digest: sha256:e327dc54d8e49517fd0bb76084504d1ba8c0ce584faa459b4893f1886ca438bc
---
Papel: worker Davi | especialista-telas.

# Tipos de Tarefas: a tela e o menu

## Pedido do dono
- "você fala sobre tipo de tarefa. não temos uma tabela para isso. Crie, já com metadados completos, e adicione uma opção Tipos de Tarefas dentro do menu"
- "não use apenas a mediana, use o p90 e o 99 também para suas comparações"

## Contrato
- Folha de tela: `src/app/tipos-de-tarefas/page.tsx` (página), `src/components/TiposDeTarefas.tsx` e `src/components/tipos-de-tarefas.css` (tela), `src/lib/tipos-tela.ts` (ordem e busca, puras), `src/i18n/tipos.json` (textos novos, só chave pt com [es, en]), `src/components/MaisPaginas.tsx` (entrada no menu) e `src/i18n/casca.json` (o rótulo do menu passa a citar os quatro itens).
- Docs, do mesmo jeito: `README.md`, `README.pt-BR.md`, `README.es.md` (uma linha de menu em cada) e `CLAUDE.md` (a página e o `src/server/tipos.ts`). Já estão feitos no contrato; o laço não precisa mexer neles, só corrigir se um teste de docs reprovar.
- A tela só lê: `GET /api/tipos?periodo=<p>&factory=<id>` (rota e servidor já aceitos em `task/tipos-servidor`, em `src/server/tipos.ts`). Não grava nada, não altera a tabela nem o banco.
- Não recalcula mediana, p90 nem p99: mostra o que a rota devolve. A conta mora em `src/lib/medidas.ts` e em `src/server/tipos.ts`.
- Testes novos (já escritos, a commitar antes da assinatura): `tests/unit/tipos-tela.spec.ts`, `tests/e2e/tipos-tela.spec.ts`, `tests/fixtures/idioma/tipos-tela.json` e `tests/fixtures/idioma/tipos-tela.arquivos`.
- Testes antigos que mudam (já ajustados, a commitar antes da assinatura): `tests/fixtures/idioma/casca.json`, `tests/e2e/menu-da-barra.spec.ts`, `tests/e2e/menu-390.spec.ts`, `tests/e2e/casca.spec.ts`, `tests/e2e/visual-geral.spec.ts`, `tests/e2e/agentes-lista.spec.ts`. Motivo: o menu ganha o quarto item e o rótulo novo.

## Context
- Forma da resposta (`Resposta` de `src/server/tipos.ts`): `tipos` (uma `Linha` por tipo, na ordem da tabela), `semTipo` por nível (`etapa`, `tarefa`) e `avisos` (`sem-tabela`, `sem-contrato`).
- Cada `Linha` traz `tipo` (id, nome e descricao em `pt`, `es`, `en`, e `reconhecer`), `casos`, e as medidas `tempo`, `tokens`, `custo` e `testes` (cada uma `null` ou com `casos`, `mediana`, `p90`, `p99`, `maior`).
- `src/lib/tipos-tela.ts` exporta exatamente: `type Ordem = "tabela" | "tempo" | "custo" | "casos"`, `type Lingua = "pt" | "es" | "en"`, `ordenaTipos(linhas, ordem)` e `buscaTipos(linhas, termo, lingua)`. Só importa tipos do servidor (`import type`).
- Regras de `ordenaTipos`: "tabela" devolve a ordem recebida. "tempo" e "custo" põem a maior mediana primeiro; sem medida vai para o fim, na ordem da tabela. "casos" põe mais casos primeiro; empate na ordem da tabela. Nunca muda a lista recebida.
- Regras de `buscaTipos`: sem caixa e sem acento, em `id`, `nome`, `descricao` e `reconhecer.texto` na língua escolhida. Termo vazio ou só com espaços devolve tudo, na ordem recebida. Sem achado, lista vazia.
- Testes e tela: os atributos e testids de `tests/e2e/tipos-tela.spec.ts` são o contrato da tela. Lista `data-testid="tipos-lista"` com um `button[data-tipo="<id>"]` por linha. Ordem `select[data-testid="tipos-ordem"]` com valores tabela, tempo, custo e casos. Busca `input[type=search]`. Período `data-testid="periodo-<chave>"` com `aria-pressed`. Detalhe `data-testid="tipo-detalhe"` com `data-detalhe="<id>"`. Medidas `[data-medida="tempo|tokens|custo|testes"]` com `data-casos`, `data-mediana`, `data-maior`, e `data-p90` e `data-p99` só quando não forem nulos. Sem tipo `data-testid="sem-tipo"` com `data-etapa` e `data-tarefa`. Avisos `[data-aviso="sem-tabela"]` e `[data-aviso="sem-contrato"]` com `data-casos`.
- Ao vivo: monta `<AoVivo dados={...} />` no cabeçalho, como `src/components/Agentes.tsx` e `src/app/tokenomics/page.tsx`. Os filtros de período e factory vêm da URL, como em `src/components/Desempenho.tsx` (padrão `periodo=semana` na URL e no pedido).
- Dependência: a folha do servidor (`tipos-servidor`) já foi aceita. Não há edição do servidor nesta folha.

## Behavior
- **B-1** — O menu "..." tem "Tipos de Tarefas" depois de Agentes, com a frase própria; o link abre `/tipos-de-tarefas`, com o título "Tipos de Tarefas · Agent Observatory", o `h1` e o pedido `periodo=semana` quando a URL não traz período (R-5, D4) [pedido: "adicione uma opção Tipos de Tarefas dentro do menu"]
- **B-2** — A lista vem na ordem da tabela; a ordem por tempo, custo ou casos segue `ordenaTipos`; a busca segue `buscaTipos`, na língua da tela (R-5) [pedido: "você fala sobre tipo de tarefa"]
- **B-3** — Cada tipo abre o detalhe pelo mouse, pelo toque e pelo teclado (Enter em linha com foco). O detalhe mostra as medidas de tempo, tokens, custo e testes com mediana, maior e casos; p90 e p99 só aparecem com dez casos ou mais (R-2, R-3) [pedido: "não use apenas a mediana, use o p90 e o 99 também para suas comparações"]
- **B-4** — Os sem tipo saem com a contagem por nível (`sem-tipo`). Sem tabela, a lista fica vazia e o aviso `sem-tabela` diz por quê; `sem-contrato` mostra quantos casos não têm contrato (R-4) [pedido: "não temos uma tabela para isso"]
- **B-5** — O pedido leva `periodo` e `factory` da URL; trocar o período mantém a factory no pedido e no botão marcado (R-6, D4) [pedido: "adicione uma opção Tipos de Tarefas dentro do menu"]
- **B-6** — A tela monta o `AoVivo` do cabeçalho: o botão "Pausar atualização" vira "Retomar atualização" e volta ao clicar de novo (R-6, D4) [pedido: "adicione uma opção Tipos de Tarefas dentro do menu"]
- **B-7** — Fala os três idiomas: o `h1` e o nome de cada tipo vêm do idioma escolhido (inglês: "Task Types", "Invented screen"). Cabe em 1272 × 649, 984 e 390 sem rolagem horizontal, e as cinco linhas aparecem sem rolar a 1272 (R-6, A-5) [pedido: "adicione uma opção Tipos de Tarefas dentro do menu"]

## Bordas
- entrada: texto de busca só com espaços é tratado como vazio e devolve tudo (eval_1, TT-U2)
- legado: n/a — tela nova, não há tela antiga para migrar
- colisao: dois tipos com a mesma quantidade de casos ficam na ordem da tabela (eval_1, TT-U1, casos)
- tempo: com nove casos não há p90 nem p99; com dez há (eval_2, TT-4)
- falha: sem tabela, a lista fica vazia e o aviso `sem-tabela` aparece (eval_2, TT-5)
- real: n/a — a tela com dados reais é conferida na prévia, depois da entrega

## Goal
A tela "Tipos de Tarefas", no menu "...", lista cada tipo com ordem, busca e detalhe, com mediana, p90, p99 e casos por medida, filtros de factory e período, ao vivo com pausa, nos três idiomas, cabendo em 1272 × 649, 984 e 390.

## Success Criteria

```bash
# eval_1: ordem e busca puras e entrada do menu (B-1, B-2); unidade, até 2 min
eval_1() {
  set -o pipefail
  timeout 120 npx vitest run tests/unit/tipos-tela.spec.ts 2>&1 | tail -40 || return 1
}

# eval_2: a tela no navegador (B-1 a B-7); o build vem antes e fora da trava; a trava só em volta do npx playwright test
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tipos-tela.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "ordem por tabela, tempo, custo e casos (com empate e sem dado no fim); busca sem caixa e sem acento, na língua; busca só com espaços; entrada do menu depois de Agentes; página existe"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "menu abre a página com título e pedido de semana; ordem e busca na tela; detalhe por mouse, toque e Enter; p90 e p99 só com dez casos; sem-tabela e sem-tipo; factory e período no pedido; pausa do ao vivo; inglês; cabe em 1272 x 649, 984 e 390"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [bash]
  timeout_minutes: 30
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

## Rollback Plan
- Apagar `src/app/tipos-de-tarefas/`, `src/components/TiposDeTarefas.tsx`, `src/components/tipos-de-tarefas.css`, `src/lib/tipos-tela.ts` e `src/i18n/tipos.json`; reverter a entrada em `MaisPaginas.tsx` e o rótulo em `src/i18n/casca.json`; reverter as linhas de docs. Nada no banco muda: a tela não grava.

## Perguntas abertas
- A-6 (nota 9 do Designer, a 1272 × 649, 984 e 390) não é provada aqui: a folha prova o encaixe e a rolagem, não o desenho. A amostra fica para a prévia, depois da entrega.
- Os textos novos têm proposta fixa em `tests/fixtures/idioma/tipos-tela.json` ("Tipos de Tareas", "Task Types" e a frase do menu). O resto dos textos da tela é do laço, com chave em `src/i18n/tipos.json`.
- Sem `OBS_TIPOS` real, a tela mostra o aviso `sem-tabela`. A tabela de dados reais é conferida na prévia.

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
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
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
