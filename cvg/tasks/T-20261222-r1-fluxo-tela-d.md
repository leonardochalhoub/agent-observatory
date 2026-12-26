---
id: T-20261222-r1-fluxo-tela-d
title: "Desenhar o fluxo da Factory ao vivo acima dos cartões"
titulo: "Fluxo da Factory: a tela"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-r1-fluxo-dados]
supersedes: (none)

touches_paths:
  - tests/e2e/factories-idioma.spec.ts
  - src/components/Factories.tsx
  - src/lib/idioma.ts
  - README.md
  - README.pt-BR.md
  - README.es.md
  - tests/e2e/fluxo.spec.ts
  - tests/e2e/atalhos.spec.ts
  - tests/e2e/factories.spec.ts
  - tests/fixtures/idioma/factories.arquivos
creates_paths:
  - src/components/Fluxo.tsx
  - src/components/fluxo.css
  - src/i18n/fluxo.json
source_note: "tarefa 329, R-1 a R-3"
created: 2026-12-25T00:00:00Z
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
evidence_refs: []

tests:
  paths:
    - tests/e2e/factories-idioma.spec.ts
    - tests/e2e/atalhos.spec.ts
    - tests/e2e/fluxo.spec.ts
    - tests/e2e/factories.spec.ts
    - tests/fixtures/idioma/factories.arquivos
signed_off_by: supervisor:Otto
signed_off_at: 2026-12-26T04:15:06Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7d5aa5014d80189c18f79c6f45b4877a84c2f8751e73d209265faf546822ceee
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T04:39:41Z
accepted_tier: 1
accepted_attempt_id: 7cd3364a-4ba8-440f-b9a9-41d2dc266482
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7d5aa5014d80189c18f79c6f45b4877a84c2f8751e73d209265faf546822ceee
acceptance_record_digest: sha256:0a4f476ea00eccc0db12c53d34d88f4e43644ce285374a1ef78044fc0cc4246c
---

# Fluxo da Factory: a tela

Papel: worker Caio | especialista-telas.

## Ciclo anterior

- causa: testes antigos usavam tarefa sem os marcos que a tela exige; o registro do laço ficou velho e o aceite recusou
- correcao: cenas corrigidas e commitadas antes da assinatura, sobre o painel-v1 de hoje
- skill: factory-licoes: contrato não copia versão antiga de teste

## Pedido do dono
- "pode ser filtrado, igual todo o resto"
- "este gráfico deve ficar em cima dos cards das factories"
- "não estava desenhado exatamente igual à fonte oficial da Verdade, que é a imagem do Luan"
- "quero que o gráfico seja interativo e mostre dados, seja útil"

## Context
Lê `GET /api/factories/fluxo` (folha r1-fluxo-dados) com `useBusca` e `useLiveCalmo`, como `Factories.tsx`. Entra em `ListaDeFactories` (acima dos cartões) e em `PaginaDaFactory` (com `factory=<id>`, porque a factory escolhida na faixa leva a essa página). Textos por `t()`, sem repetir chave que já existe em outro JSON; números por `format.ts`.

## Behavior
- **B-1** — GIVEN a aba THEN o fluxo vem acima dos cartões, com o título, as quatro raias, as fichas, os dois gates, "Roda em", o selo de risco, a volta e o pé, com os textos originais, nos três idiomas [pedido: "em cima dos cards das factories"]
- **B-2** — GIVEN uma etapa THEN a ficha mostra o número e a unidade; `n: null` mostra "sem dado", nunca 0; `parcial: true` mostra o número e "parcial" [pedido: "mostre dados"]
- **B-3** — GIVEN clique ou Enter na ficha THEN a lista dela abre abaixo do gráfico, uma por vez; Esc e "Fechar" a fecham e o foco volta à ficha; lista vazia diz "Nenhum item agora." [pedido: "interativo"]
- **B-4** — GIVEN a página de uma factory THEN pede e mostra só o dela [pedido: "pode ser filtrado, igual todo o resto"]
- **B-5** — GIVEN a resposta falha THEN há erro com "Tentar de novo" e os cartões seguem [pedido: "seja útil"]
- **B-6** — GIVEN 1248x790 ou 984x662, em pt, es e en THEN nenhuma ficha é cortada nem cobre outra e não há rolagem lateral [pedido: "exatamente igual à fonte oficial da Verdade"]
- **B-7** — GIVEN "Recolher fluxo" THEN o desenho some, o botão passa a "Mostrar fluxo" e a escolha é lembrada (`localStorage`, sem ele vale só na página) [pedido: "este gráfico deve ficar em cima dos cards"]

## Contrato
- `data-testid`: `fluxo` (a seção, com o botão de recolher); `fluxo-etapa-<id>` é um `button` com `aria-expanded` e `aria-controls`; dentro dele `fluxo-numero` (só o número ou "sem dado"); `fluxo-lista`; `fluxo-roda` (os filhos `div` são as quatro caixas, sem texto cortado).
- Carregando é `<p role="status">`, nunca `<Estado tipo="carregando">` (FT-8 conta um só na página); erro é `<Estado tipo="erro">`. Resposta sem `etapas` conta como carregando (os testes de unidade da aba respondem a mesma coisa a qualquer URL).
- Caminhos SVG começam por `m` minúsculo (senão `idioma.spec` os lê como frase solta).
- Nenhuma letra abaixo de 12 px na aba (FT-9), inclusive `small`.
- Abaixo de 900 px o desenho rola dentro do bloco (palco de 860 px); a página nunca rola de lado (CL-8, FT-1).
- "Roda em" (Ambiente, Acesso, Pipeline, Medidores) não é botão e não tem número. O selo diz sempre "risco: sem dado" (sem fonte).
- Unidades: planejadas (pedido), specs em análise, esperando, workers no laço (implementa), conferindo, testes rodando, entregando, no período, lições novas. Spec, Aprova a spec e Plano não têm fonte: "sem dado".
- Ícones das raias e das fichas também abaixo de 1100 px quando cabem; some só o que cortaria texto.
- Sem vermelho; cor só por token no CSS, nos dois temas; nada anima com movimento reduzido ou pausa.
- README nos três idiomas: uma linha sobre o fluxo, na parte da aba Factories.

## Desenho aprovado (Designer, 9/10)
Referência: a amostra `fluxo-329/amostra.html` do Designer (peças, textos, es/en). Unidades e "parcial" seguem o Contrato acima quando diferem dela.

Fichas: unidades horizontais da imagem (53 a 1292), convertidas por `(x - 53) * largura / 1239`; `y` em px; palco de 446 px; raias de 98 px a cada 104.

| ficha | x0 | x1 | y | raia | cheia |
|---|---|---|---|---|---|
| pedido | 247 | 391 | 13 | humano | sim |
| aprova | 479 | 640 | 13 | humano | |
| pr | 1120 | 1292 | 13 | humano | |
| spec | 351 | 509 | 116 | agente | |
| plano | 630 | 748 | 116 | agente | |
| implementa | 770 | 920 | 116 | agente | |
| verifica | 941 | 1067 | 116 | agente | |
| evidencia | 905 | 1103 | 220 | gate | |
| release | 1139 | 1292 | 324 | gate | sim |

Selos: gate 1 em x=490 e gate 2 em x=1128, y=0; risco em x=985, y=294. "Roda em": x 351 a 1103, y=330, altura 66. Volta: centro em x=674, y=416.
Linhas (cor: pontos `x,y`; t = tracejada sem seta):
`humano: 391,54 430,54 430,116` · `agente: 509,157 560,157 560,96` · `humano: 640,54 689,54 689,116` · `agente: 748,157 768,157` · `agente: 920,157 939,157` · `gate: 1004,198 1004,220` · `gate: 1103,261 1175,261 1175,96` · `humano: 1251,94 1251,322` · `harness t: 430,198 430,329` · `harness t: 689,198 689,329` · `harness t: 845,198 845,329` · `humano: 1216,406 1216,428 313,428 313,96`

CSS da amostra, já ajustado e provado no protótipo (12 px no mínimo, classes sob `.fluxo`):

```css
:root { --fluxo-humano:#a3218e; --fluxo-agente:#4c3fc4; --fluxo-gate:#17723c; --fluxo-harness:#8a5a00; --fluxo-sobre:#ffffff; --fluxo-faixa:#f4f4f6; --fluxo-caixa:#ffffff; --fluxo-linha:#5b5b66; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --fluxo-humano:#e879d9; --fluxo-agente:#a493ff; --fluxo-gate:#4ade80; --fluxo-harness:#f0b429; --fluxo-sobre:#14060f; --fluxo-faixa:#141418; --fluxo-caixa:#1c1c22; --fluxo-linha:#8b8b96; } }
:root[data-theme="dark"] { --fluxo-humano:#e879d9; --fluxo-agente:#a493ff; --fluxo-gate:#4ade80; --fluxo-harness:#f0b429; --fluxo-sobre:#14060f; --fluxo-faixa:#141418; --fluxo-caixa:#1c1c22; --fluxo-linha:#8b8b96; }
.fluxo{background:var(--color-subtle);border:1px solid var(--color-border);border-radius:8px;padding:10px 12px}
.fluxo .fluxo-olho{margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--fluxo-humano)}
.fluxo h2{margin:2px 0 8px;font-size:20px}
.fluxo h2 span{color:var(--fluxo-humano)}
.fluxo .fluxo-palco{position:relative;height:446px}
.fluxo .fluxo-faixa{position:absolute;left:0;right:0;height:98px;background:var(--fluxo-faixa);border-radius:8px;border-left:3px solid var(--c)}
.fluxo .fluxo-faixa b{position:absolute;left:12px;top:32px;font-size:15px}
.fluxo .fluxo-faixa small{position:absolute;left:12px;top:52px;color:var(--color-muted);font-size:12px;max-width:120px}
.fluxo .fluxo-linhas{position:absolute;inset:0;pointer-events:none;overflow:visible}
.fluxo .fluxo-no{position:absolute;height:82px;display:flex;flex-direction:column;justify-content:center;gap:1px;text-align:left;padding:4px 8px;
  background:var(--fluxo-caixa);border:1.5px solid var(--c);border-radius:8px;cursor:pointer;container-type:inline-size;font-size:12px}
.fluxo .fluxo-no strong{font-size:13.5px;line-height:1.15}
.fluxo .fluxo-no .fluxo-sub{color:var(--color-muted);font-size:12px;line-height:1.15}
.fluxo .fluxo-no .fluxo-num{font-size:12px;line-height:1.1;margin-top:2px}
.fluxo .fluxo-no .fluxo-num b{font-size:16px;font-variant-numeric:tabular-nums;margin-right:3px}
.fluxo .fluxo-no .fluxo-num.fluxo-sem{color:var(--color-muted);font-style:italic}
.fluxo .fluxo-no:hover{border-width:3px;padding:2.5px 6.5px}
.fluxo .fluxo-no[aria-expanded="true"]{border-width:3px;padding:2.5px 6.5px}
.fluxo .fluxo-no.fluxo-cheio{background:var(--c);color:var(--fluxo-sobre)}
.fluxo .fluxo-no.fluxo-cheio .fluxo-sub,.fluxo .fluxo-no.fluxo-cheio .fluxo-num.fluxo-sem{color:var(--fluxo-sobre)}
.fluxo .fluxo-portao{position:absolute;font-size:12px;font-weight:700;letter-spacing:.06em;background:var(--c);color:var(--fluxo-sobre);border-radius:99px;padding:1px 8px;white-space:nowrap;text-transform:uppercase}
.fluxo .fluxo-roda{position:absolute;display:grid;grid-template-columns:auto repeat(4,1fr);gap:6px;align-items:center;border:1px dashed var(--fluxo-harness);border-radius:8px;padding:6px;height:66px}
.fluxo .fluxo-roda>i{font-style:normal;font-size:12px;font-weight:700;color:var(--fluxo-harness);letter-spacing:.08em;max-width:46px}
.fluxo .fluxo-roda div{border:1px solid var(--color-border);border-radius:6px;padding:3px 6px;background:var(--fluxo-caixa);height:52px;overflow:hidden}
.fluxo .fluxo-roda strong{display:block;font-size:12px}
.fluxo .fluxo-roda span{display:block;font-size:12px;line-height:1.15;color:var(--color-muted)}
.fluxo .fluxo-selo{position:absolute;font-size:12px;border:1px solid var(--fluxo-gate);color:var(--fluxo-gate);background:var(--color-subtle);border-radius:99px;padding:0 7px;white-space:nowrap}
.fluxo .fluxo-volta{position:absolute;transform:translateX(-50%);background:var(--color-subtle);border:1.5px solid var(--fluxo-humano);border-radius:99px;padding:4px 12px;font-size:12px;cursor:pointer;white-space:nowrap}
.fluxo .fluxo-volta b{margin-left:6px;font-variant-numeric:tabular-nums}
.fluxo .fluxo-pe{display:flex;gap:16px;align-items:center;border-left:4px solid var(--fluxo-humano);padding:4px 10px;margin-top:6px;font-size:12px}
.fluxo .fluxo-pe p{margin:0}
.fluxo .fluxo-pe .fluxo-frase{font-size:15px;flex:none;max-width:52%}
.fluxo .fluxo-pe .fluxo-frase em{font-style:normal;font-weight:700;color:var(--fluxo-humano)}
.fluxo .fluxo-pe .fluxo-frase s{text-decoration:none;color:var(--color-muted)}
.fluxo .fluxo-pe small{display:block;color:var(--color-muted);letter-spacing:.06em}
.fluxo .fluxo-lista{margin-top:8px;border:1.5px solid var(--color-muted);border-radius:8px;padding:8px 12px}
.fluxo .fluxo-lista h3{margin:0 0 4px;font-size:14px;display:flex;justify-content:space-between}
.fluxo .fluxo-lista ul{margin:0;padding-left:18px}
.fluxo .fluxo-lista button{background:none;border:1px solid var(--color-muted);border-radius:6px;cursor:pointer;font-size:12px}
.fluxo .fluxo-ico{width:14px;height:14px;vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.8}
@container (max-width:118px){.fluxo .fluxo-ico{display:none}}
.fluxo{margin:12px 0}
.fluxo .fluxo-cab{display:flex;justify-content:space-between;gap:8px;align-items:center}
.fluxo .fluxo-recolhe{min-height:32px}
.fluxo .fluxo-portao{top:0;--c:var(--fluxo-humano)}
@media (max-width:1199px){.fluxo button:not(.fluxo-no):not(.fluxo-volta){min-height:44px}}
.fluxo .fluxo-pe{flex-wrap:wrap}
.fluxo h2{overflow-wrap:anywhere}
/* tela estreita: o desenho rola dentro do bloco, a página não */
@media (max-width:899px){.fluxo .fluxo-rola{overflow-x:auto}.fluxo .fluxo-palco{min-width:860px}.fluxo .fluxo-pe .fluxo-frase{max-width:100%;flex:1 1 100%}}
.fluxo small{font-size:12px}
```

## Goal
O dono vê acima dos cartões onde há trabalho e abre a lista de cada etapa.

## Bordas
- entrada: factory do endereço (eval_2, FL-4)
- legado: etapa sem fonte mostra "sem dado" e leitura incompleta, "parcial" (eval_2, FL-2)
- colisao: fichas não se cobrem; uma lista aberta por vez (eval_2, FL-6, FL-3)
- tempo: n/a — a hora vem pronta e usa as funções de `format.ts`
- falha: resposta 500 não derruba os cartões (eval_2, FL-5)
- real: n/a — a tela é olhada na prévia, lado a lado com a imagem

## Success Criteria

```bash
# eval_1: tipos e unidade
eval_1() {
  set -o pipefail
  timeout 110 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 110 npx vitest run tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts tests/unit/docs.spec.ts tests/unit/factories-cartoes-leves.spec.ts tests/unit/factories-tela.spec.ts 2>&1 | tail -40
}

# eval_2: a tela; o build fora da trava
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/fluxo.spec.ts tests/e2e/factories.spec.ts tests/e2e/factories-cartoes-leves.spec.ts tests/e2e/factories-idioma.spec.ts tests/e2e/factories-periodo.spec.ts tests/e2e/factories-e-numeros.spec.ts tests/e2e/periodo-factories.spec.ts tests/e2e/atalhos.spec.ts -g "FIE-2:|FL-|FT-(1|2|8|9):|CL-(7|8) |FIE-1:|AL-5:|FPE-1:|AS-8 |PF-2 " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, tabelas de idioma e documentos"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 100
  - id: eval_2
    description: "posição, textos, números, lista, filtro, erro, duas larguras e recolher"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7]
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
  required_tools: [git, bash]
  timeout_minutes: 30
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

Reverter o merge da folha; não há dado nem esquema.

## Papéis
- supervisor: Otto | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- cor fixa em `.tsx`; `dangerouslySetInnerHTML`; biblioteca nova de gráfico
- número escrito no desenho que não venha da resposta
- editar teste para passar

## Do-Not-Touch
- `cvg/`
- `src/server/`
- `src/app/`
- `src/lib/fluxo.ts`
- `config/`

## Open Questions
(none)
