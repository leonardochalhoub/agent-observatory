---
id: T-20261222-tokenomics-base
title: "Contas puras da aba Tokenomics, com a configuração pública e os testes de unidade"
titulo: "Base da aba Tokenomics"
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
  - tests/unit/tokenomics.spec.ts
creates_paths:
  - src/lib/tokenomics.ts
  - config/tokenomics.json
source_note: "F18a tokenomics-base"
created: 2026-12-24T15:22:24Z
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
accepted_at: 2026-12-24T15:32:22Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics.spec.ts
signed_off: true
signed_off_by: supervisor:Valentina
signed_off_at: 2026-12-24T15:23:53Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c9777a406c0ac7798917cb03fb81b2073d9450a84d127ccafbf5c5a983d6895f
accepted_tier: 1
accepted_attempt_id: c166a25d-84fe-4621-ad32-08736c13821b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c9777a406c0ac7798917cb03fb81b2073d9450a84d127ccafbf5c5a983d6895f
acceptance_record_digest: sha256:166bbba3ed74333a83bff3b831d969166e2b23b4aaeb5a99b881300b7bd48ac3
---
Papel: worker Davi | especialista-dados-ts; leia a definição dela e atue como tal.
Modelo de partida: Sonnet 5.6 `low`. A folha cria um módulo inteiro com mais de 15 casos; a lição 071 manda não começar em Haiku.

# Base da aba Tokenomics: contas puras e configuração pública

## Pedido do dono
"vamos criar nova aba, Tokenomics [...] Nesta aba quero um storytelling, com filtros também, e gráficos, comparando o nosso tokenomics, nível de autonomia, quantidade de horas em paralelo versus horas de um dia" (P1, 23/12 15:35). "Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x), calculado comparando eu sozinho (1 engenheiro AI-Native) com a Dark Factory versus o estimado para uma equipe de N pessoas e papéis" (P3, 23/12 15:35). "Sim, pode construir" (P8, 24/12 11:25).

O pedido inteiro, nas palavras dele: "vamos criar nova aba, Tokenomics [...] Nesta aba quero um storytelling, com filtros também, e gráficos, comparando o nosso tokenomics, nível de autonomia, quantidade de horas em paralelo versus horas de um dia, dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas e kanban para cada período, ou factory, ou tarefa" e "Quero comparar a eficiência de uma factory x seu concorrente Humano e sugestões da própria factory para os pontos para uma pessoa ou mais fazerem seus HITL" (P1 e P2, 23/12).

## Context
- Fonte única: a amostra, `tests/fixtures/tokenomics-amostra.html` (cópia de `~/.local/state/obs-240/amostra/modelo.html`, só com os marcadores `/*DADOS*/` e `/*FOTOS*/`). O que a amostra faz vale sobre qualquer texto deste contrato: se o texto abaixo e a amostra divergirem, vale a amostra. As linhas da conta são o `<script>` até a primeira linha que mexe na tela (`$("f-p").innerHTML`): `calc`, `soma`, `mediana`, `faixa`, `cena`, `fraco`, `gente`, `custo`, `escala`, `sugestoes`, `periodo`.
- O teste roda essa parte da amostra em `node:vm`, com stubs mínimos de DOM, e compara com `src/lib/tokenomics.ts` usando o mesmo dado inventado (`tests/unit/tokenomics.spec.ts`, paridade PAR-0 a PAR-4). Nenhum dado real entra no teste.
- Correções do relatório da etapa 1 (já na amostra): horas 46,0 / 58,8 / 66,0 (D3); encargos 1,44 / 1,71 / 1,90; time de 20 constrói 12, e a amostra usa 12; ponta baixa do prazo e do custo junta menos trabalho e 6 horas úteis por dia (D5).
- Esta folha é só a conta e a configuração. Não tem tela, servidor, rota, i18n nem fotos.
- Configuração pública: `config/tokenomics.json` é igual a `tests/fixtures/tokenomics-config.json` (TK-12), com as chaves `times`, `cambio`, `fontes` e `fotos` (três fotos CC0, cada uma com autor, licença e página no Wikimedia Commons). Nenhum dado de tarefa, dia ou mensagem vai para lá.

## Goal
O módulo `src/lib/tokenomics.ts` recebe os dados e os filtros e devolve, sem efeito colateral, as contas da aba: horas de pessoa em faixa, horas do dono em faixa, Engenheiro N vezes, prazo e custo do time, nível de autonomia, sugestões de onde o dono entra, e as frases de aviso para filtro que a conta não permite. Nenhuma conta mostra número inventado ou zero no lugar de dado faltando.

## Behavior
- **B-1** — Horas de pessoa do recorte: `H[i]`, por cenário baixo, provável e alto, é a soma das `pessoa` das tarefas da conta que têm estimativa provável (`base` filtrada). Sem estimativa, `null`. `est` guarda as que têm estimativa; `base` é a conta [pedido: "dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas"]
- **B-2** — Tarefa concluída de manutenção da Factory, ou sem factory, fica em `manut` com o motivo de `foraDe` e não entra em `base`. Se a factory escolhida é de manutenção (`soManut`), `base` é `manut` (a amostra faz isso) [pedido: "Quero comparar a eficiência de uma factory x seu concorrente Humano"]
- **B-3** — Horas do dono: `dono[i]` é a soma por dia de `dono.porDia` dentro do recorte, em faixa; sem dia, `null` [pedido: "quantidade de horas em paralelo versus horas de um dia"]
- **B-4** — `N[i] = H[i] / dono[2 - i]`, só quando `vale` (recorte "tudo junto": sem factory e sem tarefa). Hora de agente não entra [pedido: "Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x)"]
- **B-5** — Prazo em dias úteis: `prazo[i] = H[i] / (constroem × horasUteisDia[u])`, com u = 2, 1, 0 (ponta baixa com mais horas por dia). `uteis(a, b)` conta dias úteis entre duas datas [pedido: "estimado para uma equipe de N pessoas e papéis"]
- **B-6** — Custo do time: `folha[i] = soma(quantos × salario[i])`; `custo[i] = folha[i] × encargos[i] / 21 × prazo[i]`; falta de salário, `null` [pedido: "estimado para uma equipe de N pessoas e papéis"]
- **B-7** — Nível de cada tarefa (`nivel`): o campo `nivel` se houver, senão 5 sem parada, 4 com uma ou duas, 3 com três ou mais. `nivelF` é o maior nível em que ficam pelo menos 8 de cada 10 das tarefas da conta `nvs` [pedido: "nível de autonomia"]
- **B-8** — Sugestões: `sugestoes(c, dados)` devolve as que a amostra devolve, com os mesmos títulos, frases, "pede" e "em jogo", na mesma ordem, com as tarefas de origem [pedido: "sugestões da própria factory para os pontos para uma pessoa ou mais fazerem seus HITL"]
- **B-9** — Filtros `{ de, ate, f, t, time }` mudam o recorte como na amostra: `periodo("tudo" | "7" | "3")` põe `de`/`ate`; `t` é "n|factory" de uma tarefa; `time` é o índice na lista de times ordenada por pessoas [pedido: "com filtros também"]
- **B-10** — `avisos(c)` devolve as frases de filtro que a conta não permite. Cada frase tem de estar no texto da amostra, palavra por palavra: "um dia só" (recorte de menos de 7 dias com `vale`: frase de "poucos dias"), "uma factory" (`vale` falso: frase de "tudo junto"), "uma tarefa que não terminou" e "sem estimativa" [pedido: "kanban para cada período, ou factory, ou tarefa"]
- **B-11** — `custoFactory(c, cambio)` é a conta de dólar da amostra (`custo(c)`: `tot`, `lig`, `fb`); `concentracao10(c)` e `entrega(c)` são as contas de `fraco` e `gente`, com o número que a amostra mostra. Os textos e o HTML ficam de fora [pedido: "dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar"]

## Onde mexer (arquivo e função)
1. `src/lib/tokenomics.ts` (novo). Exporta:
   - tipos: `Situacao`, `Fora`, `Cenario`, `Pessoa`, `Tarefa`, `Factory`, `DiaFactory`, `DonoDia`, `ContasJson`, `Papel`, `Time`, `Fonte`, `TokenomicsConfig`, `Filtro = { de, ate, f, t, time }`, `Conta`, `Sugestao = { t, pq, l, pede, jogo }`;
   - `calc(dados, cfg, filtro): Conta`. A saída tem as chaves da amostra `calc()`, sem nenhuma a mais: `um, sem, lista, feitas, unid, manut, base, soManut, dias, dono, est, H, corridos, ini, fim, nvs, nivelF, vale, N, tm, prazo, custo, alav`;
   - `sugestoes(c, dados)`, `avisos(c)`, `custoFactory(c, cambio)`, `concentracao10(c)`, `entrega(c)`, `periodo(v, janela)`;
   - auxiliares de `dia`, `uteis`, `soma`, `mediana`, `faixa(valores) → {min, max} | null`, `foraDe(t, factories)`, `produto(t, factories)`, `nivel(t)`, `nivelDaFactory(niveis)`, `prazo(H, time)`, `folha(time)`, `custoTime(prazo, folha, time)`.
   - Sem DOM, sem `fetch`, sem `fs`. A data entra por `filtro` e por `dados.janela`.
   - Os textos ficam como constantes em português, copiados da amostra. Tradução para `src/i18n` é da folha de tela.
2. `config/tokenomics.json` (novo): mesmo conteúdo de `tests/fixtures/tokenomics-config.json`, com a chave `fotos`.
3. `tests/unit/tokenomics.spec.ts` (novo): paridade com a amostra (PAR-0 a PAR-4, por recorte e tarefa) e casos de borda (TK-1 a TK-12). O teste de paridade com a amostra contra ela mesma tem de passar; é a prova de que o teste está certo.

## Bordas
- entrada: `dia(null)` e `dia("")` dão `null`; `uteis("2026-12-19", "2026-12-20")` (sábado e domingo) dá 0; `uteis("2026-12-21", "2026-12-25")` (segunda a sexta) dá 5; uma tarefa sem `pessoa`, com `pessoa` de provável `null`, e com `pessoa` com alto `null`, cada uma fora de B-1 sem erro. (tests/unit/tokenomics.spec.ts, TK-1)
- legado: `contas.json` sem `cambio`, sem `terceira` e sem `fontes` não quebra `calc`; `dono.porDia` ausente vira faixa `null`, nunca zero. (tests/unit/tokenomics.spec.ts, TK-2)
- colisao: tarefa com `fora` explícito e factory de produto no mesmo registro: o campo `fora` manda (regra de `foraDe`). Factory de manutenção escolhida no filtro: `soManut` é verdadeiro e `base` é a lista de manutenção. (tests/unit/tokenomics.spec.ts, TK-3)
- tempo: `dia("2026-12-24T02:30:00Z")` dá `2026-12-23` (fuso de São Paulo, UTC-3); o recorte "últimos 3 dias" fica com a janela pedida, e os dias fora dela não entram em nenhuma soma. (tests/unit/tokenomics.spec.ts, TK-4)
- falha: time com um salário `null` dá folha e custo `null` no cenário, sem `NaN`; faixa vazia dá `null`; `nivelDaFactory([])` dá `null`; `soma([], f)` dá `v: null`, `n: 0`. (tests/unit/tokenomics.spec.ts, TK-5)
- real: n/a — folha sem tela nem servidor. A prova com o `contas.json` real é o script fora do repositório `~/.local/state/obs-240/prova-base.ts`, depois que o código existir.

## Frases de aviso (B-10)
- "um dia só" e menos de 7 dias: "Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina." (amostra, `b2`/`b6`, só com `vale`)
- "uma factory": "Este número só vale para tudo junto." e "Suas mensagens não dizem de qual factory são. Sem isso, não dá para separar as suas horas por factory ou por tarefa." (amostra, `b6`)
- "uma tarefa que não terminou": "Esta tarefa ainda não terminou, por isso não há estimativa de pessoa." (amostra, `calc`)
- "sem estimativa": "Esta tarefa fica fora da conta: não há estimativa de pessoa." para manutenção ou sem factory; "sem estimativa" para tarefa concluída sem `pessoa` (amostra, `calc` e `cartao`)

## Perguntas abertas (não inventar; registrar na entrega)
- Pontos (R-4, "pelos pontos") não estão na amostra. Ficam fora desta folha.
- Os textos das frases vivem em constante do módulo. Pela convenção do repositório, vão para `src/i18n` na folha de tela.
- Se a amostra mudar, o fixture muda junto e a paridade manda.

## Testes
- **Paridade** (`tests/unit/tokenomics.spec.ts`): PAR-0 (`periodo`), PAR-1 (conta inteira e sugestões, em cada recorte: tudo, 7 dias, 3 dias, um dia só, datas, cada factory, "Sem factory", tarefa concluída, tarefa aberta, sem estimativa, tarefa de manutenção, time de 3 e de 20), PAR-2 (dólar, `concentracao10`, `entrega`), PAR-3 (fora, produto, nível por tarefa), PAR-4 (somas, mediana, faixa, dias úteis, dia). A primeira suíte é a amostra contra ela mesma, e tem de passar.
- **Unidade** (mesmo arquivo): TK-1 a TK-12 cobrem as bordas abaixo e a configuração pública. Os números esperados vêm de contas escritas em comentário.
- Não criar teste de tela, de rota nem de fixture que leia `contas.json`.

## Success Criteria

```bash
# eval_1: tipos e unidade da folha (até 2 min). É o comando que o executor roda.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics.spec.ts 2>&1 | tail -40
}
# eval_2: a folha mais as varreduras do repositório.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx vitest run tests/unit/tokenomics.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/docs.spec.ts 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos da folha e os casos TK-1 a TK-12 (typecheck e unidade desta folha)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a folha passa junto com as varreduras de static, idioma e docs"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Não está nesta folha
- Rota `/api/tokenomics`, resposta pronta e aba do painel.
- Tela, componentes, CSS, i18n, fotos, README e `ThemeButton.tsx`.
- Estimativas de pessoa lidas de `tests/` ou de `~/.local/share/factory/tokenomics/estimativas.jsonl`.
- Comparação com pessoas reais (fora do escopo do F76).

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Davi | especialista-dados-ts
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
