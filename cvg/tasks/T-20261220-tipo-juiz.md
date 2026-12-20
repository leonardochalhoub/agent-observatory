---
id: T-20261220-tipo-juiz
title: "Tipo de cada juiz e juiz de fidelidade ligado ao supervisor (F8a-3)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/server/derive.ts
  - src/lib/papel.ts
  - src/server/papel.ts
  - src/components/Graph.tsx
  - src/components/Detail.tsx
creates_paths: []
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "(none)"
created: 2026-12-20T17:00:00Z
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
signed_off_at: 2026-12-20T19:26:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:bcf2c96630d700e2056d0ed53dd123f5c89d13b446afab6df1fd1ed3d6a6bdbc
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-20T19:36:24Z
accepted_tier: 1
accepted_attempt_id: 148ad522-fdea-4398-ae1b-6addd5cf60c1
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:bcf2c96630d700e2056d0ed53dd123f5c89d13b446afab6df1fd1ed3d6a6bdbc
acceptance_record_digest: sha256:994557f16f6c35d7a4618901f6921a4d15c7e72887048628b4d4054724a38de0
---

# "Tipo de cada juiz e juiz de fidelidade ligado ao supervisor (F8a-3)"

> **Why:** Na execução 3500 os 10 juízes Codex não mostram o tipo (código e SQL ou fidelidade dos números), o juiz de fidelidade (`bin/juiz_fidelidade.py`, roda em cwd temporário) aparece solto porque o supervisor cortou o parecer com `cut -c1-500` e a prova por texto exige o parecer inteiro, e os 2 juízes de cada folha no registro `agentes` não se casam com o juiz que rodou. A fábrica já registra o tipo: o pedido do juiz de fidelidade declara `Judge type: FIDELITY OF THE NUMBERS` (fabrica PR 89) e o do `cvg verify` não tem essa linha. Protótipo descartável, fora da árvore, provou os testes e, na cópia dos dados reais, ligou o juiz de fidelidade e deu o tipo e o especialista certo aos 10 juízes.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Cada juiz mostra o tipo ("juiz de código e SQL" ou "juiz de fidelidade dos números") no cartão, no balão e no detalhe, pela coluna `judgment.judge_type`, que a derivação passa a gravar. O juiz de fidelidade liga ao supervisor mesmo com a linha do parecer cortada pela saída da ferramenta. O especialista do juiz vem da entrada do registro escolhida pelo tipo. O grupo de juízes rotula a contagem por tipo. Pronto quando eval_1 e eval_2 passam.

## Context

Cinco arquivos.
`src/lib/papel.ts` (puro): (a) `Declarado` ganha `tipo?: string`; (b) exporte `TIPO_JUIZ = { codigo: "juiz de código e SQL", fidelidade: "juiz de fidelidade dos números" }`; (c) exporte `tipoDoPedido(pedido)`: `"fidelidade"` quando uma linha do pedido começa com `Judge type: FIDELITY OF THE NUMBERS`, senão `"codigo"`; (d) exporte `tiposDoGrupo(membros)`, que recebe nós com `judgment?.judgeType` e devolve, na ordem de `TIPO_JUIZ`, `"<n> de código e SQL"` e `"<n> de fidelidade dos números"` só para os tipos presentes (rótulo sem o prefixo `juiz de `); (e) `Entrada.registro` ganha `tipo?: "codigo" | "fidelidade"` e `candidatos` escolhe a entrada do papel assim: sem tipo ou com uma só entrada, todas; com 2 ou mais e algum `tipo` nas entradas, as que têm o mesmo `tipo`; sem campo `tipo`, a ordem (a 1ª é a de código, a 2ª a de fidelidade). A regra de valor único da folha anterior continua.
`src/server/papel.ts`: para o juiz, passe `tipo: tipoDoPedido(pedido)` em `registro`.
`src/server/derive.ts`: (f) em `deriveJudges` grave `judge_type = TIPO_JUIZ[tipoDoPedido(pedido)]` no `INSERT OR REPLACE INTO judgment` (o pedido vem de `FIRST_USER`); (g) prova do parecer cortado: quando nenhum resultado mostra o parecer inteiro (`seen` vazio) e o parecer é único, um resultado cuja chamada cobriu a execução do juiz (`called <= started_at` e `returned >= ended_at`) com uma linha `reasoning    <texto>` (texto de 80 caracteres ou mais, que é começo do parecer) seguida na linha seguinte de `CHECK_VERIFY=<mesmo veredito>` liga o juiz a essa sessão, se for uma só, com aresta `spawn` de origem `juiz`, inferida.
`src/components/Graph.tsx` (`resumo`) e `src/components/Detail.tsx` (`tituloDoGrupo`): o título do grupo de juízes passa a ser `N juízes`, depois `tiposDoGrupo(membros)`, depois (só na face) a contagem por veredito, tudo separado por ` · `.
Só tokens, nenhuma cor nova. Não rode npm nem npx; não toque em testes.

## Pedido do dono

Mostra o tipo de cada juiz, como "juiz de código e SQL" ou "juiz de fidelidade dos números".
Liga ao supervisor o juiz de fidelidade, que roda em cwd temporário.
O grupo de juízes separa ou rotula os 2 tipos.

## Behavior

- **B-1** [pedido: "Mostra o tipo de cada juiz"] — THEN o juiz cujo pedido traz `Judge type: FIDELITY OF THE NUMBERS` tem `judgeType` "juiz de fidelidade dos números" e os demais "juiz de código e SQL" (unit: `tipo-juiz.spec.ts`, casos codigo, fidelidade, fid_tipo, cod_tipo, fid_um).
- **B-2** [pedido: "Liga ao supervisor o juiz de fidelidade"] — THEN o juiz de fidelidade em pasta temporária, cujo parecer o supervisor mostrou com a linha cortada (80 letras ou mais) dentro da chamada que cobriu o juiz, ganha aresta `spawn` inferida do supervisor; prefixo curto, texto que não é começo do parecer, chamada que não cobriu e outro veredito não ligam (unit: fidelidade, corte_curto, corte_outro, corte_sem_cobrir, corte_outro_veredito).
- **B-3** [pedido: "Mostra o tipo de cada juiz"] — THEN o especialista do juiz vem da entrada `juiz` do registro escolhida pelo tipo (campo `tipo` da entrada, senão a ordem), e um registro com uma só entrada vale para os dois tipos (unit: codigo, fidelidade, fid_tipo, cod_tipo, fid_um).
- **B-4** [pedido: "O grupo de juízes separa ou rotula os 2 tipos"] — THEN o título do grupo e da lista do detalhe traz a contagem por tipo ("3 de código e SQL", "1 de fidelidade dos números"), sem contar juiz sem tipo (unit: `tiposDoGrupo`; guarda: os e2e de grupo de juízes da base, em que nenhum juiz tem tipo, seguem verdes).

## Testes por comportamento

B-1 a B-3: `tests/unit/tipo-juiz.spec.ts`, teste "tipo do juiz, ligação do de fidelidade e especialista pelo tipo". B-4: o teste "o grupo de juízes rotula os tipos" do mesmo arquivo, mais os e2e antigos de grupo e juiz (`grafo*`, `juiz-tela`, `arvore*`).

Base (mensagem medida no ponto de partida): o 1º teste falha em `toEqual` no caso codigo (esperado "juiz de código e SQL", recebido `undefined`) e o 2º com `tiposDoGrupo is not a function`.

Teste antigo contradito, migrado no próprio spec antes do bind (sem perder asserção): `tests/unit/especialista-cvg.spec.ts`, caso `juiz_dois` (dois juízes sem tipo): antes esperava `null`; agora o juiz de código escolhe a 1ª entrada, então espera `agentspec:python:code-reviewer` (AgentSpec). Os demais casos do arquivo ficam como estão. Os e2e de grupo de juízes usam fixtures sem `judgeType` (o título não muda) e passaram no protótipo. Na cópia dos dados reais da 3500, o protótipo ligou o juiz de fidelidade (10 juízes ligados), deu o tipo a todos e o especialista certo a cada tipo (code-reviewer e data-quality-analyst).

## Bordas

- entrada: prefixo curto (40 letras), texto que não é começo do parecer, outro veredito e juiz sem entrada no registro (tests/unit/tipo-juiz.spec.ts, casos corte_curto, corte_outro, corte_outro_veredito)
- legado: n/a — o tipo é regravado a cada derivação
- colisao: dois juízes de tipos diferentes na mesma folha escolhem entradas diferentes (tests/unit/tipo-juiz.spec.ts, casos fid_tipo e cod_tipo)
- tempo: chamada que começou depois do juiz não liga (tests/unit/tipo-juiz.spec.ts, caso corte_sem_cobrir)
- falha: n/a — sem I/O novo; só a coluna `judge_type` que já existe
- real: n/a — fixtures sintéticas; o supervisor mede a 3500 na cópia dos dados reais e na prévia antes de fechar a tarefa

## Rótulos

- n/a

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && test -f tests/unit/tipo-juiz.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/tipo-juiz.spec.ts; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/unit/tipo-juiz.spec.ts && flock /tmp/agent-observatory-e2e.lock npx vitest run tests/unit/tipo-juiz.spec.ts tests/unit/especialista-cvg.spec.ts tests/unit/executor-cvg.spec.ts tests/unit/juiz-faltando.spec.ts tests/unit/juiz-sessao.spec.ts tests/unit/juiz-ledger.spec.ts tests/unit/papel.spec.ts tests/unit/papel-ingestao.spec.ts tests/unit/fabrica.spec.ts tests/unit/graph-layout.spec.ts tests/unit/tree.spec.ts; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
    terminal: true
    expected_duration_sec: 150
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
