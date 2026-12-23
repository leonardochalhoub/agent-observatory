---
id: T-20261222-quadro-tela
title: "O quadro ao vivo das tarefas, na página principal"
titulo: "Quadro ao vivo na página principal"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Dashboard.tsx
  - tests/e2e/pagina-inicial.spec.ts
creates_paths:
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - tests/e2e/quadro-tela.spec.ts
source_note: "F18a quadro-tela"
created: 2026-12-23T05:55:36Z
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
accepted_at: 2026-12-23T07:02:13Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/quadro-tela.spec.ts
    - tests/e2e/pagina-inicial.spec.ts
signed_off: true
signed_off_by: supervisor:Olga
signed_off_at: 2026-12-23T06:08:21Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7b28dcc08210a621469514e4486a5fbcf6d9a661db9f23993091f66ac7afab9c
accepted_tier: 1
accepted_attempt_id: 079c7999-7edf-4479-af52-2e2e7aed59d0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7b28dcc08210a621469514e4486a5fbcf6d9a661db9f23993091f66ac7afab9c
acceptance_record_digest: sha256:721c0cc7ea08a590e475b2521000f4d807b1c2a9976c3ccf4876a9fef1f5d5a3
---
Papel: worker Lia | especialista-telas; leia a definição dela e atue como tal.

# O quadro ao vivo das tarefas, na página principal

## Pedido do dono
"na main page com dashboards que te pedi, e indicadores, quero um quadro kanban ao vivo, que mostre Tarefas em diferentes status, com cores, bonito. A tarefa pode estar planejada por exemplo, em andamento ou Concluída ou talvez com erro?" (22/12). Sobre os estados dos agentes, no mesmo dia: "talvez rodando devagar em sentido clockwise, devagar, quando o agente tiver em andamento" e "cada status uma leitura visual clara". O desenho é o da amostra que ele viu.

## Behavior
- **B-1** — `<Quadro>` (`section.quadro`, `data-testid="quadro"`) fica embaixo dos indicadores, com o que `/api/quadro` responde. O título "Quadro de tarefas" (`h2`) divide a linha com o aviso ao vivo (`LiveStatus`) e o botão de pausa. São sempre cinco colunas (`section`, `data-testid="coluna-<id>"`, `data-coluna="<id>"`), na ordem da resposta, cada uma com `h3`, o total (`coluna-total`, com " tarefas" para leitor de tela) e uma linha que diz o que o número soma (`coluna-resumo`) [pedido: "que mostre Tarefas em diferentes status"]:
  - Planejada: "na fila"
  - Em andamento: "2 com alguém · 1 sem ninguém" (sem ninguém são os de estado `ocioso`)
  - Esperando: "11 esperam você · 6 outra coisa" ("1 espera você", no singular)
  - Com erro: "parou com falha, ninguém refaz"
  - Concluída: "hoje", "nesta semana", "neste mês" ou "em 6 meses"
- **B-2** — O cartão (`quadro-cartao`, com `data-numero` e `data-estado`) é um link para `/tarefas/<número>` com: o título inteiro, nunca cortado (`quadro-titulo`); o texto do estado, só para leitor de tela; e a linha `quadro-meta`, com um `<span>` para cada um que existir: bot, `usd(total.nanoUsd)` (e " parcial" se faltar preço de alguma chamada), `curto(total.durationMs)`, "3 workers" (se houver) e "há 3 min", com o `title` "Começou em …" (em andamento), "Terminou em …" (concluída), "Parou em …" (com erro) ou "Última mudança em …" [pedido: "bonito"]
- **B-3** — O motivo aparece quando existe (`quadro-motivo`): `motivo`, ou `motivo: relato`, em até 3 linhas, com o texto inteiro no `title`. O estado "Sem ninguém agora" aparece escrito no cartão, porque a coluna não o diz [pedido: "ou talvez com erro?"]
- **B-4** — Cada coluna mostra 3 cartões (Esperando, 2) e, se houver mais, o botão `coluna-mais`: "Ver todas (17)", que abre a lista no lugar e vira "Mostrar menos" (`aria-expanded`). Esc, com o foco dentro da coluna aberta, fecha e devolve o foco ao botão. Esperando aberta separa "Esperam você" de "Esperam outra coisa" (`p.quadro-grupo`), quando há dos dois. Concluída traz 13 cartões e, aberta, o link "As outras 18 estão na aba Tarefas" (`/tarefas`) [pedido: "bonito"]
- **B-5** — Coluna vazia diz isso em texto: "Nada na fila.", "Ninguém trabalhando agora.", "Nada esperando.", "Nenhuma tarefa com erro.", "Nenhuma tarefa concluída no período.". Acima de 900 px, "Com erro" vazia vira um trilho de 56 px, com o nome em pé e o zero; o texto fica para leitor de tela. Com erro, as cinco colunas têm a mesma largura [pedido: "ou talvez com erro?"]
- **B-6** — Cores e formas são as dos estados da arquitetura, pelas variáveis que já existem: Planejada `--criado`, borda tracejada; Em andamento, anel de `--run-a`, `--run-b` e `--run-c` com brilho `--run-g`; sem ninguém `--ocioso`; Esperando `--espera`, barra à esquerda, e fundo levemente laranja quando espera o dono; Com erro `--erro`, borda de 2 px; Concluída `--ok`, fio no topo. A cor nunca é o único sinal [pedido: "com cores"]
- **B-7** — Só quem está em andamento se mexe: o anel é um quadrado atrás do cartão (`::before`) que gira por `transform` (animação `quadro-gira`, 10 s, linear, sentido horário), sem repintar o cartão. O botão (`quadro-pausa`) existe quando há alguém em andamento e diz "Pausar movimento" ou "Retomar movimento", como o da arquitetura. A escolha é a mesma dela: `usePausa()`, de `src/components/giro.ts` [pedido: "rodando devagar em sentido clockwise"]
- **B-8** — Ao vivo: quando um cartão muda de coluna numa resposta nova do mesmo período, ele desliza do lugar antigo ao novo (450 ms, no máximo 3 por vez, por cima dos outros) e ganha um contorno de 2 px, na cor da coluna, que some em 2,6 s. Com o movimento parado, só o contorno. Uma frase em `role="status"` (`quadro-fala`) diz "A tarefa “…” foi para Concluída." ou "5 tarefas mudaram de coluna."; no máximo uma a cada 5 s, menos erro, que fala na hora. O foco fica no mesmo cartão, mesmo quando é ele que anda, sem rolar a página [pedido: "um quadro kanban ao vivo"]
- **B-9** — Trocar o período não pisca: o quadro de antes fica, apagado (`aria-busy`), até o novo chegar, e a troca não conta como mudança de coluna. Sem resposta, "Tentar de novo"; sem tarefa nenhuma, "Nenhuma tarefa registrada ainda." [pedido: "ao vivo"]
- **B-10** — Até 900 px, uma coluna por vez, com um grupo de botões "Escolher coluna" (`aba-<id>`, "Esperando 17", 44 px). Abre em Esperando se alguma espera o dono; senão em Com erro, se houver erro e ninguém em andamento; senão em Em andamento. Depois, só muda quando a pessoa escolhe [pedido: "bonito"]

## Onde mexer (arquivo e função)
- novos: `src/components/Quadro.tsx`, com os estilos dele em `src/components/quadro.css` (`import "./quadro.css"`)
- `src/components/Dashboard.tsx`: põe o `<Quadro>` depois dos indicadores, com a resposta que já busca, e guarda a última para B-9

Já existem: `usePausa` (`src/components/giro.ts`), `curto` e `ha` (`src/lib/indicadores.ts`), `usd` e `dataCurta` (`format.ts`), `Estado`, `LiveStatus`, `ICONE_ESTADO` (`src/lib/estado.ts`) e o tipo `ReturnType<typeof quadro>` (`import type`).

## Medidas
- Grade: `1fr 1fr 1.1fr 56px 1fr`, vão de 12 px; com erro, cinco iguais. Coluna: respiro de 10 px, raio 14. Cartão: respiro de 9 e 12 px, raio 12, altura mínima de 44.
- Letra: título 14/19 px, peso 600; o resto 12/16. Total da coluna: 20 px, peso 600.
- A 1248×790, as colunas começam até y 240, e cada uma mostra ao menos 2 cartões inteiros.
- Não anime a grade: a largura das colunas muda de uma vez, senão o deslize sai do lugar.
- A comparação de lugares roda em `useLayoutEffect`, com `getBoundingClientRect` em relação à caixa das colunas, e a animação é a de `Element.animate`.

## Context
Os testes já estão no repositório: `tests/e2e/quadro-tela.spec.ts`, com a cena inventada de `tests/e2e/dashboard-cena.ts`. `globals.css` desliga animação e transição em tudo; a sua regra vence por ser mais específica.

## Goal
O dono abre o site e vê, sem rolar, o que está planejado, em andamento, esperando, com erro e pronto, com os cartões andando sozinhos.

## Mensagens esperadas na base (medidas em 23/12)
- QT-1 a QT-9: não acha `quadro`, `quadro-cartao` nem `coluna-…`

## Rótulos
- texto novo: "Quadro de tarefas", "Ver todas", "Mostrar menos", "Esperam você", "Esperam outra coisa", "Pausar movimento", "Retomar movimento", "Escolher coluna", "Sem ninguém agora"

## Bordas
- entrada: título de 130 letras, pergunta de 380 e custo de US$ 0,00004 não cortam nem viram zero (tests/e2e/quadro-tela.spec.ts, eval_2)
- legado: tarefa sem custo, sem tempo e sem motivo mostra só o que existe (tests/e2e/quadro-tela.spec.ts, eval_2)
- colisao: cinco tarefas mudam no mesmo aviso: três deslizam, uma frase só (tests/e2e/quadro-tela.spec.ts, eval_2)
- tempo: a frase espera 5 s da anterior, menos a de erro (tests/e2e/quadro-tela.spec.ts, eval_2)
- falha: rota sem resposta mostra "Tentar de novo" (tests/e2e/quadro-tela.spec.ts, eval_2)
- real: na prévia, a 1248×790 e a 984×662, os totais batem com o Orca (tests/e2e/quadro-tela.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/quadro-tela.spec.ts && npm run typecheck
}
# eval_2: o quadro e a página em volta dele
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-tela.spec.ts tests/e2e/pagina-inicial.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "o quadro compila (typecheck)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "colunas, cartões, cores, movimento, ao vivo e celular (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 75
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
- supervisor: Olga | agentspec:architect:genai-architect
- worker: Lia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em `runSummaries`, na lista de Execuções ou no FinOps; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
