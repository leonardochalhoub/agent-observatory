---
id: T-20261222-chamada-legivel
title: "O comando como o agente escreveu, na página de um trace"
titulo: "Trace: o comando legível"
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
  - src/components/PassoPainel.tsx
  - tests/e2e/trace-painel-io.spec.ts
creates_paths:
  - src/lib/chamada-legivel.ts
  - tests/unit/chamada-legivel.spec.ts
source_note: "F18a chamada-legivel"
created: 2026-12-24T10:31:45Z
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
accepted_at: 2026-12-24T10:39:44Z
evidence_refs: []

tests:
  paths:
    - tests/unit/chamada-legivel.spec.ts
    - tests/e2e/trace-painel-io.spec.ts
signed_off: true
signed_off_by: supervisor:Lina
signed_off_at: 2026-12-24T10:34:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:ffb9519fb14091f321c0074bf6fae9fcedb0e01556ab39a32bd8cb45dddf148c
accepted_tier: 1
accepted_attempt_id: b3d6c02b-320e-4492-a57e-875c6c8bb3c0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:ffb9519fb14091f321c0074bf6fae9fcedb0e01556ab39a32bd8cb45dddf148c
acceptance_record_digest: sha256:e9894077c018abe8658a304855fcda57125544c82159843b705f925a6909a7e8
---
Papel: worker Davi | especialista-telas; leia a definição dela e atue como tal.

# O comando como o agente escreveu, na página de um trace (folha 5 da tarefa 153)

## Pedido do dono
"eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output" (22/12). "deixe em fácil visualização a literal entrada e a saída que 'alguém' recebeu. Se o usuário quiser saber mais, tem botões para olhar tudo" (22/12).

Fonte: Task-Spec `SPEC_F65_TRACE_LITERAL.md` v2 (fora do repositório), R-14 ("O texto deve ser literal, com quebra de linha de verdade: nenhum `\n` nem `\"` à mostra") e A-9.

Hoje, no passo de uma ferramenta, o bloco mostra a embalagem JSON da chamada numa linha só (`{"command":"python3 -c \"\nimport os…`). O mesmo acontece no passo do modelo que só pediu ferramentas. Nas 116.721 chamadas gravadas no banco do painel (24/12, 7h02), 99,3% são um objeto JSON, 75% têm `command` e 30% mostram `\n`.

## Behavior
- **B-1** — O comando aparece primeiro, sem rótulo, com as quebras de linha que o agente escreveu; os outros campos da chamada vêm depois de uma linha em branco, um por linha, `nome: valor`, com o nome que a ferramenta usa. [pedido: "deixe em fácil visualização a literal entrada"] Prova: CL-1, CL-2 (eval_1), TP-8 (eval_2).
- **B-2** — Chamada sem `command`: um campo por linha, `nome: valor`; valor com quebra de linha desce para baixo do nome; lista e objeto saem em JSON recuado. [pedido: "bem bonita e organizada"] Prova: CL-4, CL-5, CL-12 (eval_1), TP-15 (eval_2).
- **B-3** — O texto do agente não muda: a barra e o `n` que ele digitou dentro do comando ficam. [pedido: "a literal entrada e a saída que 'alguém' recebeu"] Prova: CL-3 (eval_1), TP-8 (eval_2).
- **B-4** — Chamada cortada no banco no meio do texto: mostra o que há, com as quebras; o aviso "Cortado no banco" de hoje continua. [pedido: "a literal entrada e a saída que 'alguém' recebeu"] Prova: CL-8, CL-9 (eval_1).
- **B-5** — Texto que não é objeto JSON (o `exec` do Codex, ou o JSON que a remoção de um segredo quebrou): fica como veio; só sem nenhuma quebra de verdade os escapes viram quebra e aspas, como já é para os outros textos. [pedido: "a literal entrada e a saída que 'alguém' recebeu"] Prova: CL-6, CL-7, CL-10, CL-11 (eval_1).
- **B-6** — A chamada sai em letra de código, como o código de hoje no bloco; com só código no bloco, mesmo em mais de uma mensagem, a altura é um número inteiro de linhas de 20 px. [pedido: "bem bonita e organizada"] Prova: TP-15 (eval_2).
- **B-7** — "Copiar" leva o texto que está à mostra, e o número de "Ver tudo (N caracteres)" conta esse texto. "Argumentos (JSON)", "Dados brutos (JSON)" e "Baixar JSON" continuam com a chamada crua. [pedido: "Se o usuário quiser saber mais, tem botões para olhar tudo"] Prova: TP-15 (eval_2), TNO-17 (conferência).
- **B-8** — Código dentro do negrito (`**` em volta de crases, comum na resposta dos agentes) sai como código em negrito, sem crase à mostra. [pedido: "bem bonita e organizada"] Prova: TP-15 (eval_2).
- **B-9** — Raciocínio sem texto gravado não ganha o botão "Raciocínio (0 caracteres)", que hoje abre vazio. [pedido: "sem muitos cliques"] Prova: TP-15 (eval_2).

## Onde mexer (arquivo e função)
1. `src/lib/chamada-legivel.ts` (novo): `export function chamadaLegivel(texto: string): string`. Pura, sem React.
2. `src/components/PassoPainel.tsx`:
   - `formato`: na chamada (`m.role === "tool_call"`), devolver o tipo `codigo` com `lang: ""` e o corpo de `chamadaLegivel(m.text)`; o comentário de hoje ("fica literal, sem reformatar") sai.
   - `Bloco`: `caracteres` e `copiar` usam `chamadaLegivel(m.text)` nas chamadas e `m.text` no resto; o `data-linha` do `tno-caixa` vale 20 quando nenhuma mensagem do bloco é do tipo `texto` (hoje só olha a mensagem única).
   - `emLinha`: o que está entre `**` passa de novo por `emLinha`, em vez de `limpa` (B-8).
   - `raciocinio`: só as mensagens `thinking` com texto (B-9).
   - A gaveta "Argumentos (JSON)" não muda.

## Exemplos (entrada → o que aparece)
```
{"description":"Confere","command":"ls -la\nprintf \"a\\nb\"","timeout":5000}
→ ls -la
  printf "a\nb"

  description: Confere
  timeout: 5000

{"file_path":"/x/a.ts","old_string":"a\nb","new_string":"c"}
→ file_path: /x/a.ts
  old_string:
  a
  b
  new_string: c

{"command":"cd /x\nnpm te            (cortada no banco)
→ cd /x
  npm te
```

## Armadilhas
- Depois do `JSON.parse`, não troque escape nenhum: o `\n` que sobra foi digitado pelo agente (B-3).
- Chamada cortada: fechar a aspa e a chave (`"}`) resolve 37 das 39 que o banco cortou; se a última letra for uma barra solta (número ímpar de barras no fim), ela é metade de um escape e sai antes de fechar.
- `{}` continua `{}`; JSON que não é objeto (texto, lista, número) fica como veio.
- Nenhum texto novo na tela: não mexa em `src/i18n/`.
- `limpa` (o que esconde segredo) já é aplicada em `Corpo` e em `copiar`: mantenha.
- `next build` confere os tipos dos testes: sem o módulo, o eval_2 fica vermelho no build.

## Context
Testes desta folha (em `~/.local/state/obs-153/chamada-legivel/`): novo `tests/unit/chamada-legivel.spec.ts` (CL-1 a CL-12); `tests/e2e/trace-painel-io.spec.ts` ajustado (`ajustes.patch`): TP-8 e TP-12 fixavam o JSON cru, e o TP-15 é novo. Provados em 24/12 (`logs/prova-f5b.txt`) sobre o `painel-v1` com a folha 4, com protótipo descartável, nunca commitado.

## Sem prova
- Os dados reais (trace 6981 do SUPERVISOR, 7076 do WORKER e 3525 do JUIZ), que o Professor confere na prévia depois do merge.
- As 2 de 39 chamadas cortadas que não fecham e as 88 que a remoção de segredo quebrou: aparecem pelo B-5, com a embalagem e com as quebras.

## Goal
Quem escolhe um passo lê o comando como o agente escreveu, com as quebras de linha de verdade, sem embalagem, crase solta nem botão vazio.

## Mensagens esperadas na base
- eval_1: `tsc` para em `TS2307: Cannot find module '../../src/lib/chamada-legivel'`.
- eval_2: o `next build` falha pelo mesmo `TS2307`.

## Rótulos
- nenhum texto novo nem retirado.

## Bordas
- entrada: chamada sem argumentos, campo vazio e campo nulo (tests/unit/chamada-legivel.spec.ts)
- legado: texto livre do Codex fica como veio (tests/unit/chamada-legivel.spec.ts)
- colisao: a barra e o n digitados pelo agente não viram quebra (tests/unit/chamada-legivel.spec.ts)
- tempo: n/a — nenhuma conta de tempo
- falha: chamada cortada no banco e JSON quebrado pela remoção de um segredo (tests/unit/chamada-legivel.spec.ts)
- real: n/a — conferência manual do Professor na prévia, em três traces

## Success Criteria

```bash
# eval_1: tipos, o texto da chamada e as proibições de src (sem tela)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/chamada-legivel.spec.ts tests/unit/linhas-do-bloco.spec.ts tests/unit/static.spec.ts --maxWorkers=2
}
# eval_2: o painel do passo na tela (TP-8 e TP-15), com o build e a trava do e2e
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build >/dev/null 2>&1 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-painel-io.spec.ts -g "a chamada"
}
```

O resto do `trace-painel-io` (inclusive o TP-12, que mudou) e os outros casos que abrem um passo de ferramenta (TNO-17 e TNO-M2) rodam na conferência final.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, o texto da chamada como o agente escreveu e as proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 60
  - id: eval_2
    description: "o painel do passo na tela (e2e, com build e trava)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-6, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 90
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
  timeout_minutes: 90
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
- supervisor: Lina | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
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
