---
id: T-20261222-spec-na-tela
title: "A aba Spec mostra a spec inteira, com as abas na linha do título, citações que abrem e endereço por requisito"
titulo: "Spec na tela"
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
  - tests/e2e/spec-na-tela.spec.ts
  - tests/e2e/tarefa-pagina.spec.ts
  - tests/e2e/tarefa-cabe.spec.ts
  - tests/fixtures/idioma/spec.json
  - tests/fixtures/idioma/spec.arquivos
  - src/app/tarefas/[numero]/page.tsx
  - src/app/tarefas/[numero]/tarefa.css
  - src/i18n/spec.json
creates_paths:
  - src/components/Spec.tsx
  - src/components/spec.css
source_note: "SPEC_F64 folha spec-na-tela"
created: 2026-12-24T07:00:00Z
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
evidence_refs: []

tests:
  paths:
    - tests/e2e/spec-na-tela.spec.ts
    - tests/e2e/tarefa-pagina.spec.ts
    - tests/e2e/tarefa-cabe.spec.ts
    - tests/fixtures/idioma/spec.json
    - tests/fixtures/idioma/spec.arquivos
signed_off: true
signed_off_by: supervisor:Teresa
signed_off_at: 2026-12-24T07:46:26Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6754c8f3c30320d6875e188e733076697eaf520ed4262e7f1cb34c70b2b372aa
accepted_by: leochalhoub
accepted_at: 2026-12-24T08:17:04Z
accepted_tier: 1
accepted_attempt_id: 86ce91ce-49d0-4005-bf7f-bccc51bed95d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6754c8f3c30320d6875e188e733076697eaf520ed4262e7f1cb34c70b2b372aa
acceptance_record_digest: sha256:d2452b1eb606b306a45bf0395a7174ce7d197ad9d0d32375b3d283295f80f17a
---
Papel: worker Rui | especialista-telas; leia a definição dela e atue como tal.

# A aba Spec mostra a spec inteira

## Pedido do dono
"Eu quero poder acessar a spec já nestes casos nesta tela, estruturado, formal, com citações, e mesmo depois de concluída. adicione isso a spec" (23/12, 22h57).

## Behavior
- **B-1** — A aba Spec mostra a spec inteira em qualquer situação da tarefa: a ficha, as seções numeradas na ordem, os requisitos com o grupo, e o anexo recolhido no fim. Com spec, o Resumo não se repete [pedido: "mesmo depois de concluída"]
- **B-2** — Tarefa planejada abre na aba Spec; as outras abrem na Arquitetura, com a Spec a um clique. Planejada sem SUPERVISOR tem a Arquitetura desligada (`aria-disabled="true"`, `title` do anexo H; clique e setas não a escolhem), e a aba Spec mostra no alto a caixa tracejada `tarefa-espera` só com a situação ("Na fila desde ..."). A aba padrão acompanha a tarefa enquanto a pessoa não escolheu (clique, teclado ou endereço) e não há spec à vista; com spec à vista, a aba não troca sozinha [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-3** — `?aba=spec` e `?aba=arquitetura` abrem na aba; `?spec=R-n` abre a Spec no requisito, rolado até ele e com a primeira citação aberta (valor fora de `^R-\d+$` ou que não existe: Spec no alto, sem erro). `?aba=` desconhecido abre como sem parâmetro. O endereço vence a aba padrão. Trocar de aba atualiza o endereço para `?aba=spec` ou `?aba=arquitetura` (sem `spec`) com `history.replaceState`, sem criar página nova no botão Voltar. O número de cada requisito é um link `?spec=R-n`. Atenção: nada disso existe na base (o anexo D errou: a aba é só um `useState` em `page.tsx`) [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-4** — Cada citação é um botão com forma e palavra próprias: "Dono · P1" (cheio), "Nossa decisão · D1" (contorno, fundo transparente), "Fonte · F1" (cinza). Clique, Enter ou Espaço abre ou fecha, embaixo dos selos do requisito, o painel com o texto da origem e o dia, hora e lugar (`cabeca`); a decisão acrescenta "Pode mudar quando você quiser.". Vários podem ficar abertos. Esc fecha o painel com foco (no selo ou dentro dele) e devolve o foco ao selo. Abaixo de 560 px o selo mostra ícone, letra e número, e o nome acessível continua inteiro [pedido: "com citações"]
- **B-5** — O texto da spec sai só como texto do React: `<script>`, `javascript:` num link e 200 mil letras aparecem como foram escritos, nada executa, nenhum link nasce do texto (nem `http`, de propósito) e a página não rola de lado [pedido: "Eu quero poder acessar a spec já nestes casos nesta tela"]
- **B-6** — Documento formal: coluna de 720 px; a partir de 1100 px, índice de 200 px à esquerda, grudado no alto, sem destacar a seção atual; abaixo, o índice é um `details` "Seções (n)" com alvos de 44 px, que fecha ao escolher. Ficha em 4, 2 e 1 colunas a 1248, 984 e 390. Sem animação [pedido: "estruturado, formal"]
- **B-7** — "prova A-n" leva ao critério; cada item de Pedido, Decisões e Referências que um requisito cita mostra "Citada por R-n", com link; linhas `|` viram tabela (sem a linha `---`), com rolagem própria só se passar da largura [pedido: "estruturado, formal, com citações"]
- **B-8** — Sem spec (`nenhuma` ou 404): "Esta tarefa ainda não tem spec.", o resumo, e o círculo tracejado no rótulo (`data-falta="true"`, e só neste caso). Só partes: a frase das duas linhas, uma linha por parte (`spec-parte`) com título, quem assinou e o dia, ou "sem assinatura" sem data; abrir leva ao texto dela, com "Parte n de total" e "Voltar às partes". `livre`: "Spec anterior ao formato de 23/12/2026." e o texto. Outro erro (503, rede): "Não consegui ler a spec." e o resumo; a arquitetura segue [pedido: "já nestes casos nesta tela"]
- **B-9** — A spec tem busca própria: ao abrir a página, ao escolher uma versão e quando a aba do navegador volta à frente (`visibilitychange`), sem trocar o que se lê por "carregando" nem mexer na rolagem. Com mais de uma versão, a seção Versões tem um botão para cada, rotulado pela data de `versoes[].data` e não pelo número do arquivo ("Versão de 24/12/2026 03:44", São Paulo, data no formato do idioma, sem segundos: `dateTime` de `components/format`), que busca `?versao=n`; a ficha mostra o número dela (`ficha.versao`), que pode ser outro [pedido: "mesmo depois de concluída"]
- **B-10** — Os rótulos novos saem nos três idiomas pela tabela de `src/i18n/spec.json`, igual ao gabarito `tests/fixtures/idioma/spec.json`; o texto da spec aparece como foi escrito; o contraste passa nos dois temas [pedido: "estruturado, formal"]
- **B-11** — As abas sobem para a linha do título: `div.tarefa-trilho` é o último filho de `.tarefa-topo`, depois da situação, sempre (com e sem painel e SUPERVISOR). De 900 px em diante têm 32 px, a linha do título continua com 28 e a caixa da arquitetura começa em y = 169 a 1272 × 649. Título longo quebra em 2 linhas, sem reticências. A 984 × 662 sem painel a página não rola. Abaixo de 900 px o trilho ocupa a linha toda, com 44 px, metade para cada aba, qualquer que seja a escolhida. Substitui a decisão 23 ("na linha dos números") [pedido: "nesta tela"]
- **B-12** — Na tarefa sem spec (e quando não dá para lê-la), o resumo usa a mesma coluna de 720 px do documento, dentro de `spec-doc` [pedido: "nesta tela"]

## Onde mexer (arquivo e função)
- novo: `src/components/Spec.tsx` e `spec.css` (só tokens `var(--...)`): a busca (`GET /api/tarefas/<n>/spec`, `?versao=n`; a página precisa do `tipo` para o rótulo e a aba padrão) e o documento. Tipos: `Resposta` de `@/server/spec` (só `import type`), `Item` e `Secao` de `@/lib/spec`, blocos de `@/lib/tarefa`. Nomes de seção por `traduz`.
- `src/app/tarefas/[numero]/page.tsx` e `tarefa.css`: o conteúdo do painel da aba Spec, o rótulo (`data-falta`), a aba Arquitetura desligada, a aba padrão e o endereço. O trilho já aparece na tarefa sem SUPERVISOR.
- CSS das abas (B-11), em `tarefa.css`: `.tarefa-topo .tarefa-trilho { margin: -2px 0 }`; dentro de `@media (max-width: 899px)`, `.tarefa-topo .tarefa-trilho { margin: 0; order: 4; flex: 1 0 100% }` e `.tarefa-topo .tarefa-trilho [role="tab"] { flex: 1 1 0; justify-content: center }`. Sem o -2 px a linha do título vira 32, a caixa desce 4 px, a legenda de 520 px sai por 1 px e o CB-3 pode reprovar. Atualize os comentários "trilho na linha dos números" de `page.tsx` e `tarefa.css`.
- `src/i18n/spec.json`: acrescentar as chaves do gabarito ("Fonte" e "Pontos" já existem em outra tabela: não repetir).
- Ganchos que os testes leem: `spec-doc` (a coluna de 720; envolve também partes, livre, sem spec e erro), `spec-ficha` (grid com as colunas), `spec-indice` (o `nav` ou o invólucro do `details`, fora de `spec-doc`), `spec-secao` (um por seção, com um título), `spec-requisito` com `id="R-n"`, `id="A-n"` no critério, `spec-citacao` (só existe aberto), `spec-parte` (botão). Os já existentes `tarefa-resumo`, `tarefa-espera` e `tarefa-trilho` continuam.

## Escopo na página (outra folha em paralelo)
`um-supervisor-por-vez` mexe nos MESMOS três arquivos, no painel da Arquitetura. Esta folha mexe SÓ no conteúdo do painel da aba Spec, no trilho (lugar, rótulo e estado das abas, `.tarefa-topo`) e na tarefa sem SUPERVISOR. Não toque em `Despacho`, na ordem dos grupos, em "Expandir tudo"/"Recolher tudo", em `Graph`, na foto nem no painel do agente. Quem entrar depois junta os dois.

## Bordas
- entrada: bot de 32 letras e título de 70, 60 requisitos, quatro citações num requisito, palavras de 200 mil letras, título de 130 letras numa antiga, `?spec=` inválido (tests/e2e/spec-na-tela.spec.ts, SN-3, SN-4, SN-6, SN-10; tests/e2e/tarefa-cabe.spec.ts, CB-5b, CB-5c)
- legado: spec anterior ao formato, só as specs das partes, parte sem assinatura, tarefa só com resumo (tests/e2e/spec-na-tela.spec.ts, SN-1, SN-9, SN-10)
- colisao: o SUPERVISOR que chega ao vivo não tira a pessoa da spec; o supervisor novo na tarefa sem spec aparece como hoje (tests/e2e/spec-na-tela.spec.ts, SN-13)
- tempo: versão nova com a página aberta aparece quando a aba volta à frente, sem perder o lugar (tests/e2e/spec-na-tela.spec.ts, SN-12)
- falha: rota em 503 não derruba a arquitetura e a aba mostra o resumo (tests/e2e/spec-na-tela.spec.ts, SN-11)
- real: servidor compilado lendo `FACTORY_SPECS_DIR`, sem resposta trocada para a spec (tests/e2e/spec-na-tela.spec.ts, SN-16)

## Context
- A rota e os tipos vêm da folha `spec-lida` (já na árvore): `src/lib/spec.ts`, `src/server/spec.ts`. Não mudar. `blocos()` não conhece tabela: a tabela é montada na tela, das linhas do parágrafo (anexo E.3).
- Anexo D: a direção do Designer (resposta 2, parte B) vale, com as decisões 10 (sem marca de cumprido no critério), 11 (anexo recolhido no fim; tabela como tabela), 12 (índice sem destacar a atual) e 29. A decisão 23 (trilho na linha dos números) foi trocada pelo coordenador em 24/12: o trilho vai na linha do título (B-11).
- Fora: "Estado da spec" na ficha (a rota não traz o dado), a aba Agile (R-12), o quadro (R-13), scrollspy, copiar link, imprimir, busca, comparar versões.
- Testes antigos ajustados: TP-3 (planejada abre na Spec; o resumo sai da caixa tracejada; a frase vira o `title` da aba desligada), CB-1 (topo da caixa em 169, medido na base em 24/12), CB-7 (duas abas da mesma largura) e os novos CB-5b (painel aberto, bot de 32 letras, título de 70) e CB-5c (984 × 662). TP-4, TP-5, TP-6 e CB-6 seguem sem mudança (TP-5 depende da regra da aba padrão de B-2; TP-6 continua dentro dos limites porque o trilho sai da linha dos números para a do título). TP-5 é da outra folha: não editar.
- Os testes usam um `FACTORY_SPECS_DIR` vazio: sem ele o servidor leria o registro da máquina.
- Repositório público: toda spec de teste é inventada; nenhuma spec real, nome de projeto, caminho pessoal ou conversa.

## Goal
Num clique, ou pelo link, o dono lê a spec da tarefa como documento, abre de onde veio cada requisito e não perde o lugar.

## Mensagens esperadas na base
- eval_1 falha em `test -f src/components/Spec.tsx`; sem ele, ID-1 falha nas chaves que faltam em `spec.json` e ID-4 no arquivo que não existe (visto em 24/12). `npm run typecheck` passa na base.
- eval_2 falha em SN-1 a SN-16 (não há `spec-doc`, `?aba=` nem aba desligada) e em TP-3, CB-5b, CB-5c (trilho na linha dos números) e CB-7 (larguras das abas). TP-1, TP-4, TP-5, TP-6, TP-8 e o resto de `tarefa-cabe` (com o topo 169 do CB-1) passam na base.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f src/components/Spec.tsx && npm run typecheck && npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/spec-lida.spec.ts
}
# eval_2: a tela, com o registro de specs vazio (cada arquivo sozinho, com o lock)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && FACTORY_SPECS_DIR="$(mktemp -d)" && export FACTORY_SPECS_DIR && { npm run build > /tmp/e-build.txt 2>&1 || { tail -40 /tmp/e-build.txt; git checkout -q -- next-env.d.ts; false; }; } && git checkout -q -- next-env.d.ts && test -f tests/e2e/spec-na-tela.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/spec-na-tela.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-pagina.spec.ts -g "TP-(1|3|4|5|6|8):" && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tarefa-cabe.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, tabela de textos nos três idiomas, src sem HTML cru e o leitor da spec"
    runnable: bash
    check_type: deterministic
    verifies: [B-5, B-10]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "a aba Spec na tela compilada: situações, endereço, citações por teclado, texto hostil, 1248, 984 e 390, partes, livre, falha e versões; e as guardas da página"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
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
- supervisor: Teresa | agentspec:architect:genai-architect
- worker: Rui | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- `dangerouslySetInnerHTML`, biblioteca de Markdown ou link montado com texto da spec
- marcar critério como cumprido; inventar data, autor ou "estado" que a rota não traz
- mudar `blocos()` ou `lerSpec`; mexer no painel da Arquitetura
- cor fixa em `.tsx`; texto novo sem chave em `src/i18n`

## Do-Not-Touch
- `src/lib/spec.ts`, `src/server/spec.ts`, `src/app/api/tarefas/[n]/spec/route.ts`, `src/lib/tarefa.ts`
- `src/components/Graph.tsx`, `src/components/Detail.tsx`, `src/components/TextoDoItem.tsx`, `src/app/globals.css`, `src/lib/idioma.ts`
- `tests/e2e/app.ts`, `tests/e2e/imagem.ts`, `tests/unit/spec-fixture.ts`

## Open Questions
- Se o `.shell` ou o `tarefa-centro` impedirem o índice grudado, o ajuste é em `tarefa.css`; `globals.css` fica como está.
