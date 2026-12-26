---
id: T-20261222-comentario-com-ok-c2
title: "Rascunho do supervisor: publicar com o seu ok, não publicar, e o aviso da publicação"
titulo: "Rascunho do supervisor só entra na história com o seu ok"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on:
  - T-20261222-comentario-guarda-e-avisa-c2
  - T-20261222-comentario-guarda-e-avisa-tela-d
supersedes: (none)

touches_paths:
  - package.json
  - src/server/painel-arquivo.ts
  - src/server/comentarios.ts
  - src/server/agile/conversas.ts
  - src/components/Conversa.tsx
  - src/i18n/comentario.json
  - README.md
  - README.pt-BR.md
  - README.es.md
creates_paths:
  - scripts/rascunho.ts
  - src/lib/rascunho.ts
  - src/app/api/tarefas/[n]/rascunhos/[id]/route.ts
source_note: "spec 320 v1, parte 2 (rascunho, publicar e recusar; R-10 a R-13 e A-7, A-8)"
created: 2026-12-26T12:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "ok do dono na spec 320 v1 (dado novo no painel e aviso ao bot) e partes 1 aceitas (servidor e tela); a parte 2 só depois delas"
blocked_reason: (none)
security_class: (none)
source_action_item: "item 320"
tracker_ref: (none)
execution_backend: any
evidence_refs:
  - "~/.local/share/factory/specs/320/v1.md"
  - "parte 2 separada da parte 1 porque a lista de arquivos fora de tests passa de 12 se entrar junto"
tests:
  na: "testes do supervisor, commitados antes do bind: o executor não os muda"
signed_off: true
signed_off_by: dono:item-320:e4863
signed_off_at: 2026-12-26T14:38:54Z
signed_off_sig: hmac-sha256-v3:705d1b9b:46f3556f63e8fd5f14a8f00db71b676044510e289cf223384b01621e52eb0bc0
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T14:57:24Z
accepted_tier: 1
accepted_attempt_id: 7f2f933b-a868-4b6d-a5d2-f26b9bc228f4
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:46f3556f63e8fd5f14a8f00db71b676044510e289cf223384b01621e52eb0bc0
acceptance_record_digest: sha256:fdfe62316d61fef1c62585534e1798b1e6d00031cca441d02188e1a6e911e168
---

# Rascunho do supervisor: publicar com o seu ok, não publicar, e o aviso da publicação

Papel: worker Bia | nextjs-developer.

## Pedido do dono
- P3 (dono, 25/12, Revisão 1, item 23): "Padrão conciso, com evidências e links"
- P4 (dono, 25/12, Revisão 1, item 23): "Com ok, publica e a tarefa acaba; sem ok, fica em espera"
- P2 (item 320, evento e4769): "Sim, avisa o bot"
- Objetivo aprovado (spec 320 v1, seção 2): "o comentário do SUPERVISOR só entra na história com o seu ok"

## Behavior
- **B-1** — `npm run rascunho -- <numero> <arquivo | ->` (`scripts/rascunho.ts`) valida o texto com `validaRascunho` e, se passa, grava uma linha `{"v":1,"id","em","quem":"supervisor","tipo":"rascunho","tarefa":n,"texto"}` em `painel.jsonl` e imprime `{"versao"}`. Recusa com `recusado: <motivo>` no erro, saída 1 e nada gravado: `longo` (mais de 600 letras), `sem-link` (nenhum `[nome](endereço)`), `link-nao-permitido`, `vazio`. Número inválido ou arquivo ilegível: saída 2. O texto nunca vai em argumento nem aparece na recusa. [pedido: "Padrão conciso, com evidências e links"]
- **B-2** — Link só é `http`, `https` ou caminho do próprio painel (uma barra, sem `//` nem contrabarra logo depois). Um `](` que não forma link permitido recusa o rascunho inteiro, no comando. Na tela, o link que não passa sai como texto, não como link. Link permitido abre em outra aba (`target="_blank"`, `rel="noopener noreferrer"`). [pedido: "Padrão conciso, com evidências e links"]
- **B-3** — O texto passa por `redact()` antes de gravar (como o comentário da parte 1). [pedido: "Padrão conciso, com evidências e links"]
- **B-4** — `historia()` devolve `rascunhos`: cada rascunho sem decisão como `estado: "aguardando"`, cada um com `nao-publicar` como `estado: "em-espera"`; nenhum deles entra em `conversa.acontecimentos`. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]
- **B-5** — `POST /api/tarefas/[n]/rascunhos/[id]` com `{"decisao":"publicar"}` grava uma linha `tipo: "decisao"` (quem dono) e chama `avisaBot({..., publicado: true})` uma vez: argv `orchestration send --to bot:<id> --item <n> --type handoff --subject "Rascunho publicado no item <n>" --body-file -`, corpo fixo sem o texto do rascunho e com "pode encerrar". Vale o mesmo desligar e o mesmo limite de 10 por hora da parte 1; decisão gravada mesmo com motivo de aviso. Na história, o rascunho publicado vira fala do supervisor (autor `supervisor`, nome `Supervisor`) na hora da decisão, conta em `conversa.comentarios` e não em `conversa.doDono`. [pedido: "Com ok, publica e a tarefa acaba"]
- **B-6** — `{"decisao":"nao-publicar"}` grava a decisão, não chama o `orca`, responde `{versao, decisao, avisado: false, motivo: null}` e deixa o rascunho em `em-espera`. [pedido: "sem ok, fica em espera"]
- **B-7** — Recusas sem gravar e sem avisar: origem ou tipo errados 403; corpo acima de 1 KiB 413; corpo que não é `{decisao}` só com `publicar` ou `nao-publicar`, id que não é UUID, ou número de tarefa ruim 400; rascunho que não existe ou de outra tarefa 404; rascunho já decidido 409. Falha de gravação 500 e nada chamado. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]
- **B-8** — A aba Conversa mostra, abaixo da lista e acima de "Seu comentário", cada rascunho que espera com o rótulo "Aguardando seu ok" e os botões "Publicar" e "Não publicar"; o que está em espera mostra "Em espera (não publicado)" e nenhum botão. A fala do supervisor mostra o nome em `<b>` (já vem assim, sem outro `<b>`), na ordem do tempo (mais recentes primeiro, como a aba), como texto de React. Mensagens: "Publicado e avisado ao bot.", "Publicado, não avisado: {motivo}.", "Em espera: o rascunho não foi publicado.", e as recusas de 403, 404, 409 e falha. Um envio por vez. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]
- **B-9** — Um `[Abrir](javascript:...)` escrito à mão no arquivo não vira link na tela: sai como texto. [pedido: "Padrão conciso, com evidências e links"]
- **B-10** — Os três README descrevem o comando, o limite de 600 letras, os links aceitos e o que é publicar e não publicar; `scripts/` lista `rascunho`; `package.json` tem `"rascunho": "tsx scripts/rascunho.ts"`. `docs.spec.ts`, `idioma.spec.ts` e `idioma-principal.spec.ts` passam. Os textos novos entram em `src/i18n/comentario.json`, sem repetir chave de outra tabela; `conversa.json` não muda. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]
- **B-11** — Na coluna da conversa, `PainelPontos`, `Rascunhos` e `ComentarioDono` são irmãos: cada um tem a sua `key` (por exemplo `pontos-`, `rascunhos-` e `comentario-` mais o número). Com a mesma `key`, o React duplica o bloco na tela. As três keys ficam diferentes entre si. [pedido: "Com ok, publica e a tarefa acaba; sem ok, fica em espera"]

## Onde mexer (arquivo e função)
- `scripts/rascunho.ts` (novo): B-1. Lê o arquivo ou `-`, `validaRascunho`, `redact`, `gravaRascunho`.
- `src/lib/rascunho.ts` (novo, puro): `LETRAS_DO_RASCUNHO = 600`, `validaRascunho(texto)`, `enderecoPermitido(url)`, `linhasDoRascunho(texto)`. O link é `[nome](endereço)` com um caractere visível no nome que não seja `]`. Servidor e tela usam o mesmo arquivo.
- `src/server/painel-arquivo.ts`: `entra()` lê `tipo: "rascunho"` (para `painel.rascunhos`) e `tipo: "decisao"` (para `painel.decisoes`); linha inválida fica de fora; `gravaRascunho(tarefa, texto)` com `quem: "supervisor"`; `gravaDecisao(tarefa, rascunho, decisao)`; `le()` põe as listas vazias.
- `src/server/comentarios.ts`: `avisaBot` ganha `publicado?: boolean` (assunto e corpo fixos; o mesmo caminho de desligar, sem-orca, sem-item, sem-bot e limite). Sem o parâmetro, a parte 1 não muda.
- `src/server/agile/conversas.ts`: `Autor.tipo` ganha `"supervisor"`; `Rascunho` e `Historia.rascunhos`; `comPainel` junta as falas publicadas e a lista (B-4, B-5). **`rascunhos` só entra no objeto quando há algum rascunho do painel** (ver Bordas, legado).
- `src/app/api/tarefas/[n]/rascunhos/[id]/route.ts` (novo): B-5 a B-7. Origem e tipo por `lePedido`, teto de 1 KiB, `lePainel` para 404 e 409, `gravaDecisao`, `avisaGravacao`, `avisaBot` só para publicar.
- `src/components/Conversa.tsx`: função `Rascunhado` (texto do supervisor, links de `linhasDoRascunho`), `Rascunhos` (caixa, botões, mensagens), `Fala` mostra o rótulo `supervisor` e o texto do supervisor com `Rascunhado`. `Rascunhos` entra entre `<Lista>` e `<ComentarioDono>`, só fora da gaveta. Sem CSS novo: usa as classes de `comentario-dono.css`, sem cor fixa.
- `src/i18n/comentario.json`: as chaves novas. Chaves que já existem em outra tabela não se repetem: "Em espera" fica em `tokenomics.json` e não entra no `Chave` da tela, então a caixa usa "Em espera (não publicado)".
- `package.json`: `"rascunho": "tsx scripts/rascunho.ts"`.
- `README.md`, `README.pt-BR.md`, `README.es.md`: parágrafo sobre o rascunho depois de "Comentar numa tarefa" (e os equivalentes), e `scripts/` com `rascunho`.

## Context
Spec 320 v1, parte 2. Base: `spec/comentario-com-ok` (fe85dfec, com as partes 1 dentro). A parte 1 entrega `avisaBot`, `redact`, `lePedido`, `painel.jsonl` que só cresce e a aba com o campo de comentário. O painel só lê as fontes, salvo o aviso aprovado. CLAUDE.md e `.claude/rules/limites.md` não mudam nesta folha.

## Mensagens esperadas na base (não medidas)
- `scripts/rascunho.ts` e `src/lib/rascunho.ts` não existem; a rota de decisão não existe (404 do Next).
- `historia()` não devolve `rascunhos`; `Autor.tipo` não tem `supervisor`.
- A aba não mostra "Aguardando seu ok". Medido: os três testes de tela falham (`Aguardando seu ok` nunca aparece; o clique em Publicar dá timeout de 10 s).
- Vermelho já no painel-v1 e fora do eval: DP-E3, agile-escala, agile-muda.

## Ciclo anterior

- causa: dois blocos irmaos da aba com a mesma key duplicavam a tela
- correcao: B-11 e teste de key propria; mesmo restante
- skill: factory-licoes

## Goal
Um rascunho do supervisor entra por comando, fica "Aguardando seu ok" na aba, só vira fala com o seu Publicar (que avisa o bot com mensagem fixa e curta), e Não publicar deixa em espera sem aviso.

## Bordas
- entrada: rascunho de 600 letras passa, 601 recusa; sem link com nome, vazio, `javascript:`, `//`, `[ ](…)` recusam (eval_1, B-1, B-2); decisão com campo extra, `decisao` fora da lista, corpo acima de 1 KiB (eval_1, B-7); `Publicar` dado com dois cliques: um envio só (eval_2, B-8).
- legado: `painel.jsonl` com linhas antigas e uma estragada: a leitura segue e o rascunho novo entra no fim (eval_1, B-4); `historia()` de tarefa sem rascunho segue igual à parte 1, sem a chave `rascunhos` (eval_1, `conversas.spec.ts` CV-7).
- colisao: dois rascunhos na mesma tarefa: decidir um não muda o outro (eval_1, B-4, B-5); segunda decisão do mesmo rascunho 409 (eval_1, B-7); tela com dois rascunhos e um publicado (eval_2, B-8).
- tempo: a publicação conta no limite de 10 por hora; a 11ª fica guardada e responde `limite` (eval_1, B-5).
- falha: Orca falha: decisão fica, motivo `orca-falhou` na tela (eval_2, B-8; eval_1, B-5); gravação falha 500, nada chamado (eval_1, B-7).
- real: nenhum `orca` de verdade nos testes; os falsos de `comentario-orca-falso.ts` e `comentario-orca.ts` anotam argv e entrada padrão (eval_1 e eval_2).

## Success Criteria

```bash
# eval_1: tipos, unidade (cada arquivo novo roda sozinho) e varreduras; até 2 min
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck || return 1
  npx vitest run tests/unit/comentario-rascunho.spec.ts || return 1
  npx vitest run tests/unit/comentario-decisao.spec.ts || return 1
  npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/docs.spec.ts tests/unit/static.spec.ts tests/unit/conversas.spec.ts tests/unit/comentario-conversa.spec.ts tests/unit/comentario-aviso.spec.ts tests/unit/comentario-rotas.spec.ts
}
# eval_2: build, tela da folha, e a aba que já existia (sem integração nesta folha)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return 1
  git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/comentario-com-ok.spec.ts || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/conversa-na-tarefa.spec.ts tests/e2e/comentario-conversa.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos; comando (600, 601, link, redação, sem gravar na recusa); histórico com rascunhos; decisão (argv, corpo fixo, desligar, limite, falha, recusas 403/400/404/409/413); docs e textos; conversas (CV-7 sem a chave nova)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-10, B-11]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "tela de verdade: Aguardando seu ok, Publicar com um aviso (argv exato, corpo sem o rascunho), Não publicar sem aviso, javascript fora de link, Orca falhando; aba de comentários e conversa-na-tarefa sem regressão"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-8, B-9]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
- supervisor: Teo | agentspec:architect:the-planner
- worker: Bia | nextjs-developer
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos da folha. Os rascunhos e as decisões já gravados em `painel.jsonl` ficam, porque o arquivo só cresce; a aba os mostra como estão, e nenhum teste grava na pasta do dono (todos usam pasta temporária via `OBS_AGILE`).

## Observability Hooks
(none)

## Anti-Patterns
- passar o texto do rascunho em argumento, em assunto ou por shell (`exec`, `shell: true`), nem no aviso da publicação
- mudar `tests/unit/conversas.spec.ts` ou qualquer teste congelado para passar (CV-7 e os da parte 1 ficam como estão)
- pôr a chave `rascunhos` no objeto de `historia()` quando não há rascunho
- repetir uma chave de texto que já existe em outra tabela; o `Chave` da tela não enxerga `tokenomics.json`
- `innerHTML`, `dangerouslySetInnerHTML`, cor fixa em `.tsx`, ou CSS novo com cor fixa
- um `<b>` a mais no nome da fala do supervisor (o teste lê o `<b>` que já vem)
- a sequência `shell:` em `src`, nem em comentário
- chamar o `orca` de verdade nos testes

## Do-Not-Touch
- testes existentes, congelados (o eval roda, o executor não muda): `tests/unit/conversas.spec.ts`, `tests/unit/comentario-conversa.spec.ts`, `tests/unit/comentario-aviso.spec.ts`, `tests/unit/comentario-rotas.spec.ts`, `tests/unit/comentario-tela.spec.ts`, `tests/unit/comentario-orca-falso.ts`, `tests/e2e/comentario-conversa.spec.ts`, `tests/e2e/comentario-orca.ts`, `tests/e2e/conversa-na-tarefa.spec.ts`, `tests/fixtures/idioma/**`; os novos desta folha (`tests/unit/comentario-rascunho.spec.ts`, `tests/unit/comentario-decisao.spec.ts`, `tests/e2e/comentario-com-ok.spec.ts`) só mudam se o contrato mudar antes
- `src/server/redact.ts` (só se usa); `src/server/runtime.ts`, `src/server/db.ts`, `src/server/adapters/**` (só leitura)
- `src/components/ComentarioDono.tsx`, `src/components/comentario-dono.css`, `src/i18n/conversa.json`, `src/i18n/tokenomics.json`, `src/i18n/principal.json`, `src/app/tarefas/**`
- `CLAUDE.md`, `.claude/**`, `cvg/**` (exceto esta folha), `tasks/_state.yaml`, o `painel.jsonl` real do dono

## Open Questions
- **Aviso da publicação sem o texto.** O bot recebe só "pode encerrar" e o número do item; não recebe o que foi publicado. Confirmar com o dono.
- **Não publicar só no painel.** O item do Orca não muda; o painel não escreve no Orca, então "em espera" vale na tela e na história.
- **Redação antes do limite.** O limite de 600 letras conta o que o supervisor escreveu; a redação pode encurtar o texto gravado.
- **Tabela de motivos repetida.** `Conversa.tsx` repete a tabela `MOTIVO` de `ComentarioDono.tsx` (6 linhas); unificar exige exportar dela, fora do limite de 12 arquivos.
- **CLAUDE.md sem o comando.** A tabela de comandos de CLAUDE.md não lista `npm run rascunho`; fica para a folha de documentação do Claude.
- **Testes existentes do eval.** Os testes que o eval roda e não mudam estão em Do-Not-Touch, não em touches_paths; se o dono quiser outro critério, mudo a lista.
- **Teste real do `send`.** Continua não conferido, como na parte 1.
