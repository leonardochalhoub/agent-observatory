---
id: T-20261219-qualidade-filtros
title: "FinOps: filtros valem ao mudar, sem Atualizar; aviso com uma ação"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Finops.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-17T22:00:00Z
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
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-19T08:20:46Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8282210ce84a88f57b241babaa400995a54aa6bc2d8a580111e60f51c91ad675
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-19T08:45:59Z
accepted_tier: 1
accepted_attempt_id: 84474e48-54cd-4afa-8024-0014953bd1b1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8282210ce84a88f57b241babaa400995a54aa6bc2d8a580111e60f51c91ad675
acceptance_record_digest: sha256:1e829bdeddb1d26b95fdfa60f611e8133910650c30ff05a24bfbcfed529ed684
---

# "O FinOps vale ao mudar o filtro, sem botão Atualizar, e o aviso do cost-state tem uma ação só"

> **Why:** A revisão do Designer (F6, itens 6 e 13) achou: o bloco de qualidade tem "Detalhe" seguido do botão "ver a fonte", sem hierarquia; o botão "Atualizar" fica sozinho numa linha a 390; os campos de data aparecem como mm/dd/aaaa na interface em português. Decisão do coordenador: o aviso tem uma ação só ("ver a fonte") e o detalhe vira o próprio texto do aviso; os filtros (período, De/Até, projeto) passam a valer ao mudar, com espera curta e cancelando a busca anterior; o botão sai; o rótulo da data diz o formato (se o navegador ainda mostrar mm/dd, é limitação do navegador).

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

No FinOps, trocar o período, uma data ou o projeto refaz a busca sozinho, 300 ms depois da última mudança e cancelando a busca anterior (a 1ª carga e o "Tentar de novo" saem na hora); o botão "Atualizar" não existe mais; os rótulos das datas são "De (dd/mm/aaaa)" e "Até (dd/mm/aaaa)", com `lang="pt-BR"` nos dois campos; o aviso do cost-state mostra o texto do detalhe à vista e tem um único controle, o botão "ver a fonte". Pronto quando eval_1 e eval_2 passam.

## Context

Um arquivo: `src/components/Finops.tsx`.

1. `CostState`: o `<details><summary>Detalhe</summary> ... </details>` vira um `<span> ... </span>` com os mesmos três trechos (over, behind, above), sempre à vista; o botão "ver a fonte" fica como está e é o único controle do aviso.
2. `Finops`: o `<button data-testid="finops-refresh">Atualizar</button>` sai; a função `reload` (usada só pelo "Tentar de novo") continua.
3. Os dois `<input type="date">` ganham `lang="pt-BR"`, e os rótulos viram `De (dd/mm/aaaa)` e `Até (dd/mm/aaaa)`.
4. Espera de 300 ms no `useEffect` da busca (constante `DEBOUNCE_MS = 300`): dois `useRef` (`primeira`, começa `true`; `agora`, começa `false`). `reload` põe `agora.current = true` antes de trocar a `query`. No efeito, `espera = primeira.current || agora.current ? 0 : DEBOUNCE_MS` (e os dois refs voltam ao valor de repouso); com `espera` 0 a busca roda no mesmo instante (chamada direta, não `setTimeout`), senão por `setTimeout(busca, espera)`. O cleanup do efeito limpa o `setTimeout` da espera e o do teto de 10 s e aborta o pedido, como já faz (a busca anterior é cancelada). O corpo da busca (fetch, `setSnapshot`, `dropped`) fica igual, dentro de uma função `busca`.
5. Nenhum CSS novo, nenhum outro componente, nenhum teste; não rode npm nem npx.

## Pedido do dono

Revisão visual do Designer (F6, 17/12/2026), itens 6 e 13, e a tarefa F6f:
O aviso de qualidade tem uma ação só ("ver a fonte"); o "Detalhe" solto sai ou vira o próprio texto do aviso.
Os filtros (período, De/Até, projeto) passam a valer ao mudar, com uma espera curta (debounce de cerca de 300 ms) e cancelando a busca anterior; o botão Atualizar sai.
O rótulo dos campos de data diz o formato esperado ("De (dd/mm/aaaa)"), com `lang="pt-BR"` no campo.
não existe botão com o texto Atualizar no FinOps
mudar o período, uma data ou o projeto muda os números sem outro clique, e os números batem com os da API para o mesmo filtro
mudanças rápidas seguidas fazem no máximo 1 busca depois da espera
o aviso de qualidade tem exatamente 1 controle interativo
os rótulos de data dizem o formato

## Behavior

- **B-1** [pedido: "não existe botão com o texto Atualizar no FinOps"] — THEN o FinOps não tem botão "Atualizar" (nem o `finops-refresh`).
- **B-2** [pedido: "mudar o período, uma data ou o projeto muda os números sem outro clique, e os números batem com os da API para o mesmo filtro"] — THEN mudar o período, as datas ou o projeto muda os números sem outro clique, e eles batem com os da API para o mesmo filtro.
- **B-3** [pedido: "mudanças rápidas seguidas fazem no máximo 1 busca depois da espera"] — THEN três mudanças de período no mesmo instante fazem um único pedido a `/api/finops` (o do último período).
- **B-4** [pedido: "o aviso de qualidade tem exatamente 1 controle interativo"] — THEN o aviso do cost-state não tem `details` nem `summary`, mostra o texto do detalhe à vista e tem exatamente 1 controle (o botão "ver a fonte"), que abre a lista de execuções.
- **B-5** [pedido: "os rótulos de data dizem o formato"] — THEN os rótulos dos campos De e Até contêm "(dd/mm/aaaa)" e os dois campos têm `lang="pt-BR"`.
- **B-6** [pedido: "mudar o período, uma data ou o projeto muda os números sem outro clique, e os números batem com os da API para o mesmo filtro"] — THEN a 1ª carga e o "Tentar de novo" saem na hora, sem a espera (`estado.spec.ts` E2/E3 e `reconexao.spec.ts` S4).

## Testes por comportamento

B-1: `tests/e2e/qualidade-filtros.spec.ts` (QF-1) e `tests/e2e/finops-filtros.spec.ts` (F-1, migrado). B-2: QF-2 (guarda: a base já aplica ao mudar). B-3: QF-3. B-4: QF-4 e `tests/e2e/finops-kpis.spec.ts` (K-4, migrado). B-5: QF-5. B-6: `tests/e2e/estado.spec.ts` (E2/E3) e, na conferência, `tests/e2e/reconexao.spec.ts` (S1 a S4, migrados: o "Atualizar" virou "trocar de período e voltar"). Conferência (fora do eval, por peso): `finops*`, `ingest*`, `qualidade*`, `procedencia*`, `controles-tipografia`, `layout*`, `reconexao`, `estado`, `totais`, `visual-geral` (inclui o axe V7).

Base (mensagens medidas): QF-1 `toHaveCount` esperava 0 botões "Atualizar" e recebeu 1; QF-3 esperava um único pedido (`["6meses"]`) e recebeu também `"dia"` e `"semana"`; QF-4 esperava 0 `details`/`summary` no aviso e recebeu 2; QF-5 esperava "De (dd/mm/aaaa)" e recebeu "De ". QF-2 passa na base, como guarda (a base já aplica ao mudar). Migrados e vermelhos na base pelo mesmo motivo: `finops-kpis` K-4 (esperava 0 `details`) e `reconexao` S4 (o pedido por "trocar de período e voltar" faz 2 pedidos na base, não 1).

Migração dos e2e antigos: a suíte da área (cerca de 160 testes, `finops*`, `ingest*`, `qualidade*`, `procedencia*`, `controles-tipografia`, `layout*`, `reconexao`, `estado`, `totais`, `visual-geral`) rodou contra um protótipo descartável fora da árvore com esta mudança e a da folha seguinte; contradisseram esta folha quatro arquivos, migrados no spec antes do bind, sem perder asserção de dado: `finops-filtros` F-1 e F-3 (sem `finops-refresh` na lista de controles e na caixa do cartão), `finops-kpis` K-4 (o detalhe do cost-state está à vista, sem `details`), `reconexao` S1, S3, S4 e F1 (o auxiliar `refresh` não clica mais no botão: troca de período e volta, com um tique entre os cliques para o React refazer a tela; todas as asserções de dado seguem) e `estado` E2/E3 (guarda: o "Tentar de novo" precisa sair na hora, o que o desenho da folha garante).

## Bordas

- entrada: datas incompletas continuam não aplicadas (a tela diz "Intervalo não aplicado"), como em `reconexao.spec.ts` F5
- legado: n/a — sem dado persistido
- colisao: n/a — sem nomes nem chaves; mudanças em sequência valem só pela última (`tests/e2e/qualidade-filtros.spec.ts` QF-3)
- tempo: espera de 300 ms antes de cada busca de filtro; teto de 10 s por pedido, como antes (`tests/e2e/qualidade-filtros.spec.ts` QF-3 e `tests/e2e/reconexao.spec.ts` D6)
- falha: pedido que falha mostra o erro com "Tentar de novo", que sai na hora (`tests/e2e/reconexao.spec.ts` S4 e `tests/e2e/estado.spec.ts` E2/E3)
- real: n/a — dados fictícios nos testes; o supervisor confere o FinOps com os dados reais da prévia

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/qualidade-filtros.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/qualidade-filtros.spec.ts --max-failures=2; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/qualidade-filtros.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/qualidade-filtros.spec.ts tests/e2e/finops-kpis.spec.ts tests/e2e/finops-filtros.spec.ts tests/e2e/estado.spec.ts --max-failures=3; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 100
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
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha.

## Observability Hooks

- Medida: testes novos verdes; screenshots da conferência.

## Anti-Patterns

- Nenhuma cor nova fixa (hex, `rgb(`) fora do bloco de tokens do `:root` e dos blocos escuros: só tokens.

## Do-Not-Touch

- tests/
- .cvg/
- factory/

## Open Questions

(none)
