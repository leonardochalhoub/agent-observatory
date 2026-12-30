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

/** Resposta de `/api/dashboard` com a conta acima. "fa-loja": 546 h de agentes + 10 h ligadas em 600 h no total (44 h abertas). "sem-factory": 123 h sem vínculo em 1.419 h (1.296 h abertas). 600 + 1.419 = 2.019 h. */
function tresFalso(periodo = "semana", muda: Record<string, unknown> = {}) {
  const origem = (horas: number, nanoUsd: number | null, execucoes = 1, semPreco: string[] = []) => ({ ms: horas * HORA, horas, custoCentavos: nanoUsd === null ? null : Math.round(nanoUsd / 10_000_000), semPreco, execucoes });
  const glob = { agentes: origem(546, 546_000_000_000), conversasVinculadas: origem(10, 1_000_000_000), semVinculo: { ...origem(123, 1_000_000_000), cobertura: { estado: "sem-vinculo" } }, total: origem(679, 548_000_000_000) };
  return dashboardFalso(periodo, {
    tempo: { ms: TOTAL, antes: null },
    trabalho: { ms: AGENTES + BOTS },
    custo: { nanoUsd: 12_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
    origens: glob,
    porFactory: {
      "fa-loja": { custo: { nanoUsd: 10_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 5, antes: null }, tempo: { ms: 600 * HORA, antes: null }, aceite: { aceitas: 1, total: 2, antes: null }, origens: { agentes: origem(546, 546_000_000_000), conversasVinculadas: origem(10, 1_000_000_000), semVinculo: { ...origem(0, null, 0), cobertura: { estado: "zero" } }, total: origem(556, 547_000_000_000) } },
      "sem-factory": { custo: { nanoUsd: 2_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 2, antes: null }, tempo: { ms: 1419 * HORA, antes: null }, aceite: { aceitas: 0, total: 0, antes: null }, origens: { agentes: origem(0, null, 0), conversasVinculadas: origem(0, null, 0), semVinculo: { ...origem(123, 1_000_000_000), cobertura: { estado: "sem-vinculo" } }, total: origem(123, 1_000_000_000) } },
    },
    ...muda,
  });
}

// Fixtures compartilhadas de TD-2 e TD-7; os valores crus seguem TABELA-TD.md.
const HORAS_TD = {
  dia: [1.2, 0.6, 2.55, 0.35],
  semana: [2.4, 1.2, 5.1, 0.7],
  mes: [3.6, 1.8, 7.65, 1.05],
  intervalo: [4.8, 2.4, 10.2, 1.4],
} as const;
const NUSD_TD = {
  dia: [12_000_000, 6_000_000, 25_500_000, 3_500_000],
  semana: [24_000_000, 12_000_000, 51_000_000, 7_000_000],
  mes: [36_000_000, 18_000_000, 76_500_000, 10_500_000],
  intervalo: [48_000_000, 24_000_000, 102_000_000, 14_000_000],
} as const;
const EXIBIDO_TD = {
  dia: [1, 1, 3, 0], semana: [2, 1, 5, 1], mes: [3, 2, 8, 1], intervalo: [5, 2, 10, 2],
} as const;
function tresTemposDaTabela(periodo = "semana", muda: Record<string, unknown> = {}) {
  const chave = (periodo in HORAS_TD ? periodo : "semana") as keyof typeof HORAS_TD;
  const h = HORAS_TD[chave], n = NUSD_TD[chave], exibido = EXIBIDO_TD[chave];
  const origem = (horas: number, horasExibidas: number, centavosExibidos: number | null, execucoes = 1, cobertura = "com-dados") => ({
    ms: horas * HORA, horas: horasExibidas, custoCentavos: centavosExibidos,
    semPreco: [], execucoes, cobertura: { estado: cobertura },
  });
  const aAg = origem(h[0], exibido[0], exibido[0]);
  const aConv = origem(h[1], exibido[1], exibido[1]);
  const bAg = origem(h[2], exibido[2], exibido[2]);
  const s = origem(h[3], exibido[3], exibido[3], 1, "sem-vinculo");
  const soma = (...xs: number[]) => xs.reduce((x, y) => x + y, 0);
  const custo = (...xs: number[]) => xs.reduce((x, y) => x + y, 0);
  const factory = (ag: ReturnType<typeof origem>, conv: ReturnType<typeof origem>, agN: number, convN: number, aberto: number) => {
    const trabalho = ag.ms + conv.ms;
    const totalN = custo(agN, convN);
    return {
      custo: { nanoUsd: totalN, antes: null, semPreco: 0, modelosSemPreco: [] },
      execucoes: { total: 1, antes: null }, tempo: { ms: trabalho + aberto * HORA, antes: null },
      aceite: { aceitas: 0, total: 0, antes: null }, trabalho: { ms: trabalho },
      origens: { agentes: ag, conversasVinculadas: conv, semVinculo: origem(0, 0, null, 0, "zero"),
        total: origem((ag.ms + conv.ms) / HORA, ag.horas + conv.horas, (ag.custoCentavos ?? 0) + (conv.custoCentavos ?? 0)) },
    };
  };
  const agentesN = n[0] + n[2], convN = n[1], semN = n[3], totalN = agentesN + convN + semN;
  const trabalho = soma(...h);
  const base = dashboardFalso(periodo, {
    tempo: { ms: trabalho * HORA + 6 * HORA, antes: null }, trabalho: { ms: trabalho * HORA },
    custo: { nanoUsd: totalN, antes: null, semPreco: 0, modelosSemPreco: [] },
    origens: {
      agentes: origem(h[0] + h[2], exibido[0] + exibido[2], exibido[0] + exibido[2]),
      conversasVinculadas: origem(h[1], exibido[1], exibido[1]),
      semVinculo: origem(h[3], exibido[3], exibido[3]),
      total: origem(trabalho, exibido.reduce<number>((a, b) => a + b, 0), exibido.reduce<number>((a, b) => a + b, 0)),
    },
    porFactory: {
      "fa-loja": factory(aAg, aConv, n[0], n[1], 1),
      "fa-atelie": factory(bAg, origem(0, 0, null, 0, "zero"), n[2], 0, 2),
      "sem-factory": {
        custo: { nanoUsd: n[3], antes: null, semPreco: 0, modelosSemPreco: [] },
        execucoes: { total: 1, antes: null }, tempo: { ms: h[3] * HORA + 3 * HORA, antes: null },
        aceite: { aceitas: 0, total: 0, antes: null }, trabalho: { ms: h[3] * HORA },
        origens: { agentes: origem(0, 0, null, 0, "zero"), conversasVinculadas: origem(0, 0, null, 0, "zero"),
          semVinculo: s, total: s },
      },
    },
  });
  return { ...base, ...muda };
}

const faixa = (page: Page) => page.getByTestId("tempos-faixa");
const titulo = (page: Page) => faixa(page).getByRole("heading", { level: 2 });
const bloco = (page: Page, id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => page.getByTestId(`tempo-${id}`);
const numero = (page: Page, id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => bloco(page, id).locator(id === "semVinculo" ? ".tempo-sem-vinculo-valor, .tempo-numero" : ".tempo-numero");
const nome = (page: Page, id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => bloco(page, id).locator(id === "semVinculo" ? ".tempo-sem-vinculo-texto, .tempo-nome" : ".tempo-nome");
const explica = (page: Page) => page.getByRole("button", { name: "Explicar os três tempos" });
const explicacao = (page: Page) => page.getByTestId("tempo-explicacao");
const alturaDaFaixa = (page: Page) => faixa(page).evaluate((e) => e.getBoundingClientRect().height);
const semRolagemDeLado = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("TD-C2-1 A-1 números grandes cabem em 390 px nas três línguas; global e factory fecham a soma", async ({ browser, start }) => {
  const app = await start();
  const origem = (horas: number) => ({ ms: horas * HORA, horas, custoCentavos: horas, semPreco: [], execucoes: 1, cobertura: { estado: "com-dados" } });
  const semVinculo = { ...origem(2503), cobertura: { estado: "sem-vinculo" } };
  const global = { agentes: origem(1060), conversasVinculadas: origem(8782), semVinculo, total: origem(9842) };
  const porFactory = { ...global, total: origem(9842) };
  const factory = { custo: { nanoUsd: 9842, antes: null, semPreco: 0, modelosSemPreco: [] }, execucoes: { total: 1, antes: null }, tempo: { ms: 9842 * HORA, antes: null }, aceite: { aceitas: 0, total: 0, antes: null }, trabalho: { ms: 9842 * HORA }, origens: porFactory };
  const globalCard = { agentes: origem(1060), conversasVinculadas: origem(8782), semVinculo, total: origem(12345) };
  const fixture = (p: string) => tresFalso(p, { tempo: { ms: 14848 * HORA, antes: null }, trabalho: { ms: 12345 * HORA }, origens: globalCard,
    porFactory: { "fa-loja": factory }, });
  for (const idioma of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/"), idioma, { prepara: (p) => cena(p, { dashboard: (q) => fixture(q) }), pronta: (p) => expect(faixa(p)).toBeVisible() }, [390, 844], "light");
    const locale = { pt: "pt-BR", es: "es-ES", en: "en-US" }[idioma];
    const formato = new Intl.NumberFormat(locale, { useGrouping: "auto" });
    const localizados = [1060, 11285, 2503, 12345, 8782, 9842].map((n) => formato.format(n));
    const [ag, conv, sem, total, convF, totalF] = localizados;
    await expect(numero(page, "agentes")).toHaveText(ag!);
    await expect(numero(page, "conversas")).toHaveText(conv!);
    await expect(numero(page, "total")).toHaveText(total!);
    const detalheGlobal = page.getByTestId("tempo-semVinculo");
    expect(await page.getByTestId("tempo-conversas").evaluate((e) => e.contains(document.querySelector('[data-testid="tempo-semVinculo"]'))), `${idioma}: detalhe descendente de conversas`).toBe(true);
    await expect(detalheGlobal.locator(".tempo-sem-vinculo-valor")).toHaveText(sem!);
    await expect(numero(page, "aberto")).toHaveText(sem!);
    await expect(nome(page, "conversas")).toContainText(/conversas|conversaciones|conversations/i);
    const palavraTraduzida = idioma === "pt" ? "conversas" : idioma === "es" ? "conversaciones" : "conversations";
    const medicao = await page.evaluate((palavra) => {
      const caixa = (e: Element) => {
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        const linhas = new Map<number, DOMRect>();
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!node.textContent?.trim()) continue;
          const r = document.createRange(); r.selectNodeContents(node);
          for (const x of r.getClientRects()) if (!linhas.has(Math.round(x.top))) linhas.set(Math.round(x.top), x);
        }
        return [...linhas.values()].map((x) => ({ top: x.top, left: x.left, right: x.right, bottom: x.bottom }));
      };
      const palavraNoRotulo = (e: Element) => { const node = [...e.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.includes(palavra)); if (!node) throw new Error("palavra traduzida não encontrada"); const t = node.textContent!; const inicio = t.indexOf(palavra); const r = document.createRange(); r.setStart(node, inicio); r.setEnd(node, inicio + palavra.length); return [...r.getClientRects()].map((x) => ({ top: x.top, left: x.left, right: x.right, bottom: x.bottom })); };
      const n = (id: string) => document.querySelector(`[data-testid="tempo-${id}"] .tempo-numero`)!;
      const unit = (id: string) => document.querySelector(`[data-testid="tempo-${id}"] .tempo-unidade`)!;
      const conv = document.querySelector('[data-testid="tempo-conversas"]')!;
      const sem = document.querySelector('[data-testid="tempo-semVinculo"]')!;
      return { ag: caixa(n("agentes")), agH: caixa(unit("agentes")), cv: caixa(n("conversas")), cvH: caixa(unit("conversas")), total: caixa(n("total")), totalH: caixa(unit("total")), aberto: caixa(n("aberto")), abertoH: caixa(unit("aberto")), sem: caixa(sem.querySelector(".tempo-sem-vinculo-valor")!), detalheDentro: conv.contains(sem), palavra: palavraNoRotulo(conv.querySelector(".tempo-nome")!) };
    }, palavraTraduzida);
    expect([medicao.ag, medicao.cv, medicao.total, medicao.aberto, medicao.sem, medicao.palavra].every((r) => r.length === 1), `${idioma}: números e palavra uma linha`).toBe(true);
    for (const [h, n] of [[medicao.agH[0]!, medicao.ag[0]!], [medicao.cvH[0]!, medicao.cv[0]!], [medicao.totalH[0]!, medicao.total[0]!], [medicao.abertoH[0]!, medicao.aberto[0]!]]) expect(Math.abs((h.top + h.bottom) / 2 - (n.top + n.bottom) / 2), "h alinhado ao centro vertical do número").toBeLessThan(8);
    expect(medicao.detalheDentro).toBe(true);
    const agentesGlobalExibido = Number((await numero(page, "agentes").innerText()).replace(/\D/g, ""));
    const conversasGlobalExibido = Number((await numero(page, "conversas").innerText()).replace(/\D/g, ""));
    const totalGlobalExibido = Number((await numero(page, "total").innerText()).replace(/\D/g, ""));
    expect(agentesGlobalExibido + conversasGlobalExibido).toBe(totalGlobalExibido);
    expect(await semRolagemDeLado(page), `${idioma}: sem rolagem lateral a 390 px no global`).toBe(true);
    await page.goto(app.url("/?factory=fa-loja&periodo=semana"));
    await expect(numero(page, "agentes")).toHaveText(ag!);
    await expect(numero(page, "conversas")).toHaveText(convF!);
    await expect(numero(page, "total")).toHaveText(totalF!);
    await expect(numero(page, "semVinculo")).toHaveText(sem!);
    await expect(nome(page, "semVinculo")).toContainText(/sem vínculo|sin vínculo|unlinked/i);
    const partes = await faixa(page).evaluate((f) => { const grupo = f.querySelector(".tempo-partes")!; const detalhe = f.querySelector('[data-testid="tempo-semVinculo"]')!; return { fora: !grupo.contains(detalhe), agentes: Number(f.querySelector('[data-testid="tempo-agentes"] .tempo-numero')!.textContent!.replace(/\D/g, "")), conversas: Number(f.querySelector('[data-testid="tempo-conversas"] .tempo-numero')!.textContent!.replace(/\D/g, "")), total: Number(f.querySelector('[data-testid="tempo-total"] .tempo-numero')!.textContent!.replace(/\D/g, "")) }; });
    expect(partes.fora).toBe(true);
    expect(partes.agentes + partes.conversas).toBe(partes.total);
    expect(await semRolagemDeLado(page), `${idioma}: sem rolagem lateral a 390 px no filtro`).toBe(true);
    await page.setViewportSize({ width: 1272, height: 649 });
    await expect.poll(() => alturaDaFaixa(page)).toBe(82);
    await expect.poll(() => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([1272, 649]);
    await page.context().close();
  }
});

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
  const marca = (id: "agentes" | "conversas" | "semVinculo" | "total" | "aberto") => page.locator(`[data-testid="tempo-${id}"] .tempo-marca.${id}`);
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

test("TD-1 A-4 em 390 px, claro e escuro, com conversas de 1, 2 e 3 dígitos: Dessas conversas fica 4 a 6 px antes do valor, sem quebra; marcador de conversas a 7 px do valor, igual ao de agentes, alinhado ao rótulo de baixo (A-4)", async ({ page, start }) => {
  const app = await start();
  // só conversa sem vínculo, com `horas` h; agentes fixos. Dados inventados.
  const conversas = (periodo: string, horas: number) => tresFalso(periodo, { origens: {
    agentes: { ms: 149 * HORA, horas: 149, custoCentavos: 24_889, semPreco: [], execucoes: 1, cobertura: { estado: "com-dados" } },
    conversasVinculadas: { ms: 0, horas: 0, custoCentavos: 0, semPreco: [], execucoes: 0, cobertura: { estado: "zero" } },
    semVinculo: { ms: horas * HORA, horas, custoCentavos: horas * 50, semPreco: [], execucoes: 1, cobertura: { estado: "sem-vinculo" } },
    total: { ms: (149 + horas) * HORA, horas: 149 + horas, custoCentavos: 24_889 + horas * 50, semPreco: [], execucoes: 1, cobertura: { estado: "com-dados" } },
  } });
  const c = await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const cor of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: cor });
    for (const horas of [7, 12, 128]) {
      const rotulo = `${cor}, ${horas} h`;
      c.dashboard = (p) => conversas(p, horas);
      await page.goto(app.url("/"));
      await expect(titulo(page)).toContainText("Tempo dos agentes");
      await expect(numero(page, "conversas")).toHaveText(String(horas));
      await expect(numero(page, "semVinculo")).toHaveText(String(horas));
      const m = await page.evaluate(() => {
        const el = (sel: string): Element => {
          const e = document.querySelector(sel);
          if (!e) throw new Error(`falta ${sel}`);
          return e;
        };
        const caixa = (e: Element | Range) => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
        // "Dessas conversas," é nó de texto solto dentro do detalhe, antes do valor
        const detalhe = el('[data-testid="tempo-semVinculo"]');
        const texto = [...detalhe.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.includes("Dessas conversas"));
        if (!texto) throw new Error("falta o texto Dessas conversas");
        const dessas = document.createRange();
        dessas.selectNodeContents(texto);
        const valorSem = el('[data-testid="tempo-semVinculo"] .tempo-sem-vinculo-valor');
        // o valor é um link (a.abre, 44 px de largura e altura mínimas): conta as linhas do texto, não as caixas
        const textoDoValor = document.createTreeWalker(valorSem, NodeFilter.SHOW_TEXT).nextNode();
        if (!textoDoValor) throw new Error("falta o número sem vínculo");
        const linhas = document.createRange();
        linhas.selectNodeContents(textoDoValor);
        return {
          dessas: caixa(dessas),
          valorSem: caixa(valorSem),
          linhasDoValor: linhas.getClientRects().length,
          nowrap: getComputedStyle(valorSem).whiteSpace,
          marcaConv: caixa(el('[data-testid="tempo-conversas"] > .tempo-medida > .tempo-marca')),
          valorConv: caixa(el('[data-testid="tempo-conversas"] > .tempo-medida > .tempo-numero')),
          nomeConv: caixa(el('[data-testid="tempo-conversas"] > .tempo-nome')),
          marcaAg: caixa(el('[data-testid="tempo-agentes"] > .tempo-medida > .tempo-marca')),
          valorAg: caixa(el('[data-testid="tempo-agentes"] > .tempo-medida > .tempo-numero')),
        };
      });
      const folga = m.valorSem.left - m.dessas.right;
      const vao = m.valorConv.left - m.marcaConv.right;
      const vaoAg = m.valorAg.left - m.marcaAg.right;
      const centro = (r: { top: number; bottom: number }) => (r.top + r.bottom) / 2;
      expect(Math.abs(centro(m.valorSem) - centro(m.dessas)), `${rotulo}: valor na mesma linha de Dessas conversas`).toBeLessThanOrEqual(3);
      expect(folga, `${rotulo}: Dessas conversas a ${folga.toFixed(1)} px do valor (4 a 6)`).toBeGreaterThanOrEqual(3.5);
      expect(folga, `${rotulo}: Dessas conversas a ${folga.toFixed(1)} px do valor (4 a 6)`).toBeLessThanOrEqual(6.5);
      expect(m.nowrap, `${rotulo}: valor sem quebra`).toBe("nowrap");
      expect(m.linhasDoValor, `${rotulo}: valor numa linha só`).toBe(1);
      expect(Math.abs(vao - 7), `${rotulo}: marcador a ${vao.toFixed(1)} px do valor de conversas (7)`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(vao - vaoAg), `${rotulo}: mesmo vão do valor de agentes`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(m.marcaConv.left - m.nomeConv.left), `${rotulo}: marcador alinhado ao rótulo de baixo`).toBeLessThanOrEqual(0.5);
      if (horas === 12) expect(Math.abs(m.valorConv.left - 216), `${rotulo}: valor de conversas em x=${m.valorConv.left.toFixed(1)} (216)`).toBeLessThanOrEqual(2);
    }
  }
});

test("TD-2 A-1 percorre os quatro períodos e mantém o custo da conversa sem preço (A-1, A-2, B-3, B-4, B-5)", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page, { dashboard: (p) => tresTemposDaTabela(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  // A-1: cada recorte usa as horas e os centavos da tabela; total arredondado fecha com as parcelas exibidas.
  const recortes = [
    { periodo: "dia", partes: [1, 1, 3, 0], centavos: [1, 1, 3, 0], soma: 5 },
    { periodo: "semana", partes: [2, 1, 5, 1], centavos: [2, 1, 5, 1], soma: 9 },
    { periodo: "mes", partes: [3, 2, 8, 1], centavos: [3, 2, 8, 1], soma: 14 },
    { periodo: "intervalo", partes: [5, 2, 10, 2], centavos: [5, 2, 10, 2], soma: 19 },
  ] as const;
  const confere = async ({ partes, centavos, soma }: (typeof recortes)[number]) => {
    await expect(numero(page, "agentes")).toHaveText(String(partes[0] + partes[2]));
    await expect(numero(page, "conversas")).toHaveText(String(partes[1] + partes[3]));
    await expect(numero(page, "semVinculo")).toHaveText(String(partes[3]));
    await expect(numero(page, "total")).toHaveText(String(soma));
    const usd = (n: number) => `US$ 0,${String(n).padStart(2, "0")}`;
    await expect(nome(page, "agentes")).toContainText(usd(centavos[0] + centavos[2]));
    await expect(nome(page, "conversas")).toContainText(usd(centavos[1] + centavos[3]));
    await expect(nome(page, "semVinculo")).toContainText(usd(centavos[3]));
    await expect(nome(page, "total")).toContainText(usd(centavos.reduce<number>((a, b) => a + b, 0)));
  };
  await confere(recortes[1]);
  await page.getByTestId("periodo-dia").click();
  await confere(recortes[0]);
  await page.getByTestId("periodo-semana").click();
  await confere(recortes[1]);
  await page.getByTestId("periodo-mes").click();
  await confere(recortes[2]);
  await page.getByTestId("periodo-intervalo").click();
  const intervalo = page.getByRole("dialog", { name: "Personalizado", exact: true });
  await intervalo.getByLabel("De", { exact: true }).fill("01/12/2026");
  await intervalo.getByLabel("Até", { exact: true }).fill("05/12/2026");
  await intervalo.getByRole("button", { name: "Aplicar", exact: true }).click();
  await confere(recortes[3]);

  // Semana sem preço na conversa ligada a A; modelo fictício no custo indisponível, com horas preservadas.
  c.dashboard = (p) => {
    const base = tresTemposDaTabela(p) as any;
    const origens = base.origens;
    const modelo = "modelo-ficticio-sem-preco";
    const conversaA = { ...base.porFactory["fa-loja"].origens.conversasVinculadas, custoCentavos: null, semPreco: [modelo] };
    return tresTemposDaTabela(p, {
      custo: { nanoUsd: null, antes: null, semPreco: 1, modelosSemPreco: [modelo] },
      origens: {
        ...origens,
        conversasVinculadas: { ...origens.conversasVinculadas, custoCentavos: null, semPreco: [modelo] },
        total: { ...origens.total, custoCentavos: null, semPreco: [modelo] },
      },
      porFactory: {
        ...base.porFactory,
        "fa-loja": { ...base.porFactory["fa-loja"],
          custo: { nanoUsd: null, antes: null, semPreco: 1, modelosSemPreco: [modelo] },
          origens: { ...base.porFactory["fa-loja"].origens, conversasVinculadas: conversaA,
            total: { ...base.porFactory["fa-loja"].origens.total, custoCentavos: null, semPreco: [modelo] } } },
      },
    });
  };
  await page.goto(app.url("/?periodo=semana"));
  await expect(nome(page, "conversas")).toContainText("custo não calculado");
  await expect(numero(page, "conversas")).toHaveText("2");
  await expect(numero(page, "semVinculo")).toHaveText("1");
  await expect(numero(page, "total")).toHaveText("9");
  await expect(nome(page, "agentes")).toContainText("US$ 0,07");
  await expect(nome(page, "semVinculo")).toContainText("US$ 0,01");
  await expect(nome(page, "conversas")).toContainText("custo não calculado");
  await expect(nome(page, "total")).toContainText("custo não calculado");
  await explica(page).click();
  await expect(explicacao(page)).toContainText("Custo não calculado.");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("aviso-canto")).toContainText("modelo-ficticio-sem-preco");
  await expect(nome(page, "conversas")).toContainText("custo não calculado");
  await page.goto(app.url("/?factory=fa-loja&periodo=semana"));
  await expect(numero(page, "agentes")).toHaveText("2");
  await expect(numero(page, "conversas")).toHaveText("1");
  await expect(numero(page, "total")).toHaveText("3");
  await expect(nome(page, "agentes")).toContainText("US$ 0,02");
  await expect(nome(page, "conversas")).toContainText("custo não calculado");
  await expect(nome(page, "total")).toContainText("custo não calculado");
  await page.goto(app.url("/?factory=fa-atelie&periodo=semana"));
  await expect(numero(page, "agentes")).toHaveText("5");
  await expect(nome(page, "agentes")).toContainText("US$ 0,05");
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
  // Os metadados da faixa levam à mesma lista dos agentes trabalhando.
  await page.goto(app.url("/"));
  await expect(numero(page, "agentes").getByRole("link")).toHaveAttribute("href", /\/lista\/horas\?parte=agentes/);
  await expect(faixa(page).getByTestId("fonte-tempos")).toHaveCount(0);
  await faixa(page).locator(".indicador-info").click();
  const meta = faixa(page).getByRole("region");
  await expect(meta.getByRole("link", { name: "Abrir lista de Tempo dos agentes", exact: true })).toHaveAttribute("href", /\/lista\/horas\?parte=agentes/);
  await page.keyboard.press("Escape");
  await expect(meta).toHaveCount(0);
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
  await expect(numero(page, "agentes")).toHaveText("sem dado");
  await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 })).toHaveCount(4);
  // legado: a resposta antiga, sem `trabalho` nem nas factories.
  const semCamposNovos = (x: any) => { const { trabalho: _t, origens: _o, ...resto } = x; return resto; };
  c.dashboard = (p) => {
    const base = tresFalso(p) as any;
    return { ...semCamposNovos(base), porFactory: {
      "fa-loja": semCamposNovos(base.porFactory["fa-loja"]),
      "sem-factory": semCamposNovos(base.porFactory["sem-factory"]),
    } };
  };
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
    conversasVinculadas: { ...zeroBase.porFactory["fa-loja"].origens.conversasVinculadas, ms: 0, horas: 0, custoCentavos: 0, execucoes: 0 },
    total: { ...zeroBase.porFactory["fa-loja"].origens.total, ms: 546 * HORA, horas: 546, custoCentavos: zeroBase.porFactory["fa-loja"].origens.agentes.custoCentavos },
  } } } });
  await page.goto(app.url("/?factory=fa-loja&periodo=dia"));
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  await expect(numero(page, "agentes")).toHaveText("546");
  await expect(numero(page, "conversas")).toHaveText("0");
});

test("TD-4 A-4 faixa responsiva mantém linhas, rótulos, filtros e alvo de toque (A-4, B-1)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: (p) => tresFalso(p) });
  await page.goto(app.url("/"));
  await expect(titulo(page)).toContainText("Tempo dos agentes");
  // Conta apenas os blocos principais visíveis da grade; detalhe aninhado de sem vínculo não é outra parcela.
  const linhas = () => page.locator(".tempo-partes > .tempo-bloco:visible").evaluateAll((es) => new Set(es.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  // 1140 px: os quatro blocos principais compartilham uma linha e a faixa mede 82 px.
  await page.setViewportSize({ width: 1140, height: 662 });
  await expect.poll(() => alturaDaFaixa(page)).toBe(82);
  expect(await linhas(), "1140: uma linha de grade").toBe(1);
  // 1139, 984 e 983 px: quatro blocos em uma linha. Em 390 px: no máximo duas linhas para os quatro blocos.
  // A página pode rolar na vertical; a 984 × 662 não é mais exigida (B-2).
  for (const largura of [1139, 984, 983, 390]) {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 662 });
    if (largura === 390) await expect.poll(linhas, { message: "390: quatro blocos em até duas linhas" }).toBeLessThanOrEqual(2);
    else await expect.poll(linhas, { message: `${largura}: quatro blocos numa linha` }).toBe(1);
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
  await expect(titulo(page)).not.toContainText("679");
  await expect(page.getByTestId("indicadores")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("indicador-execucoes").locator(".indicador-numero")).toHaveText("1.491");
  await expect(page.getByTestId("quadro")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("quadro-cartao").first()).toBeVisible();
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
    { i: "es", cor: "light", rotulos: ["agentes trabajando · cuesta ≈ 546,00\u00a0US$", "conversaciones", "tiempo solo abierto · no cuesta"], ajuda: "Explicar los tres tiempos", usos: "tú hablando con los bots, un bot hablando con otro, automatizaciones y otros usos sin factory" },
    { i: "en", cor: "dark", rotulos: ["agents working · costs ≈ US$ 546.00", "conversations", "open time only · costs nothing"], ajuda: "Explain the three times", usos: "you talking to the bots, a bot talking to another, automations and other uses without a factory" },
  ] as const;
  for (const { i, cor, rotulos, ajuda, usos } of casos) {
    const page = await abreTelaEm(browser, app.url("/"), i, { prepara: (p) => cena(p, { dashboard: (q) => tresFalso(q) }), pronta: (p) => expect(p.getByTestId("tempos-faixa")).toBeVisible() }, [1272, 649], cor);
    // O cabeçalho é estável; horas e custos aparecem nas parcelas traduzidas (A-1, A-2)
    await expect(titulo(page)).toBeVisible();
    await expect(nome(page, "agentes")).toHaveText(rotulos[0]);
    // o custo entra no rótulo (B-5): "≈ US$ 2,00" com a vírgula ou o ponto do idioma
    await expect(nome(page, "conversas")).toContainText(rotulos[1]);
    await expect(nome(page, "conversas")).toContainText(i === "es" ? /2,00\u00a0US\$/ : /US\$[\u00a0 ]2\.00/);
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
  await cena(page, { dashboard: (p) => tresTemposDaTabela(p) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/?factory=fa-loja"));
  await expect(nome(page, "total")).toContainText("US$ 0,03");
  const totalFaLoja = Number((await numero(page, "total").innerText()).replace(/[^0-9]/g, ""));
  const agentesFaLoja = Number((await numero(page, "agentes").innerText()).replace(/[^0-9]/g, ""));
  const conversasFaLoja = Number((await numero(page, "conversas").innerText()).replace(/[^0-9]/g, ""));
  await expect(nome(page, "agentes")).toContainText("US$ 0,02");
  await expect(nome(page, "conversas")).toContainText("US$ 0,01");
  await expect(nome(page, "total")).toContainText("US$ 0,03");
  await page.goto(app.url("/?factory=fa-atelie"));
  await expect(nome(page, "total")).toContainText("US$ 0,05");
  const totalFaAtelie = Number((await numero(page, "total").innerText()).replace(/[^0-9]/g, ""));
  const agentesFaAtelie = Number((await numero(page, "agentes").innerText()).replace(/[^0-9]/g, ""));
  await expect(nome(page, "agentes")).toContainText("US$ 0,05");
  await expect(nome(page, "total")).toContainText("US$ 0,05");
  await page.goto(app.url("/"));
  await expect(nome(page, "total")).toContainText("US$ 0,09");
  await expect(nome(page, "semVinculo")).toContainText("US$ 0,01");
  const totalGlobal = Number((await numero(page, "total").innerText()).replace(/[^0-9]/g, ""));
  const agentesGlobal = Number((await numero(page, "agentes").innerText()).replace(/[^0-9]/g, ""));
  const conversasGlobal = Number((await numero(page, "conversas").innerText()).replace(/[^0-9]/g, ""));
  const semVinculo = Number((await numero(page, "semVinculo").innerText()).replace(/[^0-9]/g, ""));
  await expect(nome(page, "semVinculo")).toContainText("US$ 0,01");
  expect(totalFaLoja).toBe(3);
  expect(totalFaAtelie).toBe(5);
  expect(totalFaLoja + totalFaAtelie + semVinculo).toBe(totalGlobal);
  expect(agentesFaLoja).toBe(2);
  expect(conversasFaLoja).toBe(1);
  expect(agentesFaAtelie).toBe(5);
  expect(agentesGlobal).toBe(7);
  expect(conversasGlobal).toBe(2);
  expect(semVinculo).toBe(1);
  expect(totalGlobal).toBe(9);
  // As parcelas de agente fecham em 7¢; conversa ligada A (1¢) e S (1¢) completam 9¢.
  await expect(nome(page, "agentes")).toContainText("US$ 0,07");
  await expect(nome(page, "conversas")).toContainText("US$ 0,02");
  await expect(nome(page, "total")).toContainText("US$ 0,09");
});
