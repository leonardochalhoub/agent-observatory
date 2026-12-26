---
id: T-20261222-comentario-guarda-e-avisa-tela-d
title: "Comentário na tarefa: campo na aba Conversa, textos e documentação"
titulo: "Comentário na tarefa: campo na aba Conversa, textos e documentação"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on:
  - T-20261222-comentario-guarda-e-avisa-c2
supersedes: (none)

touches_paths:
  - src/components/Conversa.tsx
  - src/lib/idioma.ts
  - README.md
  - README.pt-BR.md
  - README.es.md
  - CLAUDE.md
creates_paths:
  - src/i18n/comentario.json
  - src/components/ComentarioDono.tsx
  - src/components/comentario-dono.css
source_note: "spec 320 v1, parte 1 (metade da tela); a rota e o aviso são a folha T-20261222-comentario-guarda-e-avisa"
created: 2026-12-26T04:00:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: "T-20261222-comentario-guarda-e-avisa aceita; ok do dono na spec 320 v1 (inclusive a exceção em CLAUDE.md e limites.md)"
blocked_reason: (none)
security_class: (none)
source_action_item: "item 320"
tracker_ref: (none)
execution_backend: any
signed_off: true
evidence_refs:
  - "~/.local/share/factory/specs/320/v1.md"
  - "decomposicao da parte 1 em duas folhas (servidor e tela), porque a lista de arquivos fora de tests passa de 12"

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off_by: dono:item-320:e4863
signed_off_at: 2026-12-26T05:41:52Z
signed_off_sig: hmac-sha256-v3:705d1b9b:43dc785352ab05072083f0e7e102ac5adaac80907f72910a8a8a0a0480ec469b
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T05:51:50Z
accepted_tier: 1
accepted_attempt_id: 4677cf16-e3aa-4d0b-bf45-1d0f5fa51a20
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:43dc785352ab05072083f0e7e102ac5adaac80907f72910a8a8a0a0480ec469b
acceptance_record_digest: sha256:384ce0a9ef2d3c492ffb1fa9b07474a8b4921f9fadf7ac0c673b4bc76b85a6bd
---

# Comentário na tarefa: campo na aba Conversa, textos e documentação

Papel: worker Rui | nextjs-developer.

## Pedido do dono
- P2 (item 320, evento e4769): "Sim, avisa o bot"
- Objetivo aprovado (spec 320 v1, seção 2): "Na página de uma tarefa você escreve um comentário, ele fica guardado no painel"
- Dado pelo dono junto com a spec: "Como desligar. Por comentário: desmarcar 'Avisar o bot'."

## Behavior
- **B-1** — A aba Conversa mostra o comentário do painel na ordem do tempo, como texto puro (um `<b>` digitado sai literal, sem negrito), uma vez, também depois de recarregar a página. O título "Conversa, N comentários" e o "Só os seus (n)" o contam. [pedido: "ele fica guardado no painel"]
- **B-2** — Abaixo da lista, `ComentarioDono` mostra um campo "Seu comentário" (textarea), a caixa "Avisar o bot" marcada ao abrir e o botão "Comentar". O botão manda `POST /api/tarefas/<n>/comentarios` com `content-type: application/json` e `{texto, avisar}`. O campo é limpo só depois de gravado. Enquanto envia, o botão fica desligado (sem envio duplo). [pedido: "Sim, avisa o bot"]
- **B-3** — Resposta na tela, com os textos fixos da tabela (nada de texto do servidor cru): `avisado` → "Guardado e avisado ao bot."; `motivo` `nao-pedido` → "Guardado."; outro motivo → "Guardado, não avisado: {motivo}." com `orca-falhou` → "o Orca não aceitou o aviso", `sem-item` → "o item não está no Orca", `sem-bot` → "o bot dono não está no Orca", `sem-orca` → "o Orca não está configurado", `desligado` → "o aviso está desligado na configuração", `limite` → "passou de 10 avisos nesta hora". Recusa do servidor: 400 → "Não guardado: o texto vai de 1 a 2.000 letras."; 413 → "Não guardado: passou de 16 KB."; 403 → "Não guardado: o painel recusou o pedido."; 500 ou falha de rede → "Não guardado: não foi possível gravar.". Recusa mantém o texto no campo e não tenta de novo sozinha. [pedido: "Sim, avisa o bot"]
- **B-4** — Os textos novos estão em `src/i18n/comentario.json` com espanhol e inglês, com os mesmos `{lugares}`, e `ComentarioDono.tsx` está listado em `tests/fixtures/idioma/conversa-na-tarefa.arquivos`. `idioma.spec.ts` e `idioma-principal.spec.ts` passam. [pedido: "ele fica guardado no painel"]
- **B-5** — Documentação: os três README descrevem o campo, a caixa "Avisar o bot", `avisar_bot` em `config/observatory.json` e o limite de 10 avisos por hora. `CLAUDE.md` e `.claude/rules/limites.md` dizem que o painel manda mensagem ao bot pelo Orca, como exceção à regra "o painel só lê as fontes" (a exceção que o dono aprovou na spec 320). A tabela "Onde cada conta mora" de `CLAUDE.md` ganha `comentarios.ts`. A tabela de rotas de `CLAUDE.md` lista `tarefas/[n]` com `comentarios`. `docs.spec.ts` passa. [pedido: "Sim, avisa o bot"]
- **B-6** — Texto de fora sai como texto do React: nenhum `dangerouslySetInnerHTML` ou `innerHTML`. Cor só por token `var(--...)` no CSS novo, claro e escuro; nenhuma cor fixa em `.tsx`. [pedido: "ele fica guardado no painel"]

## Onde mexer (arquivo e função)
- `src/components/ComentarioDono.tsx` (novo): o campo, a caixa, o botão, o envio e a mensagem (B-2 e B-3). Recebe `numero` e `recarrega` (o `busca.tentar` da conversa) e chama `recarrega()` só depois de gravar.
- `src/components/Conversa.tsx`: monta `<ComentarioDono>` abaixo de `<Lista>`, dentro de `conversa-coluna`. Nada mais muda na lista.
- `src/components/comentario-dono.css` (novo): só tokens de cor.
- `src/i18n/comentario.json` (novo): os textos de B-2 e B-3 (com `{motivo}`). `src/lib/idioma.ts`: importa e junta `comentario.json`, como as outras tabelas. `conversa.json` não muda: um teste exige que ele fique igual ao desenho aprovado.
- `tests/fixtures/idioma/conversa-na-tarefa.arquivos`: inclui `src/components/ComentarioDono.tsx`.
- README.md, README.pt-BR.md, README.es.md: uma seção curta sobre o comentário e o aviso, com os mesmos comandos nos três.
- CLAUDE.md: a exceção do aviso, a rota nova na tabela de `src/app/api` e a linha "Nunca" que hoje proíbe escrever no Orca passa a dizer a exceção.
- `.claude/rules/limites.md` já diz a exceção (o supervisor escreve; o executor não tem permissão em `.claude/`).

## Context
Spec 320 v1, parte 1, metade da tela. Depende da folha de servidor (rota, `painel.jsonl`, aviso). A aba Conversa já existe (`src/components/Conversa.tsx`, `Lista`, `busca.tentar`); este contrato só acrescenta o campo e os textos.

## Mensagens esperadas na base (não medidas)
- A aba Conversa não tem campo nem caixa "Avisar o bot".
- `src/i18n/comentario.json` não tem nenhum dos textos de B-2 e B-3.
- Os README e CLAUDE.md não mencionam comentário do dono nem `avisar_bot`.

## Ciclo anterior

- causa: o teste de tela lia a lista na ordem contraria ao padrao da aba
- correcao: teste le a primeira fala
- skill: factory-licoes

## Goal
Na aba Conversa, o dono escreve um comentário, vê a resposta certa, e o comentário aparece na lista depois de recarregar; a documentação e as regras dizem a exceção do aviso ao bot.

## Rótulos
"Seu comentário", "Comentar", "Avisar o bot", "Guardado e avisado ao bot.", "Guardado, não avisado: {motivo}.", "Guardado.", "Não guardado: {motivo}.", "o Orca não aceitou o aviso", "o item não está no Orca", "o bot dono não está no Orca", "o Orca não está configurado", "o aviso está desligado na configuração", "passou de 10 avisos nesta hora".

## Bordas
- entrada: texto de espaço só (botão desligado ou 400 com a frase de 1 a 2.000 letras); 2.001 letras (400); caixa desmarcada (`nao-pedido`) (eval_2, B-2 e B-3)
- legado: a lista da aba Conversa sem comentário do painel segue igual (eval_2, B-1).
- colisao: duas tentativas seguidas enquanto envia: só um envio (eval_2, B-2).
- tempo: a resposta fica na tela até o próximo envio, sem sumir sozinha (eval_2, B-3).
- falha: rede cai ou servidor responde 500: texto fica no campo, "Não guardado: não foi possível gravar." (eval_2, B-3).
- real: nenhum Orca de verdade na tela; a história vem do `orca` falso de `tests/unit/conversas-fixture.ts` (eval_2).

## Vermelho na base
O componente, os textos e a documentação ainda não existem:
- tests/unit/comentario-tela.spec.ts
- tests/e2e/comentario-conversa.spec.ts

## Success Criteria

```bash
# eval_1: tipos, unidade e varreduras (cada arquivo novo roda sozinho)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck || return 1
  npx vitest run tests/unit/comentario-tela.spec.ts || return 1
  npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/docs.spec.ts tests/unit/static.spec.ts tests/unit/conversa-na-tarefa.spec.ts
}
# eval_2: tela de verdade, com build antes; o navegador roda só com o lock
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build || return 1
  git checkout -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/comentario-conversa.spec.ts || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/conversa-na-tarefa.spec.ts tests/e2e/datas-dos-passos.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "textos nos três idiomas, arquivos listados, documentação com a exceção e a rota, varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "tela: escreve, recarrega e vê uma vez, com texto puro; sem aviso; com aviso falho; campo guarda o texto na recusa"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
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
  timeout_minutes: 60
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
- worker: Rui | nextjs-developer
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos da folha. Os comentários que o dono já escreveu em `painel.jsonl` ficam, porque o arquivo só cresce.

## Observability Hooks
(none)

## Anti-Patterns
- mostrar a mensagem do servidor como texto cru, sem a tabela de B-3
- `innerHTML` ou `dangerouslySetInnerHTML` para mostrar o comentário
- cor fixa em `.tsx` ou em CSS novo sem token
- chamar o Orca de verdade na tela (a história vem do falso)
- mudar um teste ou um eval existente para passar

## Do-Not-Touch
- `src/server/**` (folha de servidor)
- `src/app/tarefas/**`, `src/components/Agile*`, demais componentes que não sejam `Conversa.tsx` e os novos
- testes antigos que abrem a aba Conversa (`conversa-na-tarefa`, `datas-dos-passos`, `agile-escala`, `agile-muda`): só mudam se regredirem, e a mudança vai com o motivo no relatório
- `cvg/**`, `tasks/_state.yaml`, o `painel.jsonl` real do dono

## Open Questions
- **Ordem do bloco.** O campo fica abaixo da lista, como a caixa de comentário de um item; se o dono quiser o campo no topo, muda o `Conversa.tsx` e o teste de posição.
- **Limite de caracteres na tela.** A tela não corta em 2.000; o servidor recusa. Um contador de letras pode vir depois.
