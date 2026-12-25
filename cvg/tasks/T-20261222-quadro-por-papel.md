---
id: T-20261222-quadro-por-papel
title: "Quadro do Dashboard por papel, na sprint"
titulo: "Quadro por papel na sprint"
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
  - src/server/agile/sprints.ts
  - src/app/api/agile/sprints/route.ts
  - src/components/Agile.tsx
  - src/components/QuadroAgile.tsx
  - src/components/agile.css
  - src/lib/idioma.ts
  - src/app/tarefas/[numero]/page.tsx
  - tests/unit/sprint-pertenca.spec.ts
  - tests/unit/papel-quadro.spec.ts
  - tests/unit/sprints-pertenca.spec.ts
  - tests/e2e/agile-quadro-sprint.spec.ts
  - tests/e2e/agile-quadro.spec.ts
  - tests/e2e/sprints.spec.ts
  - tests/fixtures/idioma/sprint-quadro.arquivos
creates_paths:
  - src/lib/sprint-pertenca.ts
  - src/lib/papel-quadro.ts
  - src/components/sprint-quadro.tsx
  - src/components/sprint-quadro.css
  - src/i18n/sprint-quadro.json
source_note: "F18a quadro-por-papel"
created: 2026-12-25T15:24:40Z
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
accepted_at: 2026-12-25T16:04:01Z
evidence_refs: []

tests:
  paths:
    - tests/unit/sprint-pertenca.spec.ts
    - tests/unit/papel-quadro.spec.ts
    - tests/unit/sprints-pertenca.spec.ts
    - tests/e2e/agile-quadro-sprint.spec.ts
    - tests/e2e/agile-quadro.spec.ts
    - tests/e2e/sprints.spec.ts
    - tests/fixtures/idioma/sprint-quadro.arquivos
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-25T15:40:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:08a40d00b3eedb966e3bd6b60e9a4bc0c65c285a53d180d2af0c37312512105d
accepted_tier: 1
accepted_attempt_id: f5117afe-6331-421f-9f83-7086af730fde
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:08a40d00b3eedb966e3bd6b60e9a4bc0c65c285a53d180d2af0c37312512105d
acceptance_record_digest: sha256:911e543f9a1113eb8fbdc01a41b8d21321e7e7deed281c14a236547cf2455621
---
Papel: worker Nina | especialista-telas.

# Quadro do Dashboard por papel, na sprint (tarefa 305)

## Pedido do dono
"No Agile deve ter um kanban espelho do kanban do Dashboard, mas totalmente personalizado para o uso de um Project Manager, Scrum master ou Product Owner" (24/12). "Ali uma história apontará para uma tarefa, temos todos os dados técnicos. Mas precisamos simular o Jira" (24/12).

Amostra aprovada: `amostras/agile-sprints/amostra-agile.html`, na pasta de specs do dono (tela `quadro`). O desenho se copia; os dados dela são inventados.

## Ciclo anterior

- causa: o teste de tela dependia do relógio real e não esperava a carga
- correcao: relógio do navegador fixo e espera do cartão antes de medir
- skill: factory-licoes

## O que já vem pronto

O código desta folha já está escrito e é posto na pasta antes de você começar. Faltam só duas junções com o que entrou no painel-v1:
1. src/components/Agile.tsx: acrescente, junto dos imports, `import { MUDOU_SPRINT } from "./sprint-quadro";` (mantendo os imports que já estão lá).
2. src/lib/idioma.ts: acrescente `import sprintQuadro from "../i18n/sprint-quadro.json";` e `...sprintQuadro` no fim de TEXTOS, sem tirar tabela nenhuma.
Confira o resto e não reescreva.

## Goal
A visão Quadro da aba Agile mostra o quadro do Dashboard, na mesma ordem, visto por Scrum Master, Product Owner ou Project Manager, filtrado pela sprint, com pôr e tirar história da sprint no próprio cartão. Nada escreve no Orca nem no banco: a pertença fica no `sprints.jsonl`, que só cresce.

## Behavior
- **B-1** — As cinco colunas do quadro seguem a ordem do Dashboard (Planejada, Em andamento, Esperando, Com erro, Concluída) e os cartões seguem a ordem dele: o quadro não tem ordem própria. [pedido: "No Agile deve ter um kanban espelho do kanban do Dashboard"] Prova: SQ-1 (eval_2), que confere a ordem das colunas e a visão padrão.
- **B-2** — Com uma sprint (aberta, ou a planejada se não há aberta), o quadro mostra só as histórias da pertença dela, com a barra da sprint do 303 em cima (que conta só as da sprint). Um botão "Fora da sprint: {n}" (com `aria-pressed`) mostra também as de fora. Sem nenhuma sprint (`alvo` nulo), o quadro mostra tudo, como hoje. [pedido: "precisamos simular o Jira"] Prova: SQ-2 (eval_2); sprints-pertenca (eval_1) para a pertença.
- **B-3** — A visão tem um seletor "Visão" com Scrum Master (padrão, `papel=sm`), Product Owner (`papel=po`) e Project Manager (`papel=pm`), em `button` com `aria-pressed`. SM: o tempo na coluna (`há {n} d`, com a marca de três dias ou mais) e os sinais "Paradas há 3 dias ou mais", "Esperando você", "Com erro". PO: "Você {n}" ou "seus pontos?" (pontos do dono, `pontos.escala`) e os sinais "Abertas sem seus pontos" e "Épicos na sprint". PM: a custo por história (/api/agile/trabalho, `custos`), "Dias úteis restantes: {n} · {p} pts abertos" e o total de custo, com "custo não calculado em {n}" quando falta. A conta de cada sinal está em `src/lib/papel-quadro.ts`. [pedido: "totalmente personalizado para o uso de um Project Manager, Scrum master ou Product Owner"] Prova: SQ-1 (SM), SQ-3 (PO e PM, eval_2); papel-quadro (eval_1) para as contas.
- **B-4** — O cartão leva a /tarefas/<número> (o link de sempre). Mover o cartão não muda a coluna nem a ordem da tarefa. [pedido: "Ali uma história apontará para uma tarefa, temos todos os dados técnicos"] Prova: SQ-4 (eval_2). SQ-4 passa na base: é guarda do link, não prova de trabalho novo. A volta da tarefa à história fica em Dúvidas.
- **B-5** — No cartão, "Pôr na sprint" (história fora) e "Tirar da sprint" (história dentro) gravam por POST /api/agile/sprints com `acao: "entrar"` ou `"sair"`, `historia` e `factory`. Só entra ou sai o que está nas vivas da factory; quem já está (ou já não está) não grava nada. A história que entra depois do começo da sprint aparece com o rótulo "entrou depois do começo". O registro só ganha linhas (`historia-entrou` e `historia-saiu`); nenhuma linha antiga some. [pedido: "precisamos simular o Jira"] Prova: SQ-5 (eval_2) para o rótulo e o pedido; sprints-pertenca (eval_1) para as linhas, a marca e o "só cresce".
- **B-6** — Textos novos saem em `src/i18n/sprint-quadro.json` nos três idiomas, com os mesmos `{lugares}`, sem chave repetida em outra tabela. Números só pelas funções de `src/components/format.ts`. Os botões de papel e os de pôr e tirar têm 44 px de altura até 1200 px. A 390 px, nada rola para o lado e o quadro segue uma coluna por vez. A tela funciona pelo teclado (checagem manual, ver Sem prova). [pedido: "um kanban espelho do kanban do Dashboard"] Prova: idioma.spec (eval_1) para as tabelas; SQ-1 (1272 px) e SQ-6 (390 px, eval_2).
- **B-7** — Sobra da 280: a 390 px a nota do topo do Backlog ocupa a linha toda. Em `src/components/agile.css`, `@media (max-width: 700px) { .agile .bl-nota { grid-column: 1 / -1; } }`. Hoje ela ocupa 167 de 358 px. [pedido: "um kanban espelho do kanban do Dashboard"] Prova: SQ-7 (eval_2), que exige a nota com pelo menos 300 px a 390 px.
- **B-8** — A volta: a página da tarefa (/tarefas/<número>) tem o link "Ver no quadro ›" para /agile?visao=quadro&historia=<número>. Com `historia` no endereço, o quadro rola até o cartão dela e põe o foco no link dele; se ela está fora da sprint, o quadro abre mostrando as de fora. [pedido: "Ali uma história apontará para uma tarefa"] Prova: SQ-8 (eval_2).

## Onde mexer (arquivo e função)
1. `src/server/agile/sprints.ts` (edita): `Linha` ganha `historia-entrou` e `historia-saiu` (campos `factory`, `ano`, `numero`, `historia`, `em`); `linhaDe` os lê; `Motivo` ganha `historia-desconhecida`; `Estado` ganha `membros`; a nova `pertencer(factory, historia, acao, agora, vivas)` grava a linha ou devolve `mudou: false`. `estadoDasSprints` calcula `membros` do alvo (aberta, ou a próxima) com `levadasPara` e `membrosDe`. `fechaSprint` não muda.
2. `src/lib/sprint-pertenca.ts` (novo, puro): `Membro`, `LinhaDePertenca`, `levadasPara(ultima, alvo)` (a base: destino `proxima` da revisão anterior, se a próxima sprint é o alvo) e `membrosDe(base, alvo, linhas, iniciouEm)` (base mais as linhas, na ordem do arquivo; `depois` é `em > iniciouEm`).
3. `src/app/api/agile/sprints/route.ts` (edita): `POST` aceita `acao: "entrar" | "sair"` com `historia` inteiro; valida contra `arvore(runtime().db)` (factory, coluna não nula); responde `{ mudou, membros }`; `avisaGravacao()` só se `mudou`. `historia-desconhecida` vira 404 em `RECUSA`. `fechar` passa só as histórias de `membros` (vivas, da factory). `GET` não muda de caminho.
4. `src/lib/papel-quadro.ts` (novo, puro): `type Papel = "sm" | "po" | "pm"`; `diasUteisRestantes(hoje, fim)` (segunda a sexta, depois de hoje até o fim, inclusive); `diasNaColuna(desde, agora)` (dias corridos inteiros, nunca negativo); `sinaisDoPapel(papel, cartoes, diasRestantes)` com `CartaoDoPapel` e `Sinal` (ids `paradas`, `esperando`, `erro`, `semSeusPontos`, `epicos`, `diasRestantes`, `pontosAbertos`, `custo`; `falta` só onde falta dado).
5. `src/components/sprint-quadro.tsx` (novo): o seletor de papel, o chip "Fora da sprint", o rótulo "entrou depois do começo", o botão "Pôr na sprint" ou "Tirar da sprint" (com `aria-pressed` no chip) e a linha de sinais por papel. Usa `src/components/format.ts`.
6. `src/components/sprint-quadro.css` (novo): só layout e tokens (`var(--...)`), claro e escuro. Sem cor fixa.
7. `src/i18n/sprint-quadro.json` (novo): textos da amostra (pt como chave, `[es, en]`), sem repetir chave de `agile.json`, `desempenho.json` ou `backlog.json`.
8. `src/lib/idioma.ts` (edita): importa `sprint-quadro.json` e soma na tabela, como os outros.
9. `src/components/QuadroAgile.tsx` (edita): lê `papel` e `sprint` do endereço (com `replaceState`, como `por`, `epico`); recebe a pertença e o custo (`useBusca` de /api/agile/sprints e /api/agile/trabalho); monta o cartão com `sprint-quadro.tsx`. Depois de POST, refaz a pertença. Sem alvo, o filtro não aparece e o quadro mostra tudo.
10. `src/components/Agile.tsx` (edita): na visão Quadro, põe `SprintBarra` (do 303) acima do quadro, dentro de `div.agenda-topo`. O cabeçalho das outras visões não muda.
11. `src/components/agile.css` (edita): a regra do bl-nota (B-7) e o que o seletor de papel precisa para caber a 390 px.
12. `src/app/tarefas/[numero]/page.tsx` (edita): o link "Ver no quadro ›" junto do topo da página, sempre visível (não depende de haver chamadas), texto em `sprint-quadro.json`.

## Armadilhas
1. A barra da sprint já busca /api/agile/sprints (dentro de `SprintBarra`); o quadro faz o seu fetch e refaz depois de cada POST. Não dobre o fetch da barra.
2. O mock de /api/agile/sprints em `tests/e2e/agile-quadro.spec.ts` não tem `membros`. Trate ausência como lista vazia e alvo nulo como "mostra tudo", ou a AQ-1 perde os cartões.
3. Os cartões são `a` (link): os botões de pôr e tirar ficam fora do link, como o "Tirar do quadro" (`BotaoTirar`), sem `onClick` dentro do `a`. `useArrasto` só pega `data-testid="quadro-cartao"`.
4. Textos já existentes não se repetem: "Visão" (`desempenho.json`), "{a} de {b} pontos" e "Sprint {n}" (`agile.json`), "Não foi possível gravar. A tela foi atualizada.". Confira com `tests/unit/idioma.spec.ts`.
5. "seus pontos" é o valor do dono: em `src/server/agile/arvore.ts`, `Pontos.escala` existe só com o valor do dono. Sem ele, "seus pontos?".
6. Custo vem em nano-dólar: `usd(nano, missing)` em `src/components/format.ts`. Dólar é estimativa (≈), nunca cobrança.
7. `next-env.d.ts` não vai no commit. `src/app/api/agile/sprints/route.ts` só exporta `GET` e `POST`.
8. O relógio do servidor é `now()` de `src/server/runtime.ts`; os testes fixam `OBS_NOW`.

## Context
- Base: `painel-v1` (passagem do dono). Este worktree está em `leonardochalhoub/agile-quadro-pm`, HEAD 150243c9.
- Sprints hoje: `sprints.jsonl` tem `sprint-iniciou` e `sprint-fechou`. A barra da 303 conta todas as histórias da factory como se fossem da sprint. Esta folha muda isso: a conta passa a ser a da pertença (ver B-2 e Dúvidas).
- Pertença (contrato do registro, só acrescenta): `{"v":1,"tipo":"historia-entrou"|"historia-saiu","factory":F,"ano":A,"numero":N,"historia":H,"em":ISO}`. Base da sprint N: as não terminadas com destino `proxima` da revisão anterior, se a anterior é N-1. `depois` = `em` posterior ao `iniciouEm` da sprint aberta N; sem início, `false`.
- Mediana: a amostra não tem nenhuma, então `src/lib/medidas.ts` não muda e não há p90 nem p99 nesta folha.
- Testes novos (todos já escritos e sem commit): `tests/unit/sprint-pertenca.spec.ts`, `tests/unit/papel-quadro.spec.ts`, `tests/unit/sprints-pertenca.spec.ts`, `tests/e2e/agile-quadro-sprint.spec.ts`. Ajustados agora: `tests/e2e/agile-quadro.spec.ts` (AQ-1 vê a barra no quadro), `tests/e2e/sprints.spec.ts` (S-3 semeia a pertença e conta 5 linhas). Lista de idioma: `tests/fixtures/idioma/sprint-quadro.arquivos`.

## Sem prova
- Desenho e nota do Designer (A-7, nota 9 ou mais) e as fotos: o dono confere na prévia.
- Teclado de ponta a ponta e leitor de tela (A-6, a parte do teclado): checagem manual; os botões são `button` nativos.
- Mediana com p90 e p99: não se aplica a esta tela.

## Success Criteria

```bash
# eval_2: build, a tela nova (SQ-1 a SQ-8) e os dois casos afetados (AQ-1 e S-3)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro-sprint.spec.ts 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agile-quadro.spec.ts 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sprints.spec.ts -g "S-3 " 2>&1 | tail -40
}

# eval_1: tipos, contas puras, idioma e proibições de src
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && timeout 60 npm run typecheck 2>&1 | tail -40 && timeout 60 nice -n 10 npx vitest run tests/unit/sprint-pertenca.spec.ts tests/unit/papel-quadro.spec.ts tests/unit/sprints-pertenca.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_2
    description: "build, as telas SQ-1 a SQ-8 e os casos AQ-1 e S-3 afetados"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 480
  - id: eval_1
    description: "tipos, contas da pertença e do papel, idioma e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-5, B-6]
    terminal: false
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 40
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

## Bordas

- entrada: história fora das vivas recusa com historia-desconhecida e não grava (tests/unit/sprints-pertenca.spec.ts, eval_1)
- legado: sprints.jsonl sem linhas de pertença e resposta sem membros mostram os cartões (tests/e2e/agile-quadro.spec.ts, eval_2)
- colisao: entrar duas vezes não grava a segunda; tirar e pôr de volta marca depois do começo (tests/unit/sprints-pertenca.spec.ts, eval_1)
- tempo: dias úteis contados do relógio do servidor até o fim da sprint (tests/unit/papel-quadro.spec.ts, eval_1)
- falha: n/a — a falha do POST usa o aviso que a tela já tem, sem caminho novo
- real: n/a — sem eval com dado real; a prévia é conferida depois da entrega

## Papéis
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
