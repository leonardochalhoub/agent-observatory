---
id: T-20261222-gaveta-na-hora-d
title: "Gaveta da história: resposta pronta por URL e foco no diálogo"
titulo: "Gaveta da história abre na hora e com o foco no diálogo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: especialista-dados-ts
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/api/agile/route.ts
  - src/server/runtime.ts
  - src/components/Agile.tsx
  - src/components/Conversa.tsx
  - src/components/agile.css
creates_paths: []
source_note: "Gaveta da história, folha gaveta-na-hora (tarefa 249, parte 3); a spec fica fora do repositório"
created: 2026-12-26T04:10:00Z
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
  na: "testes do supervisor (tests/unit/gaveta-na-hora.spec.ts e os casos HG-10 e HG-11 em tests/e2e/historia-na-gaveta.spec.ts), commitados antes do bind"
signed_off_by: supervisor:Heloísa
signed_off_at: 2026-12-26T04:47:04Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6c4d406944a365a75cae857b9391c098c068a0dc7c9165f3038fd4db34898ecf
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T04:58:43Z
accepted_tier: 1
accepted_attempt_id: cb570e70-cc53-4280-9cf5-5c17507bd388
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6c4d406944a365a75cae857b9391c098c068a0dc7c9165f3038fd4db34898ecf
acceptance_record_digest: sha256:8b9f190a7b959d532875aff911f8de801528f24f9a5ce491de6b410579327f26
---

Papel: worker Rui | especialista-dados-ts.

# Gaveta da história: resposta pronta por URL e foco no diálogo

## Pedido do dono

A gaveta da história abre sem a espera de 17 s da primeira vez em cada tarefa, e o que a pessoa lê no topo e nos detalhes segue a página da tarefa. Fonte: spec da tarefa 249, parte 3 (fora do repositório).

Trechos da spec:

> "título, situação, pontos e épico aparecem sem rolar"
> "como já mudam na página da tarefa"
> "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado"
> "O que sair diferente dela vai ao Designer e só fica com nota 9 ou mais"
> "a primeira abertura de cada tarefa não pode refazer a árvore"
> "não trave a rolagem do fundo"
> "sem a chave do épico"

- A URL canônica entra no FIM da lista `OITO` de `src/server/runtime.ts`, depois de `/api/tokenomics`.

## Behavior

- **B-1** — GIVEN dois números de tarefa válidos WHEN a gaveta pede `/api/agile?tarefa=<n>` THEN as duas respostas usam a mesma chave de resposta pronta, `/api/agile?tarefa=0`, e a árvore não é montada por nenhum deles; se a resposta pronta falha, a página é montada aqui como hoje e responde 200 (GT-1, GT-4). [pedido: "como já mudam na página da tarefa"]
- **B-2** — GIVEN o servidor ligando WHEN o aquecimento começa THEN a URL canônica `/api/agile?tarefa=0` entra no aquecimento, na fila da hora (GT-2). [pedido: "a primeira abertura de cada tarefa não pode refazer a árvore"]
- **B-3** — GIVEN um valor que não é número de tarefa (`abc`, `7x`, vazio, 16 dígitos) WHEN a rota recebe `?tarefa=` THEN responde 400 antes de ler o banco ou a resposta pronta (GT-3). [pedido: "como já mudam na página da tarefa"]
- **B-4** — GIVEN a gaveta abre (clique ou Enter) WHEN ela aparece THEN `document.activeElement` é o próprio `dialog.gaveta` (tabIndex -1, sem contorno), não o link da chave; o Tab segue preso dentro dela e o Esc fecha (HG-10, HG-5, HG-8). [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado"]
- **B-5** — GIVEN a gaveta aberta WHEN se olha o topo THEN "Copiar link" e "Abrir em página" têm o mesmo estilo: contorno de 1 px e sem sublinhado, nos dois temas (HG-11). [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado"]
- **B-6** — GIVEN largura abaixo de 1200 px WHEN a gaveta aberta THEN os dois botões do topo e o ✕ têm alvo de 44 px de altura, e o ✕ também 44 px de largura (HG-11). [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado"]
- **B-7** — GIVEN a gaveta aberta WHEN a pessoa rola além do fim THEN `.gaveta` tem `overscroll-behavior: contain` e a página de trás não rola (HG-11). [pedido: "não trave a rolagem do fundo"]
- **B-8** — GIVEN a gaveta com os detalhes WHEN se lê a coluna THEN a ordem é Pontos, Épico, Responsável, Quem pediu, Factory; a página da tarefa não muda (HG-11, conferida em pt). [pedido: "como já mudam na página da tarefa"]
- **B-9** — GIVEN a gaveta aberta WHEN se olha o alto THEN a chave do épico (ex. EP-1) fica ao lado do nome do épico, na mesma linha, como na amostra (HG-11). [pedido: "sem a chave do épico"]
- **B-10** — GIVEN a gaveta aberta a 1272 × 649 WHEN se olha THEN título, situação, pontos e épico aparecem sem rolar (HG-11). [pedido: "título, situação, pontos e épico aparecem sem rolar"]
- **B-11** — GIVEN os itens B-4 a B-10 WHEN a tela está em pt, es ou en, e em tema claro ou escuro THEN valem igual nos seis casos, e tudo funciona pelo teclado (HG-10, HG-11). [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas, pelo teclado"]

## Context

- Base: `origin/painel-v1` em `99796115`. A página da tarefa (`Conversa.tsx` sem gaveta) não muda de ordem nem de conteúdo.
- A causa: a gaveta (`HistoriaNaGaveta`, em `src/components/Agile.tsx`) pede `/api/agile?tarefa=<n>` pelo `Conversa` com o `gaveta` prop (`src/components/Conversa.tsx`, linha ~623). A rota (`src/app/api/agile/route.ts`) responde `paraPaginaDaTarefa(arvore(db))`, que não depende de `n`, mas `reply()` (`src/server/runtime.ts`) guarda a resposta pronta por URL. Cada tarefa nova refaz a árvore inteira (medido: 17 s, com Pontos e Épico em carregamento).
- O conserto: a rota usa uma URL canônica única para toda tarefa válida; o aquecimento ao ligar leva essa URL; a gaveta põe o foco no `<dialog>` ao abrir.
- Os testes que contam o aquecimento (`tests/integration/respostas-prontas.spec.ts`, lista `OITO`; `tests/unit/traces-na-hora.spec.ts`, TNH-2d, que conta 13 e fatia `slice(10)`) passam a contar a URL nova: ajustam-se na folha.

## Onde mexer

- `src/app/api/agile/route.ts`: com `?tarefa=<n>` válido, a resposta pronta é a da URL canônica `/api/agile?tarefa=0`; `n` inválido segue 400 (`DIGITOS`).
- `src/server/runtime.ts`: a URL canônica entra no aquecimento, com a fila da hora (`DA_HORA`), e a lista de `OITO` mantém a ordem.
- `src/components/Agile.tsx` (`HistoriaNaGaveta`): ao abrir, `dialogo.current.focus()` com `tabIndex={-1}` no `<dialog>`, sem contorno; o Tab segue preso e o Esc fecha, como hoje.
- `src/components/Conversa.tsx`: os detalhes da gaveta em ordem (Pontos, Épico, Responsável, Quem pediu, Factory); a página da tarefa não muda.
- `src/components/agile.css`: `.gaveta` com `overscroll-behavior: contain`; os dois botões do topo com contorno de 1 px sem sublinhado e os alvos de 44 px abaixo de 1200 px; a chave do épico ao lado do nome no alto.
- `tests/integration/respostas-prontas.spec.ts` e `tests/unit/traces-na-hora.spec.ts`: a contagem e a lista do aquecimento passam a incluir a URL canônica; o resto dos testes fica igual.
- `tests/unit/gaveta-na-hora.spec.ts` (criado): GT-1 a GT-4, com fila falsa e árvore falsa.
- `tests/e2e/historia-na-gaveta.spec.ts`: HG-10 (foco no diálogo) e HG-11 (topo, alvos, rolagem, detalhes, chave do épico, três idiomas e dois temas).

## Ciclo anterior

- causa: o teste de tela procurava um rotulo so em portugues
- correcao: o teste mede o elemento, em qualquer idioma
- skill: factory-licoes

## Ciclo anterior

- causa: o teste de tela procurava o texto em outro elemento
- correcao: o teste passou a medir o elemento do topo
- skill: factory-licoes

## Goal

A gaveta da história abre sem a espera de montar a árvore a cada tarefa nova, com o foco no diálogo, e o topo, os detalhes e os alvos seguem o que o dono pediu nos três idiomas, nos dois temas e pelo teclado.

## Bordas

- entrada: `?tarefa=` vazio, `abc`, `7x` ou com 16 dígitos segue 400 antes de qualquer conta (GT-3) (eval_1)
- legado: n/a — a rota responde o mesmo formato; a página da tarefa sem gaveta não muda (B-8).
- colisao: n/a — o endereço e a gaveta não gravam nada novo.
- tempo: n/a — a resposta pronta segue o prazo que já existe em `prontas.ts`; nada novo com relógio.
- falha: se a resposta pronta não sai, a página é montada aqui como hoje e responde 200 (GT-4) (eval_1)
- real: n/a — nomes e números são inventados ("Loja Aurora", EP-1, PAD-12).

## Success Criteria

Cada critério é uma função bash que devolve 0 (passa) ou diferente de 0 (falha). O primeiro bloco de código é este: o navegador de tela roda só dentro da trava de fila.

```bash
# eval_2: telas no navegador (casos escolhidos com -g); build antes e fora da trava; a trava só em volta do playwright
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/historia-na-gaveta.spec.ts -g "HG-(5|8|10|11)\b" 2>&1 | tail -40
}

# eval_1: tipos, rota, aquecimento e a conta de cada chave; até 2 min, dois workers
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/gaveta-na-hora.spec.ts tests/unit/traces-na-hora.spec.ts tests/unit/agile-rotas.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "rota com URL canônica (GT-1), aquecimento com a URL na fila da hora (GT-2), 400 para número inválido (GT-3), falha segue a página aqui (GT-4); RT-11 de agile-rotas segue"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "telas: foco no diálogo ao abrir, Tab preso e Esc (HG-10, B-4); HG-5 e HG-8 seguem; topo com o mesmo estilo, alvos de 44 px abaixo de 1200, overscroll contido, ordem dos detalhes, chave do épico, título sem rolar, três idiomas e dois temas (HG-11)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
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
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis

- supervisor: Heloísa | agentspec:architect:genai-architect
- worker: Rui | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da lista de `touches_paths` e apagar `tests/unit/gaveta-na-hora.spec.ts` (`git checkout -- <caminhos>`). A gaveta volta a montar a árvore a cada tarefa nova, como hoje, e o foco volta ao link da chave. Nenhum dado gravado muda.

## Observability Hooks

(none — tela e rota sem métrica nova.)

## Anti-Patterns

- **Don't mudar a chave por tarefa** — B-1 pede uma chave só; cada número diferente refaz a árvore, que é o defeito.
- **Don't tirar o 400 de número inválido** — B-3: a consulta `?tarefa=` continua sendo validada antes da conta.
- **Don't pôr o foco no link da chave** — B-4: o foco é do `<dialog>`.
- **Don't editar os testes do contrato** — `tests/unit/gaveta-na-hora.spec.ts`, HG-10 e HG-11 são a prova; a contagem dos aquecimentos é a única coisa que se ajusta.
- **Don't mudar a página da tarefa** — B-8: a ordem nova vale só na gaveta.

## Do-Not-Touch

Arquivos que o executor não pode modificar:

- src/app/api/agile/sprints/route.ts
- src/app/api/agile/rituais/route.ts
- src/server/prontas.ts
- src/server/agile/arvore.ts
- src/components/MudaHistoria.tsx
- src/components/Desempenho.tsx
- tests/unit/agenda-na-hora.spec.ts
- tests/unit/prontas.spec.ts
- tests/e2e/agile-epicos.spec.ts
- tests/e2e/agile-relatorios.spec.ts

## Open Questions

1. **Tamanho da folha** — a lista de `touches_paths` mais `creates_paths` tem nove caminhos; S aceita dois, M três e L cinco. O effort fica S como pedido. Antes do bind, o dono decide: dividir em folhas menores (servidor e tela) ou subir o effort.
2. **Textos novos** — nenhum. Os rótulos "Copiar link", "Abrir em página" e "Fechar" já existem nas três tabelas de `src/i18n/agile.json`.
3. **Chave do épico** — o desenho é o da amostra; se o dono preferir outra posição, B-9 muda.
