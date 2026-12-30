// Tarefa 386: alvo próprio da seta de cada passo e faixa "Passos, busca e régua" presa ao rolar.
// Dados inventados ("Loja Aurora") pelas rotas mockadas de trace-na-ordem-cena.ts.
import type { Locator, Page } from "@playwright/test";
import { cena, ferramenta, passosDe58, TRACE_ID } from "./trace-na-ordem-cena";
import { expect, test, type App } from "./app";

const TELAS = [[1272, 649], [390, 844]] as const;
const linha = (page: Page, id: string) => page.locator(`[data-testid="passo"][data-id="${id}"]`);

async function abrir(page: Page, app: App, width: number, height: number, busca = "") {
  await page.setViewportSize({ width, height });
  const dados = passosDe58();
  // o primeiro passo de dentro de m1 abre o trace de outro agente; m2 fica sem passos dentro
  dados.passos[0]!.filhos = [{ ...ferramenta("f1-1", 5_500, { tipo: "chamou", texto: "preços" }, false, "Agent"), trace: 9801 }];
  dados.passos[1]!.filhos = [];
  await cena(page, { passos: dados });
  await page.goto(app.url(`/traces/${TRACE_ID}${busca}`));
  await expect(page.getByTestId("passo").first()).toBeVisible();
}

/** Os pontos de um quadrado de 44 × 44 no centro do alvo que acionam outra coisa. */
async function fora(alvo: Locator) {
  await alvo.evaluate((e) => e.scrollIntoView({ block: "center" }));
  return alvo.evaluate((el) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const d = [-21.5, 0, 21.5];
    return d.flatMap((dx) => d.filter((dy) => !el.contains(document.elementFromPoint(x + dx, y + dy))).map((dy) => `${dx},${dy}`));
  });
}

test("PA-1: seta, Entrada, Saída, Metadados, Tudo e Abrir o trace têm cada um o seu alvo de 44 × 44 px", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of TELAS) {
    await abrir(page, app, width, height);
    for (const id of ["m1", "f1-1"]) {
      // com uma parte aberta aparecem "Ocultar entrada" e "Tudo"
      await linha(page, id).getByRole("button", { name: "Entrada", exact: true }).click();
      const alvos = await linha(page, id).locator(".tno-rotulo-passo").locator("button, a").all();
      expect(alvos.length, `${width}: ${id}`).toBe(5);
      for (const alvo of alvos) expect(await fora(alvo), `${width}: ${id} ${await alvo.getAttribute("class")} ${await alvo.textContent()}`).toEqual([]);
      await linha(page, id).getByRole("button", { name: "Ocultar entrada" }).click();
    }
    // o passo sem seta reserva a mesma coluna: os nomes alinham
    const x = async (id: string) => (await linha(page, id).getByTestId("passo-icone").boundingBox())!.x;
    expect(Math.abs((await x("m1")) - (await x("m2"))), `${width}: nomes alinhados`).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.unrouteAll();
  }
});

/** Topo da barra e fim da régua, e se há pontos da faixa em que aparece uma linha da lista. */
const faixa = (page: Page) => page.evaluate(() => {
  const barra = document.querySelector('[data-testid="barra-passos"]')!, eixo = document.querySelector(".tno-eixo")!;
  const b = barra.getBoundingClientRect(), e = eixo.getBoundingClientRect();
  let vazados = 0;
  for (let y = b.top + 1; y < e.bottom - 1; y += 4) for (const fx of [0.05, 0.3, 0.6, 0.95]) {
    const quem = document.elementFromPoint(b.left + b.width * fx, y);
    if (!barra.contains(quem) && !eixo.contains(quem)) vazados++;
  }
  return { topo: b.top, fim: e.bottom, sobra: e.top - b.bottom, vazados, fundos: [getComputedStyle(barra).backgroundImage, getComputedStyle(eixo).backgroundColor] };
});

test("PA-2: Passos, busca e régua ficam à vista ao rolar, em até 76 px e sobre fundo opaco", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of TELAS) {
    await abrir(page, app, width, height);
    for (const busca of [false, true]) {
      if (busca) await page.getByRole("button", { name: "Buscar nos passos" }).click();
      await linha(page, "m10").evaluate((e) => e.scrollIntoView({ block: "center" }));
      const f = await faixa(page);
      expect(f.topo, `${width}: topo`).toBeGreaterThanOrEqual(0);
      expect(f.fim, `${width}: fim da régua`).toBeLessThanOrEqual(76);
      expect(Math.abs(f.sobra), `${width}: barra e régua encostadas`).toBeLessThanOrEqual(1);
      expect(f.vazados, `${width}: linhas por cima da faixa`).toBe(0);
      expect(f.fundos[0]).not.toBe("none");
      expect(f.fundos[1]).not.toBe("rgba(0, 0, 0, 0)");
    }
    await page.unrouteAll();
  }
});

test("PA-3: o passo trazido pelo endereço ou pelo próximo erro não fica debaixo da faixa", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of TELAS) {
    const abaixo = async (id: string) => {
      await expect.poll(async () => (await linha(page, id).boundingBox())!.y - (await faixa(page)).fim, { message: `${width}: ${id}` }).toBeGreaterThanOrEqual(0);
      expect((await linha(page, id).boundingBox())!.y).toBeLessThan(height / 2);
    };
    await abrir(page, app, width, height, "?span=f10-1");
    await abaixo("f10-1");
    await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
    await abaixo("f3-2");
    await page.unrouteAll();
  }
});

/** Quantas linhas o texto do botão ocupa, e se ele sai da caixa. */
const texto = (botao: Locator) => botao.evaluate((el) => {
  const r = document.createRange();
  r.selectNodeContents(el);
  const caixa = el.getBoundingClientRect(), letras = [...r.getClientRects()];
  return { linhas: new Set(letras.map((c) => Math.round(c.top))).size, fora: letras.some((c) => c.left < caixa.left || c.right > caixa.right) };
});
const cortado = (nome: Locator) => nome.evaluate((el) => el.scrollWidth - el.clientWidth);

test("PA-4: com o passo aberto, o nome segue inteiro, cada botão diz o seu texto numa linha e os alvos se mantêm", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of TELAS) {
    await abrir(page, app, width, height);
    const nome = (id: string) => linha(page, id).getByTestId("passo-nome");
    // fechada, em 1272 px a coluna da seta não tira largura do nome (168 px sem ela)
    if (width === 1272) expect((await nome("f3-1").boundingBox())!.width, "nome do passo fechado").toBeGreaterThanOrEqual(167);
    for (const id of ["f3-1", "f1-1", "m1"]) {
      for (const parte of ["Entrada", "Saída", "Metadados"]) await linha(page, id).getByRole("button", { name: parte, exact: true }).click();
      expect(await cortado(nome(id)), `${width}: nome de ${id}`).toBeLessThanOrEqual(0);
      const botoes = await linha(page, id).locator(".tno-parte-btn").all();
      expect(botoes.length, `${width}: ${id}`).toBe(4);
      for (const botao of botoes) expect(await texto(botao), `${width}: ${id} ${await botao.textContent()}`).toEqual({ linhas: 1, fora: false });
      for (const alvo of await linha(page, id).locator(".tno-rotulo-passo").locator("button, a").all()) expect(await fora(alvo), `${width}: ${id} ${await alvo.textContent()}`).toEqual([]);
      await linha(page, id).getByRole("button", { name: "Ocultar tudo" }).click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.unrouteAll();
  }
});
