---
id: T-20261222-agile-novo-epico-d
title: "Novo épico: o diálogo e a linha na árvore"
titulo: "Diálogo Novo épico (folha 2)"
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
  - src/lib/idioma.ts
  - src/components/Agile.tsx
creates_paths:
  - src/components/NovoEpico.tsx
  - src/components/muda.css
  - src/i18n/agile-muda.json
source_note: "F18a agile-novo-epico"
created: 2026-12-24T20:24:48Z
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
accepted_at: 2026-12-24T21:52:24Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Glória
signed_off_at: 2026-12-24T21:18:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6495ff8523e5ee26de40f731de4824dead2caf84acd244a80b728ba284a8c4e8
accepted_tier: 1
accepted_attempt_id: 5adecc0f-e6ca-499b-9995-e1f30effef1e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6495ff8523e5ee26de40f731de4824dead2caf84acd244a80b728ba284a8c4e8
acceptance_record_digest: sha256:3f7172621e366969649f1f1d8b36e503778204d5e2b6c7d16b6125c4d71e0c1d
---
Papel: worker Breno | especialista-telas.

# Novo épico: o diálogo e a linha na árvore (folha 2 da tarefa 281)

## Pedido do dono
"dá para criar um épico ali e na árvore" (24/12, brief da folha). "Crie os épicos. A estrutura precisará ficar assim: Factory > Epic > Stories (que são as tarefas)" (23/12, P2). "que traduza tudo, menos os inputs do usuário e os traces etc." (22/12, P6). "toda a UI precisa estar de acordo com o padrão numérico" (23/12, P7). O aceite do dono que liberou a proposta: "Aprovo" (tarefa 249, 23/12, P3).

Fonte: `SPEC_F85_PONTOS_E_EPICO.md` v1 (fora do repositório), itens A, F, G, H e I do anexo técnico, e R-4, R-5, R-9, R-12, R-13 e R-14. Só o diálogo, a linha da árvore e os textos. Nada de servidor (é a folha 1, já assinada), nada dos campos Pontos e Épico (folha 3). Base: `origin/painel-v1`.

Decisões que valem aqui (da spec, não reabrir):
- D4: "Novo épico" saiu do cabeçalho e foi para dentro de cada factory aberta. O diálogo não pergunta a factory: ela é a do lugar em que você clicou.
- D5: sem confirmação ao criar; criar fecha o diálogo.
- D6: a cor já vem escolhida, a menos usada na factory. Só o nome é obrigatório.

## Behavior
- **B-1** — Cada `section.agile-factory` aberta tem, como último filho, `button.agile-novo` com "Novo épico". Ao clicar, abre o diálogo para aquela factory. Com busca escrita, o botão some. [pedido: "dá para criar um épico ali e na árvore"] Prova: AM-5 (eval_2).
- **B-2** — O diálogo é `<dialog>` com `showModal()`. Fecha por Esc e por "Cancelar", e **não** pelo clique fora, para não perder o que foi escrito. Nome com `maxLength` 70; objetivo com 300. As oito cores são `input type="radio"` de verdade, escondidos dentro de `label` de 44 × 44, com o nome da cor em `aria-label` e `title`. A cor pré-escolhida é a menos usada na factory (D6). [pedido: "dá para criar um épico ali e na árvore"] Prova: AM-5 (eval_2).
- **B-3** — "Criar épico" faz `POST /api/agile/epicos` com `{ factory, nome, objetivo, cor }` (contrato da folha 1). Enquanto grava, o botão fica desligado. Com sucesso, o diálogo fecha, a árvore se atualiza e o foco vai para a linha do épico novo, que é achado pelo nome. [pedido: "dá para criar um épico ali e na árvore"] Prova: AM-5 (eval_2).
- **B-4** — Nome vazio: "Dê um nome ao épico.". Nome igual ao de outro da mesma factory, comparado sem acento e sem maiúscula: "Aurora já tem um épico com este nome.". O aviso fica embaixo do campo, ligado por `aria-describedby`; o foco volta ao campo; o que foi escrito fica. O mesmo nome em outra factory é aceito. [pedido: "dá para criar um épico ali e na árvore"] Prova: AM-6 (eval_2).
- **B-5** — Se a gravação falha (500, servidor fora), uma frase aparece no pé do diálogo com "Tentar de novo", e tudo o que foi escrito continua no campo. É a frase "Não consegui criar o épico." da tabela agile-muda.json. [pedido: "dá para criar um épico ali e na árvore"] Prova: AM-6 (eval_2).
- **B-6** — Os textos novos estão em `src/i18n/agile-muda.json`, em `"Português": ["Espanhol", "Inglês"]`, e entram em `TEXTOS` de `src/lib/idioma.ts`. Nenhuma chave repete as que já existem em outra tabela ("Fechar", "Cancelar", "Objetivo", "Pontos", "Tentar de novo", "Ainda sem épico"). Os textos que o diálogo e a folha 3 usam são todos desta tabela (33 no total). [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."] Prova: `idioma.spec.ts` e `idioma-principal.spec.ts` (eval_1).
- **B-7** — O nome e o objetivo do épico **não** são traduzidos (R-12): são o que o usuário digitou. [pedido: "que traduza tudo, menos os inputs do usuário e os traces etc."] Prova: AM-5 (eval_2) confere que o nome criado aparece igual no idioma escolhido.
- **B-8** — Os números no diálogo e na linha seguem o padrão numérico da tela (`int`, `contagem`). [pedido: "toda a UI precisa estar de acordo com o padrão numérico"] Prova: `idioma.spec.ts` (eval_1).
- **B-9** — O diálogo é só pelo teclado também: Enter abre, Esc fecha e devolve o foco ao botão de origem; no diálogo, o foco não sai dele (R-12). [pedido: "dá para criar um épico ali e na árvore"] Prova: a tabela de teclas completa é da folha 3 (AM-7).
- **B-10** — `Agile.tsx` ganha duas coisas, e nada mais: a linha "Novo épico" (B-1) e, no selo de pontos, "mudado por você" no `title` quando `pontos.mudado` existe (o campo que a folha 1 devolve dentro de `pontos`). O selo de hoje não muda de texto. [pedido: "dá para criar um épico ali e na árvore"] Prova: os tipos (eval_1) e a árvore montada (eval_2); a frase é conferida na folha 3 (AM-1).

## Onde mexer (arquivo e função)
1. `src/components/NovoEpico.tsx` (novo): o diálogo (B-2 a B-5, B-9). Componente com `aberto`, `factory` (id e nome), `tarefa?: { numero: number; antes: string | null }` (opcional: só a folha 3 passa, quando o épico nasce numa tarefa; aí a gravação leva `tarefa` e `antes` juntos), `aoFechar(epicoNovo: { chave, nome } | null)`. Chama `POST /api/agile/epicos`. A lista `tests/fixtures/idioma/agile-muda.arquivos` já vem no commit da spec; não mexa em `tests/`.
2. `src/components/muda.css` (novo): **cópia do CSS pronto, inteiro**, de `tests/fixtures/agile-muda/muda.css` (sha256 `3e9b0c2f70c83edf0254552a4821f126f2d55e642c25102a741fb1111e1b6d5b`). Copie com `cp`; nunca digite de novo.
3. `src/i18n/agile-muda.json` (novo): cópia de `tests/fixtures/agile-muda/agile-muda.json` (sha256 `6740fb6fe4981c7a9cedff0b7f35abcf4981b079803de20adb3b27bff37f4689`). Copie com `cp`.
4. `src/lib/idioma.ts`: importa `agile-muda.json` e acrescenta na soma de `TEXTOS` (B-6). Nada mais.
5. `src/components/Agile.tsx`: importa `./muda.css` **depois** de `./agile.css` (linha 3); põe o `button.agile-novo` como último filho de cada `section.agile-factory` aberta, que abre o `NovoEpico` (B-1); no `PontosDaHistoria`, `title` com "mudado por você, {quando}" quando há `mudado` (B-10). Não entra em `teclas`: o botão não é `.agile-abre` nem `.agile-titulo`.

Os dois CSS e a marcação de referência (`tests/fixtures/agile-muda/monta.txt`) são os do ensaio. A marcação é a da função `monta` de `F85/ensaio.mjs`, que teve a nota 9,2 (F3). Não recrie a marcação: use `monta.txt` como referência ao conferir o desenho.

## Armadilhas
1. `.agile button` zera todo botão. As classes de `muda.css` já contam com isso: importe `muda.css` depois de `agile.css`.
2. As cores moram em variáveis de `.agile`. O diálogo sobe de camada (`showModal`), mas herda das variáveis só se estiver dentro de `.agile` no código: desenhe o `NovoEpico` dentro de `.agile`.
3. O alvo de 44 px não pode afastar as linhas da árvore (a margem negativa do `.campo` já foi medida).
4. `teclas` em `Agile.tsx` só age em `.agile-abre`, `.agile-titulo` e nas canceladas: não acrescente "Novo épico". Seta dentro do diálogo não pode andar na árvore.
5. O CSP recusa fonte e imagem `data:`. Ícone é `svg` no código.
6. `ID-1` recusa chave repetida entre tabelas: confira com `idioma.spec.ts` antes de commitar.
7. Sem `dangerouslySetInnerHTML`, `innerHTML` nem shell em `src` (`static.spec.ts`).
8. `Agile.tsx` mudou com a tarefa 280 no `painel-v1`: use o de `origin/painel-v1`, que é o que está em `task/agile-muda-servidor` também (a folha 1 não toca tela).

## Context
- `src/components/Agile.tsx` (base): `Resposta` com `factories`, `epicos`, `historias`; `montar`, `BlocoDoEpico`, `Resumo`, `teclas` (linha 374), `PontosDaHistoria` (linha 198), a `Agile()` com `useLiveCalmo` (linha 396).
- `src/components/SeletorSupervisor.tsx` (base): o modelo do teclado (setas, Home, End, Esc, foco que volta ao botão). Use como referência, não copie.
- `src/components/agile.css` (base): as variáveis de cor de `.agile`.
- Rota da folha 1: `POST /api/agile/epicos` (criada na folha 1, cuidado com o contrato de `nome`: 1 a 70 letras, sem espaço nas pontas).

## Sem prova
- Gravação com falha real e teclado completo: AM-6 e AM-7. AM-7 é da folha 3; a parte do diálogo fica com AM-6.
- Quatro larguras (1272 × 649, 984 × 662, 390 × 844, 360 × 740) e contraste: AM-8, da folha 3. Nesta folha só o desenho do diálogo visto em AM-5.
- Título "mudado por você" no selo: AM-1, da folha 3.

## Ciclo anterior

- causa: c2 não rodou: o erro era do teste
- correcao: mesmo código, teste corrigido
- skill: factory-licoes

## Goal
A aba Agile tem "Novo épico" dentro de cada factory aberta, e o diálogo cria o épico pela tarefa ou pela árvore com nome obrigatório, sem repetido e com os textos nos três idiomas.

## Mensagens esperadas na base
- eval_1: `idioma.spec.ts` falha por `agile-muda.json` ausente (import quebrado no `idioma.ts`); `typecheck` falha por `./muda.css` e `./NovoEpico` que não existem.
- eval_2: AM-5 e AM-6 vermelhos (sem o botão "Novo épico" e sem o diálogo).

## Bordas
- entrada: nome com `<b>` (texto, nunca HTML); nome com 70 letras aceito e 71 recusado; espaço nas pontas recusado; objetivo de três linhas aceito; cor fora das oito recusada pelo servidor (tests/e2e/agile-muda-arvore.spec.ts AM-5 e AM-6, eval_2)
- legado: árvore sem `mudado` (painel de hoje) mostra o selo sem a frase; sem o arquivo do painel, o botão aparece igual (tests/e2e/agile-muda-arvore.spec.ts AM-5, eval_2)
- colisao: dois "Novo épico" com o mesmo nome na mesma factory: o segundo é recusado com a frase de repetido (tests/e2e/agile-muda-arvore.spec.ts AM-6, eval_2)
- tempo: a linha nova aparece logo depois de criar, com relógio fixo (tests/e2e/agile-muda-arvore.spec.ts AM-5, eval_2)
- falha: 500 ao criar: "Não consegui criar o épico." com "Tentar de novo" e o texto do campo intacto (tests/e2e/agile-muda-arvore.spec.ts AM-6, eval_2)
- real: n/a — na prévia ninguém cria épico: a SUPERVISORA só abre o diálogo, fotografa e fecha com Esc

## Success Criteria

```bash
# eval_1: tipos, textos das tabelas (sem repetir chave) e as proibições de src
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && npm run typecheck 2>&1 | tail -40 && timeout 110 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}
# eval_2: a tela do épico novo, com a compilação antes
eval_2() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && test -f tests/e2e/agile-muda-arvore.spec.ts && npm run build 2>&1 | tail -40 && export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}" && flock /tmp/agent-observatory-e2e.lock timeout 180 npx playwright test tests/e2e/agile-muda-arvore.spec.ts -g "AM-(5|6|8d)" --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos do projeto, textos das tabelas sem chave repetida e proibições de src"
    runnable: bash
    check_type: deterministic
    verifies: [B-6, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "diálogo e linha nova na árvore, criar pela árvore, erro e nome repetido, textos sem tradução do nome"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-7, B-9, B-10]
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
