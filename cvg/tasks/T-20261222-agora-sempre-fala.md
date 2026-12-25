---
id: T-20261222-agora-sempre-fala
title: "Sem passo gravado, a página diz quem está com a tarefa"
titulo: "Quem está com a tarefa e desde quando"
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
  - src/app/api/tarefas/[n]/route.ts
  - src/app/tarefas/[numero]/page.tsx
  - src/components/Agora.tsx
  - src/i18n/principal.json
  - src/lib/agora-texto.ts
  - src/server/quadro.ts
  - src/server/tarefas.ts
  - src/server/quem-esta.ts
creates_paths:
  - src/server/quem-esta.ts
  - tests/unit/agora-sempre-fala.spec.ts
  - tests/e2e/agora-sempre-fala.spec.ts
source_note: "F18a agora-sempre-fala"
created: 2026-12-25T15:36:41Z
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
accepted_at: 2026-12-25T15:55:22Z
evidence_refs: []

tests:
  paths:
    - tests/unit/agora-sempre-fala.spec.ts
    - tests/e2e/agora-sempre-fala.spec.ts
signed_off: true
signed_off_by: supervisor:Rita
signed_off_at: 2026-12-25T15:44:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:204a9dc92da1aac23c1f7f85276931b203f12dd4940af9349e029d5efa49c23f
accepted_tier: 1
accepted_attempt_id: 5acd915b-e76f-4713-b0c7-49f73c4a0388
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:204a9dc92da1aac23c1f7f85276931b203f12dd4940af9349e029d5efa49c23f
acceptance_record_digest: sha256:5ea70621c9497c1dd869409fa7e19ffa744f2461bbbca89f5cc4c26322ee5a60
---
Papel: worker Ivo | especialista-telas.

# A página da tarefa em andamento diz quem está com ela e desde quando, mesmo sem passo gravado

## Pedido do dono
"essa está rodando há 4 horas. por quê?" (24/12, 18h28, na página de uma tarefa); "essa também só o supervisor" (23/12, 21h38, na página da tarefa 221); "por que essa está em andamento como sem ninguém" (23/12, 18h04, com foto do quadro); "o que tem errado aqui. demorando muito" (23/12, 21h53, na página da tarefa 221).
Da spec (SPEC_F62_AGORA.md, versão 5, parte 4 `agora-sempre-fala`, 2 pontos, 25 min previstos, teto de 50): R-8, "Sem passo gravado, a página de uma tarefa em andamento DEVE dizer quem está com ela e desde quando: WORKERS trabalhando, o SUPERVISOR sozinho, o teste do GitHub, o intervalo entre etapas ou ninguém."; D5, "sem passo gravado, a resposta sai do que o painel já sabe, pela mesma conta do quadro. Vale só para a página da tarefa."; A-9, "Com passo gravado, vale o passo; fora de Em andamento, não há frase."; D2, "três idiomas, papéis em maiúsculas e o botão de pausa, que para tudo."; A-2, "a página da tarefa continua cabendo na sua tela."

## Behavior
- **B-1** — Dois ou mais WORKERS (ou um) trabalhando agora: "2 WORKERS trabalham desde **17:55**, há **1 h 05 min**." e, com um só, "O WORKER trabalha desde **17:55**, há **1 h 05 min**." A hora é o início do mais antigo dos que contam; a conta é `quemTrabalha` (`workers`). [pedido: "essa está rodando há 4 horas. por quê?"]
- **B-2** — Só o SUPERVISOR com a tarefa: "O SUPERVISOR está sozinho com a tarefa desde **18:48**, há **12 min**.", desde o fim do último WORKER que terminou; sem WORKER nenhum, desde o início do despacho aberto. [pedido: "essa também só o supervisor"]
- **B-3** — Comando do GitHub em espera (turno do SUPERVISOR encerrado): "Esperando o teste do GitHub desde **18:30**, há **30 min**.", desde o começo da espera (`github`, o mesmo do quadro). Vence B-2, como no quadro. [pedido: "o teste do GitHub"]
- **B-4** — Nenhum despacho aberto, a etapa anterior terminou: "Entre uma etapa e outra desde **18:57**, há **3 min**.", desde o fim do último despacho. A frase não diz que a próxima etapa vem: só que a última terminou. [pedido: "o que tem errado aqui. demorando muito"]
- **B-5** — Despacho aberto, nenhuma execução viva, com hora conhecida: "Sem ninguém agora desde **18:20**, há **40 min**.", desde o último sinal delas (fim da última execução). É o mesmo critério de "Sem ninguém agora" do quadro. [pedido: "por que essa está em andamento como sem ninguém"]
- **B-6** — Sem hora para a situação, não há frase e não se inventa quem: despacho aberto sem execução conhecida (sessão não lida) não vira SUPERVISOR nem ninguém; a página fica sem frase, como hoje. [pedido: "por que essa está em andamento como sem ninguém"]
- **B-7** — Com passo gravado (`agora` não vazio), o passo vale e `quem` não aparece: a frase é a do passo. [pedido: "Com passo gravado, vale o passo"]
- **B-8** — Tarefa fora de Em andamento não ganha frase, mesmo com `quem` na resposta. [pedido: "fora de Em andamento, não há frase."]
- **B-9** — Os cinco textos nos três idiomas, com o papel em maiúsculas, a hora de São Paulo em HH:MM e o tempo "há {tempo}" (o mesmo de `tempoDoPasso`). Com a tela pausada, os minutos param (o relógio é o de `Frase`). [pedido: "três idiomas, papéis em maiúsculas"]
- **B-10** — A frase é uma linha de 28 px a 1272 × 649, com a página inteira cabendo na janela, na frase mais larga (SUPERVISOR sozinho, 1 h 05 min) em espanhol e em inglês. [pedido: "a página da tarefa continua cabendo na sua tela."]

## Onde mexer (arquivo e função)
1. `src/server/quadro.ts`: `vivo` vira exportado; `quemTrabalhaDetalhe` (novo) devolve `Quem` com `trabalham` (ids dos WORKERS que contam), `dosWorkers`, `supervisorVivo`; `quemTrabalha` vira um embrulho com a forma de sempre (`agile-lugar.spec.ts` não muda).
2. `src/server/quem-esta.ts` (novo): `escolhe(conta, horas)` (pura, a ordem do quadro: trabalho, GitHub, SUPERVISOR sozinho, ninguém, sem hora = `null`), `quemEstaDaTarefa` (lê as horas de `run`, `started_at` e `ended_at`) e `paginaDaTarefa` (a arquitetura com `quem` quando não há passo).
3. `src/server/tarefas.ts`: `Arquitetura` ganha `quem: QuemEsta | null` (importa só o tipo; `tarefaArquitetura` devolve `null`).
4. `src/app/api/tarefas/[n]/route.ts`: chama `paginaDaTarefa`, não `tarefaArquitetura`.
5. `src/lib/agora-texto.ts`: `fraseDoQuem(quem, agoraMs, t)`, com `FRASES_QUEM` por situação e a hora de São Paulo (`Intl`, como `horaSP`).
6. `src/components/Agora.tsx`: `FraseQuem({ quem })`, a mesma `<p class="agora-frase" data-testid="agora-frase">` com o relógio de `useRelogio`.
7. `src/app/tarefas/[numero]/page.tsx`, linha do `Frase`: com `agora`, `Frase`; sem `agora` e com `quem`, `FraseQuem`; senão nada.
8. `src/i18n/principal.json`: seis chaves novas, ao lado de "A folha está escrevendo o código…", com o espanhol e o inglês e os mesmos `{n}`, `{hora}` e `{tempo}`.

Não mexer em `src/components/agora.css` nem em `tarefa.css`: `.agora-frase` já tem 28 px de linha e 720 px de largura.

## Armadilhas
- `tarefaArquitetura` agora devolve `quem: null`. Teste com `toEqual` na forma antiga quebra: `grep -rn "tarefaArquitetura" tests` antes, e ajuste no mesmo commit.
- Sem ciclo de importação: `quem-esta.ts` importa `quadro.ts` e `tarefas.ts`; `tarefas.ts` importa só o tipo de `quem-esta.ts`. `agora-texto.ts` e `Agora.tsx` importam só o tipo de `server/quem-esta`.
- A ordem de `escolhe` é a do quadro: GitHub vence "sozinho" (em `quemTrabalha`, a espera só conta sem WORKER). Não inverta por causa da ordem da lista de R-8.
- As horas são instantes ISO: comparar com `<` e `>` nas strings serve só se o formato for igual (o de `run`). Não converter para número sem olhar o formato.
- Hora de São Paulo é fuso fixo UTC−3 neste projeto; o teste usa 22:00 UTC = 19:00 SP.
- Pausa: `useRelogio` já para os minutos na pausa; esta folha não tem teste de pausa próprio (declarado em Bordas).
- O texto passa por `t`; nenhum nome real entra na cena (a cena é "Loja Aurora", sem WORKER com nome, porque sem passo não há nome).
- A frase com 1 h 05 min em inglês é a mais larga: se não couber em 720 px a 15 px, o eval_2 reprova; não aumente a largura para passar (`tarefa.css` fica como está).
- Página real com tarefa em andamento sem passo passa a mostrar a frase: `tests/e2e/tarefa-pagina.spec.ts` e outros podem ver texto novo; o fechamento da folha roda a conferência completa e não é parte deste eval.

## Context
- O que já existe: `quemTrabalha` (`workers`, `semNinguem`, `github`) em `src/server/quadro.ts`; o rótulo "Sem ninguém agora" e "Esperando o teste do GitHub" (`ESTADO`); `estadosDe` e `calcularEstado` (`src/server/estados.ts`, `estado.ts`); `tempoDoPasso` e a `Frase`/`LinhaDaFila` de `agora-texto.ts` e `Agora.tsx` (passo gravado); `horaSP` (`espera-github.ts`); `vivo` do despacho (`working` ou `voltou`).
- O que falta: a hora de cada situação (o quadro não devolve `desde`; só contagens); os ids que sustentam a conta; o campo `quem` na resposta; as seis frases; o componente que mostra `quem`.
- Relação com `agora-na-resposta` (parte 2, passo gravado): `quem` só nasce quando `agora` é `null`. Esta folha não lê a pasta de passos.
- Estimativa: 25 min previstos, teto de 50 (SPEC_F62 parte 4). Efeito: S (até 8 arquivos fora de `tests/`).

## Goal
Abrindo uma tarefa em andamento sem passo gravado, uma frase diz quem está com ela e desde quando, pela mesma conta do quadro, nos três idiomas, numa linha.

## Mensagens esperadas na base (antes da mudança)
- eval_1: `tsc` sai com 2: "Module '../../src/lib/agora-texto' has no exported member 'fraseDoQuem'" e "Cannot find module '../../src/server/quem-esta'". Testado nesta rodada.
- eval_2 (SF-1): `agora-frase` com contagem 0, onde se espera "2 WORKERS trabalham desde 17:55, há 1 h 05 min." (a resposta interceptada traz `quem`, a página não o usa).

## Bordas
- entrada: `quem` com `desde` vazio, sem hora ou com situação fora da lista não gera frase e não quebra a página (SF-6, eval_1; o `escolhe` devolve `null`).
- legado: tarefa em andamento sem nenhum registro de passo (a pasta do registro não existe): a frase sai da conta do quadro, como em SF-1 (eval_2). Sem pasta, a conta é a mesma.
- colisao: dois WORKERS com horas diferentes: vale a mais antiga, "desde 17:55" (SF-1 e SF-7, eval_1 e eval_2).
- tempo: relógio que volta: `tempoDoPasso` já trata tempo negativo como "há menos de 1 min" (`tests/unit/agora-texto.spec.ts`, AT-2, já existente e fora deste contrato).
- falha: despacho aberto sem sessão lida, ou sem hora nenhuma: sem frase, sem erro e sem nome inventado (SF-6, eval_1).
- real: a página a 1272 × 649 com a frase mais larga em espanhol e inglês (SF-2, eval_2). Não há tarefa real do Orca nesta folha: as respostas são interceptadas com a forma real de `Arquitetura`.
- Não coberto por eval nesta folha: pausa dos minutos (o `useRelogio` é o de `Frase`, sem teste novo) e a prova de que a frase cabe em uma linha a 28 px em todos os idiomas (só a mais larga é medida).

## Success Criteria

```bash
# eval_1: tipos e unidade (esta folha não cria unidade de build; ~2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/agora-sempre-fala.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts 2>&1 | tail -40
}
# eval_2: navegador; o build vem antes e fora da trava; a trava só em volta do playwright, com os casos SF-
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agora-sempre-fala.spec.ts -g "SF-" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: a escolha das cinco situações e o vazio sem hora; as frases nos três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a página: cinco situações em português, a frase mais larga em espanhol e inglês a 1272 × 649, passo gravado vale, fora de Em andamento sem frase"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-8, B-9, B-10]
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
  timeout_minutes: 50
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
- supervisor: Rita | agentspec:architect:genai-architect
- worker: Ivo | especialista-telas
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
