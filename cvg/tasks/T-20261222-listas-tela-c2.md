---
id: T-20261222-listas-tela-c2
title: "Cada indicador do Dashboard abre a lista por trás do número"
titulo: "Cartões abrem a lista"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-pagina-inicial, T-20261222-idioma-principal]
supersedes: (none)

touches_paths:
  - src/components/Dashboard.tsx
  - src/components/TempoDosAgentes.tsx
  - src/components/Provenance.tsx
  - src/components/dashboard.css
  - src/lib/idioma.ts
  - src/server/metrics.ts
creates_paths:
  - src/app/lista/[tipo]/page.tsx
  - src/components/Lista.tsx
  - src/components/lista.css
  - src/i18n/lista.json
source_note: "F18a listas-tela"
created: 2026-12-26T01:25:11Z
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
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Iara
signed_off_at: 2026-12-26T02:55:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dc00bfb5c5d9395ddb48cefe679dd5e92141b5fde7a8385b60c7c4d43188aa32
---
Papel: worker Otto | especialista-telas;

# Cada cartão e cada parte com lista abre a lista com o mesmo número (folha B, listas-tela)

## Pedido do dono
"Sim, como está" (tarefa 243, evento e4759), sobre a amostra aprovada e esta nota dela: "cada cartão e cada parte com lista abre a lista com o mesmo número, o mesmo período e a mesma factory. Ver a fonte continua em todo número. O tempo só aberto não tem lista."

## Behavior
- **B-1** — Cada cartão com lista (Equivalente em API → `/lista/custo`; Agentes → `/lista/agentes`; Tarefas concluídas → `/lista/tarefas`; Aceitas na 1ª tentativa → `/lista/aceite`) tem o número como link para a lista. O número do link é o do cartão, com o mesmo período e a mesma factory [pedido: "cada cartão e cada parte com lista abre a lista"]
- **B-2** — As partes da faixa "Tempo dos agentes" com lista abrem a lista: "agentes trabalhando" → `/lista/horas?parte=agentes`; "fora das factories" → `/lista/horas?parte=bots`, só sem factory escolhida e com número. "tempo só aberto" não tem link, mostra a nota "sem lista com este número ainda" e mantém o "Ver a fonte" (`duracao`) [pedido: "cada parte com lista abre a lista"]
- **B-3** — Todo número de cartão e de parte tem o botão "Ver a fonte" como irmão do link, nunca dentro dele. O botão abre a janela de procedência que já existe (`Provenance`) e não navega [amostra aprovada: "\"Ver a fonte\" continua em cada número."]. Tarefas e Aceitas também têm o botão: a janela mostra a regra da amostra e uma nota de origem, sem registros de chamada (P-1 decidido pela coordenação) [pedido: "Ver a fonte continua em todo número"]
- **B-4** — O endereço da lista leva o período e a factory: `/lista/<tipo>?periodo=…&factory=…` (intervalo leva `de` e `ate`). "← Voltar ao Dashboard" volta ao Dashboard com o mesmo período e a mesma factory [pedido: "o mesmo período e a mesma factory"]
- **B-5** — O rodapé "Total: …" é o `total` que `/api/lista` devolve (folha A), e bate com o número do cartão de origem: sessões e custo, tarefas, aceitas de etapas, horas. Nenhuma conta nova na tela [pedido: "abre a lista com o mesmo número"]
- **B-6** — O cabeçalho da lista tem o título, o "Ver a fonte" do número de origem e a linha "Esta lista abriu de: {cartão} = {valor}", com período e factory [pedido: "abre a lista com o mesmo número"]
- **B-7** — Os textos novos estão nos três idiomas (`src/i18n/lista.json`), com links e título no idioma escolhido, nos dois temas e no celular: a 390 px a página não rola para o lado e os alvos têm 44 px [pedido: "Sim, como está"]
- **B-8** — Tudo funciona só com o teclado: o link do número e o "Ver a fonte" recebem foco com anel visível, e Enter abre [pedido: "Sim, como está"]
- **B-9** — Não entra na tela o banner "Proposta" nem a nota "O que muda" da amostra [pedido: "Sim, como está"]
- **B-10** — A variação dos cartões e o "?" da faixa ficam como estão [pedido: "Sim, como está"]
- **B-11** — Falta de dado aparece como falta: lista que não carrega mostra "Tentar de novo", nunca "Total: 0"; cartão sem número segue com a barra no lugar [pedido: "Sim, como está"]

## Onde mexer

Tabela de peças (10 arquivos fora de `tests/`, dentro do limite de 12: `src/server/metrics.ts` entrou com P-1; o arquivo de idioma é de `tests/`):

| Peça | Arquivo | O que faz |
|---|---|---|
| Rota | `src/app/lista/[tipo]/page.tsx` (novo) | `"use client"`; lê `tipo` (`useParams`) e `parte` (`useSearchParams`); monta `<Lista>`. Sem aba nova na barra |
| Lista | `src/components/Lista.tsx` (novo) | busca `/api/lista` com `useBusca` (período e factory do endereço); cabeçalho (voltar, título, "Ver a fonte"), linha de origem, tabela por tipo, rodapé `data-testid="total-lista"`; erro com `Estado` e "Tentar de novo" |
| CSS da lista | `src/components/lista.css` (novo) | o CSS da amostra da lista, abaixo |
| Textos | `src/i18n/lista.json` (novo) | pt → [es, en] das chaves usadas da amostra (tabela abaixo) |
| Tradução | `src/lib/idioma.ts` | soma `lista.json` em `TEXTOS` (um import e um espalhamento) |
| Cartões | `src/components/Dashboard.tsx` | `Cartao` recebe `href` e `fonte`: o número vira `<a class="abre">` quando há lista; "Ver a fonte" como `<button data-testid="ver-fonte">` na linha de baixo. Tarefas usa `fonteDe(p, "tarefas", factory)` e Aceitas usa `fonteDe(p, "aceite", factory)` |
| Partes | `src/components/TempoDosAgentes.tsx` | `Parte` recebe `href`: número vira `<a class="abre">`; "Ver a fonte" em cada parte, irmão do link; "tempo só aberto" sem link, com a nota |
| Fonte (servidor) | `src/server/metrics.ts` | `FIELD_RULES` ganha `tarefas` ("Cartões da coluna Concluída com término no período") e `aceite` ("Primeira tentativa de cada folha no período, aceita ou não"). `NOTA_DA_LISTA` tem a nota de cada um. `sources()` devolve, para esses dois campos, só a regra, a nota e `items: []`. Já escrito no disco (sem commit); as chaves abaixo precisam existir em `lista.json` para o `traduz` e para o teste de idioma de `FIELD_RULES` |
| Fonte | `src/components/Provenance.tsx` | exporta `VerAFonte({ src, id })`: botão `data-testid="ver-fonte"` com texto "Ver a fonte" e `title={t("Fonte")}` (como o `Num`), que chama o `open` do contexto (mesmo `Actions`, mesmo `Provenance`). Não muda `Num` |
| CSS dos cartões | `src/components/dashboard.css` | só as regras de link e botão abaixo; cores pelos tokens do produto |
| Idioma (teste) | `tests/fixtures/idioma/lista.arquivos` (novo) | lista `src/components/Lista.tsx` e `src/app/lista/[tipo]/page.tsx`, para o `idioma.spec` procurar texto solto neles |

Quem calcula: `/api/lista` (folha A, `src/server/lista.ts`). A tela não soma nada. A fonte de cada número é a que já existe em `fonteDe` (`usd`, `agents`, `trabalho`, `duracao`). Contrato de testid (o `listas.spec.ts` depende dele): `ver-fonte` (botão, com `data-fonte="<id>"`); na lista, a raiz `lista`, o título em `h1`, a volta `lista-voltar`, a linha de origem `lista-origem`, a linha de período e factory `lista-sub` (com "semana" ou o intervalo, e "Todas as factories" ou o nome), o rodapé `total-lista`, e o vazio de tipo ou parte inválida `lista-inexistente`.

Endereço e rotas: `/lista/custo`, `/lista/agentes`, `/lista/tarefas`, `/lista/aceite`, `/lista/horas` (com `parte=agentes|bots`). A palavra "lista" não está na tabela de `src/lib/endereco.ts` (folha de idioma), então não é traduzida nem colide.

Textos de `src/i18n/lista.json` (pt → [es, en]; das chaves da amostra, sem o banner nem a nota):
- "Esta lista abriu de: {card} = {valor}" → ["Esta lista se abrió desde: {card} = {valor}", "This list was opened from: {card} = {valor}"] (da amostra, `T.pt`/`T.es`/`T.en`, chave `origem`)
- "← Voltar ao Dashboard" → ["← Volver al Dashboard", "← Back to Dashboard"]
- "sem lista com este número ainda" → ["todavía sin lista con este número", "no list with this number yet"]
- "Total: {n} sessões · {usd}" → ["Total: {n} sesiones · {usd}", "Total: {n} sessions · {usd}"]
- "Total: {n} tarefas" → ["Total: {n} tareas", "Total: {n} tasks"]
- "Total: {a} de {t} aceitas" → ["Total: {a} de {t} aceptadas", "Total: {a} of {t} accepted"]
- "Total: {h} h" → ["Total: {h} h", "Total: {h} h"]
- "Equivalente em API", "Tarefas concluídas", "Aceitas na 1ª tentativa", "Agentes", "Tempo dos agentes": já existem em `principal.json`; não repetir
- títulos das listas, colunas (Agente, Factory, Data, Custo, Tarefa, Terminada em, Folha, Aceita na 1ª tentativa, Horas de agente), "Sim", "Não" e "Sem factory": pegar da amostra (`T.pt`, `T.es`, `T.en`); conferir antes de gravar se a chave já existe em outra tabela (`principal.json` tem "Sem factory"), e não repetir
- "Tentar de novo", "Esta lista não existe.": já existem ou entram como chave nova com as três línguas
- regra de Tarefas (`FIELD_RULES.tarefas`) → ["Tarjetas de la columna Completadas con fin en el período", "Cards in the Done column finished in the period"]
- regra de Aceitas (`FIELD_RULES.aceite`) → ["Primer intento de cada hoja en el período, aceptada o no", "First attempt of each sheet in the period, accepted or not"]
- nota de Tarefas (`NOTA_DA_LISTA.tarefas`) → ["Vienen de las tareas del Orca y del registro de la factory (factory/runs.jsonl). Las filas están en la lista; no hay registro de llamada para este número.", "They come from the Orca tasks and the factory log (factory/runs.jsonl). The rows are in the list; there is no call record for this number."]
- nota de Aceitas (`NOTA_DA_LISTA.aceite`) → ["Vienen del registro de la factory (factory/runs.jsonl), una fila por hoja. Las filas están en la lista; no hay registro de llamada para este número.", "They come from the factory log (factory/runs.jsonl), one row per sheet. The rows are in the list; there is no call record for this number."]

CSS que vale da amostra (tokens do produto: `--run-t` no lugar de `--serie`; `--serie-custo` no lugar de `--color-warn` para bots; `--color-border` no lugar de `--trilho`; sem `--pilula-borda`):

```css
/* cartões: o link cobre o cartão (position no pai); o botão "Ver a fonte" fica por cima dele */
.indicador { position: relative; }
.indicador:has(a.abre:hover) { border-color: var(--color-strong); }
a.abre { color: var(--color-ink); text-decoration: none; }
a.abre::after { content: ""; position: absolute; inset: 0; border-radius: var(--radius-md); }
.fonte { position: relative; z-index: 1; min-height: 24px; padding: 0 8px; font-size: 12px; line-height: 16px; }
.tempo-bloco .fonte { margin-left: auto; }
.nota-sem-lista { font-size: 11px; color: var(--color-muted); }
/* lista: cabeçalho com a volta, o número de origem e o total (o mesmo do cartão) */
.lista-cab { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 8px; }
.lista-cab .voltar { text-decoration: none; min-height: 32px; display: inline-flex; align-items: center; }
.lista-sub { font-size: 12px; line-height: 16px; color: var(--color-muted); }
.lista-cab .fonte { margin-left: auto; }
.rolagem { margin-top: 10px; max-height: calc(100vh - 230px); min-height: 120px; overflow: auto; background: var(--color-subtle); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
th, td { padding: 7px 10px; text-align: left; white-space: nowrap; border-bottom: 1px solid var(--color-border); font-size: 13px; }
th { position: sticky; top: 0; background: var(--color-subtle); font-size: 12px; font-weight: 500; color: var(--color-muted); }
tfoot td { font-weight: 600; color: var(--color-ink); border-bottom: 0; }
.total { margin-top: 8px; font-size: 13px; font-weight: 600; color: var(--color-ink); }
.vazio { padding: 16px; color: var(--color-muted); }
@media (max-width: 900px) {
  .lista-cab .fonte, .fonte, .lista-cab .voltar { min-height: 44px; }
  .fonte { font-size: 13px; }
}
```

Não entram: `.banner`, `.nota`, `.fonte-caixa` (a janela de fonte é a `Provenance` que já existe), `.pers`, `.idioma*`, `.tema`, `.dashboard`/`.lista` com margem própria (usar a margem da página atual).

Tamanhos da faixa e dos cartões: não mudam. `.indicador-numero` e `.tempo-numero` ficam com a mesma altura; o link não cria linha nova.

## Armadilhas
- Na janela `Provenance`, para os campos `tarefas` e `aceite` (sem registros), não mostre "Não registrado pela fonte": fica a regra e a nota. Para os outros campos nada muda.
- `src/server/metrics.ts`: o que está descrito na tabela ainda não existe no código; quem escreve é o laço.
- Hidratação: o servidor não sabe a factory do navegador; a lista e o link leem o endereço no cliente, sem texto diferente entre servidor e cliente.
- O link cobre o cartão inteiro (`::after`); o botão "Ver a fonte" tem `z-index: 1` e não pode ser filho do `<a>` (um botão dentro de link é inválido e o clique cai no link).
- `src` sem `innerHTML` e sem cor fixa: usar só os tokens.
- A faixa "Tempo dos agentes" tem 40 px de altura a 1272 px (TD-1 mede). Os três botões "Ver a fonte" novos não podem fazer a faixa passar disso; se passarem, o ajuste é de CSS da faixa, não do teste.
- Os testes antigos que clicavam o número para abrir a fonte já foram ajustados no disco: `pagina-inicial.spec.ts` (PI-2), `idioma-principal.spec.ts` (IP-6), `dashboard-tres-tempos.spec.ts` (TD-3). Os números da home deixam de ser `button.num`; `numeros-sem-sublinhado.spec.ts` não olha a home (telas.ts), então não muda.
- Enquanto o número não chega, o cartão não é link (esqueleto, como hoje). O link aparece quando o número aparece.
- Não editar `tests/unit/lista-dados*.spec.ts` nem `src/server/lista.ts` (folha A). `src/server/metrics.ts` é desta folha, só nos campos `tarefas` e `aceite`.
- A janela `Provenance` mostra "Não registrado pela fonte" quando `items` está vazio (ver `Provenance.tsx`). Para Tarefas e Aceitas isso aparece embaixo da nota, o que contradiz "as linhas estão na lista". A coordenação precisa dizer se a janela esconde essa linha quando há nota (isso muda a janela para todos os números).
- `next-env.d.ts` não vai no commit.

## Context
Base `painel-v1`. Dados da lista vêm de `/api/lista` (folha A): `{ linhas, total }`. Contas do cartão em `src/server/dashboard.ts`. Período e factory no endereço; o Dashboard já tem `enderecoDaFactory` e `Periodo`.

## Ciclo anterior

- causa: o executor pôs o Ver a fonte dentro do número, a faixa passou da largura e a tentativa seguinte estourou o tempo
- correcao: parte do código guardado que passa os 13 casos novos e corrige só os três defeitos: botão na linha de baixo, sem rolagem de lado em 1272 e 390, e a faixa sem o botão cobrindo o '?'
- skill: factory

## Goal
Cada número com lista abre a lista com o mesmo número, o mesmo período e a mesma factory, e cada número tem a sua fonte.

## Rótulos
- Equivalente em API
- Tarefas concluídas
- Aceitas na 1ª tentativa
- Tempo dos agentes
- agentes trabalhando
- tempo só aberto
- Ver a fonte

Textos novos (não mudam o português de tela existente): "Voltar ao Dashboard", "Esta lista abriu de", "sem lista com este número ainda", "Total: …".

## Bordas
- entrada: `tipo` fora de custo|agentes|tarefas|aceite|horas, ou `horas` sem `parte` válida, mostra "Esta lista não existe." e o link de volta; não chama `/api/lista` com lixo (LT-6) (eval_2)
- legado: endereço sem `periodo` nem `factory` abre com Semana e "Todas as factories", como o Dashboard (LT-7) (eval_2)
- colisao: Equivalente em API e Agentes usam as mesmas linhas de sessão; cada lista tem o total do seu cartão (LT-2) (eval_2)
- tempo: o cartão sem número não é link; quando o número chega, o link aparece no mesmo lugar (LT-8) (eval_2)
- falha: `/api/lista` com erro mostra "Tentar de novo"; nenhum "Total: 0" (LT-11) (eval_2)
- real: com dados inventados em dois períodos e com cada factory do `/api/dashboard`, total da lista = número do cartão em todos os tipos (LT-2) (eval_2)

## Decisões (fechadas pela coordenação)
- P-1: "Ver a fonte" também em Tarefas e Aceitas, com a regra da amostra (`regras.tarefas`, `regras.aceite`), e a nota de origem, sem registros de chamada: campos `tarefas` e `aceite` em `FIELD_RULES`.
- P-2: "tempo só aberto" mantém o "Ver a fonte" (`duracao`), sem link.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/idioma-cobertura.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts
}
# eval_2: a tela (e2e). O build fica fora do lock; só o playwright usa o lock.
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -20; rc=${PIPESTATUS[0]}; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi
  flock /tmp/agent-observatory-e2e.lock npx playwright test -g "LT-|PI-2|TD-1|TD-3|TD-4|IP-6|CB-1|CB-6|AC-1|TQ-6" tests/e2e/listas.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/dashboard-tres-tempos.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/aviso-no-canto.spec.ts tests/e2e/tira-do-quadro.spec.ts
}
```

Eval_2 com `-g` só nos casos que medem o que muda (meta: 3 min de navegador). Nos arquivos de guarda: `CB-1` e `CB-6` (quadro-cabe: altura da página e título do quadro com a faixa de indicadores), `AC-1` (aviso no canto, sem tocar indicador), `TQ-6` (tira-do-quadro: a página não rola, mesma cena). Na home: `PI-2`, `TD-1`, `TD-3`, `TD-4`, `IP-6`. Todo o `listas.spec.ts` entra, por ser novo. O caso mais pesado é `LT-2`.

Casos `-g` do `tests/e2e/listas.spec.ts`:
`LT-1` cartões com link e período/factory; `LT-2` rodapé = número do cartão, por tipo, período e factory (colisao, real); `LT-3` partes da faixa e "–" de bots sem link; `LT-4` "Ver a fonte" é irmão do link em todo número; `LT-5` cabeçalho: voltar, título, origem; `LT-6` tipo ou parte inválida; `LT-7` endereço legado; `LT-8` sem número, sem link (tempo); `LT-9` Tarefas e Aceitas: "Ver a fonte" com a regra e a nota de origem; `LT-10` textos nos três idiomas e sem "Proposta"; `LT-11` falha com "Tentar de novo"; `LT-12` celular 390 px; `LT-13` teclado.

Testes antigos ajustados no disco (sem commit): `tests/e2e/pagina-inicial.spec.ts` (PI-2), `tests/e2e/idioma-principal.spec.ts` (IP-6), `tests/e2e/dashboard-tres-tempos.spec.ts` (TD-3). Os outros arquivos que `conferencia.py` lista citam rótulos ou visitam a home sem clicar o número dela (grep). Eles medem o layout da home e entram na eval_2 só com os casos de `-g` acima. Não foram rodados (sem build nem tela nesta folha).

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, tabela de idioma e varredura de src (static)"
    runnable: bash
    check_type: deterministic
    verifies: [B-7]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "cartões e partes abrem a lista com o mesmo total; Ver a fonte fora do link; cabeçalho; idioma; falha"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 45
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
- supervisor: Iara | agentspec:architect:genai-architect
- worker: Otto | especialista-telas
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
