---
id: T-20261227-giro-servidor-427
title: "Giro completo: servidor, registros e HTML"
titulo: "Volta mínima pela esteira, com tempo e custo medidos"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)
touches_paths: []
creates_paths:
  - src/server/giro.ts
  - src/app/api/teste-simples/giro/route.ts
source_note: "item 427; testes pré-fornecidos antes do bind"
created: 2026-12-27T00:00:00Z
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
signed_off: true
evidence_refs: []
tests:
  na: "tests/unit/giro.spec.ts é pré-fornecido pelo supervisor antes do bind"
signed_off_by: supervisor:Gil
signed_off_at: 2026-12-27T19:16:58Z
signed_off_sig: hmac-sha256-v3:705d1b9b:f1bba93cd401b504021b6f4f1d475cfa18dce6b131b7ab3cd316f9886e1aabb2
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-27T19:23:24Z
accepted_tier: 1
accepted_attempt_id: 36a78391-3525-401c-8c07-8f161fd5ce6c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f1bba93cd401b504021b6f4f1d475cfa18dce6b131b7ab3cd316f9886e1aabb2
acceptance_record_digest: sha256:cc9d64948b1036ef860cb2fe444393124bc8cefa51c26fe84d7a7a6c7006d6f5
---
Papel: worker Nina | agentspec:python:ai-prompt-specialist.

## Pedido do dono
"eu quero a opção de giro completo, com o menor exemplo possível. Uma spec exemplo que eu escrevo uma palavra, passa por toda a factory e no final solta um html com Hello Teste e metadados"
"simula a abertura de PR, não abre de verdade"
"eu quero poder demonstrar o mínimo que se leva e se custa para passar pela esteira com uma ideia muito simples"

## Goal
Criar `src/server/giro.ts` e `src/app/api/teste-simples/giro/route.ts` para que `tests/unit/giro.spec.ts` passe. Leia o teste primeiro: ele é a interface. Não o edite.

## Context
TypeScript, Next.js 16, Node 22. Para reusar: `priceCall` e `loadPrices` de `src/server/pricing.ts` (tipo `Tokens`: input, output, cacheWriteShort, cacheWriteLong, cacheRead, reasoning; `priceCall` devolve `nanoUsd` e `reason`; US$ 1 = 1e9 nano); `lePedido(request, teto)` de `src/server/painel-arquivo.ts`. Modelo de histórico append-only: `src/app/api/teste-simples/route.ts`. Só `execFile` de `child_process`, sem shell.

## Behavior
- **B-1** — `palavraValida` apara e aceita uma palavra de 1 a 40 caracteres sem espaço nem caractere de controle (`/^[^\s\p{C}]{1,40}$/u`); senão `null`. [pedido: "eu escrevo uma palavra"]
- **B-2** — `rodaGiro({id, palavra, agente, grava, agora = () => new Date()})` grava um `RegistroDaEtapa` por etapa, na ordem de `ETAPAS`: `{giro, palavra, etapa, estado: "feita"|"falhou", em (ISO), ms, simulado, prova, agente}` (`agente` é `UsoDoAgente | null`). Para na primeira falha; nunca lança por falha de agente. [pedido: "passa por toda a factory"]
  - pedido: prova `{caracteres}`. spec: `SPEC_DO_GIRO = {id: "giro-hello-teste", versao: 1, titulo, texto, saida: "Hello Teste"}`; prova `{id, versao, sha256}` do texto. aprova: prova `{modo: "automatica", risco: false, motivo}`.
  - plano: `agente("supervisor", texto da spec)`; prova `{plano}` (até 500 caracteres). implementa: `agente("worker", spec + plano + a palavra delimitada como dado não confiável)`; prova `{linha}` (até 200).
  - verifica (código, sem agente): `linha.trim() === "Hello Teste"`; prova `{esperado, obtido}`; diferente = falhou. evidencia: prova `{sha256}` da linha e `{conferido: true}`.
  - pr (simulado: true): prova `{branch: "giro/<id>", titulo, arquivos: ["giro-<id>/hello.html"], aberto: false}`. release (simulado: true): prova `{versao: "giro-<id>", publicado: false}`. Nada de git, gh ou rede. [pedido: "simula a abertura de PR, não abre de verdade"]
- **B-3** — `resumeGiros(registros)` devolve os giros do mais novo ao mais antigo: `{id, palavra, em, estado: "em andamento"|"concluido"|"falhou", etapas, totalMs, totalUsd}`; `etapas` sempre com as nove, cada `{id, estado: "feita"|"falhou"|"sem registro", em, ms, simulado, prova, agente}` (sem registro: `null` em em, ms, prova e agente). `totalMs` soma os ms gravados. `totalUsd` soma os agentes e é `null` se algum não tem custo ou se não há agente. [pedido: "eu quero poder demonstrar o mínimo que se leva e se custa"]
- **B-4** — `usoDoClaude(stdout, {papel, especialista, modelo, ms, precos, quando})` lê o JSON de `claude -p --output-format json` e devolve `{texto, uso}`. Lança se não for JSON, se `is_error` ou se `result` não for texto. `uso = {papel, especialista, modelo, sessao (session_id|null), chamadas (num_turns|null), tokens: {entrada: usage.input_tokens, escritaCurta: usage.cache_creation.ephemeral_5m_input_tokens, escritaLonga: ...ephemeral_1h_input_tokens, leitura: usage.cache_read_input_tokens, saida: usage.output_tokens}, ms, usd, semCusto}`; campo ausente é `null`. `usd` vem de `priceCall` (provider "anthropic") dividido por 1e9; sem preço ou contagem, `usd: null` e `semCusto` com o motivo. Nunca zero, nunca `total_cost_usd` do CLI. [pedido: "eu quero poder demonstrar o mínimo que se leva e se custa"]
- **B-5** — `argsDoClaude(papel)` devolve: `-p --model claude-haiku-5-5 --effort low --output-format json --tools "" --strict-mcp-config --setting-sources "" --disable-slash-commands --agents <json {"giro-<papel>": {description, prompt}}> --agent giro-<papel>`. O prompt de cada especialista tem 1 a 3 frases: o supervisor escreve o plano em uma frase; o worker responde só com a linha pedida pela spec. `agenteClaude()` roda `execFile(process.env.OBS_GIRO_CLAUDE || "claude", argsDoClaude(papel), {cwd: tmpdir(), timeout: 60000, maxBuffer: 1000000})`, manda a entrada por stdin, mede `ms` e carrega os preços de `process.env.OBS_PRICES || "config/prices.json"`. [pedido: "com o menor exemplo possível"]
- **B-6** — `htmlDoGiro(giro)` devolve um documento HTML completo em pt-BR, sem script nem recurso externo, com "Hello Teste" (só se a verificação passou), a palavra, o id, a data, o estado, e uma tabela por etapa: estado, tempo em ms, papel e especialista, modelo, Chamadas, Tokens (entrada, escrita curta, escrita longa, leitura, saída), custo em US$ (6 casas) e a linha Total. "PR simulado" e "Release simulado" escritos assim. Valor ausente em etapa de agente aparece como "sem registro". TODO valor dinâmico passa por escape de `& < > " '`. [pedido: "no final solta um html com Hello Teste e metadados"]
- **B-7** — A rota: `GET` devolve `{giros}`; `GET ?html=<id>` devolve o HTML com `content-type: text/html; charset=utf-8`, `content-security-policy: default-src 'none'; style-src 'unsafe-inline'` e `x-content-type-options: nosniff`, ou 404. `POST {palavra}`: `lePedido(request, 1024)` primeiro; 400 se `palavraValida` for nula; 409 se já houver um giro rodando no processo; senão roda com `id = randomUUID()` e `agenteClaude()`, acrescenta cada registro ao arquivo `process.env.OBS_GIRO_REGISTRO || ~/.local/state/agent-observatory/giro.jsonl` (recusa caminho dentro do repositório; modo 0600; um único `appendFileSync` no arquivo da rota) e responde `{giro}`. Giro sem as nove etapas que não está rodando neste processo aparece como "falhou". Linha quebrada no arquivo é ignorada. [pedido: "eu escrevo uma palavra"]

## Guardrails
- Crie só os dois arquivos. Não toque em teste, teste-simples.ts, tela, mapa, config/ ou data/.
- Nenhum PR, release, git ou rede de verdade; nenhum `claude` real em teste.
- Código curto, sem abstração que o teste não peça.

## Bordas
- entrada: palavra com espaço, controle, longa ou não texto é recusada; HTML na palavra sai escapado (eval_1).
- legado: a rota antiga do Teste Simples não muda (eval_1).
- colisao: um giro por vez; o segundo recebe 409 (eval_1).
- tempo: ms medido por etapa; total é a soma (eval_1).
- falha: CLI ausente ou JSON ruim grava etapa falha e para (eval_1).
- real: n/a — o giro real é rodado pelo supervisor num servidor de teste depois do aceite.

## Success Criteria
```bash
eval_1() {
  root=$(git rev-parse --show-toplevel) || return
  ( cd "$root" || exit; set -o pipefail; timeout 120 bash -c 'npx vitest run tests/unit/giro.spec.ts tests/unit/static.spec.ts tests/unit/catalogo-escritores.spec.ts tests/unit/adapter.spec.ts && npm run typecheck' 2>&1 | tail -60 )
}
```

## Exit Check
```bash
eval_1
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "testes do giro, varreduras e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, guardrails]
  produce: [code]
  required_tools: [git, bash, node, npm]
  timeout_minutes: 20
  sandbox_type: host
  output_artifacts:
    - path: src/server/giro.ts
      type: code
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Papéis
- supervisor: Gil | agentspec:architect:genai-architect
- worker: Nina | agentspec:python:ai-prompt-specialist
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Remover os dois arquivos criados.

## Observability Hooks
(none)

## Anti-Patterns
- animar ou inventar etapa sem registro
- mostrar zero ou estimativa no lugar de "sem registro"
- chamar git ou gh

## Do-Not-Touch
- `src/server/teste-simples.ts`
- `tests/unit/giro.spec.ts`

## Open Questions
(none)
