---
id: T-20261222-cartao-arrasta-c2
title: "Quadro do Dashboard: arrastar o cartão, botão de posição, Ordem sua e a tela que cabe"
titulo: "Arrastar o cartão no quadro"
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
  - src/i18n/principal.json
creates_paths:
  - src/components/arrasto.ts
  - src/components/MoverCartao.tsx
source_note: "F18a cartao-arrasta"
created: 2026-12-24T12:51:48Z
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
accepted_at: 2026-12-24T13:31:49Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Helena
signed_off_at: 2026-12-24T13:20:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:b2c5a38c63bedd1751592102c0bd97206e24ee9ed17b46588bbb6881c54983f6
accepted_tier: 1
accepted_attempt_id: 6700b282-f6a9-47b7-aeb8-7786579bfe7a
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:b2c5a38c63bedd1751592102c0bd97206e24ee9ed17b46588bbb6881c54983f6
acceptance_record_digest: sha256:fa8c28a2e5602f698a357d3cf3ba0b2101c1073d01f140adce3f4cc2cb37823d
---
Papel: worker Lia | especialista-telas; leia a definição dela e atue como tal.

# Quadro do Dashboard: arrastar o cartão, botão de posição, "Ordem sua", aviso de falha e a tela que cabe

## Pedido do dono
"eu quero que os cards nos quadros kanban (dashboard e Project Management) possam ser movidos com clique do mouse, para eu poder alterar sua ordem de prioridade se quiiser" (23/12). "o dashboard main page deve caber na minha tela, sem barra de rolagem" (23/12). Esta folha cobre a parte de arrastar, de botão de posição, de aviso e de tela que cabe. Remover do quadro (folha 3), a ordem no servidor (folha 1) e a fila da Factory ficam fora.

Contrato privado completo (não vai para o repositório): `~/.local/share/agent-observatory-specs/TASK_F61_B_cartao-arrasta.md`. Spec: `SPEC_F61_ORDEM_DO_QUADRO.md`, com a direção do Designer em `REVISAO_DESIGNER_F61.md` (resposta 1 e "Decisões do coordenador").

## Behavior
- **B-1** (R-1): apertar o cartão e andar 5 px começa o arrasto; soltar deixa o cartão no lugar novo [pedido: "possam ser movidos com clique do mouse"]. Prova: CA-1.
- **B-2** (R-2): clique sem andar abre a tarefa como hoje; 4 px ainda é clique; soltar um arrasto não abre nada [pedido: "possam ser movidos com clique do mouse"]. Prova: CA-1.
- **B-3** (R-3, D1): o cartão não passa de coluna. Em Esperando, anda só dentro de "Esperam você", e o vão para no fim do grupo [pedido: "possam ser movidos com clique do mouse"]. Prova: CA-3.
- **B-4** (R-6): ao mexer, a coluna mostra "Ordem sua". O selo abre "Voltar à ordem automática" (manda `automatica`). Depois aparece "Ordem automática · Desfazer", que fica até o próximo movimento naquela coluna (decisão 3, sem relógio). "Desfazer" manda `topo` com a lista de antes [pedido: "alterar sua ordem de prioridade"]. Prova: CA-4.
- **B-5** (R-8, D3): se o servidor não guardou, o cartão volta (sem selo "Ordem sua"), e aparece a faixa `role="alert"` com "Não consegui guardar a ordem de “{titulo}”." e "Tentar de novo"; "Tentar de novo" reenvia o mesmo trecho [pedido: "alterar sua ordem de prioridade"]. Prova: CA-5.
- **B-6** (R-9): com o cartão na mão, Esc ou a janela que perde o foco (`blur` em `window`) devolvem o cartão; nada é enviado [pedido: "alterar sua ordem de prioridade"]. Prova: CA-2.
- **B-7** (R-10): com o filtro ligado, o cartão cai entre os vizinhos à vista; os escondidos ficam onde estavam; o vão diz "posição {n} de {total}" contando a coluna inteira [pedido: "alterar sua ordem de prioridade"]. Prova: só unidade (`tests/unit/arrasto.spec.ts`). E2E: não coberto nesta rodada.
- **B-8** (R-11): o botão de posição faz "Para o topo", "Subir uma posição" e "Descer uma posição" sem arrastar, com mouse, teclado (Enter abre, setas escolhem, Enter aplica, o foco segue o cartão) e toque (alvo de 44 px a 390). A leitura `quadro-fala` diz "“{titulo}”: posição {n} de {total} em {coluna}." [pedido: "possam ser movidos com clique do mouse"]. Prova: CA-6 (toque), CA-7 (teclado).
- **B-9** (R-20, P3): a 1272 × 649 e a 984 × 662, com a mesma cena, a página não rola; cada coluna fechada mostra o mesmo número de cartões com e sem os controles; nenhum cartão cresce mais de 19 px [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"]. Prova: CA-8.

## Onde mexer (arquivo e função)
1. `src/components/arrasto.ts` (novo, puro, sem DOM): `ARRASTE_MINIMO = 5`; `arrastou(inicio, atual)`, distância ≥ 5; `trechoDoArraste(coluna, movido, abaixoDe | null)`, que tira `movido`, põe antes de `abaixoDe` (ou no fim) e devolve do topo até `movido`, ou `null` se a ordem não mudou; `trechoDoBotao(coluna, avista, movido, acao)`, com `topo`, `subir` e `descer` sobre os cartões à vista, e `null` quando já é o primeiro ou o último.
2. `src/components/MoverCartao.tsx` (novo): botão de posição, menu (`role="menu"`, `menuitem`, opções desabilitadas com `aria-disabled`), vão, selo "Ordem sua" e faixa de falha.
3. `src/components/Quadro.tsx`: `<li data-testid="quadro-item" data-item="{n}">` com o link e os botões como irmãos, nunca dentro do `<a>`. `data-arrastando` enquanto o cartão está na mão. Arrasto nativo desligado. Cartão na mão em `position: fixed` com `translate3d`. A coluna congela os dados enquanto o cartão está na mão. Depois de soltar, chamar `medeDeNovo`. O foco volta ao botão do mesmo cartão. O clique logo depois de soltar não abre a tarefa. Esc e `blur` devolvem o cartão. O voo anima o `<li>`. Cada controle novo leva `data-testid="cartao-controle"`. "há X min" ganha a classe `quadro-desde`.
4. `src/components/quadro.css`: `flow-end` no lugar de `flex-end`. Borda de 1,5 px vira 1 px no Chromium. Cores só por token (`--color-control-border`, `--color-subtle`). Movimento por `Element.animate`, porque `globals.css` desliga `transition`. O `quadro-desde` some com `visibility:hidden` quando o mouse está em cima, com `hover:hover` e `pointer:fine`.
5. `src/i18n/principal.json`: textos novos nos três idiomas, com os mesmos `{lugares}`.

## Armadilhas
- Não ponha `data-numero` no `<li>`: `[data-numero=...]` precisa achar um elemento só (QE-2 e outros).
- A ordem vem do servidor (folha 1). Esta folha não calcula a ordem guardada: só chama `arrasto.ts` e manda o trecho.
- O `<a>` continua `data-testid="quadro-cartao"` com `data-numero`, porque `quadro-tela` e `quadro-cabe` contam com ele.
- Não escreva `useCabem` de novo: ele mede a altura pela posição no DOM (armadilha 15 do anexo).
- Não mexa em `middleware.ts`, em `db.ts` nem no servidor.

## Context
Testes já no repositório (commit ec2b6366, branch `leonardochalhoub/arrasta-cartoes`):
- Novos: `tests/unit/arrasto.spec.ts` (limite e trechos, com contas nos comentários), `tests/e2e/cartao-arrasta.spec.ts` (CA-1 a CA-9; a rota de ordem é simulada, e CA-8 mede as duas janelas dentro da página).
- Ajustados: `tests/e2e/app.ts` (`OBS_AGILE` aponta para `join(tmp, "agile")`), `tests/e2e/quadro-tela.spec.ts` (o `anota` do QT-4 lê `data-item`).
- Lista de textos de tela: `tests/fixtures/idioma/cartao-arrasta.arquivos`.
- Antigos que seguem na conferência: `tests/e2e/quadro-cabe.spec.ts -g "CB-1"` e `tests/e2e/quadro-tela.spec.ts -g "QT-1|QT-4"`.

## Ciclo anterior

- causa: testes de tela: toque sem tela de toque, janela baixa escondia o cartão, leitura antes de assentar
- correcao: testes corrigidos; o código do ciclo 1 volta
- skill: factory-licoes

## Goal
O dono arrasta um cartão de Planejada para o topo, ou usa o botão de posição, e a ordem é guardada; o Dashboard continua inteiro em 1272 × 649 e 984 × 662, sem barra de rolagem e sem cartão que cresça mais de uma linha por causa dos botões.

## Mensagens esperadas na base
Não medidas: os testes desta folha ainda não rodaram, porque o código não existe. Na base, espera-se falha de "locator não encontrado" para `quadro-item`, `cartao-posicao` e `coluna-ordem`, e falha de `ARRASTE_MINIMO` e `trechoDoArraste` por módulo inexistente.

## Rótulos
- texto novo: "Ordem sua", "Voltar à ordem automática", "Ordem automática", "Desfazer", "Para o topo", "Subir uma posição", "Descer uma posição", "Já é o primeiro", "Já é o último", "posição {n} de {total}", "Não consegui guardar a ordem de “{titulo}”.", "Tentar de novo" (já existe), "Mudar a posição de “{titulo}”", "“{titulo}”: posição {n} de {total} em {coluna}."
- texto que sai desta folha: nenhum.

## Bordas
- entrada: soltar no mesmo lugar não envia; título de 130 letras continua inteiro (tests/e2e/cartao-arrasta.spec.ts, eval_2)
- legado: resposta sem `ordem` abre igual, sem selo e sem faixa (tests/e2e/cartao-arrasta.spec.ts, eval_2)
- colisao: cartão que muda de coluna sem arrasto continua voando para o lugar certo (tests/e2e/quadro-tela.spec.ts, eval_2)
- tempo: ordem dos cartões ao subir, descer, topo e fim, também com o filtro ligado (tests/unit/arrasto.spec.ts, eval_1)
- falha: servidor responde 500, o cartão volta e a faixa oferece tentar de novo (tests/e2e/cartao-arrasta.spec.ts, eval_2)
- real: n/a — nenhum agente arrasta na prévia; o dado real é do dono, e a tela é usada na cópia antes de entregar

## Success Criteria

```bash
# eval_1: typecheck, a conta do arrasto e os textos nos três idiomas
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/arrasto.spec.ts tests/unit/idioma-principal.spec.ts 2>&1 | tail -40
}
# eval_2: build fora da trava, depois um arquivo por comando, cada um com a sua trava
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib" || return 1
  npm run build 2>&1 | tail -40; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cartao-arrasta.spec.ts 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-cabe.spec.ts -g "CB-1" 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/quadro-tela.spec.ts -g "QT-1|QT-4" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos sem erro, a conta do arrasto (limite de 5 px, trechos de subir, descer, topo, filtro e botão) e os textos nos três idiomas (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-7, B-8]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "arrastar, Esc, Esperando, Ordem sua, falha com Tentar de novo, toque e teclado a 390 e 1272, a 1272 × 649 e 984 × 662 sem rolagem, e as duas telas antigas (CB-1, QT-1, QT-4)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-8, B-9]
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
