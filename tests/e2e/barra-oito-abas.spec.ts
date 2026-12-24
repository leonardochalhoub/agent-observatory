// F58 barra-oito-abas: a barra do alto cabe com oito abas, em toda largura e nos três idiomas. Dados fictícios.
// A aba Desempenho é de outra folha: enquanto ela não existe, o teste a põe no DOM; para medir as sete, ele a esconde.
import type { Browser, Page } from "@playwright/test";
import { expect, type App, test } from "./app";

test.describe.configure({ timeout: 90_000 });
const calma = expect.configure({ timeout: 15_000 });

const IDIOMAS = ["pt", "es", "en"] as const;
type Idioma = (typeof IDIOMAS)[number];
const NOVA = { pt: "Desempenho", es: "Desempeño", en: "Performance" } as const;
const NOMES = { pt: "Português (Brasil)", es: "Español (España)", en: "English (United States)" } as const;
const LARGURAS = [360, 390, 600, 720, 721, 860, 984, 1099, 1100, 1199, 1200, 1201, 1248, 1440] as const;

// números grandes nas três abas que mostram contagem
const CAMINHO = {
  passos: [{ tipo: "factory", nome: "Factory Horta", href: "/factories/horta" }],
  abas: {
    tarefas: { href: "/tarefas?factory=horta", n: 113, por: "Factory Horta" },
    execucoes: { href: "/execucoes?tarefa=10", n: 2251, por: "Tarefa" },
    traces: { href: "/traces?tarefa=10", n: 11199, por: "Tarefa" },
  },
};

async function abre(browser: Browser, app: App, idioma: Idioma, width = 1248) {
  const contexto = await browser.newContext({ colorScheme: "light", viewport: { width, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
  const page = await contexto.newPage();
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: CAMINHO }));
  await page.goto(app.url("/tarefas/10"));
  await calma(page.locator("header.top .aba-n")).toHaveCount(3);
  return page;
}

/** Deixa a barra com sete ou oito abas. */
const comAbas = (page: Page, quantas: 7 | 8, nome: string) => page.evaluate(([n, rotulo]) => {
  const nav = document.querySelector("header.top nav")!;
  let nova = nav.querySelector<HTMLAnchorElement>('a[href="/desempenho"]');
  if (!nova) {
    const factories = nav.querySelector('a[href="/factories"]')!;
    nova = factories.cloneNode(true) as HTMLAnchorElement;
    nova.removeAttribute("aria-current");
    nova.setAttribute("href", "/desempenho");
    nova.textContent = rotulo as string;
    factories.after(nova);
  }
  nova.style.display = n === 8 ? "" : "none";
}, [quantas, nome] as const);

const mede = (page: Page) => page.locator("header.top").evaluate((h) => {
  const caixa = (e: Element) => e.getBoundingClientRect();
  const nav = h.querySelector("nav")!;
  const abas = [...nav.querySelectorAll("a")].filter((a) => a.checkVisibility());
  const botao = h.querySelector(".idioma-botao")!;
  const linguas = botao.checkVisibility() ? [botao] : [...h.querySelectorAll(".idioma-opcao")];
  const tema = h.querySelector('[data-testid="tema"]')!;
  const marca = h.querySelector(".marca")!;
  const itens = [marca, ...abas, ...linguas, tema];
  const nome = (e: Element) => e.textContent?.trim() || e.getAttribute("title") || e.getAttribute("aria-label") || e.className;
  const sobre = itens.flatMap((a, k) => itens.slice(k + 1).filter((b) => {
    const [x, y] = [caixa(a), caixa(b)];
    return x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5;
  }).map((b) => `${nome(a)} / ${nome(b)}`));
  /** altura que recebe o clique no meio do elemento (o desenho pode ser menor) */
  const alvo = (e: Element) => {
    const r = caixa(e), x = r.left + r.width / 2, meio = r.top + r.height / 2;
    const dele = (y: number) => !!document.elementFromPoint(x, y) && e.contains(document.elementFromPoint(x, y));
    let [cima, baixo] = [meio, meio];
    while (dele(cima - 1)) cima--;
    while (dele(baixo + 1)) baixo++;
    return baixo - cima + 1;
  };
  const porLinha = new Map<number, number>();
  for (const a of abas) porLinha.set(Math.round(caixa(a).top), (porLinha.get(Math.round(caixa(a).top)) ?? 0) + 1);
  const idioma = caixa(botao.checkVisibility() ? botao : h.querySelector(".idioma-trilho")!);
  return {
    sobra: [document.documentElement.scrollWidth - innerWidth, h.scrollWidth - h.clientWidth, nav.scrollWidth - nav.clientWidth],
    fora: itens.filter((e) => caixa(e).left < 0 || caixa(e).right > innerWidth).map(nome),
    cortadas: abas.filter((a) => a.scrollWidth > a.clientWidth).map(nome),
    sobre,
    alto: caixa(h).height,
    linhas: [...porLinha.values()],
    altAbas: [...new Set(abas.map((a) => caixa(a).height))],
    abaixo: Math.round(Math.min(...abas.map((a) => caixa(a).top))),
    pad: getComputedStyle(abas[0]!).paddingLeft,
    letra: parseFloat(getComputedStyle(abas[0]!).fontSize),
    idioma: [idioma.width, idioma.height],
    meios: [marca, tema].map((e) => Math.round((caixa(e).top + caixa(e).bottom) / 2)),
    folgaTema: Math.round(caixa(tema).left - idioma.right),
    nomeDaMarca: caixa(h.querySelector(".marca-nome")!).width > 40,
    alvos: Math.min(...[...linguas, tema].map(alvo)),
    alvosDoCelular: innerWidth <= 720 ? Math.min(...[marca, ...abas].map(alvo)) : null,
  };
});

test("BO-1: com oito e com sete abas, nada rola, corta ou se sobrepõe, e cada faixa de largura tem o seu desenho", async ({ browser, start }) => {
  const app = await start();
  const erros: string[] = [];
  for (const i of IDIOMAS) {
    const page = await abre(browser, app, i);
    for (const w of LARGURAS) {
      await page.setViewportSize({ width: w, height: 790 });
      for (const quantas of [8, 7] as const) {
        await comAbas(page, quantas, NOVA[i]);
        const m = await mede(page);
        const celular = w <= 720, duas = w > 720 && w <= 1099, largo = w >= 1200;
        const confere = (nome: string, ok: boolean) => { if (!ok) erros.push(`${i} ${w} ${quantas} abas: ${nome} ${JSON.stringify(m)}`); };
        confere("rolagem lateral", m.sobra.every((s) => s <= 0));
        confere("item fora da janela, aba cortada ou sobreposição", m.fora.length + m.cortadas.length + m.sobre.length === 0);
        confere("altura da barra", celular ? m.alto > 92 && m.alto <= 144 : m.alto === (duas ? 92 : 48));
        confere("linhas de abas", JSON.stringify(m.linhas) === JSON.stringify(celular ? [4, quantas - 4] : [quantas]));
        confere("altura das abas", JSON.stringify(m.altAbas) === JSON.stringify([celular ? 44 : 32]));
        confere("alvo de 44 px no idioma e no tema", m.alvos >= 44);
        confere("alvo de 44 px na marca e nas abas do celular", m.alvosDoCelular === null || m.alvosDoCelular >= 44);
        confere("12 px entre o idioma e o tema", m.folgaTema === 12);
        confere("idioma", JSON.stringify(m.idioma) === JSON.stringify(largo ? [108, 32] : [94, 32]));
        confere("nome da marca à vista só a partir de 380", m.nomeDaMarca === w >= 380);
        if (duas) confere("abas na segunda linha, marca e tema na primeira", m.abaixo >= 48 && m.meios.every((y) => y >= 23 && y <= 26));
        if (!celular) confere("respiro das abas", m.pad === (w <= 1199 ? "5px" : w <= 1320 ? "8px" : "12px"));
        confere("letra das abas", m.letra === (w <= 379 ? 12 : celular ? 13 : 14));
      }
    }
    await page.context().close();
  }
  expect(erros).toEqual([]);
});

test("BO-2: a partir de 1200 px só as três bandeiras, com o nome para o leitor de tela e no title, teclado, foco e pino sob a escolhida", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt");
  const radio = (i: Idioma) => page.getByRole("radio", { name: NOMES[i], exact: true });
  const opcoes = page.locator(".idioma-trilho .idioma-opcao");
  await calma(opcoes).toHaveCount(3);
  expect(await opcoes.evaluateAll((l) => l.map((e) => ({ texto: (e as HTMLElement).innerText.trim(), title: e.getAttribute("title"), tamanho: [e.getBoundingClientRect().width, e.getBoundingClientRect().height], bandeira: e.querySelector(".bandeira")!.getBoundingClientRect().width }))))
    .toEqual(IDIOMAS.map((i) => ({ texto: "", title: NOMES[i], tamanho: [34, 26], bandeira: 18 })));
  /** o pino: tamanho e distância da borda do trilho */
  const pino = () => page.locator(".idioma-pino").evaluate((p) => { const [a, t] = [p, p.parentElement!].map((e) => e.getBoundingClientRect()); return [a!.width, a!.height, Math.round(a!.left - t!.left), getComputedStyle(p).backgroundColor !== getComputedStyle(p.parentElement!).backgroundColor]; });
  await calma.poll(pino).toEqual([34, 26, 3, true]);
  await page.locator("header.top nav a").last().focus();
  await page.keyboard.press("Tab");
  await calma(radio("pt")).toBeFocused();
  expect(await radio("pt").evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth]; })).toEqual(["solid", "2px"]);
  await page.keyboard.press("ArrowRight");
  await calma(radio("es")).toBeFocused();
  await calma(radio("es")).toBeChecked();
  await calma(page.locator("header.top").getByRole("status")).toHaveText(`Idioma: ${NOMES.es}`);
  await calma.poll(pino).toEqual([34, 26, 37, true]);
  await page.keyboard.press("End");
  await calma(radio("en")).toBeChecked();
  await calma.poll(pino).toEqual([34, 26, 71, true]);

  // a lista do botão: até 720 px a 8 px da borda da janela; acima, a 92 px, onde já fica hoje
  const botao = page.locator("header.top .idioma-botao");
  for (const [w, borda] of [[720, 8], [721, 92], [984, 92]] as const) {
    await page.setViewportSize({ width: w, height: 790 });
    await botao.click();
    const lista = page.getByTestId("idioma-lista");
    await calma(lista).toBeVisible();
    const [l, b] = [(await lista.boundingBox())!, (await botao.boundingBox())!];
    expect(Math.round(w - (l.x + l.width)), `${w}: distância da borda`).toBe(borda);
    expect(l.y, `${w}: abaixo da primeira linha`).toBeGreaterThanOrEqual(b.y + b.height);
    await page.keyboard.press("Escape");
    await calma(lista).toBeHidden();
  }
  await page.context().close();
});

test("BO-3: com a barra de duas linhas, a página do trace continua sem rolar o documento", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt", 984);
  await page.goto(app.url(`/traces/${app.runId("sup-main")}`));
  await calma(page.getByTestId("span-linha").first()).toBeVisible();
  for (const [width, height] of [[900, 662], [984, 662], [1099, 790], [1100, 790]] as const) {
    await page.setViewportSize({ width, height });
    await calma.poll(() => page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight), { message: `${width}x${height}` }).toBeLessThanOrEqual(0);
  }
  await page.context().close();
});
