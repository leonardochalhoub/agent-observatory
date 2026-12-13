---
id: T-20261213-tela-b-finops
title: "Telas FinOps e Ingestão com reconexão ao vivo"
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
creates_paths:
  - src/app/globals.css
  - src/components/Finops.tsx
  - src/components/Ingest.tsx
  - src/components/data.ts
  - src/components/format.ts
  - src/components/Provenance.tsx
  - src/components/ThemeButton.tsx
  - src/components/Fields.tsx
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
signed_off_at: 2026-12-13T16:28:00Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:9a312231d64cc4108c1da151ce51eb732722bb9dcc94bc876a3e1501bb55bd25
---

# "Telas FinOps e Ingestão com reconexão ao vivo"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Telas FinOps e Ingestão com reconexão ao vivo. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — Regra estrita do dono: defeito que leve o usuário a confiar em número ou arquitetura errada é bloqueante. Este é um leaf de três (cerca de 12 arquivos): julgue o diff deste leaf contra as propriedades abaixo; a falta do que é de outro leaf não refuta. Escopo deste leaf (tudo isto é pedido, não é mudança fora do escopo): as telas FinOps (períodos, intervalo, filtro de projeto, totais, gráficos com tabela, quebras por cobrança, modelo, agente e projeto) e Ingestão, conforme CONTRACT e DESIGN; o layout com navegação e botão de tema; os estilos globais de todas as telas; a procedência de cada número e os componentes compartilhados que o leaf de execuções usa (Fields, format, Provenance, data). Lista fechada de propriedades (P4 em tests/e2e/reconexao.spec.ts ou pelo gate; as demais, cada uma com o seu teste em tests/e2e/reconexao.spec.ts). Desenho obrigatório em src/components/data.ts: um ÚNICO store guarda, por busca montada, URL (período e filtros), resposta, erro, aviso de desatualizado e espera; a tela lê o seu registro e o banner global é derivado dos MESMOS registros (algum em falha), na mesma leitura, sem contador de módulo, flag, ref ou efeito que copie a falha para outro lugar; mudar a URL descarta tudo de uma vez. Filtro de projeto (escolha do dono): é uma lista (select, data-testid finops-project) com 'Todos' e os projetos de /api/runs; escolher já aplica, e não existe valor digitado, rascunho ou escolhido e não aplicado. F1 o valor mostrado na lista é sempre o filtro da consulta: números, gráficos e fontes na tela são dele ou não aparecem (pedido pendente). F2 o projeto escolhido continua na lista e selecionado mesmo que a lista recarregada não o traga, falhe ou ainda não tenha chegado. F3 lista de projetos que falha usa a mesma busca, store e aviso. Estilos: a regra global que desliga animação e transição não usa !important, para o pulso de delegação do leaf de execuções poder valer. D3 e P9 têm teste próprio; o de P9 também abre a fonte do tempo de parede. F4 a fonte aberta ou pendente pertence ao número clicado: quando esse número sai da tela ou muda (troca de projeto, período, intervalo ou página, ou dado novo com outro valor), a janela fecha e o pedido é cancelado; resposta atrasada não abre nada. Vale para todo número com fonte, em qualquer tela, sem cada tela ter de lembrar de fechar. F5 intervalo: com só uma data preenchida ele não é aplicado e a tela diz que falta a outra, mantendo rotulado o período aplicado; apagar uma data de um intervalo aplicado volta ao período Mês; nunca se pede URL com data vazia. P4 o FinOps informa a qualidade do dado, inclusive chamadas sem instante fora dos totais. P8 depois de o SSE cair e reconectar, a tela busca o que perdeu. P9 (tela) o FinOps mostra o tempo de parede somado e abre a fonte dele. D1 trocar de período ou filtro com pedido pendente: resposta ou falha do pedido antigo nunca aparece nem marca o novo; número de outra URL nunca é mostrado. D2 falha repetida: a tela tenta de novo sozinha, sem outro aviso, e mantém o aviso 'Dados desatualizados' até uma busca da mesma URL funcionar; vale para toda tela que usa a busca. D3 aviso SSE durante a falha (nova busca pendente ou falhando de novo): o aviso fica e o número velho não passa por atual. D4 voltar a um período que falhou, com pedido pendente: o número antigo nunca aparece sem o aviso (pode sumir até a resposta chegar). D5 diálogo de procedência com pedido pendente: Escape cancela e a resposta atrasada não abre nada; a fonte mostrada é sempre a do último número clicado; falha não deixa a fonte de outro número na tela. D6 pedido sem resposta em 10 s conta como falha (aviso e nova tentativa). D7 com avisos SSE chegando mais rápido que a resposta (ingestão contínua), a busca em andamento não é cancelada por aviso da mesma URL: ela termina e, se houve aviso no meio, busca mais uma vez; a tela se atualiza e se recupera de falha assim mesmo. O aviso de D1 vale também para falha que chega depois de trocar de filtro. A página de execuções é de outro leaf.

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && { [ -e node_modules ] || cp -al /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules 2>/dev/null || cp -a /home/leochalhoub/orca/workspaces/agent-observatory/painel-v1/node_modules node_modules; } && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && grep -q '<select' src/components/Finops.tsx && ! grep -nE 'setDraft' src/components/Finops.tsx && ! grep -nE 'animation: *none *!important' src/app/globals.css && ! grep -nE 'count\(-?1\)|^let +[A-Za-z_]+ *= *-?[0-9]' src/components/data.ts && npm run typecheck && npm run build && npx playwright test tests/e2e/reconexao.spec.ts --max-failures=5 )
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

- **Não mude os testes já escritos para os cinco achados; corrija o código**. Fora isso, não mude testes, gates, fixtures ou specs fora do seu escopo — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
