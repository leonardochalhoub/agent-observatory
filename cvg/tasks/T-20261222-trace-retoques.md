---
id: T-20261222-trace-retoques
title: "O passo que falhou e a barra do celular, na página do trace"
titulo: "Trace: o passo que falhou"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/PassoPainel.tsx
  - src/components/trace-na-ordem.css
  - src/i18n/traces.json
  - tests/e2e/trace-acabamento.spec.ts
  - tests/e2e/trace-painel-io.spec.ts
  - tests/e2e/trace-na-ordem.spec.ts
  - tests/e2e/trace-casos-raros.spec.ts
  - tests/fixtures/idioma/traces.json
creates_paths: []
source_note: "F18a trace-retoques"
created: 2026-12-24T11:47:37Z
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
accepted_at: 2026-12-24T12:04:15Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/trace-acabamento.spec.ts
    - tests/e2e/trace-painel-io.spec.ts
    - tests/e2e/trace-na-ordem.spec.ts
    - tests/e2e/trace-casos-raros.spec.ts
signed_off: true
signed_off_by: supervisor:Lina
signed_off_at: 2026-12-24T11:51:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:15b926df8df4c116e3600654dbffc60ec98aeb6c2b26528accd4b25cf2681d51
accepted_tier: 1
accepted_attempt_id: d02acae5-cc96-4e4a-b1a8-2129a460c7d2
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:15b926df8df4c116e3600654dbffc60ec98aeb6c2b26528accd4b25cf2681d51
acceptance_record_digest: sha256:c360f0aca1af934c10918d82c5c366dcad4dfa092798acfc8a43f96270a7e40a
---
Papel: worker Davi | especialista-telas; leia a definição dela e atue como tal.

# O passo que falhou e a barra do celular, na página de um trace (folha 6, a última da tarefa 153)

## Pedido do dono
"eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output" (22/12).

Fonte: Task-Spec `SPEC_F65_TRACE_LITERAL.md` v5 (fora do repositório).
- **R-23.** No celular, a lista e o passo **DEVEM** ser duas telas, com "← Passos" para voltar, e a página inteira rola.
- **R-27.** A página **DEVE** ter o desenho da amostra que você viu em 24/12, peça por peça.
- **D3** · linha em branco não ocupa lugar enquanto o bloco está fechado, como na amostra. Em "Ver tudo", o texto aparece como foi escrito.
- **D11** · nenhum nome técnico no alto de um bloco ("tool", "tool_call"). O que outro agente, uma página ou uma skill escreveu continua em letra comum.

Visto na página de verdade, às 7h50 de 24/12: o passo que falhou diz "VOLTOU tool" em cinza, sem vermelho; a saída do comando sai em letra comum; ao lado de RECEBEU e RESPONDEU aparecem "tool" e "tool_call"; no celular, a lupa cai sozinha numa segunda linha quando há erros; "Mais detalhes" empurra as colunas para baixo e deixa 3 linhas em cada texto; a linha em branco gasta uma linha do bloco fechado; o código no meio da frase não tem fundo; e a linha escolhida da lista corta a frase com reticências.

## Behavior
- **B-1** — No passo de uma ferramenta que falhou, o rótulo do bloco da resposta é "✕ Falhou" (em maiúsculas pelo CSS, como os outros), na cor `color-mix(in srgb, var(--erro-t) 80%, var(--color-ink))`, e o bloco ganha uma faixa de 3 px à esquerda em `--erro` (`box-shadow: inset 3px 0 0`). Nos outros passos, "Voltou" e nenhuma faixa. [pedido: "que mostre de forma muito boa a entrada input e a saída output"] Prova: TAC-8.
- **B-2** — A saída de uma ferramenta sai em letra de código (mono 12,5/20), literal, no passo dela e no "Recebeu" da resposta seguinte do modelo. Exceção: o que volta de `chamou`, `skill`, `pesquisou` e `pagina` é texto escrito por alguém e fica como hoje, com negrito e título. JSON continua como JSON, e texto entre cercas como código. [pedido: "bem bonita e organizada"] Prova: TAC-8, TAC-9.
- **B-3** — Bloco com uma mensagem só não diz de quem ela é. Com mais de uma, cada mensagem diz, em palavras: "Resultado" (`tool`), "Instruções" (`system`), o nome da ferramenta (`tool_call`) e "Mensagem" (as outras). [pedido: "ver detalhes de forma fácil"] Prova: TAC-8, TAC-9, TP-1.
- **B-4** — "Ver tudo" e "Copiar" têm 24 px de altura e pelo menos 24 de largura, com 8 px entre os dois, e a área inteira recebe o clique. O alto do bloco continua com 20 px e nenhuma linha de texto se perde. No celular continuam com 44 px. [pedido: "sem muitos cliques"] Prova: TAC-10; TNO-2 e TCR-10 na conferência.
- **B-5** — Abaixo de 600 px, a barra dos passos tem duas linhas cheias: o título (ou o campo de busca), a seta e a lupa em cima; "Todos" e "Com erro N" embaixo, em metades de 44 px de altura. Abrir a busca não muda a altura da barra. "Mais detalhes" e "Baixar JSON" dividem uma linha em metades. Sem erro, a lupa fica na linha do título, à direita. [pedido: "bem bonita e organizada"] Prova: TAC-11.
- **B-6** — Os botões do fim do painel dizem "Argumentos · JSON · 112 caracteres", "Dados brutos · JSON · 2.356 caracteres" e "Contexto do Orca · 5.000 caracteres", sem parênteses seguidos. [pedido: "ver detalhes de forma fácil"] Prova: TNO-17, TCR-1.
- **B-7** — A partir de 900 px, "Mais detalhes" abre um cartão de 420 px por cima das colunas, encostado à direita, até 8 px abaixo do botão, com um dado por linha de 22 px (nome à esquerda, valor à direita, os dois na mesma altura; o valor longo quebra na coluna dele). Nada na página muda de lugar, o cartão não passa do fim das colunas e o Esc continua fechando. No celular ele continua acima da lista, inteiro, sem rolagem própria. [pedido: "sem muitos cliques"] Prova: TAC-12; TNO-4 e TC-1 a TC-5 na conferência.
- **B-8** — Com o bloco fechado, linha em branco de texto não ocupa lugar. Em "Ver tudo", o texto sai como foi escrito, e "Copiar" copia o texto como foi escrito. Letra de código e JSON não mudam. O código no meio da frase tem fundo de tinta a 9%, cantos de 4 px e `padding: 1px 4px`, sem mudar o alto da linha. [pedido: "bem bonita e organizada"] Prova: TAC-13.
- **B-9** — A partir de 900 px, a linha escolhida da lista mostra a frase em até duas linhas (50 px de alto com duas, 34 com uma); as outras continuam numa linha de 34 px. Nada muda na linha "O trabalho inteiro" nem no celular. [pedido: "bem bonita e organizada"] Prova: TAC-14.

## Onde mexer
1. `src/components/PassoPainel.tsx`
   - `formato(m, saidaEmCodigo)`: com `saidaEmCodigo` e `m.role === "tool"`, o que hoje sai como `texto` sai como `{ tipo: "codigo", lang: "", corpo }`, com o mesmo corpo de hoje.
   - Quem devolve código: `ferramentas.length > 0` e nenhuma com `frase.tipo` em `chamou`, `skill`, `pesquisou` ou `pagina`. No passo da ferramenta, a lista é `[passo]`. No "Recebeu" de uma resposta do modelo, são os `filhos` do passo anterior em `dados.passos`; sem passo anterior ou sem filhos, fica como hoje.
   - `DadosDoBloco`: sai `papeis`; entram `codigo?: boolean` e `falhou?: boolean`. O bloco com `falhou` ganha `data-falhou="true"`.
   - `Corpo` recebe `fechado` (`!aberto`). Com ele, o texto passa por `texto.trim().replace(/\n(?:[ \t\r]*\n)+/g, "\n")` antes do `Marcado`. Só para `tipo: "texto"`; `visto`, a contagem e "Copiar" não mudam.
   - Sai o `bloco-papel` do alto do bloco; o das mensagens, dentro da caixa, fica, com as palavras do B-3. Chamada sem nome diz `t("não registrado")`.
2. `src/components/trace-na-ordem.css`
   - `.tno-bloco[data-falhou="true"]` e o `.tno-rotulo` dele (B-1).
   - `.tno .tno-bloco-cab .tno-btn`: `min-width: 24px; height: 24px; margin: -2px 0`. A margem negativa mantém os 20 px do alto. Em `@media (max-width: 899px)`, `margin: 0`.
   - Depois de `.tno-caixa pre code`: `.tno-caixa :not(pre) > code:not(.tno-codigo) { padding: 1px 4px; border-radius: 4px; background: color-mix(in srgb, var(--color-ink) 9%, transparent); line-height: 1; }`.
   - Na regra base de `.tno-detalhes` sai `max-height: 40svh`; entram `.tno-detalhes .trace-par { flex-wrap: nowrap; align-items: baseline; min-height: 22px; }` e `.tno-detalhes dt { flex: none; }`.
   - Dentro do primeiro `@media (min-width: 900px)`: `.tno` ganha `position: relative`; `.tno-detalhes { position: absolute; z-index: 5; top: 34px; right: 0; box-sizing: border-box; width: 420px; max-height: calc(100% - 34px); padding: 12px 16px; box-shadow: 0 12px 32px light-dark(rgb(24 24 27 / .16), rgb(0 0 0 / .5)); font-size: 13px; line-height: 22px; }`; `.tno-detalhes dl { grid-template-columns: minmax(0, 1fr); }`; `.tno-detalhes dt { font-size: 13px; }`; e a linha escolhida (B-9): `.tno-passo[aria-selected="true"] { height: auto; min-height: 34px; }` e `.tno-passo[aria-selected="true"] .tno-frase { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; }`. No `@media (min-width: 900px) and (max-width: 1099px)`, `.tno-detalhes { padding-block: 8px; }`: a 984 × 662, com o título longo da tarefa e dois agentes chamados, os 12 px passam 3 px do que cabe. `TraceNaOrdem.tsx` não muda.
   - No fim do arquivo, `@media (max-width: 599px)`: `.tno-topo .tno-acoes` e `.tno-barra-passos .tno-trilho` com `flex: 1 1 100%`; os botões dos dois e `.tno-barra-passos .tno-busca` com `flex: 1 1 0`; `.tno-barra-passos .tno-trilho` com `order: 1`.
3. `src/i18n/traces.json`: "Argumentos (JSON)" vira "Argumentos · JSON" (`["Argumentos · JSON", "Arguments · JSON"]`); "Dados brutos (JSON)" vira "Dados brutos · JSON" (`["Datos en bruto · JSON", "Raw data · JSON"]`); entram "Mensagem" (`["Mensaje", "Message"]`) e "Instruções" (`["Instrucciones", "Instructions"]`). "Resultado" já existe em `desempenho.json`: não repita.

## Armadilhas
- A conta das linhas (`medir`) soma as alturas do alto e dos botões: mudar a altura do alto do bloco tira uma linha de texto a 1272 × 649.
- `.tno-caixa` vem depois do alto do bloco e é desenhada por cima do que passar dele: 2 px para baixo ainda cabem no vão de 3 px.
- `.tno-barra-passos .tno-busca { flex: 1 1 100% }` da regra de 899 px continua valendo entre 600 e 899.
- `next build` confere os tipos dos testes.

## Context
Testes desta folha: `tests/e2e/trace-acabamento.spec.ts` com TAC-8 a TAC-13 novos; `trace-painel-io` (TP-1), `trace-na-ordem` (TNO-17) e `trace-casos-raros` (TCR-1) fixavam os nomes técnicos e os parênteses, e mudaram; `tests/fixtures/idioma/traces.json` acompanha a tabela. Provados em 24/12 (`~/.local/state/obs-153/logs/prova-f6.txt`) sobre o `painel-v1` com a folha 5, com protótipo descartável, nunca commitado.

## Sem prova
- O dado real (traces 6981, 7076 e 3525) e o Chrome do Windows: o Professor confere na prévia depois do merge.

## Goal
Quem abre um passo vê na hora se ele falhou, lê a saída como saída, abre os detalhes sem perder o texto de vista e, no celular, acha a busca e o filtro sem espaço vazio.

## Mensagens esperadas na base
- eval_1: a tabela de textos (`ID-1`) para em "traces.json: Argumentos · JSON".
- eval_2: o TAC-8 para em "✕ Falhou" (hoje "Voltou"); o TAC-9 em `bloco-papel`; o TAC-10 na altura 24; o TAC-11 na linha da lupa; o TAC-12 em "nada sai do lugar"; o TAC-13 no texto do bloco fechado; o TAC-14 na altura 50.

## Rótulos
- novos: "✕ Falhou", "Resultado", "Mensagem", "Instruções", "Argumentos · JSON · {n} caracteres", "Dados brutos · JSON · {n} caracteres", "Contexto do Orca · {n} caracteres".
- saem: "tool", "tool_call", "system", "user" e "assistant" no painel; "Argumentos (JSON) ({n} caracteres)" e "Dados brutos (JSON) ({n} caracteres)".

## Bordas
- entrada: bloco com duas mensagens e chamada com nome; texto com linha em branco e com linha só de espaço (tests/e2e/trace-acabamento.spec.ts)
- legado: resultado sem ferramenta conhecida antes dele continua em letra comum (tests/e2e/trace-painel-io.spec.ts, TP-15)
- colisao: texto de outro agente entre saídas de comando fica em letra comum (tests/e2e/trace-acabamento.spec.ts)
- tempo: n/a — nenhuma conta de tempo
- falha: passo que falhou, nos dois temas e nos três idiomas (tests/e2e/trace-acabamento.spec.ts)
- real: n/a — conferência manual do Professor na prévia

## Success Criteria

```bash
# eval_1: tipos, as proibições de cor e a tabela de textos (sem tela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/linhas-do-bloco.spec.ts --maxWorkers=2
}
# eval_2: o passo que falhou, a letra de código, os botões, o cartão de detalhes, a linha escolhida e a barra do celular no navegador, com o build e a trava do e2e
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build >/dev/null 2>&1 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-acabamento.spec.ts --workers=3
}
```

Os casos dos outros três arquivos e as medidas antigas da página (TNO-2, TNO-M1, TNO-M2, TNO-M5, TCR-10) rodam na conferência final.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, proibições de cor e tabela de textos"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-6]
    terminal: false
    expected_duration_sec: 45
  - id: eval_2
    description: "o desenho da página do trace no navegador (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 100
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
