---
id: T-20261222-idioma-principal
title: "A página principal em português, espanhol e inglês"
titulo: "Página principal nos três idiomas"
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
  - src/lib/indicadores.ts
  - src/components/format.ts
  - src/components/Dashboard.tsx
  - src/components/Quadro.tsx
  - src/components/Estado.tsx
  - src/components/Capped.tsx
  - src/components/Provenance.tsx
creates_paths:
  - src/i18n/principal.json
  - src/i18n/fonte.json
  - tests/unit/idioma-principal.spec.ts
  - tests/e2e/idioma-principal.spec.ts
  - tests/e2e/idioma-tela.ts
  - tests/fixtures/idioma/principal.json
  - tests/fixtures/idioma/fonte.json
  - tests/fixtures/idioma/principal.arquivos
source_note: "F18a idioma-principal"
created: 2026-12-23T14:36:12Z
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
accepted_at: 2026-12-23T14:51:42Z
evidence_refs: []

tests:
  paths:
    - tests/unit/idioma-principal.spec.ts
    - tests/e2e/idioma-principal.spec.ts
signed_off: true
signed_off_by: supervisor:Paula
signed_off_at: 2026-12-23T14:36:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8d8fd10bf8085c44799c7587587b7925f7930b8c3040515ec39db7b9c9c252bc
accepted_tier: 1
accepted_attempt_id: 8bf59ba7-8b52-417e-a03e-f955bcc3f818
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8d8fd10bf8085c44799c7587587b7925f7930b8c3040515ec39db7b9c9c252bc
acceptance_record_digest: sha256:ed04db5f60de112946424cdc33d310480aec958b69a41bc633f397cbd3268c87
---
Papel: worker Lara | especialista-telas; leia a definição dela e atue como tal.

# A página principal em português, espanhol e inglês

## Pedido do dono
"adicione a seu lado esquerdo toggle pt-br/spanish spain/english usa with flags, que traduza tudo, menos os inputs do usuário e os traces etc. toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12). A barra do topo já obedece ao seletor. Esta folha traduz a primeira tela: o Dashboard, o quadro de tarefas e a janela que abre ao clicar num número.

## Behavior
- **B-1** — Em espanhol e em inglês, todo texto da interface na página principal sai no idioma: nomes e linhas dos indicadores, botões de período, avisos, colunas, resumos e botões do quadro, dicas (`title`), nomes para leitor de tela, e as mensagens de carregando, vazio e erro [pedido: "que traduza tudo"]
- **B-2** — O que alguém escreveu nunca muda, nem quando é igual a um texto da tabela: título da tarefa, pergunta, espera, relato e nome do bot. No motivo de uma falha, só a parte do painel é traduzida ("The last attempt failed: …") e o relato segue como foi escrito [pedido: "toda operação nunca pode ser traduzida"]
- **B-3** — Números e datas seguem o idioma: 12.873,88 vira 12,873.88 em inglês, e 21/12/2026 vira 12/21/2026. O custo continua "≈ US$" e a hora continua a de São Paulo [pedido: "que traduza tudo"]
- **B-4** — A janela "ver a fonte" sai inteira no idioma, com a regra que o servidor manda [pedido: "que traduza tudo"]
- **B-5** — Trocar o idioma na barra redesenha a página no lugar: o período escolhido continua, e nada recomeça [pedido: "toggle pt-br/spanish spain/english usa with flags"]
- **B-6** — Em português nada muda. Nos outros idiomas nada é cortado, nada ganha uma linha a mais, os cinco cartões continuam com 84 px, e a página não rola para o lado a 1248, 984 e 390 px [pedido: "que traduza tudo"]

## Onde mexer (arquivo e função)
1. `src/i18n/principal.json` e `src/i18n/fonte.json` (novos): cópia exata dos dois arquivos de mesmo nome em `tests/fixtures/idioma/` (`cp`).
2. `src/lib/idioma.ts`: soma as duas tabelas em `TEXTOS` (import relativo, como o de `casca.json`); `t` e `preenche` passam a aceitar número nos valores (`Record<string, string | number>`, com `String(…)` na troca), porque hoje só aceitam texto; e ganha `datas(texto)`, para texto feito de datas. Em inglês ela troca dia/mês por mês/dia e " a " entre datas por " to ": "21/12/2026 a 27/12/2026" vira "12/21/2026 to 12/27/2026", e "1 a 22/11" vira "11/1 to 11/22". Em português e espanhol devolve o texto igual.
3. `src/components/format.ts`:
   - `int` e `dolar` usam `localAtual()` no lugar de `"pt-BR"`; `dateTime` e `diaCurto` passam por `datas`.
   - `NO_DATA`, `LABELS`, `STATUS` e `NAO_RODOU` continuam guardando o texto em português, agora com o tipo `Chave` (`Record<string, Chave>`): são a chave da tabela. Quem mostra é que chama `t`: `int`, `usd`, `dateTime`, `dataCurta`, `duration`, `diaCurto`, `value` e `papel` devolvem `t(…)`.
   - `usd`: `t("parcial ({n} sem dado)", { n })`. `SOURCE.fabrica` passa a "Factory".
4. `src/lib/indicadores.ts`: os números usam `localAtual()`; `PERIODOS` guarda chaves (`Chave`); `variacao`, `linhaDoAceite` e `ha` montam a frase com `t` e os valores nos lugares: `t("{pct}% sobre {rotulo}", …)`, `t("{n} de {total} etapas", …)`, `t("há {n} min", …)`. As setas ▲ ▼ ficam fora da tabela.
5. `src/components/Dashboard.tsx`: chama `useIdioma()` na primeira linha de `Dashboard`. O que vem pronto do servidor: o período é `datas(p.periodo.rotulo)`; a comparação é `traduz(datas(p.anterior.rotulo))`; o motivo de não comparar é `datas(traduz(p.semComparacao))`. O modelo ("Sonnet 5.6") entra como valor.
6. `src/components/Quadro.tsx`: nome de coluna e de estado chega do servidor e passa por `traduz`. O motivo do cartão só passa por `traduz` quando é um dos três do painel ("O Orca não informou a situação", "A última tentativa falhou", "A última tentativa foi parada antes de terminar"), numa lista `satisfies Chave[]`; qualquer outro foi escrito por alguém. "Começou em {quando}" e as irmãs são chaves inteiras: não junte pedaços.
7. `src/components/Provenance.tsx`: `ProvenanceProvider` chama `useIdioma()`; a regra é `t("Regra: {regra}", { regra: datas(traduz(found.rule)) })` e a nota, `traduz(found.note)`. No `Num`, `title={t("Fonte")}` e `aria-description={t("ver a fonte")}`.
8. `src/components/Estado.tsx` e `src/components/Capped.tsx`: os textos fixos passam por `t`.

## Armadilhas
- Palavra igual a uma chave nem sempre é texto: `id="tarefas"`, `"semana"` em `lePeriodo` e as chaves de período do endereço são identificadores e ficam como estão.
- Variável local chamada `t` esconde a função: em `Meta`, `value` e no aviso do quadro, dê outro nome a ela.
- Constante fora de componente guarda a chave; `t` entra só na hora de desenhar. Senão ela fica presa no primeiro idioma.
- Nada em `src/server` nem em `src/app/api` chama `t`: o servidor responde sempre em português, e a tela traduz.
- Não use `key={idioma}`: ela recomeça a página e apaga o período escolhido (IP-7).

## Context
Os testes já estão no repositório. Novos: `tests/unit/idioma-principal.spec.ts`, `tests/e2e/idioma-principal.spec.ts` e o apoio `tests/e2e/idioma-tela.ts`, que confere uma tela inteira contra ela mesma em português e serve às próximas. `tests/fixtures/idioma/` ganhou as duas tabelas combinadas e `principal.arquivos`, a lista dos arquivos que o ID-4 confere.

## Goal
O dono abre o painel em inglês ou espanhol e lê a página principal inteira no idioma, com as tarefas dele escritas como ele escreveu.

## Mensagens esperadas na base (medidas em 23/12)
Os 7 casos de `idioma-principal.spec.ts` falham, todos porque a página segue em português:
- IP-1: "es: textos da tabela que ficaram em português"; IP-2 e IP-3: os nomes dos cinco indicadores e das cinco colunas em português
- IP-4: o aviso falado diz "A tarefa “…” foi para Com erro." em vez de "The task “…” moved to Failed."
- IP-5: nenhum "No se han podido cargar los datos."; IP-6: o `title` do número é "Fonte", não "Source"
- IP-7: o título "Task board" não aparece depois da troca

`idioma-principal.spec.ts` (unidade) nem abre: `datas` ainda não existe em `src/lib/idioma.ts`, nem os dois arquivos novos de `src/i18n/`.

## Rótulos
- texto novo: os de `tests/fixtures/idioma/principal.json` e `fonte.json`, nos três idiomas

## Bordas
- entrada: número sem dado, custo minúsculo (0,00004) e custo parcial, nos três idiomas (tests/unit/idioma-principal.spec.ts, eval_1)
- legado: em português, todo texto da página continua igual (tests/e2e/pagina-inicial.spec.ts e tests/e2e/quadro-tela.spec.ts, eval_2)
- colisao: tarefa chamada "Esperando" e espera escrita "Em andamento" não são traduzidas (tests/e2e/idioma-principal.spec.ts, eval_2)
- tempo: o dia é o de São Paulo em qualquer idioma (tests/unit/idioma-principal.spec.ts, eval_1)
- falha: sem resposta do servidor, a mensagem e o botão saem no idioma e o botão funciona (tests/e2e/idioma-principal.spec.ts, eval_2)
- real: a cena usa os tamanhos medidos no painel do dono: título de 130 letras, pergunta de 380, custo de cinco algarismos (tests/e2e/dashboard-cena.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, as tabelas, e números, datas e frases nos três idiomas
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/i18n/principal.json && npm run typecheck && npx vitest run tests/unit/idioma-principal.spec.ts tests/unit/idioma.spec.ts tests/unit/indicadores.spec.ts
}
# eval_2: a página principal inteira nos três idiomas, e o português como era
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/idioma-principal.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/quadro-tela.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "números, datas, frases e regras nos três idiomas, e nenhum texto dos arquivos desta tela fora da tabela (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 50
  - id: eval_2
    description: "a página principal inteira em espanhol e inglês, sem tocar no que alguém escreveu, e o português como era (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 170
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
- supervisor: Paula | agentspec:architect:genai-architect
- worker: Lara | especialista-telas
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
