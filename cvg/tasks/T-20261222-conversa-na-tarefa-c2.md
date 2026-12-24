---
id: T-20261222-conversa-na-tarefa-c2
title: "Conversa na tarefa: a aba mostra tudo o que foi dito e feito"
titulo: "Aba Conversa na página da tarefa"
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
  - src/app/tarefas/[numero]/page.tsx
  - src/lib/idioma.ts
  - src/components/Agile.tsx
  - src/components/Spec.tsx
  - src/components/Rodape.tsx
creates_paths:
  - src/components/Conversa.tsx
  - src/components/conversa.css
  - src/lib/conversa.ts
  - src/i18n/conversa.json
source_note: "F18a conversa-na-tarefa"
created: 2026-12-24T14:15:33Z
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
accepted_at: 2026-12-24T15:10:01Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Lúcia
signed_off_at: 2026-12-24T14:52:28Z
signed_off_sig: hmac-sha256-v3:705d1b9b:2e4d2d9e33d770800fe20f2d449535b177a64d43e15c422ed9ff4b3432e6124a
accepted_tier: 1
accepted_attempt_id: 1e689bd6-a295-45c7-931e-40f0d07b1668
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2e4d2d9e33d770800fe20f2d449535b177a64d43e15c422ed9ff4b3432e6124a
acceptance_record_digest: sha256:93d72cab8ee76dc1338df4dfbaebfc48940548e94e790dec5b4808e411248b35
---
Papel: worker Enzo | especialista-telas; leia a definição dela e atue como tal.

# Conversa na tarefa

## Ciclo anterior

- causa: o contrato apontava o desenho para arquivos fora da pasta do laço, que o WORKER não pode ler; ele reescreveu CSS e textos
- correcao: gabarito do desenho em tests/fixtures, com teste de igualdade; A-4 espera as falas
- skill: factory-licoes

## Goal

Abrir a página de qualquer tarefa e ler, do pedido ao fim, tudo o que foi dito e feito nela, com os comentários do dono em destaque, e ao lado os pontos, o épico, as datas e os pull requests. Pronto quando eval_1 e eval_2 passam sem editar testes antigos.

## Pedido do dono
"Toda Tarefa PRECISA ter uma visão Exatamente como no Jira. Nome da tarefa, seus comentários, story points"; "quero uma cópia personalizada do Jira"; "ser muito bonito é fundamental" (23/12). Frase de aceite: Na página de qualquer tarefa, a aba Conversa mostra tudo o que foi dito e feito nela, do pedido ao fim, com os comentários do dono em destaque, e ao lado os pontos, o épico, as datas e os pull requests.

Regras da amostra que ele aprovou:
- a aba que abre primeiro DEVE continuar a de hoje
- mostrar todo acontecimento da tarefa, com quem fez, o dia e a hora
- grupo e texto cortado DEVEM dizer quanto falta e abrir com um clique
- com 45 acontecimentos aparecem 20, e o botão diz quantos faltam
- o seu comentário DEVE se distinguir de todos os outros
- a pergunta DEVE aparecer com as opções e com a que você escolheu
- O texto de uma tarefa NÃO DEVE virar código na página
- buscar uma palavra e trocar a ordem
- o painel guarda só quantas são
- os detalhes DEVEM dizer os pontos e de onde eles vêm
- NÃO DEVE gravar nada no Orca nem avisar bot nenhum
- Comentário novo DEVE aparecer sem recarregar a página
- O que as pessoas e os bots escreveram NÃO DEVE ser traduzido
- funcionar pelo teclado, a 1272, 984 e 390 px

## Behavior

- **B-1** — A página da tarefa tem a aba "Conversa", em terceiro lugar, com o número de comentários no nome ("Conversa, 26 comentários"). A aba que abre sem endereço continua a de hoje. Em tarefa planejada sem SUPERVISOR, a aba Conversa abre por clique, por seta e por `?aba=conversa`; a seta pula a Arquitetura desligada e não dá a volta [pedido: "a aba que abre primeiro DEVE continuar a de hoje"]
- **B-2** — A aba mostra todo acontecimento da tarefa (criada, comentário, situação, edição, ligação), com autor e hora de Brasília; a soma bate com a do servidor. Empate de instante fica na ordem do servidor [pedido: "mostrar todo acontecimento da tarefa, com quem fez, o dia e a hora"]
- **B-3** — Vizinhos iguais viram uma linha: mudanças de texto (não de título), trabalhos ligados e três ou mais comentários do mesmo bot, a até 300.000 ms um do outro. Nunca grupo com o dono, com `criada` ou com `situacao`. Durante a busca não há grupo [pedido: "grupo e texto cortado DEVEM dizer quanto falta e abrir com um clique"]
- **B-4** — O limite são 20 linhas (um grupo conta uma). "Mostrar mais 20 de N" soma 20; no fim, "Mostrar mais 3 de N". O que chega ao vivo soma ao limite. Trocar qualquer filtro volta a 20. Ao mostrar mais, o foco vai para o primeiro item novo [pedido: "com 45 acontecimentos aparecem 20, e o botão diz quantos faltam"]
- **B-5** — Comentário do dono tem fundo, barra e letra próprios nos dois temas. "Só os seus (n)" mostra só `autor.tipo === "dono"` em comentário e some com zero; escolher Tudo, Comentários ou Histórico desliga "Só os seus" [pedido: "o seu comentário DEVE se distinguir de todos os outros"]
- **B-6** — A pergunta aparece com as opções; a escolhida vem cheia e com o sinal de certo. Com a tarefa em `needs_you`, a pergunta que espera você é a primeira coisa da aba e diz "Responda no Orca, no item desta tarefa". Sem pergunta, "O que está esperando" mostra `espera.text` [pedido: "a pergunta DEVE aparecer com as opções e com a que você escolheu"]
- **B-7** — Link, lista e tabela aparecem como link, lista e tabela. Texto nunca vira HTML: `<script>`, `[x](javascript:alert(1))` e aspas no endereço aparecem como letra. Só `http` e `https` viram link; ponto final sai do link; dentro de código não há link. Texto longo mostra 10 linhas (220 px no texto comum, 240 px no comentário do dono); o botão "Mostrar tudo (N letras)" só existe com mais de duas linhas escondidas. Tabela de até três colunas cabe no cartão; de quatro, corre de lado dentro da moldura [pedido: "O texto de uma tarefa NÃO DEVE virar código na página"]
- **B-8** — Busca sem acento e sem maiúscula, no texto, na pergunta, na opção, no recado, no título e no nome de quem escreveu; marca cada ocorrência com `<mark>`, sem corte. "Mais recentes primeiro" é a ordem da tela, e um clique a inverte [pedido: "buscar uma palavra e trocar a ordem"]
- **B-9** — Linha de anexo que casa com `/^@\/\S*\/agent-session-attachments\/[^\/\s]+\/(\S+)$/` sai do texto e vira "{arquivo}, no Orca". O caminho do computador nunca aparece no HTML. Imagem aparece só como contagem [pedido: "o painel guarda só quantas são"]
- **B-10** — Detalhes: pontos com "medido: N partes, M min cada, em média" ou "estimado" com o motivo; épico ou "Ainda sem épico"; Factory sem a palavra "Factory " no começo; Chave · Épico · Responsável; datas; até três pull requests e "Mostrar os N". Campo sem dado some ou diz o que falta [pedido: "os detalhes DEVEM dizer os pontos e de onde eles vêm"]
- **B-11** — A aba só faz pedido de leitura: `GET /api/agile/historias/<n>` e, uma vez, `/api/agile` quando a aba abre. Nada grava no Orca nem avisa bot [pedido: "NÃO DEVE gravar nada no Orca nem avisar bot nenhum"]
- **B-12** — Comentário novo aparece sem recarregar; o texto aberto continua aberto; se a busca ao vivo falha, fica na tela o que já estava [pedido: "Comentário novo DEVE aparecer sem recarregar a página"]
- **B-13** — Os textos da aba vêm de `src/i18n/conversa.json` em três idiomas, com `t(...)`; comentário de pessoa e de bot não é traduzido. Nada vira `dangerouslySetInnerHTML`. Contraste de 4,5:1 ou mais nos dois temas [pedido: "O que as pessoas e os bots escreveram NÃO DEVE ser traduzido"]
- **B-14** — A 1272, 984 e 390 px nada rola para o lado; abas na linha do título; de 900 a 1199 px as abas ficam mais estreitas e o número sai do nome visível; a 390 px a aba Conversa cabe no trilho de 44 px. A aba funciona pelo teclado [pedido: "funcionar pelo teclado, a 1272, 984 e 390 px"]

## Nomes que `tests/unit/conversa-na-tarefa.spec.ts` importa de `src/lib/conversa.ts`
`acharLinks, agrupar, buscar, filtrar, limiteAoVivo, marcas, montar, rotuloMais, separaAnexos, textoDosPontos, visiveis` e os tipos `Ac, Pontos`. Assinaturas: `filtrar(ev,{vista,soDono})`, `montar(ev,{vista,soDono,termo?,novo?})`, `agrupar(ev): Ac[][]`, `buscar(ev,termo): Ac[]`, `marcas(texto,termo): {texto,marca}[]`, `separaAnexos(texto): [string,string[]]`, `acharLinks(texto): ({tipo:"texto",texto}|{tipo:"link",texto,href})[]`, `textoDosPontos(p|null)`, `visiveis(itens,limite=20)`, `rotuloMais(total,limite=20)`, `limiteAoVivo(limite,novos)`. A busca procura só no que se lê (texto, nota, título, de, para, pergunta, opções, nome do autor), nunca em nome de campo.
## Gabarito: COPIE, não refaça (leia antes de escrever)
Tudo está nesta pasta, em `tests/fixtures/conversa-desenho/` (só leitura). Não procure nada fora dela nem da sua pasta.
1. `conversa.css`: copie o arquivo INTEIRO, como está, para `src/components/conversa.css`. Nenhuma regra a mais, a menos ou mudada (um teste compara).
2. `textos.json`: copie para `src/i18n/conversa.json` e use exatamente estas chaves em `t(...)`. Nenhum texto inventado.
3. `marcacao.md`: as regras C-1 a C-12 e a marcação D (elementos e classes). Siga à risca.
4. `ensaio-monta.txt`: o código ensaiado (função `monta`), de onde saem a marcação e as contas. Traduza para React; o resultado na tela tem de ser o dele.
Os testes de tela passam de 3 min de navegador (cerca de 4 min) porque a aba é nova em três larguras e muda o topo que quatro telas antigas medem.

## Onde mexer (arquivo e função)

1. `src/app/tarefas/[numero]/page.tsx`
   - `type Aba` vira `"arquitetura" | "spec" | "conversa"`. Leitura do endereço: `?aba=conversa` abre a aba. Os demais valores seguem como estão.
   - Hoje `const aba = desligada ? "spec" : ...` ignora a escolha. Muda para: com a tarefa desligada, `escolha === "conversa"` vale; qualquer outra coisa cai em Spec.
   - `trocaAba` recusa só `arquitetura` quando desligada. Fora da Arquitetura, o painel do agente fecha (hoje só `spec`).
   - `irPara` e as setas: ordem `arquitetura, spec, conversa`, sem volta. A seta pula a Arquitetura desligada e, a partir da Spec, seta para a esquerda não vai a lugar nenhum (não há anterior habilitado). Seta para a direita da Conversa não passa de largura.
   - O id da aba nova é `aba-conversa`; o foco vai nele com a seta.
   - A busca da conversa é `useBusca<Historia>(carga.estado === "ok" ? url : null, useLiveCalmo(10_000))`. Os hooks ficam antes dos `return` da página. O `null` antes da carga evita o pedido a cada 2 s depois de um 404.
   - Dentro de `Conversa`, `/api/agile` é chamado uma vez, quando a aba abre.
2. `src/components/Conversa.tsx` (novo): a aba, marcação do anexo D.
3. `src/components/conversa.css` (novo): o CSS do anexo E, igual, com `agile.css` importado antes dele.
4. `src/lib/conversa.ts` (novo): contas puras, sem React: agrupar, filtrar, limitar, buscar, anexos, links, textos dos pontos, `temMais(altura, limite)`. Os dois tipos `Historia` têm nomes diferentes na importação: `Historia as HistoriaDaConversa` (de `src/server/agile/conversas.ts`) e `Historia as HistoriaDaArvore` (de `src/server/agile/arvore.ts`). Importar com `import type`.
5. `src/i18n/conversa.json` (novo): os textos do anexo F, `"Português": ["Espanhol", "Inglês"]`, com os mesmos `{lugares}`. Textos que já existem em outra tabela não se repetem.
6. `src/lib/idioma.ts`: uma linha de importação no meio da lista de imports (entre `agile` e `traces`), e `...conversa` na soma de `TEXTOS`. Duas linhas tocadas, nenhuma outra.
7. `src/components/Agile.tsx`: só a palavra `export` em `Icone` (linha 101), `Sinal` (linha 115) e `iniciais` (linha 191).
8. `src/components/Spec.tsx`: só a palavra `export` em `ehTabela`, `ehRegua` e `celulas`.
9. `src/components/Rodape.tsx`: só a palavra `export` em `AUTOR`.

O servidor não muda. Os textos de estado do Orca (`needs_you`, `waiting`) já são lidos por `src/lib/factories.ts` e `src/lib/tarefa.ts`; a aba reaproveita essas leituras.

## Context

- A tela das tarefas já tem a arquitetura e a Spec. A aba Conversa entra ao lado delas, no mesmo trilho.
- Os dados chegam de `GET /api/agile/historias/<n>` (tipo `Historia` de `conversas.ts`: `conversa.completa`, `conversa.acontecimentos`, `pergunta`, `espera`, `prs`) e de `GET /api/agile` (tipo `Historia` de `arvore.ts`: `chave`, `epico`, `factory`, `bot`, `pontos`, `comentarios`, `comecouEm`, `mexidaEm`, `terminadaEm`).
- Helpers que já existem e que a aba usa: `blocos` e `pedacos` (`src/lib/tarefa.ts`), `dataCurta` e `dateTime` (`src/components/format.ts`), `Estado` (`src/components/Estado.tsx`, com `tipo` "vazio", "carregando" ou "erro"), `useBusca` e `useLiveCalmo` (`src/components/data.ts`), `haQuanto` (`src/lib/factories.ts`), `AUTOR` (`Rodape.tsx`, depois do `export`).

## Armadilhas

- Dois tipos `Historia`: renomear na importação, nunca importar os dois com o mesmo nome.
- O ao vivo entra no mesmo contador de 20: não pode criar uma lista extra.
- A página hoje força "spec" com `desligada`; a escolha `conversa` precisa vencer essa regra sem mudar a regra para `spec`.
- Seta para a esquerda a partir da Spec não pode dar a volta até a Conversa: o teste SN-1 espera a Spec selecionada depois dela.
- `useBusca` repete a cada 2 s em 404: sem o `null` antes da carga, a tarefa inexistente gera pedidos sem fim.
- Texto de tarefa é de fora: link é só o que casa com a regex do anexo D, nada passa por `dangerouslySetInnerHTML`.
- Caminho de anexo: só o nome do arquivo aparece.
- Não mexer em `src/i18n/*` além do `conversa.json` novo; não mexer no servidor.

## Medida em pixel (só estas três)

1. Corte em dez linhas: texto comum 220 px (10 × 22); comentário do dono 240 px (10 × 24). Medido no teste A-3.
2. Nada rola de lado a 1272, 984 e 390 px (A-11).
3. Abas na linha do título: a 1272, 984 e 390 px a linha tem uma altura (A-11).

## Bordas
- entrada: conversa ainda sem resposta (404) não pede antes da tarefa carregar; texto só com imagem mostra a linha da imagem (tests/e2e/conversa-na-tarefa.spec.ts, tests/unit/conversa-na-tarefa.spec.ts)
- legado: conversa incompleta aparece como está; autor sem nome vira "Bot que saiu" (tests/unit/conversa-na-tarefa.spec.ts)
- colisao: dois acontecimentos no mesmo instante ficam na ordem do servidor; a chave é o id (tests/unit/conversa-na-tarefa.spec.ts)
- tempo: hora de Brasília e virada de dia; "Aberta há" usa a hora de agora (tests/e2e/conversa-na-tarefa.spec.ts)
- falha: a busca ao vivo que falha deixa na tela o que já estava (eval_2)
- real: n/a — a SUPERVISORA confere na prévia com os dados do dono depois da entrega; nada real vai para teste

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/conversa-na-tarefa.spec.ts && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 120 npx vitest run tests/unit/conversa-na-tarefa.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas (até 3 min de navegador); o build sai antes da trava
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && set -o pipefail && npm run build 2>&1 | tail -20; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/conversa-na-tarefa.spec.ts tests/e2e/tarefa-cabe.spec.ts tests/e2e/tarefa-pagina.spec.ts tests/e2e/spec-na-tela.spec.ts tests/e2e/um-supervisor.spec.ts -g "A-|nenhuma busca|CB-(1|5b|5c|6|7):|TP-(1|3|6):|SN-(1|2|3|13):|US-(8|15|16):" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: 13 testes CU-1 a CU-13, mais idioma e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-13]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "telas: os testes novos da aba e 20 antigos com -g"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-11, B-12, B-13, B-14]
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
  timeout_minutes: 20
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
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Enzo | especialista-telas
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
