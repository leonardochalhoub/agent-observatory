---
id: T-20261214-cartao-papel-c2
title: "Papel e especialista de cada agente no cartão e no nó, com a fonte"
status: ready
format_version: 3
profile: standard  # lite | standard | full — scales required zones to effort/blast-radius (see docs/concepts/profiles.md)
effort: S
budget_iterations: 2
agent: claude
parent: (none)
depends_on: []

touches_paths:
  - src/components/AgentCard.tsx
  - src/components/Graph.tsx
  - src/server/db.ts
  - src/server/derive.ts
  - src/server/ingest.ts
  - src/server/adapters/types.ts
  - src/server/adapters/fabrica.ts
  - src/server/metrics.ts
  - tests/e2e/cartao-agente.spec.ts
creates_paths:
  - src/lib/papel.ts
  - src/server/papel.ts
  - tests/unit/papel.spec.ts
  - tests/unit/papel-ingestao.spec.ts
  - tests/e2e/cartao-papel.spec.ts
tests:
  paths:
    - tests/unit/papel.spec.ts
    - tests/unit/papel-ingestao.spec.ts
    - tests/e2e/cartao-papel.spec.ts
source_note: "papel e especialista do agente (worker, juiz, supervisor, executor, subagente) com a fonte de cada valor; sem texto livre; 'não declarado' quando nenhuma fonte estruturada diz"
created: 2026-12-14T15:44:59Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)  # optional vendor-neutral backlink: <tracker>:<reference>
execution_backend: claude
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T15:46:16Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c3bd6f3c18168e5d02f1639172a531386c95a2607a2edfdfd5a77b7938e10558
---

# "Papel e especialista de cada agente no cartão e no nó, com a fonte"

> **Why:** o dono quer saber qual é o agente de cada worker, e nenhum agente pode aparecer sem nome e sem papel. Hoje o nó chama de "worker" qualquer filho sem papel, e o cartão não mostra o especialista. A regra é só fonte estruturada: nada de inferir por texto livre (isso já custou quatro refações nesta fábrica).

---

## Goal

Cada cartão (hover/foco) e cada nó do grafo mostram "papel: <papel>" e "especialista: <nome> (<catálogo>)", ou "não declarado" quando nenhuma fonte estruturada diz. O botão "ver a fonte" de cada valor mostra de onde ele veio. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

**Fontes, em ordem de prioridade (1 antes de 2, 2 antes de 3, 3 antes de 4). Cada valor (papel e especialista) pega a de menor número que tiver valor.**

| Fonte | Dado estruturado | Papel no cartão | Especialista no cartão |
|---|---|---|---|
| (1) | `subagent_type` do input da chamada `Agent` ou `Task` no transcript do pai, casada pelo `tool_use_id` do subagente (`meta.json`) | subagente | o `subagent_type`, como veio |
| (2) | `run.role` do Converge e da Fábrica: `supervisor`, `executor`, `judge` | supervisor, executor, juiz | juiz com engine: `avaliador <Engine>` (engine = `judge` do medidor, capitalizado: `avaliador Codex`); os outros: nenhum |
| (3) | `agentes` do `factory/runs.jsonl`, gravado na coluna `declarado` da execução; entrada de mesmo papel (worker ↔ executor, juiz ↔ judge, supervisor ↔ supervisor) | nenhum (o papel já vem da (2)) | o `especialista` da entrada |
| (4) | `role` gravado no banco para os demais: nome do bot do Orca (execução `bot`) e subagente sem chamada do pai | bot → worker; subagente → subagente | o role, como veio |
| nenhuma | — | não declarado | não declarado |

**Catálogo de origem** (pelo nome, ou pela fonte quando a fonte já diz):
- prefixo `agentspec:` → AgentSpec
- `claude-best-practices-specialist` → Mirante
- `general-purpose`, `Explore`, `Plan`, `statusline-setup`, `claude-code-guide`, `web-fetch` → embutido do Claude Code
- fonte (2), `avaliador …` → Converge/Fábrica
- qualquer outro nome → outro (definido no projeto ou fora dos catálogos conhecidos)

**Texto no cartão:** "papel: <papel>"; "especialista: <nome> (<catálogo>)"; sem valor, "não declarado" (sem botão de fonte).

**Módulo puro** `src/lib/papel.ts` (sem I/O, usado no servidor e no cliente). Contrato:
- tipos `Papel` (`supervisor | worker | juiz | executor | subagente`), `Fonte` (`"1" | "2" | "3" | "4"`), `Catalogo`, `Entrada` (`kind`, `source`, `role`, `name`, `subagentType`, `declarado`);
- `candidatos(entrada)` devolve `{ papel: {fonte: valor}, especialista: {fonte: valor} }` com a tabela acima;
- `resolve(cands)` escolhe por fonte e devolve `{ papel, papelFonte, especialista, especialistaFonte, catalogo }`, com `null` onde não há valor;
- `catalogOf(valor, fonte)`, `papelRotulo(papel)`, `especialistaRotulo({especialista, catalogo})`, `TEXTO_FONTE` (uma frase por fonte, para a janela da fonte).

**Derivação no banco** `src/server/papel.ts` (`deriveAgentes(db)`), chamada por `derive.ts` a cada leitura, depois que os papéis do Orca e do juiz já estão gravados. Grava em cada `run`: `papel`, `especialista`, `catalogo` e `fontes` (JSON: `{"papel": {"fonte","path","line","lido"} | null, "especialista": {...} | null}`). O local de cada valor é: fonte (1) → a linha da chamada `Agent` no transcript do pai (`event.src_path`, `event.src_line`, `event.read_at`); as demais → `src_path`, `src_line`, `read_at` da própria execução.

**Migração** `src/server/db.ts`: banco com `user_version` menor que 3 ganha as colunas `papel`, `especialista`, `catalogo`, `fontes`, `declarado` (`ALTER TABLE run ADD COLUMN`, só as que faltam), sem perder linhas.

**Ingestão da Fábrica** `src/server/adapters/fabrica.ts`: cada linha do medidor leva `agentes` nas execuções de supervisor, executor e juiz daquela tentativa. `src/server/ingest.ts` grava em `declarado` (JSON) quando a linha traz `agentes`.

**Consulta de procedência** `src/server/metrics.ts`: `sources()` responde `field=papel` e `field=especialista` com `runs=<id>`: a regra vem de `TEXTO_FONTE[fonte]` e o item vem de `fontes`. `FIELD_RULES` não muda para esses dois campos.

**Cartão e nó** (`src/components/AgentCard.tsx`, `src/components/Graph.tsx`): o cartão mostra as duas linhas, e o valor de papel e de especialista é um `Num` (botão "ver a fonte", `data-field`). O nó do grafo mostra as mesmas duas linhas no lugar do rótulo fixo `ROLE` (supervisor/juiz/worker), com o mesmo texto. O cartão de juiz (`judge-detail`) usa a mesma função.

**Fora deste spec:** a aba FinOps, a aba "Linha do tempo" (testid `tab-linha`), a lista de execuções (não repete papel nem especialista), o `spans.ts`, o `pricing.ts`, a temperatura do cartão (já feita em T-20261214-cartao-temperatura-c2).

---

## Pedido do dono

Quero saber qual é o agente do worker; se for SQL Specialist, deve aparecer. Não podem existir agentes sem nomes, sem papéis bem definidos. Temos agentes do AgentSpec, do Mirante e outros do GitHub.

---

## Behavior

- **B-1** [pedido: "Quero saber qual é o agente do worker"] — `candidatos` e `resolve` em `src/lib/papel.ts` seguem a tabela do Context: cada valor pega a fonte de menor número com valor; sem nenhuma fonte, `papel` e `especialista` são `null`. Testes em `tests/unit/papel.spec.ts`, uma linha da tabela por `describe` ou `it`.
- **B-2** [pedido: "se for SQL Specialist, deve aparecer"] — o especialista vindo da fonte (1), (3) ou (4) aparece com o nome completo, sem trocar por papel genérico. Ex.: `agentspec:data-engineering:sql-optimizer` aparece como está, com catálogo AgentSpec. Testes em `tests/unit/papel.spec.ts` (catálogo por nome) e `tests/e2e/cartao-papel.spec.ts` (texto na tela).
- **B-3** [pedido: "Não podem existir agentes sem nomes, sem papéis bem definidos"] — todo nó e todo cartão mostram "papel: …" e "especialista: …" (com catálogo, ou "não declarado"). Nenhum nó cai no rótulo padrão "worker" sem fonte. Testes em `tests/e2e/cartao-papel.spec.ts` ("sem papel nem especialista na API, o nó e o cartão dizem não declarado") e `tests/unit/papel.spec.ts` ("nenhuma fonte").
- **B-4** [pedido: "Temos agentes do AgentSpec, do Mirante e outros do GitHub"] — o catálogo de origem segue a regra do Context: prefixo `agentspec:` → AgentSpec; `claude-best-practices-specialist` → Mirante; nomes embutidos → embutido do Claude Code; juiz da Fábrica → Converge/Fábrica; o resto → outro. Testes em `tests/unit/papel.spec.ts` ("catálogo de origem pelo nome e pela fonte").
- **B-5** [pedido: "Não podem existir agentes sem nomes, sem papéis bem definidos"] — `deriveAgentes` grava em cada execução `papel`, `especialista`, `catalogo` e `fontes` (fonte e local de cada valor). Um banco da versão 2 ganha as colunas sem perder linhas. Testes em `tests/unit/papel-ingestao.spec.ts`.
- **B-6** [pedido: "Quero saber qual é o agente do worker"] — o botão "ver a fonte" do especialista e do papel, no cartão, abre a janela de procedência (`data-testid="provenance"`) e o cartão continua aberto. A janela mostra a regra da fonte e o local `arquivo:linha`. Teste em `tests/e2e/cartao-papel.spec.ts` ("ver a fonte do especialista").
- **B-7** [pedido: "Não podem existir agentes sem nomes, sem papéis bem definidos"] — o juiz da Fábrica com engine Codex mostra "papel: juiz" e "especialista: avaliador Codex (Converge/Fábrica)", mesmo quando o medidor declara outro especialista para o juiz (prioridade (2) sobre (3)). Teste em `tests/unit/papel.spec.ts` ("(2) vence (3)").
- **B-8** [pedido: "Temos agentes do AgentSpec, do Mirante e outros do GitHub"] — o adaptador da Fábrica leva `agentes` do medidor até a coluna `declarado`, e a fonte (3) só entra quando a entrada tem o mesmo papel da execução. Teste em `tests/unit/papel.spec.ts` ("registro de outro papel não casa"); a leitura real do medidor é conferida na prévia (ver `real` em Bordas).

---

## Bordas

- entrada: `tests/unit/papel.spec.ts` ("subagent_type em branco", "registro de outro papel não casa", "nenhuma fonte")
- legado: `tests/unit/papel-ingestao.spec.ts` ("banco da versão 2 ganha as colunas novas e mantém as execuções que já tinha")
- colisao: `tests/unit/papel.spec.ts` ("conflito entre fontes: vence a de número menor", "(1) vence (4)", "(2) vence (3)")
- tempo: n/a — a tabela não depende de data nem de fuso; cada leitura recalcula tudo a partir do banco, então a ordem das leituras não muda o resultado
- falha: n/a — a derivação só lê e grava colunas, sem I/O externo; chamada que não lê como JSON cai para a fonte (4) ou para não declarado
- real: n/a — a conferência com o medidor e o banco reais é feita na prévia, depois do merge, fora do gate; a cobertura por fonte sai no relatório

---

## Papéis

- supervisor: Ceres | agentspec:architect:genai-architect
- worker: Hermes | agentspec:python:python-developer
- juiz: Argos | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o e2e `tests/e2e/cartao-papel.spec.ts` procurava os nós `tree-worker-wt` e `tree-w1`, que não estão na árvore de `?run=tree-main` (o worker é de outro projeto, e o id de subagente é `agent-<agentId>`). Os dois testes falharam nas duas tentativas do c1 (eval_1 vermelho, "no progress 2/2"). Typecheck, build, os 172 unitários e os 28 da tabela passaram no worktree do c1.
- correcao: o id do nó passa a `agent-tree-w1` (subagente de tree-main) nas duas ocorrências. Asserções, tabela, Behavior e eval ficam iguais. Com a correção, cartao-papel, cartao-agente, detalhe-abas e grafo-tela passam (15/15) no worktree do c1, antes do bind do c2.
- skill: não editada em ~/fabrica (instrução do dono: a lição vai no relatório). Lição: teste e2e novo confere o id do nó contra o fixture real antes do bind (subagente é `agent-<id>`).

## Success Criteria

Checkout limpo não tem build: o eval roda `npm run build` antes de qualquer teste. Cada arquivo de teste novo tem comando próprio, para que a ausência dele faça o eval falhar.

```bash
# eval_1: B-1 a B-8
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run tests/unit/papel.spec.ts && npx vitest run tests/unit/papel-ingestao.spec.ts && npm test && npx playwright test cartao-papel.spec.ts --max-failures=2 && npx playwright test cartao-agente.spec.ts detalhe-abas.spec.ts grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de cartao-papel (build, tipos, tabela fonte→texto com arquivo obrigatório, ingestão com migração e e2e do cartão, do nó e da janela da fonte)
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 1200

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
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
    model: haiku
    effort: xhigh
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout -- <caminho>`) e apagar `src/lib/papel.ts`, `src/server/papel.ts`, `tests/unit/papel.spec.ts`, `tests/unit/papel-ingestao.spec.ts` e `tests/e2e/cartao-papel.spec.ts`; voltar ao commit do bind.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por folha, pelo `folha.py fim`, com `agentes` do Papéis acima.

---

## Anti-Patterns

- **Não apague nem afrouxe teste.** Os três arquivos de teste novos são o contrato; a única expectativa já existente que pode mudar é a do rótulo do nó em `cartao-agente.spec.ts`, e só se ela afirmar o rótulo antigo.
- **Não infira papel ou especialista por texto livre** (prompt, "Papel:" do início do spec, descrição, nome do arquivo). Só as fontes (1) a (4).
- **Não invente valor para o "não declarado".** Sem fonte, o texto é "não declarado".
- **Não repita o papel ou o especialista em outra parte da tela** (lista de execuções, FinOps, Linha do tempo).
- **Não faça commit, push nem remoto** (o commit é do supervisor, por caminho explícito).

---

## Do-Not-Touch

- factory/, cvg/ (exceto o próprio spec), .claude/, ~/fabrica, ~/fabrica-uso, ~/.claude, ~/.codex, config do Orca, `scripts/`, `config/`
- `src/components/Finops.tsx`, `src/app/finops/`, `src/app/api/finops/`, `src/lib/period.ts` (aba FinOps)
- o componente da aba "Linha do tempo" (testid `tab-linha`)
- `src/server/pricing.ts`, `src/server/spans.ts`, `src/server/redact.ts`

---

## Open Questions

(none — this task is fully specified)
