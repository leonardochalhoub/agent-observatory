---
id: T-20261222-layout-final-279
title: "Conferir encaixe do Quadro e navegação da barra"
titulo: "Layout final em conjunto"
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
  - src/app/globals.css
  - src/components/Quadro.tsx
  - src/components/factory-no-topo.css
  - src/components/idioma.css
  - src/components/quadro.css
  - src/components/vigia.css
  - tests/e2e/barra-e-menu.spec.ts
  - tests/e2e/quadro-cabe.spec.ts
  - tests/e2e/quadro-tela.spec.ts
  - tests/e2e/visual-geral.spec.ts
  - tests/e2e/agora-tela.spec.ts
  - tests/e2e/agora-visual.spec.ts
creates_paths: []
source_note: "F18a layout-final-279"
created: 2026-12-27T02:02:01Z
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
accepted_at: 2026-12-27T02:39:28Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/barra-e-menu.spec.ts
    - tests/e2e/quadro-cabe.spec.ts
    - tests/e2e/quadro-tela.spec.ts
    - tests/e2e/visual-geral.spec.ts
    - tests/e2e/agora-tela.spec.ts
    - tests/e2e/agora-visual.spec.ts
signed_off: true
signed_off_by: supervisor:Amélia
signed_off_at: 2026-12-27T02:29:36Z
signed_off_sig: hmac-sha256-v3:705d1b9b:87e2a33af75eeae301c2a39d44c3224dce18383b482ee869b0cb1858473605f4
accepted_tier: 1
accepted_attempt_id: 40e7f573-ea6a-4f86-8e0c-18218bbef83d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:87e2a33af75eeae301c2a39d44c3224dce18383b482ee869b0cb1858473605f4
acceptance_record_digest: sha256:4aa2592390bca8920e68ed4ff7095371c5e1663b07e374b4579f2470905f94fd
---
Papel: worker Nina | especialista-telas.

# Conferir encaixe do Quadro e navegação da barra

## Pedido do dono
“o dashboard main page deve caber na minha tela, sem barra de rolagem”; “quando expandir, expanda tudo e a página se ajusta”; “sem rolar para o lado”; “deixe a tab que está selecionada em negrito”; “primeiro um resumo bem curto”.

## Context
Provar conjuntamente as mudanças de quadro-altura-passo, barra-alvos-279-c2 e casca-movimento-alvo-d. Os guardas antigos observam a barra com contadores, Quadro com e sem faixa de atenção, larguras de transição e Trace com lista comprida. A base integrou r1-traces-d, que põe os passos no fluxo e prende o cartão do trabalho inteiro ao rolar. O teclado e o rodapé devem continuar alcançáveis.

## Goal

Fechar os desvios confirmados de Quadro e barra com uma prova integrada, preservando os contratos vigentes da navegação e do Trace.

## Behavior
- **B-1** — Um cartão com passo e metadados tem a mesma altura que um equivalente sem passo, em desktop e celular, e o nome inteiro continua disponível. [pedido: "o dashboard main page deve caber na minha tela, sem barra de rolagem"]
- **B-2** — A 1272 × 480 pode-se rolar o documento até um cartão inteiro em Planejada e em Concluída. Nas janelas do QT-7 mantêm-se a ordem da faixa, título e colunas e a quantidade de cartões inteiros. [pedido: "quando expandir, expanda tudo e a página se ajusta"]
- **B-3** — As abas com contadores e o cartão Mais cabem nos três idiomas sem sobreposição, recorte ou rolagem lateral. O trilho parado tem 108 × 32 px a partir de 1200 px. A barra com contadores preserva ao menos 4 px entre Idioma e Tema de 1200 a 1320 e ao menos 12 px nas demais larguras da prova. [pedido: "sem rolar para o lado"]
- **B-4** — Mais, idioma, tema e Ao vivo recebem o clique nos pontos internos do alvo de 44 px abaixo de 1200 px, sem perder foco e sem mudar a faixa acima da transição. [pedido: "deixe a tab que está selecionada em negrito"]
- **B-5** — Com movimento reduzido, os controles não animam, e os alvos do V9 preservam os pisos. [pedido: "sem rolar para o lado"]
- **B-6** — No Trace, os passos e o rodapé são alcançáveis ao rolar e o documento não rola para o lado em nenhuma largura do BO-3. [pedido: "primeiro um resumo bem curto"]

## Bordas
- entrada: Usar as cenas fictícias de barra com três contadores, Quadro com e sem aviso e Trace com passos, nos viewports originais. (eval_2)
- legado: Preservar seleção, popover Mais, idioma, teclado e ordem das colunas. As provas devem seguir os contratos vigentes de cada tela. (eval_2)
- colisao: Ao vivo, Idioma, Tema, Mais e o conteúdo do Quadro não podem disputar o mesmo ponto de clique. (eval_2)
- tempo: Medir após estabilizar layout e, se solicitado, com movimento reduzido. (eval_2)
- falha: Manter a prova da base e os guardas de interação quando uma emenda corrige uma asserção antiga. (eval_2)
- real: Usar apenas fixtures e nenhum dado de produção nas provas da folha. (eval_2)

## Tempo de navegador
O navegador integra três folhas e precisa medir os contratos específicos nas várias larguras de transição e nos três idiomas. O build ocorre antes da trava.

## Success Criteria

```bash
eval_1() {
  set -o pipefail
  npm run typecheck 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/barra-e-menu.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/visual-geral.spec.ts tests/e2e/agora-tela.spec.ts tests/e2e/agora-visual.spec.ts -g 'A-5:|A-5 nos outros idiomas:|A5-ALVOS:|BO-3:|CB-3:|QT-7:|V4:|V9:|AG-4 \(|AV-1 \(' --workers=1 2>&1 | tail -40
}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: Tipos
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: Provas de layout e guardas em navegador
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 480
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

## Evidência
No Quadro, reaplique a correção da altura da linha da meta já provada na folha quadro-altura-passo. Na casca, preserve as correções de barra-alvos-279-c2 e casca-movimento-alvo-d que passaram na composição de provas. A-5 ainda mediu 0 px de folga a 1248 px porque a margem direita de -4 px do idioma é aplicada ao vão de 4 px do recorte com contadores. Preserve o vão sem deslocar controles nas larguras de fora do recorte. BO-3, CB-3, QT-7 e a variante ES/EN do A-5 passaram com as provas atualizadas, sem mudança nova nesses comportamentos.

## NOTAS
A repetição high serviu para separar a rede do agente da prova oficial. A Factory compilou, AG-4/AV-1 passaram e quatro guardas continuaram vermelhos: A-5, A5-ALVOS, V4 e V9. A tentativa mudou só Quadro e Idioma e deixou as outras partes da correção composta por aplicar. Por isso a próxima tentativa passa para Luna xhigh.

As correções originais produzidas pelos três laços podem ser lidas nos patches em `~/.local/state/obs-279/layout-{quadro-altura-passo,barra-alvos-279-c2,casca-movimento-alvo-d}.patch`. Reutilize apenas os hunks de `src/`. Leia o código e preserve os testes assinados. Se os arquivos privados não estiverem acessíveis, use as referências abaixo.

- Quadro: a tentativa recuperada em `/tmp/cvg-wt-fDY07D` passou AG-4 e AV-1 na prova oficial. Mantenha o tratamento da altura da meta e seus guardas.
- Barra: nos limites móveis, mantenha a caixa de toque de Tema acima da extensão do seletor de idioma, com 3 px de respiro vertical na barra. Na faixa com Ao vivo até 1199 px, mantenha altura 45 px e restrinja a extensão vertical do alvo à caixa do botão de 44 px.
- Casca: preserve a transição do pino e da seta. Remova a transição de largura do trilho e das opções de Idioma. O botão de Vigia precisa de largura mínima de 24 px em desktop. V9 retornou 14 por 28 px em Dashboard 1440.
- A-5 em 1248 px: a folga medida na composição foi 0 px por margem negativa no seletor de idioma. Preserve o piso de 4 px no intervalo 1200–1320 e 12 px fora, além do recorte com contadores.
- O servidor de prova usa as portas efêmeras da fixture. A porta 4400 pertence ao serviço da prévia. Só `previa.sh` atualiza esse serviço. Se o sandbox recusar as fontes no build do agente, registre a limitação e deixe a Factory executar a prova oficial no host.

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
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
