---
id: T-20261222-tokenomics-acertos
title: "Aba Tokenomics: as horas pelos pontos e o desenho igual ao da amostra"
titulo: "Aba Tokenomics: acertos"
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
  - src/server/tokenomics.ts
  - src/lib/tokenomics.ts
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics.css
  - src/components/tokenomics/engenheiro.tsx
  - src/components/tokenomics/saiu.tsx
  - src/components/tokenomics/dia.tsx
  - src/components/tokenomics/como.tsx
  - src/i18n/tokenomics.json
creates_paths:
  - tests/e2e/tokenomics-acertos.spec.ts
  - tests/unit/tokenomics-acertos.spec.ts
source_note: "F18a tokenomics-acertos"
created: 2026-12-24T19:13:03Z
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
accepted_at: 2026-12-24T19:32:04Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-acertos.spec.ts
    - tests/unit/tokenomics-acertos.spec.ts
signed_off: true
signed_off_by: supervisor:Valentina
signed_off_at: 2026-12-24T19:15:14Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c265a5beb51c11b4cd3df739c0642ec02c9d15dc6e9a5589719a4cb87352a763
accepted_tier: 1
accepted_attempt_id: 9552168d-7502-4583-a4fb-eaf1edbc8759
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c265a5beb51c11b4cd3df739c0642ec02c9d15dc6e9a5589719a4cb87352a763
acceptance_record_digest: sha256:bde8b44990a805828ca5f39a008cd6b0a92476e098c750d425c89a562d93e85b
---
Papel: worker Luna | especialista-telas; leia a definição dela e atue como tal.
Modelo de partida: Sonnet 5.6 `medium` (número que muda em quatro lugares e medida de tela).

# Tokenomics, acertos: as horas pelos pontos e o desenho igual ao da amostra

## Pedido do dono
- P1 (23/12 15:35): "Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x), calculado comparando eu sozinho (1 engenheiro AI-Native) com a Dark Factory versus o estimado para uma equipe de N pessoas e papéis"
- P2 (23/12 15:35): "Nesta aba é para ter um conteúdo mais Humano de se ler, pode usar outras cores"
- P3 (24/12 11:25): "Sim, pode construir" (a amostra, `tests/fixtures/tokenomics-amostra.html`)

## Context
- Spec: SPEC_F76_TOKENOMICS v3, R-4 e A-2 (as horas de pessoa das próximas tarefas vêm dos pontos, e o cartão diz qual conta usou), R-6, R-14 e A-8.
- **O R-4 ficou sem dono:** o contrato da `historia` passou para a `equipe`, e o da `equipe`, para a `conta`. O servidor já calcula a média (`pelosPontos`, `src/server/tokenomics.ts`) e a põe num campo que nenhuma tela lê (`pessoaPelosPontos`). Efeito medido em 24/12: a página divide as horas de 161 tarefas pelas horas do dono em 197.
- **O desenho destoa da amostra** por regras gerais do painel que vazam para a aba (`globals.css`: `th, td` com borda; `details > summary` em `flex`; `h3` mais leve; `button.num`) e por uma segunda letra: `page.tsx` carrega a sua própria Fraunces, peso 600, sem o eixo `opsz`, no lugar da do `layout.tsx`, que tem.
- O CSS abaixo já foi ensaiado na página de verdade, em 1272 × 649, 984 × 662 e 390 × 844, nos dois temas: nada rola de lado, contraste sem violação no axe, os três cartões de número com 136 px, como na amostra.

## Goal
O "Engenheiro N vezes", o total de horas e a equipe contam também as tarefas novas, pela média das já estimadas com os mesmos pontos, e a página diz quantas são. A aba fica com a letra, a tabela, os cartões e a setinha da amostra.

## Behavior
- **B-1** — No servidor, a tarefa concluída, de factory de produto, sem as duas estimativas e com pontos recebe em `pessoa` a média, por cenário, das que têm as duas estimativas e os mesmos pontos: `{ baixo, provavel, alto, porque: null, pelosPontos: n }`, sem `a` nem `b`. `n` é quantas entraram na média. Média pelos pontos nunca entra em outra média. O campo `pessoaPelosPontos` sai da resposta [pedido: "calculado comparando eu sozinho"]. Prova: TKA-1.
- **B-2** — Continua sem estimativa (`pessoa: null`): a tarefa sem pontos, a de pontos que nenhuma estimada tem, a que não terminou, a de manutenção e a sem factory. `janela.estimativas` diz `parcial` enquanto houver concluída de produto com `pessoa: null` [pedido: "o estimado para uma equipe de N pessoas"]. Prova: TKA-2.
- **B-3** — O número grande, a faixa, a tabela aberta, o cartão de horas e a equipe somam as duas contas, sem mudar `src/lib/tokenomics.ts` além do tipo `Pessoa`, que ganha `pelosPontos?: number`. Sob a tabela do Engenheiro, depois do "Parcial: …", se houver alguma: "Pelos pontos: {n}, com a média das já estimadas com os mesmos pontos." [pedido: "Engenheiro X vezes"]. Prova: TA-1.
- **B-4** — O cartão da tarefa no quadro diz a conta: "cerca de {h} de pessoa, pelos pontos (estimativa: {a} a {b})". Na janela da tarefa, a linha "Por quê" diz "Pelos pontos: a média das já estimadas com os mesmos pontos ({n})." [pedido: "conteúdo mais Humano de se ler"]. Prova: TA-1.
- **B-5** — A letra dos títulos e dos números é a do painel, com o eixo `opsz` em 72. A Fraunces própria da página sai (import, constante e classe). A 1272 px, "estimativa" fica na linha do número grande, e "cerca de {h}" cabe em uma linha no cartão [pedido: "conteúdo mais Humano de se ler"]. Prova: TA-2.
- **B-6** — As tabelas da aba têm só a linha de baixo e tudo à esquerda; só a de salários (`.sal`) alinha os números à direita. Os três cartões de número começam o texto na mesma altura, e o estimado tem a hachura e o fundo do papel. "Ver os números dia a dia", e todo `summary` da aba, tem a setinha. "Quadro por situação" e os outros `h3` são negrito [pedido: "Sim, pode construir"]. Prova: TA-2.
- **B-7** — Em "entre {a} e {b}", os dois números vêm em negrito. O título do livro vem em itálico em todo lugar em que aparece como obra (as citações e a lista de fontes) [pedido: "Sim, pode construir"]. Prova: TA-2.
- **B-8** — No gráfico do dia, "24 h" fica no eixo, à esquerda, na altura da linha, no lugar da marca "24" quando ela existe: nenhuma barra passa por cima dele [pedido: "conteúdo mais Humano de se ler"]. Prova: TA-3.
- **B-9** — O botão "Tema escuro" / "Tema claro" sai da barra da aba: o cabeçalho do painel já troca o tema. As duas chaves saem de `tokenomics.json` se ninguém mais as usa [pedido: "conteúdo mais Humano de se ler"]. Prova: TA-3.

## Decisões
- **D-A.** A média entra no servidor, em `pessoa`, e não na tela: assim a soma, o prazo, o custo, a janela e o cartão mudam juntos, e a lib não ganha regra nova.
- **D-B.** `divergencia` (em `como.tsx`) só usa quem tem `a` e `b`: não muda.
- **D-C.** Sem plural nas frases novas: "Pelos pontos: 1, com a média…" e "({n})" servem para um e para muitos.

## Código (o que mudar, por arquivo)
`src/server/tokenomics.ts`, no lugar de `comPessoa`:
```ts
/** Sem as duas estimativas, vale a média das já estimadas com os mesmos pontos (R-4); a média não alimenta outra média. */
export function comPelosPontos<T extends { situacao: string; produto: boolean; pontos: number | null; pessoa: (Cenarios & Partial<Pessoa>) | null }>(lidas: T[]) {
  return lidas.map((t) => {
    if (t.pessoa || t.situacao !== "concluida" || !t.produto) return t;
    const m = pelosPontos(t.pontos, lidas);
    return m ? { ...t, pessoa: { baixo: m.baixo, provavel: m.provavel, alto: m.alto, porque: null, pelosPontos: m.n } } : t;
  });
}
```
`src/components/tokenomics.css`:
```css
/* a letra é a Fraunces do painel; a amostra usa o desenho de 72 (o `font` curto zera o eixo, então vem depois) */
.tk h1, .tk h2, .tk .num b, .tk .situ b, .tk .gigante, .tk .custo, .tk .regua .n, .tk blockquote .o { font-variation-settings: "opsz" 72; }
.tk h3 { font-weight: 700; }
.tk th, .tk td { border: 0; border-bottom: 1px solid var(--tk-line); }
.tk summary { display: list-item; }
.tk button.num { display: flex; flex-direction: column; justify-content: flex-start; align-items: stretch; line-height: 20px; }
.tk .est, .tk button.num.est { background-color: transparent; }
.tk button.num.est { background-image: repeating-linear-gradient(135deg, transparent 0 7px, color-mix(in srgb, var(--tk-team) 10%, transparent) 7px 9px); }
```
e apagar a regra `.tk section td + td, .tk section thead th + th { text-align: right; }` (a de `.sal` fica).
Negrito da faixa: `tk("entre {a} e {b}", …).split(/(\S+×)/).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))`. Itálico da obra: o mesmo corte, em "Tokenomics", com `<i>`.
Eixo: `<text x={m - 5} y={y(24) + 4} fontSize="12" fontWeight="600" textAnchor="end">24 h</text>`, e a marca 24 fica fora de `marcas`.

## Textos (pt → es, en)
- "cerca de {h} de pessoa, pelos pontos (estimativa: {a} a {b})" → "unas {h} de persona, por los puntos (estimación: de {a} a {b})" · "about {h} of person time, by points (estimate: {a} to {b})"
- "Pelos pontos: {n}, com a média das já estimadas com os mesmos pontos." → "Por los puntos: {n}, con la media de las ya estimadas con los mismos puntos." · "By points: {n}, using the average of those already estimated with the same points."
- "Pelos pontos: a média das já estimadas com os mesmos pontos ({n})." → "Por los puntos: la media de las ya estimadas con los mismos puntos ({n})." · "By points: the average of those already estimated with the same points ({n})."

## Testes (dados inventados; cada número com a conta ao lado)
**Unidade, `tests/unit/tokenomics-acertos.spec.ts`:**
- **TKA-1** — três concluídas de 5 pontos com as duas estimativas, 2/4/9, 6/8/12 e 13/21/30: média 7 / 11 / 17. Uma quarta, concluída, de produto, 5 pontos, sem estimativa: `{ baixo: 7, provavel: 11, alto: 17, porque: null, pelosPontos: 3 }`, sem `a` nem `b`. Uma quinta igual à quarta também dá `pelosPontos: 3` (a média não alimenta a média). As três primeiras saem iguais ao que entraram.
- **TKA-2** — ficam com `pessoa: null`: sem pontos; 8 pontos sem nenhuma de 8 estimada; 5 pontos em andamento; 5 pontos de manutenção (`produto: false`).
**Tela, `tests/e2e/tokenomics-acertos.spec.ts`**, com `DADOS_PONTOS` em `tokenomics-dados.ts`: `DADOS`, com T9 de 5 pontos e `pessoa: { baixo: 7, provavel: 17, alto: 40, porque: null, pelosPontos: 3 }`, e uma T11 nova, "Loja Aurora: estoque", concluída em 23/12, da padaria, sem pontos e sem estimativa:
- **TA-1** — horas de pessoa 84+7 = 91, 102+17 = 119 e 120+40 = 160; as do dono, 20, 34 e 28. N: 119 ÷ 34 = 3,5 → "≈ 4×"; 91 ÷ 28 = 3,25 → "3×"; 160 ÷ 20 = "8×". O cartão diz "Parcial: só 6 de 7 tarefas têm estimativa. Pelos pontos: 1, com a média…"; o de horas, "cerca de 119 h" e "(parcial: 6 de 7)". No quadro, a T9 diz "cerca de 17 h de pessoa, pelos pontos (estimativa: 7 h a 40 h)", e a janela dela, "Pelos pontos: … (3)."; a T1 continua "cerca de 12 h de pessoa (estimativa: 10 h a 14 h)". Com `DADOS` puro, a frase "Pelos pontos" não aparece.
- **TA-2** — a 1272: nenhuma fonte Fraunces de peso "600" em `document.fonts`; `font-variation-settings` de `.gigante`, `#b3 .num b` e `h1` com `"opsz" 72`; o meio de `.etq` dentro da altura de `.gigante`; as células da tabela do Engenheiro com bordas de cima e dos lados em 0 e a de baixo em 1 px, todas à esquerda; os três `.num b` no mesmo `y` (±1), em uma linha cada, com os três cartões da mesma altura, até 150 px; `.num.est` com `repeating-linear-gradient` e fundo transparente; `summary` em `list-item`; `.faixaN b` = ["3×", "8×"]; `blockquote footer i` = "Tokenomics".
- **TA-3** — o retângulo de "24 h" não cruza nenhum `rect` do gráfico, a 1272 e a 390, e não há outra marca "24"; `.barra` não tem botão de tema, e o do cabeçalho existe e troca `data-theme`; a 1272, 984 e 390, nos dois temas, nada rola de lado e o axe não acusa contraste em `.tk`.
Testes antigos que rodam juntos: `tokenomics-historia.spec.ts` e `tokenomics-equipe.spec.ts` inteiros, uma vez. Nenhum deles deve precisar mudar; se um cair, a causa é do código, não do teste, salvo se ele citar o botão de tema.

## Bordas
- entrada: tarefa de 5 pontos sem par estimado, e pontos `null`: sem estimativa (tests/unit/tokenomics-acertos.spec.ts)
- legado: resposta antiga sem `pelosPontos`: a frase não aparece e a conta é a de hoje (tests/e2e/tokenomics-acertos.spec.ts)
- colisao: tarefa com as duas estimativas e com pontos: valem as duas estimativas (tests/unit/tokenomics-acertos.spec.ts)
- tempo: n/a — nenhuma data nova.
- falha: n/a — não muda leitura de arquivo; sem o registro de estimativas não há média, e tudo fica sem estimativa (TK-R3).
- real: n/a — os dados reais não entram no repositório; a prévia é conferida depois da entrega.

## Arquivos (até 9 fora de `tests/`)
`src/server/tokenomics.ts`, `src/lib/tokenomics.ts` (só o tipo), `src/app/tokenomics/page.tsx`, `src/components/tokenomics.css`, `src/components/tokenomics/engenheiro.tsx`, `src/components/tokenomics/saiu.tsx`, `src/components/tokenomics/dia.tsx`, `src/components/tokenomics/como.tsx` (só o itálico da obra, se ela aparecer ali), `src/i18n/tokenomics.json`.

## Success Criteria

```bash
# eval_1: tipos, contas novas e tabela de idiomas
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-acertos.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-historia.spec.ts 2>&1 | tail -40
}
# eval_2: build e as três telas da aba
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  for t in acertos historia equipe; do flock /tmp/agent-observatory-e2e.lock npx playwright test "tests/e2e/tokenomics-$t.spec.ts" --reporter=line 2>&1 | tail -60 || return 1; done
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, média pelos pontos (TKA-1, TKA-2) e idiomas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela dos acertos (TA-1 a TA-3) e as telas anteriores da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5, B-6, B-7, B-8, B-9]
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
eval_1 && eval_2
```

## Papéis
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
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
