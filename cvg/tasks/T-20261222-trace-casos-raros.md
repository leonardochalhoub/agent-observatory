---
id: T-20261222-trace-casos-raros
title: "Casos raros do trace, trace muito grande e o pedido de verdade"
titulo: "Trace: casos raros e o pedido de verdade"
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
  - src/components/TraceNaOrdem.tsx
  - src/components/PassoPainel.tsx
  - src/components/trace-na-ordem.css
  - src/i18n/traces.json
  - src/server/trace-passos.ts
  - src/server/spans.ts
creates_paths:
  - src/lib/janela-da-lista.ts
  - tests/unit/janela-da-lista.spec.ts
  - tests/unit/trace-passos-pedido.spec.ts
  - tests/e2e/trace-casos-raros.spec.ts
source_note: "F18a trace-casos-raros"
created: 2026-12-24T08:55:03Z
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
accepted_at: 2026-12-24T09:31:47Z
evidence_refs: []

tests:
  paths:
    - tests/unit/janela-da-lista.spec.ts
    - tests/unit/trace-passos-pedido.spec.ts
    - tests/e2e/trace-casos-raros.spec.ts
signed_off: true
signed_off_by: supervisor:Lina
signed_off_at: 2026-12-24T09:03:11Z
signed_off_sig: hmac-sha256-v3:705d1b9b:552a717829e28fd88b29f7dd28026da39cd61e5145ef367a7ee295d9bd61fd51
accepted_tier: 1
accepted_attempt_id: 481d635a-764b-4d5e-9514-1dc62c2316fe
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:552a717829e28fd88b29f7dd28026da39cd61e5145ef367a7ee295d9bd61fd51
acceptance_record_digest: sha256:4e59655b076406fe10cf19670c43398951283584d633b7d0b31c520916f6e6f2
---
Papel: worker Iara | especialista-telas; leia a definição dela e atue como tal.

# Trace: casos raros, trace muito grande e o pedido de verdade (folha 3 da tarefa 153)

## Pedido do dono
"essa parte dos traces e suas informações não está legal, boa. antes estava melhor, e eu te pedi para melhorar aquilo" (23/12). "eu quero que você trunque tudo que é possível das entradas e saídas, e deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu. Se o usuário quiser saber mais, tem botões para olhar tudo. Do jeito que está está muito denso e difícil de encontrar o que se quer. esse monte de texto etc etc etc pode ser exportado como json file" (22/12). "eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output" (22/12). "eu quero a parte de traces e spans como uma aba, filtrável, útil", com "a Entrada literal Clara, e o output, de todas as atividades de todos os agentes" (21/12).

Fonte: `SPEC_F65_TRACE_LITERAL.md` v2 (fora do repositório), R-19 a R-22 e R-25, A-10, A-11 (sem o tempo da rota, já medido), A-13 e anexo F. Mais três desvios vistos na prévia (R-10, A-1, R-20). R-26 e R-27 são da folha 4. Base: `painel-v1` 709ae15c.

## Behavior
- **B-1** — Agente sem resposta diz "Sem resposta registrada."; o contexto fica no botão fechado, nunca no lugar da resposta. Em andamento diz "em andamento" e o segundo bloco é "Última resposta". Sem passos diz que ainda não fez nenhum. [pedido: "a literal entrada e a saída que 'alguém' recebeu"] Já funciona: guarda TCR-1.
- **B-2** — Falha do trace, dos passos ou do `/io` tem a frase e "Tentar de novo", sem perder a lista. [pedido: "eu não consigo ver detalhes dos Spans"] Já funciona: guarda TCR-2.
- **B-3** — Falha ao ler o contexto no trabalho inteiro (botão "Contexto do Orca") diz "Não foi possível ler o contexto." com "Tentar de novo". Hoje diz "não registrado", ou mostra só a parte que veio. [pedido: "eu não consigo ver detalhes dos Spans"] Prova: TCR-8.
- **B-4** — Com 5.310 passos a primeira tela sai em até 1 s com no máximo 400 linhas, e a busca acha o passo 5.000. [pedido: "Do jeito que está está muito denso e difícil de encontrar o que se quer"] Já funciona: guarda TCR-3.
- **B-5** — As 400 linhas valem sempre: depois de "Ir ao próximo erro", de `?span=` e de "Mostrar mais passos". O passo escolhido fica desenhado e à vista; "Mostrar passos anteriores" e "Mostrar mais passos" levam ao resto. [pedido: "filtrável, útil"] Prova: TCR-4, TCR-5, TCR-7 e JL-1 a JL-4.
- **B-6** — No trace grande, setas passam da borda do trecho desenhado, End vai ao último passo e Home a "O trabalho inteiro" com o passo 1 à vista. [pedido: "filtrável, útil"] Prova: TCR-6.
- **B-7** — O filtro diz "Com erro N", com o número de erros do cabeçalho. [pedido: "filtrável, útil"] Prova: TCR-9.
- **B-8** — A 1272 × 649, com o botão do contexto, cada texto do trabalho inteiro tem 5 linhas inteiras, há 10 linhas de passo à vista, a página não rola e o botão fica dentro do painel. A 984 × 662 continuam 4 e 4. [pedido: "deixe em fácil visualização a literal entrada e a saída"] Prova: TCR-10, TNO-2 e TNO-3.
- **B-9** — "Este agente ainda não fez nenhum passo." fica dentro da caixa da lista. [pedido: "antes estava melhor"] Prova: TCR-11.
- **B-10** — "Recebeu a tarefa" é o pedido de verdade. Preâmbulo do Orca: `recebeu` é o texto depois de "=== TASK ===" (vazio: null), e o preâmbulo vai para `contexto`. No Codex, AGENTS.md, `<environment_context>` e `<user_instructions>` vão para `contexto` e vale a mensagem seguinte. Vale também para o passo do veredito (`/io` de `j<id>` e o JSON). Pedido de gente que só cita essas marcas fica inteiro. [pedido: "a literal entrada e a saída que 'alguém' recebeu"] Prova: TPP-1 a TPP-8.
- **B-11** — O texto automático está inteiro no botão do contexto (`/io` do item responde) e no `/json` (cada item de `contexto` com `texto`, `cortado` e `fonte`). [pedido: "Se o usuário quiser saber mais, tem botões para olhar tudo"] Prova: TPP-1, TPP-2, TPP-4 e TPP-5.

## Onde mexer (arquivo e função)
1. `src/lib/janela-da-lista.ts` (novo, pura): `janelaDaLista({ total, inicio, alvo, tamanho }: { total: number; inicio: number; alvo: number | null; tamanho: number }): number`, o índice da primeira linha desenhada. `total <= tamanho`: 0. `inicio` preso em `[0, total - tamanho]`. Alvo nulo ou já dentro da janela: fica. Fora: `alvo - floor(tamanho / 2)`, preso nos mesmos limites.
2. `src/components/TraceNaOrdem.tsx`: troca `limite` (só cresce) pela janela `itens.slice(inicio, inicio + PAGINA)`. Recalcule `inicio` quando a escolha muda (clique, seta, próximo erro, `?span=`), não a cada desenho, senão "Mostrar mais passos" volta para o escolhido. Teclado: andar e Home/End sobre `itens` inteiro, e focar a opção depois de desenhada. Rótulo do filtro: `{t("Com erro")} {int(erros)}`, sem chave nova. Frase de lista vazia: dentro da caixa `lista-passos` (atenção ao axe: filho de listbox que não é option).
3. `src/components/PassoPainel.tsx`, `ContextoRemoto`: qualquer pedido que falhe mostra `role="alert"` e "Tentar de novo"; nada de parcial.
4. `src/components/trace-na-ordem.css`: faltam 32 px para B-8. A conta de `linhas-do-bloco.ts` está certa e não muda: o que sobra é o cromo (título 30, dois cabeçalhos de bloco 30, respiros 10, fileira do contexto 30 + 8). Medido e verde em TNO-2, TNO-3 e TCR-10 com: `.tno-bloco { padding: 8px 12px }`, `.tno-bloco-cab { height: 18px }`, `.tno-bloco-cab .tno-btn { height: 18px; border: 0; padding: 0 }` (o mesmo jeito para "Ver tudo" e "Copiar", D8). No celular os 44 px continuam (TNO-M5).
5. `src/server/trace-passos.ts`, em `le`: separar o texto automático antes de escolher `pedido`. Reuse `injected` de `./label` (só para `run.source === "codex"`; mensagem cortada no banco vale pelo começo, sem o fecho: TPP-6). Preâmbulo: começa como o `PREAMBLE` de `derive.ts` (as duas aberturas) e tem "=== TASK ===". O `nome` do item de contexto não pode ser um papel (`user`, `assistant`, `tool`, `tool_call`, `thinking`): o painel filtra as mensagens do `/io` por ele. `passosCompletos` põe `texto`, `cortado` e `fonte` em cada contexto; `/passos` continua só com `id`, `nome`, `caracteres` (TPS-1).
6. `src/server/spans.ts`, `spanIo`: o id do item de contexto tirado de uma mensagem responde só com o texto automático (hoje `e<id>` só aceita evento `context`), e o `j<id>` recebe o pedido sem ele.
7. `src/i18n/traces.json`: "Mostrar passos anteriores" e "Não foi possível ler o contexto." (es e en como em `tests/fixtures/idioma/traces.json`).

## Armadilhas
- A faixa do caminho "vazia" na prévia é só o carregamento: `/api/caminho` demora e a faixa já reserva os 36 px; depois traz 4 passos. Medido na prévia (só medidas e contagens); não muda a altura. Não mexa em `Caminho.tsx`.
- `next build` confere os tipos dos testes: sem `janela-da-lista.ts`, o build falha.
- TNO-2 e TNO-3 mudaram só na cena (agora com contexto). Sem contexto e com os 32 px ganhos, o bloco passaria a 6 linhas.
- A folha 4 mexe no mesmo CSS e nos mesmos blocos: esta vai primeiro.
- O botão de "Com erro" nos testes antigos casa por trecho ("Com erro" acha "Com erro 1"): não precisam mudar (TNO-8 conferido).
- O `/io` de um passo de modelo ainda pode trazer a mensagem inteira com o preâmbulo em "Recebeu": R-25 fala só de "Recebeu a tarefa" e do veredito.

## Context
Testes desta folha, em `~/.local/state/obs-153/trace-casos-raros/`: `e2e/trace-casos-raros.spec.ts` (TCR-1 a 11), `e2e/trace-na-ordem.spec.ts` (substitui o da base: TNO-2 e TNO-3), `unit/janela-da-lista.spec.ts`, `unit/trace-passos-pedido.spec.ts`, `fixtures/idioma/traces.json` (substitui o da base: 2 chaves). Copie para `tests/`. Dados inventados.

## Sem prova
- O tempo da rota `/passos` (A-11, já medido). Tema escuro de B-8 sem o botão. Dados reais (conferência manual na prévia, por papel, só contagens).

## Goal
Quem abre um trace fora do comum (sem resposta, rodando, vazio, com falha ou enorme) vê a frase certa, chega a qualquer passo sem a página pesar, e lê em "Recebeu a tarefa" o pedido de verdade.

## Mensagens esperadas na base
- eval_1: `tsc` para em `TS2307: Cannot find module '../../src/lib/janela-da-lista'`. Vitest à parte: a suíte `janela-da-lista` não carrega; TPP-1 a TPP-7 vermelhas (o preâmbulo ou a marca chega como `recebeu`), TPP-8 verde; `idioma.spec` falha em "traces.json: Mostrar passos anteriores". `trace-passos*` e `trace-json` verdes.
- eval_2 (e2e, sem o teste unitário novo, senão o build não passa): TCR-1 a 3 verdes (guardas). TCR-4: 5001 linhas. TCR-5 e TCR-6: passo não desenhado. TCR-7: 601 linhas. TCR-8: sem a frase. TCR-9: não há "Com erro 2". TCR-10: 88 px (4 linhas) em vez de 110. TCR-11: frase abaixo da caixa. TNO-2 e TNO-3: 4 linhas em vez de 5.

## Bordas
- entrada: 5.310 passos; pedido que só cita "=== TASK ===" ou `<environment_context>`; preâmbulo sem tarefa (tests/unit/trace-passos-pedido.spec.ts)
- legado: mensagem do Codex cortada no banco, sem o fecho da marca (tests/unit/trace-passos-pedido.spec.ts)
- colisao: a janela da lista e o passo escolhido: "Mostrar mais passos" não volta ao escolhido, e a escolha fora do trecho o traz (tests/e2e/trace-casos-raros.spec.ts)
- tempo: primeira tela do trace grande em até 1 s, a melhor de três (tests/e2e/trace-casos-raros.spec.ts)
- falha: trace, passos, `/io` e contexto com erro, e tentar de novo recupera (tests/e2e/trace-casos-raros.spec.ts)
- real: n/a — conferência manual do supervisor na prévia, por papel, só contagens

## Success Criteria

```bash
# eval_1: tipos, a janela da lista, o pedido de verdade, os testes da folha 1 e o idioma (sem tela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/trace-passos-pedido.spec.ts && test -f tests/unit/janela-da-lista.spec.ts && npm run typecheck && timeout 150 nice -n 10 npx vitest run tests/unit/janela-da-lista.spec.ts tests/unit/trace-passos-pedido.spec.ts tests/unit/trace-passos.spec.ts tests/unit/trace-passos-frases.spec.ts tests/unit/trace-json.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
# eval_2: os casos raros na tela e as linhas de texto com o botão do contexto
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/e2e/trace-casos-raros.spec.ts || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build >/dev/null 2>&1 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-casos-raros.spec.ts tests/e2e/trace-na-ordem.spec.ts -g "TCR-|TNO-(2|3):" --workers=3
}
```

Na conferência final: os demais arquivos de trace (`trace-na-ordem` inteiro, medidas, `trace-painel-io`, `trace-cabecalho`, `trace-barra-filtros`, `ate-o-span`).

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, janela da lista, pedido de verdade e idioma"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-10, B-11]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "casos raros, trace grande, filtro, linhas de texto e lista vazia na tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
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
  required_tools: [git, bash, node]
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
```

## Papéis
- supervisor: Lina | agentspec:architect:genai-architect
- worker: Iara | especialista-telas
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
