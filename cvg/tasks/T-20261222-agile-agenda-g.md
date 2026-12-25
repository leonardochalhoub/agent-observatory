---
id: T-20261222-agile-agenda-g
title: "Agenda: mover, editar e cancelar os rituais da sprint"
titulo: "Agenda: mover, editar e cancelar os rituais"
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
  - src/lib/rituais.ts
  - src/server/agile/rituais.ts
  - src/app/api/agile/rituais/route.ts
  - src/components/AgendaDaSprint.tsx
  - src/components/agenda.css
  - src/i18n/agile.json
creates_paths:
  - src/components/RitualGaveta.tsx
source_note: "F18a agile-agenda-f (tarefa 304, spec v2)"
created: 2026-12-25T09:54:35Z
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
accepted_at: 2026-12-25T10:52:25Z
evidence_refs: []

tests:
  na: "testes do supervisor (tests/unit/agenda-rituais.spec.ts ajustado, tests/unit/agenda-edicao.spec.ts, tests/e2e/agenda-edicao.spec.ts, tests/fixtures/idioma/agenda.arquivos), escritos e commitados antes do bind; o worker do laço não mexe em tests/"
signed_off: true
signed_off_by: supervisor:Júlia
signed_off_at: 2026-12-25T10:29:40Z
signed_off_sig: hmac-sha256-v3:705d1b9b:8adba8aae76b5dac240cee9b955820c7ddd03e9d84197b01819585eabe2db305
accepted_tier: 1
accepted_attempt_id: 74ea5a77-df6e-4569-8e74-7a2f82b00f7e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:8adba8aae76b5dac240cee9b955820c7ddd03e9d84197b01819585eabe2db305
acceptance_record_digest: sha256:f1354188fd10be12e5b2f185f4c89dce7897a7ed546a42f99d56bb9203000193
---
Papel: worker Bia | especialista-telas.

# Agenda: mover, editar e cancelar os rituais da sprint (tarefa 304, folha única de 5 pontos)

## Success Criteria

```bash
# eval_1 (até 2 min, só tipos e unidade): tipos, registro, recusas e regras de ação da 304, mais as da 303, textos e proibições de src.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 50 nice -n 10 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 70 nice -n 10 npx vitest run tests/unit/agenda-rituais.spec.ts tests/unit/agenda-edicao.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2 (terminal): a agenda no navegador. O build roda antes e fora da trava; só o playwright fica dentro do flock, com 3 min no máximo.
# Casos: 303 (AG-3, AG-5, AG-6, AG-8, AG-9, AG-10) e 304 (ED-1 a ED-7).
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  timeout 600 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>&1 | tail -5
  flock /tmp/agent-observatory-e2e.lock timeout 180 npx playwright test tests/e2e/agenda.spec.ts tests/e2e/agenda-edicao.spec.ts -g "AG-(3|5|6|8|9|10) |ED-" --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade do registro (EDT-1 a EDT-9), regras da 303 (RIT-1 a RIT-11, RIT-6 e RIT-10 ajustados), textos e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 110
  - id: eval_2
    description: "gaveta, arraste, teclado, cancelar e desfazer, registro que só cresce, três idiomas e dois temas, 1272 × 649 e 390 × 844, geometria da amostra (303)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9]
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
  required_tools: [git, bash, node]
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

## Rótulos

- Salvar
- Apagar
- Ritual salvo
- Ritual apagado
- Ritual movido para {d}, {h}

## Pedido do dono

- P1, você (24/12/2026 21:10): "com a possibilidade do usuário mover os agendamentos entre horários e dias, e cada card deve ser clicável, com um card abrindo para colocar informações, ou editar. Essas informações podem vir do modelo"
- P2, você (24/12/2026 21:10): "O usuário pode apagar/cancelar cards dessa agenda também"
- R-1 (da spec v2): "Você DEVE poder arrastar um ritual para outro horário ou dia, e também mudar pelos campos."
- R-2 (da spec v2): "O clique DEVE abrir o cartão com título, horário, duração, pauta e anotações, já preenchidos pelo modelo do ritual."
- R-3 (da spec v2): "Cancelar DEVE tirar o cartão da agenda e permitir desfazer."
- R-4 (da spec v2): "A sugestão automática NÃO DEVE desfazer o que você moveu, editou ou cancelou."
- R-5 (da spec v2): "O que você gravar DEVE ficar num registro que só cresce, e NÃO DEVE escrever nada no Orca."
- R-6 (da spec v2): "A tela DEVE seguir idioma, tema e padrão de números, funcionar pelo teclado e caber em 1272 × 649 com o rodapé."
- R-7 (da spec v2): "O desenho DEVE ser o da amostra do Designer, com nota 9 ou mais e mostrada a você antes de construir."
- A-1 (da spec v2): "Arrastar a Review para terça às 15h continua lá depois de recarregar."
- A-2 (da spec v2): "a Retrospectiva abre com a pauta do modelo, e o que você escrever fica."
- A-3 (da spec v2): "Cancelado, some; "Desfazer" o traz de volta."
- A-4 (da spec v2): "Recalcular a sprint mantém o seu ajuste."
- A-5 (da spec v2): "o registro só ganhou linhas e o banco do painel e o Orca seguem iguais."
- A-6 (da spec v2): "Nos três idiomas, nos dois temas e a 1272 × 649 e 390 × 844, nada corta nem rola para o lado, e tudo se faz só com o teclado."
- D2 (da spec v2): "nada é apagado: cancelar e desfazer são linhas novas."
- D3 (da spec v2): "cada ritual tem um modelo de pauta."
- D4 (da spec v2): "o que você mexeu vale sobre a sugestão."

## Goal

Deixar a agenda do seu jeito: o rito que a sprint sugere (Planning, Daily, Review, Retrospectiva, e o Refinamento quando há histórias sem pontos) pode ser arrastado, aberto, editado, cancelado e apagado, e nada se perde. Frase de pronto: "Ele arrasta, edita, cancela e apaga rituais, e nada se perde."

## Contexto

- A 303 (`agile-agenda-e`, já no ar) entregou a grade, a sugestão de Refinamento e o aceite. Esta folha estende o mesmo registro: `src/server/agile/rituais.ts` (pilha por chave: aceitar, cancelar, desfazer) e `src/lib/rituais.ts` (regras puras: `rituaisPadrao`, `refinamentoDe`, `diasUteis`, `DURACAO`, `instanteDe`).
- `src/app/api/agile/rituais/route.ts`: o padrão da rota (`lePedido` para origem e JSON, `avisaGravacao()` depois de gravar, erro 500 sem caminho nem conteúdo). A 304 acrescenta as ações de edição; não cria rota nova.
- `src/components/AgendaDaSprint.tsx`: grade, lista do celular, aviso com Desfazer (6 s) e a gaveta (`<dialog>` nativo). A gaveta de edição sai para `src/components/RitualGaveta.tsx`, para o arquivo principal não passar do tamanho.
- `src/components/format.ts`: `minutos` (duração), `horaDoDia` (hora), `diaCurto` e `diaDaSemana` (dia). Número, hora e data na tela saem daqui, sem formatar à mão.
- `OBS_AGILE` aponta a pasta do registro. Nos testes, cada caso põe uma pasta temporária; nenhum teste grava na pasta real.
- Chave de cada cartão: o tipo (`Planning`, `Review`, `Retrospectiva`, `Refinamento`), que é único na sprint, e `Daily@AAAA-MM-DD` para as Dailies, com o dia ORIGINAL. Mover uma Daily não muda a chave dela.

## Contrato de dados (o que os testes leem)

Linha de `rituais.jsonl`, só cresce: `{v: 1, tipo, factory, ano, numero, chave, em}` e, só em `ritual-editado`, `campos`.

- `tipo`: `ritual-aceito` (303), `ritual-cancelado`, `ritual-apagado`, `ritual-editado`, `ritual-desfeito`.
- `campos` (só em `ritual-editado`): subconjunto de `dia`, `inicio`, `duracao`, `titulo`, `pauta`. Chave que não existe, ou tipo errado, faz a linha ser ilegível.
- Linha que não lê é ignorada e contada no log numa mensagem por leitura, sem conteúdo (como em 303).

Estado de uma chave: a pilha das linhas dela, sem as que foram desfeitas, lida de baixo para cima.

- `aceito` deixa a sugestão visível como ritual.
- `cancelado` e `apagado` tiram o cartão da agenda.
- `editado` sobrepõe os campos que traz (os outros ficam como estavam).
- Sem linha: o padrão aparece; a sugestão de Refinamento aparece só com `n > 0`, com `aceita: false`.

Resposta do GET (`EstadoDosRituais`): `factory`, `sprint`, `hoje`, `rituais` e `sugestao`.

- Cada cartão de `rituais` e a `sugestao` trazem `chave`, `tipo`, `dia`, `inicio`, `duracao`, `titulo`, `pauta`, `editado`. `titulo` e `pauta` são `null` quando não foram editados. `pauta` vazia guardada é `""`, não `null`.
- `rituais` tem os cartões visíveis; `sugestao` é `null` se não há histórias sem pontos (`n = 0`) ou se a sugestão foi cancelada.
- Refinamento aceito entra em `rituais` mesmo com `n = 0`, como na 303.

Ações (`acaoDoRitual(factory, acao, chave, agora, semPontos, campos?)`), e POST com `{acao, factory, chave, campos?}`:

- `aceitar`: só o Refinamento visível e não aceito (`sem-sugestao` se não há sugestão; `ja-aceita` se já aceito).
- `editar` (mover e editar, num só tipo de ação): com `campos` (`dia`, `inicio`, `duracao`, `titulo`, `pauta`). Vale no cartão visível, aceito ou sugerido.
- `cancelar` e `apagar`: tiram o cartão; cada um grava a sua linha.
- `desfazer`: tira a última linha da chave (`nada-a-desfazer` se a pilha está vazia).

Validação, nesta ordem:

- `campos`: objeto com ao menos uma chave da lista; sem chave estranha; `titulo` é texto (aparado; vazio vira `null`, o nome do tipo) de até 60 caracteres; `pauta` é texto de até 2000 caracteres. Senão `campo-invalido`.
- `dia`: precisa estar em `diasUteis(sprint)` (segunda a sexta da sprint, sem feriado nacional). Senão `dia-invalido`.
- `inicio` e `duracao`, já com os valores resultantes: `inicio` múltiplo de 15, com `540 <= inicio` e `inicio + duracao <= 1080`; `duracao` em 15, 30, 45, 60, 90, 120. Senão `horario-invalido`.
- Cartão oculto (cancelado ou apagado): `fora-da-agenda` em qualquer ação.
- Refinamento sem sugestão (n = 0) e sem aceite: `sem-sugestao` no aceitar; em editar, cancelar ou apagar, `fora-da-agenda`.

Motivos e status: `factory-desconhecida` 404; `chave-desconhecida` 400 (chave que a sprint não tem); `dia-invalido` 400; `horario-invalido` 400; `campo-invalido` 400; `sem-sugestao` 409; `ja-aceita` 409; `fora-da-agenda` 409; `nada-a-desfazer` 409; origem recusada 403 (de `lePedido`); erro de leitura ou gravação 500 sem caminho. O motivo de 303 `nao-aceita` sai: cancelar a sugestão ainda não aceita agora é permitido.

Recusa não grava nada: o arquivo fica como estava.

## Behavior

- **B-1** — O cartão muda de dia e horário, arrastado no desktop ou pelos campos da gaveta. Ao soltar, o dia é o da coluna e o horário é o que o ponteiro marca, arredondado a 15 min e limitado à grade; no celular (até 900 px) não há arraste, e a mudança é pela gaveta. O que muda vai para uma linha `ritual-editado` com `dia` e/ou `inicio`, e continua lá depois de recarregar. [pedido: "poder arrastar um ritual para outro horário ou dia"] Prova: EDT-1, ED-1, ED-5.
- **B-2** — Clicar no cartão abre a gaveta com título (o nome do tipo, se não editado), dia, início, duração e pauta e notas já preenchidos: a pauta vem do modelo do tipo (D3) quando `pauta` é `null`. Abrir não grava nada. [pedido: "abrir o cartão com título, horário, duração, pauta e anotações, já preenchidos pelo modelo do ritual"] Prova: ED-2.
- **B-3** — Pela gaveta, muda-se título, dia, início, duração, pauta e notas, e Salvar grava só o que mudou, numa linha. Valor fora da regra (dia que não é útil, horário fora da grade, passo que não é de 15 min, título ou pauta grandes demais) é recusado e não grava. [pedido: "poder arrastar um ritual para outro horário ou dia, e também mudar pelos campos"] Prova: EDT-2, EDT-9, ED-3.
- **B-4** — Cancelar tira o cartão da agenda e o aviso oferece Desfazer por 6 s; apagar faz o mesmo e grava `ritual-apagado`; Desfazer grava `ritual-desfeito` e traz o cartão de volta com o ajuste anterior. [pedido: "O usuário pode apagar/cancelar cards dessa agenda também"] Prova: EDT-3, EDT-9, ED-4.
- **B-5** — A sugestão automática não desfaz o que você moveu, editou ou cancelou: cada ajuste fica guardado pela chave e é aplicado sobre a lista recalculada, quando o número de histórias sem pontos muda. A sugestão cancelada não volta sozinha. [pedido: "desfazer o que você moveu, editou ou cancelou"] Prova: EDT-4, EDT-5, ED-6.
- **B-6** — Mudar, editar, cancelar, apagar e desfazer só acrescentam linhas em `rituais.jsonl`; nada é apagado nem reescrito. Nada é escrito no Orca nem no banco do painel. [pedido: "num registro que só cresce"] Prova: EDT-6, EDT-7, ED-4. Em EDT-6, o hash do registro da Factory e do banco não muda.
- **B-7** — Tudo se faz pelo teclado: setas movem o cartão focado (esquerda e direita para o dia útil anterior ou seguinte; cima e baixo para 15 min, sem passar da grade); Enter abre a gaveta; Delete cancela; Esc fecha a gaveta e devolve o foco ao cartão; o cartão segue com o foco depois de cada seta. [pedido: "funcionar pelo teclado"] Prova: ED-5, AG-6.
- **B-8** — A tela segue o idioma (pt, es, en), o tema (claro e escuro) e o padrão de números e horas de `format.ts`. Em 1272 × 649 o rodapé cabe e nada corta; em 390 × 844 nada rola para o lado, e a gaveta cabe nas duas. [pedido: "caber em 1272 × 649 com o rodapé"] Prova: ED-7, AG-5.
- **B-9** — O desenho é o da amostra aprovada: grade, cartão com borda à esquerda, Daily numa linha, legenda embaixo, gaveta de 460 px no desktop e tela cheia no celular, como na amostra. [pedido: "ser o da amostra do Designer"] Prova: AG-9, AG-10, ED-7.

## Bordas

- entrada: título com 61 caracteres, campo que não existe, dia de fim de semana, horário que passa de 18:00, passo de 10 min, duração de 50 min (eval_1: EDT-2, EDT-9)
- legado: linha da 303 (`ritual-aceito`) segue lida; linha que não lê é contada no log, sem conteúdo; ler não cria nem muda o arquivo (eval_1: EDT-7)
- colisao: título vazio ou só espaços vira o nome do tipo, e pauta vazia fica vazia (eval_1: EDT-9); a chave da Daily é o dia original, então duas Dailies movidas para o mesmo dia não colidem na chave (eval_1: EDT-8)
- tempo: chave de Daily no dia original depois de mover (eval_1: EDT-8); 25/12 é feriado e não aceita ritual (eval_1: RIT-3, EDT-2); 23:30 de 25/12 segue na Sprint 26 (eval_1: RIT-11); horário é UTC-3 fixo (eval_1: RIT-8)
- falha: n/a — o registro só acrescenta linhas, e a rota segue o padrão de 303 (500 sem caminho nem conteúdo), sem caso próprio nesta folha (ver Sem prova)
- real: n/a — todos os dados de teste são inventados ("Loja Aurora", `loja-aurora`, histórias 101 a 103)

## Onde mexer

1. `src/lib/rituais.ts` (303, puro): acrescenta `chaveDe(r)` (`Daily@` + dia original para Daily, o tipo nos demais), `HORA_INICIAL` (540), `HORA_FINAL` (1080), `PASSOS_DE_DURACAO` (15, 30, 45, 60, 90, 120), e a validação pura de dia, horário e campos (`dia-invalido`, `horario-invalido`, `campo-invalido`). Nada de `Date` local.
2. `src/server/agile/rituais.ts` (303): acrescenta os tipos de linha `ritual-editado`, `ritual-apagado` e o campo `campos`; a pilha passa a aplicar os campos (`titulo`, `pauta`, `dia`, `inicio`, `duracao`) sobre o padrão; `estadoDosRituais` devolve `chave`, `titulo`, `pauta`, `editado` e esconde os cancelados e apagados; `acaoDoRitual` ganha as ações `editar` e `apagar`, e recusa `fora-da-agenda`. Não reescreve nem apaga linha.
3. `src/app/api/agile/rituais/route.ts` (303): o POST aceita `editar` (com `campos`) e `apagar`; o mapeamento de motivos ganha `dia-invalido` (400), `horario-invalido` (400), `campo-invalido` (400) e `fora-da-agenda` (409); `nao-aceita` sai. `avisaGravacao()` depois de gravar, como hoje.
4. `src/components/RitualGaveta.tsx` (novo): a gaveta de um cartão. `<dialog>` nativo com `aria-labelledby`; campos Título, Dia, Início, Duração e Pauta e notas; botões Salvar (só grava o que mudou; sem mudança, só fecha), Cancelar o ritual, Apagar e, para a sugestão ainda não aceita, Aceitar sugestão (com foco ao abrir). Esc fecha e devolve o foco ao cartão.
5. `src/components/AgendaDaSprint.tsx` (303): arraste com ponteiro (limiar de 5 px; ao soltar, o início sai de `inicio` snapado a 15 min e clampado à grade; soltar fora de dia útil não grava); teclado (setas, Delete cancela, Enter abre); aviso com Desfazer por 6 s para Ritual salvo, Ritual movido, Ritual cancelado, Ritual apagado e Ritual aceito; cada cartão leva `data-chave`. Abre a `RitualGaveta`.
6. `src/components/agenda.css` (303): ajusta o que a gaveta, o cartão focado e o arraste pedem (foco visível, cursor de arraste, gaveta com as medidas da amostra). Cor só por `var(--...)`.
7. `src/i18n/agile.json` (303): acrescenta os textos novos (lista abaixo) e os modelos de pauta. Textos que já existem em `principal.json` ou `fonte.json` (Desfazer, Fechar) são reusados e não se repetem.

Hooks de teste (contrato com os testes):

- `section[data-testid="agenda"]` e `[data-testid="agenda-grade"]`, como na 303.
- Cartão: `[data-ritual="Planning" | "Daily" | "Review" | "Retrospectiva" | "Refinamento"]`, com `data-chave`, `data-dia`, `data-inicio` (minutos), `data-duracao` (minutos). Sugestão: `data-aceito="true" | "false"`.
- Coluna de dia: `[data-dia="AAAA-MM-DD"]:not([data-ritual])` (303).
- Gaveta: `role="dialog"`, com labels "Título" (input), "Dia" (select com valor AAAA-MM-DD), "Início" (select com valor em minutos, de 540 a 1065), "Duração" (select com valor em minutos) e "Pauta e notas" (textarea).
- Botões: "Salvar", "Cancelar o ritual", "Apagar", "Aceitar sugestão" (só na sugestão não aceita).
- Aviso: `role="status"` dentro de `section[data-testid="agenda"]`, com o texto e o botão "Desfazer".
- Celular (até 900 px): `[data-testid="agenda-lista"]`, com os mesmos cartões por dia.

Textos novos (pt → es → en), em `src/i18n/agile.json`:

- "Título" → "Título" → "Title"
- "Dia" → "Día" → "Day"
- "Início" → "Inicio" → "Start"
- "Duração" → "Duración" → "Length"
- "Pauta e notas" → "Agenda y notas" → "Agenda and notes"
- "Salvar" → "Guardar" → "Save" (se já existir em outro JSON, reusa e não repete)
- "Apagar" → "Borrar" → "Delete"
- "Ritual salvo" → "Ritual guardado" → "Ritual saved"
- "Ritual apagado" → "Ritual borrado" → "Ritual deleted"
- "Ritual movido para {d}, {h}" → "Ritual movido a {d}, {h}" → "Ritual moved to {d}, {h}"
- "Não foi possível gravar. Confira os campos." → "No se pudo guardar. Revisa los campos." → "Could not save. Check the fields."

Textos já existentes da 303, reusados: "Cancelar o ritual", "Aceitar sugestão", "Ritual aceito", "Ritual cancelado", "Ritual desfeito", "Desfazer", "Fechar", "Planning", "Daily", "Review", "Retrospectiva", "Refinamento", "Teclado: setas movem, Enter abre, Delete cancela." e a legenda.

Modelos de pauta (`MODELO` da amostra, linhas 214 a 217), uma chave por tipo e idioma; a chave é o próprio texto em pt. O texto abaixo é o da amostra, sem mudança:

```text
pt Planning: "Objetivo da sprint:\n• \n\nO que entra (pela ordem de prioridade):\n• \n\nCapacidade e riscos:\n• \n\nPontos: você dá os seus antes de ver os nossos."
pt Daily: "O que ficou pronto desde ontem:\n• \nO que vem hoje:\n• \nO que está travado e quem destrava:\n• "
pt Review: "Meta da sprint: cumprida? \nDemonstrar:\n• \nFicou de fora e por quê:\n• \nO que o dono achou:\n• "
pt Retrospectiva: "Foi bem:\n• \nAtrapalhou:\n• \nUma melhoria para a próxima sprint (com responsável):\n• \nEstimativas: onde erramos mais?"
pt Refinamento: "Histórias a detalhar:\n• \nCritérios de aceite que faltam:\n• \nQuebrar o que passar de 8 pontos:\n• "
es Planning: "Objetivo del sprint:\n• \n\nQué entra (por prioridad):\n• \n\nCapacidad y riesgos:\n• \n\nPuntos: das los tuyos antes de ver los nuestros."
es Daily: "Terminado desde ayer:\n• \nHoy:\n• \nBloqueos y quién los quita:\n• "
es Review: "¿Se cumplió la meta?\nMostrar:\n• \nQuedó fuera y por qué:\n• \nOpinión del dueño:\n• "
es Retrospectiva: "Fue bien:\n• \nEstorbó:\n• \nUna mejora para el próximo sprint (con responsable):\n• \nEstimaciones: ¿dónde fallamos más?"
es Refinamento: "Historias por detallar:\n• \nCriterios que faltan:\n• \nDividir lo que pase de 8 puntos:\n• "
en Planning: "Sprint goal:\n• \n\nWhat goes in (by priority):\n• \n\nCapacity and risks:\n• \n\nPoints: give yours before seeing ours."
en Daily: "Done since yesterday:\n• \nToday:\n• \nBlocked, and who unblocks:\n• "
en Review: "Was the goal met?\nDemo:\n• \nLeft out and why:\n• \nOwner's feedback:\n• "
en Retrospectiva: "Went well:\n• \nGot in the way:\n• \nOne improvement for next sprint (with an owner):\n• \nEstimates: where were we furthest off?"
en Refinamento: "Stories to refine:\n• \nMissing acceptance criteria:\n• \nSplit anything above 8 points:\n• "
```

Um modelo só entra na tela quando `pauta` é `null`. Ao salvar, o que foi escrito e é diferente do modelo vira `pauta`; igual ao modelo, fica `null`.

## Decisões desta folha (para o dono vetar)

- D-304-a: mover e editar são uma só ação (`editar`, com `campos`). Mover pelo teclado grava `dia` ou `inicio` sozinhos.
- D-304-b: cancelar e apagar tiram o cartão da mesma forma e têm o mesmo Desfazer do aviso; a diferença fica só no tipo da linha (`ritual-cancelado` ou `ritual-apagado`). Depois dos 6 s, o cartão não volta pela tela (ver Open Questions).
- D-304-c: a sugestão de Refinamento pode ser ajustada antes do aceite. Cancelada, some e não volta sozinha (R-4).
- D-304-d: limites: título até 60 caracteres, pauta até 2000, grade de 09:00 a 18:00, passo de 15 min, durações 15 a 120. Dia só é dia útil da sprint: sábado, domingo, feriado e dia de outra sprint são recusados.
- D-304-e: no celular (até 900 px) não há arraste: a mudança é pela gaveta. O toque abre o cartão.
- D-304-f: teclado como na amostra: setas movem, Enter abre, Delete cancela. Setas para o lado andam pelos dias úteis da sprint, não pelos dias do calendário.
- D-304-g: cancelar a sugestão ainda não aceita passou a ser permitido; o motivo `nao-aceita` da 303 sai. RIT-10 e RIT-6 foram ajustados nos testes da 303.
- D-304-h: um campo só para pauta e notas (como na amostra), e não dois. A spec fala em pauta e anotações (R-2); ver Open Questions.

## Open Questions

O dono responde; a folha não decide sozinha.

1. R-2 fala em pauta e anotações; a amostra tem um campo só, "Pauta e notas". A folha segue a amostra (um campo). O dono decide se separa.
2. A amostra mostra cancelado tracejado e riscado, e pede Reativar; a spec (A-3) manda sumir. A folha segue a spec: some, e volta só pelo Desfazer do aviso (6 s). Depois disso o cartão não volta pela tela, e o registro guarda a linha. Quer um jeito de ver e reativar os cancelados depois do aviso?
3. A amostra tem os campos Tipo e Quem participa. A spec não pede nenhum dos dois; a folha não os faz.
4. A amostra deixa soltar um cartão no feriado. A folha recusa (B-3, `dia-invalido`), para cumprir B-3 da 303 (feriado sem ritual). Confirma?
5. Limites (D-304-d): 60 caracteres no título, 2000 na pauta e a grade de 09:00 às 18:00. Vetar ou trocar.

## Anti-Patterns

- Usar `innerHTML` ou `dangerouslySetInnerHTML` para montar o cartão ou a gaveta: `static.spec.ts` reprova.
- Chave de Daily pelo dia atual do cartão: depois de mover, a chave deixa de achar a linha antiga.
- Apagar ou reescrever `rituais.jsonl` para desfazer: desfazer é linha nova.
- Gravar a pauta de modelo ao abrir a gaveta: só grava o que o usuário escreveu e é diferente do modelo.
- Calcular hora com `Date` local ou `getHours()`: a folha é UTC-3 fixo, com `instanteDe`.
- Formatar número, hora ou duração à mão na tela: use `format.ts`.
- Cor fixa (hex, rgb, `light-dark()`) em `.ts` ou `.tsx`: a cor vem de `var(--...)` no `agenda.css`.
- Editar `signed_off*` ou `accepted*` à mão, ou tocar `tsconfig.json` ou `next-env.d.ts` para passar o build.
- Afrouxar um eval ou um teste depois da assinatura: a regra é a da spec 3.8.

## Medição com a amostra (conferida sem navegador, nesta fila)

- Textos: cada texto novo foi conferido contra a tabela `D` da amostra (linhas 150 a 201) e contra os modelos `MODELO` (linhas 214 a 217). Estão na amostra, com a mesma grafia: "Título", "Dia", "Início", "Duração", "Pauta e notas", "Salvar", "Cancelar o ritual", "Apagar", "Ritual salvo", "Ritual cancelado", "Ritual apagado", "Ritual movido para {d}, {h}", "Desfazer", e a dica do teclado. "Não foi possível gravar. Confira os campos." não está na amostra: é texto novo.
- Medidas da gaveta: a amostra põe `dialog` com `width: min(460px, 100vw)`, `height: 100dvh` e a grade `.duas` de três colunas, que vira uma coluna até 900 px (linhas 99 a 111 e 131). ED-7 mede a largura (até 460 px) e a caixa dentro da janela, nos dois tamanhos.
- Nenhuma medida de pixel foi tirada aqui: não rodei navegador fora da fila. O aspecto fino da gaveta fica em "Sem prova", como na 303.

## Armadilhas

- A barra da 302 tem um `role="status"` (`.sprint-aviso`). Os testes de aviso contam só o que está dentro de `section[data-testid="agenda"]`.
- A lista do celular fica no DOM no desktop, escondida. Conte cartões só em `agenda-grade`; a verificação de corte usa `[data-ritual]:visible`.
- O `build` do Next checa tipos em `tests/`: enquanto as funções novas não existirem, o build falha. Esse é o vermelho da base.
- Sprint de uma semana (27 de 2026) tem cinco colunas. Não force dez.
- `sprintDoAno`, `sprintDe` e `proximaSprint` já têm as contas de CAL-*. Não as reescreva.
- O Next regrava `next-env.d.ts`: o eval faz `git checkout -- next-env.d.ts` depois do build; o arquivo não entra no commit.
- A gaveta é `<dialog>` nativo: `showModal()` e Esc. O evento `close` devolve o foco ao cartão de origem.
- O arraste tem limiar de 5 px. Um clique sem arrastar abre a gaveta; um arraste não abre.
- Dia de mover e chave de Daily dependem do dia original: não busque o cartão pela data atual.

## Sem prova

- B-9 e a nota 9 do Designer (R-7): juízo externo. A geometria é provada por AG-9 e AG-10 (303) e pelo tamanho da gaveta em ED-7; a aparência fina (cores, espaçamento, sombra) não tem teste de pixel.
- Falha de gravação (500) e linha ilegível de tipo novo sem campos válidos, além do que EDT-7 cobre: seguem o padrão de 303, sem teste próprio nesta folha.
- Arraste no celular: não existe (D-304-e), por isso não há teste.
- Regressão das outras telas da aba Agile (`agile-epicos`, `agile-epico`, `agile-muda`, `agile-muda-arvore`, `acertos-no-celular`): ficam para a conferência completa do fim (`npm run e2e`), não para esta folha.

## Ciclo anterior

- causa: a f parou por dois erros dos testes (1000 min não é passo de 15; idioma por URL, e o painel usa cookie)
- correcao: testes corrigidos e provados verdes, 13 casos, com o código do WORKER
- skill: factory-licoes

## Rollback Plan

Reverter os arquivos da folha. Os dados não precisam de restauração: o registro só cresce. Se a 303 voltar, as linhas `ritual-editado` e `ritual-apagado` viram ilegíveis para ela, que as ignora com log, e a agenda volta à forma da 303.

## Observability Hooks

(none)

## Papéis

- supervisor: Júlia | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Do-Not-Touch

- `src/server/agile/sprints.ts`
- `src/server/agile/registro.ts`
- `src/server/agile/arvore.ts`
- `src/server/painel-arquivo.ts`
- `src/server/runtime.ts`
- `src/server/db.ts`
- `src/server/derive.ts`
- `src/lib/sprint.ts`
- `src/components/Agile.tsx`
- `src/components/ComoTrabalhamos.tsx`
- `src/components/sprints.css`
- `src/components/format.ts`
- `src/i18n/principal.json`
- `src/i18n/fonte.json`
- `src/app/agile/page.tsx`
- `src/app/api/agile/route.ts`
- `src/app/api/agile/sprints/route.ts`
- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `next-env.d.ts`
- `tests/unit/sprints.spec.ts`
- `tests/e2e/sprints.spec.ts`
- `tests/e2e/agile-epicos.spec.ts`
- `tests/unit/agenda-rituais.spec.ts`
- `tests/unit/agenda-edicao.spec.ts`
- `tests/e2e/agenda.spec.ts`
- `tests/e2e/agenda-edicao.spec.ts`
- `tests/fixtures/idioma/agenda.arquivos`
