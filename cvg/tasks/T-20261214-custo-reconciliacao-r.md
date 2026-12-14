---
id: T-20261214-custo-reconciliacao-r
title: "FinOps: diferença do cost-state com número e fonte; tabela de tokens sem execução"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []
supersedes: (none)
touches_paths:
  - src/server/metrics.ts
  - src/components/Finops.tsx
  - tests/e2e/finops-tabela.spec.ts
  - tests/unit/dados.spec.ts
creates_paths: []
tests:
  paths:
    - tests/unit/dados.spec.ts
    - tests/e2e/finops-tabela.spec.ts
source_note: "Folha custo-reconciliacao-r (S), refaz a folha estacionada. Dono: a cota do Codex acabou; sem juiz, decisão do dono em 2026-12-14."
created: 2026-12-14T17:00:00Z
tags: [v1, finops]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T17:02:59Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c660f877c484d0715d4f4cf1f66e019ebccb150a7c1acadfa6be3a7bedaf9742
---

# "FinOps: diferença do cost-state com número e fonte; tabela de tokens sem execução"

> **Why:** a aba FinOps mostra só "Há diferença entre o painel e o cost-state do Claude Code.", sem número nem fonte. Diagnóstico de dezembro (só leitura): 452 execuções com diferença; em 446 o painel está abaixo do cost-state; sessões vivas têm o cost-state atrasado; cerca de 187 M de cache_read existem só no cost-state.

---

## Pedido do dono

- A diferença tem de ficar visível, com número e fonte.
- o total do painel conta só o que tem fonte.
- O botão 'ver a fonte' abre a lista das execuções com diferença, no máximo 30 visíveis e o resto recolhido.
- na tabela de tokens, o dia sem execução mostra 'nenhuma execução · 0 tokens' no lugar de 'US$ 0,00'
- A tabela de custo continua com 'nenhuma execução · US$ 0,00'.
- Não mexa no cartão nem na aba Linha do tempo.
- Não mostre conteúdo de mensagem.

---

## Goal

Na aba FinOps, a diferença entre o painel e o cost-state do Claude Code aparece com número e fonte (período e projeto escolhidos), com o botão "ver a fonte"; e a tabela de tokens mostra "nenhuma execução · 0 tokens" no dia sem execução. Pronto quando a eval_1 passa.

## Open Questions

Nenhuma em aberto. Decisões tomadas pelo worker, registradas no contexto: frases com sinal cost-state menos painel; sessão viva = `status` "running"; execução sem chamada no recorte não tem data e fica fora (pendência no relatório).

## Context

Parta do diff pronto em `factory/substituidas/custo-reconciliacao-c2.patch` (`git apply -3 factory/substituidas/custo-reconciliacao-c2.patch`; se o comando for negado ou não aplicar, leia o arquivo e faça as mesmas edições com Edit). Depois acrescente o `data-testid="cost-state-row"` no `<tr>` de cada linha da lista (B-8).

Leia antes: `src/server/metrics.ts` (`costStateChecks`, `finops`, `metric`, `calls`), `src/components/Finops.tsx` (`Rows`, `idleText`, aviso de `quality`), `src/components/Capped.tsx`, `tests/unit/helpers.ts`, `tests/unit/dados.spec.ts` (casos de `costStateChecks`, que NÃO mudam), `tests/e2e/finops-tabela.spec.ts`.

Regras que valem aqui:
- Diferença de uma execução = cost-state (soma de `cost_state` por execução, em US$ e tokens) menos o painel (chamadas do recorte, US$ nano). Sinal: cost-state menos painel. Só entra execução com painel não-nulo (regra atual de `costStateChecks`: sem preço, `app` é `null`, nunca 0).
- Recorte: a execução entra se tiver chamada no período e no projeto escolhidos (`inRange` de `finops`), como hoje.
- "Viva" = `status === "running"` da execução (mesmo critério de `summary()`).
- Em `quality`, o contrato novo é `costState: { over: { runs, usd, tokens }, behind: { runs, usd }, rows }`, com US$ em float e tokens em inteiro. `over` = execuções com cost-state acima do painel, viva ou não. `behind` = execuções vivas com painel acima do cost-state (usd negativo). Cada linha de `rows`: `{ id, project, models, usd, tokens, live, costState, transcript }`, com `usd` e `tokens` = cost-state − painel, `costState` = `arquivo:linha` do registro cost-state, `transcript` = `arquivo:linha` da primeira chamada do painel. Ordem: |usd| decrescente.
- Frases do aviso (só as que têm número diferente de zero):
  - "O cost-state do Claude Code registra +US$ X (Y tokens) a mais em N execuções, sem registro nos arquivos locais. O total acima conta só o que tem fonte."
  - "Em M sessões ainda abertas o cost-state está atrasado (−US$ Z)."
  - Formato: US$ em pt-BR, 2 a 4 casas (`0,001`, `19,70`); singular "execução" quando N = 1 e "sessão" quando M = 1.
- Botão "ver a fonte": abre a lista de `rows` com `Capped` (30 à vista, o resto recolhido). Colunas: id, projeto, modelo(s), diferença US$, diferença tokens, linha do cost-state, linha do transcript. Sem conteúdo de mensagem.
- Tabela de tokens (`Rows` dos tokens): balde ou total sem execução mostra "nenhuma execução · 0 tokens". A tabela de custo mantém "nenhuma execução · US$ 0,00". O tooltip dos gráficos NÃO muda (os e2e de `grafico-interativo` continuam como estão).

Não toque em cartão, linha do tempo, rotas novas, nem em outros arquivos de `src/components/`.

---

## Behavior

- **B-1** — `finops()` devolve `quality.costState` com `over`, `behind` e `rows` conforme o contrato acima, no período e no projeto pedidos, e sem execução fora do recorte [pedido: "A diferença tem de ficar visível, com número e fonte."]. Tabela de casos em `tests/unit/dados.spec.ts`: nenhuma diferença (a linha some), só painel abaixo, só sessão viva, os dois sentidos, filtro de projeto sem diferença, período sem execução.
- **B-2** — O aviso de `quality` troca a frase genérica pelas frases com número, sem somar um sentido no outro; o total do painel continua o mesmo [pedido: "o total do painel conta só o que tem fonte."]. Testes: CR-1 e CR-2 em `tests/e2e/finops-tabela.spec.ts`.
- **B-3** — O botão "ver a fonte" abre a lista de execuções com diferença, no máximo 30 à vista e o resto recolhido, com id, projeto, modelo, diferença em US$ e em tokens e as duas linhas de fonte [pedido: "O botão 'ver a fonte' abre a lista das execuções com diferença, no máximo 30 visíveis e o resto recolhido."]. Teste: CR-1 (linha de `bill-login` com `bill-login.jsonl:`).
- **B-4** — Na tabela de tokens, o balde sem execução mostra "nenhuma execução · 0 tokens" [pedido: "na tabela de tokens, o dia sem execução mostra 'nenhuma execução · 0 tokens' no lugar de 'US$ 0,00'"]. Teste: `FT-tokens sem execução` em `tests/e2e/finops-tabela.spec.ts` (atualizado).
- **B-5** — A tabela de custo continua com "nenhuma execução · US$ 0,00" [pedido: "A tabela de custo continua com 'nenhuma execução · US$ 0,00'."]. Teste: `FT-custo sem execução` em `tests/e2e/finops-tabela.spec.ts` (sem mudança).
- **B-6** — Cartão e aba Linha do tempo não são tocados [pedido: "Não mexa no cartão nem na aba Linha do tempo."]. Garantia: `touches_paths` não inclui nenhum arquivo deles (gate BLAST_RADIUS do aceite) e o diff não altera `src/components/` fora de `Finops.tsx`.
- **B-8** — Cada linha da lista "ver a fonte" (`<tr>`) leva `data-testid="cost-state-row"`, que nenhum outro elemento da aba usa [pedido: "A diferença tem de ficar visível, com número e fonte."]. Teste: CR-1 (uma única linha com `bill-login.jsonl:`).
- **B-7** — A lista não mostra conteúdo de mensagem: só id, projeto, modelo, números e caminho:linha [pedido: "Não mostre conteúdo de mensagem."]. Teste: CR-1 (a linha tem `bill-login.jsonl:` e nenhum texto de mensagem da fixture, `pedido sintético de cobrança`).

---

## Bordas

- entrada: filtro de projeto sem diferença e período sem execução devolvem `rows` vazio e contagens zero — tests/unit/dados.spec.ts (filtro de projeto sem diferença; período sem execução)
- legado: execução com cost-state e uma chamada sem usage segue com painel `null` — tests/unit/dados.spec.ts (costStateChecks, caso "vazia" e "depois", inalterados)
- colisao: o recorte é por id da execução, não por nome; nomes de projeto repetidos já são rotulados pelo `projectLabels` existente — n/a — o recorte é por id, e o rótulo tem teste em tests/e2e/finops.spec.ts
- tempo: o recorte usa o mesmo `periodRange` da FinOps; virada de dia e fuso não mudam — n/a — reusa o período existente, sem lógica nova de data
- falha: só leitura do banco, nenhuma gravação nova — n/a — sem escrita
- real: o dado real não entra em fixture nem em git; a conferência no dado real acontece na prévia depois do merge — n/a — dado real fora do git

---

## Papéis

- supervisor: Teo | agentspec:architect:genai-architect
- worker: Dara | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Success Criteria

```bash
# eval_1: B-1 a B-8
eval_1() {
  (
    set -e
    export PATH="$HOME/miniconda3/envs/dev-env/bin:$PATH"
    export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
    npm run typecheck
    npm run build
    npx vitest run tests/unit/dados.spec.ts
    npx playwright test tests/e2e/finops-tabela.spec.ts --max-failures=1
  )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: tipos, build, unidade dos casos, e2e do aviso e da tabela de tokens
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 900

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Ciclo anterior

- causa: a folha estacionada falhou duas vezes. Ciclo 1: o localizador do CR-1 casava duas linhas (defeito do teste). Ciclo 2: o `TMPDIR` longo do loop quebrava o socket do tsx (`listen EINVAL`), e 10 testes de unidade falhavam só no loop.
- correcao: CR-1 localiza a linha pelo `data-testid="cost-state-row"`; `vitest.config.ts` usa `/tmp` quando o `TMPDIR` é longo. O executor parte do diff já pronto do ciclo 2, aplicado sobre a base nova.
- skill: lição para o relatório (fabrica-licoes, não editado nesta folha).

---

## Rollback Plan

`git checkout -- src/server/metrics.ts src/components/Finops.tsx tests/e2e/finops-tabela.spec.ts` e remover os dois testes novos. Não há dado migrado nem mudança de banco.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por ciclo (via `folha.py fim`, sem `--aceita`). Sem juiz: cota do Codex esgotada, decisão do dono em 2026-12-14; o juiz listado em Papéis não é chamado.

---

## Anti-Patterns

- **Não afrouxe asserção de teste.** Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não mude os casos existentes de `tests/unit/dados.spec.ts`** (só acrescente o `describe("custo-reconciliacao")` no fim) **nem o tooltip de `grafico-interativo`.** Os valores de lá são contrato.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/fabrica, ~/fabrica-uso, ~/.claude, ~/.codex, config do Orca, src/components/ fora de Finops.tsx, tests/e2e/grafico-interativo.spec.ts
