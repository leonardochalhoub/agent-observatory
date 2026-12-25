---
id: T-20261222-dashboard-tres-tempos-c2
title: "Dashboard: o tempo dos agentes em três números"
titulo: "Dashboard: tempo dos agentes em três números"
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
  - src/server/tokenomics.ts
  - src/server/dashboard.ts
  - src/server/metrics.ts
  - src/components/Dashboard.tsx
  - src/components/dashboard.css
  - src/i18n/principal.json
creates_paths:
  - src/lib/tempos.ts
  - src/components/TempoDosAgentes.tsx
source_note: "tarefa 312; SPEC_F100_DASHBOARD_TEMPOS.md v3 (25/12/2026); direção do Designer da terceira rodada (REVISAO_DESIGNER_F91_CARTOES.md)"
created: 2026-12-25T00:00:00Z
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
pontos: 3
tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-25T11:36:31Z
signed_off_sig: hmac-sha256-v3:705d1b9b:be1a449dbd3e61ead859976eafa00e6501e550cf2f5485a908fa224672dc6e4e
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T12:18:36Z
accepted_tier: 1
accepted_attempt_id: d66e3bbe-a85e-4b99-9add-6e8101a13d12
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:be1a449dbd3e61ead859976eafa00e6501e550cf2f5485a908fa224672dc6e4e
acceptance_record_digest: sha256:e6c18eb85668d4fa129b1c41348a90c2f5e322987e1a5bcb5765983a3805b537
---

## Success Criteria

```bash
# eval_2: telas do Dashboard. O build roda fora da trava; a trava só em volta do playwright.
# Arquivo novo primeiro, sozinho; os antigos só com -g (só o que a mudança altera). Orçamento de navegador: 2 min (novo) + 1 min (antigos).
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git diff --quiet -- next-env.d.ts || git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock timeout 150 npx playwright test tests/e2e/dashboard-tres-tempos.spec.ts 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock timeout 90 npx playwright test tests/e2e/pagina-inicial.spec.ts tests/e2e/idioma-principal.spec.ts tests/e2e/aviso-no-canto.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/tira-do-quadro.spec.ts tests/e2e/quadro-aberto.spec.ts -g "PI-4|PI-6|IP-2|AC-1|QT-7|CB-1|CB-2|TQ-6|QA-3" 2>&1 | tail -40
}
# eval_1: tipos, conta pura, conta no banco, consulta fixa, textos do idioma e as proibições de src. Até 2 min: typecheck 75 s + vitest 45 s.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 75 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 45 nice -n 10 npx vitest run tests/unit/dashboard-tres-tempos.spec.ts tests/unit/dashboard.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```



## Pedido do dono

- "Precisa ter cards para o que foi ltieralmente dos agentes, e o que foi o resto, e quero explicação desse resto. Custa caro usar os bots?" (chat do Professor, 24/12/2026 19:33; SPEC_F100 P1)
- "a resposta leva até 1 s" (SPEC_F100, A-1; medida na cópia do banco, ver "Medida do tempo")
- "Sim, quadro mais baixo" (dono, 25/12/2026, evento e4368: o quadro kanban pode ficar cerca de 56 px mais baixo com a faixa; SPEC_F100 v3, D4)
- "a página não pode rolar a 1272x649" (direção do Designer, 25/12/2026, terceira rodada)

## Context

- Hoje o Dashboard tem cinco cartões na linha (`src/components/Dashboard.tsx`, `Indicadores`). O cartão "Tempo dos agentes" soma a duração de cada agente (`tempo.ms`), e isso conta como trabalho o tempo em que a conversa só ficou aberta.
- A folha tira esse cartão e põe uma faixa de uma linha, em largura toda, abaixo dos quatro cartões que sobram. A faixa mostra as três partes do mesmo total.
- O total do título é `tempo.ms` (o mesmo número de hoje). As partes: agentes das factories (`trabalho`, menos os bots), conversas com bots ("Sem factory", `porFactory["sem-factory"]`) e o que sobra (só aberto).
- Protótipo aprovado: amostra da folha 293, guardada fora do repositório (só leitura). Ele passa em tudo menos na altura do quadro, que a v3 da spec muda. Serve de amostra de leiaute; o que vale é o que os testes medem.
- A base é `origin/painel-v1`. Esta folha nasce de `ab567e69`. O patch do protótipo aplica de três vias (`format.ts`, `metrics.ts` e `tokenomics.ts` divergiram; a conta do intervalo já tem a consulta única da base).

## Ciclo anterior

- causa: página rola 11 px a 984x662 em duas tentativas
- correcao: contrato passa a dizer o aperto de 984 a 1139 px que a amostra tem
- skill: factory-licoes

## Goal

Quem abre o Dashboard vê, numa faixa de uma linha abaixo dos cartões, quanto foi dos agentes, quanto foi conversa com bots (e o custo, no "?") e quanto foi só tempo aberto, somando o total. A 1272 × 649 a página não rola, e o quadro kanban pode perder até 56 px (fica com 285 px ou mais). Quem quer a explicação abre o "?".

## Behavior

- **B-1** — "Tempo dos agentes" é uma faixa de uma linha, 40 px, em largura toda, abaixo dos quatro cartões (vão de 8 px), com o total no título ("Tempo dos agentes · 120 h") e três partes com marcador, número, "h" e rótulo. [pedido: "Precisa ter cards para o que foi ltieralmente dos agentes, e o que foi o resto"] Prova: TD-1 (eval_2).
- **B-2** — As três partes somam o total do título, em horas inteiras: agentes e bots são arredondados; "tempo só aberto" é o total arredondado menos as duas. O título usa `horasDePessoa` (`src/components/format.ts`), não `curto`. Conta negativa, ou sem total: "sem dado", nunca número negativo. [pedido: "e o que foi o resto"] Prova: TD-U1 (eval_1); TD-1 (eval_2).
- **B-3** — "agentes trabalhando" são as horas de agente das factories declaradas, pela conta de intervalos da aba Tokenomics (pausa de até 10 min conta; comando de mais de 10 min conta; pergunta e espera de você ficam de fora), no período. Não é a soma da duração das execuções. [pedido: "ltieralmente dos agentes"] Prova: TD-U2 e TD-U3 (eval_1).
- **B-4** — "conversas com bots" são as horas de agente de "Sem factory" no período. O custo sai de `porFactory["sem-factory"].custo` do mesmo período, sem conta nova, e aparece na explicação do "?" ("Custa ≈ US$ X"). O rótulo diz "· custa". [pedido: "Custa caro usar os bots?"] Prova: TD-2 (eval_2); TD-U3 (eval_1).
- **B-5** — Custo de bots que não se calcula: o rótulo diz "· custo não calculado" e a explicação também; nunca vira zero. O modelo que falta sai no aviso do canto (`chavePreco`). [pedido: "Custa caro usar os bots?"] Prova: TD-2 (eval_2).
- **B-6** — Com uma factory escolhida no alto, agentes e tempo só aberto são os da factory. "conversas com bots" mostra "–" e o rótulo "· só no total", e a explicação diz que bots não são de uma factory. [pedido: "quero explicação desse resto."] Prova: TD-3 (eval_2).
- **B-7** — Resposta sem total, ou sem o campo novo (servidor antigo), mostra "sem dado" nas partes afetadas, sem erro; os cartões seguem. Sem execução no período, o total é "0 h" e as partes são zero de verdade. [pedido: "ltieralmente dos agentes"] Prova: TD-3 (eval_2); TD-U1 (eval_1).
- **B-8** — Cada número da faixa tem a fonte que a pessoa abre ("Ver a fonte", `Num`): agentes e bots têm a regra "Horas de agente" (campo `trabalho`); "tempo só aberto" tem a regra do tempo. [pedido: "quero explicação desse resto."] Prova: TD-3 (eval_2).
- **B-9** — A 1272 × 649 a página não rola, nem na vertical nem na horizontal. O quadro kanban fica com 285 px ou mais de altura com a faixa (289 medidos, folga de 4 px). Os quatro cartões seguem com 84 px de altura. [pedido: "Sim, quadro mais baixo"] Prova: TD-1 (eval_2); CB-1 (eval_2, com -g).
- **B-10** — Por largura: de 1140 px para cima, uma linha de 40 px com os rótulos. De 984 a 1139 px, uma linha baixa de 28 px com título e números; as palavras de cada parte saem da linha (ficam no leitor de tela e na dica "?"). A 984 × 662 a página não rola. Abaixo de 984 px as três partes empilham, uma por linha; a página pode rolar na vertical, não de lado. Para a página caber a 984 × 662, a mesma media query (`min-width: 984px` e `max-width: 1139px`) também aperta o resto: `.tempos` com 28 px e `padding: 2px 12px`; `.indicadores` com `margin-top: 8px`; `.indicador` com `min-height: 0` e `padding: 8px`; `.dashboard .quadro` com `margin-top: 0` (os 84 px dos cartões valem só de 1140 px para cima). Sem isso a página rola 11 px (673 medidos em duas tentativas). [pedido: "Precisa ter cards para o que foi ltieralmente dos agentes"] Prova: TD-4 (eval_2).
- **B-11** — Os textos novos existem em português, espanhol e inglês em `src/i18n/principal.json`. Nos dois idiomas testados, a faixa sai traduzida, com os números iguais, e o texto tem contraste de 4,5:1 ou mais (axe, `color-contrast`) nos dois temas. [pedido: "Precisa ter cards para o que foi ltieralmente dos agentes"] Prova: TD-6 (eval_2); `tests/unit/idioma-principal.spec.ts` e `tests/unit/idioma.spec.ts` (eval_1).
- **B-12** — `dashboard()` faz um número fixo de consultas, qualquer que seja o número de execuções; a conta de cada execução fica guardada entre as chamadas e só é refeita quando muda. A resposta de `/api/dashboard` leva até 1 s numa cópia do banco: essa medida é o critério A-1 e roda fora do eval (depende da carga), com o procedimento de "Medida do tempo". [pedido: "a resposta leva até 1 s"] Prova: TD-U4 (eval_1); medida em "Medida do tempo".
- **B-13** — Trocar de período ou de factory troca os três números e o total juntos, porque chegam na mesma resposta. [pedido: "e o que foi o resto"] Prova: TD-2 (eval_2).
- **B-14** — O botão "?" (24 px; área de toque de 44 px abaixo de 1200 px, como pseudo-elemento) abre a explicação por clique, Enter, Espaço ou passagem do mouse; Esc e clique fora fecham, e o foco volta ao botão. O popover tem 320 px, abre por baixo da faixa, por cima do quadro (não empurra a linha), e traz as quatro frases. [pedido: "quero explicação desse resto."] Prova: TD-5 (eval_2).
- **B-15** — Cada rótulo, título e número da faixa cabe numa linha, sem corte, a 1272 px (medido; ver "Medida de texto"). [pedido: "Precisa ter cards para o que foi ltieralmente dos agentes"] Prova: TD-1 (eval_2).
- **B-16** — A barra de 4 px, colada na base da faixa, tem três pedaços proporcionais às horas (40 : 10 : 70 no teste), com 3 px no mínimo. Só o marcador e a barra têm cor; o texto é `--color-ink`. [pedido: "Precisa ter cards para o que foi ltieralmente dos agentes"] Prova: TD-1 (eval_2).

## Formato

- Faixa: `section.tempos`, `data-testid="tempos-faixa"`, irmã de `section.indicadores` (não dentro dela), depois dela no `.dashboard`. Altura 40 px, padding 8 px 12 px, vão de 8 px acima. Só tokens (`--run-t`, `--color-muted`, `--color-ink`, `--color-border`, `--radius-md`).
- Título: `h2` com o total ("Tempo dos agentes · {total}") e botão `button.tempo-explica` com `aria-label` "Explicar os três tempos" (24 px).
- Partes: `div.tempo-bloco` com `data-testid` `tempo-agentes`, `tempo-bots` e `tempo-aberto`; cada uma tem `span.tempo-marca` (classe `agentes`, `bots` ou `aberto`), `span.tempo-numero`, `span.tempo-unidade` ("h") e `span.tempo-nome` (o rótulo).
- Barra: `div.tempo-barra` (4 px, na base), com três `span` (classes `agentes`, `bots`, `aberto`) em flex, proporcionais às horas, mínimo de 3 px.
- Explicação: `div[data-testid="tempo-explicacao"][role="note"]` com quatro `p`; só existe quando aberta; `position: absolute`, fora do fluxo.
- Abaixo de 1140 px, `.tempo-nome` sai da linha: fica com 1 px, fora da vista (`position: absolute` com `clip`), e continua no DOM para o leitor de tela; as frases também ficam na explicação. Abaixo de 984 px, as partes empilham.
- Cartões: `.indicadores` com quatro cartões na linha, na proporção de hoje para o custo (1,25 parte). Os ids dos cartões são `custo`, `tarefas`, `execucoes` e `aceite`; o cartão `tempo` sai.
- Medidas de texto e de altura são as do teste; o protótipo é só amostra.

## Textos (pt é o texto de tela; es e en são as propostas que entram em `src/i18n/principal.json`)

- "Tempo dos agentes" (já existe: es "Tiempo de los agentes", en "Agent time")
- "agentes trabalhando" → "agentes trabajando" / "agents working"
- "conversas com bots · custa" → "chats con bots · cuesta" / "bot conversations · costs"
- "conversas com bots · custo não calculado" → "chats con bots · costo sin calcular" / "bot conversations · cost not calculated"
- "conversas com bots · só no total" → "chats con bots · solo en el total" / "bot conversations · only in the total"
- "tempo só aberto · não custa" → "tiempo solo abierto · no cuesta" / "open time only · costs nothing"
- "Explicar os três tempos" (já existe: es "Explicar los tres tiempos", en "Explain the three times")
- "Agentes trabalhando: WORKERS e SUPERVISORES em tarefas das factories. Custa." → "Agentes trabajando: WORKERS y SUPERVISORES en tareas de las factories. Cuesta." / "Agents working: WORKERS and SUPERVISORES on factory tasks. Costs."
- "Conversas com os bots: você falando com os bots, fora das factories. Custa {usd}; o valor é o do FinOps no mesmo período. Pode incluir outros usos sem factory." → "Chats con los bots: tú hablando con los bots, fuera de las factories. Cuesta {usd}; el valor es el de FinOps en el mismo período. Puede incluir otros usos sin factory." / "Bot conversations: you talking to the bots, outside the factories. Costs {usd}; the value is FinOps' for the same period. It may include other uses without a factory."
- "Conversas com os bots: você falando com os bots, fora das factories. Custo não calculado. Pode incluir outros usos sem factory." → "Chats con los bots: tú hablando con los bots, fuera de las factories. Costo sin calcular. Puede incluir otros usos sin factory." / "Bot conversations: you talking to the bots, outside the factories. Cost not calculated. It may include other uses without a factory."
- "Conversas com os bots não são de uma factory: aparecem só no total." → "Los chats con los bots no son de una factory: aparecen solo en el total." / "Bot conversations are not from a factory: they only appear in the total."
- "Tempo só aberto: sessão aberta e parada, sem ninguém trabalhando. Não custa." → "Tiempo solo abierto: sesión abierta y parada, sin nadie trabajando. No cuesta." / "Open time only: session open and idle, nobody working. Costs nothing."
- "Os três somam o total do período." → "Los tres suman el total del período." / "The three add up to the period total."
- Regra "Horas de agente" (`FIELD_RULES.trabalho`, em `src/server/metrics.ts`; já existe em `tokenomics.json`).
- A tabela `tests/fixtures/idioma/principal.json` não muda: nenhuma chave dela sai.

## Medida de texto (uma linha, a 1272 px, nos três idiomas)

Não medida nesta rodada: a ferramenta `mede-texto` não rodou contra a faixa (precisa de servidor na porta 4400 e do protótipo compilado). A linha é conferida pelo TD-1 na própria página a 1272 px (sem corte, altura de linha ≤ 17 px). Medida de largura em pt, es e en fica pendente.

Medida com a mesma fonte do elemento (tamanho e peso de cada parte), na página da faixa, antes de cada assinatura: o título é 12/600, o número 20/700, o "h" 12/400 e o rótulo 12/400. A linha inteira (título, três blocos com marcador de 8 px e vão de 6 px, número, "h", rótulo; vãos de 24 px entre as partes; "?" de 24 px com vão de 16 px; padding de 12 px dos dois lados) precisa caber em `1272 − 48 = 1224` px.

- Medida: a ferramenta de medida de texto da casa (`mede-texto`, com a fonte do elemento). Os valores finais entram aqui quando forem medidos; o teste TD-1 confere a linha na página.
- Pior caso de linha inteira, a medir: pt, es e en; a regra é que nenhum dos três passe de 1224 px.

## Medida do tempo (B-12, fora do eval)

- Cópia do banco: pela API de backup do SQLite (`node:sqlite`, `backup()`), nunca `cp`, de uma cópia de dados inventados ou da cópia de 24/12 18:29 (nota local, sem dado real em commit).
- Servidor: `npm run build` e `OBS_DB=<cópia> PORT=<livre> npm run start` (sobe em `127.0.0.1`).
- Medida: `curl -m 30 -s -o /dev/null -w '%{time_total}\n' "http://127.0.0.1:<PORT>/api/dashboard?periodo=semana"`, 12 vezes (uma fria e onze aquecidas).
- Resultado com `medidas()` de `src/lib/medidas.ts` (com 12 casos: mediana, p90, p99, maior e quantos). Critério: mediana até 1 s. Se passar de 1 s, a folha não fecha como "cumprido"; o número vai no relatório, com a carga da máquina.

## Bordas

- entrada: factory sem execução no período mostra "0 h" e partes zero de verdade (tests/unit/dashboard-tres-tempos.spec.ts, TD-U3; tests/e2e/dashboard-tres-tempos.spec.ts, TD-3).
- legado: resposta do servidor sem o campo `trabalho`: agentes, bots e só aberto mostram "sem dado", e a página segue (tests/e2e/dashboard-tres-tempos.spec.ts, TD-3).
- colisao: factory escolhida no alto; "conversas com bots" mostra "–" e "só no total" (tests/e2e/dashboard-tres-tempos.spec.ts, TD-3).
- tempo: comando de 25 min conta 25; pergunta de 3 h conta zero (tests/unit/dashboard-tres-tempos.spec.ts, TD-U2).
- falha: total sem dado, ou agentes mais bots maior que o total: "sem dado", nunca zero nem negativo (tests/unit/dashboard-tres-tempos.spec.ts, TD-U1; tests/e2e/dashboard-tres-tempos.spec.ts, TD-3).
- real: n/a — os testes usam dados inventados (fa-loja, sem-factory); o número com a cópia real entra só na medida de B-12, fora do eval.

## Rótulos

- Tempo dos agentes
- conversas com bots
- tempo só aberto
- Explicar os três tempos

Nota: "agentes trabalhando" também aparece na página Tokenomics (`tests/e2e/tokenomics-24h.spec.ts`), que esta folha não muda; por isso não é rótulo desta folha.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a conta pura (tresTempos), a conta no banco (trabalhoDeAgente, dashboard), a consulta fixa, os textos do idioma e as proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-7, B-11, B-12]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a faixa em uma linha a 1272 (40 px), a página sem rolagem e o quadro com 285 px ou mais, a soma, o custo dos bots no ?, o período, a fonte, a faixa de 1140, 984 e 390, o popover, os três idiomas com contraste, e os antigos que medem a altura ou citam os rótulos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-13, B-14, B-15, B-16]
    terminal: true
    expected_duration_sec: 300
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
eval_2
eval_1
```

## Do-Not-Touch

- `src/components/Quadro.tsx`
- `src/components/quadro.css`
- `src/server/quadro.ts`
- `src/server/factories.ts`
- `src/components/format.ts`
- `tests/e2e/dashboard-cena.ts`
- `tests/e2e/app.ts`
- `tests/e2e/idioma-tela.ts`
- `tests/fixtures/idioma/principal.json`
- `tests/fixtures/expected.json`

## Anti-Patterns

- Trocar o total da faixa por `curto` (120 h 24 min), que não soma com as partes.
- Somar a duração das execuções como "agentes trabalhando".
- Afrouxar o teste de altura do quadro para passar, sem a conta escrita no comentário.
- Mostrar zero onde falta dado: "sem dado" é a resposta.
- Medir o tempo da rota e chamar de cumprido sem a cópia do banco.

## Open Questions

- Esforço: a folha tem 8 caminhos fora de tests/ (6 tocados e 2 criados) e passa do limite de L (5) e do de S (2); a ferramenta da Factory só aceita XS ou S. Decisão do dono: aceitar a folha única com essa exceção, ou quebrar em duas (servidor: `tokenomics.ts`, `dashboard.ts`, `metrics.ts`, `tempos.ts`; tela: `Dashboard.tsx`, `dashboard.css`, `TempoDosAgentes.tsx`, `principal.json`).
- B-12: o tempo de 1 s na cópia não é eval (depende da carga). Se o dono quiser o critério como eval, precisa de uma tabela derivada ou de um cache por `meta.last_ingest` (decisão de produto, não desta folha).
- Os textos es e en são propostas: o Designer revisa se pedir.
- QA-3 (celular, `quadro-aberto.spec.ts`): com a faixa empilhada, depois de recolher a seta pode sair da vista sem rolagem. O teste passa a rolar até a seta antes de conferir (ela fica alcançável). Mudança de teste, não de produto: o dono decide se a seta deve voltar à vista sozinha.
- QT-7 (`quadro-tela.spec.ts`): o topo das colunas sobe de 240 para 288 px (240 + 48 da faixa e do vão). É conta, não afrouxamento; o comentário do teste tem a soma.
- IP-2 (es, `idioma-principal.spec.ts`): o teste já estava vermelho na base desde 24/12 (a tabela diz "{pct}% frente a {rotulo}", o teste dizia "sobre"). Esta folha alinha o teste à tabela. A frase é texto de produto: o dono confirma.

## Papéis
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Tiago | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha.

## Observability Hooks

(none)
