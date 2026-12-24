---
id: T-20261222-finops-tres-cartoes-c2
title: "O FinOps mostra o cartão Por factory, o filtro Factory e a fonte dos preços"
titulo: "Três cartões, filtro Factory e fonte dos preços"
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
  - src/components/Finops.tsx
  - src/components/Barras.tsx
  - src/components/UltimasOperacoes.tsx
  - src/components/barras.css
  - src/app/globals.css
  - src/components/operacoes.css
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a finops-tres-cartoes"
created: 2026-12-24T06:26:10Z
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
accepted_at: 2026-12-24T07:08:00Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lívia
signed_off_at: 2026-12-24T06:52:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:92e01f07fef985a18edc8cdf0b22e1e44a432bbf4a6988593b87ce948afa8736
accepted_tier: 1
accepted_attempt_id: e8dd6358-c6bb-4519-addc-02904318f6fc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:92e01f07fef985a18edc8cdf0b22e1e44a432bbf4a6988593b87ce948afa8736
acceptance_record_digest: sha256:0b3528213b3f23d480ead75fc13fb087587103c393434ca15149634fc6aa36c8
---
Papel: worker Alma | especialista-telas.

# FinOps: cartão Por factory, filtro Factory e a fonte dos preços

## Pedido do dono
"em finops nesta parte, pode colocar um terceiro, diminuindo os outros dois. Um por consumo por fábrica" (23/12, 13:53) e "quero que tenha o link das origens da fonte da verdade" e "de outros modelos usados como antigravity?" (23/12, 14:22). A parte 1 (`gasto-por-factory`) entrega os dados; esta parte é a tela.

## Behavior
- **B-1** — O FinOps tem um terceiro cartão, "Por factory", no mesmo desenho dos outros dois: nome, valor, fatia do total e barra [pedido: "pode colocar um terceiro, diminuindo os outros dois"].
- **B-2** — Cada factory com gasto no período aparece, da mais cara para a mais barata, sem agrupar em "Outros". O que não é de nenhuma factory aparece por último, "Sem factory", com um filete acima, na mesma escala de barra das outras, mesmo quando é a maior [pedido: "Um por consumo por fábrica"].
- **B-3** — O nome aparece inteiro nos três cartões: quebra em linhas, nunca com reticências. No cartão novo, a palavra "Factory" não fica na frente do nome. O valor e a fatia ficam na primeira linha, ao lado do nome, sem encolher nem descer; o tamanho da letra do nome não muda. [pedido: "pode colocar um terceiro"].
- **B-4** — Os três cartões ficam lado a lado a partir de 1200 px, com a mesma altura; de 900 a 1199 px, o de factory ocupa a linha de baixo inteira; abaixo de 900 px, um por linha [pedido: "pode colocar um terceiro, diminuindo os outros dois"].
- **B-5** — Em "Últimas operações" há o filtro "Factory", entre "Ordem" e "Projeto", com as factories por nome e "Sem factory" no fim. Ele vale junto com papel, modelo, busca e cobrança; "Limpar filtros" limpa também este; com uma factory só no período, o filtro não aparece [pedido: "um por consumo por fábrica"].
- **B-6** — A fileira de filtros cabe numa linha a 1272 px (sete campos), tem quatro por linha de 900 a 1099 px, e a 390 px a busca ocupa a linha inteira com os outros em pares, com 44 px de altura. Nenhum campo fica sozinho e esticado [pedido: "Um por consumo por fábrica"].
- **B-7** — Embaixo da frase do topo, uma linha com o link da tabela oficial de cada empresa, Anthropic e OpenAI, com a data em que foi conferida. O link abre em outra aba [pedido: "quero que tenha o link das origens da fonte da verdade"].
- **B-8** — A linha diz que cada modelo usa a tabela da sua própria empresa, e o que ainda não entra na conta: Antigravity e Grok [pedido: "de outros modelos usados como antigravity?"].
- **B-9** — Endereço e data vêm de `config/prices.json`. Com as datas de uma empresa diferentes, aparece o intervalo ("de 12 a 22/12/2026"). Trocar o arquivo muda a linha sem mexer no código [pedido: "quero que tenha o link das origens da fonte da verdade"].

## Onde mexer (arquivo e função)
- `src/components/Finops.tsx`: o terceiro `Barras` com `id="finops-tabela-factory"` e título "Por factory", ao lado dos outros dois (linhas 370 a 374), com a linha das fontes logo depois da frase "Equivalente em API (estimativa)..." (linha 290). Testid da linha: `finops-fontes`.
- A `Barras` não agrupa em "Outros" para este cartão: passe como propriedade (a `maiores` de `src/lib/barras.ts` agrupa a partir de sete linhas). Sem duplicar o componente. "Sem factory" é a última linha fixa.
- `src/components/UltimasOperacoes.tsx`: o `Campo` "Factory" entre "Ordem" e "Projeto", e a fileira de filtros (linhas 270 a 300).
- Lógica de filtro e opções: já pronta na base (`src/lib/operacoes.ts`, parte 1). Não mexer nela: `Filtro.factory`, `filtra` e `opcoes(lista, nomes)` (que devolve `factories: {key, nome}[]`) vêm de lá.
- Tradução: os textos novos entram em `src/i18n/principal.json` (com `es` e `en`), sem repetir a chave.

## Decisões de teste (respostas do coordenador)
- "Sem factory" é o `nome` que vem de `byFactory[]` (a parte 1 entrega esse nome).
- O cartão por factory reusa `Barras`: tem o que os outros dois têm. Se eles têm "Ver como tabela", ele também.
- A página do FinOps não é traduzida nesta tarefa: texto novo segue o que `Finops.tsx` faz hoje.
- Os testes de tela simulam `/api/finops` com `page.route` (`tests/e2e/finops-tres-cartoes.spec.ts`, em `draft-b/e2e/`): não dependem do servidor da parte 1. Quando a parte 1 estiver mergeada, uma rodada contra o servidor real é desejável, mas não é o que o contrato exige.
- A-7 (desempenho) é da supervisora. FLE-5 (hashes em `finops-leve.spec.ts`) é da parte 1.
- O caso de 1272 × 649 usa `deviceScaleFactor` 1.5. As contas estão em CSS px: 1 px de aparelho é 0,67 px de CSS, e a tolerância de 1 a 2 px de CSS cobre isso.

## Contas dos testes (CSS px)
- Miolo = janela − 2 × 17 (borda e respiro). A 1272: 1238.
- Filtros a 1272: Buscar 243, os outros seis 150, vão 16: 243 + 6 × 150 + 6 × 16 = 1238 = miolo. Confere com o anexo B.
- Barra de factory: fatia = valor / 3000 × 100 (3000 é o maior valor, "Sem factory"): 40, 30, 10, 6,67, 3,33, 1,67, 0,33, 100. Tolerância de 1 ponto.
- Conta do filtro Aurora: 600 + 600 = US$ 1.200,00, igual à linha Aurora do cartão.
- Dúvida: o anexo B diz "três pares de 158" a 390 px. Com a busca na linha inteira, 390 − 34 = 356, e dois campos de 158 com vão 16 dão 332, não 356. O teste de 390 px confere só que os pares têm a mesma largura e 44 px de altura; o número 158 fica para a supervisora confirmar.

## Armadilhas
- Não repita o endereço ou a data no código. A tela lê `fontes` da resposta de `/api/finops` (`empresa`, `url`, `de`, `ate`).
- `tests/e2e/operacoes-acabamento.spec.ts`, `finops-barras.spec.ts` e `finops-dias.spec.ts` já foram ajustados no `testes.patch` (OA-1, OA-6, BA-7, D-10). Aplique o patch sempre: a parte 1 já está pronta na base desta folha.
- `tests/integration/finops.spec.ts` é da parte 1 (ordem do coordenador): não entra no patch desta parte.
- `tests/unit/finops-leve.spec.ts` (FLE-5) guarda um hash por bloco da resposta: `byFactory` e `fontes` entram com o hash medido na parte 1. Não é desta parte.
- Os testes das telas usam o `.next` compilado: `npm run build` antes do e2e.
- Dados de teste são inventados (Aurora, Basalto, Cedro, Delta, Estuário, Farol, Gávea); nunca as factories do dono.

## Context
Testes antigos ajustados (em `draft-b/testes.patch`): OA-1 (sete campos, 1272 numa fileira, 984 quatro por linha), OA-6 (busca na linha inteira e três pares), BA-7 (três cartões, nome quebra em duas linhas sem reticências), D-10 (ordem com "finops-tabela-factory"). A tarefa 265 já está no `painel-v1`.

## Ciclo anterior

- causa: TC-3 sem segundo projeto e BA-7 pedia duas linhas para 92 letras
- correcao: dois testes corrigidos e o valor na primeira linha cobrado
- skill: conferir na conta que o caso inventado cabe no que o teste pede

## Goal
O dono vê, lado a lado, quanto custou cada modelo, cada projeto e cada factory, com o mesmo total, e vê de onde vem o preço de cada empresa.

## Mensagens esperadas na base
- Os testes novos falham na base por falta do cartão e do filtro: `getByTestId("finops-tabela-factory")` sem elemento; `getByRole("combobox", {name: "Factory"})` sem elemento; `getByTestId("finops-fontes")` sem elemento.
- OA-1 e OA-6 e BA-7 falham na base pelo motivo novo (sete campos e três cartões).

## Rótulos
- texto novo: "Por factory", "Factory", "Sem factory", "Cada modelo usa a tabela da sua empresa", "conferida em", "conferida de", "Antigravity e Grok ainda não entram na conta"

## Bordas
- entrada: nenhuma factory no período (cartão com a linha "Sem factory" só, ou sem linha de factory); nome com 60 letras sem espaço (quebra com `overflow-wrap: anywhere`) (tests/e2e/finops-tres-cartoes.spec.ts, TC-2 e TC-6, eval_2)
- legado: fontes com a mesma data nas duas empresas (sai "conferida em", sem intervalo); datas diferentes (sai o intervalo) (tests/e2e/finops-tres-cartoes.spec.ts, TC-5 e TC-6, eval_2)
- colisao: filtro Factory com busca e papel ao mesmo tempo, e "Limpar filtros" com o filtro escolhido (tests/e2e/finops-tres-cartoes.spec.ts, TC-3, eval_2)
- tempo: período sem chamada (a linha das fontes continua, com a mesma altura) (tests/e2e/finops-tres-cartoes.spec.ts, TC-6, eval_2)
- falha: `fontes` vazio ou ausente (a linha não aparece e a página não quebra) (tests/e2e/finops-tres-cartoes.spec.ts, TC-6, eval_2)
- real: a 1272 × 649, 1440, 984 e 390, nos dois temas, com o total do topo igual ao de cada cartão (tests/e2e/finops-tres-cartoes.spec.ts, TC-1 e TC-2, eval_2)
## Success Criteria

```bash
# eval_1: typecheck, a fonte dos preços sem endereço no código, e a unidade do filtro já existente (até 2 min)
eval_1() {
  set -o pipefail; cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 npx vitest run tests/unit/finops-fonte.spec.ts && timeout 120 npx vitest run tests/unit/operacoes.spec.ts
}
# eval_2: as telas do FinOps, os testes novos e os antigos ajustados, num só comando com o lock do navegador
eval_2() {
  set -o pipefail; cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib && npm run build 2>&1 | tail -20 && git checkout -q -- next-env.d.ts 2>/dev/null; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/finops-tres-cartoes.spec.ts tests/e2e/operacoes-acabamento.spec.ts tests/e2e/finops-barras.spec.ts tests/e2e/finops-dias.spec.ts -g "TC-|OA-1:|OA-6:|BA-7:|D-10:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a fonte dos preços sem endereço no código e a unidade do filtro (até 2 min)"
    runnable: bash
    check_type: deterministic
    verifies: [B-9, B-5]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "os três cartões, o filtro Factory, a fileira de filtros, a linha das fontes e os antigos ajustados na tela (e2e, -g)"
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
eval_2
```

## Papéis
- supervisor: Lívia | agentspec:architect:genai-architect
- worker: Alma | especialista-telas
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
