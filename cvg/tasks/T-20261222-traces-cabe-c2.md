---
id: T-20261222-traces-cabe-c2
title: "Aba Traces: a tabela cabe na janela, sem cortar nada"
titulo: "Tabela de Traces inteira na janela"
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
  - src/components/Traces.tsx
  - src/app/globals.css
creates_paths: []
source_note: "F18a traces-cabe"
created: 2026-12-23T09:43:30Z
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
accepted_at: 2026-12-23T10:41:18Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Bruna
signed_off_at: 2026-12-23T10:21:25Z
signed_off_sig: hmac-sha256-v3:705d1b9b:282f9ff496cd41a1617e2636a897f2744d404a3e59e9c72eb012b6c5df61ec46
accepted_tier: 1
accepted_attempt_id: 22dc85df-4453-4c00-b3cd-9f454742fbac
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:282f9ff496cd41a1617e2636a897f2744d404a3e59e9c72eb012b6c5df61ec46
acceptance_record_digest: sha256:a4d09e9507474277c715c4fbb260008592dd03e636b890adf5eea8dd5197cebc
---
Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# A tabela de Traces cabe na janela, sem cortar nada

## Pedido do dono
"eu quero a parte de traces e spans como uma aba, filtrável, útil" (22/12). E, pelo Code Reviewer: "na tabela, coisas estão sendo cortadas no layout". Hoje, a 1248×790, a tabela tem 11 colunas, passa da janela, corta nomes, modelos e temperatura com reticências e quebra "US$ 0,03" em duas linhas. A direção é do Designer.

## Behavior
- **B-1** — A partir de 900 px de janela a tabela cabe sem rolar para o lado, e nenhuma célula corta texto: nome e tarefa usam até 2 linhas (o texto inteiro no `title`), o resto quebra linha, e número, custo e hora ficam numa linha só. Abaixo de 900 px ela rola dentro do próprio contêiner, como hoje [pedido: "coisas estão sendo cortadas no layout"]
- **B-2** — São 9 colunas: Agente, Tarefa / Projeto, Modelo · esforço, Início, Duração, Tokens, Custo, Estado e Atividade. Embaixo do nome vêm o papel e o especialista ("⚙ worker · especialista-telas"); embaixo do estado, os erros ("✕ 3 erros" em vermelho, "0 erros" apagado); Atividade tem spans em cima e ferramentas embaixo [pedido: "filtrável, útil"]
- **B-3** — Até 1100 px as colunas Duração e Tokens somem: a duração vai para baixo do início, e os tokens, para baixo do custo. O cabeçalho diz "Início · duração" e "Custo · tokens" [pedido: "coisas estão sendo cortadas no layout"]
- **B-4** — O modelo aparece com o nome curto ("Haiku 5.5") na célula, no filtro e na pílula, com o nome técnico no `title` e no endereço. A temperatura mostra a primeira parte ("temperatura: 1,0"), com o texto inteiro no `title`. "sem tarefa da fábrica" vira "sem tarefa" [pedido: "filtrável, útil"]
- **B-5** — Um seletor "Ordem" traz as 8 ordens da API, com um botão ao lado (↓ ou ↑) que inverte. Ele, o clique no cabeçalho e o endereço dizem sempre a mesma coisa [pedido: "filtrável, útil"]
- **B-6** — O contador ("30 de 3.339 traces") fica na linha da busca, à direita. Os seis números do topo têm rótulo e valor na mesma linha. A primeira linha da tabela aparece até y 262 a 1248 px e até y 322 a 984 px [pedido: "filtrável, útil"]
- **B-7** — A caixa de marcar do painel inteiro passa a ter 20 px desenhados, com ✓ quando marcada, e o rótulo dela marca em 44 px de altura [pedido: "filtrável, útil"]
- **B-8** — A linha sob o mouse, ou com o foco do teclado dentro, muda de fundo inteira. A grade só tem linhas horizontais fracas [pedido: "filtrável, útil"]
- **B-9** — Na página de um trace, o título fica 8 px abaixo da linha do caminho (hoje encosta nela), a página não rola, e a lista de spans continua com a mesma quantidade de linhas à vista [pedido: "coisas estão sendo cortadas no layout"]

## Onde mexer (arquivo e função)
`src/components/Traces.tsx`
- `COLUNAS`: saem Spans, Ferramentas e Erros, entra "Atividade", e as colunas de Início e Custo ganham `embaixo` ("duração", "tokens"). No `th`, depois do botão: `{c.embaixo && <span className="trace-embaixo-titulo"> · {c.embaixo}</span>}`
- Ordens, uma lista só para o seletor e para `daUrl` (que hoje procura a ordem em `COLUNAS` e perderia spans, ferramentas e erros):
```ts
const ORDENS: Record<SortKey, [de: "asc" | "desc", costume: string, inverso: string]> = {
  inicio: ["desc", "Mais recentes", "Mais antigos"],
  duracao: ["desc", "Mais demorados", "Mais rápidos"],
  tokens: ["desc", "Mais tokens", "Menos tokens"],
  custo: ["desc", "Mais caros", "Mais baratos"],
  spans: ["desc", "Mais spans", "Menos spans"],
  ferramentas: ["desc", "Mais ferramentas", "Menos ferramentas"],
  erros: ["desc", "Mais erros", "Menos erros"],
  nome: ["asc", "Nome (A–Z)", "Nome (Z–A)"],
};
```
- `Seletor`: ganha `nome` (como escrever cada opção) e `children` (o botão do sentido), `todos` vira opcional, e tudo vai dentro de `<span className="traces-campo">`, para rótulo e lista não se separarem. Papel e Período passam a usar o mesmo `Seletor`. O de Ordem tem valor `<ordem>:<sentido>`, opções no sentido de costume, e a opção invertida só entra na lista enquanto vale (o `Seletor` já acrescenta o valor que não está na lista)
- Botão: `<button type="button" className="traces-sentido" aria-label="Inverter a ordem">`, com ↓ ou ↑
- `Linha`: cada célula conforme B-2, B-3 e B-4. A duração e os tokens repetidos ficam em `<span className="muted trace-embaixo">`, escondidos acima de 1100 px. Mantenha os `data-testid` e crie `trace-atividade`. Os milhares levam ponto (`int`). O especialista mostra só a última parte do nome ("agentspec:dev:x" vira "x"), com `especialista(t)` no `title`
- `Recorte`: o título "Recorte atual" fica só para leitor de tela (`sr-only`), e a taxa de erro perde o espaço antes de "%"
- O contador vai para dentro de `.traces-filtros`, depois da busca

`src/app/globals.css`
- Tabela: `table-layout: fixed; min-width: 852px`. Larguras: Agente fica com o que sobra; 160, 160, 100, 96, 112, 120, 112 e 112 px (a 2ª com 200 a partir de 1300 px). Até 1100 px somem a 5ª e a 6ª, a 2ª e a 3ª têm 136, e as duas últimas, 108
- Células: `border: 0` e só `border-bottom: 1px solid color-mix(in srgb, var(--color-muted) 20%, transparent)`. A regra geral `th, td` do arquivo põe borda dos quatro lados
- Nome e tarefa: `-webkit-line-clamp: 2`. O nome fica sem sublinhado parado; no mouse, sublinhado; no foco, sublinhado de 2 px e contorno de 2 px
- Setas do cabeçalho: `"\00a0↓"` e `"\00a0↑"`, para não caírem sozinhas na linha de baixo
- Erros: `color-mix(in srgb, var(--erro-t) 80%, var(--color-ink))`. O vermelho puro não tem contraste no tema claro
- Caixa de marcar, para o painel inteiro: `appearance: none` no `input`, que mantém o tamanho de hoje (24 px, 44 no celular); o quadrado de 20 px vai no `::before`, com borda de 1,5 px `--color-muted`, fundo `--color-subtle` e, marcada, fundo `--accent` com ✓ em `--color-canvas`. O rótulo tem `min-height: 44px` e, acima de 600 px, `margin-block: -10px`, para a fileira não crescer. Em `forced-colors`, volta a caixa do sistema
- `.traces-sentido`: 44×44 com margem negativa, para a fileira não crescer; até 600 px, ao lado da lista (`grid-template-columns: minmax(0, 1fr) 44px`)
- Listas dos filtros: até 168 px, com reticências (sem limite no celular). Busca: 240 px, e 152 até 1100 px
- Números do topo: `repeat(6, auto)`, rótulo à esquerda e valor à direita, 16 px, 6 px de respiro em cima e embaixo
- Saem `.trace-nome-linha` e `.trace-corta`, sem uso
- Página de um trace, a partir de 900 px: `.trace-pagina { display: flex; flex-direction: column; height: calc(100svh - 108px); }`. A margem de -12 px é de antes de existir a linha do caminho e sai; os 108 px são o topo (48), a linha do caminho (36) e os respiros (8 e 16)
- A barra de filtros da página de um trace usa a mesma `.traces-filtros` e não muda: `.trace-filtros-barra .traces-filtros { gap: 4px 16px; }`

## Medidas e cores
Só cores que já existem. Sem animação nem transição. A borda dos seletores e da busca não muda (contraste de 3:1).

## Context
Os testes já estão no repositório: `tests/e2e/traces-cabe.spec.ts` (novo) e os ajustados à tabela nova (`traces-filtros-mais`, `traces-nomes`, `traces-tabela`, `traces-temperatura`, `traces-layout`), mais o TPT-5 em `trace-primeira-tela`. Leia o novo primeiro: diz os textos exatos. `modeloCurto` já existe em `src/components/format.ts`. A API não muda. O celular (cartões abaixo de 600 px) é outra folha: aqui ele só não pode piorar.

## Ciclo anterior

- causa: o contrato não dizia o espaço entre os filtros: a 984 px a segunda linha soma 950 px, cabem 936, e a busca desce para uma terceira linha
- correcao: o código do c1 já está na pasta e passa em 58 de 59 testes. Falta só isto, em src/app/globals.css: .traces-filtros e .traces-busca-linha com gap de 4px 12px, e 8px entre as partes do grupo Ordem. A 984 px a segunda linha soma no máximo 934. A página de um trace continua com 4px 16px. Não refaça o resto.
- skill: medida que o teste cobra precisa estar escrita no contrato, com a conta da largura

## Goal
O dono lê a tabela inteira de Traces na janela dele, sem rolar para o lado, sem texto cortado e com qualquer ordem a um clique.

## Mensagens esperadas na base (medidas em 23/12)
Falham 15 testes, por falta do que esta folha cria. Os outros 44 destes arquivos já passam e devem continuar passando.
- TCB-1: nome, modelo e temperatura cortados com reticências, e números fora da célula
- TCB-2: o contador diz "30 de 3339 traces", sem o ponto do milhar
- TCB-3 e TT-2: há 11 colunas, com Spans, Ferramentas e Erros, e sem Atividade
- TCB-4: não existe o seletor "Ordem"
- TCB-5: os erros aparecem como "✕ 1003"
- TCB-6: o rótulo de "Só com erro" tem 24 px de altura
- TCB-7: a linha sob o mouse não muda inteira
- TCB-8: as células têm borda dos quatro lados
- TFM-1, TFM-3, TT-3 e TTP-1: nome técnico do modelo e temperatura com o texto inteiro
- TNM-3: "sem tarefa da fábrica"
- TPT-5: o título está 4 px acima do fim da linha do caminho

## Rótulos
- texto novo: "Atividade", "Início · duração", "Custo · tokens", "Ordem", "Inverter a ordem", os 16 nomes das ordens, "sem tarefa", "N erros", "N spans", "N ferramentas"

## Bordas
- entrada: ordem ou sentido inválido no endereço volta à ordem de costume (tests/e2e/traces-tabela.spec.ts, eval_2)
- legado: filtros, pílulas, "Mostrar mais" e o endereço guardado continuam valendo (tests/e2e/traces-filtros-mais.spec.ts, eval_2)
- colisao: nome sem espaço, custo de milhares de dólares, custo de US$ 0,00002 e bilhões de tokens cabem na célula (tests/e2e/traces-cabe.spec.ts, eval_2)
- tempo: duração de mais de um dia fica numa linha só (tests/e2e/traces-cabe.spec.ts, eval_2)
- falha: n/a — a carga e o erro de `/api/traces` não mudam
- real: n/a — nenhum número muda; os textos do teste são os mais longos medidos no dado real

## Success Criteria

```bash
# eval_1: typecheck e os nomes curtos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/traces-cabe.spec.ts && npm run typecheck
}
# eval_2: a tabela nova e o que já cobria a aba Traces
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/traces-cabe.spec.ts tests/e2e/traces-tabela.spec.ts tests/e2e/traces-filtros.spec.ts tests/e2e/traces-filtros-mais.spec.ts tests/e2e/traces-nomes.spec.ts tests/e2e/traces-temperatura.spec.ts tests/e2e/traces-layout.spec.ts tests/e2e/traces-estatisticas.spec.ts tests/e2e/trace-primeira-tela.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a aba compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "a tabela cabe, nada é cortado, a ordem e os filtros funcionam (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 220
retry_policy:
  max_iterations: 3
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
- supervisor: Bruna | agentspec:architect:genai-architect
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
