---
id: T-20261222-bots-detalhe
title: "Aba Bots, parte 4: a gaveta de um bot"
titulo: "Aba Bots: detalhe do bot"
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
  - src/lib/bots-tela.ts
  - src/i18n/casca.json
creates_paths:
  - src/components/BotGaveta.tsx
  - tests/e2e/bots-detalhe.spec.ts
source_note: "F18a bots-detalhe"
created: 2026-12-26T11:13:48Z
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
accepted_at: 2026-12-26T11:46:56Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/bots-detalhe.spec.ts
signed_off: true
signed_off_by: supervisor:Bruno
signed_off_at: 2026-12-26T11:21:19Z
signed_off_sig: hmac-sha256-v3:705d1b9b:75b977de937c3cd1db861c09817e299232fa7f88a04267615d7c68c7dcf0b415
accepted_tier: 1
accepted_attempt_id: 2def2312-e294-45fd-931b-b090d34468c8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:75b977de937c3cd1db861c09817e299232fa7f88a04267615d7c68c7dcf0b415
acceptance_record_digest: sha256:6309f47f376e1051b3ea54f1687639fbdb1fb1927e1635e0f684a0a322aa1c96
---
Papel: worker Caio | especialista-telas; leia a definição dele e atue como tal.

# Aba Bots, parte 4: a gaveta de um bot

## Pedido do dono
"aba 'Bots' com tudo: quais usamos, onde, como, tokens, custos, modelos." Falta o detalhe de um bot: clicar no nome abre uma gaveta. Só o que `/api/bots` já traz: sem rota, banco, preço ou texto de conversa; `src/server` e `src/app/api` não mudam. "Últimas sessões" e barras gerais por modelo ou factory ficam fora.

## Behavior
- **B-1** — O nome do bot é um botão; abre um `<dialog>` à direita com 560 px (tela inteira a 390), sem rolar de lado; Esc e o botão "Fechar" fecham e o foco volta ao nome [pedido: "quais usamos"]
- **B-2** — No alto, quatro números: sessões, tokens, custo ≈ e última vez; o que falta é "sem dado", nunca zero [pedido: "tokens, custos"]
- **B-3** — "Por modelo": tokens, custo, % do custo do bot e barra neutra de 6 px; modelo sem preço não tem % nem barra [pedido: "custos, modelos"]
- **B-4** — "Onde": todos os projetos com a contagem de agentes e os deduzidos marcados; "Como": todas as ferramentas em nome humano, somadas, com contagem e barra sobre a maior [pedido: "onde, como"]
- **B-5** — "Tarefas" agrupadas por situação, com a contagem e link para `/tarefas/<numero>`; bloco vazio diz "sem dado" [pedido: "aba 'Bots' com tudo"]

## Onde mexer (arquivo e função)
1. `src/lib/bots-tela.ts`: `somaFerramentas(lista)` devolve todas as linhas `{ nome, chamadas }` por nome humano, da maior para a menor (empate pelo nome); `tresFerramentas` passa a usá-la.
2. `src/components/BotGaveta.tsx` (novo): `BotGaveta({ linha, aoFechar })`. Mesmo desenho da gaveta da história (`HistoriaNaGaveta` em `Agile.tsx`, que é privada: não a exporte nem mexa nela): `<dialog className="bots-gaveta">` com `showModal()` ao montar e `onClose={aoFechar}`; o navegador devolve o foco.
   - `header` com `h2` (nome, ligado por `aria-labelledby`) e `<button className="bots-fecha" aria-label={t("Fechar")}>`.
   - `dl` com `div[data-numero="sessoes|tokens|custo|ultima"]` (`dt`, `dd`). Sessões é "sem dado" quando sessões e chamadas são zero; tokens é a soma das cinco categorias de `proprio.tokens` (`int`); custo `usd(nanoUsd, semPreco)`; última `dataCurta`.
   - `section[data-bloco="modelos|onde|como|tarefas"]` com `h3` ("Por modelo", "Onde", "Como", "Tarefas") e `ul > li`. A % é o custo do modelo sobre a soma dos custos que existem; acima de zero e abaixo de 0,5% é `t("menos de 1%")`. Barra: `<span className="bots-barra" aria-hidden="true"><i style={{ width }} /></span>`.
   - Onde: `contagem(o.inferidos, "{n} deduzido", "{n} deduzidos")` quando `inferidos > 0`.
   - Tarefas: um `div[data-estado="<estado>"]` por situação, `h4` = `t(estadoDaTarefa(estado).texto)` e a contagem; link "número · título".
3. `src/components/Bots.tsx`: estado com o nome do bot aberto; o `th` vira `<button type="button" className="bots-nome">`; a gaveta recebe a linha dos dados atuais.
4. `src/components/bots.css`: `.bots-gaveta` `position: fixed; inset: 0 0 0 auto; margin: 0; width: min(560px, 100vw); height: 100dvh; max-width: none; max-height: none; overflow-x: hidden`, fundo `var(--color-canvas)`; barra de 6 px com `var(--color-muted)` sobre `var(--color-border)`; sem cor fixa.
5. `src/i18n/casca.json`: só "menos de 1%" (os outros textos já existem: não repita chave).

## Armadilhas
- `dialog` tem `max-width` e `max-height` do navegador: zere, senão a 390 px não enche a tela.
- `src/components/BotGaveta.tsx` já está em `tests/fixtures/idioma/bots.arquivos`.
- Não mexa em `tests/`.

## Context
Testes já no repositório: `tests/e2e/bots-detalhe.spec.ts` (BD-1 e BD-2, novo) e as fixtures `bots.json` e `bots.arquivos`. Em 26/12, contra um protótipo, os 11 e2e de `/bots` e 21 testes de unidade passaram.

## Goal
O dono clica num bot e vê quanto ele gastou, com que modelos, onde, como e em quais tarefas.

## Mensagens esperadas na base
- BD-1 e BD-2: o clique em `th button` estoura o tempo (o nome ainda não é botão). `idioma.spec` acusa `BotGaveta.tsx` ausente. Os e2e novos não foram rodados na base por causa do prazo.

## Bordas
- entrada: modelo sem preço, ferramentas de mesmo nome humano (tests/e2e/bots-detalhe.spec.ts, eval_2)
- legado: a tabela, o cartão e a ordem seguem iguais (tests/e2e/bots-ajustes.spec.ts, eval_2)
- colisao: Grep e Glob somam em "Busca" (tests/e2e/bots-detalhe.spec.ts, eval_2)
- tempo: última vez nula diz "sem dado" (tests/e2e/bots-detalhe.spec.ts, eval_2)
- falha: bot sem nada mostra "sem dado" nos quatro números e blocos (tests/e2e/bots-detalhe.spec.ts, eval_2)
- real: n/a — o repositório é público e o teste usa resposta inventada; a tela é olhada com o banco real na prévia depois da entrega

## Success Criteria

```bash
# eval_1: tipos, textos, varreduras e as funções puras
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/bots-ajustes.spec.ts tests/unit/bots-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --testTimeout=60000 2>&1 | tail -40
}
# eval_2: a tela no navegador
eval_2() { cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/bots-detalhe.spec.ts tests/e2e/bots-ajustes.spec.ts tests/e2e/bots-tela.spec.ts 2>&1 | tail -40; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, textos nos três idiomas e varreduras, com os testes antigos de ferramentas e ordem"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "a gaveta do bot a 1248 e 390 px, e a tabela como estava (e2e)"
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
