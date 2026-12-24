---
id: T-20261222-imagem-arquitetura
title: "Baixar a arquitetura como imagem, em Execuções e em Tarefas"
titulo: "Baixar a arquitetura como imagem"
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
  - src/components/Graph.tsx
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - src/app/globals.css
  - src/lib/idioma.ts
creates_paths:
  - src/components/BaixarImagem.tsx
  - src/components/foto.ts
  - src/components/foto.css
  - src/lib/foto.ts
  - src/i18n/foto.json
  - tests/unit/foto.spec.ts
  - tests/e2e/imagem.ts
  - tests/e2e/imagem-arquitetura.spec.ts
  - tests/fixtures/idioma/foto.json
  - tests/fixtures/idioma/foto.arquivos
source_note: "F18a imagem-arquitetura"
created: 2026-12-23T23:58:49Z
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
accepted_at: 2026-12-24T01:02:15Z
evidence_refs: []

tests:
  paths:
    - tests/unit/foto.spec.ts
    - tests/e2e/imagem-arquitetura.spec.ts
signed_off: true
signed_off_by: supervisor:Vitória
signed_off_at: 2026-12-24T00:13:08Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1b3c1640ae9894e99025e2299c80cc5f3c404941441e18f5a84d3c05fa1ba45c
accepted_tier: 1
accepted_attempt_id: f8b27fb3-fe31-425d-be2c-ed5fa5ffa3ac
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1b3c1640ae9894e99025e2299c80cc5f3c404941441e18f5a84d3c05fa1ba45c
acceptance_record_digest: sha256:ec3d001183377c94f7b2a4d2689fc6eea6b46b33de8d0f2dc3bec4bc997ce857
---
Papel: worker Otto | especialista-telas; leia a definição dela e atue como tal.

# Baixar a arquitetura como imagem, em Execuções e em Tarefas

## Pedido do dono
"Eu quero que tenha uma forma bonita na UI para exportar a arquitetura como snapshot do momento, como está na tela, dark ou light mode, com as cores originais do momento. precisa ser uma imagem high resolution que contenha em si toda a arquitetura daquela execução ou tarefa" e "a imagem deve conter metadados também, da tarefa etc" (23/12). O bot Designer deu 9,5 ao botão e 9,2 à imagem da amostra; estas são as medidas dela.

## Behavior
- **B-1** — A barra de cada arquitetura ganha, por último e à direita, o botão "Baixar imagem": 152 px de largura, a altura dos vizinhos, e o único preenchido. Vale na página da execução e na da tarefa [pedido: "uma forma bonita na UI para exportar a arquitetura"]
- **B-2** — Um clique baixa um PNG com todas as caixas e ligações, iguais às da tela, também as que estão fora da janela e os workers recolhidos. A tela fica como estava: mesmo zoom, mesmo lugar, mesmos grupos recolhidos [pedido: "que contenha em si toda a arquitetura"]
- **B-3** — A imagem sai no tema da página, com as cores de cada situação e as fontes da tela, em três pontos por px. Essa escala só cai se a imagem passar do limite do navegador [pedido: "como está na tela, dark ou light mode, com as cores originais do momento"]
- **B-4** — No topo da imagem: de qual Factory e página ela é, o título, a situação, os números da tela e a equipe ("1 supervisor · 13 workers"). No pé, o dia e a hora do retrato e, se a situação ainda pode mudar, o aviso de que é a daquele momento [pedido: "a imagem deve conter metadados também, da tarefa etc"]
- **B-5** — Os mesmos dados ficam gravados dentro do arquivo, onde o Windows os mostra (Propriedades, Detalhes), e o nome do arquivo diz o título, o dia e a hora [pedido: "a imagem deve conter metadados também, da tarefa etc"]
- **B-6** — O botão diz cada etapa ("Gerando…", "✓ Baixada" por 2 s, "✕ Tentar de novo"), também ao leitor de tela, e funciona pelo teclado. Apertar durante a geração não baixa duas vezes, e imagem incompleta nunca é baixada [pedido: "uma forma bonita na UI para exportar a arquitetura"]
- **B-7** — Numa tarefa com vários supervisores, o botão de cada um baixa só a arquitetura dele, e a imagem diz de qual tarefa e de qual grupo é [pedido: "toda a arquitetura daquela execução ou tarefa"]
- **B-8** — O botão e tudo o que a imagem escreve por conta própria saem na língua da tela, com data e número na ordem dela [pedido: "como está na tela"]

## Como a imagem nasce
O navegador faz tudo, sem biblioteca nova e sem mandar nada a servidor nenhum: copia o DOM que o React Flow já desenhou, monta uma folha em HTML com topo, legenda, caixas e pé, põe a folha num SVG (`<foreignObject>`) com os estilos e as fontes da página dentro dele, carrega o SVG numa `Image`, desenha num `canvas`, faz o PNG, grava os metadados e baixa.

## Onde mexer (arquivo e função)
1. `src/lib/foto.ts` (novo, puro, sem DOM):
   - `escalaDaFoto(largura, altura): number`: o menor entre 3, `32_767 / maior lado` e `Math.sqrt(268_435_456 / (largura * altura))`. São os limites do canvas: acima deles o navegador não avisa, entrega um arquivo vazio.
   - `limpa(s): string`: tira o que derruba um XML, com `/[\p{Cs}\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/gu` (caractere de controle e meio emoji, de título cortado).
   - `nomeDoArquivo(titulo, quando): string`, com `quando` = "dd/mm/aaaa hh:mm:ss": `agent-observatory_<título>_AAAA-MM-DD_HHmm.png`. O título vai sem acento, em minúsculas, com `-` no lugar de tudo o que não é letra nem número, cortado em 60 e sem traço nas pontas; vazio vira `arquitetura`.
   - `blocoDeMetadados({ titulo, comentario, quando }): Uint8Array<ArrayBuffer>`: um bloco de PNG inteiro: tamanho dos dados (4 bytes, big-endian, sem contar o tipo), `iTXt`, os dados e o CRC-32 de tipo + dados (escreva o CRC, são seis linhas; o navegador não tem). Dados: `XML:com.adobe.xmp`, cinco bytes zero e um XMP em UTF-8 (`<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>`, `x:xmpmeta`, `rdf:RDF`, um `rdf:Description`, `<?xpacket end="r"?>`) com `dc:title`, `dc:description` e `exif:UserComment` (os dois com o comentário), cada um em `<rdf:Alt><rdf:li xml:lang="x-default">…`, `xmp:CreatorTool` = `Agent Observatory` e `xmp:CreateDate` = `AAAA-MM-DDTHH:MM:SS-03:00`. Todo texto passa por `limpa` e tem `&`, `<` e `>` escapados. A hora leva o fuso escrito: terminada em `Z`, o Windows a lê como local.
2. `src/components/foto.ts` (novo): tira a imagem.
   - Tipos exportados: `Situacao = { icone, texto, cor }` (a `cor` é o `data-cor`), `Rotulo = Parameters<typeof t>`, `Dado = [nome: Chave, valor: string | null]` (sem valor, não aparece), `Painel = { run: string; notas: string[] }` e `Foto = { acima: string; titulo: string; situacao: Situacao; dados: Dado[]; paineis: Painel[]; pronta: boolean; de?: string }`. Aqui `paineis` tem sempre um; a próxima folha manda vários.
   - `linhaAcima(passos: Passo[] | undefined, ...fim: Rotulo[]): string` (exportada): "Agent Observatory", o nome do passo `factory` que tenha `href`, e cada `fim` por `t(...)`, juntos por " · ".
   - `baixaFoto(foto: () => Foto): Promise<string>` (exportada; devolve o nome do arquivo), nesta ordem: os estilos; a espera; a folha montada numa mesa fora da vista (`.foto-mesa`, no fim do `body`), medida e tirada; num `finally`, desfaz o que abriu; pinta; grava os metadados; baixa por um `<a download>` com `URL.createObjectURL`, solto 60 s depois.
   - A espera: a cada 100 ms chama `foto()` de novo (a tela é ao vivo) e acha o grafo de cada painel por `.graph[data-run="…"]`. Se há `.workers-toggle[aria-expanded="false"]` nele, clica, e clica outra vez no fim. Está inteiro quando `data-caixas` existe e é o número de `.react-flow__node`, todos com `offsetWidth > 0` e sem `visibility: hidden` no `style`, e `data-linhas` é o número de `[data-testid="edge"]`. Com tudo inteiro e `foto().pronta`, segue, tirando os dados sem valor e somando `["Equipe", contagem]` no fim; passados 60 s, é erro. A contagem soma os atributos do item 6 e escreve só os papéis que há: "1 supervisor · 13 workers · 2 juízes".
   - A cópia do grafo: `cloneNode(true)` do `.react-flow__viewport`, dentro de um `div.graph.react-flow.foto-grafo` com o mesmo `data-denso`, do tamanho das caixas (posição pelo `transform` de cada nó, medida por `offsetWidth` e `offsetHeight`) mais 16 px em volta para o brilho. O `transform` do clone é só o `translate` que põe a primeira caixa em 16, 16, sem o zoom da tela. Saem os atributos `data-destacado`, `data-destacada` e `data-gira`.
   - A folha, `div.foto`: `.foto-topo` com `.foto-acima`, `.foto-titulo` (`.foto-nome` e `.foto-etiqueta` com `data-cor` e "ícone texto"), `.foto-dados` (`.foto-dado` com `.foto-dado-nome` e `.foto-dado-valor`) e `.foto-legenda`; depois um `.foto-corpo` por painel (um `.foto-nota` por aviso e o grafo) e o `.foto-pe`. O fundo da folha é o que se vê atrás das caixas: a primeira cor de fundo, do grafo para fora.
   - A legenda: os `li` de `.legenda` do grafo, um por `data-kind`, cada um virando `.foto-ligacao`. O `svg` de cada um ganha `viewBox="0 0 32 8"` e a ponta da seta (`M25 0 32 4 25 8Z`, `fill: var(--muted)`), que as linhas do grafo têm e a legenda da tela não.
   - O pé: `t("Retrato de {quando} (UTC−3)")` com `dateTime(...)` até os minutos; se a situação não é `concluido`, `falhou` nem `sem-resultado`, mais ". " e `t("Situação e números daquele momento")`.
   - Os estilos: o `cssText` de cada regra de `document.styleSheets`. Folha de estilo de outra origem (extensão do navegador) lança erro em `cssRules`: pule-a. Nas `@font-face`, só as que estão carregadas em `document.fonts` (mesma família e `unicode-range`), com o arquivo buscado e posto no `src` como `data:`; as outras saem.
   - O SVG: a raiz leva a `className` do `<html>` e `data-theme` escrito (o do `<html>` ou, sem ele, o de `prefers-color-scheme`: dentro de uma imagem ele não segue a página), `width` e `height` já na escala, `viewBox="0 0 largura altura"`, `<style>` com `&` e `<` escapados e `<foreignObject>` com um `<body xmlns="http://www.w3.org/1999/xhtml">`. Vai para `img.src` como `data:image/svg+xml;charset=utf-8,` + `encodeURIComponent(limpa(svg))`, com `await img.decode()`. `toBlob` que devolve `null` é erro, e escala menor que 1 também.
   - Os metadados: `acima`, "Situação: …", cada "nome: valor", o pé e `location.href`, juntos por " | ". O bloco entra depois do byte 33 do PNG, onde termina sempre o primeiro bloco.
3. `src/components/BaixarImagem.tsx` (novo, `"use client"`, importa `./foto.css`): `BaixarImagem({ foto, de }: { foto: () => Foto; de?: string })`.
   - Um `<button type="button" className="baixar" data-testid="baixar-imagem" data-fase>` e, ao lado, um `<span role="status" className="sr-only">` com o aviso. Fases: `pronto`, `gerando`, `baixada` (volta sozinha em 2 s) e `falhou` (fica até tentar de novo).
   - Marca antes do texto, sempre `aria-hidden`: no `pronto`, o ícone (`svg.baixar-icone`, 16 × 16, com a moldura `M5 3H3.5a1 1 0 0 0-1 1v8.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H11` e a seta `.baixar-seta` `M8 1.5V9.5M5.25 6.75 8 9.5l2.75-2.75`); no `gerando`, `span.baixar-anel`; nos outros, "✓" e "✕".
   - Gerando: `aria-disabled` e `aria-busy`, nunca `disabled` (perderia o foco), e o clique não faz nada. Espere 50 ms antes de começar, para o texto aparecer. O aviso diz "Gerando a imagem", "Imagem baixada: {arquivo}" ou "Não foi possível gerar a imagem"; o erro vai para `console.error`.
   - `title` com "Baixa toda a arquitetura em PNG, com o tema desta tela". Com `de`, parado, o `aria-label` é "Baixar imagem deste grupo: {nome}".
   - `useIdioma()` no começo, para redesenhar na troca de língua, e uma `ref` com a `foto` de agora: a tela pode mudar enquanto se espera.
4. `src/components/foto.css` (novo):
   - `.baixar`: `inline-flex` no centro, vão de 6, `width: 152px` (`:lang(es)`, 168), `margin-left: auto`, peso 600, sem quebra, borda `var(--serie-custo)` e fundo `color-mix(in srgb, var(--serie-custo) 12%, var(--color-subtle))`; sob o mouse 22%, apertado 30%; foco com `outline` de 2 px `var(--serie-custo)` a 2 px. Falhou: borda `--erro` e marca `--erro-t`; baixada: marca `--ok-t`. Ícone com traço de 1.75 `currentColor`; a seta desce 2 px sob o mouse em 150 ms. Anel de 14 px, borda de 2, com a animação `giro` que já existe, 1 s linear. Com movimento reduzido, seta sem transição e anel parado.
   - `.foto-mesa`: `position: fixed`, no canto, `visibility: hidden`, sem cliques.
   - `.foto`: `width: max-content`, `padding: 48px`, letra 14/1.4 em `--color-body`, `tabular-nums`. Topo em grade com vão de 12, `width: 0; min-width: 100%` (o texto acompanha a largura do grafo sem alargar a folha), `padding-bottom: 20px`, filete `--color-border` e 32 px até o corpo. `.foto-acima` 13 `--color-muted`; `.foto-nome` 28/1.25 peso 600 `--color-ink`, quebra em qualquer lugar; `.foto-etiqueta` pílula de 4 × 12 com `--cor-borda` e `--cor-texto` sobre `--color-subtle`, encostada à direita do título; dados em linha, vãos de 12 e 40, nome 12 `--color-muted` e valor 16 peso 600 `--color-ink`; legenda 13 `--color-muted`, vão de 20, traço de 32 × 8. `.foto-corpo` com `min-width: 960px`; `.foto-nota` em `--color-muted`, também com `width: 0; min-width: 100%`. `.graph.foto-grafo`: `position: relative; display: block; height: auto; margin: 0 auto`, sem borda nem fundo, `overflow: visible`. `.foto-pe` 12 `--color-muted`, 32 px abaixo, com filete em cima.
5. `src/i18n/foto.json` (novo): cópia de `tests/fixtures/idioma/foto.json`. `src/lib/idioma.ts`: importa a tabela e a soma em `TEXTOS`.
6. `src/components/Graph.tsx`: a prop nova `foto?: Foto`.
   - No `div.graph`: `data-run`, `data-caixas` (o número de `flowNodes`, só com tudo medido: `medido(nodes, heights)`; senão, ausente), `data-linhas` (`flowEdges`) e quantos agentes de cada papel há em `tree.nodes`: `data-supervisores`, `data-agentes`, `data-workers` (worker, sub-worker e executor) e `data-juizes`.
   - `<BaixarImagem>` por último em `.graph-bar`, com `foto` ou, sem ela, a da execução: `known` passa a ser o próprio item da lista (`find` no lugar de `some`); acima, Factory, `["Tarefa {n}", { n: nome da tarefa }]` se `useCaminho()` a tem com `href`, e `["Execução"]`; título `known.label`; situação da caixa do supervisor (`estadoDaCaixa`, `ICONE_ESTADO`); dados Projeto, Início, Duração, Equivalente em API e Total de tokens, de `tree.total`, com as funções que o cabeçalho usa. `pronta` é `caminho !== null` ou `falhou`, do `useCaminho()`.
7. `src/app/tarefas/[numero]/page.tsx`: monta a `foto` de cada `Despacho` e a passa ao `Graph`.
   - Um grupo só: acima, Factory e `["Tarefa"]`; título, situação e dados da tarefa: Bot, Criada em (`datas(dia(...))`), Duração, Equivalente em API e Total de tokens, como a faixa os escreve; sem chamadas, só os dois primeiros.
   - Vários: acima, Factory, `["Tarefa {n}", { n: título }]` e `["grupo {n} de {total}", …]`; título, situação e dados do grupo: Bot, Início, Duração, Equivalente em API e Total de tokens; `de` é o título do grupo.
   - `notas`: o motivo da situação e o aviso de parado, os mesmos que a tela põe acima do grafo.
   - `compacto` passa a usar `localAtual()` no lugar de `"pt-BR"`.
8. As oito regras `[data-cor="…"]` e o comentário delas saem de `src/app/tarefas/[numero]/tarefa.css` e vão, iguais, para `src/app/globals.css`, logo antes de `*, *::before, *::after`: a imagem da página de Execuções também precisa delas.

## Armadilhas
- A política de segurança da página só aceita imagem própria ou `data:`. Com `blob:` no `img.src`, a imagem não carrega.
- O `globals.css` tem `* { animation: none; transition: none }`: a animação precisa estar na regra da própria classe.
- `t` na página da tarefa é a tarefa, não a função de tradução: por isso os rótulos vão como chave até `foto.ts`.
- Não mexa nos testes, no layout do grafo nem no `middleware.ts`, e não instale nada.

## Context
Os testes já estão no repositório. Novos: `tests/unit/foto.spec.ts` (FO-1 a FO-5), `tests/e2e/imagem-arquitetura.spec.ts` (IA-1 a IA-11), com o apoio `tests/e2e/imagem.ts`, e `tests/fixtures/idioma/foto.json` e `foto.arquivos`.

## Goal
O dono olha uma arquitetura, clica uma vez e tem o arquivo pronto para guardar ou mandar: tudo o que estava na tela, inteiro, legível de perto e dizendo sozinho de qual tarefa é e de quando.

## Mensagens esperadas na base (medidas em 23/12)
- **eval_1**: `tsc` para em `tests/unit/foto.spec.ts` com `TS2307: Cannot find module '../../src/components/foto'` e `'../../src/lib/foto'`. No vitest, 2 falham e 10 passam: `foto.json: Baixar imagem: expected undefined to deeply equal [ Array(2) ]` e `ENOENT: no such file or directory, open '…/src/components/BaixarImagem.tsx'`; `foto.spec.ts` nem carrega.
- **eval_2**: os 14 testes de `imagem-arquitetura.spec.ts` falham por um motivo só, o botão que não existe: `waiting for getByTestId('baixar-imagem')`. IA-1 e IA-11 param em `toHaveText`, IA-5 e IA-6 em `toHaveCount` com `Received: 0`, e os outros em `locator.click` ou `locator.focus` com `Timeout 10000ms exceeded`. `cabecalho-compacto` e `tarefa-pagina` já passam e têm de continuar passando.

## Rótulos
- texto novo: "Baixar imagem", "Gerando…", "Baixada" e "Tentar de novo" na barra de cada arquitetura

## Bordas
- entrada: título com `<`, `&`, caractere de controle e meio emoji; tamanho no limite do canvas (tests/unit/foto.spec.ts, eval_1, e tests/e2e/imagem-arquitetura.spec.ts, eval_2)
- legado: nenhuma tela perde botão nem muda de altura; as cores de situação da tarefa continuam iguais (tests/e2e/cabecalho-compacto.spec.ts e tests/e2e/tarefa-pagina.spec.ts, eval_2)
- colisao: apertar de novo durante a geração; uma tarefa com três supervisores, cada um com o seu botão (tests/e2e/imagem-arquitetura.spec.ts, eval_2)
- tempo: a hora do retrato no pé, no nome do arquivo e dentro dele, no horário de São Paulo (tests/unit/foto.spec.ts, eval_1, e tests/e2e/imagem-arquitetura.spec.ts, eval_2)
- falha: o navegador não gera o arquivo; estilo de outra origem na página (tests/e2e/imagem-arquitetura.spec.ts, eval_2)
- real: as janelas do dono, 1248 × 790 e 984 × 662, nos dois temas, com 14 workers em que só parte cabe na tela (tests/e2e/imagem-arquitetura.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: typecheck, as contas da imagem e as traduções
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/foto.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: o botão e a imagem de verdade, no navegador, e as duas telas em que ele entrou
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/imagem-arquitetura.spec.ts tests/e2e/cabecalho-compacto.spec.ts tests/e2e/tarefa-pagina.spec.ts; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "escala, nome do arquivo, metadados gravados e traduções (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-5, B-8]
    terminal: true
    expected_duration_sec: 40
  - id: eval_2
    description: "o botão, a imagem inteira comparada com a tela, tema e cores no arquivo, metadados, etapas, falha e línguas (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 360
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
- supervisor: Vitória | agentspec:architect:genai-architect
- worker: Otto | especialista-telas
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
