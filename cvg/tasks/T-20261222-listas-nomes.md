---
id: T-20261222-listas-nomes
title: "A lista mostra o nome do agente e do projeto, não o código da sessão"
titulo: "Lista com o nome do agente"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-listas-tela-f]
supersedes: (none)

touches_paths:
  - src/server/metrics.ts
  - src/server/lista.ts
  - src/components/Lista.tsx
creates_paths: []
source_note: "F18a listas-tela"
created: 2026-12-26T01:25:11Z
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
accepted_at: 2026-12-26T05:39:09Z
evidence_refs: []

tests:
  na: "teste comitado antes da assinatura"
signed_off: true
signed_off_by: supervisor:Iara
signed_off_at: 2026-12-26T05:32:45Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2daceb2a869ff3b2bb37ce5e03707549894030e7a299b388e75a71da31106710
accepted_tier: 1
accepted_attempt_id: 0741cff8-f9e1-416f-a14a-f4df6746f88b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2daceb2a869ff3b2bb37ce5e03707549894030e7a299b388e75a71da31106710
acceptance_record_digest: sha256:cbf525d18bace8e7aaad50e57861af052a10267648e56283ae592209d79d8983
---
Papel: worker Otto | especialista-telas;

# Cada cartão e cada parte com lista abre a lista com o mesmo número (folha B, listas-tela)

## Pedido do dono
"Sim, como está" (tarefa 243, evento e4759), sobre a amostra aprovada e esta nota dela: "cada cartão e cada parte com lista abre a lista com o mesmo número, o mesmo período e a mesma factory. Ver a fonte continua em todo número. O tempo só aberto não tem lista."

## Behavior
- **B-1** — Nas listas de custo e de agentes, cada linha de `/api/lista` ganha `titulo`: o nome da execução pela mesma regra das outras telas (`nomeDaExecucao` em `src/server/metrics.ts`); `agente` continua o identificador [pedido: "abre a lista com o mesmo número"]
- **B-2** — A coluna Agente mostra `titulo · projeto` (só `titulo` quando ele já contém o projeto, ou sem projeto), nunca o identificador [pedido: "abre a lista com o mesmo número"]

## Onde mexer
1. `src/server/metrics.ts`: exporte uma função que devolve o nome de cada execução pedida (ids), reusando `nomeDaExecucao`, `primeiroPedido` e `dadosDaFabrica` como as funções vizinhas.
2. `src/server/lista.ts`: põe `titulo` em cada `LinhaSessao`.
3. `src/components/Lista.tsx`: a primeira coluna usa `titulo` e `projeto`.

## Context
Base `painel-v1`. Dados da lista vêm de `/api/lista` (folha A): `{ linhas, total }`. Contas do cartão em `src/server/dashboard.ts`. Período e factory no endereço; o Dashboard já tem `enderecoDaFactory` e `Periodo`.

## Ciclo anterior

- causa: a lista entrou mostrando o identificador da sessão
- correcao: o teste passa a exigir o nome
- skill: factory

## Goal
Cada número com lista abre a lista com o mesmo número, o mesmo período e a mesma factory, e cada número tem a sua fonte.

## Rótulos
- Equivalente em API
- Tarefas concluídas
- Aceitas na 1ª tentativa
- Tempo dos agentes
- agentes trabalhando
- tempo só aberto
- Ver a fonte

Textos novos (não mudam o português de tela existente): "Voltar ao Dashboard", "Esta lista abriu de", "sem lista com este número ainda", "Total: …".

## Bordas
- entrada: n/a — uma linha de tabela, coberta por eval_1
- legado: endereços em português seguem abrindo (eval_1)
- colisao: n/a — uma linha de tabela, coberta por eval_1
- tempo: n/a — uma linha de tabela, coberta por eval_1
- falha: n/a — uma linha de tabela, coberta por eval_1
- real: n/a — uma linha de tabela, coberta por eval_1

## Decisões (fechadas pela coordenação)
- P-1: "Ver a fonte" também em Tarefas e Aceitas, com a regra da amostra (`regras.tarefas`, `regras.aceite`), e a nota de origem, sem registros de chamada: campos `tarefas` e `aceite` em `FIELD_RULES`.
- P-2: "tempo só aberto" mantém o "Ver a fonte" (`duracao`), sem link.

## Faixa

Decisão da coordenação (tarefa 243): a faixa segue a amostra aprovada. Título em cima; as três partes em grade de três colunas; o nome de cada parte na linha de baixo; "Ver a fonte" na primeira linha, com o número. O "?" fica no canto superior direito, clicável, com alvo de 44 px abaixo de 1200 px. A barra de 4 px fica colada na base.

Medido no código do laço com este CSS (cópia privada, build e e2e verdes):

- 1272 × 649: faixa 85 px = 8 (padding) + 16 (título) + 6 (margem) + 47 (partes: 24 do número + 4 + 16 do nome, com 3 px de folga) + 8 (padding). Quadro com 285 px, página com 649 px (sem rolagem), sem rolagem de lado.
- 1140 × 662: faixa 110 px. A parte "tempo só aberto" tem a nota "sem lista com este número ainda" e vai para uma linha a mais (72 px); a grade estica as três partes para 72. Conta: 8 + 16 + 6 + 72 + 8 = 110.
- 390 × 844: faixa 198 px (partes de 160 px: o nome quebra em duas ou três linhas dentro de colunas de ~112 px). Página de 1520 px, rola na vertical, sem rolagem de lado.

```css
.tempos {
  position: relative; box-sizing: border-box; margin-top: 8px; padding: 8px 12px; border-radius: var(--radius-md);
  background: var(--color-subtle); box-shadow: inset 0 0 0 1px var(--color-border); color: var(--color-ink);
}
.tempos h2 { margin: 0 32px 6px 0; font-size: 12px; line-height: 16px; font-weight: 600; color: var(--color-ink); }
.tempos .esqueleto { display: inline-block; width: 40px; height: 16px; vertical-align: middle; }
.tempo-partes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.tempo-bloco { position: relative; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 6px; min-width: 0; }
.tempo-bloco .fonte { margin-left: auto; }
.nota-sem-lista { min-width: 0; font-size: 12px; line-height: 16px; color: var(--color-muted); white-space: normal; }
.tempo-marca { flex: none; align-self: center; box-sizing: border-box; width: 8px; height: 8px; }
.tempo-marca.agentes { border-radius: 50%; background: var(--run-t); }
.tempo-marca.bots { border-radius: 8px 8px 8px 2px; background: var(--serie-custo); }
.tempo-marca.aberto { border: 1px solid var(--color-muted); border-radius: 50%; background: transparent; }
.tempo-barra .agentes { background: var(--run-t); }
.tempo-barra .bots { background: var(--serie-custo); }
.tempo-barra .aberto { background: var(--color-muted); }
.tempo-numero { font-size: 20px; line-height: 24px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--color-ink); }
.tempo-numero button.num { font: inherit; color: inherit; }
.tempo-unidade { font-size: 12px; line-height: 16px; font-weight: 400; color: var(--color-muted); }
.tempo-nome { order: 1; flex: 1 1 100%; font-size: 12px; line-height: 16px; font-weight: 400; color: var(--color-muted); }
.tempo-ajuda { position: absolute; top: 6px; right: 8px; }
.tempo-explica {
  position: relative; box-sizing: border-box; width: 24px; height: 24px; margin: 0; padding: 0; cursor: pointer;
  border: 1px solid var(--color-control-border); border-radius: 50%; background: transparent; color: var(--color-ink);
  font-size: 12px; line-height: 16px; font-weight: 600;
}
@media (max-width: 1199px) {
  .tempo-explica::after { content: ""; position: absolute; inset: -11px; }
}
.tempo-explicacao {
  position: absolute; top: 100%; right: 12px; z-index: 20; box-sizing: border-box; width: 320px; margin-top: 4px; padding: 12px;
  border-radius: var(--radius-md); background: var(--color-subtle); box-shadow: inset 0 0 0 1px var(--color-border);
  color: var(--color-ink); font-size: 12px; line-height: 16px; white-space: normal;
}
.tempo-explicacao p { margin: 0 0 8px; }
.tempo-explicacao p:last-child { margin-bottom: 0; }
.tempo-barra { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; display: flex; }
.tempo-barra span { flex: 1 1 0; min-width: 3px; }
```

Sem o bloco `@media (max-width: 1139px)` de antes (coluna única): a grade vale em todas as larguras. Os `.fonte` seguem com o `min-height: 44px` até 900 px, como em "Ver a fonte".

Testes da faixa ajustados (sem commit, em `pasta-b` e na árvore de trabalho): `tests/e2e/dashboard-tres-tempos.spec.ts`. TD-1 espera 85 px a 1272 e a conta em comentário; TD-4 espera 110 px a 1140 e uma linha de grade (mesmo topo) de 1140 a 390 px, no lugar das três linhas; TD-5 e TD-6 esperam 85 px.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/lista-dados.spec.ts
}
```

Eval_2 com `-g` só nos casos que medem o que muda (meta: 3 min de navegador). Nos arquivos de guarda: `CB-1` e `CB-6` (quadro-cabe: altura da página e título do quadro com a faixa de indicadores), `AC-1` (aviso no canto, sem tocar indicador), `TQ-6` (tira-do-quadro: a página não rola, mesma cena). Na home: `PI-2`, `TD-1`, `TD-3`, `TD-4`, `IP-6`. Todo o `listas.spec.ts` entra, por ser novo. O caso mais pesado é `LT-2`.

Casos `-g` do `tests/e2e/listas.spec.ts`:
`LT-1` cartões com link e período/factory; `LT-2` rodapé = número do cartão, por tipo, período e factory (colisao, real); `LT-3` partes da faixa e "–" de bots sem link; `LT-4` "Ver a fonte" é irmão do link em todo número; `LT-5` cabeçalho: voltar, título, origem; `LT-6` tipo ou parte inválida; `LT-7` endereço legado; `LT-8` sem número, sem link (tempo); `LT-9` Tarefas e Aceitas: "Ver a fonte" com a regra e a nota de origem; `LT-10` textos nos três idiomas e sem "Proposta"; `LT-11` falha com "Tentar de novo"; `LT-12` celular 390 px; `LT-13` teclado.

Testes antigos ajustados no disco (sem commit): `tests/e2e/pagina-inicial.spec.ts` (PI-2), `tests/e2e/idioma-principal.spec.ts` (IP-6), `tests/e2e/dashboard-tres-tempos.spec.ts` (TD-3). Os outros arquivos que `conferencia.py` lista citam rótulos ou visitam a home sem clicar o número dela (grep). Eles medem o layout da home e entram na eval_2 só com os casos de `-g` acima. Não foram rodados (sem build nem tela nesta folha).

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, tabela de idioma e varredura de src (static)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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
  timeout_minutes: 45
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
- supervisor: Iara | agentspec:architect:genai-architect
- worker: Otto | especialista-telas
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
