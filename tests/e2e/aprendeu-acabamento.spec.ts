// F73 aprendeu-acabamento: a aparência da amostra (anexo I da spec), medida pelo estilo calculado. Todo dado é inventado.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { LICOES, RESPOSTA, type DesempenhoAprendeu, type LicaoAprendida } from "./aprendeu-cena";

test.describe.configure({ timeout: 90_000 });
expect.configure({ timeout: 10_000 });

const LONGA = "Antes de abrir folha, o responsável confere o ambiente, separa o que mudou, roda só o teste do arquivo tocado e anota a causa da demora no registro do canteiro.";
const volta = (tarefa: number, minutos: number, fim: string) => ({ tarefa, titulo: `Canteiro ${tarefa} pronto para colher`, minutos, fim });
const lado = (com: number, de: number, minutos: number | null) => ({ com, de, minutos });
const lic = (base: LicaoAprendida, x: Partial<LicaoAprendida> & Pick<LicaoAprendida, "antes" | "depois">): LicaoAprendida => ({
  ...base, voltouEm: [], ...x, antesMin: x.antes.minutos, depoisMin: x.depois.minutos,
});

// Na ordem da rota: voltou, voltou, cedo, não voltou, ajudou. A segunda custou mais (300 min contra 10): a tela não reordena.
const L: LicaoAprendida[] = [
  lic(LICOES[6]!, {
    licao: LONGA, forma: "texto", onde: "licoes/077-canteiro.md", desde: "2026-12-10T15:00:00.000Z", tarefa: 257,
    antes: lado(13, 147, 8.4), depois: lado(2, 3, 6),
    voltouEm: [volta(298, 7, "2026-12-11T15:00:00.000Z"), volta(320, 3, "2026-12-19T15:00:00.000Z")],
  }),
  lic(LICOES[0]!, {
    forma: "texto", antes: lado(0, 0, null), depois: lado(6, 12, 21),
    voltouEm: [301, 305, 309, 312, 316, 320].map((n) => volta(n, 50, "2026-12-15T15:00:00.000Z")),
  }),
  lic(LICOES[1]!, { causa: "testes", forma: "trava", antes: lado(3, 18, 2), depois: lado(0, 0, null) }),
  lic(LICOES[2]!, { causa: "codigo", forma: "trava", antes: lado(3, 18, 13.5), depois: lado(0, 17, 3.5) }),
  lic(LICOES[3]!, { causa: "parada", leitura: "ajudou", antes: lado(4, 16, 22), depois: lado(1, 16, 6.5), voltouEm: [volta(305, 46, "2026-12-12T15:00:00.000Z")] }),
];

type Causa = DesempenhoAprendeu["causas"][number];
type LicaoDaCausa = NonNullable<Causa["licao"]>;
const daCausa = (leitura: LicaoDaCausa["leitura"], com: number, de: number): LicaoDaCausa => ({ leitura, com, de, desde: "2026-12-10T15:00:00.000Z", antesPct: 9, depoisPct: 4 });
const causa = (c: Causa["causa"], minutos: number, parte: number, licao: LicaoDaCausa): Causa => ({ causa: c, minutos, parte, tarefas: [298], licao });

function resposta(primeira: Causa["causa"] = "preparo", licao: LicaoDaCausa = daCausa("voltou", 12, 34)): DesempenhoAprendeu {
  const resto: Causa[] = [
    causa("testes", 58, 0.02, daCausa("cedo", 0, 2)),
    causa("codigo", 49, 0.02, daCausa("nao-voltou", 0, 17)),
    causa("parada", 38, 0.01, daCausa("ajudou", 1, 16)),
  ];
  return {
    ...RESPOSTA,
    licoes: L,
    causas: [causa(primeira, 926, 0.27, licao), ...resto],
    ciclo: {
      erro: { passaram: 112, de: 199, minutos: 453, passada: { passaram: 4, de: 9 } },
      licoes: { escritas: 5, naSemana: 2, faltam: 2 },
      travas: { n: 2, soTexto: 3 },
      ganho: { ajudaram: 1, voltaram: 2, cedo: 1 },
    },
    pedidoEntrega: { atual: 1669, passada: 4669 },
  };
}

async function abre(page: Page, url: string, largura = 1272, altura = 649) {
  const c = { corpo: resposta() };
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: c.corpo }));
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(url);
  return c;
}

const css = (loc: Locator, prop: string, pseudo?: "::before" | "::after") =>
  loc.first().evaluate((e, [p, q]) => getComputedStyle(e, q).getPropertyValue(p!), [prop, pseudo ?? null] as const);
const px = async (loc: Locator, prop: string, pseudo?: "::before" | "::after") => parseFloat(await css(loc, prop, pseudo));
/** A cor do token, lida dentro da aba. */
const token = (page: Page, nome: string) =>
  page.locator(".desempenho").evaluate((raiz, n) => {
    const i = document.createElement("i");
    i.style.color = `var(${n})`;
    raiz.appendChild(i);
    const cor = getComputedStyle(i).color;
    i.remove();
    return cor;
  }, nome);
const SEM_FUNDO = "rgba(0, 0, 0, 0)";
const caixa = async (loc: Locator) => (await loc.first().boundingBox())!;
const perto = (a: number, b: number, nome: string, tol = 2) => expect(Math.abs(a - b), `${nome}: ${a} e ${b}`).toBeLessThanOrEqual(tol);
/** Traço declarado em `n` px: a 1,5 de escala o navegador arredonda para baixo, em pixels do aparelho. */
const traco = async (loc: Locator, n: number, prop = "border-top-width", pseudo?: "::before") => {
  const w = await px(loc, prop, pseudo);
  // o Chromium arredonda a borda para baixo, em px inteiro: 1,5 vira 1
  expect(w, prop).toBeGreaterThanOrEqual(Math.floor(n));
  expect(w, prop).toBeLessThanOrEqual(n + 0.01);
};
const DESENHO = {
  volta: "M20 11a8 8 0 1 0-2.3 6.3", cedo: "M12 7.5V12l3 2", sim: "m5 12.5 4.5 4.5L19 7.5",
  texto: "M5 6h14M5 12h14M5 18h8", trava: "M8 11V8a4 4 0 0 1 8 0v3", seta: "m6 9 6 6 6-6",
};
/** O desenho `chave` é o primeiro filho da peça, com o traço da amostra e o tamanho pedido. */
async function desenho(peca: Locator, chave: keyof typeof DESENHO, lado: number) {
  const svg = peca.locator(":scope > svg:first-child");
  await expect(svg).toHaveAttribute("data-desenho", chave);
  await expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
  await expect(svg.locator(`path[d="${DESENHO[chave]}"]`)).toHaveCount(1);
  const c = await caixa(svg);
  expect([c.width, c.height], chave).toEqual([lado, lado]);
}

const licao = (page: Page, i: number) => page.locator(`[data-licao-i="${i}"]`);
const selo = (page: Page, i: number) => licao(page, i).locator(".al-selo span[data-leitura]");
const item = (page: Page, c: string) => page.locator(`.dc-causa[data-causa="${c}"]`);
const rolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
const sobra = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("1272 × 649, com deviceScaleFactor 1.5", () => {
  test.use({ deviceScaleFactor: 1.5 });

  test("AA-1: nos três idiomas a faixa fica em uma linha e a página em 649, também com o nome mais comprido (linha 8)", async ({ page, start }) => {
    const app = await start();
    const c = await abre(page, app.url("/desempenho"));
    const faixa = page.getByTestId("desempenho-pesa");
    for (const lingua of ["pt", "es", "en"]) {
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.origin }]);
      for (const primeira of ["preparo", "vaga", "partes"] as const) {
        c.corpo = resposta(primeira);
        await page.goto(app.url("/desempenho"));
        await expect(licao(page, 2)).toBeVisible();
        await expect(faixa.locator(".al-falta")).toContainText("15 h 26 min");
        const nome = `${lingua} ${primeira}`;
        perto((await caixa(faixa)).height, 44, `${nome} faixa`);
        const [falta, prazo] = [await caixa(faixa.locator(".al-falta")), await caixa(faixa.locator(".al-prazo"))];
        expect(falta.height, `${nome} esquerda`).toBeLessThanOrEqual(33);
        perto(falta.y + falta.height / 2, prazo.y + prazo.height / 2, `${nome} mesma linha`, 7);
        expect(falta.x + falta.width).toBeLessThanOrEqual(prazo.x + 1);
        expect(await rolagem(page), `${nome} altura`).toBeLessThanOrEqual(0);
        expect(await sobra(page), `${nome} largura`).toBe(0);
        // "semana passada" aparece inteira ou some inteira
        const dir = faixa.locator(".al-prazo > span");
        await expect(dir).toHaveCount(2);
        for (const i of [0, 1]) await expect(dir.nth(i)).toHaveCSS("white-space", "nowrap");
        const semana = await caixa(dir.nth(1));
        if (semana.y < prazo.y + 19) expect(semana.x + semana.width, `${nome} semana inteira`).toBeLessThanOrEqual(prazo.x + prazo.width + 1);
        else expect(semana.y).toBeGreaterThanOrEqual(prazo.y + 19);
      }
    }
    const prazo = faixa.locator(".al-prazo");
    for (const [p, v] of [["display", "flex"], ["flex-wrap", "wrap"], ["height", "20px"], ["overflow", "hidden"], ["min-width", "0px"]] as const)
      await expect(prazo).toHaveCSS(p, v);
    // o Chromium devolve `flex-end` como `flow-end`
    await expect(prazo).toHaveCSS("justify-content", /^(flex|flow)-end$/);
    await expect(faixa.locator(".al-falta")).toHaveCSS("flex-shrink", "0");

    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.origin }]);
    for (const [l, frase] of [
      [daCausa("voltou", 12, 34), "con lección, y volvió en 12 de 34 tareas"],
      [daCausa("nao-voltou", 0, 34), "con lección, y no volvió en 34 tareas"],
      [daCausa("ajudou", 1, 16), "con lección, y ayudó: 9% antes, 4% después"],
      [daCausa("cedo", 0, 0), "con lección desde el 10/12, pronto para decirlo"],
    ] as const) {
      c.corpo = resposta("preparo", l);
      await page.goto(app.url("/desempenho"));
      await expect(faixa.locator(".al-volta")).toHaveText(frase);
      await expect(faixa.locator(".al-volta svg")).toHaveCount(l.leitura === "voltou" ? 1 : 0);
    }
  });

  test("AA-2: a ordem é a da rota; o cabeçalho da caixa com a escala sobre as barras (linhas 1 e 2)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    await expect(page.locator("[data-licao-i] .al-txt b")).toHaveText(["Refeita por preparo", "Esperou vaga ou memória", "Testes demais"]);
    await expect(page.locator(".al-cab > span:not(:empty)")).toHaveText(["Lição", "Entrou como", /Tarefas com esse erro/, "Leitura"]);
    const esc = page.locator(".al-escala");
    await expect(esc.locator(":scope > span")).toHaveText(["Tarefas com esse erro", "0", "50%"]);
    expect(await css(esc, "grid-template-columns")).toMatch(/^176px /);
    await expect(esc).toHaveCSS("column-gap", "8px");
    const barra = await caixa(licao(page, 0).locator(".desempenho-barra.antes"));
    const zero = await caixa(esc.locator(":scope > span").nth(1));
    const max = await caixa(esc.locator(":scope > span").nth(2));
    perto(zero.x, barra.x, "0 na ponta esquerda");
    perto(max.x + max.width, barra.x + barra.width, "máximo na ponta direita");
    await page.getByTestId("licao-filtro-voltou").click();
    await expect(page.locator("[data-licao-i] .al-txt b")).toHaveText(["Refeita por preparo", "Esperou vaga ou memória"]);
  });

  test("AA-3: antes e depois: rótulo, valor e barra; lado sem medida e com menos de 5 tarefas (linhas 3 e 4)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const [ink, muted, grafite, tom3] = [await token(page, "--color-ink"), await token(page, "--color-muted"), await token(page, "--grafite"), await token(page, "--tom-3")];
    const ad = licao(page, 0).locator(".al-ad");
    expect(await css(ad, "grid-template-columns")).toMatch(/^50px 118px /);
    const valor = (i: number, q: string) => licao(page, i).locator(`.al-valor[data-lado="${q}"]`);
    const barra = (i: number, q: string) => licao(page, i).locator(`.desempenho-barra.${q}`);
    const rotulo = await caixa(ad.locator('.al-quando[data-lado="antes"]'));
    const [v, b] = [await caixa(valor(0, "antes")), await caixa(barra(0, "antes"))];
    expect(rotulo.x).toBeLessThan(v.x);
    expect(v.x).toBeLessThan(b.x);
    perto(v.width, 118, "valor");
    perto(b.width, 146, "barra", 3);

    await expect(valor(0, "antes")).toHaveText("13 de 147 · 9%");
    await expect(valor(0, "antes").locator("b")).toHaveText("13");
    await expect(valor(0, "antes").locator("b")).toHaveCSS("font-weight", "600");
    await expect(valor(0, "antes").locator("b")).toHaveCSS("color", ink);
    await expect(valor(0, "antes")).toHaveCSS("color", muted);
    await expect(valor(0, "antes")).toHaveCSS("font-size", "13px");
    await expect(valor(0, "antes")).toHaveCSS("line-height", "17px");
    await expect(barra(1, "depois").locator("i")).toHaveCSS("background-color", ink);
    await expect(barra(0, "antes").locator("i")).toHaveCSS("background-color", tom3);
    // a escala é o maior lado COM barra (50%): o "2 de 3" não entra
    perto((await caixa(barra(0, "antes").locator("i"))).width, (b.width * 9) / 50, "9 sobre 50", 2);
    perto((await caixa(barra(1, "depois").locator("i"))).width, b.width, "50 sobre 50", 1);

    const semBarra = async (i: number, q: string, texto: string, contagem: string | null) => {
      await expect(valor(i, q)).toHaveText(texto);
      await expect(valor(i, q).locator("b")).toHaveText(contagem === null ? [] : [contagem]);
      const t = barra(i, q);
      await expect(t).toHaveClass(/\bsem\b/);
      await expect(t.locator("i")).toHaveCount(0);
      await expect(t).toHaveCSS("border-top-style", "dashed");
      await expect(t).toHaveCSS("border-top-color", grafite);
      await expect(t).toHaveCSS("background-color", SEM_FUNDO);
      await traco(t, 1);
      perto((await caixa(t)).height, 8, "trilha", 0.5);
    };
    await semBarra(0, "depois", "2 de 3", "2");
    await semBarra(1, "antes", "não era medida", null);
    await semBarra(2, "depois", "nenhuma ainda", null);
    await expect(valor(1, "antes")).toHaveCSS("color", muted);
    // o outro lado da mesma lição continua com barra
    await expect(barra(1, "depois").locator("i")).toHaveCount(1);
    await expect(barra(2, "antes").locator("i")).toHaveCount(1);
  });

  test("AA-4: etiqueta e selo com desenho, borda e a linha de baixo (linhas 5 e 6)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    await page.getByRole("button", { name: "Ver todas (5)" }).click();
    const [ink, muted, grafite, passou, borda, trilho] = [
      await token(page, "--color-ink"), await token(page, "--color-muted"), await token(page, "--grafite"),
      await token(page, "--passou"), await token(page, "--color-border"), await token(page, "--trilho"),
    ];
    for (const [i, chave, palavra] of [[0, "texto", "só texto"], [2, "trava", "trava"]] as const) {
      const e = licao(page, i).locator(".al-tag span[data-forma]");
      await expect(e).toHaveText(palavra);
      await desenho(e, chave, 12);
      perto((await caixa(e)).height, 20, "etiqueta", 0.5);
      for (const [p, v] of [["border-top-left-radius", "5px"], ["border-top-color", borda], ["font-size", "12px"], ["font-weight", "500"], ["color", ink], ["background-color", SEM_FUNDO]] as const)
        await expect(e).toHaveCSS(p, v);
      await traco(e, 1);
    }
    for (const [i, chave, palavra] of [[0, "volta", "o erro voltou"], [2, "cedo", "cedo para dizer"], [3, "sim", "não voltou"], [4, "sim", "ajudou"]] as const) {
      await expect(selo(page, i)).toHaveText(palavra);
      await desenho(selo(page, i), chave, 12);
      await expect(selo(page, i)).toHaveCSS("color", ink);
    }
    expect(await css(selo(page, 0), "box-shadow")).toContain(passou);
    expect(await css(selo(page, 0), "box-shadow")).toContain("1.5px");
    await expect(selo(page, 0)).toHaveCSS("font-weight", "600");
    await expect(selo(page, 2)).toHaveCSS("border-top-style", "dashed");
    await expect(selo(page, 2)).toHaveCSS("border-top-color", grafite);
    await traco(selo(page, 2), 1);
    await expect(selo(page, 2)).toHaveCSS("font-weight", "500");
    await expect(selo(page, 2)).toHaveCSS("box-shadow", "none");
    await expect(selo(page, 3)).toHaveCSS("box-shadow", "none");
    await expect(selo(page, 3)).toHaveCSS("border-top-width", "0px");
    await expect(selo(page, 4)).toHaveCSS("background-color", trilho);

    const sub = (i: number) => licao(page, i).locator(".al-selo small");
    await expect(sub(0)).toHaveText("última vez em 19/12");
    await expect(sub(0)).toHaveCSS("font-size", "12px");
    await expect(sub(0)).toHaveCSS("line-height", "16px");
    await expect(sub(0)).toHaveCSS("color", muted);
    await expect(sub(2)).toHaveText("0 de 15 tarefas depois");
    await expect(sub(3)).toHaveCount(0);
    await expect(sub(4)).toHaveCount(0);
  });

  test("AA-5: a faixa: rótulos apagados, pontos entre as frases, números em destaque e o desenho (linha 7)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const [ink, muted] = [await token(page, "--color-ink"), await token(page, "--color-muted")];
    const faixa = page.getByTestId("desempenho-pesa");
    await expect(faixa.locator(".al-m").first()).toHaveText("Ainda pesa:");
    for (const m of await faixa.locator(".al-m").all()) await expect(m).toHaveCSS("color", muted);
    await expect(faixa.locator(".al-m")).toContainText(["Ainda pesa:", "Do pedido à entrega:", "semana passada, 77 h 49 min"]);
    const frases = faixa.locator(".al-falta > span");
    await expect(frases).toHaveCount(3);
    for (const i of [1, 2]) {
      expect(await css(frases.nth(i), "content", "::before")).toContain("·");
      expect(await css(frases.nth(i), "color", "::before")).toBe(muted);
    }
    await expect(faixa.locator(".al-falta b")).toHaveText(["15 h 26 min", "12", "34"]);
    await expect(faixa.locator(".al-prazo b")).toHaveText(["27 h 49 min"]);
    for (const b of await faixa.locator("b").all()) {
      await expect(b).toHaveCSS("font-weight", "600");
      await expect(b).toHaveCSS("color", ink);
    }
    await desenho(faixa.locator(".al-volta"), "volta", 14);
    const xs = await Promise.all([0, 1, 2].map(async (i) => (await caixa(frases.nth(i))).x));
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    await expect(faixa.locator(".al-prazo")).toHaveAttribute("title", "Do pedido à entrega: 27 h 49 min · semana passada, 77 h 49 min");
  });

  test("AA-6: filtros com contagem; o escolhido tem só a borda e o texto fortes (linha 9)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const [ink, muted, borda] = [await token(page, "--color-ink"), await token(page, "--color-muted"), await token(page, "--color-border")];
    const botoes = page.locator(".desempenho-filtros button");
    await expect(botoes.locator("small")).toHaveText(["5", "2", "1", "1", "2"]);
    await expect(botoes.first().locator("small")).toHaveCSS("font-size", "12px");
    await expect(botoes.first().locator("small")).toHaveCSS("font-weight", "600");
    await expect(botoes.first().locator("small")).toHaveCSS("margin-left", "5px");
    const confere = async (chave: string, cor: string, linha: string) => {
      const b = page.getByTestId(`licao-filtro-${chave}`);
      await expect(b).toHaveCSS("color", cor);
      await expect(b).toHaveCSS("border-top-color", linha);
      await expect(b).toHaveCSS("background-color", SEM_FUNDO);
    };
    await confere("todas", ink, ink);
    await confere("voltou", muted, borda);
    await page.getByTestId("licao-filtro-voltou").click();
    await page.mouse.move(0, 0);
    await confere("voltou", ink, ink);
    await confere("todas", muted, borda);
  });

  test("AA-7: entre os blocos, só a seta de 9 px no meio da altura (linha 10)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const muted = await token(page, "--color-muted");
    const blocos = page.locator(".desempenho-ciclo button");
    await expect(blocos).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      const b = blocos.nth(i);
      await expect(b).toHaveCSS("border-left-width", "0px");
      expect(await css(b, "content", "::after")).toBe("none");
      if (i === 0) {
        expect(await css(b, "content", "::before")).toBe("none");
        continue;
      }
      expect(await css(b, "content", "::before")).toBe('""');
      expect(await css(b, "width", "::before")).toBe("9px");
      expect(await css(b, "height", "::before")).toBe("9px");
      await traco(b, 1.5, "border-top-width", "::before");
      await traco(b, 1.5, "border-right-width", "::before");
      expect(await css(b, "border-top-color", "::before")).toBe(muted);
      expect(await css(b, "transform", "::before")).toMatch(/^matrix\(0\.707/);
      perto(await px(b, "top", "::before"), (await caixa(b)).height / 2, "meio da altura", 6);
    }
  });

  test("AA-8: a frase comprida fechada tem duas linhas com folga; aberta, fica inteira (linha 12)", async ({ page, start }) => {
    expect(LONGA.length).toBe(160);
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const p = licao(page, 0).locator(".al-txt p");
    const cortada = () => p.evaluate((e) => e.scrollHeight - e.clientHeight > 1);
    await expect(p).toHaveCSS("-webkit-line-clamp", "2");
    expect(await cortada()).toBe(true);
    const [li, txt] = [await caixa(licao(page, 0)), await caixa(licao(page, 0).locator(".al-txt"))];
    expect(txt.y - li.y).toBeGreaterThanOrEqual(6);
    expect(li.y + li.height - txt.y - txt.height).toBeGreaterThanOrEqual(6);
    await licao(page, 0).locator("button[aria-expanded]").click();
    await expect(p).toHaveCSS("-webkit-line-clamp", "none");
    expect(await cortada()).toBe(false);
  });

  test("AA-9: a linha aberta em duas colunas, com todas as tarefas e o que se sabe da lição (linha 13)", async ({ page, start }) => {
    const app = await start();
    const c = await abre(page, app.url("/desempenho"));
    const [aberta, muted] = [await token(page, "--aberta"), await token(page, "--color-muted")];
    await licao(page, 1).locator("button[aria-expanded]").click();
    const det = licao(page, 1).locator(".al-det");
    await expect(licao(page, 1)).toHaveCSS("background-color", aberta);
    await expect(det.locator("h3")).toHaveText(["Voltou em 6 tarefas", "Sobre a lição"]);
    const sec = det.locator(":scope > section");
    await expect(sec).toHaveCount(2);
    const [a, b] = [await caixa(sec.nth(0)), await caixa(sec.nth(1))];
    perto(a.y, b.y, "mesma altura");
    perto(b.x - a.x - a.width, 40, "vão");
    perto(a.width / b.width, 1.25, "proporção", 0.05);
    const itens = sec.nth(0).locator("li");
    await expect(itens).toHaveCount(6);
    await expect(itens.nth(1)).toHaveCSS("border-top-style", "solid");
    await traco(itens.nth(1), 1);
    const link = itens.first().locator("a");
    await expect(link).toHaveAttribute("href", /tarefa=301/);
    perto((await caixa(link)).height, 28, "link", 1);
    const min = itens.first().locator("span");
    await expect(min).toHaveText("50 min");
    await expect(min).toHaveCSS("color", muted);
    const [l, m] = [await caixa(link), await caixa(min)];
    expect(m.x).toBeGreaterThan(l.x + l.width - 1);
    perto(m.x + m.width, a.x + a.width, "minutos à direita");
    await expect(sec.nth(1).locator("dd").first()).toHaveText("skill de lições da Factory");

    await licao(page, 0).locator("button[aria-expanded]").click();
    const dl = licao(page, 0).locator(".al-det > section").nth(1);
    await expect(dl.locator("dt")).toHaveText(["Guardada em", "Escrita em", "Custou desde então", "Minutos por tarefa", "O que falta"]);
    await expect(dl.locator("dd")).toHaveText(["lição 077 da Factory", /10\/12.*pela tarefa 257$/, "10 min, somando as 2 tarefas", "8,4 antes, 6,0 depois", "virar trava, para barrar antes de gastar"]);

    await licao(page, 2).locator("button[aria-expanded]").click();
    const sem = licao(page, 2).locator(".al-det > section");
    await expect(sem.nth(0).locator("h3")).toHaveText("Ainda não voltou");
    await expect(sem.nth(0).locator("p")).toHaveText("Nenhuma tarefa começou depois desta lição. A conta precisa de 15.");
    await expect(sem.nth(1).locator("dt")).toHaveText(["Guardada em", "Escrita em"]);

    await page.getByRole("button", { name: "Ver todas (5)" }).click();
    await licao(page, 4).locator("button[aria-expanded]").click();
    const uma = licao(page, 4).locator(".al-det > section").nth(1);
    await expect(uma).toContainText("46 min, somando a tarefa");
    await expect(uma).not.toContainText("O que falta");

    // trava já barra o erro: mesmo com 2 voltas, não há o que falte
    c.corpo = { ...resposta(), licoes: [{ ...L[0]!, forma: "trava" }, ...L.slice(1)] };
    await page.goto(app.url("/desempenho"));
    await licao(page, 0).locator("button[aria-expanded]").click();
    await expect(dl.locator("dt")).toHaveText(["Guardada em", "Escrita em", "Custou desde então", "Minutos por tarefa"]);
  });

  test("AA-10: Ver todas sem caixa e seta de traço fino, em Lições e em Causas; o selo de Causas (linhas 14, 15 e 16)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const [ink, grafite, passou, trilho] = [await token(page, "--color-ink"), await token(page, "--grafite"), await token(page, "--passou"), await token(page, "--trilho")];
    const soTexto = async (b: Locator) => {
      for (const [p, v] of [["border-top-width", "0px"], ["background-color", SEM_FUNDO], ["box-shadow", "none"], ["padding-left", "0px"], ["font-size", "13px"], ["font-weight", "600"], ["color", ink]] as const)
        await expect(b).toHaveCSS(p, v);
      perto((await caixa(b)).height, 28, "altura", 0.5);
    };
    const seta = async (botao: Locator) => {
      const svg = botao.locator("svg");
      await expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
      await expect(svg).toHaveCSS("stroke-width", "2px");
      await expect(svg.locator(`path[d="${DESENHO.seta}"]`)).toHaveCount(1);
      perto((await caixa(svg)).width, 18, "seta", 0.5);
    };
    const todas = page.locator(".al-pe .desempenho-todas");
    await soTexto(todas);
    await seta(licao(page, 0).locator("button[aria-expanded]"));
    await todas.click();
    await expect(todas).toHaveText("Ver menos");
    await soTexto(todas);

    await page.getByTestId("visao-causas").click();
    await soTexto(page.getByTestId("causas-todas"));
    await seta(item(page, "preparo").locator(".dc-seta"));
    for (const [c, chave, texto] of [["preparo", "volta", "voltou em 12 de 34"], ["testes", "cedo", "cedo para dizer"], ["codigo", "sim", "não voltou"], ["parada", "sim", "ajudou"]] as const) {
      const s = item(page, c).locator(".dc-selo");
      await expect(s).toHaveText(texto);
      await desenho(s, chave, 12);
    }
    const s = (c: string) => item(page, c).locator(".dc-selo");
    expect(await css(s("preparo"), "box-shadow")).toContain(passou);
    await expect(s("testes")).toHaveCSS("border-top-style", "dashed");
    await expect(s("testes")).toHaveCSS("border-top-color", grafite);
    await expect(s("testes")).toHaveCSS("font-weight", "500");
    await traco(s("testes"), 1);
    await expect(s("codigo")).toHaveCSS("box-shadow", "none");
    await expect(s("parada")).toHaveCSS("background-color", trilho);
  });

  test("AA-11: a 984 e a 390, número em uma linha, sem rolar para o lado, alvos de 44 (linhas 10 a 14)", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"), 984, 662);
    for (const [largura, altura, coluna] of [[984, 662, 84], [390, 844, 78]] as const) {
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto(app.url("/desempenho"));
      await expect(licao(page, 0)).toBeVisible();
      const numero = page.getByTestId("ciclo-erro").locator(".al-numero");
      await expect(numero).toHaveCSS("white-space", "nowrap");
      await expect(numero).toHaveCSS("column-gap", "5px");
      await expect(numero.locator("small")).toHaveText("de 199");
      await expect(numero.locator("small")).toHaveCSS("font-size", "14px");
      const [n, de] = [await caixa(numero.locator("b")), await caixa(numero.locator("small"))];
      expect(de.x).toBeGreaterThanOrEqual(n.x + n.width);
      expect(de.y).toBeLessThan(n.y + n.height);
      expect((await caixa(numero)).height).toBeLessThanOrEqual(35);
      expect((await caixa(page.getByTestId("ciclo-erro").locator(".al-frase"))).x - n.x, `${largura} coluna do número`).toBeGreaterThanOrEqual(coluna);
      expect(await sobra(page), `${largura}`).toBe(0);
      const segundo = page.getByTestId("ciclo-licao");
      if (largura === 984) expect(await css(segundo, "content", "::before")).toBe("none");
      else {
        expect(await css(segundo, "content", "::before")).toBe('""');
        expect(await css(segundo, "transform", "::before")).toMatch(/^matrix\(-0\.707/);
        perto(await px(segundo, "top", "::before"), -5, "seta para baixo");
      }
      await expect(segundo).toHaveCSS("border-left-width", "0px");
      // faixa empilhada: nenhuma frase começa a linha com o ponto
      const frases = page.getByTestId("desempenho-pesa").locator(".al-falta > span");
      await expect(frases).toHaveCount(3);
      for (const i of [1, 2]) expect(await css(frases.nth(i), "content", "::before"), `${largura} sem ponto`).toBe("none");
      const p = licao(page, 0).locator(".al-txt p");
      await expect(p).toHaveCSS("-webkit-line-clamp", largura === 984 ? "2" : "none");
      if (largura === 984) {
        const [li, txt, tag] = [await caixa(licao(page, 0)), await caixa(licao(page, 0).locator(".al-txt")), await caixa(licao(page, 0).locator(".al-tag"))];
        expect(txt.y - li.y).toBeGreaterThanOrEqual(6);
        expect(li.y + li.height - tag.y - tag.height).toBeGreaterThanOrEqual(6);
      }
      perto((await caixa(page.locator(".al-pe .desempenho-todas"))).height, 44, `${largura} ver todas`, 0.5);
      await licao(page, 0).locator("button[aria-expanded]").click();
      perto((await caixa(licao(page, 0).locator(".al-det li a"))).height, 44, `${largura} link`, 1);
      const sec = licao(page, 0).locator(".al-det > section");
      const [a, b] = [await caixa(sec.nth(0)), await caixa(sec.nth(1))];
      if (largura === 390) expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
      else perto(a.y, b.y, "984 duas colunas");
      expect(await sobra(page), `${largura} aberta`).toBe(0);
    }
    await page.getByTestId("visao-causas").click();
    perto((await caixa(page.getByTestId("causas-todas"))).height, 44, "390 ver todas de Causas", 0.5);
    expect(await sobra(page)).toBe(0);
  });

  test("AA-12: abaixo de 1200, as frases da coluna começam juntas, 12 px depois do maior número; a semana passada fica inteira; alvo de 44; a seta do Ganho desce", async ({ page, start }) => {
    const app = await start();
    const c = await abre(page, app.url("/desempenho"), 984, 662);
    const bloco = (k: string) => page.getByTestId(`ciclo-${k}`);
    const prazo = page.getByTestId("desempenho-prazo").locator(":scope > span");
    const EMPILHADOS = [
      { largura: 984, altura: 662, curta: 84, colunas: [["erro", "trava"], ["licao", "ganho"]] },
      { largura: 390, altura: 844, curta: 78, colunas: [["erro", "licao", "trava", "ganho"]] },
    ];
    for (const [passaram, de] of [[112, 199], [11, 22], [3, 9]] as const) {
      const base = resposta();
      c.corpo = { ...base, ciclo: { ...base.ciclo, erro: { passaram, de, minutos: 1237, passada: null } }, pedidoEntrega: { atual: 128, passada: 32 } };
      for (const { largura, altura, curta, colunas } of EMPILHADOS) {
        const onde = `${largura}, ${passaram} de ${de}`;
        await page.setViewportSize({ width: largura, height: altura });
        await page.goto(app.url("/desempenho"));
        await expect(bloco("erro").locator(".al-numero")).toHaveText(`${passaram} de ${de}`);
        for (const coluna of colunas) {
          let numero = Infinity;
          let fim = 0;
          const frases: number[] = [];
          for (const k of coluna) {
            const n = await caixa(bloco(k).locator(".al-numero"));
            numero = Math.min(numero, n.x);
            fim = Math.max(fim, n.x + n.width);
            for (const peca of [".al-rotulo", ".al-frase", ".al-apoio"]) frases.push((await caixa(bloco(k).locator(peca))).x);
            const [todo, apoio] = [await caixa(bloco(k)), await caixa(bloco(k).locator(".al-apoio"))];
            expect(todo.y + todo.height - apoio.y - apoio.height, `${onde}: ${k} não transborda`).toBeGreaterThanOrEqual(4);
          }
          const x = Math.min(...frases);
          expect(Math.max(...frases) - x, `${onde}: frases no mesmo x`).toBeLessThanOrEqual(0.5);
          expect(x - fim, `${onde}: folga depois do número`).toBeGreaterThanOrEqual(11.5);
          // número curto: a frase fica onde a amostra põe
          if (passaram === 3) perto(x - numero, curta, `${onde}: coluna do número`, 1);
        }
        expect(await sobra(page), onde).toBe(0);
        await expect(prazo).toHaveText(["Do pedido à entrega: 2 h 8 min", "semana passada, 32 min"]);
        const [pedido, semana] = [await caixa(prazo.nth(0)), await caixa(prazo.nth(1))];
        perto(semana.height, 20, `${onde}: semana passada em uma linha`, 3);
        if (largura === 390) {
          expect(semana.y, "embaixo do pedido").toBeGreaterThanOrEqual(pedido.y + pedido.height - 0.5);
          expect(await css(prazo.nth(1), "content", "::before")).toBe("none");
        } else {
          perto(semana.y, pedido.y, "na mesma linha");
          expect(await css(prazo.nth(1), "content", "::before")).toBe('"· "');
        }
        perto((await caixa(page.getByTestId("pesa-causa"))).height, 44, `${onde}: alvo da causa`, 0.5);
      }
    }
    await expect(bloco("ganho").locator("svg path")).toHaveAttribute("d", "M2 4l4 4 3-3 5 6M10 11h4V7");
  });
});
