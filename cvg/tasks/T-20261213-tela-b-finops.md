---
id: T-20261213-tela-b-finops
title: "Telas FinOps por instantâneo e Ingestão ao vivo"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261213-tela-a-servidor]
supersedes: (none)
touches_paths:
  - src/app/layout.tsx
  - src/app/finops/page.tsx
  - src/app/ingestao/page.tsx
  - tests/e2e/procedencia.spec.ts
creates_paths:
  - src/app/globals.css
  - src/components/Finops.tsx
  - src/components/Ingest.tsx
  - src/components/data.ts
  - src/components/format.ts
  - src/components/Provenance.tsx
  - src/components/ThemeButton.tsx
  - src/components/Fields.tsx
  - src/components/Announcer.tsx
  - tests/e2e/reconexao.spec.ts
source_note: "Ordem 28. Aprovado pelo dono em 2026-12-12."
created: 2026-12-13T06:00:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T18:42:18Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:64e8fd8ae5fafebde7f39065f93ddfb43f9d7dc0a51ced74b564e9f7a6fa0b4a
---

# "Telas FinOps por instantâneo e Ingestão ao vivo"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Telas FinOps por instantâneo e Ingestão ao vivo. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Regra estrita do dono: defeito que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este é um leaf de três: julgue o diff deste leaf contra as propriedades abaixo; a falta do que é de outro leaf não refuta. Escopo (tudo isto é pedido): as telas FinOps (períodos, intervalo, filtro de projeto, totais, gráficos com tabela, quebras por cobrança, modelo, agente e projeto) e Ingestão, conforme CONTRACT e DESIGN; o layout com navegação e botão de tema; os estilos globais de todas as telas; a procedência de cada número e os componentes compartilhados que o leaf de execuções usa (Fields, format, Provenance, data); em tests/e2e/procedencia.spec.ts, só a isenção da hora dos dados. Lista fechada de propriedades, cada uma com teste em tests/e2e/reconexao.spec.ts (P4 e estilos pelo gate).

DECISÃO DO DONO: a FinOps NÃO se atualiza sozinha. S1 ela carrega só ao abrir, ao trocar filtro ou período, no botão "Atualizar" (data-testid finops-refresh) e em "Tentar de novo" (finops-retry): sem SSE, sem polling, sem repetição automática e sem aviso de desatualizado. S2 cada carga é um instantâneo único: respostas de /api/finops e /api/runs, o filtro pedido e a hora chegam juntos num só estado, preso ao pedido atual; na tela aparece "dados de <data e hora de São Paulo>" (data-testid loaded-at). S3 enquanto a carga está pendente (inclusive por "Atualizar") nenhum número aparece e a tela diz "Carregando". S4 se qualquer uma das duas respostas falhar: erro com "Tentar de novo", sem número. D1 resposta ou falha de pedido antigo nunca aparece nem marca o novo. D6 10 s sem resposta contam como falha. Desenho: src/components/Finops.tsx não usa o store ao vivo (useLive, useJson) de data.ts.

F1 o valor mostrado na lista de projeto (select, data-testid finops-project, com 'Todos' e os projetos de /api/runs) é sempre o filtro da consulta; escolher já aplica. F2 o projeto escolhido continua na lista e selecionado mesmo que a lista recarregada não o traga, falhe ou não tenha chegado. F4 a fonte aberta ou pendente pertence ao número clicado: trocar filtro, período, página ou "Atualizar" a fecha e cancela o pedido; resposta atrasada não abre nada. D5 Escape cancela a fonte pendente; a fonte mostrada é sempre a do último número clicado; falha não deixa a fonte de outro número na tela. A fonte é consultada no momento do clique e cada linha traz a sua hora de leitura (não faz parte do instantâneo; é o desenho). O recorte pedido à fonte é o intervalo de datas absolutas já resolvido no instantâneo (period=intervalo com from e to de São Paulo, tirados de data.range), nunca o período relativo: virar o dia, a semana ou o mês com a tela aberta não muda o que a fonte de nenhum número mostra (totais, tempo de parede, faixas e linhas das quebras). F5 intervalo com só uma data não é aplicado, não recarrega e a tela diz que falta a outra; apagar uma data de um intervalo aplicado volta ao Mês; nunca se pede URL com data vazia. F6 (regra do dono, vale para todo gráfico) o eixo Y começa em 0 e sobe até cobrir o maior valor mostrado (barra empilhada: a soma da pilha): a marca de base é 0; havendo valor positivo, os rótulos das marcas são diferentes entre si e de zero (custos abaixo de US$ 0,0005 não aparecem como zero) e a marca do topo é maior ou igual ao maior valor, de centavos a centenas de milhões. P4 a FinOps informa a qualidade do dado, inclusive chamadas sem instante fora dos totais. P9 a FinOps mostra o tempo de parede somado e abre a fonte dele.

A Ingestão CONTINUA ao vivo, pelo store único de src/components/data.ts (URL, resposta, falha, espera; o aviso 'Dados desatualizados' é derivado dos mesmos registros), que as execuções também vão usar: P8 depois de o SSE cair e reconectar ela busca o que perdeu; D2/D3 falha é repetida sozinha e o aviso fica até funcionar, mesmo com novos avisos SSE; D6 10 s sem resposta contam como falha; D7 aviso SSE mais rápido que a resposta não cancela o pedido em andamento: ele termina e busca mais uma vez.

Estilos: a regra global que desliga animação e transição não usa !important. O anunciador de rota do Next é retirado por um componente próprio (src/components/Announcer.tsx), montado pelo layout, e não pelo botão de tema: toda navegação é de página inteira, então ele nunca fala, e é um shadow root que os evals de texto em tela proíbem. A página de execuções é de outro leaf.

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && grep -q '<select' src/components/Finops.tsx && ! grep -nE 'setDraft|useLive|useJson|EventSource|setInterval' src/components/Finops.tsx && ! grep -q 'next-route-announcer' src/components/ThemeButton.tsx && ! grep -nE 'animation: *none *!important' src/app/globals.css && ! grep -nE 'count\(-?1\)|^let +[A-Za-z_]+ *= *-?[0-9]' src/components/data.ts && npm run typecheck && npm run build && npx playwright test tests/e2e/reconexao.spec.ts tests/e2e/finops.spec.ts --max-failures=5 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de tela-b-finops
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 300

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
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

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude os testes já escritos; corrija o código**. Não mude testes, gates, fixtures ou specs fora do seu escopo — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
