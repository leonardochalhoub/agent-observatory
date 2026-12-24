---
id: T-20261222-tempo-e-custo-acertos
title: "Cartão de tempo e custo igual à amostra: nomes inteiros no celular, setinhas e ordem do detalhe"
titulo: "Acertos do cartão de tempo e custo"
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
  - src/components/TempoECusto.tsx
  - src/components/tempo-e-custo.css
  - tests/e2e/tempo-e-custo-acertos.spec.ts
creates_paths: []
source_note: "F18a tempo-e-custo-acertos"
created: 2026-12-24T18:02:55Z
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
accepted_at: 2026-12-24T18:18:18Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tempo-e-custo-acertos.spec.ts
signed_off: true
signed_off_by: supervisor:Celina
signed_off_at: 2026-12-24T18:08:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5c41a5eba38553f229efdfda38c9b5ac41859283b2bd2eb4620280697a0f4e22
accepted_tier: 1
accepted_attempt_id: 1ccaf2cd-2a8c-4104-9202-9098f8f0f93a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5c41a5eba38553f229efdfda38c9b5ac41859283b2bd2eb4620280697a0f4e22
acceptance_record_digest: sha256:8359edebcb535951f0a133508a59dcd3be32422995d2a7154b02e753e8cfd037
---
Papel: worker Nina | especialista-telas.

# FinOps: três acertos no cartão "Quanto leva e quanto custa" (nome de factory a 390, setinhas e ordem do detalhe)

## Pedido do dono

"eu quero métricas sobre Factories e Tarefas e Execuções, como tempo médio de execução e outras que [...] achem relevantes"

## Behavior
- **B-1** — A 390 px, cada palavra do nome de factory em "Por factory" fica numa linha só, dentro da célula do nome, e nenhum nome quebra no meio da palavra. Na faixa de até 599 px, as colunas de `.tq .fab` passam a `minmax(0, 1fr) 68px 84px 72px`, com gap de 4 px. `.tq .pouco` ("poucas tarefas") continua numa linha e pode avançar sobre o espaço vazio à esquerda, sem encostar em outro texto da linha. Nomes inventados no teste: "Agent Observatorio", "Escola Sem Diploma", "Vagas Autopilot" [pedido: "métricas sobre Factories"].
- **B-2** — "Por factory" e "Como contamos" mostram a setinha de abrir e fechar. A causa é `details > summary { display: flex }` em `src/app/globals.css:347`, que apaga o marcador. A correção fica só no CSS do cartão: `.tq details > summary { display: list-item }`. As alturas não mudam: 24 px na tela larga, 44 px no celular [pedido: "achem relevantes"].
- **B-3** — No detalhe de cada medida, a ordem passa a ser "média {valor} · 9 em cada 10 até {valor} · {n}", como na amostra aprovada (`tests/fixtures/finops-tempo/molde.html`, que monta `média` antes de `9 em cada 10`). O número grande continua sendo o típico. Esta folha troca a ordem que o contrato pai (`T-20261222-tempo-e-custo-na-tela`, B-3) fixava: "9 em cada 10" vinha antes da média [pedido: "tempo médio de execução"].

Os três acertos vêm da amostra aprovada, não de um pedido novo. Os trechos de pedido acima são do pedido do dono que o contrato pai já cita.

## Onde mexer (arquivo e função)
Arquivos fora de `tests/`: 2 (limite de 12): `src/components/TempoECusto.tsx` e `src/components/tempo-e-custo.css`. Dentro de `tests/`: 1 arquivo novo.

1. `src/components/TempoECusto.tsx`, função `Distribuicao` (linha 277): o `Detalhe` de uma medida sem poucas tarefas passa a receber os trechos na ordem `[t("média {valor}", …), t("9 em cada 10 até {valor}", …), quantidade]`. O ramo de poucas tarefas não muda.
2. `src/components/tempo-e-custo.css`:
   - `@media (max-width: 599px)`, regra `.tq .fab` (linha 104): `grid-template-columns: minmax(0, 1fr) 68px 84px 72px; gap: 0 4px;`.
   - Perto da linha 39, junto de `.tq details > summary`: `display: list-item;`.
3. Nada de `src/app/globals.css`: a regra global continua como está; só o cartão a sobrescreve.

Textos novos: n/a. Todas as frases usadas já estão em `src/i18n/finops.json` ("média {valor}", "9 em cada 10 até {valor}", "Por factory", "Como contamos", "poucas tarefas"). Nenhuma chave nova, nenhum arquivo de idioma muda.

## Armadilhas
1. **Coluna de concluídas:** 72 px, como na amostra.
2. **"poucas tarefas" passa da coluna.** Em pt o texto mede 99 px a 12 px, e a coluna de custo tem 84 px (como na amostra). Por isso o texto avança sobre o vazio à esquerda. O AC-1 confere que ele não encosta em outro texto da linha.
3. **Ordem do detalhe é mudança de contrato.** O B-3 do contrato pai fixa a ordem antiga. Os testes do pai usam `toContainText` com cada trecho, então seguem valendo com a ordem nova; nenhum teste pai é editado.
4. **Setinha só pelo `display`.** `display: list-item` restaura o marcador; não mexa na regra global de `details > summary` em `globals.css`, que vale para todos os `details` da aplicação.
5. **Nomes de teste são inventados.** A cena de `comBloco` ganha um `muda` local ao teste (`comNomes`): troca o nome das factories Aurora e Delta e acrescenta uma terceira, cópia da Delta com outro nome. Isso fica só no arquivo novo; `tests/e2e/tempo-e-custo-cena.ts` não muda.

## Contexto
- Cena: `tests/e2e/tempo-e-custo-cena.ts` (`comBloco`, opção `muda`). Medidas de base: tempo com 10 tarefas, típico 60 min (1,0 h), 9 em cada 10 de 240 min (4,0 h), média 118,5 min (2,0 h). Custo: típico US$ 6,00, 9 em cada 10 de US$ 17,63, média US$ 10,12 (101,20 / 10).
- Hooks já existentes, sem hook novo: `details[data-testid="tempo-fabricas"]` (com `> summary`), `.fab:not(.cab)` por linha, `.nome b` com o nome, `details[data-testid="tempo-como"] > summary`, `li[data-medida="tempo"|"custo"] .det`.
- Este contrato depende do contrato de servidor `T-20261222-tempo-e-custo-na-resposta`, como o pai.

## Testes (o que cada arquivo prova)
Arquivo novo em `tests/e2e/`:
- `tempo-e-custo-acertos.spec.ts`: AC-1 (B-1: nomes a 390 px, palavras numa linha, "poucas tarefas" sem encostar, sem rolagem lateral); AC-2 (B-2: `display: list-item` e alturas de 24 px e 44 px); AC-3 (B-3: ordem exata do detalhe a 1272 e a 390).

Testes antigos (`tests/e2e/tempo-e-custo*.spec.ts` e `tests/unit/tempo-e-custo.spec.ts`) continuam como estão. A folha não os edita.

## Goal
Com o FinOps aberto, o cartão "Quanto leva e quanto custa" a 390 px mostra os nomes de factory sem quebrar palavra; "Por factory" e "Como contamos" mostram a setinha de abrir e fechar; e o detalhe de cada medida segue a ordem da amostra aprovada.

## Rótulos
- Nenhum rótulo novo. Os textos da folha já existem em `src/i18n/finops.json`.

## Bordas
- entrada: nome "Agent Observatorio" a 390 px: cada palavra numa linha, sem quebra no meio (tests/e2e/tempo-e-custo-acertos.spec.ts)
- legado: n/a — resposta sem o bloco é coberta pela folha pai (tests/e2e/tempo-e-custo.spec.ts, TC-5b)
- colisao: n/a — esta folha não troca período nem factory; a colisão é da folha pai (tests/e2e/tempo-e-custo-filtros.spec.ts)
- tempo: n/a — nenhum número muda; só a ordem do texto do detalhe (tests/e2e/tempo-e-custo-acertos.spec.ts, AC-3)
- falha: n/a — o estado de erro é o da página, que já tem os testes dela
- real: n/a — o repositório é público; os nomes do teste são inventados ("Agent Observatorio", "Escola Sem Diploma", "Vagas Autopilot")

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 npm run typecheck &&
    timeout 120 nice -n 10 npx vitest run tests/unit/static.spec.ts --maxWorkers=2; } 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" &&
    npm run build &&
    flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tempo-e-custo-acertos.spec.ts; } 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e varredura estática do componente e do CSS (guarda; não prova B-n sozinho)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "o cartão a 390 e 1272: palavras dos nomes numa linha, setinhas (list-item) com alturas 24 e 44, ordem média · 9 em cada 10 · quantidade"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: false
    expected_duration_sec: 240

retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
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
eval_1
eval_2
```

## Papéis
- supervisor: Celina | agentspec:architect:genai-architect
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
