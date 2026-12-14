---
id: T-20261213-spec-produto-final
title: "Spec do produto final e TaskPlan v2"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - factory/TASKPLAN.md
  - .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
creates_paths:
  - .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md
source_note: "pedido do dono de 2026-12-13."
created: 2026-12-14T00:26:00Z
signed_off: true
accepted: true
evidence_refs: []
tags: [v1]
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T01:14:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cc8b0730b4ab8a66128d345280c9bd6122eb065371532bda27d3fc59ab0d7755
accepted_by: leochalhoub
accepted_at: 2026-12-14T01:24:13Z
accepted_tier: 1
accepted_attempt_id: a28b274b-bfd2-4cd1-9c27-6ffbf73dfa63
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cc8b0730b4ab8a66128d345280c9bd6122eb065371532bda27d3fc59ab0d7755
acceptance_record_digest: sha256:bc2c561681a1f30be8de6ade93411d45bcd24da94d9d1b89614b86b759807fa2
---

# "Spec do produto final e TaskPlan v2"

> **Why:** o dono pediu uma spec nova com tudo que falta para o produto final.

---

## Goal

Uma spec (DEFINE, DESIGN, EVALS enxutos) e um TaskPlan em folhas XS/S que substitui o anterior. Sem código de produto.

---

## Context

Pedido do dono. Requisitos, nenhum pode se perder: Claude Code e Codex; arquitetura, histórico, contexto, entradas, saídas, decisões, modelos, tempo real; papel dos bots; painel bonito; local e depois Vercel (autenticação e métricas sanitizadas antes de deploy). Tokens, custo pelo preço de API e tempo no hover e em cada cartão, próprio e total. Grafo: juízes em cima apontando para o supervisor, workers abaixo, sub-workers abaixo; um nó por agente; juiz não é filho; vários juízes; juiz nunca sozinho nem sem dado quando a fonte tem; tipo do juiz sempre visível; zoom +/-, centralizar tudo, abre enquadrado. Defeito prioritário: workers da Orca e juízes codex aparecem como execuções soltas; ligar cada um a quem o chamou. Nomes legíveis; busca, filtros, voltar/avançar. Cartão com modelo, temperatura, effort, custo, contexto máximo (selo >200k); ausente = não registrado; registrar onde cada dado existe; sem coluna duplicada sem filhos. Spans (cascata, detalhe, filtro tipo/erro, totais = soma). Tabela de agentes (status, papel, projeto curto, modelo, temperatura, effort, supervisor, nº workers, juiz e veredito, início, duração, tokens in/out/cache, custo próprio e total, contexto máximo, fonte, branch/tarefa); máx. 30 linhas, totais sobre tudo. FinOps: dia/semana/mês/6 meses, De/Até, projeto em lista que aplica na hora, Atualizar com hora, sem automático, ver a fonte; gráficos com hover, clique no dia filtra, legenda, Y em 0. Evals de fidedignidade, datas e horas; dados reais só local; marca >200k. Pontos do Designer; e2e verde; prévia :4400 estável. No fim um PR painel-v1 -> main, sem deploy. Cada requisito com estado (feito com PR, branch, não começado). Cada folha: comportamentos, bordas (parâmetro de URL, banco antigo relido, vazio e colisão de nomes, virada de dia/ano, sem dado), teste, dependências, o que o dono vê. Teto por folha: segue enquanto há progresso; para se o mesmo achado voltar, aos 60 min ou 8 reprovações; corrige a causa, um ciclo novo; se falhar estaciona; nada com defeito é mergeado. Julgue só este diff (documentos); bloqueie só requisito perdido, contradição, estado falso ou folha inexecutável.

---

## Behavior

- **B-1** — A spec e o TaskPlan cobrem todos os requisitos do pedido acima, cada um com estado e folha.
- **B-2** — Cada folha é XS/S, com comportamentos, bordas, teste, dependências e o que o dono vê, em ordem executável.

---

## Success Criteria

```bash
# eval_1: B-1 B-2
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && grep -q R28 .claude/sdd/features/SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md && grep -q '^| 26 ' factory/TASKPLAN.md )
}
```

---
## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 da spec
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - docs
  required_tools: [git, bash, node]
  timeout_minutes: 15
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

## Rollback Plan

Descartar as mudanças nos caminhos declarados; não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Sem código de produto**.
- **Não grave nem leia dados reais em fixtures** — só sintético.

---

## Do-Not-Touch

- src/, tests/, tasks/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
