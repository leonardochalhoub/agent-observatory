---
id: T-20261222-execucoes-frase
title: "Execucoes diz onde estao as que os bots chamaram e a barra do Desempenho cabe"
titulo: "Frase dos bots e barra"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Runs.tsx
  - src/i18n/factory-na-aba.json
  - src/components/mais-paginas.css
creates_paths: []
source_note: "F18a execucoes-frase"
created: 2026-12-25T04:47:14Z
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
accepted_at: 2026-12-25T05:19:52Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lídia
signed_off_at: 2026-12-25T05:07:07Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7493bde38cb821657a82814718cd8de1db96aba0fc1e3f2ed64e023ba76b0c89
accepted_tier: 1
accepted_attempt_id: 8ff6ff2f-36aa-4336-8314-959f45a466c8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7493bde38cb821657a82814718cd8de1db96aba0fc1e3f2ed64e023ba76b0c89
acceptance_record_digest: sha256:a2f4321a1d67076358f3da5697f441a6f35cdbd3d9212ca4087263311ff41b0d
---
Papel: worker Bia | especialista-telas.

# Execuções diz onde estão as que os bots chamaram, e a barra do Desempenho não rola de lado

> **Why:** em Todas, a soma das factories passa o total e nada explica; no Desempenho, com os contadores nas abas, a barra passa da largura.

## Pedido do dono

Trechos literais (25/12/2026):

- "em Execuções, a soma por factory (1.107) não bate com Todas (638)"
- "Desempenho passa 33 px da largura a 1248 com os contadores ao vivo"

## Goal

Os números não mudam. Execuções ganha uma frase curta com a diferença, e a barra do topo cabe na janela.

## Behavior

- **B-1**: GIVEN Execuções sem factory nem tarefa escolhida WHEN a soma de `porFactory` passa `count` THEN aparece `p[data-testid="run-nos-bots"]` com a diferença, nos três idiomas; sem diferença, ou com factory ou tarefa escolhida, não aparece [pedido: "em Execuções, a soma por factory (1.107) não bate com Todas (638)"]
- **B-2**: GIVEN Desempenho ou Ingestão com contadores nas abas WHEN a janela tem de 1100 a 1320 px THEN a barra não rola de lado [pedido: "Desempenho passa 33 px da largura a 1248 com os contadores ao vivo"]

## Bordas

- entrada: diferença zero ou negativa não mostra nada (FB-2, eval_2).
- legado: `/execucoes?factory=` segue como hoje, sem a frase (FB-2, eval_2).
- colisao: n/a — a frase some junto com o contador durante a troca, e o AS-7 já cobre a troca.
- tempo: n/a — sem datas.
- falha: n/a — sem `porFactory` na resposta a conta é zero e não há frase; o erro da lista já tem teste.
- real: Todas mais o número da frase é a soma das factories do servidor (FB-3, eval_2).

## Context

O código já foi ensaiado e passa nos 8 casos. Ponha exatamente este diff, sem mais nada:

    diff --git a/src/components/Runs.tsx b/src/components/Runs.tsx
    index 812488bb..2b3fcedb 100644
    --- a/src/components/Runs.tsx
    +++ b/src/components/Runs.tsx
    @@ -204,6 +204,8 @@ export function Runs() {
                 ? t(data.all === 1 ? "{n} de {total} execução" : "{n} de {total} execuções", { n: int(data.count), total: int(data.all) })
                 : contagem(data.all, "{n} execução", "{n} execuções")
               : "";
    +  // as que uma conversa de bot chamou não têm linha em Todas, só na factory delas: a diferença entre a soma das factories e o total
    +  const nosBots = data?.porFactory ? Object.values(data.porFactory).reduce((soma, n) => soma + n, 0) - data.count : 0;
       // com a troca em curso, o número é o do dado antigo: some até o novo chegar (nenhum número fica sob outro nome)
       const contador = trocando ? "" : contadorDoDado;
       return (
    @@ -245,6 +247,11 @@ export function Runs() {
               {contador}
             </span>
           </div>
    +      {!lateral && factory === null && tarefa === null && !tarefaInvalida && !trocando && nosBots > 0 && (
    +        <p className="muted" data-testid="run-nos-bots">
    +          {contagem(nosBots, "Mais {n} execução aparece dentro da conversa com o bot que a chamou; numa factory ela tem linha própria.", "Mais {n} execuções aparecem dentro das conversas com os bots que as chamaram; numa factory elas têm linha própria.")}
    +        </p>
    +      )}
           <div data-testid="run-list" aria-busy={trocando} style={trocando ? { opacity: 0.55 } : undefined}>
             {tarefaInvalida ? (
               vazioDaTarefa
    diff --git a/src/components/mais-paginas.css b/src/components/mais-paginas.css
    index 5d91a278..4a7b0b04 100644
    --- a/src/components/mais-paginas.css
    +++ b/src/components/mais-paginas.css
    @@ -55,3 +55,9 @@ body:has(header.top [popover]:popover-open) > :not(header), body:has(header.top
         #mais-paginas:popover-open > a { transform: translateY(-4px); }
       }
     }
    +
    +/* Desempenho e Ingestão trazem o nome no botão dos três pontos: com os contadores nas abas, até 1320 px elas têm 5 px de cada lado e perdem o ponto */
    +@media (min-width: 1100px) and (max-width: 1320px) {
    +  header.top:has(.mais[data-pagina]) nav:has(.aba-n) a { padding: 0 5px; }
    +  header.top:has(.mais[data-pagina]) nav a.aba-recortada::before { content: none; }
    +}
    diff --git a/src/i18n/factory-na-aba.json b/src/i18n/factory-na-aba.json
    index b810d78a..1ed199b6 100644
    --- a/src/i18n/factory-na-aba.json
    +++ b/src/i18n/factory-na-aba.json
    @@ -1,4 +1,6 @@
     {
    +  "Mais {n} execução aparece dentro da conversa com o bot que a chamou; numa factory ela tem linha própria.": ["{n} ejecución más aparece dentro de la conversación con el bot que la llamó; en una factory tiene línea propia.", "{n} more run appears inside the conversation with the bot that called it; in a factory it gets its own line."],
    +  "Mais {n} execuções aparecem dentro das conversas com os bots que as chamaram; numa factory elas têm linha própria.": ["{n} ejecuciones más aparecen dentro de las conversaciones con los bots que las llamaron; en una factory tienen línea propia.", "{n} more runs appear inside the conversations with the bots that called them; in a factory they get their own line."],
       "Nada aqui por enquanto": ["Nada aquí por ahora", "Nothing here for now"],
       "A factory «{nome}» ainda não tem tarefas.": ["La factory «{nome}» todavía no tiene tareas.", "The factory “{nome}” has no tasks yet."],
       "A factory «{id}» não existe.": ["La factory «{id}» no existe.", "The factory “{id}” does not exist."],

## Success Criteria

```bash
# eval_1: tipos e textos
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -20 && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts --maxWorkers=2 2>&1 | tail -20
}

# eval_2: a tela
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20
  git checkout -q -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx playwright test tests/e2e/frase-e-barra.spec.ts 2>&1 | tail -30
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e tabela de textos; sem tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "FB-1 a FB-4 na tela com o servidor de produção"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 240

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
set -o pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1
eval_1 && eval_2
```

## Papéis
- supervisor: Lídia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
