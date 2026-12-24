---
id: T-20261222-logo-acende
title: "O logo do alto acende com o mouse e fica aceso até o clique"
titulo: "Logo que acende"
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
  - src/components/Marca.tsx
  - src/components/marca.css
  - src/lib/tema.ts
  - src/app/layout.tsx
creates_paths:
  - tests/e2e/logo-acende.spec.ts
source_note: "F18a logo-acende"
created: 2026-12-24T03:05:09Z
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
accepted_at: 2026-12-24T03:25:30Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/logo-acende.spec.ts
signed_off: true
signed_off_by: supervisor:Clara
signed_off_at: 2026-12-24T03:10:03Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c8e8f3106041d586ffe3bb1d3ed0d6e7448802ebe0896e912c8dbfa4931857d3
accepted_tier: 1
accepted_attempt_id: decacaa5-19b0-4057-8543-11604aa09de8
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c8e8f3106041d586ffe3bb1d3ed0d6e7448802ebe0896e912c8dbfa4931857d3
acceptance_record_digest: sha256:f2bb8a7c674e529ade00b1f209254055ddc5868f8dc8384dab89a0fe27159089
---
Papel: worker Caio | especialista-telas.

# O logo do alto acende com o mouse e fica aceso até o clique

## Pedido do dono
"podemos deixar o logo um pouco maior, e quando passa o mouse em cima, a estrela principal brilha em cores claras, forte, e outras estrelas aparecem, talvez numa constelação famosa que CAIBA adequadamente no tamanho do logo na página" (23/12, 19h24)

"a pessoa passa o mouse, ele acende e fica. se clicar, ele apaga" (23/12, 23h29)

Hoje o logo do alto não faz nada com o mouse em cima. O desenho abaixo já foi aprovado e medido na barra de verdade. O nome leva ao Dashboard por outro pedido do dono, e continua levando.

## Behavior
- **B-1** — Apagado, o logo é um pouco maior que o de hoje: ícone de 24 px e nome 16/600 a partir de 721 px de largura (13 px no celular), na altura das abas, e nenhuma estrela da constelação à vista [pedido: "podemos deixar o logo um pouco maior"]
- **B-2** — O mouse em cima acende: a luneta sobe um pouco, a estrela cresce, gira e brilha com um halo claro, nos dois temas, e as cinco estrelas da Cassiopeia aparecem uma por vez acima do nome, a 3 px ou mais do topo das maiúsculas e a 2 px ou mais da borda; a barra não muda de altura nem rola [pedido: "a estrela principal brilha em cores claras, forte, e outras estrelas aparecem"]
- **B-3** — Sem o mouse ele continua aceso, também em outra página e ao recarregar: o servidor já manda a página com ele aceso, sem piscar. A estrela fica cheia; o halo descansa em 60% e a constelação em 70%, porque agora eles não saem da tela [pedido: "ele acende e fica"]
- **B-4** — O clique apaga, em 200 ms, e leva ao Dashboard sem recarregar a página; se já está no Dashboard, só apaga, e o período escolhido continua. Com o mouse ainda em cima, ou com uma tecla apertada depois, ele segue apagado: só acende de novo quando o mouse sai e volta [pedido: "se clicar, ele apaga"]
- **B-5** — Com o foco do teclado só a estrela acende; com movimento reduzido, acende na hora, sem girar nem crescer; o toque não acende; até 379 px não há constelação [pedido: "a pessoa passa o mouse, ele acende"]

## Onde mexer (arquivo e função)
Quatro arquivos, e o código já está pronto. Nos dois primeiros, troque o conteúdo inteiro por este, sem mudar nada:

`src/components/Marca.tsx`
```tsx
"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { abaDe } from "./ThemeButton";
import { COOKIE_LOGO } from "@/lib/tema";
import "./marca.css";

/** O ícone do painel (o mesmo desenho de `app/icon.svg`) e o nome, que levam ao começo. Os desenhos são enfeite: o nome já diz o que é. O mouse em cima acende o logo, e ele fica aceso, também nas outras páginas (o cookie), até um clique. O `Link` troca de página sem recarregar: recarregada com o mouse ainda em cima, a página acenderia de novo o logo que o clique apagou. */
export function Marca({ inicial }: { inicial: boolean }) {
  const [acesa, setAcesa] = useState(inicial);
  const noDashboard = abaDe(usePathname(), useSearchParams().has("run")) === "Dashboard";
  const muda = (agora: boolean) => {
    document.cookie = `${COOKIE_LOGO}=1; path=/; max-age=${agora ? 31536000 : 0}; samesite=lax`;
    setAcesa(agora);
  };
  return (
    <strong>
      <Link
        className="marca"
        href="/"
        prefetch={false}
        data-acesa={acesa || undefined}
        onPointerEnter={(e) => {
          // o toque não acende: não há mouse para passar
          if (e.pointerType === "mouse") muda(true);
        }}
        onClick={(e) => {
          muda(false);
          // o clique do mouse larga o foco: com ele preso aqui, a próxima tecla acenderia a estrela
          if (e.detail > 0) e.currentTarget.blur();
          // já no Dashboard o clique só apaga: o período escolhido continua
          if (noDashboard) e.preventDefault();
        }}
      >
        <svg className="marca-icone" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <defs>
            <radialGradient id="marca-miolo"><stop className="miolo-1" offset="0" /><stop className="miolo-2" offset=".55" /><stop className="miolo-3" offset="1" /></radialGradient>
            <radialGradient id="marca-noite"><stop className="noite-1" offset="0" /><stop className="noite-2" offset=".28" /><stop className="noite-3" offset=".6" /><stop className="noite-4" offset="1" /></radialGradient>
            <radialGradient id="marca-dia"><stop className="dia-1" offset="0" /><stop className="dia-2" offset=".45" /><stop className="dia-3" offset="1" /></radialGradient>
          </defs>
          <g className="halo"><circle cx="27" cy="6" r="13" fill="url(#marca-noite)" /><circle cx="27" cy="6" r="16.25" fill="url(#marca-dia)" /></g>
          <g className="luneta"><rect x="4" y="11" width="20" height="8" rx="2" /><path d="M19 11V19" /></g>
          <path d="M15 19V23.5M15 23.5 8.5 29.5M15 23.5 21.5 29.5" />
          <g className="estrela"><path d="M27 2.3 28.2 5 31 6 28.2 7 27 9.7 25.8 7 23 6 25.8 5Z" /><path className="acesa" d="M27 2.3 28.2 5 31 6 28.2 7 27 9.7 25.8 7 23 6 25.8 5Z" /></g>
        </svg>
        <span className="marca-nome">Agent Observatory</span>
        <svg className="marca-ceu" viewBox="0 -12 160 24" aria-hidden="true" focusable="false">
          <path className="mira" d="M24.6 1.4 34.5-7.3" />
          <path className="v2" d="M36-8.3 46-3.3" /><path className="v3" d="M46-3.3 57-5.8" /><path className="v4" d="M57-5.8 64 .5" /><path className="v5" d="M64 .5 75-4.3" />
          <circle className="v1" cx="36" cy="-8.3" r="1.1" /><circle className="v2" cx="46" cy="-3.3" r="1.4" /><circle className="v3" cx="57" cy="-5.8" r="1.7" /><circle className="v4" cx="64" cy=".5" r="1.9" /><circle className="v5" cx="75" cy="-4.3" r="1.8" />
        </svg>
      </Link>
    </strong>
  );
}
```

`src/components/marca.css`
```css
/* o ícone e o nome no alto (F50, F59): ícone de 24 px na cor do texto, com a estrela dourada, a 8 px do nome. O mouse em cima acende o logo (`data-acesa`, em Marca.tsx) e ele fica aceso até o clique: a luneta sobe um pouco, a estrela brilha e a Cassiopeia (o "W") aparece acima do nome, uma estrela por vez; ao apagar, tudo volta em 200 ms. Com o foco do teclado fica só a estrela: a constelação cruzaria o anel. Só transições: quem apaga no meio volta do ponto em que está */
header.top .marca { position: relative; gap: 8px; vertical-align: top; }
.marca-nome { font-weight: 600; }
.marca-icone { display: block; flex: none; width: 24px; height: 24px; overflow: visible; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.marca .luneta { transform: rotate(-30deg); transform-origin: 14px 15px; }
.marca .estrela { fill: light-dark(#b7791f, #ffd166); stroke: none; transform-origin: 27px 6px; }
.marca .acesa { fill: url(#marca-miolo); stroke: light-dark(#8a5e00, transparent); stroke-width: .9; opacity: 0; }
.marca .halo { stroke: none; opacity: 0; transform: scale(.4); transform-origin: 27px 6px; pointer-events: none; }
.marca-ceu { position: absolute; left: 0; bottom: 50%; width: 160px; height: 24px; pointer-events: none; color: light-dark(#3f3f46, #f4f4f5); }
.marca-ceu circle { fill: currentColor; opacity: 0; transform: scale(.6); transform-box: fill-box; transform-origin: center; }
.marca-ceu path { fill: none; stroke: currentColor; opacity: 0; }
.marca-ceu .mira { stroke-dasharray: 1.5 2; }
/* cada tema tem o seu miolo e o seu halo; o halo do outro tema fica transparente */
.marca .miolo-1 { stop-color: light-dark(#ffc21a, #fff); } .marca .miolo-2 { stop-color: light-dark(#ffc21a, #fffbe6); } .marca .miolo-3 { stop-color: light-dark(#ffc21a, #ffe89a); }
.marca .noite-1 { stop-color: light-dark(transparent, rgb(255 246 200 / .95)); } .marca .noite-2 { stop-color: light-dark(transparent, rgb(255 214 102 / .55)); } .marca .noite-3 { stop-color: light-dark(transparent, rgb(127 216 255 / .2)); } .marca .noite-4 { stop-color: light-dark(transparent, rgb(127 216 255 / 0)); }
.marca .dia-1 { stop-color: light-dark(rgb(255 171 0 / .85), transparent); } .marca .dia-2 { stop-color: light-dark(rgb(255 171 0 / .5), transparent); } .marca .dia-3 { stop-color: light-dark(rgb(255 171 0 / 0), transparent); }
.marca:is([data-acesa], :focus-visible) .acesa { opacity: 1; }
.marca:is([data-acesa], :focus-visible) .halo { opacity: 1; transform: none; }
.marca[data-acesa]:not(:focus-visible) .marca-ceu path { opacity: .45; }
.marca[data-acesa]:not(:focus-visible) .marca-ceu .mira { opacity: .4; }
.marca[data-acesa]:not(:focus-visible) .marca-ceu circle { opacity: .92; transform: none; }
/* aceso ele fica na tela o tempo todo: sem o mouse em cima, o halo e a constelação descansam mais fracos, e a estrela continua cheia */
.marca[data-acesa]:not(:hover, :focus-visible) .halo { opacity: .6; }
.marca[data-acesa]:not(:hover, :focus-visible) .marca-ceu { opacity: .7; }
/* o movimento; com movimento reduzido, o brilho e as estrelas aparecem na hora, sem girar nem crescer */
@media (prefers-reduced-motion: no-preference) {
  .marca-icone, .marca :is(.luneta, .estrela, .acesa, .halo), .marca-ceu, .marca-ceu :is(circle, path) { transition: transform .2s ease-out, opacity .2s ease-out; }
  .marca:is([data-acesa], :focus-visible) :is(.marca-icone, .luneta, .estrela, .acesa) { transition: transform .4s cubic-bezier(.3, .7, .2, 1), opacity .4s cubic-bezier(.3, .7, .2, 1); }
  .marca:is([data-acesa], :focus-visible) .marca-icone { transform: scale(1.06); }
  .marca:is([data-acesa], :focus-visible) .luneta { transform: rotate(-34deg); }
  .marca:is([data-acesa], :focus-visible) .estrela { transform: translate(1.6px, -1.5px) scale(1.3) rotate(25deg); }
  /* a curva passa do ponto e volta: é o pulso do brilho, uma vez só */
  .marca:is([data-acesa], :focus-visible) .halo { transition: transform .75s cubic-bezier(.3, 2.6, .5, 1), opacity .4s ease-out; }
  .marca[data-acesa]:not(:focus-visible) .marca-ceu :is(circle, path) { transition: opacity .22s ease-out var(--vez), transform .22s ease-out var(--vez); }
}
.marca-ceu .mira { --vez: .08s; } .marca-ceu .v1 { --vez: .12s; } .marca-ceu .v2 { --vez: .19s; } .marca-ceu .v3 { --vez: .26s; } .marca-ceu .v4 { --vez: .33s; } .marca-ceu .v5 { --vez: .4s; }
/* no celular o nome segue com 13 px, senão o tema desce para outra linha */
@media (min-width: 721px) { .marca-nome { font-size: 16px; } }
/* onde não há lugar para o nome fica só o ícone, sem a constelação, e o nome continua para quem ouve a tela: até 379 px */
@media (max-width: 379px) {
  header.top .marca { justify-content: center; width: 44px; }
  .marca-nome { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .marca-ceu { display: none; }
}

/* o ícone tomou lugar da barra: de 721 a 1240 px as abas ficam mais juntas, e onde ainda faltar lugar só elas rolam; o idioma e o tema nunca ficam cortados */
@media (min-width: 721px) and (max-width: 1240px) {
  header.top:has(.marca) { column-gap: 12px; }
  header.top:has(.marca) nav { gap: 1px; min-width: 0; margin: 0 -4px; padding: 6px 4px; overflow-x: auto; scrollbar-width: none; }
}
```

`src/lib/tema.ts`: logo abaixo da linha `export const COOKIE_TEMA = "obs-tema";`, acrescente:
```ts
/** Nome do cookie do logo aceso: existe enquanto ele está aceso (`Marca`). */
export const COOKIE_LOGO = "obs-logo";
```

`src/app/layout.tsx`: só duas trocas, o resto fica como está:
- na linha que importa de `@/lib/tema`, acrescente `COOKIE_LOGO`: `import { COOKIE_LOGO, COOKIE_TEMA, lerTema } from "@/lib/tema"`
- `<Marca />` vira `<Marca inicial={jar.has(COOKIE_LOGO)} />` (`jar` já existe ali)

## Armadilhas
- O código é o da amostra aprovada: não reescreva, não renomeie classe, não arredonde número. Uma medida diferente muda o desenho.
- Nada de `@keyframes`: uma animação cortada no meio fazia o halo encolher de repente ao apagar. A curva da transição do halo já faz o pulso.
- O `Link` do Next não é enfeite: com um `<a>` comum o clique recarrega a página com o mouse ainda em cima, e o logo acende de novo sozinho. `prefetch={false}` fica: sem ele, cada página pediria o Dashboard ao servidor.
- As três linhas do clique têm motivo: sem o `blur`, a primeira tecla depois do clique acende a estrela pelo foco; sem o `preventDefault` no Dashboard, o endereço perde o período e a tela não.
- `COOKIE_LOGO` fica em `src/lib/tema.ts`, e não em `Marca.tsx`: o layout é de servidor e não lê constante de arquivo `"use client"`.
- `vertical-align: top` no link é o que mantém o logo na altura das abas; sem ele o nome maior sobe 0,8 px.
- `npm run build` regrava `next-env.d.ts`: não leve essa mudança no commit.

## Context
Os testes já estão no repositório: `tests/e2e/logo-acende.spec.ts` (LA-1 a LA-3). Três testes antigos já vieram ajustados: IC-2 (`idioma-do-pais`) espera o ícone de 24 px; V4 (`visual-geral`) e T5 (`tokens-tema`) aceitam que só as peças do logo se mexam.

## Goal
O mouse acende o logo, ele fica aceso em todas as páginas, e o clique apaga; o resto da barra não muda.

## Mensagens esperadas na base
- LA-1: "1248 dark: parado", com `icone: "20px"` e `nome: "14px 700"`.
- LA-2: "o mouse acende", com `estrela: []`.
- LA-3: "teclado: a constelação cruzaria o anel do foco", com `estrela: []`.
- IC-2: `icone: [20, 20]` onde se espera `[24, 24]`. V4 e T5 passam na base e com o logo novo.

## Rótulos
(nenhum texto novo)

## Bordas
- entrada: mouse, teclado e toque (LA-1 a LA-3, eval_2)
- legado: o nome continua levando ao Dashboard (LA-2 e PI-1, eval_2), e as proibições de animação valem para todo o resto da tela (V4 e T5, eval_2)
- colisao: barra de uma e de duas linhas, com o nome maior (LA-1 a 1248 e a 984, eval_2)
- tempo: acender e apagar rápido não deixa estrela perdida, e nem o mouse que ficou em cima nem uma tecla depois do clique acendem de novo (LA-2, eval_2)
- falha: sem mouse ou com movimento reduzido o logo continua inteiro (LA-3, eval_2)
- real: janelas de 1248, 984, 390 e 360 px, nos dois temas (LA-1 e LA-3, eval_2)

## Success Criteria

```bash
# eval_1: tipos e as varreduras estáticas e de idioma
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: o logo na tela
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/logo-acende.spec.ts tests/e2e/idioma-do-pais.spec.ts tests/e2e/tokens-tema.spec.ts tests/e2e/pagina-inicial.spec.ts -g "LA-|IC-2:|T5:|PI-1:"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, proibições de src e tradução"
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "o logo na tela: apagado, aceso, em outra página, depois do clique, teclado, movimento reduzido, toque e janela estreita"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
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
- supervisor: Clara | agentspec:architect:genai-architect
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
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
