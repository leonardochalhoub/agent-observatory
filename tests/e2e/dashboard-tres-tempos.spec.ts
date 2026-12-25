// Tarefa 312 (dashboard-tres-tempos), B-1 a B-16 e A-2 (SPEC_F100 v3): "Tempo dos agentes" é uma faixa de uma linha (40 px), em largura toda,
// abaixo dos quatro cartões, com três partes (agentes, conversas com bots, tempo só aberto), barra de 4 px e um "?" que explica.
// Dados inventados (fa-loja, sem-factory): a resposta de `/api/dashboard` é falsa (`cena`). Cada número tem a conta ao lado (hora = 3.600.000 ms).
// Seis casos, cada um com a própria carga de página, para caber no orçamento de navegador da folha (até 3 min com os antigos).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, dashboardFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";

const HORA = 3_600_000;
// Total de hoje: 120,4 h = 433.440.000 ms. Agentes das factories: 40,2 h = 144.720.000 ms (o total de agentes, com os bots, é 50,6 h).
// Conversas com bots (Sem factory): 10,4 h = 37.440.000 ms. Tempo só aberto: 120,4 − 40,2 − 10,4 = 69,8 h, que aparece como 70 h.
// Horas inteiras: 40 + 10 + 70 = 120 = o total do título.
const TOTAL = 433_440_000;
const AGENTES = 144_720_000;
const BOTS = 37_440_000;

/** Resposta de `/api/dashboard` com a conta acima. "fa-loja" tem 50 h abertas e os 40,2 h de agentes; "sem-factory" tem 70,4 h abertas e os 10,4 h de bots. 50 + 70,4 = 120,4 h. */
function tresFalso(periodo = "semana", muda: Record<string, unknown> = {}) {
  return dashboardFalso(periodo, {
    tempo: { ms: TOTAL, antes: null },
    trabalho: { ms: AGENTES + BOTS },
    porFactory: {
      "fa-loja": { custo: { nanoUsd: 10_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 5, antes: null }, tempo: { ms: 180_000_000, antes: null }, aceite: { aceitas: 1, total: 2, antes: null }, trabalho: { ms: AGENTES } },
      "sem-factory": { custo: { nanoUsd: 2_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 2, antes: null }, tempo: { ms: 253_440_000, antes: null }, aceite: { aceitas: 0, total: 0, antes: null }, trabalho: { ms: BOTS } },
    },
    ...muda,
  });
}

const faixa = (page: Page) => page.getByTestId("tempos-faixa");
const titulo = (page: Page) => faixa(page).getByRole("heading", { level: 2 });
const bloco = (page: Page, id: "agentes" | "bots" | "aberto") => page.getByTestId(`tempo-${id}`);
const numero = (page: Page, id: "agentes" | "bots" | "aberto") => bloco(page, id).locator(".tempo-numero");
const nome = (page: Page, id: "agentes" | "bots" | "aberto") => bloco(page, id).locator(".tempo-nome");
const explica = (page: Page) => page.getByRole("button", { name: "Explicar os três tempos" });
const explicacao = (page: Page) => page.getByTestId("tempo-explicacao");
const alturaDaFaixa = (page: Page) => faixa(page).evaluate((e) => e.getBoundingClientRect().height);
const semRolagemDeLado = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("TD-1 os três tempos são uma faixa de 40 px, em largura toda, abaixo dos quatro cartões; a página não rola a 1272 × 649 e o quadro fica com 285 px ou mais; rótulos numa linha e barra de 4 px (B-1, B-2, B-9, B-15, B-16, A-2)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  // 433.440.000 ms = 120,4 h: o título mostra "120 h" (horasDePessoa)
  await expect(titulo(page)).toHaveText("Tempo dos agentes · 120 h");
  await expect(nome(page, "agentes")).toHaveText("agentes trabalhando");
  await expect(nome(page, "bots")).toHaveText("conversas com bots · custa ≈ US$ 2,00");
  await expect(nome(page, "aberto")).toHaveText("tempo só aberto · não custa");
  // 40 + 10 + 70 = 120: as partes somam o título (B-2)
  await expect(numero(page, "agentes")).toHaveText("40");
  await expect(numero(page, "bots")).toHaveText("10");
  await expect(numero(page, "aberto")).toHaveText("70");
  // marcadores (B-6): agentes círculo cheio; conversas balão com a cor de barra de custo do FinOps (sem amarelo); só aberto círculo vazio
  const marca = (id: "agentes" | "bots" | "aberto") => page.locator(`[data-testid="tempo-${id}"] .tempo-marca`);
  const estilo = (id: "agentes" | "bots" | "aberto", propriedade: "borderTopLeftRadius" | "borderBottomLeftRadius" | "backgroundColor" | "borderTopWidth") =>
    marca(id).evaluate((e, p) => (getComputedStyle(e) as unknown as Record<string, string>)[p], propriedade);
  expect(await estilo("agentes", "borderTopLeftRadius")).toBe("50%");
  expect(await estilo("bots", "borderTopLeftRadius")).toBe("8px");
  expect(await estilo("bots", "borderBottomLeftRadius")).toBe("2px");
  expect(await estilo("aberto", "backgroundColor")).toBe("rgba(0, 0, 0, 0)");
  expect(await estilo("aberto", "borderTopWidth")).toBe("1px");
  const corDoFinops = await page.evaluate(() => { const i = document.createElement("i"); i.style.background = "var(--serie-custo)"; document.body.append(i); const c = getComputedStyle(i).backgroundColor; i.remove(); return c; });
  expect(await estilo("bots", "backgroundColor"), "conversa: a cor de custo do FinOps, sem amarelo").toBe(corDoFinops);
  // os quatro cartões mantêm o nome de sempre; a faixa é irmã da seção e vem depois dela
  await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 })).toHaveText([/^Equivalente em API/, /^Tarefas concluídas/, /^Agentes/, /^Aceitas na 1ª tentativa/]);
  // geometria (contas): altura 40 = 40 px de faixa; largura igual à da seção de cartões (± 1 px); vão de 8 px abaixo dos cartões (± 1 px)
  const geo = await page.evaluate(() => {
    const r = (e: Element | null) => { if (!e) throw new Error("falta um elemento"); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom }; };
    return { faixa: r(document.querySelector('[data-testid="tempos-faixa"]')), cartoes: r(document.querySelector(".indicadores")), quadro: r(document.querySelector('[data-testid="quadro"]')), barra: r(document.querySelector(".tempo-barra")), explica: r(document.querySelector(".tempo-explica")), pagina: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
  });
  expect(Math.abs(geo.faixa.h - 40), `faixa ${geo.faixa.h} px`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(geo.faixa.w - geo.cartoes.w), "faixa com a largura dos cartões").toBeLessThanOrEqual(1);
  expect(Math.abs(geo.faixa.y - geo.cartoes.bottom - 8), "vão de 8 px abaixo dos cartões").toBeLessThanOrEqual(1);
  // a página cabe: 1272 × 649 sem rolagem de lado nem de cima (A-2)
  expect(geo.pagina[0], "1272: sem rolagem de lado").toBeLessThanOrEqual(1272);
  expect(geo.pagina[1], "649: a página não rola para baixo").toBeLessThanOrEqual(649);
  // o quadro perde no máximo 56 px com a faixa (345 → 289 medidos; piso 285 com folga de 4 px). Conta: 289 − 4 = 285.
  expect(geo.quadro.h, "quadro com a faixa").toBeGreaterThanOrEqual(285);
  // a barra de 4 px, colada na base; os três pedaços proporcionais às horas: 40 : 10 : 70 (± 0,1 na razão), mínimo 3 px
  expect(Math.abs(geo.barra.h - 4)).toBeLessThanOrEqual(0.5);
  const pedacos = await page.locator(".tempo-barra span").evaluateAll((es) => es.map((e) => e.getBoundingClientRect().width));
  expect(pedacos).toHaveLength(3);
  expect(Math.abs(pedacos[0]! / pedacos[1]! - 4), "agentes : bots = 40 : 10").toBeLessThanOrEqual(0.1);
  expect(Math.abs(pedacos[2]! / pedacos[1]! - 7), "aberto : bots = 70 : 10").toBeLessThanOrEqual(0.1);
  expect(Math.min(...pedacos), "pedaço mínimo de 3 px").toBeGreaterThanOrEqual(3);
  // o "?" tem 24 px a 1272 (B-15)
  expect(Math.abs(geo.explica.w - 24)).toBeLessThanOrEqual(0.5);
  // uma linha: título, números e rótulos cabem sem corte nem quebra (B-16): altura de linha ≤ 17 px e nada cortado
  const alturas = await page.locator('[data-testid="tempos-faixa"] h2, [data-testid="tempos-faixa"] .tempo-nome').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
  expect(Math.max(...alturas), "uma linha de 16 px").toBeLessThanOrEqual(17);
  const cortados = await page.locator('[data-testid="tempos-faixa"] *').evaluateAll((es) => es.filter((e) => (e as HTMLElement).innerText?.trim() && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect(cortados, "nada cortado na faixa").toEqual([]);
});

test("TD-2 custo das conversas com bots: o valor do Sem factory aparece no \"?\"; sem custo, \"custo não calculado\" sem zero; o período troca os três números e o total juntos (B-4, B-5, B-13)", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  await expect(nome(page, "bots")).toHaveText("conversas com bots · custa ≈ US$ 2,00");
  await explica(page).click();
  // 2.000.000.000 nano-dólares = US$ 2,00: o valor vem da resposta, na explicação
  await expect(explicacao(page)).toContainText("Custa ≈ US$ 2,00;");
  await page.keyboard.press("Escape");
  // custo que não se calcula: o rótulo diz "custo não calculado", a horas continuam (10 h) e o aviso do canto leva o modelo
  c.dashboard = (p) =>
    tresFalso(p, {
      custo: { nanoUsd: 12_873_880_000_000, antes: null, semPreco: 3, modelosSemPreco: ["modelo-novo-9"] },
      porFactory: { "fa-loja": (tresFalso(p) as any).porFactory["fa-loja"], "sem-factory": { ...(tresFalso(p) as any).porFactory["sem-factory"], custo: { nanoUsd: null, antes: null, semPreco: 3, modelosSemPreco: ["modelo-novo-9"] } } },
    });
  await page.reload();
  await expect(nome(page, "bots")).toHaveText("conversas com bots · custo não calculado");
  await expect(numero(page, "bots")).toHaveText("10");
  await explica(page).click();
  await expect(explicacao(page)).toContainText("Custo não calculado.");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("aviso-canto")).toContainText("modelo-novo-9");
  // o período: "mes" é outra resposta, com os três números e o total dela; nada fica do período anterior (B-13)
  // "mes": total 300 h, trabalho (agentes + bots) 150 h, bots 30 h
  const mes = { tempo: { ms: 300 * HORA, antes: null }, trabalho: { ms: 150 * HORA }, porFactory: { "sem-factory": { ...(tresFalso() as any).porFactory["sem-factory"], trabalho: { ms: 30 * HORA } } } };
  c.dashboard = (p) => (p === "mes" ? tresFalso("mes", mes) : tresFalso(p));
  await page.getByTestId("periodo-mes").click();
  await expect(titulo(page)).toHaveText("Tempo dos agentes · 300 h");
  // trabalho 150 h − bots 30 h = agentes 120 h; só aberto = 300 − 150 = 150 h
  await expect(numero(page, "agentes")).toHaveText("120");
  await expect(numero(page, "bots")).toHaveText("30");
  await expect(numero(page, "aberto")).toHaveText("150");
});

test("TD-3 com uma factory escolhida, os bots mostram \"–\" e a parte diz \"só no total\"; sem total ou sem o campo novo, \"sem dado\" e a página segue; sem execução, \"0 h\" (B-6, B-7, B-8, entrada, falha, legado)", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  // factory de 50 h abertas; 40,2 h de agentes: só aberto = 50 − 40 = 10 h
  await page.goto(app.url("/?factory=fa-loja"));
  await expect(titulo(page)).toHaveText("Tempo dos agentes · 50 h");
  await expect(numero(page, "agentes")).toHaveText("40");
  await expect(numero(page, "bots")).toHaveText("–");
  await expect(nome(page, "bots")).toHaveText("conversas com bots · só no total");
  await expect(numero(page, "aberto")).toHaveText("10");
  await explica(page).click();
  await expect(explicacao(page)).toContainText("aparecem só no total");
  await expect(explicacao(page)).not.toContainText("US$ 2,00");
  await page.keyboard.press("Escape");
  // fonte (B-8): o número de agentes abre a janela com a regra "Horas de agente"
  await page.goto(app.url("/"));
  await numero(page, "agentes").getByRole("button").click();
  await expect(page.getByTestId("provenance")).toContainText("Horas de agente");
  await page.keyboard.press("Escape");
  // falha: sem total de tempo, as três partes dizem "sem dado" e os cartões seguem
  c.dashboard = (p) => tresFalso(p, { tempo: { ms: null, antes: null } });
  await page.reload();
  await expect(titulo(page)).toHaveText("Tempo dos agentes · sem dado");
  await expect(numero(page, "agentes")).toHaveText("sem dado");
  await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 })).toHaveCount(4);
  // legado: a resposta antiga, sem `trabalho` nem nas factories: as partes dizem "sem dado", sem erro
  const semTrabalho = (x: any) => { const { trabalho: _t, ...resto } = x; return resto; };
  c.dashboard = (p) => tresFalso(p, { trabalho: undefined, porFactory: { "fa-loja": semTrabalho((tresFalso(p) as any).porFactory["fa-loja"]), "sem-factory": semTrabalho((tresFalso(p) as any).porFactory["sem-factory"]) } });
  await page.reload();
  await expect(numero(page, "agentes")).toHaveText("sem dado");
  await expect(numero(page, "bots")).toHaveText("sem dado");
  await expect(numero(page, "aberto")).toHaveText("sem dado");
  await expect(page.getByTestId("quadro")).toBeVisible();
  // entrada: sem execução no período, o total é "0 h" e as partes são zero de verdade (não "sem dado")
  c.dashboard = (p) => tresFalso(p, { execucoes: { total: 0, antes: 0 }, tempo: { ms: null, antes: null }, trabalho: { ms: 0 }, porFactory: { "sem-factory": { ...(tresFalso() as any).porFactory["sem-factory"], trabalho: { ms: 0 } } } });
  await page.getByTestId("periodo-dia").click();
  await expect(titulo(page)).toHaveText("Tempo dos agentes · 0 h");
  await expect(numero(page, "agentes")).toHaveText("0");
});

test("TD-4 de 1140 px para cima, uma linha de 40 px; de 1139 px para baixo, cada tempo numa linha com o rótulo visível e sem rolagem de lado; o \"?\" tem alvo de 44 px abaixo de 1200 px; a 390, \"Vigia olhando\" não cobre texto (B-1, B-2, B-7, B-8)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.goto(app.url("/"));
  await expect(titulo(page)).toHaveText("Tempo dos agentes · 120 h");
  // quantas linhas (tops distintos) têm os três tempos
  const linhas = () => page.locator('[data-testid^="tempo-"]:not([data-testid="tempos-faixa"])').evaluateAll((es) => new Set(es.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  // 1140 px (o limite): uma linha de 40 px com os rótulos
  await page.setViewportSize({ width: 1140, height: 662 });
  await expect.poll(() => alturaDaFaixa(page)).toBe(40);
  expect(await linhas(), "1140: uma linha").toBe(1);
  // 1139, 984, 983 e 390 px: uma linha por tempo, cada rótulo visível (sem a palavra fora da linha), sem rolagem de lado.
  // A página pode rolar na vertical; a 984 × 662 não é mais exigida (B-2).
  for (const largura of [1139, 984, 983, 390]) {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 662 });
    await expect.poll(linhas, { message: `${largura}: uma linha por tempo` }).toBe(3);
    for (const id of ["agentes", "bots", "aberto"] as const) await expect(nome(page, id), `${largura}: rótulo visível`).toBeVisible();
    expect(await semRolagemDeLado(page), `${largura}: sem rolagem de lado`).toBe(true);
  }
  // a 390, "Vigia olhando" não cobre texto: as caixas medidas (Range) não se cruzam com nenhum outro texto
  const sobrepostos = await page.evaluate(() => {
    const caixa = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const todos = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && e.textContent?.trim());
    const alvo = todos.find((e) => e.textContent?.trim() === "Vigia olhando");
    if (!alvo) throw new Error("falta o texto Vigia olhando");
    const a = caixa(alvo);
    return todos
      .filter((e) => e !== alvo && !e.contains(alvo) && !alvo.contains(e))
      .filter((e) => { const b = caixa(e); return b.width > 0 && b.height > 0 && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; })
      .map((e) => e.textContent?.trim());
  });
  expect(sobrepostos, "390: Vigia olhando sem outro texto por cima").toEqual([]);
  // o "?" tem alvo de 44 px abaixo de 1200 px: a 21 px do centro (9 px fora dos 24 px do botão, de cada lado) o clique acerta o botão
  for (const [largura, altura] of [[1199, 662], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    const caixaDoBotao = await explica(page).boundingBox();
    if (!caixaDoBotao) throw new Error("sem o ?");
    for (const dx of [-21, 21]) {
      const acertou = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("button.tempo-explica"), [caixaDoBotao.x + caixaDoBotao.width / 2 + dx, caixaDoBotao.y + caixaDoBotao.height / 2]);
      expect(acertou, `${largura}: a ${dx} px do centro acerta o ?`).toBe(true);
    }
  }
});

test("TD-5 o \"?\" abre a explicação por clique, Enter, Espaço e passagem do mouse; Esc e clique fora fecham e o foco volta ao botão; a explicação não empurra a linha (B-14)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  await expect(titulo(page)).toHaveText("Tempo dos agentes · 120 h");
  const quadroTopo = () => page.evaluate(() => document.querySelector('[data-testid="quadro"]')!.getBoundingClientRect().top);
  const topoAntes = await quadroTopo();
  await explica(page).click();
  await expect(explicacao(page)).toBeVisible();
  // as quatro frases da explicação (B-15)
  await expect(explicacao(page).locator("p")).toHaveCount(4);
  await expect(explicacao(page)).toContainText("Agentes trabalhando: WORKERS e SUPERVISORES em tarefas das factories. Custa.");
  await expect(explicacao(page)).toContainText("Tempo só aberto: sessão aberta e parada, sem ninguém trabalhando. Não custa.");
  await expect(explicacao(page)).toContainText("Os três somam o total do período.");
  // a explicação não empurra nada: a faixa segue com 40 px e o quadro não muda de topo
  expect(await alturaDaFaixa(page), "com a explicação aberta, a faixa segue com 40 px").toBe(40);
  expect(await quadroTopo()).toBe(topoAntes);
  await page.keyboard.press("Escape");
  await expect(explicacao(page)).toBeHidden();
  await expect(explica(page), "o foco volta ao botão").toBeFocused();
  // Enter e Espaço abrem; Esc fecha
  await explica(page).press("Enter");
  await expect(explicacao(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await explica(page).press(" ");
  await expect(explicacao(page)).toBeVisible();
  // clique fora fecha (um ponto fixo na margem, fora da faixa)
  await page.mouse.click(4, 400);
  await expect(explicacao(page)).toBeHidden();
  // passar o mouse abre; ao sair, fecha
  await explica(page).hover();
  await expect(explicacao(page)).toBeVisible();
  await page.mouse.move(4, 400);
  await expect(explicacao(page)).toBeHidden();
});

test("TD-6 em espanhol e em inglês a faixa sai no idioma, com os números iguais, e os textos têm 4,5:1 de contraste nos dois temas (B-11)", async ({ browser, start }) => {
  const app = await start();
  const casos = [
    { i: "es", cor: "light", rotulos: ["agentes trabajando", "chats con bots · cuesta", "tiempo solo abierto · no cuesta"], ajuda: "Explicar los tres tiempos" },
    { i: "en", cor: "dark", rotulos: ["agents working", "bot conversations · costs", "open time only · costs nothing"], ajuda: "Explain the three times" },
  ] as const;
  for (const { i, cor, rotulos, ajuda } of casos) {
    const page = await abreTelaEm(browser, app.url("/"), i, { prepara: (p) => cena(p, { dashboard: (q) => tresFalso(q) }), pronta: (p) => expect(p.getByTestId("tempos-faixa")).toBeVisible() }, [1272, 649], cor);
    await expect(titulo(page)).toContainText("120");
    await expect(nome(page, "agentes")).toHaveText(rotulos[0]);
    // o custo entra no rótulo (B-5): "≈ US$ 2,00" com a vírgula ou o ponto do idioma
    await expect(nome(page, "bots")).toContainText(rotulos[1]);
    await expect(nome(page, "bots")).toContainText(/US\$ 2[.,]00/);
    await expect(nome(page, "aberto")).toHaveText(rotulos[2]);
    await expect(numero(page, "agentes")).toHaveText("40");
    await expect(page.getByRole("button", { name: ajuda })).toBeVisible();
    const axe = await new AxeBuilder({ page }).include('[data-testid="tempos-faixa"]').withRules(["color-contrast"]).analyze();
    expect(axe.violations, `${i}: contraste da faixa`).toEqual([]);
    // a linha inteira (título, três partes, "?") cabe em 1272 − 48 = 1224 px, sem corte (B-9)
    const linhaInteira = await faixa(page).evaluate((f) => { const r = [...f.querySelectorAll("h2, .tempo-bloco, .tempo-ajuda")].map((e) => e.getBoundingClientRect()); return Math.max(...r.map((b) => b.right)) - Math.min(...r.map((b) => b.left)); });
    expect(linhaInteira, `${i}: linha inteira`).toBeLessThanOrEqual(1224);
    expect(await alturaDaFaixa(page), `${i}: faixa de 40 px`).toBe(40);
    await page.context().close();
  }
});
