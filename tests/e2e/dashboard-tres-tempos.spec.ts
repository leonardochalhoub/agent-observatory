// Tarefa 380 folha tempos-cartao, A-1 a A-4; geometria herdada de Tarefa 312 (SPEC_F100 v3): faixa de uma linha em largura toda,
// abaixo dos quatro cartões, com agentes, conversas, total e tempo aberto separado; barra de 4 px e ajuda.
// Dados inventados (fa-loja, sem-factory): a resposta de `/api/dashboard` é falsa (`cena`). Cada número tem a conta ao lado (hora = 3.600.000 ms).
// Seis casos, cada um com a própria carga de página, para caber no orçamento de navegador da folha (até 3 min com os antigos).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, dashboardFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";

const HORA = 3_600_000;
// Fixture A-1: agentes 546 h/54600¢; conversa ligada 10 h/100¢; sem vínculo 123 h/100¢; conversas 133 h/200¢; total 679 h/54800¢.
// Tempo aberto 1.340 h fica separado. Soma verificável: 546 + 10 + 123 = 679 h; custos 54600 + 100 + 100 = 54800¢.
const TOTAL = 2019 * HORA;
const AGENTES = 546 * HORA;
const BOTS = 133 * HORA;

/** Resposta de `/api/dashboard` com a conta acima. "fa-loja": 546 h de agentes em 600 h no total (54 h abertas). "sem-factory": 133 h de bots em 1.419 h (1.286 h abertas). 600 + 1.419 = 2.019 h. */
function tresFalso(periodo = "semana", muda: Record<string, unknown> = {}) {
  const origem = (horas: number, nanoUsd: number | null, execucoes = 1, semPreco: string[] = []) => ({ ms: horas * HORA, horas, custoCentavos: nanoUsd === null ? null : Math.round(nanoUsd / 10_000_000), semPreco, execucoes });
  const glob = { agentes: origem(556, 5_460_000_000), conversasVinculadas: origem(10, 100_000_000), semVinculo: { ...origem(123, 100_000_000), cobertura: { estado: "sem-vinculo" } }, total: origem(689, 5_660_000_000) };
  return dashboardFalso(periodo, {
    tempo: { ms: TOTAL, antes: null },
    trabalho: { ms: AGENTES + BOTS },
    custo: { nanoUsd: 12_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
    origens: glob,
    porFactory: {
      "fa-loja": { custo: { nanoUsd: 10_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 5, antes: null }, tempo: { ms: 600 * HORA, antes: null }, aceite: { aceitas: 1, total: 2, antes: null }, origens: { agentes: origem(546, 5_460_000_000), conversasVinculadas: origem(10, 100_000_000), semVinculo: { ...origem(0, null, 0), cobertura: { estado: "zero" } }, total: origem(556, 5_560_000_000) } },
      "sem-factory": { custo: { nanoUsd: 2_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 2, antes: null }, tempo: { ms: 1419 * HORA, antes: null }, aceite: { aceitas: 0, total: 0, antes: null }, origens: { agentes: origem(0, null, 0), conversasVinculadas: origem(0, null, 0), semVinculo: { ...origem(133, 200_000_000), cobertura: { estado: "sem-vinculo" } }, total: origem(133, 200_000_000) } },
    },
    ...muda,
  });
}

const faixa = (page: Page) => page.getByTestId("tempos-faixa");
const titulo = (page: Page) => faixa(page).getByRole("heading", { level: 2 });
const bloco = (page: Page, id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => page.getByTestId(`tempo-${id}`);
const numero = (page: Page, id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => bloco(page, id).locator(".tempo-numero");
const nome = (page: Page, id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => bloco(page, id).locator(".tempo-nome");
const explica = (page: Page) => page.getByRole("button", { name: "Explicar os três tempos" });
const explicacao = (page: Page) => page.getByTestId("tempo-explicacao");
const alturaDaFaixa = (page: Page) => faixa(page).evaluate((e) => e.getBoundingClientRect().height);
const semRolagemDeLado = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("TD-1 A-1 sem factory agentes + conversa sem vínculo fecham em horas e centavos; tempo aberto separado; faixa mantém geometria (A-1, B-1, B-2, B-4)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  // o título soma só o trabalho: 546 + 133 = 679 h; o parado (1.340 h) não entra (A-1, R-1, R-2)
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(titulo(page)).not.toContainText("2.019");
  await expect(nome(page, "agentes")).toContainText("US$ 546,00");
  await expect(numero(page, "conversas")).toHaveText("133");
  await expect(numero(page, "semVinculo")).toHaveText("123");
  await expect(numero(page, "total")).toHaveText("679");
  await expect(nome(page, "conversas")).toContainText("custa");
  await expect(nome(page, "aberto")).toHaveText("tempo só aberto · não custa");
  // 546 + 133 = 679 é o título; o parado aparece à parte, fora da soma (A-1)
  await expect(numero(page, "agentes")).toHaveText("546");
  await expect(numero(page, "conversas")).toHaveText("133");
  await expect(numero(page, "aberto")).toHaveText("1.340");
  // marcadores (B-6): agentes círculo cheio; conversas balão com a cor de barra de custo do FinOps (sem amarelo); só aberto círculo vazio
  const marca = (id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => page.locator(`[data-testid="tempo-${id}"] .tempo-marca`);
  const estilo = (id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto", propriedade: "borderTopLeftRadius" | "borderBottomLeftRadius" | "backgroundColor" | "borderTopWidth") =>
    marca(id).evaluate((e, p) => (getComputedStyle(e) as unknown as Record<string, string>)[p], propriedade);
  expect(await estilo("agentes", "borderTopLeftRadius")).toBe("50%");
  expect(await estilo("conversas", "borderTopLeftRadius")).toBe("8px");
  expect(await estilo("conversas", "borderBottomLeftRadius")).toBe("2px");
  expect(await estilo("aberto", "backgroundColor")).toBe("rgba(0, 0, 0, 0)");
  expect(await estilo("aberto", "borderTopWidth")).toBe("1px");
  const corDoFinops = await page.evaluate(() => { const i = document.createElement("i"); i.style.background = "var(--serie-custo)"; document.body.append(i); const c = getComputedStyle(i).backgroundColor; i.remove(); return c; });
  expect(await estilo("conversas", "backgroundColor"), "conversa: a cor de custo do FinOps, sem amarelo").toBe(corDoFinops);
  // os quatro cartões mantêm o nome de sempre; a faixa é irmã da seção e vem depois dela
  await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 })).toHaveText([/^Equivalente em API/, /^Tarefas concluídas/, /^Agentes/, /^Aceitas na 1ª tentativa/]);
  // geometria (contas, medidas em 1272 × 649): faixa = 8 (padding) + 16 (título) + 6 (margem) + 44 (partes: 24 do número + 4 + 16 do nome) + 8 (padding) = 82 px;
  // antes eram 40 px com tudo numa linha; a linha de cima da parte tem o número e a unidade, a de baixo o nome. Largura igual à dos cartões (± 1 px); vão de 8 px (± 1 px)
  const geo = await page.evaluate(() => {
    const r = (e: Element | null) => { if (!e) throw new Error("falta um elemento"); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom }; };
    return { faixa: r(document.querySelector('[data-testid="tempos-faixa"]')), cartoes: r(document.querySelector(".indicadores")), quadro: r(document.querySelector('[data-testid="quadro"]')), barra: r(document.querySelector(".tempo-barra")), explica: r(document.querySelector(".tempo-explica")), pagina: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
  });
  expect(Math.abs(geo.faixa.h - 82), `faixa ${geo.faixa.h} px`).toBeLessThanOrEqual(0.5);
  expect(Math.abs(geo.faixa.w - geo.cartoes.w), "faixa com a largura dos cartões").toBeLessThanOrEqual(1);
  expect(Math.abs(geo.faixa.y - geo.cartoes.bottom - 8), "vão de 8 px abaixo dos cartões").toBeLessThanOrEqual(1);
  // a página cabe: 1272 × 649 sem rolagem de lado nem de cima (A-2)
  expect(geo.pagina[0], "1272: sem rolagem de lado").toBeLessThanOrEqual(1272);
  expect(geo.pagina[1], "649: a página não rola para baixo").toBeLessThanOrEqual(649);
  // o quadro perde no máximo 56 px com a faixa (345 → 289 medidos; piso 285 com folga de 4 px). Conta: 289 − 4 = 285.
  expect(geo.quadro.h, "quadro com a faixa").toBeGreaterThanOrEqual(285);
  // a barra de 4 px, colada na base; os três pedaços proporcionais às horas: 546 : 133 : 1.340 (± 1% na razão), mínimo 3 px
  expect(Math.abs(geo.barra.h - 4)).toBeLessThanOrEqual(0.5);
  const pedacos = await page.locator(".tempo-barra span").evaluateAll((es) => es.map((e) => e.getBoundingClientRect().width));
  expect(pedacos).toHaveLength(3);
  expect(Math.abs((pedacos[0]! / pedacos[1]!) / (546 / 133) - 1), "agentes : conversas = 546 : 133").toBeLessThanOrEqual(0.01);
  expect(Math.abs((pedacos[2]! / pedacos[1]!) / (1340 / 133) - 1), "aberto : conversas = 1.340 : 133").toBeLessThanOrEqual(0.01);
  expect(Math.min(...pedacos), "pedaço mínimo de 3 px").toBeGreaterThanOrEqual(3);
  // o "?" tem 24 px a 1272 (B-15)
  expect(Math.abs(geo.explica.w - 24)).toBeLessThanOrEqual(0.5);
  // uma linha: título, números e rótulos cabem sem corte nem quebra (B-16): altura de linha ≤ 17 px e nada cortado
  const alturas = await page.locator('[data-testid="tempos-faixa"] h2, [data-testid="tempos-faixa"] .tempo-nome').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
  expect(Math.max(...alturas), "uma linha de 16 px").toBeLessThanOrEqual(17);
  const cortados = await page.locator('[data-testid="tempos-faixa"] *').evaluateAll((es) => es.filter((e) => (e as HTMLElement).innerText?.trim() && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  expect(cortados, "nada cortado na faixa").toEqual([]);
});

test("TD-2 A-2 custo de conversa, sem preço e troca de período preservam parcelas; centavos e horas reconciliam (A-2, B-3, B-4, B-5)", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  await expect(nome(page, "conversas")).toContainText("US$ 2,00");
  await explica(page).click();
  // 2.000.000.000 nano-dólares = US$ 2,00: o valor vem da resposta, na explicação
  await expect(explicacao(page)).toContainText("Custa ≈ US$ 2,00;");
  await page.keyboard.press("Escape");
  // custo que não se calcula: o rótulo diz "custo não calculado", a horas continuam (10 h) e o aviso do canto leva o modelo
  c.dashboard = (p) => {
    const base = tresFalso(p) as any;
    const semFactory = base.porFactory["sem-factory"];
    const origens = base.origens;
    return tresFalso(p, {
      custo: { nanoUsd: null, antes: null, semPreco: 1, modelosSemPreco: ["modelo-novo-9"] },
      origens: {
        ...origens,
        semVinculo: { ...origens.semVinculo, semPreco: ["modelo-novo-9"], custoCentavos: null },
        total: { ...origens.total, semPreco: ["modelo-novo-9"], custoCentavos: null },
      },
      porFactory: {
        "fa-loja": base.porFactory["fa-loja"],
        "sem-factory": {
          ...semFactory,
          custo: { nanoUsd: null, antes: null, semPreco: 1, modelosSemPreco: ["modelo-novo-9"] },
          trabalho: { ms: 40 * HORA },
        },
      },
      trabalho: { ms: 586 * HORA },
    });
  };
  await page.reload();
  await expect(nome(page, "conversas")).toContainText("custo não calculado");
  await expect(numero(page, "conversas")).toHaveText("40");
  await explica(page).click();
  await expect(explicacao(page)).toContainText("Custo não calculado.");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("aviso-canto")).toContainText("modelo-novo-9");
  // mês: origens mudam com as medidas e o custo sem preço continua nulo no total.
  const mesBase = tresFalso("mes") as any;
  const mes = {
    trabalho: { ms: 120 * HORA },
    origens: {
      agentes: { ...mesBase.origens.agentes, ms: 100 * HORA, horas: 100 },
      conversasVinculadas: { ...mesBase.origens.conversasVinculadas, ms: 20 * HORA, horas: 20 },
      semVinculo: { ...mesBase.origens.semVinculo, ms: 0, horas: 0, execucoes: 0, semPreco: [] },
      total: { ...mesBase.origens.total, ms: 120 * HORA, horas: 120, custoCentavos: null, semPreco: ["modelo-novo-9"] },
    },
    porFactory: { ...mesBase.porFactory, "sem-factory": { ...mesBase.porFactory["sem-factory"], trabalho: { ms: 0 } } },
  };
  c.dashboard = (p) => (p === "mes" ? tresFalso("mes", mes) : tresFalso(p));
  await page.getByTestId("periodo-mes").click();
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(numero(page, "agentes")).toHaveText("120");
  await expect(numero(page, "conversas")).toHaveText("–");
  await expect(numero(page, "aberto")).toHaveText("0");
});

test("TD-3 A-3 factory separa conversa ligada, zero real, sem vínculo global, período vazio e conversa sem preço (A-3, B-2, B-3)", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  // factory: 600 h totais, 546 h de agentes e 10 h ligadas; aberto = 600 − 556 = 44 h (R-1)
  await page.goto(app.url("/?factory=fa-loja"));
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(numero(page, "agentes")).toHaveText("546");
  await expect(numero(page, "conversas")).toHaveText("10");
  await expect(numero(page, "aberto")).toHaveText("44");
  await explica(page).click();
  await expect(explicacao(page)).toContainText("conversa ligada");
  await expect(explicacao(page)).not.toContainText("US$ 2,00");
  await page.keyboard.press("Escape");
  // a fonte única não existe para os três números; o link discreto abre a lista dos agentes trabalhando.
  await page.goto(app.url("/"));
  await expect(numero(page, "agentes").getByRole("link")).toHaveAttribute("href", /\/lista\/horas\?parte=agentes/);
  await expect(page.getByTestId("fonte-tempos")).toHaveAttribute("href", /\/lista\/horas\?parte=agentes/);
  await expect(page.getByTestId("tempos-faixa").getByTestId("ver-fonte")).toHaveCount(0);
  // sem dados reais: nenhuma execução nas factories e cobertura global sem-dados.
  const semDadosBase = tresFalso() as any;
  const semDadosFactory = (x: any) => ({ ...x, execucoes: { total: 0, antes: null }, trabalho: { ms: 0 }, origens: {
    agentes: { ...x.origens.agentes, ms: 0, horas: 0, execucoes: 0 },
    conversasVinculadas: { ...x.origens.conversasVinculadas, ms: 0, horas: 0, execucoes: 0 },
    semVinculo: { ...x.origens.semVinculo, ms: 0, horas: 0, execucoes: 0, cobertura: { estado: "sem-dados" } },
    total: { ...x.origens.total, ms: 0, horas: 0, execucoes: 0 },
  } });
  c.dashboard = (p) => tresFalso(p, { execucoes: { total: 0, antes: null }, tempo: { ms: 0, antes: null }, trabalho: { ms: 0 }, origens: {
    agentes: { ...semDadosBase.origens.agentes, ms: 0, horas: 0, execucoes: 0 },
    conversasVinculadas: { ...semDadosBase.origens.conversasVinculadas, ms: 0, horas: 0, execucoes: 0 },
    semVinculo: { ...semDadosBase.origens.semVinculo, ms: 0, horas: 0, execucoes: 0, cobertura: { estado: "sem-dados" } },
    total: { ...semDadosBase.origens.total, ms: 0, horas: 0, execucoes: 0 },
  }, porFactory: { "fa-loja": semDadosFactory(semDadosBase.porFactory["fa-loja"]), "sem-factory": semDadosFactory(semDadosBase.porFactory["sem-factory"]) } });
  await page.reload();
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(numero(page, "agentes")).toHaveText("0");
  await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 })).toHaveCount(4);
  // legado: a resposta antiga, sem `trabalho` nem nas factories.
  const semTrabalho = (x: any) => { const { trabalho: _t, ...resto } = x; return resto; };
  c.dashboard = (p) => tresFalso(p, { trabalho: undefined, porFactory: { "fa-loja": semTrabalho((tresFalso(p) as any).porFactory["fa-loja"]), "sem-factory": semTrabalho((tresFalso(p) as any).porFactory["sem-factory"]) } });
  await page.reload();
  // sem o trabalho por factory, o intervalo exibe ausência de dado.
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(numero(page, "agentes")).toHaveText("sem dado");
  await expect(numero(page, "conversas")).toHaveText("sem dado");
  await expect(numero(page, "aberto")).toHaveText("sem dado");
  await expect(page.getByTestId("quadro")).toBeVisible();
  // zero real: a factory segue com execução, mas não teve conversa ligada neste recorte.
  const zeroBase = tresFalso() as any;
  c.dashboard = (p) => tresFalso(p, { porFactory: { "fa-loja": { ...zeroBase.porFactory["fa-loja"], origens: {
    ...zeroBase.porFactory["fa-loja"].origens,
    conversasVinculadas: { ...zeroBase.porFactory["fa-loja"].origens.conversasVinculadas, ms: 0, horas: 0, execucoes: 0 },
    total: { ...zeroBase.porFactory["fa-loja"].origens.total, ms: 546 * HORA, horas: 546 },
  } } } });
  await page.getByTestId("periodo-dia").click();
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(numero(page, "agentes")).toHaveText("546");
  await expect(numero(page, "conversas")).toHaveText("0");
});

test("TD-4 A-4 faixa responsiva mantém linhas, rótulos, filtros e alvo de toque (A-4, B-1)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.goto(app.url("/"));
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  // quantas linhas (tops distintos) têm os três tempos
  const linhas = () => page.locator('[data-testid^="tempo-"]:not([data-testid="tempos-faixa"])').evaluateAll((es) => new Set(es.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  // 1140 px (o limite): as três partes numa linha de grade (mesmo topo); a faixa tem 82 px com os rótulos em uma linha.
  await page.setViewportSize({ width: 1140, height: 662 });
  await expect.poll(() => alturaDaFaixa(page)).toBe(82);
  expect(await linhas(), "1140: uma linha de grade").toBe(1);
  // 1139, 984, 983 e 390 px: uma linha por tempo, cada rótulo visível (sem a palavra fora da linha), sem rolagem de lado.
  // A página pode rolar na vertical; a 984 × 662 não é mais exigida (B-2).
  for (const largura of [1139, 984, 983, 390]) {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 662 });
    await expect.poll(linhas, { message: `${largura}: as três partes na mesma linha de grade` }).toBe(1);
    for (const id of ["agentes", "conversas", "semVinculo", "total", "aberto"] as const) await expect(nome(page, id), `${largura}: rótulo visível`).toBeVisible();
    expect(await semRolagemDeLado(page), `${largura}: sem rolagem de lado`).toBe(true);
    if (largura === 390) {
      const alinhamento = await page.evaluate(() => {
        const caixa = (e: Element | null) => {
          if (!e) throw new Error("falta o grupo de período ou a factory");
          const r = e.getBoundingClientRect();
          return { centro: (r.left + r.right) / 2, largura: r.width, cliente: (e as HTMLElement).clientWidth, rolagem: (e as HTMLElement).scrollWidth };
        };
        return { periodo: caixa(document.querySelector('.faixa [role="group"][aria-label="Período"]')), factory: caixa(document.querySelector(".faixa-pilula")) };
      });
      expect(Math.abs(alinhamento.periodo.centro - 195), "390: filtros de período centralizados").toBeLessThanOrEqual(1);
      expect(Math.abs(alinhamento.factory.centro - 195), "390: factory centralizada").toBeLessThanOrEqual(1);
      expect(alinhamento.factory.rolagem, "390: nome da factory cabe no botão").toBeLessThanOrEqual(alinhamento.factory.cliente);
    }
  }
  // a 390, o Vigia não cobre texto: as caixas medidas (Range) não se cruzam com nenhum outro texto
  const sobrepostos = await page.evaluate(() => {
    const caixa = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const todos = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && e.textContent?.trim());
    const alvo = document.querySelector('[data-testid="vigia"]');
    if (!alvo) throw new Error("falta o Vigia");
    const a = alvo.getBoundingClientRect();
    return todos
      .filter((e) => e !== alvo && !e.contains(alvo) && !alvo.contains(e))
      .filter((e) => { const b = caixa(e); return b.width > 0 && b.height > 0 && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; })
      .map((e) => e.textContent?.trim());
  });
  expect(sobrepostos, "390: Vigia sem outro texto por cima").toEqual([]);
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

test("TD-5 A-4 explicação abre por clique e teclado, fecha com Esc e restaura foco (A-4)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  const quadroTopo = () => page.evaluate(() => document.querySelector('[data-testid="quadro"]')!.getBoundingClientRect().top);
  const topoAntes = await quadroTopo();
  await explica(page).click();
  await expect(explicacao(page)).toBeVisible();
  // as frases que ficam na explicação (B-15); "Os três somam o total do período." saiu (R-3)
  await expect(explicacao(page)).toContainText("Agentes trabalhando: WORKERS e SUPERVISORES em tarefas das factories. Custa.");
  await expect(explicacao(page)).toContainText("Tempo só aberto: sessão aberta e parada, sem ninguém trabalhando. Não custa.");
  await expect(explicacao(page)).not.toContainText("Os três somam o total do período.");
  // a explicação não empurra nada: a faixa segue com 40 px e o quadro não muda de topo
  expect(await alturaDaFaixa(page), "com a explicação aberta, a faixa segue com 82 px (1272 × 649)").toBe(82);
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

test("TD-6 A-4 espanhol e inglês traduzem parcelas e preservam contraste (A-4, B-6)", async ({ browser, start }) => {
  const app = await start();
  const casos = [
    { i: "es", cor: "light", rotulos: ["agents trabajando · cuesta ≈ US$ 546,00", "conversaciones", "tiempo solo abierto · no cuesta"], ajuda: "Explicar los tres tiempos", usos: "tú hablando con los bots, un bot hablando con otro, automatizaciones y otros usos sin factory" },
    { i: "en", cor: "dark", rotulos: ["agents working · costs ≈ US$ 546.00", "conversations", "open time only · costs nothing"], ajuda: "Explain the three times", usos: "you talking to the bots, a bot talking to another, automations and other uses without a factory" },
  ] as const;
  for (const { i, cor, rotulos, ajuda, usos } of casos) {
    const page = await abreTelaEm(browser, app.url("/"), i, { prepara: (p) => cena(p, { dashboard: (q) => tresFalso(q) }), pronta: (p) => expect(p.getByTestId("tempos-faixa")).toBeVisible() }, [1272, 649], cor);
    // O cabeçalho é estável; horas e custos aparecem nas parcelas traduzidas (A-1, A-2)
    await expect(titulo(page)).toBeVisible();
    await expect(nome(page, "agentes")).toHaveText(rotulos[0]);
    // o custo entra no rótulo (B-5): "≈ US$ 2,00" com a vírgula ou o ponto do idioma
    await expect(nome(page, "conversas")).toContainText(rotulos[1]);
    await expect(nome(page, "conversas")).toContainText(/US\$ 200[.,]00/);
    await expect(nome(page, "aberto")).toHaveText(rotulos[2]);
    await expect(numero(page, "agentes")).toHaveText("546");
    await expect(page.getByRole("button", { name: ajuda })).toBeVisible();
    const axe = await new AxeBuilder({ page }).include('[data-testid="tempos-faixa"]').withRules(["color-contrast"]).analyze();
    expect(axe.violations, `${i}: contraste da faixa`).toEqual([]);
    // a linha inteira (título, três partes, "?") cabe em 1272 − 48 = 1224 px, sem corte (B-9)
    const linhaInteira = await faixa(page).evaluate((f) => { const r = [...f.querySelectorAll("h2, .tempo-bloco, .tempo-ajuda")].map((e) => e.getBoundingClientRect()); return Math.max(...r.map((b) => b.right)) - Math.min(...r.map((b) => b.left)); });
    expect(linhaInteira, `${i}: linha inteira`).toBeLessThanOrEqual(1224);
    expect(await alturaDaFaixa(page), `${i}: faixa de 82 px (1248 × 790, medida)`).toBe(82);
    // a explicação diz o que entra conversas, no idioma (B-6)
    await page.getByRole("button", { name: ajuda }).click();
    await expect(explicacao(page), `${i}: os quatro usos`).toContainText(usos);
    await page.context().close();
  }
});

test("TD-7 A-2 horas fracionárias de duas factories reconciliam com total e sem vínculo", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  const inicial = tresFalso() as any;
  c.dashboard = (p) => tresFalso(p, {
    trabalho: { ms: 5.4 * HORA },
    porFactory: {
      "fa-loja": { ...inicial.porFactory["fa-loja"], trabalho: { ms: 1.4 * HORA } },
      "sem-factory": { ...inicial.porFactory["sem-factory"], trabalho: { ms: 2.6 * HORA } },
    },
    origens: {
      ...inicial.origens,
      agentes: { ...inicial.origens.agentes, ms: 1.4 * HORA, horas: 1 },
      conversasVinculadas: { ...inicial.origens.conversasVinculadas, ms: 2.6 * HORA, horas: 3 },
      semVinculo: { ...inicial.origens.semVinculo, ms: 1.4 * HORA, horas: 1, custoCentavos: 2 },
      total: { ...inicial.origens.total, ms: 5.4 * HORA, horas: 5, custoCentavos: 9 },
    },
  });
  await page.goto(app.url("/?factory=fa-loja"));
  const totalFaLoja = Number((await numero(page, "total").innerText()).replace(/[^0-9]/g, ""));
  await page.goto(app.url("/?factory=sem-factory"));
  const totalSemFactory = Number((await numero(page, "total").innerText()).replace(/[^0-9]/g, ""));
  await page.goto(app.url("/"));
  const totalGlobal = Number((await numero(page, "total").innerText()).replace(/[^0-9]/g, ""));
  const semVinculo = Number((await numero(page, "semVinculo").innerText()).replace(/[^0-9]/g, ""));
  expect(totalFaLoja + totalSemFactory + semVinculo).toBe(totalGlobal);
  expect(totalFaLoja).toBe(1);
  expect(totalSemFactory).toBe(3);
  expect(semVinculo).toBe(1);
  // Custos inteiros reconciliados: US$ 0,05 + US$ 0,02 + US$ 0,02 = US$ 0,09.
  await expect(nome(page, "agentes")).toContainText("US$ 546,00");
  await expect(nome(page, "conversas")).toContainText("US$ 2,00");
});
