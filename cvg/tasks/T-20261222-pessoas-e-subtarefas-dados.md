---
id: T-20261222-pessoas-e-subtarefas-dados
title: "Guardar pessoas e subtarefas no servidor, fora do repositório"
titulo: "Guardar pessoas e subtarefas das histórias"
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
  - CLAUDE.md
  - tests/unit/pessoas-e-subtarefas.spec.ts
creates_paths:
  - src/server/agile/pessoas.ts
  - src/server/agile/subtarefas.ts
  - src/app/api/agile/pessoas/route.ts
  - src/app/api/agile/subtarefas/route.ts
source_note: "SPEC_335 (tarefa 335), folha 1 de 3: R-1 a R-5, só servidor e API"
created: 2026-12-26T05:52:23Z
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
signed_off: true
signed_off_by: dono:item-335:e4809
signed_off_at: 2026-12-26T06:00:28Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T06:08:41Z
evidence_refs: []

tests:
  paths:
    - tests/unit/pessoas-e-subtarefas.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:d18025c38f108a75d7ed3268a6c33821fc202ab17ff10256d90f5a810aa95a77
accepted_tier: 1
accepted_attempt_id: 542b1481-8e83-45b1-83d4-b9ea24fbf29a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d18025c38f108a75d7ed3268a6c33821fc202ab17ff10256d90f5a810aa95a77
acceptance_record_digest: sha256:45eaab46ba0d572e4e708ebb6175c331c6bba80a189214f6af32dea9fb726e02
---

# Guardar pessoas e subtarefas no servidor, fora do repositório

## Pedido do dono
"Adicionar stakeholders [...], atribuir tarefas e subtarefas com prazo e story points e, se quiser, convidá-los para reuniões."
"Histórias podem ter sub-histórias."
"Professor, implemente a Revisão 1"

Requisitos da SPEC_335 v2 (dado pessoal: a spec precisa do ok do dono antes da assinatura):
- R-1. Você DEVE poder cadastrar, mudar e apagar uma pessoa. O contato NÃO DEVE ser obrigatório.
- R-2. Os dados das pessoas DEVEM ficar só no seu computador, fora do repositório, e NÃO DEVEM aparecer em log, foto publicada, PDF nem pedido a agente.
- R-3. Apagar uma pessoa DEVE pedir confirmação, dizer quais subtarefas ficam sem ninguém e tirar o nome e o contato dela do arquivo.
- R-4. Uma história DEVE aceitar subtarefas com nome, prazo, pontos, situação e pessoa.
- R-5. Os pontos das subtarefas NÃO DEVEM somar de novo no épico: quem conta é a história.

## Formato da resposta
As folhas `pessoas-e-subtarefas-tela` e `convite-em-arquivo` dependem desta seção. Só GET e POST. Todo POST passa por `lePedido` (origem do painel e JSON; senão 403 `{erro}`). Chave fora das listadas é 400.

### /api/agile/pessoas
`Pessoa = { id: number, nome: string, papel: string, contato: string | null }`
- `id`: inteiro a partir de 1, nunca reaproveitado.
- `nome` e `papel`: 1 a 70 caracteres, sem espaço nas pontas, obrigatórios.
- `contato`: texto livre de 1 a 200 caracteres sem espaço nas pontas, ou `null`.

| Pedido | Resposta 200 |
|---|---|
| `GET` | `{ pessoas: Pessoa[] }`, por `id` |
| `POST {acao:"criar", nome, papel, contato?}` (ausente vale `null`) | `{ pessoa: Pessoa }` |
| `POST {acao:"mudar", id, nome, papel, contato}` (as cinco chaves) | `{ pessoa: Pessoa }` |
| `POST {acao:"apagar", id}` | não há 200: responde 409 `{ erro, motivo:"confirmar", subtarefas: Afetada[] }` e nada muda |
| `POST {acao:"apagar", id, confirmar:true}` | `{ apagada: id, subtarefas: Afetada[] }` |

`Afetada = { id: number, historia: number, nome: string }`: as subtarefas que ficam sem ninguém (vazia se não há).

### /api/agile/subtarefas
`Subtarefa = { id, historia, nome, prazo, pontos, escala, situacao, pessoa }`
- `id`: inteiro a partir de 1. `historia`: número da tarefa (a história), que não muda depois de criada.
- `nome`: 1 a 120 caracteres, sem espaço nas pontas.
- `prazo`: `"AAAA-MM-DD"` de uma data que existe, ou `null`.
- `pontos` e `escala`: os dois `null`, ou um valor de `escala` (`fib`, `cinco`, `fib5`, como em `valorValido`).
- `situacao`: `"planejada" | "andamento" | "concluida"` (os mesmos ids das colunas do quadro).
- `pessoa`: `id` de uma pessoa, ou `null`. Pessoa apagada aparece como `null`. A resposta nunca leva nome, papel nem contato: a tela junta pelo número com `GET /api/agile/pessoas`.

| Pedido | Resposta 200 |
|---|---|
| `GET` (todas) ou `GET ?historia=<n>` | `{ subtarefas: Subtarefa[] }`, por `id`; história sem nenhuma, lista vazia |
| `POST {acao:"criar", historia, nome, prazo?, pontos?, escala?, situacao?, pessoa?}` (padrões: `null`; `situacao` `"planejada"`) | `{ subtarefa: Subtarefa }` |
| `POST {acao:"mudar", id, nome, prazo, pontos, escala, situacao, pessoa}` (as oito chaves) | `{ subtarefa: Subtarefa }` |

### Erros (as duas rotas)
| Status | Corpo | Quando |
|---|---|---|
| 400 | `{erro:"parâmetro inválido"}` | corpo ou `?historia=` fora do formato |
| 403 | `{erro}` de `lePedido` | origem ou tipo |
| 404 | `{erro, motivo:"pessoa-desconhecida"}` | `id` ou `pessoa` que não existe |
| 404 | `{erro, motivo:"subtarefa-desconhecida"}` | `id` de subtarefa que não existe |
| 404 | `{erro, motivo:"historia-desconhecida"}` | `historia` que o quadro não mostra |
| 409 | `{erro, motivo:"confirmar", subtarefas}` | apagar pessoa sem `confirmar:true` |
| 500 | `{erro}` sem caminho nem conteúdo | arquivo que não lê ou não grava |

## Behavior
- **B-1** — GIVEN a pasta da aba sem pessoas WHEN se cria uma, com ou sem contato THEN a resposta e o `GET` seguem o formato, o `GET` leva `cache-control: no-store`, nome, papel e contato ficam só em `pessoas.json` (modo 0600) e as telas são avisadas uma vez por gravação [pedido: "Você DEVE poder cadastrar, mudar e apagar uma pessoa. O contato NÃO DEVE ser obrigatório."]
- **B-2** — Toda gravação de `pessoas.json` reescreve o arquivo inteiro: temporário novo na mesma pasta (0600, `wx`) e `rename`, como `gravaLigado` em `src/server/vigia.ts`; na falha o temporário sai. O arquivo guarda também o próximo número [pedido: "Você DEVE poder cadastrar, mudar e apagar uma pessoa."]
- **B-3** — Apagar sem `confirmar` responde 409 com as subtarefas e não muda nada; com `confirmar:true`, nome, papel e contato não ficam em arquivo nenhum da pasta, as subtarefas dela passam a `pessoa: null` e o número não volta, nem o do último cadastro [pedido: "Apagar uma pessoa DEVE pedir confirmação, dizer quais subtarefas ficam sem ninguém e tirar o nome e o contato dela do arquivo."]
- **B-4** — Pedido de pessoas fora do formato, de outra origem ou com número desconhecido é recusado como na tabela de erros, sem gravar nem avisar [pedido: "Você DEVE poder cadastrar, mudar e apagar uma pessoa."]
- **B-5** — `pessoas.json` ausente vale lista vazia. Estragado ou sem permissão: 500, e nenhuma ação o sobrescreve. O log diz só o código do erro (`code` ou "erro"), nunca a mensagem, o caminho ou o conteúdo (a mensagem do `JSON.parse` cita o conteúdo) [pedido: "NÃO DEVEM aparecer em log"]
- **B-6** — Nome, papel e contato só saem pelas respostas de `/api/agile/pessoas`: nada em log, em `GET /api/agile`, em subtarefas, em outro arquivo da pasta ou no repositório; nada vai para fora do computador [pedido: "Os dados das pessoas DEVEM ficar só no seu computador, fora do repositório"]
- **B-7** — A subtarefa se cria, muda e lista como no formato. Fica em `subtarefas.jsonl`, que só cresce (0600; cada linha é a subtarefa inteira e vale a última de cada número; linha estragada é pulada), apontando a pessoa por número [pedido: "Uma história DEVE aceitar subtarefas com nome, prazo, pontos, situação e pessoa."]
- **B-8** — História que o quadro não mostra, pessoa ou subtarefa que não existe e campo inválido são recusados sem gravar nem avisar [pedido: "Uma história DEVE aceitar subtarefas com nome, prazo, pontos, situação e pessoa."]
- **B-9** — Uma história de 5 pontos com três subtarefas continua somando 5 no épico, e a árvore de `GET /api/agile` não muda com as subtarefas [pedido: "Os pontos das subtarefas NÃO DEVEM somar de novo no épico: quem conta é a história."]

## Onde mexer (arquivo e função)
- novo `src/server/agile/pessoas.ts`: lê e grava `pessoas.json` na `pasta()` de `agile/registro.ts`. Ler, mudar e gravar sem `await` no meio.
- novo `src/server/agile/subtarefas.ts`: `subtarefas.jsonl`, no molde de `painel-arquivo.ts` (`appendFileSync`, quebra antes se o fim for meia linha).
- novas rotas `src/app/api/agile/pessoas/route.ts` e `subtarefas/route.ts`: `lePedido`, `avisaGravacao` só quando gravou, recusas no molde de `sprints/route.ts`. A história se confere na árvore, como em `sprints/route.ts`.
- `CLAUDE.md`: as duas rotas na lista de `src/app/api`, os dois arquivos na tabela "Onde cada conta mora" e a frase sobre onde moram os dados de pessoa.

## Context
- Vermelho na base: as rotas não existem (o teste diz qual falta).
- O número de pessoa e o de subtarefa são sequenciais. O de pessoa vem do contador de `pessoas.json`, não do tamanho da lista.
- O nome da subtarefa é texto livre do dono: se ele escrever o nome de alguém ali, apagar a pessoa não o tira (o arquivo só cresce).
- Repositório público: só dados inventados. Nunca ler a pasta real da aba: nos testes, `OBS_AGILE` é temporária.

## Vermelho na base
- `tests/unit/pessoas-e-subtarefas.spec.ts`: os nove testes falham porque as rotas `/api/agile/pessoas` e `/api/agile/subtarefas` não existem; é o que a folha cria.

## Goal
As rotas de pessoas e de subtarefas gravam e leem na pasta da aba, no formato acima, sem levar dado de pessoa a nenhum outro lugar.

## Bordas
- entrada: corpo vazio, chave a mais, nome no limite, data que não existe, pontos fora da escala (tests/unit/pessoas-e-subtarefas.spec.ts, B-4 e B-8)
- legado: pasta sem `pessoas.json` nem `subtarefas.jsonl` vale vazio (tests/unit/pessoas-e-subtarefas.spec.ts, B-1)
- colisao: número de pessoa apagada não volta; `pessoas.json` com modo largo é trocado por um 0600 (tests/unit/pessoas-e-subtarefas.spec.ts, B-2 e B-3)
- tempo: prazo é data sem hora e sem fuso; prazo passado é aceito (eval_1, B-7 e B-8)
- falha: arquivo estragado, pasta sem escrita, meia linha no fim (tests/unit/pessoas-e-subtarefas.spec.ts, B-5 e B-7)
- real: n/a — sem serviço externo; a pasta real nunca é lida nos testes

## Success Criteria

```bash
# eval_1: testes da folha, vizinhos (varreduras, documentos e rotas da aba) e tipos (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && test -f tests/unit/pessoas-e-subtarefas.spec.ts && timeout 110 nice -n 10 npx vitest run tests/unit/pessoas-e-subtarefas.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts tests/unit/docs.spec.ts tests/unit/agile-rotas.spec.ts --maxWorkers=2 2>&1 | tail -40 && timeout 100 npm run typecheck 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "rotas de pessoas e subtarefas, privacidade, pontos do épico, varreduras e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
```

## Rollback Plan

Reverter os arquivos da folha. Os arquivos gravados na pasta da aba ficam onde estão: apagar dado só com o ok do dono.

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Teo | especialista-dados-ts
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar o teste da folha para passar (ele está em `touches_paths` só porque é commitado com a folha)
- logar o corpo do pedido, a mensagem do erro ou o objeto do erro
- pôr nome de pessoa na árvore, em `painel.jsonl`, em `subtarefas.jsonl`, na URL ou numa resposta guardada (`prontas`, `respostas-worker`)
- `force-static` ou outra guarda de resposta nas rotas novas
- cópia, histórico ou `.bak` de `pessoas.json`
- somar subtarefa em pontos de história, épico ou sprint

## Do-Not-Touch
- `src/server/agile/arvore.ts`
- `src/server/painel-arquivo.ts`
- `src/components/`

## Open Questions
- A spec não diz os valores de "situação": o contrato usa os três ids das colunas do quadro (planejada, andamento, concluida).
- A spec não pede apagar subtarefa: não há essa ação.
