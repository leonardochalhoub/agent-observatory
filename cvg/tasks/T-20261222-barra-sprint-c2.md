---
id: T-20261222-barra-sprint-c2
title: "A barra da sprint cabe em 1272 x 649 com nome longo"
titulo: "Barra da sprint cabe"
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
  - src/components/Agile.tsx
  - src/components/sprints.css
creates_paths: []
source_note: "F18a barra-sprint"
created: 2026-12-25T07:06:29Z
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
accepted_at: 2026-12-25T07:26:45Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Diana
signed_off_at: 2026-12-25T07:17:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:37b1c4749adcd07f98b6ce0bfac912426252cefa8cd718aeb1994788577488ec
accepted_tier: 1
accepted_attempt_id: 90fb6660-dc6c-4df3-86c5-b3ef36269dcc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:37b1c4749adcd07f98b6ce0bfac912426252cefa8cd718aeb1994788577488ec
acceptance_record_digest: sha256:4355cf902ea5d24d923456947dc038461dbf6519b15b827a5d8738a38a8f3ed5
---
Papel: worker Vera | especialista-telas; leia a definição dela e atue como tal.

# A barra da sprint cabe em 1272 × 649 com nome longo, com o nome da factory em linha própria e o marcador ◌ em Planejada (folha barra-sprint, tarefa 302)

## Pedido do dono
"acerte a barra da sprint, que o Designer avaliou em 8,9 (relatório RELATORIO_302.md): a 1272x649 a página mede 651 px porque o nome da factory quebra a barra em três linhas; o nome vai com o prefixo Factory; e o marcador Planejada como ele pediu. Meta 9 ou mais e página sem rolar. Não clique Iniciar nem Fechar nos dados reais." (25/12, via coordenador)

Itens do Designer (RELATORIO_302.md, "Rodada do rodapé e dos pontos"): (1) nome em linha própria, o resto em duas linhas; (2) botão de 44 px abaixo de 1200 e conferir o foco; (3) marcador ◌ em "Planejada"; (4) dizer há quantos dias a sprint podia ter começado. O dono ficou com o prefixo "Factory", que contraria o "sem Factory" do Designer: vale o dono.

## Behavior
- **B-1** — [pedido: "o nome vai com o prefixo Factory"] A barra mostra "Factory " seguido do nome da factory, em `.sprint-factory`. Sem factory escolhida, fica "Sem factory", sem prefixo. Prova: eval_2, BR-1, BR-3 e BR-4.
- **B-2** — [pedido: "a 1272x649 a página mede 651 px porque o nome da factory quebra a barra em três linhas"] A 1272 × 649, com nome de cerca de 30 caracteres, o documento não rola (altura ≤ 649), o nome ocupa a linha inteira, o título fica na linha seguinte e a barra tem no máximo três linhas. Prova: eval_2, BR-1.
- **B-3** — [pedido: "o marcador Planejada como ele pediu"] O estado Planejada mostra "◌ Planejada" (em espanhol "◌ Planificada", em inglês "◌ Planned"). "Em andamento" não muda. Prova: eval_2, BR-2. Ver Dúvidas sobre a origem do pedido.
- **B-4** — [pedido: "Meta 9 ou mais e página sem rolar"] Abaixo de 1200 px, o botão principal tem pelo menos 44 px de altura, e o foco fica visível dentro dele. Sem estourar 649 px a 1272 (ver Armadilhas, 3). Prova: eval_2, BR-3.
- **B-5** — [pedido: "página sem rolar"] A 984 × 662 e a 390 × 844, com nome longo, nada corta e nada rola para o lado, nos três idiomas (os testes antigos S-5 e S-6 cobrem a grade inteira). Prova: eval_2, S-5, S-6 e BR-3.

Os nomes dos testes acima são só a leitura do que cada um cobre. Cada eval roda o arquivo inteiro com `-g`; a prova é o caso passar, não o nome.

## Onde mexer (arquivo e função)

São dois arquivos de produto. Nenhum outro muda.

1. `src/components/Agile.tsx` (muda), em `SprintBarra`:
   - `nomeDaFactory`: quando não for `SEM_FACTORY`, a conta vira `` `${t("Factory")} ${nome}` `` (a chave "Factory" já existe em `src/i18n/agile.json`; não cria chave nova).
   - O estado: `{aberta ? t("Em andamento") : `◌ ${t("Planejada")}`}` no `span.sprint-estado`. `data-estado` continua igual.
   - Nada mais muda na função: nem a ordem dos filhos, nem os `data-testid`, nem o texto de aviso.
2. `src/components/sprints.css` (muda): dar ao `.sprint-factory` a linha inteira (por exemplo `flex: 1 0 100%`, depois de `.sprint-barra > * { flex: none }`, para ganhar a regra). O resto cabe em duas linhas. A causa é a coluna de `minmax(0, 440px)` do `.agile-resumo:has(> .sprint-barra)`: com 440 px, o nome e seis itens quebram em três linhas. Se o ajuste da linha não bastar, alargar essa coluna é a alternativa, só no CSS da barra.
   - Item 2: `min-height: 44px` hoje vale abaixo de 900 px (`@media (max-width: 899px)`). Mudar para abaixo de 1200 px só se o eval passar.

Não há mudança de texto novo, nem de tabela de idioma, nem de teste antigo. Só vale o que está acima.

## Armadilhas
1. **A barra mede a coluna, não a janela:** o `.sprint-barra` tem a largura da terceira coluna do resumo (440 px). Medir com um nome curto mente: foi por isso que a prévia de 25/12 deu 649 com nome curto e 651 com o real.
2. **Teste de altura com nome curto não prova nada:** BR-1 usa o nome longo do `NOME_LONGO` (32 caracteres, com o prefixo passa de 40). Não encurte.
3. **Item 2 pode estourar a altura:** um botão de 44 px a 984 pode empurrar a barra para outra linha. Ajuste o espaçamento no CSS da barra para caber.
4. **Espere a tela assentar:** a carga mostra um esqueleto mais alto que a página pronta. Medir antes da carga dá número falso; os testes usam `expect.poll`.
5. **Não clique Iniciar nem Fechar nos dados reais:** os testes usam pasta temporária nova (`OBS_AGILE`) e fatos inventados.
6. **Sem regra de idioma nova:** `idioma.spec.ts` confere que nada solto apareceu; o marcador `◌` é símbolo, não texto.
7. **`next-env.d.ts` é regravado pelo `npm run build`:** não leve essa mudança no commit. Rode `npm run build` antes dos testes de tela.
8. **O repositório é público:** nada de nome real, de projeto real, de custo ou de caminho pessoal em teste, commit ou mensagem.

## Context
- Base: `origin/painel-v1`, com a barra da tarefa 302 já no painel (PR #463 barra no cartão de resumo; PR #464 base).
- `SprintBarra` está em `src/components/Agile.tsx`, depois de `// ---------- a barra da sprint (tarefa 302) ----------`. O estilo está em `src/components/sprints.css`.
- Testes antigos da barra, em `tests/e2e/sprints.spec.ts` (não se mexe neles): S-1 (ordem da barra a 1272), S-5 (três idiomas, dois temas, 1272 × 649 e 390 × 844), S-6 (Iniciar inteiro em 984, 1248, 1272 e 390), S-7 (sem factory a 1272). Também `tests/unit/sprints-textos.spec.ts` (TXT-1, textos novos com espanhol e inglês).
- Amostra do Designer (`amostras/agile-sprints/amostra-agile.html`): a barra não tem ◌ no estado; a legenda de colunas põe "Planejada" na classe `criado`. O ◌ de Planejada aparece no padrão da Tarefa (`src/lib/tarefa.ts`, estado `planned`, ícone ◌) e no quadro do Designer (`REVISAO_DESIGNER_QUADRO.md`: "Planejada … ◌").

## Ciclo anterior

- causa: teste com idioma por query e conta de linhas pelo topo
- correcao: BR-2 usa cookie; linhas pelo centro, sem caixas vazias
- skill: factory-licoes

## Goal
A barra da sprint, na aba Agile, mostra "Factory <nome>" em linha própria, com o estado Planejada marcado por ◌; a 1272 × 649 com nome longo a página não rola; a 984 × 662 e 390 × 844 nada corta, nos três idiomas.

## Mensagens esperadas na base
- eval_2: BR-1 falha (documento de 651 px ou mais, e o nome sem prefixo); BR-2 falha (sem ◌); BR-3 falha no nome (sem prefixo). S-1, S-5, S-6 e S-7 passam na base (são guarda de regressão).

## Rótulos
- Chave já existente: "Factory" (espanhol "Factory", inglês "Factory"), "Planejada" (espanhol "Planificada", inglês "Planned"), "Em andamento", "Sem factory".
- Nenhum texto novo. Nenhuma chave nova em `src/i18n` nem em `src/lib/idioma.ts`.

## Bordas
- entrada: factory sem nome declarado ou nome vazio — o nome cai no id (tests/e2e/sprints-barra.spec.ts, BR-1 com o nome do registro; eval_2)
- legado: `Sem factory` continua sem prefixo (tests/e2e/sprints-barra.spec.ts, BR-4; eval_2)
- colisao: n/a — só muda a apresentação de texto que já existe
- tempo: n/a — a sprint aberta mostra "Em andamento", sem ◌, e o diff é conferido pelo revisor (S-2 fica fora do eval)
- falha: n/a — a falha de gravação não muda de tela nesta folha (S-3 fica fora do eval)
- real: n/a — conferido pelo Designer na foto; a conferência na 1272 × 649 com dados reais fica para o coordenador, sem clicar Iniciar nem Fechar

## Success Criteria

```bash
# eval_1: typecheck e unidade (textos, idioma e estática, que cobre os textos e as proibições de src)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 150 npm run typecheck 2>&1 | tail -40 && timeout 90 npx vitest run tests/unit/sprints-textos.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: build e só os casos da barra (S-1, S-5, S-6, S-7 do arquivo antigo; BR-1 a BR-4 do arquivo novo).
# A saída é conferida: sem "passed" ou com "failed", "did not run" ou "flaky", o eval falha, mesmo que o comando saia 0.
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" && test -f tests/e2e/sprints.spec.ts && test -f tests/e2e/sprints-barra.spec.ts && npm run build 2>&1 | tail -40 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/sprints.spec.ts tests/e2e/sprints-barra.spec.ts -g "S-(1|5|6|7) |BR-" 2>&1 | tail -40 > /tmp/barra-eval2.txt && cat /tmp/barra-eval2.txt && grep -q ' passed' /tmp/barra-eval2.txt && ! grep -q -E 'failed|flaky|did not run' /tmp/barra-eval2.txt
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck; textos novos com espanhol e inglês (TXT-1); idioma e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-3]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "build; BR-1 a BR-4 (arquivo novo) e S-1, S-5, S-6, S-7 (arquivo antigo, por -g), com a conferência de passed e sem failed"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash, node]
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
eval_2
```

## Dúvidas (para o coordenador)
- **Marcador ◌ em Planejada:** o que foi pedido, e de onde. O SPEC_T302.md não tem o marcador (grep: nada). A amostra do Designer (`amostras/agile-sprints/amostra-agile.html`) não tem ◌ na barra; só põe "Planejada" na classe `criado`. O ◌ está no RELATORIO_302.md (item 3, "Designer: 8,9"), e é o padrão da Tarefa (`src/lib/tarefa.ts`) e do quadro (`REVISAO_DESIGNER_QUADRO.md`). Não achei registro do dono pedindo o ◌ direto; o ◌ segue a nota do Designer.
- **Fonte do nome:** conferida: `/api/agile` só nomeia factory com história (nome de `factories.yaml`); o teste põe o nome na resposta real.
- **Item 4 (dias):** fica fora. É texto novo e não é px.
- **Item 2 (44 px abaixo de 1200):** entra nesta folha (BR-3).
- **Papel da primeira linha:** o modelo traz "worker Vera | especialista-telas", que mantive. Esta folha é de tela. Se for outro especialista, troca-se a linha.

## Papéis
- supervisor: Diana | agentspec:architect:genai-architect
- worker: Vera | especialista-telas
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
