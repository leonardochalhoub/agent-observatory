---
id: T-20261222-vigia-no-servidor
title: "Estado e clique do Vigia no servidor"
titulo: "Servidor lê o estado do Vigia e grava o clique"
status: ready
format_version: 3
profile: standard
effort: M
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths: []
creates_paths:
  - src/server/vigia.ts
  - src/app/api/vigia/route.ts
  - tests/unit/vigia-servidor.spec.ts
  - tests/unit/vigia-rota.spec.ts
source_note: "tarefa 297, folha 1 vigia-no-servidor"
created: 2026-12-24T20:00:00Z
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
accepted_at: 2026-12-24T23:18:44Z
evidence_refs: []

tests:
  paths:
    - tests/unit/vigia-servidor.spec.ts
    - tests/unit/vigia-rota.spec.ts
signed_off: true
signed_off_by: supervisor:Lara
signed_off_at: 2026-12-24T23:12:35Z
signed_off_sig: hmac-sha256-v3:705d1b9b:e5189edb937dda2ba30c0727a76560f9708db3c0d764982ede34fa2ac6c26920
accepted_tier: 1
accepted_attempt_id: 35b5b134-e5b6-41ec-af38-eea923c85378
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e5189edb937dda2ba30c0727a76560f9708db3c0d764982ede34fa2ac6c26920
acceptance_record_digest: sha256:b7a75d21b05dbfcc8103831ba268aea2b0f9f13a4b88972d85697e21fe11ab3e
---
Papel: worker Nico | especialista-dados-ts. Esforço S, perfil standard. Modelo de partida: o do bind; não começar acima do necessário.

## Success Criteria

```bash
# eval_2 (terminal, o primeiro bloco do contrato): a rota de gravação e a guarda estática. Um arquivo por vez:
# vitest com vários arquivos sai 0 se um deles existir.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npx vitest run tests/unit/vigia-rota.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_1: tipos e o servidor do Vigia (leitura, batida, gravação atômica, erro). Um arquivo por vez.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/vigia-servidor.spec.ts 2>&1 | tail -40
}
```

## Pedido do dono

- **P1** · você, 24/12/2026 19:03, chat do Professor, sobre o Vigia: "Sua atividade pode ficar em cima do kanban, como um Olho Egípcio, indicando se o Vigia está monitorando as tarefas ou não."
- **P2** · você, 24/12/2026 19:09, chat do Professor: "sobre a tarefa do vigia, o olho deve ser clicável, meio transparente. ao seu lado, bonito, transparente também, o custo de rodar o vigia. Se clicar no olho egípcio e ele ficar com uma barra, para o agente e para a cobrança imediatamente."

Fonte: a spec da tarefa 297 (fora do repositório). Esta folha cobre R-2 e R-4 dela; a tela (R-1, R-3, R-5) é a folha 2.

## Context

- A tarefa 297 tem duas folhas S. Esta é a 1: o servidor lê o estado e grava o clique. Não há tela nesta folha.
- O agente é a tarefa 296. Ele escreve `estado.json` a cada 15 s; esta folha só lê. Campos: `estado` (`olhando`, `agindo`, `desligado`), `desde`, `batida` (ISO), `ultima_acao`, `custo_hoje`, `custo_total`, `custo_hora`.
- Esta folha grava só `ligado.json`: `{"ligado": bool, "desde": ISO}`. Ausente = desligado.
- Pasta: `~/.local/state/fabrica/vigia/`, trocada por `FABRICA_VIGIA_DIR`. Os testes usam pasta temporária nova e nunca a pasta real.
- Guarda de escrita que já existe: `atendeGravacao` em `src/server/painel-arquivo.ts` confere origem (`127.0.0.1` ou `localhost` na `PORT`), tipo `application/json`, corpo, e responde 500 `não foi possível gravar` sem caminho. Reuse-a, não copie. O Host é conferido por `src/middleware.ts`, que não muda.

## Goal

O servidor lê o estado do Vigia com regra fixa de situação, e um clique (`POST`) grava `ligado.json` de forma atômica, só a partir de 127.0.0.1, com erro explícito quando não grava.

## Formato

- `src/server/vigia.ts` exporta:
  - `pastaDoVigia(env: NodeJS.ProcessEnv = process.env): string`: `FABRICA_VIGIA_DIR` se definido; senão `join(homedir(), ".local", "state", "fabrica", "vigia")`.
  - `leVigia(agora: Date, pasta = pastaDoVigia()): Leitura`, com `Leitura = { ligado: boolean; situacao: "olhando" | "agindo" | "desligado" | "sem sinal"; desde: string | null; ultimaAcao: string | null; custoHoje: number | null; custoHora: number | null }`. Não cria nada e não lança por conteúdo ruim.
  - `gravaLigado(ligado: boolean, agora: Date, pasta = pastaDoVigia()): void`: cria a pasta (0o700) se preciso; escreve num arquivo temporário novo na mesma pasta e faz `rename` para `ligado.json` (0o600); lança o erro se não conseguir.
- `src/app/api/vigia/route.ts` exporta `GET(request)` e `POST(request)`:
  - `GET`: 200 com a `Leitura` em JSON, usando a hora atual.
  - `POST`: `atendeGravacao` com corpo exatamente `{"ligado": boolean}`, `gravaLigado` como gravação e `avisaGravacao` como aviso. Sucesso: 200.
- Regra de situação, na ordem:
  1. Sem `ligado.json`, ou com ele quebrado, ou sem `ligado` booleano: `ligado: false`, `situacao: "desligado"`. Nada é criado (D2: nada liga sem clique).
  2. Com `ligado: true`, `estado.json` ausente, quebrado, sem `batida` válida, ou com `estado` fora de `olhando`/`agindo`: `situacao: "sem sinal"`.
  3. Batida mais de 60 000 ms antes de `agora`: `"sem sinal"`. Batida no futuro, ou de até 60 000 ms: conta como agora.
  4. Senão: `situacao` é o `estado` do arquivo.
  - `custoHoje` vem de `custo_hoje` quando o `estado.json` é legível e o valor é número; senão `null`. `custoHora` vem de `custo_hora` só quando a situação é `olhando` ou `agindo`; senão `null`.
  - `desde` vem de `ligado.json` quando é texto; senão `null`. `ultimaAcao` vem de `ultima_acao` quando é texto.

## Behavior

- **B-1** — (lê o estado, desligado por padrão) Sem `ligado.json` a leitura é desligado, e nada é criado na pasta. Com `ligado.json` quebrado ou sem `ligado` booleano, também é desligado. [pedido: "indicando se o Vigia está monitorando as tarefas ou não"]
- **B-2** — (situação pela batida) Com `ligado: true` e batida de até 60 s, a situação é o `estado` do arquivo (`olhando` ou `agindo`). Com batida de mais de 60 s, é `sem sinal`, e `custoHora` é `null` mesmo com `custo_hora` no arquivo. [pedido: "indicando se o Vigia está monitorando as tarefas ou não"]
- **B-3** — (entrada ruim vira sem sinal) `estado.json` quebrado, com `estado` fora de `olhando`/`agindo`, ou sem batida, vira `sem sinal`, sem lançar erro, e `custoHoje` é `null` quando o arquivo não lê. [pedido: "indicando se o Vigia está monitorando as tarefas ou não"]
- **B-4** — (clique desliga) `POST {"ligado": false}` grava `{"ligado": false, "desde": <ISO da hora do pedido>}` em `ligado.json`, e a leitura seguinte dá `desligado`. [pedido: "Se clicar no olho egípcio e ele ficar com uma barra, para o agente e para a cobrança imediatamente."]
- **B-5** — (clique religa) `POST {"ligado": true}` grava `ligado: true` com `desde` novo. Sem batida do agente a leitura dá `sem sinal`, não `desligado`. [pedido: "o olho deve ser clicável"]
- **B-6** — (último clique vale) Dois cliques seguidos deixam o valor do último, e o arquivo é JSON inteiro a cada passo. [pedido: "Se clicar no olho egípcio e ele ficar com uma barra"]
- **B-7** — (escrita atômica) A gravação cria arquivo novo na mesma pasta e faz `rename`; não sobra temporário; arquivo 0o600; pasta criada 0o700. [pedido: "para o agente e para a cobrança imediatamente"]
- **B-8** — (só deste computador) Origem de fora, de outra porta ou ausente: 403. Tipo que não é `application/json`: 403. Corpo que não é `{ligado: boolean}` exato: 400. Nos três casos nada é gravado. [pedido: "para o agente e para a cobrança imediatamente"]
- **B-9** — (falha explícita) Se a gravação falha, `gravaLigado` lança, e o `POST` responde 500 com `erro` sem o caminho da pasta; o `ligado.json` anterior fica como estava. [pedido: "para o agente e para a cobrança imediatamente"]
- **B-10** — (tempo) Batida no futuro conta como agora. Batida de exatos 60 000 ms ainda vale; 60 001 ms já é `sem sinal`. [pedido: "indicando se o Vigia está monitorando as tarefas ou não"]

## Bordas

- entrada: `estado.json` quebrado, estado desconhecido ou sem batida vira sem sinal (B-3); `ligado.json` sem booleano vira desligado (B-1); corpo fora de `{ligado: boolean}` é 400 (B-8). Testes: VS-1, VS-3, VR-3 (eval_1, eval_2; tests/unit/vigia-servidor.spec.ts).
- legado: pasta inexistente ou vazia é desligado, e a leitura não cria pasta nem arquivo (B-1). Teste: VS-1 (eval_1, eval_2; tests/unit/vigia-servidor.spec.ts).
- colisao: dois cliques seguidos, ou gravações em sequência, deixam o último (B-6). Testes: VS-6, VR-4 (eval_1, eval_2; tests/unit/vigia-servidor.spec.ts).
- tempo: batida no futuro conta como agora; exatos 60 s valem; 60,001 s é sem sinal (B-10). Teste: VS-4 (eval_1, eval_2; tests/unit/vigia-servidor.spec.ts).
- falha: pasta que não pode existir faz `gravaLigado` lançar e o `POST` responder 500 sem caminho (B-9). Testes: VS-8, VR-5 (eval_1, eval_2; tests/unit/vigia-servidor.spec.ts).
- real: sem `FABRICA_VIGIA_DIR`, a pasta é `~/.local/state/fabrica/vigia/`; resolver o caminho não grava nada (B-1, B-7). Teste: VS-9 (eval_1, eval_2; tests/unit/vigia-servidor.spec.ts).

## Testes

- **Unidade, novo** `tests/unit/vigia-servidor.spec.ts` (VS-1 a VS-9): lib, sem rota. Pasta temporária por teste; `FABRICA_VIGIA_DIR` sempre apontado para ela.
- **Unidade, novo** `tests/unit/vigia-rota.spec.ts` (VR-1 a VR-6): rota `GET`/`POST` chamada direto, com `Request` montado no teste. Sem servidor, sem tela, sem build.
- Dados inventados: "Loja Aurora", custos de 0,031 e 0,047. Nenhum dado real, nenhum caminho pessoal.
- Não há teste de tela, de integração, nem de fixture que leia a pasta real.
- Cada arquivo roda sozinho: vitest com vários arquivos sai 0 se um existir.

## Não está nesta folha

- Tela, CSS, i18n, o olho, o custo na tela e a dica: folha 2 (`vigia-olho`).
- O agente Vigia, `periodos.jsonl`, ordens e o especialista: tarefa 296.
- Mudança em `src/middleware.ts`, em `painel-arquivo.ts` ou no esquema do banco.
- Qualquer número real, custo real ou caminho pessoal em teste, contrato ou commit.

## Perguntas abertas (registrar na entrega; não decidir sozinho)

- **ligado.json quebrado conta como desligado** (B-1). É decisão nossa (D2: nada liga sem clique); o dono pode vetar.
- **Origem ausente é recusada** (B-8). O navegador manda `Origin` no `POST`; se alguma ferramenta local não mandar, a regra segue a do painel.
- **Sucesso do POST** é só 200; o corpo não é contrato (o `atendeGravacao` devolve `versao`). A tela da folha 2 lê o estado pelo `GET`.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e servidor do Vigia: leitura, batida, tempo, gravação atômica e erro (VS-1 a VS-9)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7, B-10]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "rota de gravação: origem, tipo, corpo, clique e erro sem caminho (VR-1 a VR-6), e a guarda estática do repositório"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-8, B-9]
    terminal: true
    expected_duration_sec: 120
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_2 && eval_1
```

## Papéis

- supervisor: Lara | agentspec:architect:genai-architect
- worker: Nico | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Remover os dois arquivos criados (`src/server/vigia.ts`, `src/app/api/vigia/route.ts`). A folha não grava no banco nem em arquivo de outro agente; a pasta real não é tocada pelos testes.

## Observability Hooks

(none)

## Anti-Patterns

- Gravar na pasta real nos testes, ou sem `FABRICA_VIGIA_DIR` apontado para um temporário.
- Copiar a guarda de `atendeGravacao` em vez de reusá-la.
- Chamar modelo, subir servidor ou rodar build nesta folha.
- Editar os testes VS-* ou VR-* depois da assinatura.

## Do-Not-Touch

- `src/middleware.ts`
- `src/server/painel-arquivo.ts`
- `src/server/runtime.ts`
- `src/server/db.ts`
- `src/server/ingest.ts`
- `src/server/derive.ts`
- `src/server/metrics.ts`
- `package.json`
- `next-env.d.ts`

## Open Questions

Ver "Perguntas abertas" acima.
