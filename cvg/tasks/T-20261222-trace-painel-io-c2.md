---
id: T-20261222-trace-painel-io-c2
title: "Painel de entrada e saída do span, a um clique"
titulo: "Painel de entrada e saída do span"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/TraceDetalhe.tsx
  - src/app/globals.css
creates_paths: []
source_note: "F15b trace-painel-io"
created: 2026-12-22T07:10:00Z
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
accepted_at: 2026-12-22T13:21:02Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-22T12:40:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:974b01d735c772d3c29c4a8d05d5b77c05f7495805824c2e0a9281202df505a2
accepted_tier: 1
accepted_attempt_id: 16734474-5561-49f1-8ce9-77089f0341fc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:974b01d735c772d3c29c4a8d05d5b77c05f7495805824c2e0a9281202df505a2
acceptance_record_digest: sha256:079e2c37e71cb81ee2c11fd766fee8c155dc8ffa0df9e8270dd7da433c28d840
---
Papel: worker Fio | claude-best-practices-specialist; leia a definição dela e atue como tal.

# O painel Entrada e Saída do span (conteúdo e um clique)

## Pedido do dono
eu quero a parte de traces e spans como uma aba, filtrável, útil. Na parte de traces desta aba, eu quero ver de forma clara e estruturada as estatísticas, o que mais você achar útil, a Entrada literal Clara, e o output, de todas as atividades de todos os agentes

eu não consigo ver detalhes dos Spans. quero poder ver detalhes de forma fácil, bem bonita e organizada, dentro da aba Traces, sem muitos cliques, que mostre de forma muito boa a entrada input e a saída output

## Behavior
- **B-1** — Em `/traces/<id>`, o span selecionado na cascata (`?span=<id>` ou a seleção inicial) abre o painel `<aside role="region" aria-label="Entrada e saída">` (componente novo `src/components/TraceIo.tsx`, usado por `TraceDetalhe.tsx`), à direita da cascata a 1440 px (cascata ~60 %, painel ~40 %, sticky com rolagem própria, `tabindex="0"`). Lê `GET /api/runs/<id da página>/spans/<span>/io` (já existe; devolve `{ kind, input, output, veredito?, semLigacao? }` com mensagens `{ role, name, text, truncated, cutAtBytes, segredos, fonte }`). Cabeçalho do painel: tipo, nome, duração e, quando o span tem, tokens, custo, modelo e esforço [pedido: "a Entrada literal Clara, e o output"]
- **B-2** — Duas seções empilhadas, `data-testid="io-entrada"` (Entrada) e `data-testid="io-saida"` (Saída), cada uma recolhível e aberta; cada mensagem tem o papel em texto (`data-testid="io-papel"`: `system`, `user`, `assistant`, `tool`, `tool_call`…) e o conteúdo em `data-testid="io-texto"`. O texto é **literal**: `white-space: pre-wrap`, escrito com `textContent` (nunca `innerHTML`), sem resumo nem reescrita; `<img onerror>` na entrada aparece como texto [pedido: "Entrada literal"]
- **B-3** — Formatos: texto cercado por três crases vira bloco de código `pre[data-formato="codigo"]` em fonte mono, com o rótulo da linguagem (`data-testid="io-linguagem"`); mensagem inteira que é JSON válido (objeto ou lista) vira `pre[data-formato="json"]` com `JSON.stringify(valor, null, 2)`; o resto é texto. Texto com mais de 40 linhas ou de 4.000 caracteres mostra só as 40 primeiras linhas (ou os 4.000 primeiros caracteres) e o botão `Mostrar tudo` com `aria-expanded` (abre o resto; `Mostrar menos` volta) [pedido: "clara"]
- **B-4** — Segredos: o marcador `[REDIGIDO:…]` do texto aparece como `[segredo removido]` em cor `--muted`, e o bloco diz `N segredo removido neste bloco` (`N segredos removidos neste bloco` no plural), N = `segredos` da mensagem. Mensagem `truncated` mostra a faixa `data-testid="io-corte"` com `Cortado: mostrando os primeiros 32 KiB` (de `cutAtBytes`) e o botão `Ver a fonte`, que mostra `fonte` (arquivo:linha) como texto copiável em `data-testid="io-fonte"` [pedido: "literal"]
- **B-5** — Cada bloco tem o botão `Copiar` (copia o texto literal) e, depois do clique, um aviso `Copiado` numa região `aria-live="polite"`. Juiz (`kind` `julgamento`): o selo `data-testid="io-veredito"` com o veredito em português (`UPHELD` → `aceito`, `REFUTED` → `refutado`) e o tipo do juiz. `semLigacao`: o texto `Sem ligação com a conversa registrada: a fonte não permite saber a entrada e a saída desta chamada.` (nunca inventar conteúdo). Lado vazio: `Sem conteúdo registrado.` [pedido: "de todas as atividades de todos os agentes"]
- **B-7** — Um clique até ler (pedido do dono, 22/12: "sem muitos cliques"): partindo da lista `/traces`, um clique na linha (ou `Enter` nela) abre `/traces/<id>` com um span já selecionado (o `?span=` da URL; senão o 1º span com erro; senão o 1º de modelo) e o painel aberto com a Entrada e a Saída desse span, sem outro clique, para supervisor, worker, sub-worker e juiz; um clique em outro span, ou `↑` e `↓` na cascata, troca a Entrada e a Saída na hora, sem `Enter`; a URL continua `/traces/<id>`, Traces continua a aba ativa e o grafo da arquitetura não aparece [pedido: "sem muitos cliques"]
- **B-6** — `Esc` com o painel aberto fecha o painel e devolve o foco à linha do span; clicar ou `Enter` numa linha abre de novo. O painel usa só tokens de cor existentes, texto ≥ 12 px e axe sem violação grave nos 2 temas a 1440 px. A divisão da altura entre as duas seções, as mensagens agrupadas e a folha de baixo a 390 px são da folha seguinte (`trace-painel-altura`): aqui as duas seções ficam empilhadas, cada uma recolhível [pedido: "clara"]

## Context
`TraceDetalhe.tsx` (folhas anteriores; a cascata está nele) já guardam o span selecionado (`aria-selected`, `?span=`); suba o estado para o pai se precisar, sem mudar o que a cascata faz. A rota `/api/runs/[id]/spans/[passo]/io` e `spanIo` (`src/server/spans.ts`) já existem; já cortam em 32 KiB e tiram segredos (`[REDIGIDO:…]`). Peça a rota só quando o painel está aberto e cancele o pedido anterior ao trocar de span. O corte não traz o tamanho original (só 32 KiB).

## Ciclo anterior

- causa: o c1 (Haiku 5.5 high) estagnou em 3 iterações no TP-12, um teste do supervisor errado: as setas seguem a ordem da cascata (por grupo), e o teste esperava a ordem do tempo (f1 para m1)
- correcao: TP-12 corrigido para a ordem real da cascata (f1, m2, m1, depois f1); commit do teste antes do bind; c2 em Sonnet 5.5 low (id fixado por ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-5-5)
- skill: fabrica-licoes, Painel: asserção de seta numa cascata agrupada segue a ordem dos grupos, não a do tempo; confira a ordem na fixture antes do bind

## Goal
Quem seleciona um span lê, ao lado, exatamente o que entrou e o que saiu dele, em blocos legíveis, sem segredo, copiável, em qualquer tipo de agente (supervisor, worker, sub-worker ou juiz).

## Mensagens esperadas na base (medidas antes do bind)
- `tests/e2e/trace-painel-io.spec.ts` TP-1..TP-9, TP-11 e TP-12 falham na base com `Error: expect(locator).toBeVisible() failed … getByRole('region', { name: 'Entrada e saída' })` (o painel ainda não existe); TP-14 (a URL fica em `/traces/<id>`, Traces ativa, sem grafo) já passa na base e fica como guarda.

## Rótulos
- nenhum rótulo existente muda; `trace-cascata`, `trace-cabecalho` e `traces-tabela` seguem valendo

## Bordas
- entrada: HTML e segredo na entrada (TP-2 e TP-3, eval_1); texto de mais de 40 linhas (TP-5); mensagem acima de 32 KiB (TP-6)
- legado: a cascata, a seleção e `?span=` não mudam (eval_1 guarda `trace-cascata`)
- colisao: trocar de span antes de a resposta chegar cancela o pedido anterior (o painel nunca mostra o conteúdo de outro span; eval_1, TP-8)
- tempo: n/a — o painel pede só o span aberto
- falha: a rota que falha mostra `Não foi possível ler a entrada e a saída deste span.` e `Tentar de novo` (tests/e2e/trace-painel-io.spec.ts TP-8)
- real: tests/e2e/trace-painel-io.spec.ts TP-1 a TP-12 e as capturas do supervisor na prévia com dado real

## Success Criteria

```bash
# eval_1: painel (e2e), typecheck e as telas antigas da página do trace
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/trace-painel-io.spec.ts && npm run typecheck && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/trace-painel-io.spec.ts tests/e2e/trace-cascata.spec.ts tests/e2e/trace-cabecalho.spec.ts tests/e2e/traces-tabela.spec.ts; }
eval_1
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "painel Entrada e Saída: literal, formatos, segredo, corte, copiar, juiz, Esc, folha a 390 e axe (e2e) e as telas antigas da página"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
eval_1
```

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Fio | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou o teste da folha
- mudar `src/server/*`, a lista de Traces, o cabeçalho e as estatísticas; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
