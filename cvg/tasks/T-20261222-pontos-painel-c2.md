---
id: T-20261222-pontos-painel-c2
title: "Painel de Pontos com as cartas e os quadros Você, Nós e Medido da amostra"
titulo: "Pontos: cartas e quadros da amostra"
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
  - src/components/Conversa.tsx
  - src/components/MudaHistoria.tsx
  - src/components/muda.css
  - src/i18n/agile-muda.json
creates_paths:
  - src/components/PainelPontos.tsx
source_note: "F18a pontos-painel"
created: 2026-12-25T10:05:27Z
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
accepted_at: 2026-12-25T10:58:47Z
evidence_refs: []

tests:
  na: "testes commitados antes do bind: tests/e2e/agile-escala.spec.ts e tests/fixtures/idioma/agile-muda.arquivos"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-25T10:42:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:5a38c239fd58a083c31fdebab98be42513ff8cea2bdc60d1b37d2835b20548f9
accepted_tier: 1
accepted_attempt_id: d6794e0f-7942-4662-8cd7-2f45261d2464
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:5a38c239fd58a083c31fdebab98be42513ff8cea2bdc60d1b37d2835b20548f9
acceptance_record_digest: sha256:fb369e476875dc57ee53a1c15a308447ce94e11eb170ebacfffeced647fc90d1
---
Papel: worker Breno | especialista-telas.

# Painel de Pontos com o desenho da amostra aprovada

## Pedido do dono
- "colocar os story points esperados por mim para aquela atividade" (24/12). A amostra do Designer, aprovada por você em 24/12 (F4), desenha a tela: escala, pergunta, cartas e os quadros Você, Nós e Medido (R-9). A folha anterior entregou a regra e deixou o desenho de fora.
- Amostra: `~/.local/share/agent-observatory-specs/amostras/agile-sprints/amostra-agile.html` (função `pontos()` e o CSS `.cartas`, `.carta`, `.duelo`, `.lado`). Copie o desenho; não redesenhe. A régua de degraus, o resumo da sprint e a conversão de escala da amostra NÃO entram.

## Behavior
- **B-1** — Na aba Conversa da tarefa há um painel `section.painel-pontos` (título `h2` "Pontos"), o primeiro bloco de `.conversa-coluna` depois do aviso de espera, antes de `.conversa-cartao`. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1 (eval_2).
- **B-2** — No topo do painel, à direita, o botão "Escala: {valores}" (ex.: "Escala: 1 2 3 5 8 13 21", a chave existente "Escala: {nome}" com `VALORES[esc].join(" ")`) abre as três escalas com os nomes de hoje (`aria-pressed` na escolhida). [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1, DS-3 (eval_2).
- **B-3** — Sem o valor do dono: o título menor "Quanto você acha que esta tarefa vale?", as cartas `.cartas > button.carta` (`aria-pressed` na escolhida) com os valores da escala, o botão "Escolha uma carta" desabilitado que vira "Dar meus {n}", e a frase "Os nossos aparecem depois dos seus, para um não puxar o outro.". Escolher a carta não grava; o botão grava `{pontos, escala, antes: null, depois}` pela rota de hoje. Na escala de 1 a 5 cada carta mostra também o tempo do número. Com o valor dado, as cartas saem (muda-se e cancela-se pelo campo dos Detalhes, como hoje). [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1, DS-2, DS-3 (eval_2).
- **B-4** — `.duelo` com três `.lado`, nesta ordem, cada um com `span` (nome), `strong` (valor) e `small` (nota). "Você": o seu valor ou "–"; "estimado antes" ou "ainda não". "Nós": sem o valor do dono, um cadeado (svg `role="img"` com nome "escondido") e "escondido"; com ele, o nosso (`mudado.factory`) e "estimado antes", ou "–" e "sem dado". "Medido": o tempo medido (ex.: "1 h 30 min") e "tempo da tarefa" se `medidoMin` existe e a história está concluída; senão "–" e "quando ficar pronta" (concluída sem hora de começo: "–" e "sem dado"). `.lado.fechado` (borda tracejada) quando não há valor. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1, DS-2, AE-2 (eval_2).
- **B-5** — Desenho copiado da amostra: `.cartas` flex com quebra e 8 px; `.carta` mínimo 46 x 60 px, 20 px, peso 700, borda de 1 px, canto 10 px (a escolhida destacada); `.duelo` em três colunas iguais com 8 px; `.lado` borda 1 px, canto 12 px, texto ao centro; `.lado strong` 30 px / 36 px. Cores só pelas variáveis de `.agile` (claro e escuro). A 390 px nada rola para o lado. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: DS-1, DS-4 (eval_2).
- **B-6** — O veredito (Você subestimou, faixas, mediana, p90, p99 e n) e o aviso de épico saem do campo dos Detalhes e passam para o painel, abaixo dos quadros, uma vez só na página (o "Medido: {tempo}" em texto some: o quadro Medido o diz). O campo dos Detalhes continua com o valor, "(antes n)", "Dê os seus pontos para ver os nossos", "mudado por você" e a lista de hoje. [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: AE-2, AE-3, AE-1, AM-2 (eval_2).
- **B-7** — Textos novos em `src/i18n/agile-muda.json` nos três idiomas, sem repetir chave de outra tabela ("Você", "ainda não" e "sem dado" já existem em outras: reuse). Tradução como na amostra: Nós ["Nosotros","Us"], Medido ["Medido","Measured"], escondido ["oculto","hidden"]. Sai da tabela "Medido: {tempo}". [pedido: "colocar os story points esperados por mim para aquela atividade"] Prova: idioma.spec.ts e idioma-principal.spec.ts (eval_1).

## Onde mexer
1. `src/components/PainelPontos.tsx` (novo): o painel. Recebe `{ numero, dados, item, reler }` como `CampoPontos`. Reusa de `MudaHistoria.tsx` (exporte o que precisar) `useEscolha`, `Falha`, `NOME`, `PRAZO`, `Medicao`, `tempoDe`; a gravação e a falha são as mesmas do campo. Vai dentro de `.agile`.
2. `src/components/Conversa.tsx`: o `useBusca<Agile>('/api/agile?tarefa=<n>', useLiveCalmo(2_000))` de `DoAgile` sobe para `Conversa` (antes do `return` antecipado; url `null` sem história) e é passado aos dois, uma busca só. O painel só aparece com `agile.data` e `item`.
3. `src/components/MudaHistoria.tsx`: exporta as peças; tira do campo `medicao` e o aviso de épico.
4. `src/components/muda.css`: as regras do painel. `.agile button` zera borda e padding: as cartas precisam de seletor `.agile .painel-pontos .carta`. A moldura do painel é a de `.conversa-cartao` (borda `--contorno`, canto 12 px, `--color-subtle`).
5. `src/i18n/agile-muda.json`.

## Bordas
- entrada: a tela só manda valores da escala escolhida; a validação é a da rota, sem mudança (eval_1).
- legado: valor antigo sem escala chega como "fib" do servidor; o quadro mostra o número como veio (AE-3) (eval_2).
- colisao: campo e painel gravam pela mesma rota; a árvore relida vale para os dois (DS-2) (eval_2).
- tempo: história sem hora de começo: quadro Medido com "–", nunca zero (DS-1) (eval_2).
- falha: gravação 500 volta ao valor de antes com "Tentar de novo" (peça `Falha` de hoje; AM-6) (eval_2).
- real: n/a — a prévia se olha à mão depois da entrega, sem gravar ponto.

## Ciclo anterior

- causa: prazo de 240 s do eval_2 menor que os 42 casos dos três arquivos
- correcao: prazo de 480 s; o código passou nos 42
- skill: factory-licoes

## Goal
A aba Conversa da tarefa mostra o painel de Pontos como na amostra aprovada: cartas para dar o seu valor e os quadros Você, Nós e Medido.

## Context
- `src/components/MudaHistoria.tsx`: `CampoPontos`, `useEscolha`, `Medicao`, `Falha`, `NOME`, `PRAZO`.
- `src/components/Conversa.tsx`: `Conversa` e `DoAgile` (a busca da árvore com `?tarefa=`).
- `src/lib/escala-pontos.ts`: `ESCALAS`, `VALORES` (já existe, fica como está).

## Success Criteria

```bash
# eval_1: tipos e textos
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: os três arquivos de tela afetados
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run build 2>&1 | tail -40 && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && flock /tmp/agent-observatory-e2e.lock timeout 480 npx playwright test tests/e2e/agile-escala.spec.ts tests/e2e/agile-muda.spec.ts tests/e2e/conversa-na-tarefa.spec.ts --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e textos nos três idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-7]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "o painel com o desenho da amostra: cartas, quadros, medidas, 390 px e o campo dos Detalhes"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 300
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
- supervisor: Helena | agentspec:architect:genai-architect
- worker: Breno | especialista-telas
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
