---
id: T-20261222-tira-do-quadro-c2
title: "Tirar o cartão do quadro com confirmação, tag Revisão e voltar"
titulo: "Tirar do quadro"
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
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/components/Tarefas.tsx
  - src/app/tarefas/[numero]/page.tsx
  - src/i18n/principal.json
creates_paths:
  - src/components/revisao.ts
  - src/components/TirarCartao.tsx
source_note: "F18a tira-do-quadro"
created: 2026-12-24T13:50:54Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-24T14:18:00Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6f0ce90d2341d1f22e3634625d138481944892e0be304274745ec03359a650c2
---
Papel: worker Lia | especialista-telas; leia a definição dela e atue como tal.

# Quadro do Dashboard: tirar o cartão do quadro, confirmação no próprio cartão, tag Revisão e voltar para o quadro

## Pedido do dono
"quero poder remover uma tarefa do quadro kanban com um botãozinho transparente no card da tarefa. se clicar, pede confirmação, e coloca uma tag de Revisão na tarefa, retirando a tarefa do quadro" (23/12). "o dashboard main page deve caber na minha tela, sem barra de rolagem" (23/12). Esta folha cobre o botão, a confirmação, a tag, a volta e a tela que cabe. A ordem e a rota de Revisão no servidor são da folha 1 (`ordem-e-revisao`), e a arrastada é da folha 2 (`cartao-arrasta`). A fila da Factory é da folha 4.

Contrato privado completo (não vai para o repositório): `~/.local/share/agent-observatory-specs/TASK_F61_C_tira-do-quadro.md`. Spec: `SPEC_F61_ORDEM_DO_QUADRO.md`, com a direção do Designer em `REVISAO_DESIGNER_F61.md` (resposta 3, parte F, resposta 4 e "Decisões do coordenador", itens 20 a 22).

## Behavior
- **B-1** (R-13): todo cartão tem um botão transparente de tirar, sempre à vista, no canto superior direito, 28 × 28, com 8 px de folga da borda; o nome é "Tirar “{titulo}” do quadro" [pedido: "com um botãozinho transparente no card da tarefa"]. Prova: TQ-1.
- **B-2** (R-14): o clique pede confirmação no próprio cartão, com "Tirar do quadro?" e "Ganha a tag Revisão e continua em Tarefas."; nada muda antes de "Tirar"; "Cancelar" e Esc fecham sem gravar; enquanto confirma, o cartão não é link [pedido: "se clicar, pede confirmação"]. Prova: TQ-2.
- **B-3** (R-15, R-17): "Tirar" grava uma vez, mesmo com clique duplo; o cartão some do quadro; a coluna mostra o pé "Revisão · {n} em Revisão"; o foco vai para o cartão de baixo [pedido: "coloca uma tag de Revisão na tarefa, retirando a tarefa do quadro"]. Prova: TQ-3.
- **B-4** (R-17): coluna sem nenhum cartão à vista não diz "Nenhum erro agora." quando há uma tarefa em Revisão; o pé aparece no lugar [pedido: "retirando a tarefa do quadro"]. Prova: TQ-4.
- **B-5** (R-16, R-18): a tarefa continua em Tarefas, com a tag "Revisão" na lista (`/tarefas?tag=revisao`) e na página, com "Fora do quadro desde {quando}." e "Voltar para o quadro"; voltar devolve a tarefa ao quadro [pedido: "coloca uma tag de Revisão na tarefa"]. Prova: TQ-7 (servidor de verdade).
- **B-6** (R-20, P3): com os controles novos, a 1272 × 649 e a 984 × 662 a página não rola, cada coluna fechada mostra os mesmos cartões com e sem o botão, e nenhum cartão cresce mais de 19 px [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"]. Prova: TQ-6.
- **B-7** (idioma, A-6): os textos novos saem em espanhol e em inglês, e a confirmação também [pedido: "remover uma tarefa do quadro kanban"]. Prova: TQ-8.
- **B-8** (toque, A-4): a 390 px, pelo toque, o botão tem alvo de 44 px e a confirmação grava com um toque [pedido: "com um botãozinho transparente"]. Prova: TQ-9.

## Bordas
- entrada: clique duplo em "Tirar" grava uma vez; título de 130 letras continua inteiro (tests/e2e/tira-do-quadro.spec.ts, eval_2)
- legado: n/a — o campo `revisao` é sempre mandado pelo servidor desde a folha 1
- colisao: número de tarefa que não é inteiro positivo não vira pedido (tests/unit/tira-do-quadro.spec.ts, eval_1)
- tempo: tirar, recarregar e voltar, nessa ordem, mantém a tarefa certa (tests/e2e/tira-do-quadro.spec.ts, eval_2)
- falha: o servidor responde 500, o cartão fica e a tela avisa (tests/e2e/tira-do-quadro.spec.ts, eval_2)
- real: n/a — nenhum agente tira cartão na prévia; a tela é usada numa cópia antes de entregar

## Onde mexer (arquivo e função)
1. `src/components/revisao.ts` (novo, puro): `TAG = "revisao"`; `textoDoPe(emRevisao)`, que devolve `{ chave: "Revisão · {n} em Revisão", n }` ou `null` quando é zero; `mostraVazia(avista, emRevisao)`, verdadeiro só quando as duas são zero; `corpoDoTirar(tarefa, posta)`, que devolve `{ tarefa, posta }` ou `null` para o que não é inteiro positivo; `estaNoQuadro(revisao)`, que é `revisao === null`.
2. `src/components/TirarCartao.tsx` (novo): o botão (olho cortado, 16 px, traço 1,6, sem "x" e sem lixeira), a faixa de confirmação (62 px, "Tirar do quadro?", os dois botões) e o aviso de falha. Foco inicial em "Cancelar"; Enter em "Tirar" confirma; Esc cancela.
3. `src/components/Quadro.tsx`: o botão e a faixa são irmãos do link dentro do `<li data-testid="quadro-item">`, nunca dentro do `<a>`. Todo controle novo tem `data-testid="cartao-controle"`. O botão tem `data-testid="cartao-tirar"`, a faixa `cartao-confirma`, o pé `coluna-revisao` (um link para `/tarefas?tag=revisao`). Depois de tirar, chamar `medeDeNovo`. O foco volta ao próximo cartão da coluna, ou ao pé se não houver outro.
4. `src/components/quadro.css`: o espaço do botão no título é um float vazio de 24 × 19 px (anexo H, 22), com `data-testid="cartao-controle"`, e só uma linha de altura. Sem 28 de altura. A faixa de confirmação cresce só enquanto confirma (decisão 22: sem animação além do fade de 120 ms).
5. `src/components/Tarefas.tsx` e `src/app/tarefas/[numero]/page.tsx`: a pílula "Revisão" (`data-testid="tag-revisao"`) ao lado do selo de situação; na página, a linha "Fora do quadro desde {quando}." (`data-testid="pagina-revisao"`) com o botão "Voltar para o quadro", logo abaixo do título e antes de `.tarefa-corpo`; a página cabe a 1272 × 649 (anexo H, 27).
6. `src/i18n/principal.json`: os textos da tabela F da spec, nos três idiomas, com os mesmos `{lugares}`. Textos novos: "Tirar “{titulo}” do quadro", "Tirar do quadro?", "Ganha a tag Revisão e continua em Tarefas.", "Tirar", "Cancelar", "Revisão · {n} em Revisão", "Fora do quadro desde {quando}.", "Voltar para o quadro", "Não consegui tirar “{titulo}” do quadro.".

## Armadilhas
- O clique do "Tirar" não pode abrir a tarefa nem começar o arrasto da folha 2 (decisão 21: botão irmão do link).
- O cartão em confirmação não é link: sem `<a href>` dentro do `<li>` até a faixa fechar.
- O foco que segue o cartão só conhece o link. Botão e faixa devolvem o foco por conta própria (armadilha 20).
- O título de 130 letras não pode sumir quando o cartão confirma.
- Não confundir Revisão com erro: a tag é marca do painel (D7). Nenhum bot é avisado e a tarefa no Orca não muda.
- O Dashboard continua contando a tarefa nos indicadores (D7).
- Não mexa em `middleware.ts`, em `db.ts` nem na rota de Revisão da folha 1.

## Context
Testes já no repositório (commit 6a55bb6b, branch `spec/tira-do-quadro`, pasta `~/.local/state/obs-f261/pasta-c`):
- Novos: `tests/unit/tira-do-quadro.spec.ts` (pé, corpo do pedido e estar no quadro, com contas no comentário); `tests/e2e/tira-do-quadro.spec.ts` (TQ-1 a TQ-10). A rota de Revisão é simulada nos casos de quadro; lista e página (TQ-7) usam o servidor de verdade e precisam da rota da folha 1.
- Lista de textos de tela: `tests/fixtures/idioma/tira-do-quadro.arquivos`.
- Base de código: `task/cartao-arrasta-c2` (B verde). As rotas da A ficaram no branch `task/ordem-e-revisao-c2` e não foram copiadas para esta pasta: a folha 1 entra antes do eval de TQ-7.
- Antigos que mudam (o eval roda todos): `tests/e2e/quadro-tela.spec.ts -g "QT-1|QT-4"` (link e pé da coluna), `tests/e2e/quadro-cabe.spec.ts -g "CB-1"` (cartões à vista com o botão novo), `tests/e2e/lista-de-tarefas.spec.ts` (o cartão da lista ganha a pílula), `tests/e2e/tarefa-pagina.spec.ts` (a linha da tag no topo da página). Não editados nesta folha: a asserção nova da tag está em TQ-7.
- Conferência (`python ~/fabrica/bin/conferencia.py`, com os rótulos "Tirar do quadro", "Voltar para o quadro", "Revisão" e "Nenhum erro agora."): `tests/e2e/grafo-face.spec.ts`, `quadro-tela.spec.ts`, `tira-do-quadro.spec.ts` e `ultimas-operacoes.spec.ts`. Os dois primeiros casam pelo rótulo "Revisão" e não pelo texto da tarefa; o eval deve confirmar que eles seguem verdes.

## Ciclo anterior

- causa: TQ-6: a 984 x 662 a coluna Concluída mostra 1 cartão com o botão e 2 sem ele, porque o float do lugar do botão dá mais uma linha ao título
- correcao: o código do ciclo 1 já passa em tudo menos TQ-6; só o lugar do botão muda: ele segue no canto de cima, mas não pode aumentar a altura de nenhum cartão que hoje cabe (por exemplo, tirar o float e dar o espaço pela linha do ícone, ou devolver os 19 px no padding do cartão); meça a altura dos cartões com e sem o botão antes de concluir
- skill: factory-licoes

## Goal
O dono tira um cartão do quadro com um clique e uma confirmação; a tarefa continua em Tarefas com a tag Revisão e pode voltar ao mesmo lugar; o Dashboard continua inteiro a 1272 × 649 e a 984 × 662, sem cartão crescendo mais de uma linha por causa do botão.

## Mensagens esperadas na base
Não medidas: os testes desta folha ainda não rodaram, porque o código não existe. Na base, espera-se falha de "locator não encontrado" para `cartao-tirar`, `cartao-confirma`, `coluna-revisao`, `tag-revisao` e `pagina-revisao`; nos textos novos, falta a chave em `principal.json` (o teste de idioma acusa).

## Rótulos
- texto novo: "Tirar “{titulo}” do quadro", "Tirar do quadro?", "Ganha a tag Revisão e continua em Tarefas.", "Tirar", "Cancelar", "Revisão · {n} em Revisão", "Fora do quadro desde {quando}.", "Voltar para o quadro", "Não consegui tirar “{titulo}” do quadro."
- texto que sai desta folha: nenhum.

## Success Criteria

```bash
# eval_1 (até 2 min, só tipos e unidade): typecheck, a regra da Revisão e os textos nos três idiomas
eval_1() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/tira-do-quadro.spec.ts 2>&1 | tail -40 && npx vitest run tests/unit/idioma-principal.spec.ts 2>&1 | tail -40
}
```

```bash
# eval_2 (até 3 min de navegador): build fora da trava, depois um arquivo por comando, cada um com a sua trava
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" && npm run build 2>&1 | tail -40 && git checkout -- next-env.d.ts && \
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tira-do-quadro.spec.ts 2>&1 | tail -40 && \
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-cabe.spec.ts -g "CB-1" 2>&1 | tail -40 && \
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-tela.spec.ts -g "QT-1|QT-4" 2>&1 | tail -40 && \
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/lista-de-tarefas.spec.ts 2>&1 | tail -40 && \
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-pagina.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos sem erro, a regra da Revisão (pé, corpo do pedido e estar no quadro) e os textos nos três idiomas (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5, B-7]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "botão, confirmação, tag na lista e na página, volta, falha, R-20 nas duas janelas, toque e idioma, mais os antigos de quadro, lista e página"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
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
- supervisor: Helena | agentspec:architect:genai-architect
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
