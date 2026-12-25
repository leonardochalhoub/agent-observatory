---
id: T-20261222-agile-agenda-e
title: "Sprint na aba Agile: a agenda com os rituais sugeridos"
titulo: "Agenda da sprint com os rituais sugeridos"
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
  - src/components/Agile.tsx
  - src/components/ComoTrabalhamos.tsx
  - src/components/format.ts
  - src/i18n/agile.json
creates_paths:
  - src/lib/rituais.ts
  - src/server/agile/rituais.ts
  - src/app/api/agile/rituais/route.ts
  - src/components/AgendaDaSprint.tsx
  - src/components/agenda.css
source_note: "F18a agile-agenda"
created: 2026-12-25T07:38:30Z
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
accepted_at: 2026-12-25T09:02:41Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-25T08:50:41Z
signed_off_sig: hmac-sha256-v3:705d1b9b:9e26c7a01ef8a727f93c1ac1fbe91f5b9601f70441e317dda945021e21bc9910
accepted_tier: 1
accepted_attempt_id: 048daf05-1a38-459d-91a9-79d9097d2954
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:9e26c7a01ef8a727f93c1ac1fbe91f5b9601f70441e317dda945021e21bc9910
acceptance_record_digest: sha256:08811c34cd994b75ed29b514c4b4c8f087b5c44fb85a8656e3ceb5f7851e34d1
---
Papel: worker Bia | especialista-telas.

# A agenda da sprint com os rituais sugeridos (tarefa 303, folha única de 5 pontos)

## Success Criteria

```bash
# eval_1 (até 2 min): tipos e unidade (regra dos rituais, feriados, registro, recusas, textos e proibições de src).
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && timeout 120 nice -n 10 npm run typecheck 2>&1 | tail -40 && timeout 120 nice -n 10 npx vitest run tests/unit/agenda-rituais.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: a agenda e a barra da 302 no navegador. O build roda fora da trava; cada `npx playwright` tem no máximo 3 min, dentro dela.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib:${LD_LIBRARY_PATH:-}"
  timeout 600 npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx playwright test tests/e2e/agenda.spec.ts tests/e2e/agile-epicos.spec.ts -g "AG-[0-9]+ [BD]|AG-5 A|AG-[23] [(]" --workers=2 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, regra dos rituais, feriados, registro, recusas, textos e proibições de src (unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: false
    expected_duration_sec: 100
  - id: eval_2
    description: "agenda na tela: cartões nos dias certos, sugestão com razão, teclado, três idiomas, dois temas, 1272 × 649 e 390 × 844, geometria da amostra; a barra da 302 segue"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10]
    terminal: true
    expected_duration_sec: 480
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
eval_2
eval_1
```

## Pedido do dono

- "Uma sprint precisa estar integrada ao calendário, com os rituais do Scrum como Dailies, Reviews, Planning e outras." (pedido do dono, 24/12/2026)
- "A cada sprint, nosso algoritmo sugere os rituais padrão mínimos, e às vezes pode sugerir outro ritual" (pedido do dono, 24/12/2026)
- "Faça uma agenda linda para nós no Agile" (pedido do dono, 24/12/2026)

## Ciclo anterior

- causa: dois casos de teste com a cena errada, não rodados antes contra código; contrato sem o CSS da amostra
- correcao: teste rodado contra o código, amostra copiada no contrato, AG-10 prova o aspecto
- skill: task-spec

## Goal

Ver a sprint num calendário de duas semanas, com os rituais já no lugar: Planning, Daily, Review e Retrospectiva nos dias certos, e uma sugestão de Refinamento com a razão, que só entra se o dono aceitar. A agenda cabe em 1272 × 649 com o rodapé, funciona pelo teclado e segue idioma, tema e números do painel.

## Contexto

- `src/lib/sprint.ts` (302): calendário ISO. `sprintDoAno`, `sprintDe`, `proximaSprint`, `diaDeSP`. As contas de CAL-* já estão em `tests/unit/sprints.spec.ts`; esta folha não as muda.
- `src/server/agile/sprints.ts` (302): `sprints.jsonl`, só cresce; `estadoDasSprints(factory, agora)` dá a sprint aberta (`aberta`) e a que Iniciar começa (`proxima`). A agenda mostra a sprint `aberta` quando há, senão a `proxima`.
- `src/server/agile/registro.ts`: `pasta()` lê `OBS_AGILE` a cada chamada. O arquivo novo, `rituais.jsonl`, fica nessa pasta.
- `src/app/api/agile/sprints/route.ts` (302): o padrão da rota: `lePedido` (origem e JSON), `avisaGravacao()` depois de gravar, erro sem caminho.
- `src/components/Agile.tsx`: `Resumo` recebe `SprintBarra` como `children` (302). A árvore de histórias é o corpo da aba. A barra fica no topo nas duas visões.
- `src/components/format.ts`: `numero`, `minutos`, `diaCurto`, `contagem`. Número e data só saem daqui.
- `src/lib/medidas.ts`: nenhum número desta folha é mediana; por isso não há p90, p99 nem n.
- Amostra aprovada na tarefa 300 (`amostra-agile.html`, fora do repositório; abrir com `?tela=agenda&lang=&theme=`). O desenho se copia (grade, cartão, legenda, gaveta, lista do celular), não se refaz.

## B-9 — o aspecto é o da amostra (o que falta neste ciclo)

O código do ciclo anterior é posto na sua pasta e passa em AG-1 a AG-9. Falta o desenho: mude `agenda.css` e a marcação de `AgendaDaSprint.tsx` para ficar igual à amostra aprovada abaixo, até o AG-10 passar sem quebrar os outros. [pedido: "Faça uma agenda linda para nós no Agile"] Prova: AG-10.

- A grade é UMA caixa (`data-testid="agenda-grade"`): borda 1px, raio 14px, colunas `44px repeat(5,minmax(0,1fr)) 8px repeat(5,minmax(0,1fr))`, linhas de hora na coluna, altura que sobra (sem rolar em 1272 × 649).
- Cabeçalho do dia: "seg 14" (número em negrito) e, embaixo, a data "14/12" nas segundas; no feriado, "feriado nacional". O dia de hoje (relógio do servidor) leva a classe `hoje` no `[data-cab]`. A data sai de `format.ts`.
- Cartão: borda 1px nos quatro lados e 4px à esquerda na cor do tipo, raio 6px, fundo no tom do tipo. Cartão com menos de 45 min mostra uma linha só, "09:30 Daily".
- Legenda (`.agenda-legenda`) e as duas notas vêm ABAIXO da grade; o `role="status"` continua dentro da `section`.
- Variáveis da amostra para tokens do painel: `--sub`=`--color-subtle`, `--line`=`--color-border`, `--ink`=`--color-ink`, `--muted`=`--color-muted`, `--plan`=`--criado`, `--review`=`--ok`, `--retro`=`--espera`, `--daily`=`--run-c`, `--refino`=`--semres`. Sem cor fixa.
- Não há arraste nem "+ Ritual" (tarefa 304): ignore essas regras.

CSS da amostra:

```css
.agenda{flex:1;min-height:0;display:grid;grid-template-columns:44px repeat(5,minmax(0,1fr)) 8px repeat(5,minmax(0,1fr));grid-template-rows:36px minmax(0,1fr);background:var(--sub);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.dia-cab{grid-row:1;border-bottom:1px solid var(--line);text-align:center;font-size:12px;line-height:16px;padding-top:2px;white-space:nowrap;overflow:hidden}
.dia-cab b{color:var(--ink);font-size:13px}
.dia-cab.hoje{box-shadow:inset 0 3px 0 var(--run)}.dia-cab.hoje b{background:var(--ink);color:var(--canvas);border-radius:999px;padding:0 7px}
.horas{grid-row:2;position:relative;font-size:11px;color:var(--muted)}
.horas span{position:absolute;right:6px;transform:translateY(-50%)}.horas span:first-child{transform:none}
.dia{grid-row:2;position:relative;border-left:1px solid var(--grid);background:repeating-linear-gradient(to bottom,transparent 0 calc(100%/9 - 1px),var(--grid) calc(100%/9 - 1px) calc(100%/9))}
.dia.feriado{background:repeating-linear-gradient(45deg,transparent 0 7px,var(--grid) 7px 9px)}
.dia.alvo{box-shadow:inset 0 0 0 2px var(--run)}
.meio{grid-row:1/3;background:var(--canvas)}
.ev{--c:var(--outro);position:absolute;display:block;text-align:left;overflow:hidden;min-height:20px;padding:0 4px 0 7px;border:1px solid color-mix(in srgb,var(--c) 55%,transparent);border-left:4px solid var(--c);background:color-mix(in srgb,var(--c) 14%,var(--sub));border-radius:6px;font-size:11.5px;line-height:17px;color:var(--ink);touch-action:none;cursor:grab;user-select:none}
.ev b{font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ev small{display:block;font-size:11px;color:var(--muted);white-space:nowrap}
.ev.arrasta{cursor:grabbing;box-shadow:0 8px 22px rgb(0 0 0/.35);z-index:5;opacity:.92}
.ev.cancel{border-style:dashed;background:transparent;color:var(--muted)}.ev.cancel b{text-decoration:line-through}
.lista{display:none}
.legenda{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--muted)}
.legenda i{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--c);margin-right:5px}
@media (min-width:901px) and (min-height:600px){body{height:100svh;overflow:hidden}}
@media (max-width:900px){
 button,select,input{min-height:44px}
 header.top{gap:4px 8px;padding:4px 12px}.marca{font-size:13px}#idiomas button{padding:0 6px}#tema{min-width:44px}.tema-nome{display:none}header.top .sp{flex:1}
 header.top nav{order:3;flex:1 0 100%;overflow-x:auto}
 header.top nav span{padding:8px 6px;font-size:13px}
 .agenda,.dica{display:none}
 .lista{display:grid;gap:8px}
 .lista section{background:var(--sub);border:1px solid var(--line);border-radius:12px;padding:8px 10px;display:grid;gap:6px}
 .lista h3{font-size:13px;color:var(--ink)}
 .lista .ev{position:static;width:100%;min-height:44px;cursor:pointer;font-size:13px;padding:4px 8px;touch-action:auto}
 .quadro{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;min-height:420px}
```

Marcação da amostra (referência):

```js
const rotulo=e=>`${nome(e)}, ${sem(e.d)} ${dm(e.d)}, ${hm(e.ini)}–${hm(e.ini+e.dur)}${e.cancel?", "+t("cancelado"):""}`;
function cartao(e,pos){
 return `<button class="ev ${e.cancel?"cancel":""}" data-ev="${e.id}" style="--c:var(--${COR[e.tipo]});${pos||""}" aria-label="${h(rotulo(e))}" title="${h(rotulo(e))}">
 <b>${pos&&e.dur<45?hm(e.ini)+" ":""}${h(nome(e))}</b>${pos&&e.dur<45?"":`<small>${hm(e.ini)}–${hm(e.ini+e.dur)}</small>`}</button>`;
}
function agenda(){
 const cab=DIAS.map((_,i)=>`<div class="dia-cab ${i===HOJE?"hoje":""}" style="grid-column:${i<5?i+2:i+3}">${sem(i)} <b>${DIAS[i]}</b><br><span class="muted">${i===FERIADO?t("Natal")+" · "+t("feriado"):i===0||i===5?dm(i):"&nbsp;"}</span></div>`).join("");
 const corpo=DIAS.map((_,i)=>{const l=EVS.filter(e=>e.d===i),f=faixas(l);return `<div class="dia ${i===FERIADO?"feriado":""}" data-d="${i}" style="grid-column:${i<5?i+2:i+3}">${l.map(e=>{const [k,n]=f.get(e.id);return cartao(e,`top:${(e.ini-INI)/(FIM-INI)*100}%;height:${e.dur/(FIM-INI)*100}%;left:calc(${k/n*100}% + 2px);width:calc(${100/n}% - 4px)`)}).join("")}</div>`}).join("");
 const lista=[...DIAS.keys()].map(i=>{const l=EVS.filter(e=>e.d===i).sort((a,b)=>a.ini-b.ini);return l.length||i===FERIADO?`<section><h3>${sem(i)} ${dm(i)}${i===FERIADO?" · "+t("Natal")+" ("+t("feriado")+")":""}</h3>${l.map(e=>cartao(e)).join("")}</section>`:""}).join("");
 return `<div class="agenda"><div class="horas" style="grid-column:1">${Array.from({length:9},(_,i)=>`<span style="top:${i/9*100}%">${9+i}h</span>`).join("")}</div>${cab}<div class="meio" style="grid-column:7"></div>${corpo}</div>
 <div class="lista">${lista}</div>
 <div class="legenda">${Object.keys(COR).filter(k=>k!=="Outro").map(k=>`<span style="--c:var(--${COR[k]})"><i></i>${t(k)}${k==="Refinamento"?" ("+t("sugerido")+")":""}</span>`).join("")}<span class="sp"></span><span class="dica">${t("Arraste para mudar dia e hora. Teclado: setas movem, Enter abre, Delete cancela.")}</span></div>`;
}
```

## B-10 — o que falta neste ciclo (leia antes do resto; vale sobre o que o contrato disser diferente)

O código do ciclo anterior é posto na sua pasta e passa em AG-1 a AG-10. Falta: na visão Histórias, a 1272 × 649 em inglês, o segundo grupo de botões ("Visão da sprint") faz a linha do topo quebrar (página com 685 px). Apague `VisaoDaSprint` de `Agile.tsx` e ponha um terceiro botão "Agenda" no par que já existe, `VisoesDaAgile` (em `src/components/ComoTrabalhamos.tsx`): Épicos, Como trabalhamos, Agenda. "Épicos" é a visão de histórias; "Agenda" põe `?visao=agenda`; o grupo aparece também na visão Agenda. Tire de `agile.json` o texto que sobrar sem uso ("Visão da sprint", "Histórias" se só você o criou). Não mude a largura da busca. Não há como rodar o navegador aqui: não peça `npm run build` nem `playwright`.

## Behavior

- **B-1** — A sprint mostra o calendário de segunda a sexta das suas semanas: 10 dias na Sprint 26 (14/12 a 25/12) e 5 na Sprint 27 de 2026 (28/12 a 01/01). [pedido: "Uma sprint precisa estar integrada ao calendário"] Prova: RIT-1, RIT-8, RIT-11, AG-1, AG-7.
- **B-2** — Cada sprint nasce com Planning no primeiro dia útil (10:00, 2 h), Daily de 15 min em cada dia útil (09:30), e Review (14:00, 1 h) e Retrospectiva (16:00, 45 min) no último dia útil. [pedido: "com os rituais do Scrum como Dailies, Reviews, Planning e outras"] Prova: RIT-2, RIT-8, AG-1.
- **B-3** — Sábado, domingo e feriado nacional não recebem ritual. A lista de feriados é a do código, com datas fixas. 25/12 é feriado: a Review e a Retrospectiva da Sprint 26 vão a 24/12. Na Sprint 27 de 2026, 01/01 é feriado e a Review vai a 31/12. [pedido: "Uma sprint precisa estar integrada ao calendário"] Prova: RIT-3, RIT-4, AG-2.
- **B-4** — Com histórias abertas sem pontos da factory, aparece a sugestão de Refinamento na quarta da primeira semana da sprint mostrada, às 15:00, com 60 min, e a razão "N histórias abertas sem pontos seguem para a Sprint K". Antes do aceite, o cartão está como sugestão (`data-aceito="false"`). Sem histórias sem pontos, não há sugestão. [pedido: "às vezes pode sugerir outro ritual"] Prova: RIT-5, RIT-6, AG-3.
- **B-5** — Aceitar a sugestão é o único jeito de ela entrar na agenda. Aceitar, cancelar e desfazer acrescentam uma linha em `rituais.jsonl`; nada é apagado nem reescrito. Ação recusada não grava. [pedido: "nosso algoritmo sugere os rituais padrão mínimos"] Prova: RIT-9, RIT-10, AG-3, AG-6, AG-8.
- **B-6** — Os cartões nascem com as durações do R-4: Planning 2 h, Daily 15 min, Review 1 h, Retrospectiva 45 min, Refinamento 1 h. Editar a duração não está nesta folha (tarefa 304). [pedido: "com os rituais do Scrum como Dailies, Reviews, Planning e outras"] Prova: RIT-7, AG-4.
- **B-7** — A tela segue o idioma (pt, es, en), o tema (claro e escuro) e o padrão de números do painel. Tudo se faz pelo teclado: o botão Agenda abre a visão, Enter abre a sugestão, Esc fecha e devolve o foco. Em 1272 × 649 o rodapé cabe na janela; em 390 × 844 nada rola para o lado; nenhum cartão corta o texto. [pedido: "Faça uma agenda linda para nós no Agile"] Prova: AG-5, AG-6, idioma.spec, static.spec.
- **B-8** — O desenho é o da amostra: dez colunas em dois blocos de cinco, horas de 9h a 18h, cartão posicionado pela hora (o Planning das 10:00 começa a 11,1% da coluna), legenda e gaveta como na amostra. [pedido: "Faça uma agenda linda para nós no Agile"] Prova: AG-9. A nota 9 do Designer é externa (ver Sem prova).
- **B-9** — O aspecto é o da amostra: ver a seção "B-9" acima (caixa única, cartão com borda, Daily numa linha, hoje marcado, legenda embaixo). [pedido: "Faça uma agenda linda para nós no Agile"] Prova: AG-10.
- **B-10** — A visão Agenda é o terceiro botão do par Épicos / Como trabalhamos, e a visão Épicos segue cabendo em 1272 × 649 com o rodapé nos três idiomas. [pedido: "Faça uma agenda linda para nós no Agile"] Prova: AG-6, AG-7, e AG-2 e AG-3 de agile-epicos.

## Bordas

- entrada: sprint sem histórias não tem sugestão, e duas histórias abertas sem pontos mostram a sugestão (eval_1 RIT-6; eval_2 AG-1, AG-3)
- legado: `rituais.jsonl` inexistente é "nada aceito", e a primeira leitura não cria o arquivo (eval_1 RIT-9). Linha ilegível é ignorada e contada no log, sem conteúdo, como em `sprints.jsonl` (sem caso próprio nesta folha, ver Sem prova)
- colisao: aceitar de novo é `ja-aceita`, cancelar sem aceite é `nao-aceita`, desfazer sem nada é `nada-a-desfazer`, e as três recusas não gravam (eval_1 RIT-9, RIT-10)
- tempo: 23:30 de 25/12 em São Paulo ainda é da Sprint 26 (eval_1 RIT-11); horário UTC-3 fixo, 10:00 de 14/12 é 13:00 UTC (eval_1 RIT-8); Sprint 27 de uma semana tem cinco colunas (eval_1 RIT-1; eval_2 AG-1)
- falha: n/a — o registro só acrescenta linhas, e a rota copia o padrão de `sprints/route.ts` (500 sem caminho nem conteúdo); sem caso próprio nesta folha, ver Sem prova
- real: n/a — todos os dados de teste são inventados ("Loja Aurora", `loja-aurora`, histórias 101 a 103)

## Onde mexer

1. `src/lib/rituais.ts` (novo, puro): `export type Tipo = "Planning" | "Daily" | "Review" | "Retrospectiva" | "Refinamento"`; `export interface Ritual { tipo; dia: string; inicio: number; duracao: number }` (dia AAAA-MM-DD; inicio em minutos do dia em São Paulo; duracao em minutos); `DURACAO` (120, 15, 60, 45, 60); `feriadosNacionais(ano)` (datas fixas: 01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11, 25/12); `diasDaSprint(s)` (segunda a sexta das semanas da sprint, feriado incluído); `diasUteis(s, feriados?)`; `rituaisPadrao(s)`; `refinamentoDe(s, feriados?)` (quarta da primeira semana, 900 min, 60 min; se for feriado, o próximo dia útil); `sugestaoRefinamento(s, n)` (`null` se `n` é 0; senão o Refinamento com `n`); `instanteDe(r)` ("AAAA-MM-DDTHH:MM:00-03:00").
2. `src/server/agile/rituais.ts` (novo): registro `rituais.jsonl` em `pasta()`. Linha: `{v: 1, tipo: "ritual-aceito" | "ritual-cancelado" | "ritual-desfeito", factory, ano, numero, chave, em}`. Estado por sprint e chave, como pilha: aceitar empilha `aceito` (recusa se já está aceito ou sem sugestão); cancelar empilha `cancelado` (recusa se não está aceito); desfazer desempilha (recusa se a pilha está vazia) e grava `ritual-desfeito`. `estadoDosRituais(factory, agora, semPontos)` e `acaoDoRitual(factory, acao, chave, agora, semPontos)`, com os motivos `factory-desconhecida`, `chave-desconhecida`, `sem-sugestao`, `nao-aceita`, `ja-aceita`, `nada-a-desfazer`. Só `chave` `Refinamento` é válida.
3. `src/app/api/agile/rituais/route.ts` (novo): `GET ?factory=` (padrão, a primeira factory do registro) devolve `EstadoDosRituais` = `{factory, sprint, rituais, sugestao}`, onde `rituais` são os padrão mais o Refinamento aceito, e `sugestao` é `null` ou `{...Ritual, n, aceita}`. `POST {acao, factory, chave}` passa por `lePedido`. Mapeamento: 400 `chave-desconhecida`, 404 `factory-desconhecida`, 409 `sem-sugestao`, `nao-aceita`, `ja-aceita`, `nada-a-desfazer`; 403 origem de outro site (de `lePedido`). `semPontos` vem de `arvore(runtime().db)`: histórias da factory com coluna não nula, não `concluida`, e sem pontos. `estadoDosRituais` usa a sprint `aberta` se houver, senão a `proxima`. `avisaGravacao()` depois de gravar.
4. `src/components/AgendaDaSprint.tsx` (novo): recebe `factory`, lê `GET /api/agile/rituais`, desenha a grade e a lista (ver Hooks), a legenda, a gaveta da sugestão e o aviso ("Ritual aceito", "Ritual cancelado", "Ritual desfeito", com "Desfazer" por 6 s, como na amostra). A gaveta é `<dialog>` nativo: ao abrir, o foco vai ao botão "Aceitar sugestão" (ou "Cancelar o ritual" se aceito); Esc fecha e devolve o foco ao cartão.
5. `src/components/agenda.css` (novo): copia o CSS da amostra da agenda (`.agenda`, `.dia-cab`, `.dia`, `.ev`, `.legenda`, `.lista`, `.feriado` com listras) com tokens do painel (`var(--...)`), claro e escuro. Sem cor fixa em `.ts` ou `.tsx`. Cartão de sugestão: borda tracejada, fundo transparente.
6. `src/components/Agile.tsx` (muda): na `.agile-cab`, um grupo `role="group"` com nome "Visão da sprint" e dois botões, "Histórias" (padrão, `aria-pressed`) e "Agenda". `?visao=agenda` abre a agenda. Na visão Agenda, a `SprintBarra` fica no topo e a `AgendaDaSprint` ocupa o resto da janela (`min-height: 0`, sem rolagem da página em 1272 × 649). Na visão Histórias, nada muda (resumo, árvore e barra como estão).
7. `src/components/format.ts` (muda): `horaDoDia(min: number): string` ("10:00" a partir de 600). É a única formatação de hora da folha.
8. `src/i18n/agile.json` (muda): textos novos com espanhol e inglês (lista abaixo). Textos já existentes são reusados e não se repetem: "Histórias" (agile.json), "Sprint {n}", "Iniciar a Sprint {n}", "Fechada", "Planejada", "Em andamento" (agile.json e principal.json), "Review", "Hoje", "Desfazer" (principal.json), "Fechar" (fonte.json).

Textos novos (pt → es → en):
- "Agenda" → "Agenda" → "Calendar"
- "Visão da sprint" → "Vista de la sprint" → "Sprint view"
- "Calendário da Sprint {n}" → "Calendario del Sprint {n}" → "Sprint {n} calendar"
- "Planning" → "Planning" → "Planning"
- "Daily" → "Daily" → "Daily"
- "Retrospectiva" → "Retrospectiva" → "Retrospective"
- "Refinamento" → "Refinamiento" → "Refinement"
- "Refinamento (sugerido)" → "Refinamiento (sugerido)" → "Refinement (suggested)"
- "feriado nacional" → "festivo nacional" → "national holiday"
- "{razao} seguem para a Sprint {k}" → "{razao} siguen para el Sprint {k}" → "{razao} carry over to Sprint {k}"
- "1 história aberta sem pontos" → "1 historia abierta sin puntos" → "1 open story without points"
- "{n} histórias abertas sem pontos" → "{n} historias abiertas sin puntos" → "{n} open stories without points"
- "Aceitar sugestão" → "Aceptar sugerencia" → "Accept suggestion"
- "Cancelar o ritual" → "Cancelar el ritual" → "Cancel ritual"
- "Ritual aceito" → "Ritual aceptado" → "Ritual accepted"
- "Ritual cancelado" → "Ritual cancelado" → "Ritual cancelled"
- "Ritual desfeito" → "Ritual deshecho" → "Ritual undone"
- "Os rituais padrão já estão na agenda. Sugestões entram só com o seu aceite." → "Los rituales estándar ya están en la agenda. Las sugerencias entran solo con tu aceptación." → "Standard rituals are already in the calendar. Suggestions get in only when you accept."
- "Teclado: Enter abre, Esc fecha." → "Teclado: Enter abre, Esc cierra." → "Keyboard: Enter opens, Esc closes."

## Hooks de teste (contrato com os testes)

- `section[data-testid="agenda"]` com `aria-label` "Calendário da Sprint {n}", visível só na visão Agenda.
- Desktop (acima de 900 px): `[data-testid="agenda-grade"]`, com as colunas `[data-dia="AAAA-MM-DD"]` (10 numa sprint de duas semanas, 5 numa de uma). Coluna de feriado tem `data-feriado="true"` e o cabeçalho `[data-cab="AAAA-MM-DD"]` diz "feriado nacional".
- Cartão: `[data-ritual="Planning" | "Daily" | "Review" | "Retrospectiva" | "Refinamento"]`, dentro da coluna do dia, com `data-dia`, `data-inicio` (minutos) e `data-duracao` (minutos). A sugestão é um `<button>` com `data-aceito="true" | "false"`.
- Até 900 px: `[data-testid="agenda-lista"]` no lugar da grade. Tem os mesmos `[data-ritual]`, por dia.
- Gaveta: `role="dialog"`, com a razão e os botões "Aceitar sugestão" (com foco ao abrir), "Cancelar o ritual" (se aceito) e "Fechar".
- Aviso: `role="status"` dentro de `section[data-testid="agenda"]`, com o texto e o botão "Desfazer".

## Decisões desta folha (para o dono vetar)

- D-303-a: visão padrão da aba Agile é Histórias, como hoje; a agenda abre pelo botão "Agenda" ou por `?visao=agenda`. Assim, os testes antigos da aba (`sprints.spec.ts`, `agile-epicos.spec.ts`, `agile-epico.spec.ts`, `agile-muda.spec.ts`, `agile-muda-arvore.spec.ts`, `acertos-no-celular.spec.ts`) não mudam. Se o dono quiser a agenda por padrão, esses seis arquivos ganham um clique em "Histórias" antes de procurar a árvore.
- D-303-b: "histórias na próxima sprint" = histórias abertas da factory (não concluídas, não canceladas) sem pontos. Não há ainda o destino da próxima sprint antes do fechamento; o texto diz "seguem para a Sprint K" para dizer para onde vão.
- D-303-c: a sugestão de Refinamento cai na quarta da primeira semana, 15:00, 60 min. A amostra põe o Refinamento em 16/12 às 15:00, e este é o dia dela. Feriado na quarta leva ao próximo dia útil.
- D-303-d: feriados nacionais são as nove datas fixas. Sexta-feira Santa e Corpus Christi (móveis) ficam de fora até o dono decidir.
- D-303-e: a duração de R-4 ("você pode mudar") nasce fixa. A edição de duração é a tarefa 304, e nesta folha não há controle para isso.
- D-303-f: a amostra põe a Retrospectiva com 60 min. A spec (R-4, versão 2) manda 45 min; a folha segue a spec. A medição abaixo mostra que um cartão de 45 min cabe.
- D-303-g: desvios da amostra, por fora da 304: sem `+ Ritual`, sem gaveta de edição, sem arraste e setas, sem tipo "Outro", sem abas Quadro e Pontos. Novos: o botão "Aceitar sugestão" e o cartão tracejado da sugestão, porque a amostra não mostra como se aceita. Feriado sem o nome ("feriado nacional").

## Open Questions

O dono responde; a folha não decide sozinha.

1. D-303-a: a agenda por padrão ou por clique.
2. D-303-d: feriados móveis entram ou não.
3. Desenho do aceite: o botão "Aceitar sugestão" e o cartão tracejado não estão na amostra. O Designer precisa aprovar (R-6, nota 9 ou mais).

## Anti-Patterns

- Contar cartões na página inteira: a lista do celular também tem `[data-ritual]` no desktop. Conte só em `agenda-grade`.
- Calcular hora com `Date` local ou `getHours()`: a folha é UTC-3 fixo, com `instanteDe`.
- Gravar na pasta real do registro da Factory: os testes trocam `OBS_AGILE` por pasta temporária.
- Apagar ou reescrever `rituais.jsonl` para desfazer: desfazer é linha nova.
- Pôr cor fixa (hex, rgb, `light-dark()`) em `.ts` ou `.tsx`: a cor vem de `var(--...)` no `agenda.css`.
- Usar `innerHTML` ou `dangerouslySetInnerHTML`: `static.spec.ts` reprova.
- Editar `signed_off*` ou `accepted*` à mão, e tocar `tsconfig.json` ou `next-env.d.ts` para passar o build.
- Afrouxar um eval depois da assinatura: a regra é a da spec 3.8.

## Medição com a amostra (feita antes desta assinatura, sem assinar)

Amostra em `file://`, com o CSS dela, pt, es e en, claro e escuro:
- 1272 × 649: nenhum cartão corta (largura e altura), nenhuma rolagem para o lado, rodapé em 649 px (cabe exatamente).
- 390 × 844: nenhum cartão corta, nenhuma rolagem para o lado (o rodapé fica em 1579 px, a página rola na vertical, como esperado).
- Retrospectiva de 45 min (cópia da amostra com 45 min): cartão de 37 px, conteúdo de 35 px, sem corte nos três idiomas e nos dois temas.
- Cabeçalho do feriado, em 12 px na coluna de 119 px: "feriado nacional" 97 px (pt), "festivo nacional" 95 px (es), "national holiday" 97 px (en). Cabe.
- "Calendário da Sprint 26" aparece só no `aria-label`; não há texto visível para medir.

## Armadilhas

- A barra da 302 já tem um `role="status"` (`.sprint-aviso`). Os testes de aviso da agenda contam só o que está dentro de `section[data-testid="agenda"]` (AG-3).
- A lista do celular fica no DOM no desktop, escondida. Conte cartões só em `agenda-grade` (AG-1, AG-4). A verificação de corte (AG-5) usa `[data-ritual]:visible`.
- O `build` do Next faz checagem de tipos em `tests/`. Enquanto o módulo `rituais` não existir, o build falha; a falha de tipos é o vermelho da base. Depois da folha, o build tem de passar com os testes incluídos.
- Hora sempre UTC-3, com o texto `-03:00`. Não use `Date` local nem `getHours()`.
- Sprint de uma semana (27 de 2026) tem cinco colunas. Não force dez.
- `sprintDoAno`, `sprintDe` e `proximaSprint` já têm as contas de CAL-*. Não as reescreva.
- Depois do build, `git checkout -- next-env.d.ts`. Esse arquivo não entra no commit.
- A aba Agile não pode ganhar linha nova: o S-7 de `sprints.spec.ts` exige a página em 649 px. O grupo "Visão da sprint" entra na linha da `.agile-cab`.

## Sem prova

- B-8, a nota 9 do Designer: é juízo externo. A geometria é provada por AG-9, mas a aparência fina (cores, espaçamento) não tem teste de pixel.
- Edição, mover e cancelar ritual base: fora desta folha (tarefa 304); nenhum teste cobre.
- Falha de gravação (500) e linha ilegível em `rituais.jsonl`: seguem o padrão de `sprints.jsonl` e de `sprints/route.ts`, sem teste próprio nesta folha.
- Regressão das outras cinco telas da aba Agile (`agile-epicos`, `agile-epico`, `agile-muda`, `agile-muda-arvore`, `acertos-no-celular`): não rodam na eval desta folha por tempo (três minutos por comando). Rodam na conferência completa (`npm run e2e`) antes do merge.

## Papéis
- supervisor: Marta | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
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
