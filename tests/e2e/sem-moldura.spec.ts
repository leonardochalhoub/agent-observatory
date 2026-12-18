// F6a sem-moldura: os cartões ficam direto no canvas cinza; nenhum cartão dentro de cartão, a página sem borda nem fundo de cartão, a 390 o conteúdo tem ≥ 358 px.
// Medido nas 7 telas, a 1440 e a 390, nos dois temas. Dados fictícios (fixtures).
import { expect, test } from "./app";
import { cada, token } from "./telas";

test("SM-1: nenhum .card tem ancestral .card, e há cartões em cada tela", async ({ browser, start }) => {
  const app = await start();
  let total = 0;
  await cada(browser, app, async (page, r) => {
    const m = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".card")].filter((e) => e.getBoundingClientRect().width > 0);
      return { total: cards.length, dentro: cards.filter((c) => c.parentElement?.closest(".card")).map((c) => `${c.tagName.toLowerCase()}.${c.className}`) };
    });
    expect(m.dentro, `${r}: cartão dentro de cartão`).toEqual([]);
    total += m.total;
  });
  expect(total, "o teste avaliou cartões").toBeGreaterThan(20);
});

test("SM-2: o contêiner da página (main) e o shell não têm borda nem fundo de cartão", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const m = await page.evaluate(() => {
      const dados = (e: Element) => { const s = getComputedStyle(e); return { bg: s.backgroundColor, borda: ["Top", "Right", "Bottom", "Left"].map((l) => parseFloat((s as any)[`border${l}Width`])).reduce((a, b) => a + b, 0), sombra: s.boxShadow }; };
      return { main: dados(document.querySelector(".shell > main")!), shell: dados(document.querySelector(".shell")!) };
    });
    for (const [nome, d] of Object.entries(m)) {
      expect(d.bg === "rgba(0, 0, 0, 0)" || d.bg === "transparent", `${r}: ${nome} sem fundo (${d.bg})`).toBe(true);
      expect(d.borda, `${r}: ${nome} sem borda`).toBe(0);
      expect(d.sombra, `${r}: ${nome} sem sombra`).toBe("none");
    }
  });
});

test("SM-3: os cartões têm fundo --color-subtle, raio de 8 px e sombra, direto no canvas", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const subtle = await token(page, "--color-subtle");
    const cards = await page.evaluate(() => [...document.querySelectorAll(".card")].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const s = getComputedStyle(e); return { quem: `${e.tagName.toLowerCase()}[${e.getAttribute("data-testid") ?? e.className}]`, bg: s.backgroundColor, raio: s.borderTopLeftRadius, sombra: s.boxShadow }; }));
    expect(cards.filter((c) => c.bg !== subtle || c.raio !== "8px" || c.sombra === "none").map((c) => `${c.quem} ${c.bg} ${c.raio} ${c.sombra.slice(0, 30)}`), `${r}: cartão fora do padrão`).toEqual([]);
  });
});

test("SM-4: a 390 o conteúdo tem 358 px ou mais, e a página nunca rola na horizontal", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const m = await page.evaluate(() => {
      const main = document.querySelector(".shell > main")!;
      const s = getComputedStyle(main);
      return { conteudo: main.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), rolagem: document.documentElement.scrollWidth, janela: window.innerWidth };
    });
    expect(m.rolagem, `${r}: scrollWidth`).toBeLessThanOrEqual(m.janela);
    if (m.janela === 390) expect(m.conteudo, `${r}: largura do conteúdo`).toBeGreaterThanOrEqual(358);
  });
});
