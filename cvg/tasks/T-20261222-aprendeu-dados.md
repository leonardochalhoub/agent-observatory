---
id: T-20261222-aprendeu-dados
title: "Desempenho: as contas do ciclo, das lições e do pedido à entrega na rota, e os textos nos três idiomas"
titulo: "Desempenho: contas e textos do que a Factory aprendeu"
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
  - src/server/desempenho.ts
  - src/i18n/desempenho.json
  - tests/unit/desempenho-rota.spec.ts
  - tests/e2e/desempenho-tela-cena.ts
  - tests/unit/desempenho-aprendeu.spec.ts
  - tests/fixtures/aprendeu-textos.json
creates_paths:
  - src/server/aprendeu.ts
source_note: "F18a aprendeu-dados"
created: 2026-12-24T06:29:29Z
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
accepted_at: 2026-12-24T06:38:08Z
evidence_refs: []

tests:
  paths:
    - tests/unit/desempenho-aprendeu.spec.ts
    - tests/unit/desempenho-rota.spec.ts
signed_off: true
signed_off_by: supervisor:Isabel
signed_off_at: 2026-12-24T06:30:05Z
signed_off_sig: hmac-sha256-v3:705d1b9b:121afcc9092a0c6d9e82451bff225d0f35732add317b1bdfb03034b9389d330d
accepted_tier: 1
accepted_attempt_id: b362ca08-0cb6-44f2-9845-0227fa2be984
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:121afcc9092a0c6d9e82451bff225d0f35732add317b1bdfb03034b9389d330d
acceptance_record_digest: sha256:a8499b7310af642a86e397a87f2b67078579240ee3884c3d909c514328532ace
---
Papel: worker Joaquim | especialista-dados-ts.

# Desempenho: as contas da aba (Erro, Lição, Trava, Ganho), a rota e os textos novos nos três idiomas

## Pedido do dono
"A aba Performance precisa ser mais útil [...], porque as lições serão aprendidas via loop da dark factory. Ali precisa estar o suprassumo das informações sobre essas melhorias, mais do que temos hoje" (24/12/2026 01:26, chat do Professor). "você compara a sua estimativa com a realidade, e vamos analisar todas as tarefas e as causas das demoras." (23/12/2026 18:33, chat do Tech Lead).

Anexo técnico aprovado: `~/.local/share/agent-observatory-specs/SPEC_F73_ABA_APRENDEU.md`, anexos A (formato), B (contas), E (textos) e G (bordas). Textos prontos: `~/.local/share/agent-observatory-specs/F73_TEXTOS.json` (cópia em `tests/fixtures/aprendeu-textos.json`, 103 textos, pt -> [es, en]). Esta folha é a 1 de 3 (`aprendeu-dados`): só as contas no servidor, a forma da resposta e os textos. A tela é a folha 2; as Causas, a 3.

## Behavior
- **B-1** — `ciclo.erro` = `{ passaram, de, minutos, passada }`. `passaram` conta os resultados `passou` e `muito-acima`; `de` são as comparadas de `numeros`; `minutos` é `numeros.minutosAcima`. `passada` só existe no período `semana`, com a semana anterior inteira e só se ela tiver 5 ou mais comparadas estimadas antes; senão `null`. Sem tarefa, `0 de 0`, nunca um zero no lugar de falta [pedido: "você compara a sua estimativa com a realidade"]
- **B-2** — `ciclo.licoes` = `{ escritas, naSemana, faltam }`, `ciclo.travas` = `{ n, soTexto }`, `ciclo.ganho` = `{ ajudaram, voltaram, cedo }`. As lições vêm das últimas 6 meses, seja qual for o período do botão; `faltam` conta as tarefas do período com `licao.estado === "falta"`; `n` conta `forma === "trava"`; `soTexto`, `forma === "texto"`; `ganho` conta as leituras, e `nao-voltou` não entra em nenhuma das três [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias, mais do que temos hoje"]
- **B-3** — `licoes` tem uma linha por lição: mesma causa e mesma frase é uma linha só, com a data e a tarefa da primeira. A tarefa de origem da lição fica fora dos dois lados. Cada linha ganha `forma` (fato; ausente ou desconhecida é `texto`), `leitura`, `antes` e `depois` (`{ com, de, minutos }`: `com` são as tarefas com 5 min ou mais daquela causa, `de` são as tarefas do lado, `minutos` é a média do lado em uma casa, `null` sem tarefa) e `voltouEm` (as tarefas do lado depois com 5 min ou mais da causa, da que mais custou à que menos, com `tarefa`, `titulo`, `minutos` da causa nessa tarefa e `fim`). Os campos de hoje (`antesMin`, `depoisMin`, etc.) continuam com a mesma conta [pedido: "mais do que temos hoje"]
- **B-4** — `leitura`, nesta ordem: `ajudou` só com 15 ou mais tarefas de cada lado, 3 ou mais com a causa antes e Fisher unilateral (menos casos depois) abaixo de 0,10; senão `voltou` com 1 ou mais depois; senão `cedo` com menos de 15 depois; senão `nao-voltou`. Nenhuma soma de ganho entre lições e nenhum valor em dinheiro [pedido: "o suprassumo das informações sobre essas melhorias"]
- **B-5** — Em `causas[]`, `licao` é `{ leitura, com, de, desde, antesPct, depoisPct }` da lição de pior leitura da causa (ordem `voltou`, `cedo`, `nao-voltou`, `ajudou`), ou `null` sem lição. `com` e `de` são os do depois; `antesPct` e `depoisPct` são `com / de` do antes e do depois, em inteiro. A causa `vaga` só é medida desde `2026-12-23T18:35:51-03:00`: tarefa começada antes disso não entra no antes dessa causa, e sem nenhuma `antes.de` é 0 [pedido: "vamos analisar todas as tarefas e as causas das demoras"]
- **B-6** — `pedidoEntrega` = `{ atual, passada }`: mediana, em minutos inteiros, da criação do item à conclusão, das tarefas do recorte concluídas nesta semana e na anterior (semana = `periodRange("semana", agora)`, segunda 0h de São Paulo). A conclusão é o último `historico` com `para: "done"`; sem histórico, `updatedAt` se o `status` é `done`. Item sem data de criação ou de conclusão fica fora; sem nenhum, `null` [pedido: "você compara a sua estimativa com a realidade"]
- **B-7** — `src/i18n/desempenho.json` ganha os 103 textos de `tests/fixtures/aprendeu-textos.json`, com espanhol e inglês iguais; os textos que já existem se reaproveitam e não se repetem [pedido: "Ali precisa estar o suprassumo das informações sobre essas melhorias, mais do que temos hoje"]

## Onde mexer (arquivo e função)
1. **`src/server/aprendeu.ts`** (novo, função pura, sem biblioteca): exporta `fisherMenos(depoisCom, depoisDe, antesCom, antesDe): number` (probabilidade hipergeométrica da cauda P(X <= depoisCom), arredondada a 4 casas; combinações exatas ou soma de logaritmos de fatorial), `leituraDe(antes: Lado, depois: Lado): Leitura`, `piorLeitura(leituras: Leitura[]): Leitura | null`, `passaram(resultados: (Resultado | null)[]): number`, `erroPassada(resultados: (Resultado | null)[]): { passaram: number; de: number } | null` (null com menos de 5 não nulas), `medianaMin(minutos: number[]): number | null` e `cicloDe({ tarefas: Linha[], licoes: LinhaLicao[], passada, agora }): Ciclo`, que monta `erro` (das `tarefas` comparadas), `licoes`, `travas` e `ganho`. Tipos `Leitura`, `Forma`, `Lado` como em A da spec. `cicloDe` só lê tipos de `desempenho.ts` (import de tipo, sem ciclo de import em tempo de execução).
2. **`src/server/desempenho.ts`**: `Desempenho` ganha `ciclo` e `pedidoEntrega` (A da spec). `montaDesempenho` monta `licoes` (uma linha por causa e frase, com os campos de B-3 e a `leitura` de B-4) e `causas[].licao` (B-5), com a regra do corte da causa `vaga`. `desempenho()` chama `cicloDe` com a `passada` da semana anterior e calcula `pedidoEntrega` (B-6). `Resultado` passa a ser exportado, se `aprendeu.ts` precisar. Nada que a resposta devolve hoje sai ou muda de nome.
3. **`src/i18n/desempenho.json`**: os 103 textos de `tests/fixtures/aprendeu-textos.json`, sem tocar nos outros.
4. Testes: `tests/unit/desempenho-aprendeu.spec.ts` (novo), `tests/unit/desempenho-rota.spec.ts` e `tests/e2e/desempenho-tela-cena.ts` (`testes.patch`). Nada além dos arquivos em `touches_paths`.

## Armadilhas
- Fisher: o caso `0/15 e 5/20` dá 0,0478 e `0/15 e 3/15` dá 0,1121. Não tire o limite de 15 de cada lado: sem ele, `5/14` com `0/20` daria `ajudou`.
- `passaram` é `passou + muito-acima`, não `comparadas - dentro`: a cena tem uma `abaixo`, e a conta dá 7, não 8.
- `voltou` vem antes de `cedo` na ordem: uma tarefa com erro depois conta como volta mesmo com menos de 15 depois.
- Mesma causa com frase diferente é outra linha. A data da primeira vale, nunca a soma. Empate total: a de data mais antiga vem primeiro.
- A origem de uma lição e as tarefas de antes do corte da `vaga` não entram no antes e no depois da lição. A cena pega as duas regras: sem elas o antes da lição vaga é 25 (hoje) em vez de 11,5.
- Mediana de número par: a spec não diz o arredondamento. A conta é a média dos dois do meio, arredondada para inteiro. Os testes não usam caso com ponta de .5.
- A rota não pode ficar mais de 10% mais lenta. A medida é fora do repositório, com o antes e o depois no relatório.
- Dado real só fora do repositório: não abrir `dados.py`, `confere.py`, `/dev/shm/prof-270` nem as fotos. Nenhum nome real em teste, log ou commit.
- Não mexer em `src/components/`, `src/app/`, `quadro` nem `tarefas.ts`: são de outras folhas.

## Context
- Testes que mudam (`testes.patch`, `git apply` limpo sobre a base): `tests/unit/desempenho-rota.spec.ts` (linha 60: a lista de chaves ganha `ciclo` e `pedidoEntrega`) e `tests/e2e/desempenho-tela-cena.ts` (`RESPOSTA` e `SEM_CAUSA` são tipados como `Desempenho` e ganham `ciclo` e `pedidoEntrega` zerados; sem isso o `tsc` quebra, porque o `tsconfig` inclui `**/*.ts`).
- Conferência de testes antigos com `python ~/fabrica/bin/conferencia.py`: sem e2e a listar nesta folha. Os outros testes que citam a rota (`desempenho.spec.ts`, `desempenho-acertos.spec.ts`, `respostas-prontas`, `linha-so-le`) são aditivos e seguem iguais.
- Testes novos (`tests/unit/desempenho-aprendeu.spec.ts`), com dados inventados (Loja Aurora): `fisherMenos` (os 5 casos feitos à mão), `leituraDe` (ajudou, voltou x2, cedo, nao-voltou x2 com a borda dos 15), `piorLeitura`, `passaram`, `erroPassada`, `medianaMin`; uma cena da rota com 11 tarefas e relógios inventados, feita à mão e conferida contra o código de hoje (lições, causas, `cicloDe`); a semana do pedido à entrega pela rota com itens do Orca (atual 300, passada 1440); a fixture de 103 textos em `src/i18n/desempenho.json`.
- Números da cena, à mão: comparadas 11, dentro 3, abaixo 1, passaram 7, minutos acima 370; `causas` vaga 208 min; lição vaga antes 2 de 4 com 11,5 min, depois 3 de 4 com 8,0 min, `voltouEm` 16, 10, 6; lição parada `cedo`; `ciclo`: erro `7 de 11`, lições 2 escritas, 2 nesta semana, 3 faltam; travas 1, só texto 1; ganho voltou 1, cedo 1.
- Os testes usam o estilo de `tests/unit/desempenho-acertos.spec.ts` (banco de mentira, `tmp()`, `REPO`).

## Goal
A Factory tem as contas do ciclo (Erro, Lição, Trava, Ganho), a leitura de cada lição (voltou, cedo, nao-voltou, ajudou) e o pedido à entrega prontos na resposta de `/api/desempenho`, com os textos nos três idiomas, sem mudar nada do que a resposta devolve hoje.

## Mensagens esperadas na base
- `tests/unit/desempenho-aprendeu.spec.ts`: vermelho no import, `Cannot find module '../../src/server/aprendeu'` ("Failed Suites 1", "no tests"). Visto nesta folha.
- `tests/unit/desempenho-rota.spec.ts` (depois do patch): falha em `Object.keys(corpo)`, com `ciclo` e `pedidoEntrega` faltando.
- `npm run typecheck` (depois do patch): `Property 'ciclo' is missing` em `tests/e2e/desempenho-tela-cena.ts` até o tipo mudar.

## Rótulos
(nenhum rótulo muda nesta folha; os textos novos ainda não aparecem em tela)

## Bordas
- entrada: factory sem nenhuma tarefa mostra `ciclo` zerado e `passada` null (tests/unit/desempenho-aprendeu.spec.ts, eval_1, casos de contagem vazia)
- legado: fato de lição sem `forma` é `texto`, e a mesma lição gravada por duas tarefas é uma linha, com a data da primeira (`tests/unit/desempenho-aprendeu.spec.ts`, rota, e a cena: `soTexto: 1`).
- colisao: n/a — duas causas com o mesmo tempo são da folha 3
- tempo: lição escrita agora tem 0 depois e aparece como `cedo` (`tests/unit/desempenho-aprendeu.spec.ts`, `ganho.cedo`). A semana começa na segunda 0h de São Paulo: `tests/unit/desempenho-aprendeu.spec.ts` (pedido: item concluído às 03h00 UTC de segunda entra na semana, às 02h59 fica na anterior).
- falha: sem o arquivo de fatos, a resposta avisa `sem-arquivo` e segue (`tests/unit/desempenho-rota.spec.ts`, R-2, já existente). Linha ilegível continua contada como hoje.
- real: n/a — a conferência no dado real é feita depois da entrega, na prévia, pelo coordenador

## Success Criteria

```bash
# eval_1: tipos e unidade; cada arquivo de unidade roda sozinho (vitest sai 0 se um deles existir)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npx vitest run tests/unit/desempenho-aprendeu.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/desempenho-rota.spec.ts --maxWorkers=2 2>&1 | tail -40 || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
}
```

Limite de eval_1: 2 min.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "contas (fisher, leitura, piorLeitura, passaram, erroPassada, medianaMin, cicloDe), rota (cena com relógios inventados, pedido à entrega, uma linha por lição), textos (103 em desempenho.json), tipo Desempenho"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Papéis
- supervisor: Isabel | agentspec:architect:genai-architect
- worker: Joaquim | especialista-dados-ts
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
