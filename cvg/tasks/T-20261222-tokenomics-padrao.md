---
id: T-20261222-tokenomics-padrao
title: "Tokenomics no padrão do site, com o beabá de como os tokens viraram horas e entregas"
titulo: "Tokenomics no padrão do site, com o beabá dos tokens"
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
  - src/components/tokenomics.css
  - src/app/tokenomics/page.tsx
  - src/i18n/tokenomics.json
  - src/components/tokenomics/camadas-grafico.tsx
  - tests/e2e/tokenomics-historia.spec.ts
  - tests/e2e/tokenomics-equipe.spec.ts
  - tests/e2e/tokenomics-acertos.spec.ts
creates_paths:
  - src/components/tokenomics/beaba.tsx
  - src/components/tokenomics/beaba.css
  - tests/unit/tokenomics-padrao.spec.ts
  - tests/e2e/tokenomics-padrao.spec.ts
  - tests/fixtures/idioma/tokenomics-beaba.arquivos
source_note: "F18a tokenomics-padrao"
created: 2026-12-26T00:12:16Z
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
accepted_at: 2026-12-26T02:00:08Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-padrao.spec.ts
    - tests/e2e/tokenomics-padrao.spec.ts
    - tests/fixtures/idioma/tokenomics-beaba.arquivos
signed_off: true
signed_off_by: supervisor:Nara
signed_off_at: 2026-12-26T00:15:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ffa3c7a09c87e38e79ef1324b68b331d23f4324822fcb4f7bbe7d995c1feb8fb
accepted_tier: 1
accepted_attempt_id: d6c172ae-d822-47e7-b2f8-10f486c950e2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ffa3c7a09c87e38e79ef1324b68b331d23f4324822fcb4f7bbe7d995c1feb8fb
acceptance_record_digest: sha256:ff97b511d8dceeb306866dee9f3411fd57a6ab08f1e860ff8fb33659b2b75915
---
Papel: worker Bia | especialista-telas; leia a definição dela e atue como tal.

# Tokenomics: padrão do site e o beabá dos tokens

## Pedido do dono
"Refazer no padrão do resto do site. Hoje foge do padrão e parece um relatório executivo na tela."; "o que significa entrarem tantos tokens, saírem tantos tokens e o cache de tokens. Mostrar o beabá de como aquele X de tokens virou tantas horas de execução e um produto no final."; "está marrom em vez do preto padrão do dark mode". Amostra aprovada pelo Designer (9,1): `~/.local/share/obs-shots/325/amostra-v2/` (amostra.html e fotos). Ajuste dele: "valor da barra visível também no foco por teclado".

## Behavior
- **B-1** — A aba usa o fundo, os cartões e a letra do resto do site nos dois temas. Em `src/components/tokenomics.css`, os `--tk-*` continuam declarados só sob `.tk` (e `#b2q`), como apelidos dos tokens globais: `--tk-paper: var(--color-canvas)`, `--tk-card: var(--color-subtle)`, `--tk-ink: var(--color-ink)`, `--tk-muted: var(--color-muted)`, `--tk-line: var(--color-border)`; `team`, `fact`, `me` e `fora` viram apelidos de `--serie-*` ou de outro token global, com contraste de 4,5:1 onde forem texto. Nenhuma cor `#...` e nenhuma Fraunces no arquivo. Texto 14 px, h1 20 px/600, h2 14 px/500 apagado. Cartões (`.card`, inclusive os de "Onde você entra") com fundo `--tk-card`, linha neutra de 1 px e `var(--radius-lg)`; o estimado continua tracejado e o medido cheio. A frase final da aba deixa de citar a Fraunces (três idiomas) [pedido: "Refazer no padrão do resto do site"]
- **B-2** — No gráfico no tempo de "O que entra e o que sai", a barra focada pelo teclado (ou sob o mouse) escreve o seu valor, o mesmo texto do `aria-label`, num elemento visível `data-testid="barra-valor"` dentro de `#camadas` [pedido: "valor da barra visível também no foco por teclado"]
- **B-3** — Logo depois de "Cada centavo tem dono" entra o beabá: `<Beaba />`, `<section id="beaba">`, filho direto de `.tk`. Três cartões `.card` (Entrada: o que o agente lê pela primeira vez, `total.nova`; Saída: o que escreve, `total.sai`; Cache: o que reaproveita e custa menos, com "gravados no cache" = `total.gravada` e "relidos do cache" = `total.relida`), depois a palavra "viraram" e dois cartões `.card`: "Horas de execução" e "Entregas". Cada número num `[data-num="entrada|saida|gravada|relida|horas|entregas"] b`. Uma frase simples por cartão; sem razão de tokens por entrega ou por tarefa. Em 390 px os cartões empilham [pedido: "Mostrar o beabá de como aquele X de tokens virou tantas horas de execução e um produto no final."]
- **B-4** — Os números são os dos filtros da página, não os do nível aberto no bloco de camadas. Tokens: `GET /api/tokenomics/camadas` com o mesmo `periodo` (e `from`/`to` no intervalo), `factory` quando há factory, e `camada` = `t<n>` com tarefa escolhida, senão `f<id>` com factory, senão `tudo`; usa só `total`, escrito com `int()`. Horas: `soma(c.dias, horasAgente)`; com tarefa escolhida, `c.um.horasAgente` (`c.dias` seria o período inteiro). Entregas: a mesma conta de `#b3 [data-num="feitas"]` [pedido: "como aquele X de tokens virou tantas horas de execução"]
- **B-5** — Horas em `horas()` de `format.ts` ("36,0 h"); os tokens nos mesmos inteiros do bloco de camadas [pedido: "tantas horas de execução e um produto no final"]
- **B-6** — Sem chamada no período, com a leitura falhando ou sem dia medido, o número é "sem dado", nunca zero [pedido: "o que significa entrarem tantos tokens"]
- **B-7** — Todo texto novo em `src/i18n/tokenomics.json` (ou reaproveitado de outra tabela, sem repetir chave) com espanhol e inglês [pedido: "Mostrar o beabá"]

## Onde mexer (arquivo e função)
- `src/components/tokenomics.css`: o bloco `.tk, #b2q` e os dois de tema escuro (os apelidos dispensam repetir por tema; `--tk-piso-*` continua por tema); as regras `font-family: var(--font-fraunces)` e `font-variation-settings`; `.tk`, `h1`, `h2`, `.card`, `.sugs .sug`, `.num`
- `src/components/tokenomics/beaba.tsx` e `beaba.css`: novos (só tokens)
- `src/app/tokenomics/page.tsx`: `<Beaba />` depois de `<Centavo />`; a frase final
- `src/components/tokenomics/camadas-grafico.tsx`: o valor visível no foco
- `src/i18n/tokenomics.json`
- Não mexer em `src/components/tokenomics/apresentacao.tsx` (o botão de hoje lê o valor computado dos `--tk-*` num `div.tk`, por isso eles precisam continuar definidos sob `.tk`), nem em `src/app/globals.css`, nem em preço ou conta de custo

## Context
Os testes já estão no repositório: `tests/unit/tokenomics-padrao.spec.ts`, `tests/e2e/tokenomics-padrao.spec.ts`, `tests/fixtures/idioma/tokenomics-beaba.arquivos`; e, já ajustados, `tokenomics-historia.spec.ts` (TH-1) e `tokenomics-equipe.spec.ts` (TE-1) com `beaba` na ordem das seções, e `tokenomics-acertos.spec.ts` (TA-2) com a letra do site no lugar do `opsz` da Fraunces. Não edite testes. A amostra também tem gráfico diário e tabela: não repita, a aba já mostra esses números em "O que entra e o que sai". Na amostra o "gravado no cache" aparece no cartão Entrada; aqui vale o Behavior (gravados e relidos no cartão Cache). Os `p` seguem o limite de 66 letras por linha (TH-12).

## Goal
A Tokenomics parece o resto do site nos dois temas e explica, com os números do período, como tokens viraram horas e entregas.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/tokenomics-padrao.spec.ts`: TPD-1 `expected [ '#F7F2E8', '#EFE7D8', …(25) ] to deeply equal []`; TPD-2 `paper: expected ... to match`; TPD-3 `not to contain 'Fraunces'`; TPD-4 `to match /<Centavo\b[^>]*\/>\s*<Beaba\b/`
- `tests/unit/idioma.spec.ts` ID-4: `ENOENT ... src/components/tokenomics/beaba.tsx`
- e2e: PAD-1 `Expected: "rgb(220, 220, 224)" Received: "rgb(247, 242, 232)"`; PAD-2 `Expected: 6 Received: -1`; PAD-3 a PAD-6 `#beaba ... element(s) not found`; PAD-7 `barra-valor ... element(s) not found`; TH-1 e TE-1 `toEqual` (falta `beaba`); TA-2 `Expected: "Geist, ..." Received: "Fraunces, ..."`
- Passam na base (guardas): TA-3, TH-2, TH-10, TH-12, TP-1, TP-5, CF-3, CF-6

## Bordas
- entrada: período sem chamada e tarefa sem registro de tempo mostram "sem dado" (PAD-5, eval_2)
- legado: o botão "Baixar apresentação" e o arquivo que ele baixa continuam com contraste nos dois temas (TP-1 e TP-5, eval_2)
- colisao: `data-num="horas"` existe em `#b3` e em `#beaba`: os seletores são sempre presos à seção; chave de texto não se repete entre tabelas (idioma.spec, eval_1)
- tempo: os números seguem o período, a factory e a tarefa da página e se atualizam como o resto (PAD-3 e PAD-4, eval_2)
- falha: `/api/tokenomics/camadas` com erro não quebra a página e mostra "sem dado" (PAD-5, eval_2)
- real: n/a — o supervisor abre a prévia real nos dois temas depois do merge e olha o screenshot

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/tokenomics-padrao.spec.ts && npm run typecheck && npx vitest run tests/unit/tokenomics-padrao.spec.ts tests/unit/tokenomics-historia.spec.ts tests/unit/tokenomics-equipe.spec.ts tests/unit/tokenomics-apresentacao.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40 )
}
# eval_2: tela (build fora da trava)
eval_2() { ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/tokenomics-padrao.spec.ts && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" || exit 1; npm run build 2>&1 | tail -40; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "${rc:-1}" -eq 0 ] || exit "$rc"; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-padrao.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts tests/e2e/tokenomics-acertos.spec.ts tests/e2e/tokenomics-camadas-fundo.spec.ts tests/e2e/tokenomics-apresentacao.spec.ts -g "PAD-|TH-(1|2|10|12) |TE-1 |TA-[23] |CF-(3|6) |TP-(1|5) " 2>&1 | tail -40 ); }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, tokens do site, beabá no lugar e três idiomas (typecheck e vitest)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-7]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "tema do site, números do beabá, valor da barra no foco e o que já existia (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 220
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
eval_1 && eval_2
```

## Papéis
- supervisor: Nara | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
