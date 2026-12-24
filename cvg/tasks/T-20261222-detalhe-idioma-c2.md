---
id: T-20261222-detalhe-idioma-c2
title: "O painel do agente, a página da execução e os passos em espanhol e inglês, com papel e modelo certos"
titulo: "Painel do agente, execução e passos em três idiomas"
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
  - src/components/Detail.tsx
  - src/components/AgentCard.tsx
  - src/components/RunTabs.tsx
  - src/components/Timeline.tsx
  - src/components/Tabela.tsx
  - src/components/Spans.tsx
  - src/components/Fields.tsx
  - src/lib/detalhe.ts
  - src/app/tarefas/[numero]/tarefa.css
  - src/components/rodape.css
  - src/components/Finops.tsx
  - src/components/idioma.css
creates_paths: []
source_note: "F18a detalhe-idioma"
created: 2026-12-24T18:31:08Z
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
accepted_at: 2026-12-24T23:15:10Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Simone
signed_off_at: 2026-12-24T22:47:18Z
signed_off_sig: hmac-sha256-v3:705d1b9b:a06c8640174183a5dd7452ff1d1db65c33a35451d12c5d026e747d208640202e
accepted_tier: 1
accepted_attempt_id: da014b1b-9485-48e0-ba36-0e286b4d423e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:a06c8640174183a5dd7452ff1d1db65c33a35451d12c5d026e747d208640202e
acceptance_record_digest: sha256:5ca1c12f1d607e427ec41f272db9f0940713c67e52497202929096c4e4b96684
---
Papel: worker Cida | especialista-telas; leia a definição dela e atue como tal.

# O painel do agente, a página da execução e a lista de passos em espanhol e inglês, com o padrão de papel e modelo

## Pedido do dono
"precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si" (23/12). "toda operação nunca pode ser traduzida. tradução é para todo o resto" (22/12). "sempre SUPERVISOR maiúsculo, assim como WORKER . e o nome do modelo quero sempre em negrito" (23/12). "toda a UI precisa estar de acordo com o padrão numérico" (23/12). Trecho da spec (R-7): "as abas da página da tarefa NÃO DEVEM quebrar palavra". Trecho da spec (R-1): "Nada deve ficar cortado nem ganhar uma linha por causa disso". Medido na prévia antes desta folha: 22 papéis em minúsculas e 17 modelos sem negrito numa tarefa com 16 WORKERS, e o painel do agente e a página da execução ainda em português quando a bandeira é outra.

## Behavior
- **B-1** — Com a bandeira em espanhol ou inglês, o painel do agente (cinco abas), a página da execução (Linha do tempo, Tabela, Detalhe da execução) e a lista de passos saem com os textos da tabela `src/i18n/detalhe.json` e nenhum texto em português; nada corta e nenhuma linha a mais, a 1248, 984 e 390 px [pedido: "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si"]
- **B-2** — Nome de agente, título de tarefa, projeto, despacho e decisão que vêm do dado saem iguais nos três idiomas: "Arrumar A e B", "Filtros" e a decisão registrada "deu veredito Filtros" (tipo `registrada`, que é o que a fonte gravou). Dado nunca passa por `traduz`: a escolha entre dado e texto do site é feita antes de chamar `t` [pedido: "toda operação nunca pode ser traduzida"]
- **B-3** — O papel sai sempre por `papelNaTela(papel)`, de `src/lib/papel.ts` (nasceu na parte 5; aqui só se usa), em maiúsculas: SUPERVISOR, WORKER, SUB-WORKER, JUIZ. Papel que o painel não conhece sai como veio. Executor também é WORKER. O valor cru só vai em chave, filtro, classe e `data-`. No JUIZ, o rótulo do tipo sai por `tipoDoJuiz` [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-4** — O modelo sai em `<strong title={modelo}>{modeloCurto(modelo)}</strong>`, peso 600: "Sonnet 5.5" à vista e "claude-sonnet-5-5" na dica. Na decisão "modelo … · esforço …", a frase continua uma só chave da tabela e o negrito vem de um marcador no lugar do modelo, que a tela troca por `<strong>` depois de traduzir [pedido: "o nome do modelo quero sempre em negrito"]
- **B-5** — Número com o padrão do idioma: `int`, `usd` e `duration` no lugar de `toLocaleString("pt-BR")` em `Spans.tsx`, `AgentCard.tsx` e `Timeline.tsx`; datas por `datas(...)` em volta de `dia(...)` [pedido: "toda a UI precisa estar de acordo com o padrão numérico"]
- **B-6** — Trilho da página da tarefa no celular (retoque da coordenação, R-7 da spec): as três abas ganham `white-space: nowrap` e 8 px de cada lado. Abaixo de 420 px, o número da aba Conversa sai do rótulo à vista e fica no nome acessível, como já acontece entre 900 e 1199 px. Se a 360 px ainda não couber, o trilho usa 12 px de cada lado. Uma linha por aba, nos três idiomas, a 390 e a 360 px [pedido: "as abas da página da tarefa NÃO DEVEM quebrar palavra"]
- **B-7** — Rodapé a 800 px (retoque da coordenação): a linha da versão quebra antes de passar da borda da tela. Em espanhol, "actualizado el 24/12/2026 13:42" não sai da tela [pedido: "Nada deve ficar cortado nem ganhar uma linha por causa disso"]
- **B-8** — Na faixa aberta de "Por modelo" do FinOps, o nome de cada linha (`th scope="row"`, em `Rows`, `Finops.tsx`) fica em peso 600, nas três listas: modelo, projeto e factory, igual aos cartões [pedido: "o nome do modelo quero sempre em negrito"]
- **B-9** — A tela nova escrita sem o padrão volta a falhar: o teste `padrao-em-tudo` abre as telas da barra, do menu Mais, uma execução e um trace nos dois idiomas, e recusa texto em português fora do lugar, número no formato errado, papel em minúsculas e modelo sem negrito. Os quatro casos negativos provam que a checagem acusa cada erro [pedido: "sempre SUPERVISOR maiúsculo, assim como WORKER"]
- **B-10** — No celular, a sigla que aparece 3 s após a troca de idioma fica ao lado do botão, e não embaixo, até 720 px: não tapa "Ejecuciones" nem "Agile". A 390 e a 360 px, em espanhol e inglês, logo após a troca, ela não cruza o texto de nenhum link do cabeçalho nem o título, e fica entre 12 e 40 px de altura (BS-14) [pedido: "Nada deve ficar cortado nem ganhar uma linha por causa disso"]
- **B-11** — Na aba Decisões, a "Fonte" de quem delegou é frase do site e sai no idioma da bandeira, com o papel em maiúsculas. As outras fontes (arquivo e linha, ou o que o registro diz) são dado: saem iguais nos três idiomas e levam `data-operacao` (DI-2) [pedido: "precisa traduzir tudo que é técnico, MENOS os inputs e outputs derivados dos usuários em si"]
- **B-12** — A marca `data-operacao` fica só no nome que veio do dado, nunca numa célula que também tem texto do site: senão o teste deixa de olhar o texto do lado (DI-1) [pedido: "toda operação nunca pode ser traduzida"]

## Falta só isto
O resto da lista de baixo já está na sua pasta. Nestes sete arquivos falta trocar poucas linhas:

1. `src/components/AgentCard.tsx`: importe `papelNaTela` no lugar de `NOME_DO_PAPEL`; o papel vira `<p><strong>{papelNaTela(node.papel)}</strong></p>`.
2. `src/components/RunTabs.tsx`: importe `papelNaTela`; na raiz sozinha, `` `1 ${raiz.papel === "agente" ? t("agente") : papelNaTela(raiz.papel)}` ``.
3. `src/components/Tabela.tsx`: importe `papelNaTela`; `const nomeDoPapel = papelNaTela(no.papel);`; na `<td>` de cada célula, `data-operacao={c.id === "nome" ? true : undefined}` (B-12).
4. `src/components/Spans.tsx`: o nome do passo vira `{s.kind === "modelo" ? <strong title={s.name}>{modeloCurto(s.name)}</strong> : <span data-operacao>{s.name}</span>}`, e a `<td data-coluna="nome" title={s.name}>` perde o `data-operacao` (B-12).
5. `src/components/Detail.tsx`: importe `papelNaTela` no lugar de `NOME_DO_PAPEL`; o selo vira `{papelNaTela(node.papel)}`; e, para B-11:
   ```tsx
   /** De onde se sabe quem delegou é frase do site, com o papel em maiúsculas; as outras fontes são arquivo e linha, ou o registro: dado. */
   const fonteDaDecisao = ({ tipo, fonte }: Decisao) => (tipo === "delegou" ? traduz(fonte.replace(/\b(supervisor|worker|juiz)\b/g, (p) => p.toUpperCase())) : fonte);
   ```
   e, na lista, `{t("Fonte:")} <code data-operacao={d.tipo === "delegou" ? undefined : true}>{fonteDaDecisao(d)}</code>`.
6. `src/components/idioma.css`: o item 11 de baixo, com o comentário de `.idioma-balao`.
7. `src/app/tarefas/[numero]/tarefa.css`: na regra das abas do celular (`.tarefa-topo .tarefa-trilho [role="tab"]`, dentro do `@media`), `flex: 1 1 auto;` vira `flex: 1 1 0;` e o resto da linha fica: `{ flex: 1 1 0; justify-content: center; white-space: nowrap; padding-inline: 8px; }`. Com `auto`, duas abas ficavam com larguras diferentes a 390 px (B-6).

## Onde mexer (arquivo e função)
1. `src/components/Detail.tsx`: rótulos das cinco abas, "Detalhe do agente", "Detalhe do grupo", "Abas do detalhe", "Abrir o trace", "Voltar ao grupo", "Fechar", "ver tudo", "ver a fonte", "Fonte:", "mais {n}" (a chave mora em tokenomics.json: escreva `t("mais {n}" as Chave)` com `format` importado), "cortado no limite de 32 KiB", "Mais {n} itens" por `t`. O selo do papel e o título do grupo pela regra do papel. `usd` no lugar do "parcial" escrito à mão, perto da linha 76. Funções novas `fonteDaDecisao` (B-11) e `textoDaDecisao(d)`: tipo `registrada` sai igual; "modelo … · esforço …" por `t` com o marcador do B-4; "compactou o contexto (… → …)" com `int`; as outras por `traduz`.
2. `src/components/AgentCard.tsx`: todos os rótulos por `t`; modelo pelo B-4; número com `int`; `title` da temperatura por `traduz`. `useIdioma()` no componente.
3. `src/components/Fields.tsx` e `src/lib/detalhe.ts`: `LABELS[f]` por `t`; `CODEX_ASSUMPTION`, `ESTIMATIVA`, "Prompt de sistema" e "acima de 200k" são chaves; quem desenha chama `t`. Nada de papel cru em texto.
4. `src/components/RunTabs.tsx`: resumo do cabeçalho com `contagem`: "1 SUPERVISOR · {n} WORKERS · {n} JUÍZES"; a raiz sozinha diz o papel dela em maiúsculas; "Chamado por", ", sem SUPERVISOR", "Equivalente em API:", "Linha do tempo", "Tabela", "Detalhe da execução" por `t`.
5. `src/components/Timeline.tsx`: "juiz" em negrito vira JUIZ; "tipo: {tipo}" com `tipoDoJuiz`; "Início:", "Fim:", "antes de", "agora, {quando}", as quatro observações e `STATUS` por `t`.
6. `src/components/Tabela.tsx`: os 17 cabeçalhos por `t`; papel pela regra do B-3 ("JUIZ" mais o nome); modelo pelo B-4 (a célula ganha `modelo?: string`; a ordenação continua pelo nome técnico); "em andamento" e estado por `t`. A ordem de texto usa `localAtual()`.
7. `src/components/Spans.tsx`: título, contagens, tipos de passo, "Só erros", "Mostrar mais {n}", vazios, as duas observações e "Subtotal…" por `t`. Números com `int`, `usd` e `duration`, nos lugares que hoje têm `toLocaleString("pt-BR")`. O valor do filtro no endereço não muda.
8. `src/app/tarefas/[numero]/tarefa.css`: no celular, `.tarefa-topo .tarefa-trilho [role="tab"] { flex: 1 1 auto; white-space: nowrap; padding-inline: 8px }`; `@media (max-width: 419px) { .tarefa-topo .aba-numero { display: none } }`; em 360 px, `padding-inline: 12px` se a conta der mais que a linha. Só CSS: o `aria-label` do contador já existe em `page.tsx`.
9. `src/components/rodape.css`: entre 768 e 900 px, `.rodape-versao` pode quebrar linha (`flex-wrap: wrap`) e `time` fica `white-space: nowrap` só dentro da linha dela. Nada de `overflow` escondendo texto.
10. `src/components/Finops.tsx`, função `Rows` (perto da linha 164): o `<th scope="row">` ganha a classe de peso 600 nas três listas. Os números continuam em 400.
11. `src/components/idioma.css`, só no celular: depois do bloco de 720 px que estica `.idioma-lista`, `@media (max-width: 720px) { .idioma-balao { top: 2px; right: calc(100% + 6px); } }` e `@media (max-width: 389px) { .idioma-balao { right: calc(100% + 2px); padding-inline: 6px; } }`. O comentário de `.idioma-balao` passa a dizer que até 720 px ele fica ao lado do botão. O balão de 1200 px e o `header.top` não mudam.

## Do-Not-Touch
- `src/app/globals.css` (o `header.top` é de outra folha).
- As tabelas de `src/i18n`: todas as frases desta folha já estão lá; ela só lê.
- `src/lib/idioma.ts`, `src/lib/papel.ts`, `src/lib/estado.ts`, `src/lib/caixa.ts`, `src/lib/tarefa.ts`, `src/lib/esforco.ts`, `src/lib/numero.ts`, `src/lib/titulo.ts`, `src/lib/foto.ts`.
- `src/components/format.ts`: `modeloCurto`, `int`, `usd` e `duration` ficam como estão.
- `src/components/Graph.tsx`, `src/components/Balao.tsx`, `src/components/tentativas.css`, `src/components/Quadro.tsx`, `src/components/Caminho.tsx` e `src/components/ThemeButton.tsx`.
- `src/server/estado.ts`, `src/server/estados.ts`, `src/server/traces.ts`, `src/server/factories.ts`, `src/server/metrics.ts`.
- `src/app/tarefas/[numero]/page.tsx`.
- `src/components/Barras.tsx`, `src/components/DiaADia.tsx`, `src/components/CappedRemoto.tsx`, `src/components/UltimasOperacoes.tsx`.

## Armadilhas
- `traduz` só recebe texto do site. Dado (título, projeto, agente, decisão registrada, nome de despacho) passa cru; a escolha é feita antes, dentro da função, e só o ramo do texto do site chama `t`.
- Frase não se monta por pedaço. A única exceção é "modelo {modelo} · esforço {esforco}": a frase inteira é a chave, e o marcador do modelo é trocado por `<strong>` depois de traduzir.
- A página da tarefa (aba Arquitetura e cabeçalho) é da folha arquitetura-idioma, que já está na sua base. O `padrao-em-tudo` abre essa página também (PD-1b).
- `tests/e2e/bandeira-sigla.spec.ts`: só se acrescenta o BS-14 no fim. O resto do arquivo é de outra folha, que já o mudou no painel-v1.
- Papel em maiúsculas é letra maiúscula no texto, não `text-transform`: leitor de tela e cópia levam o texto.
- `useIdioma()` em todo componente que passar a escrever por `t`; constante de módulo guarda a chave, e `t` entra na hora de desenhar.
- No `<select>` o navegador não deixa negrito: opção de modelo não conta.
- O que já tem `data-testid`, `data-field`, `data-status`, `data-estado` e `papel=` no endereço não muda.
- Os testes já estão comitados e passaram com o código pronto. Não edite teste: vermelho aqui é código que falta.

## Context
**O código do ciclo anterior já está na sua pasta** (os onze arquivos de `src/components`, `src/lib/detalhe.ts` e os dois de estilo): não o reescreva. Leia "Falta só isto", faça as trocas e rode `npm run typecheck` e os testes de `eval_1`.
`papelNaTela` e as frases de "Fonte" vieram com a folha arquitetura-idioma, que está na sua base.

## Ciclo anterior

- causa: o ciclo parou no teto de tempo por erro dos testes: a marca de dado cobria texto do site e a varredura lia a tela antes de carregar
- correcao: testes provados com o código pronto antes de assinar; a marca de dado vai só no nome
- skill: agent-observatory-specs

## Goal
Com a bandeira em espanhol ou inglês, o painel do agente, a execução e os passos mudam por inteiro; o papel e o modelo saem certos em toda tela; e um teste novo reprova o próximo texto que escapar.

## Rótulos
- texto novo: "1 SUPERVISOR · {n} WORKERS · {n} JUÍZES" (resumo da execução), e as chaves de `detalhe.json`.
- texto que sai: "supervisor", "worker" e "juiz" em minúsculas nos cartões e nos passos; "claude-sonnet-5-5" à vista.

## Bordas
- entrada: título de tarefa, projeto ou decisão registrada com o nome de um texto do site ("Filtros", "Arrumar A e B") sai igual nos três idiomas (DI-4, B-2, eval_2).
- legado: papel que o painel não conhece sai como veio (tests/unit/papeis-e-estados.spec.ts, eval_1); resposta sem `tipo` na decisão cai no ramo "as outras por traduz" (tests/unit/detalhe-decisoes.spec.ts, eval_1).
- colisao: trocar a bandeira com o painel aberto não faz pedido novo nem fecha o agente (DI-2, confereTela, eval_2).
- tempo: n/a — a folha não mexe em relógio nem em atualização ao vivo.
- falha: a lista de passos vazia ou com erro aparece no idioma de agora (DI-1, eval_2).
- real: a varredura de todas as telas, PD-1 e PD-1b, acha zero textos, números, papéis e modelos fora do padrão (eval_2).

## Success Criteria

```bash
# eval_1: tipos, tabela de papel e idioma (unidade, até 2 min). Sem build nem tela.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && { grep -qF 'flex: 1 1 0; justify-content: center; white-space: nowrap;' 'src/app/tarefas/[numero]/tarefa.css' && npm run typecheck && timeout 300 npx vitest run tests/unit/tabela-b.spec.ts tests/unit/detalhe-decisoes.spec.ts tests/unit/papeis-e-estados.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts; } 2>&1 | tail -40
}
# eval_2: só os testes novos da folha, com o build antes e fora do lock. Os testes antigos rodam no fechamento.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="${CONDA_PREFIX:-}/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/detalhe-idioma.spec.ts tests/e2e/padrao-em-tudo.spec.ts tests/e2e/trilho-idioma-390.spec.ts tests/e2e/rodape-800.spec.ts tests/e2e/finops-modelo-negrito.spec.ts tests/e2e/bandeira-sigla.spec.ts --grep-invert 'BS-([1-9]|1[0-3]):' --reporter=list 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e unidade: tabela de papel, idioma e varredura da tabela"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "telas nos três idiomas: painel, execução, passos, retoques e padrão em tudo"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 900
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
- supervisor: Simone | agentspec:architect:genai-architect
- worker: Cida | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Open Questions
(none)
