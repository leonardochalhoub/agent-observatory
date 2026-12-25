---
id: T-20261222-agile-muda-campos-d
title: "Pontos e épico na própria tarefa, e o histórico"
titulo: "Pontos e épico na tarefa (folha 3)"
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
  - src/server/agile/conversas.ts
  - src/lib/conversa.ts
  - src/components/Conversa.tsx
creates_paths:
  - src/components/MudaHistoria.tsx
source_note: "F18a agile-muda-campos"
created: 2026-12-24T22:14:14Z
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
accepted_at: 2026-12-25T00:11:29Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Glória
signed_off_at: 2026-12-24T23:33:16Z
signed_off_sig: hmac-sha256-v3:705d1b9b:17c091f3736f8f0e9cea10a208ffee902e873ad1fd21e2630faeef04ceb2f1f4
accepted_tier: 1
accepted_attempt_id: 79580f4f-3d98-4821-8762-3e49d1308ffb
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:17c091f3736f8f0e9cea10a208ffee902e873ad1fd21e2630faeef04ceb2f1f4
acceptance_record_digest: sha256:f38d1b3d41d4d9db34ec00a9402b97c2f7a999a2f365526e5f5a1bf6164a4abd
---
Papel: worker Breno | especialista-telas.

# Pontos e épico na própria tarefa, e o histórico (folha 3 da tarefa 281)

## Pedido do dono
"Na página da tarefa, clicar nos pontos ou no épico abre a lista e a escolha vale na hora em toda a aba Agile; dá para criar um épico ali e na árvore; e o histórico conta cada mudança." (brief da folha 3; o texto literal da proposta aprovada é o de P3, abaixo). "O dono muda os pontos e o épico na própria tarefa, e cria épico novo. A mudança entra no histórico, com o valor de antes." (P3, 23/12, aprovado na tarefa 249). "Crie os épicos. A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)" (P2, 23/12). "eu quero todas ao vivo, com opção de pausar" (P4, 23/12). "essas páginas também podem caber numa tela, com o footer" (P5, 23/12). "que traduza tudo, menos os inputs do usuário e os traces etc." (P6, 22/12). "toda a UI precisa estar de acordo com o padrão numérico" (P7, 23/12).

Fonte: `SPEC_F85_PONTOS_E_EPICO.md` v1 (fora do repositório), itens B, C (rota), E, F, G, H e I do anexo técnico, e R-1 a R-4, R-6, R-9, R-11 a R-14. Campos Pontos e Épico na página da tarefa (aba Conversa), e a linha de cada mudança no histórico. Não cria épico (folha 2) e não muda o servidor da folha 1 além de ler o que ela entrega. Base: `origin/painel-v1`, com as folhas 1 e 2 já assinadas e na base.

Decisões que valem aqui (da spec, não reabrir):
- D1: a tarefa de comparação é a última concluída daquele tamanho, na mesma factory. Sem nenhuma na factory, vale a de qualquer outra.
- D2: o valor do dono vence; "Voltar ao da Factory" devolve o da Factory. No épico, voltar é escolher de novo o que a Factory tinha posto.
- D5: sem confirmação ao escolher; o histórico guarda o valor de antes.
- D7: tarefa concluída ou cancelada também muda.

## Behavior
- **B-1** — O campo Pontos é um botão `.campo` com o valor, o lápis e "mudar" para leitor de tela. Abre a lista de 1, 2, 3, 5, 8, 13 e 21, cada valor com o título e a chave da última concluída daquele tamanho na mesma factory (D1). Escolher muda na hora, sem confirmação, e fecha a lista. O item atual tem `aria-current="true"` e fica à vista ao abrir. Escolher o mesmo valor só fecha a lista: não grava. [pedido: "Na página da tarefa, clicar nos pontos ou no épico abre a lista e a escolha vale na hora em toda a aba Agile"] Prova: AM-1 (eval_2).
- **B-2** — Depois da mudança, o campo diz "mudado por você, {quando}" (`dataCurta`) embaixo; a lista ganha "Voltar ao da Factory: {n}" no pé, com o valor dela. Esse botão devolve o da Factory (grava `valor` nulo) e tira a frase. [pedido: "O dono muda os pontos e o épico na própria tarefa, e cria épico novo."] Prova: AM-2 (eval_2).
- **B-3** — O campo Épico abre a lista dos épicos da mesma factory, na ordem da árvore, com o atual marcado e "Novo épico" sempre à vista no pé. Com muitos épicos, a lista rola por dentro. Sem épico, diz "Ainda sem épico". [pedido: "Crie os épicos. A estrutura precisará ficar assim: Factory > Epic > Stories"] Prova: AM-3 (eval_2).
- **B-4** — "Novo épico" dentro do campo Épico abre o diálogo da folha 2, com `tarefa` e `antes` (o épico atual). Criado, o diálogo fecha, o campo diz o nome novo e a tarefa vai para ele numa gravação só (folha 1). [pedido: "dá para criar um épico ali e na árvore"] Prova: AM-4 (eval_2).
- **B-5** — Cada mudança entra no histórico da tarefa, com a hora: "Você mudou os pontos de 3 para 5", "Você mudou o épico de “A” para “B”"; sem valor de antes, "pôs os pontos em" e "pôs no épico"; voltar ao da Factory, "voltou aos pontos da Factory". Fica no lugar certo: depois do último acontecimento do Orca com hora menor ou igual; a ordem dos do Orca não muda. O filtro Histórico mostra; Comentários, nenhuma. Em `Fato`, o ícone é o lápis. [pedido: "A mudança entra no histórico, com o valor de antes."] Prova: AM-1 (eval_2), na parte do histórico.
- **B-6** — O que foi escolhido vale em toda a aba Agile e na página da tarefa; a Factory não desfaz (R-7), mesmo que meça outra coisa depois. A árvore mostra o valor novo. [pedido: "e a escolha vale na hora em toda a aba Agile"] Prova: AM-1 (eval_2), na árvore.
- **B-7** — Com a árvore e a tarefa abertas em duas abas, mudar numa atualiza a outra em até 5 s; com a pausa ligada, a outra espera (R-11). [pedido: "eu quero todas ao vivo, com opção de pausar"] Prova: AM-9 (eval_2).
- **B-8** — Só com o teclado: Enter abre a lista, as setas andam, Home e End vão ao primeiro e ao último, Esc fecha e devolve o foco ao campo; no diálogo, o foco não sai dele. Nada disso passa pela `teclas` da árvore (armadilha 4 da folha 2). [pedido: "clicar nos pontos ou no épico abre a lista"] Prova: AM-7 (eval_2).
- **B-9** — Se a gravação falha (500, servidor que não responde), o selo volta ao valor de antes, aparece "Não consegui guardar os pontos." com "Tentar de novo" e o diálogo, se estiver aberto, continua com o que foi escrito. "Tentar de novo" resolve quando o servidor volta. [pedido: "a escolha vale na hora em toda a aba Agile"] Prova: AM-6 (eval_2).
- **B-10** — A lista e o campo seguem o idioma e o tema; o nome e o objetivo do épico não são traduzidos; o padrão numérico vale em todo número. Textos vêm só de `src/i18n/agile-muda.json` (folha 2); se faltar texto, **pare e pergunte**, não crie outra tabela. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."] Prova: AM-8 (eval_2) e `idioma.spec.ts` (eval_1).
- **B-11** — A tela cabe na janela: a 1272 × 649, 984 × 662, 390 × 844 e 360 × 740 nada corta, nada rola para o lado e a lista fica inteira na janela; até 1200 px, todo botão tem 44 px; `/agile` fechada não muda de altura (quem mede é o AG-2 de `agile-epicos.spec.ts`, no fechamento). [pedido: "essas páginas também podem caber numa tela, com o footer"] Prova: AM-8 (eval_2).
- **B-12** — Tarefa concluída ou cancelada também muda (D7). [pedido: "clicar nos pontos ou no épico abre a lista"] Prova: AM-1 cobre tarefa aberta. A concluída não tem AM próprio: **sem prova de tela** nesta folha (ver dúvidas).

## Onde mexer (arquivo e função)
1. `src/server/agile/conversas.ts`: o tipo `mudanca` do acontecimento (campo `pontos` ou `epico`, `de`, `para`, `daFactory`; autor é o dono; `id` é o da linha do painel). `de` e `para` são nomes dos dois registros; se o épico não existe mais, a chave. O lugar sai de `painel.mudancas` (folha 1): depois do último acontecimento do Orca com hora menor ou igual (B-5). `comentarios`, `doDono`, `completa` e `comecouEm` ficam como estão.
2. `src/lib/conversa.ts`: `familia` devolve nulo para o dono (já devolve); `lido` ganha `[nome, de, para]` para a busca.
3. `src/components/MudaHistoria.tsx` (novo): `CampoPontos`, `CampoEpico` e a lista, com `popover="auto"` como `SeletorSupervisor.tsx` (o modelo do teclado). Lista: lugar a partir de 900 px à esquerda do campo, a 8 px; até 899 px, abaixo ou acima, a 16 px das bordas, com "Fechar" de 44 px no alto. "Novo épico" e "Voltar ao da Factory" ficam presos no `.fim`. Na hora: o campo mostra o valor escolhido antes da resposta e só troca pelo do servidor quando `dados.ordem.versao` é igual ou maior que a versão da gravação (`useLiveCalmo`, como a árvore).
4. `src/components/Conversa.tsx`: `DoAgile` (linha 397) usa `CampoPontos` e `CampoEpico` no lugar do texto de hoje, e passa a `useLiveCalmo`; `Dito` (linha 253) e `Fato` (linha 283) ganham a linha `mudanca`; `import "./muda.css"` depois de `import "./agile.css"` (linha 4).
5. `tests/fixtures/idioma/agile-muda.arquivos` já existe e o commit da spec acrescenta `src/components/MudaHistoria.tsx`: não mexa em `tests/`.

## Armadilhas
1. `.agile button` zera todo botão: `muda.css` conta com isso. Importe depois de `agile.css`.
2. As cores moram em variáveis de `.agile`: a lista e o diálogo sobem de camada, mas herdam de onde estão no código. Desenhe dentro de `.agile`.
3. O alvo de 44 px não pode afastar as linhas: o `.campo` tem margem negativa já medida; a linha do épico com dois ou três textos não pode encostar na de baixo.
4. `DoAgile` é só o bloco de pontos e épico da coluna de detalhes; o resto de `Conversa.tsx` (comentários, filtros, busca) não muda. Não troque o que está fora de `DoAgile`, `Dito` e `Fato`.
5. O CSP recusa `data:`. Ícone é `svg` no código.
6. "Fechar", "Cancelar", "Objetivo", "Pontos", "Tentar de novo" e "Ainda sem épico" já existem em outras tabelas: use as chaves como estão, não copie.
7. A linha de histórico é `mudanca` do painel, não é Orca: o `familia` dela é nulo, então não agrupa com comentários.
8. Hora da mudança antes do último acontecimento que a página já leu entra no lugar certo: não jogue para o fim.

## Context
- `src/server/agile/conversas.ts` (base): `Acontecimento` (união), `historia(db, numero)`, `Historia` com `conversa`.
- `src/lib/conversa.ts` (base): `filtrar`, `agrupar`, `familia`, `lido`, `buscar`, `montar`, `textoDosPontos`.
- `src/components/Conversa.tsx` (base): `DoAgile` (397), `Dito` (253), `Fato` (283), `Item` (299), `Grupo` (312), `Lista` (498).
- `src/components/SeletorSupervisor.tsx` (base): o modelo de popover e teclado.
- Rotas da folha 1: `POST /api/agile/historias/<n>` (`pontos`, `epico`, `antes`, `depois`) e `POST /api/agile/epicos` (criar, com `tarefa` e `antes` juntos).

## Sem prova
- Mais de 3 min de navegador: são 14 casos em quatro larguras e três idiomas (entrega de 5 pontos).
- Gravação com falha real e teclado em todos os cantos: AM-6 e AM-7 cobrem o caminho feliz e a falha simulada; o teclado completo em leitor de tela não tem prova automática.
- Tarefa concluída ou cancelada (B-12): sem AM próprio.
- Contraste (5,05:1 no texto mais fraco) e fotos do ensaio (A-14): conferidas à mão na prévia pela supervisora, não por teste.

## Ciclo anterior

- causa: c2 não rodou: o erro era do teste
- correcao: mesmo código, teste corrigido
- skill: factory-licoes

## Goal
Na página da tarefa, pontos e épico se mudam com um clique, valem em toda a aba Agile na hora, a criação de épico passa pelo mesmo diálogo, e cada mudança aparece no histórico com o valor de antes.

## Mensagens esperadas na base
- eval_1: `typecheck` falha por `MudaHistoria` e `mudanca` inexistentes; `idioma.spec.ts` falha porque `MudaHistoria.tsx`, listado em `agile-muda.arquivos`, não existe.
- eval_2: AM-1 a AM-4 e AM-6 a AM-9 vermelhos (sem campo, sem lista, sem histórico).

## Bordas
- entrada: pontos 0, 4, "5" e 5,5 não chegam à tela (a escala é só 1 a 21); nome de épico com `<b>`; tarefa sem pontos e sem épico mostra "–" e "Ainda sem épico" (tests/e2e/agile-muda.spec.ts AM-1 e AM-3, eval_2)
- legado: tarefa sem nenhuma mudança mostra o campo com a frase de hoje, sem "mudado por você" (tests/e2e/agile-muda.spec.ts AM-1, eval_2)
- colisao: duas abas mudam a mesma tarefa: vale a última; "Voltar" enquanto a primeira gravação não respondeu fica desligado (tests/e2e/agile-muda.spec.ts AM-9 e AM-2, eval_2)
- tempo: a Factory mede a tarefa depois da mudança e o valor do dono não muda; mudança antes do último acontecimento já lido entra no lugar certo (tests/e2e/agile-muda.spec.ts AM-1, eval_2; `tests/unit/conversas.spec.ts`, eval_1)
- falha: 500 ao guardar pontos, épico e épico novo: volta ao valor de antes, com "Tentar de novo" (tests/e2e/agile-muda.spec.ts AM-6, eval_2)
- real: n/a — na prévia ninguém clica em valor nenhum: a SUPERVISORA só abre as listas e o diálogo, fotografa e fecha com Esc

## Success Criteria

```bash
# eval_1: tipos, histórico no servidor e na conversa, textos das tabelas e proibições de src
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/conversas.spec.ts tests/unit/conversa-na-tarefa.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: campos da tarefa, lista, histórico, teclado, falha, dois abas e quatro larguras, na tela
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && test -f tests/e2e/agile-muda.spec.ts && npm run build 2>&1 | tail -40 && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/agile-muda.spec.ts -g "AM-(1|2|3|4|6|7|8|9)" --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, histórico do servidor e da conversa, textos das tabelas e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-10, B-11]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "campos da tarefa, lista, histórico, teclado, falha, duas abas e larguras, na tela"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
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
- supervisor: Glória | agentspec:architect:genai-architect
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
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
