---
id: T-20261222-pessoas-e-subtarefas-tela-d
title: "Visão Pessoas na aba Agile e subtarefas na gaveta da história"
titulo: "Mostrar as pessoas e as subtarefas das histórias"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-pessoas-e-subtarefas-dados]
supersedes: (none)

touches_paths:
  - tests/e2e/pessoas-tela.spec.ts
  - tests/e2e/agile-tempo.spec.ts
  - tests/unit/pessoas-tela.spec.ts
  - tests/fixtures/idioma/pessoas.arquivos
  - tests/fixtures/idioma/pessoas.json
  - src/components/Agile.tsx
  - src/components/ComoTrabalhamos.tsx
  - src/components/agile.css
  - src/lib/idioma.ts
  - README.md
  - README.pt-BR.md
  - README.es.md
  - CLAUDE.md
creates_paths:
  - src/components/Pessoas.tsx
  - src/components/Subtarefas.tsx
  - src/components/pessoas.css
  - src/i18n/pessoas.json
source_note: "SPEC_335 (tarefa 335), folha 2 de 3: R-1, R-3, R-4, R-7 e A-5; amostra aprovada pelo Designer (9,1)"
created: 2026-12-26T06:30:00Z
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
signed_off: true
signed_off_by: dono:item-335:e4809
signed_off_at: 2026-12-26T09:04:39Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T09:24:01Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/pessoas-tela.spec.ts
    - tests/e2e/agile-tempo.spec.ts
    - tests/unit/pessoas-tela.spec.ts
    - tests/fixtures/idioma/pessoas.arquivos
    - tests/fixtures/idioma/pessoas.json
signed_off_sig: hmac-sha256-v3:705d1b9b:7fba3ad2481efac020f4c6165d0b24a693aa03ddd86a5cca92dff712d5417af0
accepted_tier: 1
accepted_attempt_id: 57b27b14-225b-492b-82b8-3a3abfa1e2ce
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7fba3ad2481efac020f4c6165d0b24a693aa03ddd86a5cca92dff712d5417af0
acceptance_record_digest: sha256:a07876526042152303e746db0bc1cddf1115fa144702a06734e47a1ad76037cb
---

# Visão Pessoas na aba Agile e subtarefas na gaveta da história

## Pedido do dono
"Adicionar stakeholders [...], atribuir tarefas e subtarefas com prazo e story points e, se quiser, convidá-los para reuniões."
"Histórias podem ter sub-histórias."
"Professor, implemente a Revisão 1"

Requisitos da SPEC_335 v2 (dado pessoal: a spec precisa do ok do dono antes da assinatura):
- R-1. Você DEVE poder cadastrar, mudar e apagar uma pessoa. O contato NÃO DEVE ser obrigatório.
- R-2. Os dados das pessoas DEVEM ficar só no seu computador, fora do repositório, e NÃO DEVEM aparecer em log, foto publicada, PDF nem pedido a agente.
- R-3. Apagar uma pessoa DEVE pedir confirmação, dizer quais subtarefas ficam sem ninguém e tirar o nome e o contato dela do arquivo.
- R-4. Uma história DEVE aceitar subtarefas com nome, prazo, pontos, situação e pessoa.
- R-5. Os pontos das subtarefas NÃO DEVEM somar de novo no épico: quem conta é a história.
- R-7. Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px.

## Desenho
A amostra aprovada é o desenho: `~/.local/state/obs-f335/amostra/index.html` (fotos em `amostra/fotos/`; só as telas `pessoas-*` e `sub-*`; as `ritual-*` são da folha do convite). Onde a amostra e este contrato divergem, vale o contrato:
- a situação da subtarefa tem só três opções (`planejada`, `andamento`, `concluida`), como a API;
- o campo de data se chama "Prazo final" (a chave "Prazo" já existe e em inglês é "Schedule");
- os textos que já têm tradução no projeto ficam com ela (por exemplo "Papel" é "Rol" em espanhol).

## Behavior
- **B-1** — GIVEN a aba Agile WHEN se escolhe a visão "Pessoas" (`?visao=pessoas`, oitava, depois de Agenda) THEN há o título "Pessoas", "Fica só neste computador" e a lista (`ul` com `aria-label` "Pessoas": iniciais, nome, papel, contato ou "sem contato", "nenhuma subtarefa"/"1 subtarefa"/"{n} subtarefas", "Editar" e "Apagar" com nome acessível "Editar {nome}" e "Apagar {nome}"); vazia, o texto da amostra. Há um só botão "Adicionar pessoa" por vez. "Nova pessoa"/"Editar pessoa" é um diálogo lateral com "Nome", "Papel" e "Contato (opcional)", foco no primeiro campo; nome ou papel vazio marca o campo (`aria-invalid`), mostra o erro e não grava; textos vão sem espaço nas pontas e contato vazio vai `null`; ao fechar, o foco volta a quem abriu [pedido: "Você DEVE poder cadastrar, mudar e apagar uma pessoa. O contato NÃO DEVE ser obrigatório."]
- **B-2** — Nome, papel e contato só trafegam no corpo do POST e nas respostas de `/api/agile/pessoas`: nada em URL, console, `localStorage`/`sessionStorage`, cookie, `ver=` ou log; o campo contato leva `autocomplete="off"` [pedido: "NÃO DEVEM aparecer em log, foto publicada, PDF nem pedido a agente."]
- **B-3** — "Apagar {nome}" pede `{acao:"apagar", id}` sem `confirmar` e abre um `alertdialog` "Apagar {nome}?" com as subtarefas da resposta 409 (nome e, embaixo, chave e título da história), ou "Nenhuma subtarefa fica sem pessoa."; o foco abre em "Cancelar"; o botão que apaga diz "Apagar e deixar {n} sem pessoa" ou "Apagar pessoa" e só ele envia `confirmar:true` [pedido: "Apagar uma pessoa DEVE pedir confirmação, dizer quais subtarefas ficam sem ninguém e tirar o nome e o contato dela do arquivo."]
- **B-4** — A gaveta da história tem, depois da descrição, a região "Subtarefas": "{n} subtarefas · {k} concluídas" e uma linha por subtarefa (sinal, nome que quebra sem reticências, lápis "Editar subtarefa {nome}", e na mesma linha de dados: situação, data ou "sem prazo", pontos ou "sem pontos", primeiro nome com iniciais ou "sem pessoa"). Prazo antes de hoje (dia de São Paulo) em subtarefa não concluída diz "Venceu dd/mm" (com o ano, se for outro) com ícone, na cor `var(--espera-t)`. Sem nenhuma: "Esta história ainda não tem subtarefas." [pedido: "Uma história DEVE aceitar subtarefas com nome, prazo, pontos, situação e pessoa."]
- **B-5** — Acima da lista: "Subtarefas: {s} ({k} sem pontos)." (ou sem o parêntese; se nenhuma tem pontos, a linha não aparece: nunca "0 pontos") e "Quem conta é a história: {h}." com os pontos da história ou "sem pontos". Nada muda nos pontos da história, do épico ou da sprint [pedido: "Os pontos das subtarefas NÃO DEVEM somar de novo no épico: quem conta é a história."]
- **B-6** — "Adicionar subtarefa" e o lápis abrem o formulário na própria região ("Nome", "Prazo final" `type=date`, "Pontos", "Situação", "Pessoa"; "Adicionar" ou "Salvar", e "Cancelar"). Pontos oferece "sem pontos" e os valores da escala da subtarefa, senão a da história, senão `fib`; `pontos` e `escala` vão juntos ou `null` os dois. Criar envia `{acao:"criar", historia, ...}`; mudar envia as oito chaves. Nome vazio mostra "Escreva o nome da subtarefa." e não grava. Depois de salvar ou cancelar, o foco volta ao lápis (ou a "Adicionar subtarefa") [pedido: "atribuir tarefas e subtarefas com prazo e story points"]
- **B-7** — O que não se lê aparece como falta: falha ao ler subtarefas ou pessoas na visão Pessoas diz "Não foi possível carregar os dados." com "Tentar de novo" (nunca lista vazia); na gaveta, sem as pessoas, quem está atribuído aparece como "sem dado", nunca "sem pessoa". POST que falha diz "Não foi possível gravar. A tela foi atualizada.", mantém o formulário com o que foi escrito e relê [pedido: "Uma história DEVE aceitar subtarefas com nome, prazo, pontos, situação e pessoa."]
- **B-8** — Visão, diálogos e gaveta funcionam em pt, es e en, claro e escuro, a 1272 × 649, 984 e 390, sem rolar para o lado, com alvos de 44 px abaixo de 1200; a 390 o "Editar" do lápis fica só para o leitor de tela. Os três README citam a visão; o CLAUDE.md passa a dizer oito visões e lista os dois componentes onde couber [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."]
- **B-9** — A 390 × 844, com a gaveta do ritual aberta, a Agenda não rola para o lado (ED-7) [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."]
- **B-10** — Com oito visões, a 1272 os botões seguem numa linha só e abaixo de 700 px a lista do aparelho as traz na mesma ordem (LT-6) [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."]

## Onde mexer (arquivo e função)
- novo `src/components/Pessoas.tsx`: a visão; recebe o cabeçalho e a árvore (`data` de `/api/agile`, para chave e título da história). Lê com `useBusca` (`/api/agile/pessoas` e `/api/agile/subtarefas`) e relê depois de cada POST.
- novo `src/components/Subtarefas.tsx`: a região da gaveta; recebe o número da história, os pontos e a escala dela.
- novo `src/components/pessoas.css`: os dois; só tokens (`var(--...)`).
- `src/components/Agile.tsx`: `Agile()` trata `visao=pessoas` como as outras (`h1` de leitor "Agile", `AoVivo`, `VisoesDaAgile`); em `HistoriaNaGaveta`, o `corpo` ganha `<Subtarefas key={ver} .../>` depois da seção de descrição. Conserto pedido: hoje o toque no fundo deixa o foco no `body` (Esc devolve à história). No `onPointerDown` do `dialog` da gaveta, um `ev.preventDefault()` faz o foco voltar.
- `src/components/ComoTrabalhamos.tsx`: só a linha `["pessoas", "Pessoas"]` no fim de `VISOES`.
- novo `src/i18n/pessoas.json` e o `import` dele em `src/lib/idioma.ts`: exatamente as chaves de `tests/fixtures/idioma/pessoas.json`. As demais ("Nome", "Papel", "Pessoa", "Apagar", "Salvar", "Cancelar", "Pontos", "Situação", "sem pontos", "{n} pontos" etc.) já existem: não repetir.
- `src/components/agile.css` (ED-7 e PT-5, sobra de 3 px a 390): a causa é a grade da barra de cima, na linha `grid-template-columns: 1fr auto` (perto da linha 160): o `1fr` não encolhe abaixo do seletor de visão. Troque só essa linha por `grid-template-columns: minmax(0, 1fr) auto`. Nenhuma outra regra de sobra: não mexa na pílula "Ao vivo" (`.ao-pilula`, `.ao-vivo`), que fica em uma linha de 32 px; se o código já trouxer regras para ela na `.agile-cab`, tire.
- `README.md`, `README.pt-BR.md`, `README.es.md`: a frase das visões (perto da linha 278) e o que Pessoas e Subtarefas fazem.

## Context
- Não mexer em `src/server`, `src/app/api`, `RitualGaveta.tsx`, `AgendaDaSprint.tsx`, `src/lib/convite.ts` nem `src/i18n/agile.json`: a folha `convite-em-arquivo` corre em paralelo.
- A página do épico (`PaginaDoEpico`) não usa a gaveta da história: fica como está.
- Fora: apagar subtarefa, reordenar, convidados por contato.
- A-5 (nota do Designer): `FOTOS=<pasta fora do repositório>` antes do playwright guarda as fotos do PT-5. A nota é dada depois, não pelo eval.
- O worker não mexe em `tests/`: os testes (inclusive a mudança no LT-6 e as listas de `tests/fixtures/idioma`) já estão escritos.
- Repositório público: só gente inventada; nunca ler a pasta real da aba.

## Vermelho na base
- `tests/e2e/pessoas-tela.spec.ts` (PT-1 a PT-5): não há o botão "Pessoas" nem a região "Subtarefas".
- `tests/e2e/agile-tempo.spec.ts` LT-6: a última visão é "Agenda", e o teste agora espera "Pessoas".
- `tests/e2e/agenda-edicao.spec.ts` ED-7: já falha antes desta folha ("390 × 844 com a gaveta aberta rola para o lado", 3 px).
- `tests/unit/pessoas-tela.spec.ts`: os componentes não existem e os README não citam a visão.
- `tests/unit/idioma.spec.ts` e `idioma-cobertura.spec.ts`: a lista `pessoas.arquivos` aponta arquivos que ainda não existem.
- Outros vermelhos da base (casos que dependem de a árvore abrir em "Semana", desde a PR 515) não são desta folha e ficaram fora do eval_2.

## Ciclo anterior

- causa: a pílula Ao vivo não quebra a linha e sobra 3 px a 390
- correcao: regra CSS da pílula escrita no contrato
- skill: skills/factory-licoes

## Goal
A pessoa cadastra quem faz o trabalho e divide uma história em subtarefas pela tela, como na amostra, sem levar dado de pessoa a outro lugar.

## Bordas
- entrada: nome e papel vazios ou com espaço nas pontas, contato vazio, subtarefa sem nome, nome de 100 letras (tests/e2e/pessoas-tela.spec.ts, PT-1 e PT-3)
- legado: sem `pessoas.json` nem `subtarefas.jsonl` a visão mostra o estado vazio (tests/e2e/pessoas-tela.spec.ts, PT-1)
- colisao: apagar quem tem subtarefas e quem não tem; cancelar não apaga (tests/e2e/pessoas-tela.spec.ts, PT-2)
- tempo: vencida, futura, sem prazo e concluída com data passada (tests/e2e/pessoas-tela.spec.ts, PT-3)
- falha: leitura 500 de subtarefas e de pessoas, gravação 500 (tests/e2e/pessoas-tela.spec.ts, PT-4)
- real: n/a — sem serviço externo; a pasta real nunca é lida nos testes

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && test -f tests/unit/pessoas-tela.spec.ts && timeout 110 npx vitest run tests/unit/pessoas-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/docs.spec.ts tests/unit/static.spec.ts tests/unit/adapter.spec.ts tests/unit/como-no-padrao.spec.ts --maxWorkers=2 --testTimeout=20000 2>&1 | tail -40 && timeout 100 npm run typecheck 2>&1 | tail -30
}

# eval_2: 24 casos de tela. PT-1 a PT-5 (novos); HG-1 a HG-12 (a gaveta que ganha a região); AQ-1, AQ-13, RL-1, LT-6,
# CN-2 e CT-1 (citam a escolha de visões); ED-7 (o conserto do R-7). Build fora da trava.
# Passa de 5 min: na base mediu 6,4 min de playwright com a máquina dividida (17 passam, 7 falham, 2 workers), quase tudo
# dos 12 casos da gaveta, que é o componente que esta folha muda; cortar um deles deixaria a gaveta sem prova.
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && test -f tests/e2e/pessoas-tela.spec.ts && timeout 300 npm run build 2>&1 | tail -15 && flock /tmp/agent-observatory-e2e.lock timeout 1200 npx playwright test tests/e2e/pessoas-tela.spec.ts tests/e2e/historia-na-gaveta.spec.ts tests/e2e/agenda-edicao.spec.ts tests/e2e/agile-quadro.spec.ts tests/e2e/agile-relatorios.spec.ts tests/e2e/agile-tempo.spec.ts tests/e2e/como-no-padrao.spec.ts tests/e2e/como-trabalhamos.spec.ts -g '(PT-[1-5]|HG-[0-9]+|ED-7|AQ-1|AQ-13|RL-1|LT-6|CN-2|CT-1) ' --workers=2 --reporter=line 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tabelas de texto, cobertura de idioma, documentos, varreduras e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-8]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "24 casos de tela: visão Pessoas, subtarefas na gaveta, oito visões e ED-7 (passa de 5 min pelos 12 casos da gaveta)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 1200
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter os arquivos da folha. O que foi cadastrado continua na pasta da aba: apagar dado só com o ok do dono.

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Jonas | especialista-jira
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar teste para passar (estão em `touches_paths` só porque são commitados com a folha)
- pôr nome, papel ou contato em URL, `console`, armazenamento do navegador, foto do README ou `data-*`
- guardar o nome da pessoa junto da subtarefa: a tela junta pelo número
- somar subtarefa em pontos de história, épico ou sprint
- cor fixa em `.tsx`; `dangerouslySetInnerHTML`
- mostrar "sem pessoa" ou "0" quando o dado não chegou

## Do-Not-Touch
- `src/server/`
- `src/app/api/`
- `src/components/RitualGaveta.tsx`
- `src/components/AgendaDaSprint.tsx`
- `src/i18n/agile.json`

## Open Questions
- Se os oito botões não couberem numa linha a 1272 (LT-6), o ajuste vai em `pessoas.css`.
