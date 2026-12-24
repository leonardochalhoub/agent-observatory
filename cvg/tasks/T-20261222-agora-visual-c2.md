---
id: T-20261222-agora-visual-c2
title: "O passo na tela: ícone, cartão sem crescer e página que cabe"
titulo: "O passo na tela: ícone e medidas"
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
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/Agora.tsx
  - src/components/Quadro.tsx
  - src/components/agora.css
  - src/components/quadro.css
  - src/components/Graph.tsx
  - src/lib/tarefa-cabe.ts
  - src/lib/agora-texto.ts
creates_paths: []
source_note: "F18a agora-visual"
created: 2026-12-24T20:15:13Z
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
accepted_at: 2026-12-24T21:08:41Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Rita
signed_off_at: 2026-12-24T20:53:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:80e58a501b5bb39e52b00c0a0b27a6e9ed80abbfb2f67e058c875f8373d7750d
accepted_tier: 1
accepted_attempt_id: e261512f-1e86-4208-867f-abf53bd29591
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:80e58a501b5bb39e52b00c0a0b27a6e9ed80abbfb2f67e058c875f8373d7750d
acceptance_record_digest: sha256:8835b007d300ed378673f00f554ae532d548a394f693c31e381a650bd9c3228e
---
Papel: worker Lia | especialista-telas.

# O passo visível sem mexer no tamanho: cartão com custo e duração, página com despacho e grafo, e um ícone por passo

## Pedido do dono
"o que tem errado aqui. demorando muito" (23/12, 21h53, na página da tarefa 221); "essa também só o supervisor" (23/12, 21h38, na mesma página); "por que essa está em andamento como sem ninguém" (23/12, 18h04, com foto do quadro); "crie nova spec para que as tarefas forneçam de forma rápida essa informação: onde as horas e minutos foram, como, quais motivos" (23/12, 15h50).
Da spec (SPEC_F62_AGORA.md): R-5, "O cartão do quadro kanban DEVE dizer o mesmo passo da página, sem ficar mais alto."; A-2, "a página da tarefa continua cabendo na sua tela."
Da direção do Designer (REVISAO_DESIGNER_F62.md, §1, aprovada pelo coordenador): "Cor nunca é o único sinal: o ícone muda de forma e a frase diz a palavra."

Medido na prévia real, com a folha `agora-na-tela` já no painel-v1: (1) o cartão em andamento com passo, custo e duração ("≈ US$ 1,46 · 43 min") passa de 115 px para 133 px de altura a 1272 px (cartão de 238 px); (2) a página a 1272 × 649, com despacho e grafo, passa de 649 px para 656 px com a frase.

Regra da spec (R-6): "o papel em maiúsculas e no gênero do nome".

## Behavior
- **B-1** — Cartão do quadro em andamento com passo: a altura é a mesma com e sem o passo a 1272, 984 e 390 px. A altura da linha `quadro-meta` sem o passo (com o "há") é o teto; com o passo, enquanto passar do teto, saem da linha, nesta ordem, workers, duração e custo, e vão para a dica (`title`) do cartão [pedido: "sem ficar mais alto."]
- **B-2** — Página da tarefa a 1272 × 649 com despacho e grafo: com a frase, `scrollHeight` é no máximo o de sem ela. A caixa do desenho já está no piso de `src/lib/tarefa-cabe.ts` (377 px): `caixaDaTarefa` ganha `frase` (altura da frase com a margem de cima; padrão 0) e o piso desce o mesmo tanto. `.agora-frase` fica com margem `4px 0 0` [pedido: "a página da tarefa continua cabendo na sua tela."]
- **B-3** — Ícone de cada passo, SVG com `aria-hidden="true"`, `data-passo="<etapa>"` e traço de 1,8: 16 px na frase e 12 px no cartão, antes do texto, com 8 px de folga na frase. Desenhos diferentes: ampulheta (fila), lápis (escrevendo), frasco (testando), duas folhas com ✓ (conferindo), seta para cima e para a direita (entregando). A cor vem dos tokens (`--run-t` nos quatro de trabalho; `--color-muted` na fila), nunca fixa em `.tsx`. O texto da frase não muda, e o cartão continua sem crescer com o ícone [pedido: "Cor nunca é o único sinal: o ícone muda de forma e a frase diz a palavra."]
- **B-4** — Nomes Malu, Noemi, Nair, Pilar, Fabi, Irene, Simone e Zoe são femininos; Zeca é masculino. Só as duas listas de `src/lib/agora-texto.ts` mudam [pedido: "o papel em maiúsculas e no gênero do nome"]

## Onde mexer (arquivo e função)
1. `src/components/Agora.tsx`: `PassoIcone({ etapa, tamanho })` (novo, exportado), com o caminho de cada passo em `CAMINHO`. `Frase` põe o ícone de 16 px antes do texto, dentro de um `<span>`.
2. `src/components/Quadro.tsx`, `Meta`: cada parte (`bot`, `custo`, `tempo`, `workers`) ganha `data-parte` quando há passo. Um `useLayoutEffect` com `ResizeObserver` esconde (`hidden`) os `workers` e depois a `tempo` enquanto `scrollWidth > clientWidth`, e escreve o texto que saiu na dica do cartão. O ícone de 12 px entra antes de `cartaoDoPasso`. O `title` fixo com os workers sai de `CartaoQuadro`.
3. `src/components/quadro.css`: a linha com passo fica `flex-wrap: nowrap; overflow: hidden`; `[hidden]` some; o ícone usa `--run-t` e a fila usa `--color-muted`. Sai a regra de `@container` dos workers (a largura agora é medida).
4. `src/components/agora.css`: a cor do `.passo-icone` (tokens).
5. `src/app/tarefas/[numero]/tarefa.css`: `.agora-frase` vira `display: flex; align-items: center; gap: 8px; margin: 4px 0 0`. `src/lib/tarefa-cabe.ts`: parâmetro `frase`. `src/components/Graph.tsx`: passa a altura de `.agora-frase` mais a margem de cima a `caixaDaTarefa`. `src/lib/agora-texto.ts`: só as duas listas de nomes.
6. `tests/e2e/agora-tela.spec.ts` (AG-4): o cartão do teste ganha custo e duração (`metrica(1_460_000_000, 43)`) e perde a checagem da dica, que passa a ser de AV-1 (`testes.patch`).

## Armadilhas
- Com o passo, não use `nowrap` na linha: os trechos encolhem e quebram por dentro (medido: +30 px). Compare a altura com um molde da linha sem o passo.
- O ajuste de largura usa `scrollWidth`, que só mede com o `overflow: hidden` ligado (senão a linha quebra e cresce). Por isso o `flex-wrap: nowrap` vem junto.
- A dica do cartão é escrita pelo efeito, não pelo `title` do JSX: quem mexe em `CartaoQuadro` não pode voltar a pôr um `title` fixo, que apaga a dica.
- O ícone não tem cor fixa: os tokens `--run-t` e `--color-muted` já existem nos dois temas.
- A página não recebe ícone novo além da frase. A caixa do grafo ("Na fila") continua como está.

## Context
Testes novos: `tests/e2e/agora-visual.spec.ts` (AV-1 a AV-3). Ajuste: `tests/e2e/agora-tela.spec.ts` (AG-4), em `draft2/testes.patch`. Os AG-1 e AG-2 não mudam; a frase continua com o mesmo texto. O TP-1 de `tarefa-pagina` está vermelho na base e não entra na conta.

## Ciclo anterior

- causa: AV-1 não repunha o quadro em cada largura, e a assinatura saiu sem rodar o teste corrigido até o fim
- correcao: o caso repõe o quadro no começo de cada volta
- skill: task-spec

## Goal
Quem olha o quadro e a página vê o passo sem que a tela cresça, e vê o passo pela forma do ícone, não só pelo texto.

## Mensagens esperadas na base (antes da mudança)
- AV-1: a 1272, `Math.abs(altura com passo − altura sem passo)` maior que 0,5 px (a altura cresce com o passo, como medido na prévia); em qualquer largura, `[data-parte="tempo"]` não encontrado, porque a parte ainda não existe.
- AV-2: `expect(comFrase).toBeLessThanOrEqual(semFrase)`, com `Expected <= 649`, `Received: 656`.
- AV-3: `[data-passo]` não encontrado no SVG do cartão (o ícone ainda não existe).

## Bordas
- entrada: custo ausente (`nanoUsd: null`) e 0 min de duração, sem a parte "custo" (tests/e2e/agora-visual.spec.ts, AV-3, eval_2)
- legado: o cartão sem passo fica como hoje, com `há 3 min` e as partes sem `data-parte` (tests/e2e/agora-tela.spec.ts, AG-4, eval_2)
- colisao: dois passos no mesmo cartão: a frase mostra o mais antigo (tests/e2e/agora-tela.spec.ts, AG-8, eval_2, já existente)
- tempo: duração de 43 min (a parte "43 min" sai da linha quando não cabe, e vai para a dica); a hora cheia da duração segue o formato da folha anterior (tests/e2e/agora-visual.spec.ts, AV-1, eval_2)
- falha: o cartão sem caber nada: a duração e os workers saem, e o passo fica dentro do cartão (tests/e2e/agora-visual.spec.ts, AV-1, a 390 px, eval_2)
- real: a página de uma tarefa com despacho e grafo a 1272 × 649 (tests/e2e/agora-visual.spec.ts, AV-2, eval_2); o cartão do quadro a 1272, 984 e 390 px (AV-1 e AG-4, eval_2)

## Success Criteria

```bash
# eval_1: tipos (esta folha não cria unidade)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/agora-texto.spec.ts tests/unit/tarefa-cabe.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: o cartão, a página e o ícone (navegador); build fora da trava; só AV- e AG-1, AG-2, AG-4
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  npm run build 2>&1 | tail -40 || { git checkout -q -- next-env.d.ts 2>/dev/null; return 1; }
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/agora-visual.spec.ts tests/e2e/agora-tela.spec.ts -g "AV-|AG-(1|2|4) " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos: o typecheck passa com o ícone, a dica e o ajuste de largura"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "o cartão com custo, duração e workers em três larguras; a página com despacho e grafo a 1272 × 649; o ícone de cada passo; a frase de AG-1, AG-2 e AG-4"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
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
- supervisor: Rita | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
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
