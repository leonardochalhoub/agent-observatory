---
id: T-20261222-tokenomics-seletor
title: "Tokenomics: um só seletor de factory, o do alto"
titulo: "Tokenomics: um seletor só"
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
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/filtro.ts
  - tests/unit/tokenomics-filtros.spec.ts
  - tests/e2e/tokenomics-filtros.spec.ts
  - tests/e2e/tokenomics-historia.spec.ts
  - tests/e2e/tokenomics-equipe.spec.ts
creates_paths:
  - tests/e2e/tokenomics-seletor.spec.ts
  - tests/e2e/tokenomics-topo.ts
source_note: "F18a tokenomics-seletor"
created: 2026-12-25T03:46:20Z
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
accepted_at: 2026-12-25T03:54:14Z
evidence_refs: []

tests:
  paths:
    - tests/unit/tokenomics-filtros.spec.ts
    - tests/e2e/tokenomics-seletor.spec.ts
    - tests/e2e/tokenomics-topo.ts
    - tests/e2e/tokenomics-filtros.spec.ts
    - tests/e2e/tokenomics-historia.spec.ts
    - tests/e2e/tokenomics-equipe.spec.ts
signed_off: true
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-25T03:47:43Z
signed_off_sig: hmac-sha256-v3:705d1b9b:cfc577026238d958a86053b980cfe3b10152a1bc30743d08c54eef34c710a76c
accepted_tier: 1
accepted_attempt_id: 7ff56760-72ac-481a-8e4c-41cf9d027c14
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:cfc577026238d958a86053b980cfe3b10152a1bc30743d08c54eef34c710a76c
acceptance_record_digest: sha256:bd3f3e9c9b2ba489600d3755d53620c99ce378cc2fa633c8892a36b2aa42e224
---
Papel: worker Caio | especialista-telas.

# Tokenomics: um só seletor de factory, o do alto (folha seletor da tarefa 293)

## Success Criteria

```bash
# eval_1: tipos e a regra da factory do alto (factoryDoAlto, em filtro.ts). Até 2 min.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 nice -n 10 npx vitest run tests/unit/tokenomics-filtros.spec.ts --maxWorkers=2 2>&1 | tail -40
}
# eval_2: telas. O build roda fora da trava; a trava só em volta do playwright. O arquivo novo roda sozinho primeiro (um arquivo que existe não basta para o zero dos vários).
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock bash -c 'set -o pipefail; npx playwright test tests/e2e/tokenomics-seletor.spec.ts 2>&1 | tail -40 && npx playwright test tests/e2e/tokenomics-filtros.spec.ts tests/e2e/tokenomics-historia.spec.ts tests/e2e/tokenomics-equipe.spec.ts -g "TF-2|TF-4|TH-7|TH-8|TE-6" 2>&1 | tail -40'
}
```

## Pedido do dono
"na aba Tokenomics há DOIS seletores de factory: o do alto da página e outro repetido na barra de filtros. O repetido sai; fica só o do alto." (pedido desta folha, na conversa de 25/12)

"Cuidado: o que o seletor da barra controla e o do alto não controlar precisa continuar funcionando pelo do alto." (mesma conversa)

"Folha mínima." (mesma conversa)

Fonte: a conversa com o dono e a base `origin/painel-v1` em `79ad4192`. Testes em `testes.patch` (contra essa base).

## Context
- A barra da aba tem o `<select id="f-f">` (linhas 137 e 138 de `src/app/tokenomics/page.tsx`). Ele grava `escolha.f`, que alimenta a cena (`aria-pressed`), o quadro (`factory`), as contas (`calc`), o "Mostrando …" e o "Ver com tudo junto" do Engenheiro.
- O seletor do alto é o `FactoryNoTopo` (montado em `src/app/layout.tsx`, em toda aba). Ele lê `?factory=` por `useFactory()` e grava com `pushState`. A página da Tokenomics não chama `useFactory` (zero ocorrências em `src/app/tokenomics` e `src/components/tokenomics`): por isso o do alto muda o endereço e a aba não reage. Essa é a parte que precisa passar a ler.
- Prova de qual é o repetido: o `#f-f` foi introduzido em `d1b9e137` (PR 412, folha historia) e mexido em `d665e7a1` (PR 445, folha filtros). Os PRs 438 e 440 não tocaram a barra (zero linhas com `f-f` ou `escolheFactory` no diff de cada merge). O pedido cita 438/440/445; a barra veio de 412 e foi mexida pelo 445.
- A lista do alto é a declarada (`lerDeclaracao`), mais "Todas" e "Sem factory" (`sem-factory`). A resposta de `/api/tokenomics` traz `factories` = declaradas + `sem-factory` (`src/server/tokenomics.ts`, linha 403). A cena (`/api/factories`) traz só as que tiveram trabalho no período.
- `filtro.ts` (`doEndereco`, `paraEndereco`) não muda: TF-U2 e TF-U3 seguem como estão.

## Behavior
- **B-1** — A barra de filtros não tem seletor de factory (sem `#f-f`); a aba tem um só, o do alto (`faixa-seta`). [pedido: "O repetido sai; fica só o do alto."] Prova: TS-1 e TF-4 (eval_2).
- **B-2** — A factory da aba é a do seletor do alto, lida a cada render: cena, quadro, contas, "Mostrando …" e o recorte seguem ela, sem recarregar. Escolher uma factory no alto muda a aba; "Todas" volta ao total. [pedido: "o que o seletor da barra controla e o do alto não controlar precisa continuar funcionando pelo do alto."] Prova: TS-2 e TH-7 (eval_2).
- **B-3** — Clicar num cartão da cena escreve `factory=` no endereço e o seletor do alto mostra a mesma factory. "Todas as factories" e "Ver com tudo junto" tiram a factory do endereço e do alto. [pedido: "precisa continuar funcionando pelo do alto."] Prova: TF-2 (eval_2) e TH-7 (eval_2, o "Ver com tudo junto").
- **B-4** — Uma factory do alto vale se a resposta (`dados.factories`) ou a cena (`fabricas.factories`) a conhece. Declarada sem trabalho no período vale e a conta diz "Este recorte está fora da conta." (como Oficina do Vale hoje). Id desconhecido ou ausente cai em tudo. [pedido: "Folha mínima."] Prova: TF-U4 (eval_1); TE-6 (eval_2).
- **B-5** — Escolher uma factory no alto tira a tarefa do endereço e da busca (`#f-t` vazio), como o cartão já faz. [pedido: "precisa continuar funcionando pelo do alto."] Prova: TS-2 (eval_2).

## Onde mexer (arquivo e função)
1. `src/components/tokenomics/filtro.ts`: função pura nova `factoryDoAlto(id: string | null, conhecidas: readonly string[]): string`. Devolve `id` se está em `conhecidas`, senão `""`. Nada mais no arquivo muda.
2. `src/app/tokenomics/page.tsx`:
   - sai o `<label>` com `<select id="f-f">` da barra (a chave "Factory" segue em uso);
   - `const alto = useFactory()` (de `@/components/FactoryNoTopo`) e `useSearchParams()` para a tarefa (`tarefa`);
   - `const e: Escolha = { p: escolha.p, f: factoryDoAlto(alto, [...dados.factories, ...fabricas.factories].map((x) => x.id)), t: params.get("tarefa") }`, e o render usa `e` no lugar de `escolha` para `f` e `t` (`escolhida`, `tudo`, `quem`, `Quadro factory`, `semNada`, `verTudo`);
   - `escolheFactory = (id) => muda({ ...e, f: id, t: null })`; `muda` continua igual (replaceState com `paraEndereco`).
   - `escolha.f` deixa de ser lido. O efeito que lê o endereço ao montar (`doEndereco`) fica como está.

## Armadilhas
- Não guardar `f` em estado: a factory do alto muda sem a página passar pelo `muda`. Derivar a cada render.
- `muda` escreve o endereço inteiro com `paraEndereco(e)`: sem `...e` com o `f` do alto, trocar de período apagaria a factory do endereço.
- O alto apaga `tarefa` do endereço (`enderecoDaFactory`). Se a página guardar `t` em estado, a tarefa continua na conta: por isso `t` vem de `params.get("tarefa")`.
- A página depende de `useSearchParams` acompanhar `replaceState` (usado por `muda`); o `FactoryNoTopo` só usa `pushState`. Se o `replaceState` não atualizar o alto, TS-2 vermelho: trocar `muda` por `pushState` só nesta aba, sem mexer no alto.
- O `start()` padrão não escreve `factories.yaml` (só aponta `OBS_FACTORIES` para a pasta temporária, `tests/e2e/app.ts`). Sem factory declarada o alto não tem a opção: por isso TS-1, TS-2, TH-7 e TE-6 usam `comFabricas` (helper novo).
- `dados.factories` inclui `sem-factory`: se o alto a escolher, ela vale como as outras (ver Dúvidas).

## Testes antigos a ajustar (em `testes.patch`, contra `origin/painel-v1`)
- `tests/e2e/tokenomics-filtros.spec.ts`, TF-2: sai `toHaveValue` de `#f-f` (duas linhas; o filtro já é provado por URL e `aria-pressed`).
- `tests/e2e/tokenomics-filtros.spec.ts`, TF-4: `#f-f` com `toHaveCount(0)` e o alto visível; título com B-1.
- `tests/e2e/tokenomics-historia.spec.ts`, TH-7: `start` com as factories declaradas; `selectOption` vira `escolheNoTopo`; "Ver com tudo junto" confere a URL sem `factory=`.
- `tests/e2e/tokenomics-historia.spec.ts`, TH-8: `toHaveValue("padaria")` vira `toHaveURL(/factory=padaria/)`.
- `tests/e2e/tokenomics-equipe.spec.ts`, TE-6: `start` com as factories declaradas; `selectOption("oficina")` vira `escolheNoTopo`.
- `tests/unit/tokenomics-filtros.spec.ts`: importa `factoryDoAlto` e ganha TF-U4 (B-4). TF-U2 e TF-U3 seguem.
- Novos: `tests/e2e/tokenomics-topo.ts` (helper: `comFabricas`, `escolheNoTopo`) e `tests/e2e/tokenomics-seletor.spec.ts` (TS-1, TS-2).

## Não tocar
- `src/components/FactoryNoTopo.tsx` (seletor do alto: a folha só lê)
- `src/app/layout.tsx`
- `src/components/tokenomics/cena.tsx`
- `src/components/Quadro.tsx`
- `src/server/tokenomics.ts`
- `tests/e2e/app.ts`
- `tests/e2e/dashboard-cena.ts`
- `tests/fixtures/tokenomics-amostra.html` (amostra estática, só com TOKENOMICS_AMOSTRA)
- `src/i18n/principal.json` e `src/i18n/casca.json` (chaves em uso em outras telas)

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck e a regra da factory do alto (factoryDoAlto): conhecida vale, desconhecida cai em tudo (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "o seletor do alto: sem #f-f, filtra a aba, tira a tarefa, cartões e Ver com tudo junto, factory sem trabalho e endereço antigo (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code, tests]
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

## Goal
Você abre a Tokenomics, escolhe a factory só no seletor do alto, e a aba inteira segue essa escolha; a barra não tem o segundo seletor.

## Mensagens esperadas na base (antes desta folha)
- TF-U4 (eval_1): `TypeError: factoryDoAlto is not a function`. Conferido nesta worktree; os outros cinco testes do arquivo passam.
- TS-1 (eval_2): `#f-f` com contagem 1, esperado 0. Previsto, não rodado.
- TS-2 (eval_2): o cartão "Padaria Aurora" sem `aria-pressed="true"` (a página ignora o alto). Previsto, não rodado.
- TE-6 (eval_2): "Este recorte está fora da conta." não aparece. Previsto, não rodado.

## Bordas
- entrada: id que não existe ou fora do formato cai em tudo (tests/unit/tokenomics-filtros.spec.ts)
- legado: endereço antigo com `factory=` abre filtrado (tests/e2e/tokenomics-historia.spec.ts)
- colisao: tarefa no endereço e troca de factory pelo alto: a tarefa sai (tests/e2e/tokenomics-seletor.spec.ts)
- tempo: n/a — a factory do alto vale a cada render; a pendência de resposta antiga não muda nesta folha
- falha: n/a — sem I/O novo; listas vazias caem em tudo (mesma regra do id desconhecido)
- real: a página compilada com dados inventados e factories declaradas em 1272 × 649 (tests/e2e/tokenomics-seletor.spec.ts)

## Rótulos
Nenhum texto novo nem tirado. "Factory" (`principal.json`) e "Todas as factories" (`casca.json`) seguem em uso em outras telas (Conversa, Finops, FactoryNoTopo, cena): nenhuma chave fica órfã.

## Dúvidas (não resolvidas nesta folha)
1. **"Sem factory" pelo alto.** A regra a aceita (está em `dados.factories`). A folha 293 tirou-a do seletor da barra como "recorte que a conta não permite". O dono decide se o alto a oferece. Não conferi o que a conta mostra para ela.
2. **Factory declarada sem trabalho.** A folha escolheu valer e mostrar "fora da conta", em vez de cair em tudo (que seria um palpite). Se o dono preferir cair em tudo, muda-se só `factoryDoAlto` e TE-6.

## Papéis
- supervisor: Marta | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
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
