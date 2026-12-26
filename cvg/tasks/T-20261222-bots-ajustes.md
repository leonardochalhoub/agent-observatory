---
id: T-20261222-bots-ajustes
title: "Aba Bots, parte 3: células curtas, tela estreita e ordem pelo cabeçalho"
titulo: "Aba Bots: ajustes do desenho"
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
  - src/components/Bots.tsx
  - src/components/bots.css
  - src/components/format.ts
  - src/i18n/casca.json
creates_paths:
  - src/lib/bots-tela.ts
  - tests/unit/bots-ajustes.spec.ts
  - tests/e2e/bots-ajustes.spec.ts
source_note: "F18a bots-ajustes"
created: 2026-12-26T10:22:54Z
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
accepted_at: 2026-12-26T10:41:20Z
evidence_refs: []

tests:
  paths:
    - tests/unit/bots-ajustes.spec.ts
    - tests/e2e/bots-ajustes.spec.ts
signed_off: true
signed_off_by: supervisor:Bruno
signed_off_at: 2026-12-26T10:28:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:3c7b06bc2146e24875dea312d9ecc7c610912b029e4f7b1a6068e966496557ec
accepted_tier: 1
accepted_attempt_id: a38e1031-9aa8-48fc-810c-e76bb410b71d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:3c7b06bc2146e24875dea312d9ecc7c610912b029e4f7b1a6068e966496557ec
acceptance_record_digest: sha256:4bab7527d6c7079657719b8043ed839fcd3010fda0fd648086b24f4ab7ecb784
---
Papel: worker Caio | especialista-telas; leia a definição dele e atue como tal.

# Aba Bots, parte 3: células curtas, tela estreita e ordem pelo cabeçalho

## Pedido do dono
"aba 'Bots' com tudo: quais usamos, onde, como, tokens, custos, modelos." A tela já está no ar; o Designer deu 8,3 e pediu os quatro ajustes abaixo. Sem banco, preço ou texto de conversa; `src/server` não muda. O detalhe de um bot e as barras ficam para a parte 4: não faça.

## Behavior
- **B-1** — Na tabela e no cartão, Onde são os 2 primeiros projetos em texto corrido e "e mais N"; Como são 3 ferramentas em nome humano e "e mais N"; Modelos, até 3 (com 4 ou mais, 2 e "e mais N"); nenhuma célula passa de 3 linhas [pedido: "onde, como, tokens, custos, modelos"]
- **B-2** — "inferido" vira "deduzido", com uma frase na legenda [pedido: "quais usamos, onde"]
- **B-3** — Abaixo de 600 px, o número de Tokens do resumo sai curto ("3,95 bi"), com o inteiro no `aria-label`; o custo nunca quebra [pedido: "tokens, custos"]
- **B-4** — Abaixo de 900 px, o cartão tem uma borda só, nome e custo no topo, e cada campo com o rótulo à esquerda, o valor à direita e um filete [pedido: "aba 'Bots' com tudo"]
- **B-5** — Custo, Sessões e Última vez ordenam pelo cabeçalho (botão, `aria-sort`, seta); começa por custo, do maior para o menor; o que falta fica sempre no fim [pedido: "tokens, custos"]

## Onde mexer (arquivo e função)
1. `src/lib/bots-tela.ts` (novo, puro):
   - `nomeDaFerramenta(nome)`: Bash fica; Read "Leitura"; Write "Escrita"; Edit "Edição"; Grep e Glob "Busca"; WebSearch "Busca na web"; WebFetch "Página da web"; Agent "Agente"; ToolSearch "Busca de ferramentas"; Skill "Habilidade"; TaskStop "Parar tarefa"; ReadNotifications "Ler notificações"; AskUserQuestion "Pergunta ao dono" (todos por `t`); outra fica como veio. `mcp__<servidor>__<acao>` vira "<Servidor>: <ação>": servidor `claude_ai_X-resto` é `X`; `plugin_a_b` é `b`; outro troca `_` por espaço; primeira letra maiúscula. Ação: execute_sql "executar SQL", query_logs "consultar registros", list_tables "listar tabelas", get_issues "ver problemas", send_message "enviar mensagem", search_docs "buscar na documentação", get_doc "ver documento"; outra troca `_` por espaço. Use `Object.hasOwn` nos dicionários.
   - `tresFerramentas(lista)`: soma as de mesmo nome humano, ordena por chamadas (empate pelo nome) e devolve `{ nomes: três primeiros, sobra }`.
   - `ordenaBots(linhas, { campo: "custo" | "sessoes" | "ultima", sentido: "ascending" | "descending" })`: lista nova; custo `proprio.nanoUsd`, sessões `proprio.sessoes` (falta quando sessões e chamadas são zero), última `ultimaVez`; o que falta vai para o fim nos dois sentidos; empate pelo nome.
2. `src/components/format.ts`: `resumido(n: number | null)`: nulo é "sem dado"; abaixo de mil, `int`; senão até duas casas com "mil", "mi" ou "bi" por `t`; 999.999 vira "1 mi".
3. `src/components/Bots.tsx`:
   - onde e como são texto, sem lista: projetos ou nomes separados por ", " e, se sobra, " e mais N" (`t("e mais {n}")`, que já existe). Projeto com `inferidos > 0` leva " (N deduzido)" ou " (N deduzidos)" (`contagem`). Saem as contagens de chamadas, de agentes e de tarefas.
   - legenda `<p className="bots-nota bots-legenda">`: "Deduzido: a ligação do bot com o agente foi deduzida, não declarada; o nome do projeto vem da pasta."
   - custo, na célula e no resumo: `<span className="bots-valor">{usd(nano)}</span>` e, se há custo e `semPreco > 0`, `<span className="bots-parcial">{t("parcial ({n} sem dado)", …)}</span>`.
   - resumo de tokens: `dd` com `aria-label={int(total)}`, com o inteiro e o curto em dois `span` (o CSS mostra um).
   - `thead`: `aria-sort` só na coluna que ordena; nas três, `<button type="button">` com o rótulo e `<span className="bots-seta" aria-hidden="true">` (▼, ▲ ou ↕). Primeiro clique numa coluna: descendente; de novo: ascendente.
4. `src/components/bots.css`:
   - `th` e `td` têm borda de 1 px pelo `globals.css`: zere. Abaixo de 900 px, o `tr[data-bot]` é uma grade `minmax(0,1fr) auto`, com o nome e a célula de custo na primeira linha (custo sem rótulo) e as outras células em `grid-column: 1 / -1`, com `border-top` de 1 px e o valor à direita. Nenhuma borda em `.bots-lista`, `table` e `tbody`.
   - Abaixo de 900 px o `thead` fica à vista só com os três botões em linha (44 px de altura); as outras colunas, `display: none`. Ponha essas regras dentro de `@media (max-width: 899px)`, para não vencerem as da tabela.
   - A partir de 900 px, larguras: bot 10%, onde 19%, como 18%, tokens 14%, custo 11%, sessões 8%, última 9% (modelos fica com o resto). Com outra divisão, o BA-1 passa de 3 linhas a 984 px.
   - `.bots-valor { white-space: nowrap }`; até 600 px, `dd` do resumo em 16px e cartão do resumo com 8px de lado.
5. `src/i18n/casca.json`: os textos de `tests/fixtures/idioma/bots.json` que nenhum outro JSON tem; saem "{n} inferido" e "{n} inferidos".

## Armadilhas
- `mil`, `mi`, `bi` já existem em `agentes-desenho.json`; "Busca", "Leitura", "Edição" e "Agente" em outros: não repita chave.
- `src/lib/bots-tela.ts` já está em `tests/fixtures/idioma/bots.arquivos`.
- Não mexa em `tests/`, `src/server` nem `src/app/api`.

## Context
Testes já no repositório. Novos: `tests/unit/bots-ajustes.spec.ts` (BA-U1 a U4) e `tests/e2e/bots-ajustes.spec.ts` (BA-1 a 4). Ajustados: `tests/e2e/bots-tela.spec.ts` (BTL-1, onde e como) e as fixtures `bots.json` e `bots.arquivos`. Os testes passaram contra um protótipo em 26/12.

## Goal
Cada linha se lê de uma vez, no computador e no celular, e o dono ordena por custo, sessões ou última vez.

## Mensagens esperadas na base (medidas em 26/12)
- BA-U1 a U3: `src/lib/bots-tela.ts não carrega`; BA-U4: `resumido is not a function`.
- BA-1 e BTL-1: o texto antigo ("… · 1 inferido"); BA-2 e BA-4: sem `aria-label` e sem `aria-sort`; BA-3: bordas.

## Rótulos
- inferido

## Bordas
- entrada: ferramenta MCP e ferramenta desconhecida (tests/unit/bots-ajustes.spec.ts, eval_1)
- legado: bot sem nada segue "sem dado" (tests/e2e/bots-tela.spec.ts, eval_2)
- colisao: duas ferramentas com o mesmo nome humano somam (tests/unit/bots-ajustes.spec.ts, eval_1)
- tempo: ordem por última vez nos dois sentidos (tests/e2e/bots-ajustes.spec.ts, eval_2)
- falha: o que falta fica no fim e sem custo não há nota de parcial (tests/unit/bots-ajustes.spec.ts, eval_1)
- real: n/a — o repositório é público e o teste usa resposta inventada; a tela é olhada com o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, os nomes, a ordem, o número curto e os textos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots-ajustes.spec.ts tests/unit/bots-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --testTimeout=60000 2>&1 | tail -40
}
# eval_2: a tela no navegador
eval_2() { cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bots-ajustes.spec.ts tests/e2e/bots-tela.spec.ts 2>&1 | tail -40; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "nomes das ferramentas, ordem das linhas, número curto e textos nos três idiomas (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "células curtas, 390 px, cartão e ordem pelo cabeçalho (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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
- supervisor: Bruno | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Nina | agentspec:python:code-reviewer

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
