// r1-abas (R-1, R-2): a aba atual em negrito (só ela), nos dois temas; o nome da aba não se repete como título visível, e segue para o leitor de tela.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

// endereço, nome da aba. As cinco últimas ficam no botão de três pontos.
const ABAS = [["/", "Dashboard"], ["/factories", "Factories"], ["/agile", "Agile"], ["/tarefas", "Tarefas"], ["/execucoes", "Execuções"], ["/traces", "Traces"], ["/finops", "FinOps"], ["/tokenomics", "Tokenomics"]] as const;
const MAIS = [["/desempenho", "Desempenho"], ["/ingestao", "Ingestão"], ["/agentes", "Agentes"], ["/bots", "Bots"], ["/tipos-de-tarefas", "Tipos de Tarefas"]] as const;

// números grandes nas três abas recortadas, como no FB-4 (frase-e-barra): a resposta de /api/caminho é inventada
const CAMINHO = {
  passos: [{ tipo: "factory", nome: "Factory Padaria", href: "/factories/padaria" }],
  abas: {
    tarefas: { href: "/tarefas?factory=padaria", n: 113, por: "Factory Padaria" },
    execucoes: { href: "/execucoes?factory=padaria", n: 2251, por: "Factory Padaria" },
    traces: { href: "/traces?factory=padaria", n: 11199, por: "Factory Padaria" },
  },
};
const comRecorte = (page: Page) => page.route("**/api/caminho?*", (r) => r.fulfill({ json: CAMINHO }));
const lingua = (page: Page, url: string, idioma: string) => page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url }]);
/** O x de cada uma das oito abas, depois de o caminho (se houver) chegar. */
const posicoes = (page: Page) => page.locator("header.top nav > a").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().x)));

/** A tela pronta: o h1 com o nome existe para o leitor de tela. Tokenomics não tem h1 com o nome: espera a cena. */
async function pronta(page: Page, rota: string, nome: string) {
  if (rota === "/tokenomics") await expect(page.getByTestId("cena-titulo"), rota).toBeVisible();
  else await expect(page.getByRole("heading", { level: 1, name: nome, exact: true }), `${rota}: o leitor de tela ouve o título`).toHaveCount(1);
}

/** Elementos fora da barra, fora de link, botão, citação e caminho, cujo texto é o nome da aba e que se veem na tela (recorte de 1 px não conta). */
const titulosVisiveis = (page: Page, nome: string) =>
  page.evaluate((nome) => {
    const seVe = (e: Element) => {
      if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
      for (let x: Element | null = e; x && x !== document.body; x = x.parentElement) {
        const r = x.getBoundingClientRect();
        const s = getComputedStyle(x);
        if (s.clipPath === "inset(50%)" || (s.overflow === "hidden" && (r.width <= 1 || r.height <= 1))) return false;
      }
      return true;
    };
    return [...document.querySelectorAll(".faixa *, .shell *")]
      .filter((e) => !e.closest("a, button, option, th, td, label, blockquote, .caminho, [popover]"))
      .filter((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim() === nome)
      .filter(seVe)
      .map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute("class") ?? ""}`);
  }, nome);

test("R1A-1 (B-1, B-2, A-1): só o item atual da barra em 700, na cor do texto e com o traço; as outras e o número em 400; claro e escuro", async ({ browser, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const) {
    const contexto = await browser.newContext({ colorScheme, viewport: { width: 1248, height: 790 } });
    const page = await contexto.newPage();
    const itens = () =>
      page.locator("header.top nav > a, header.top nav > button.mais").evaluateAll((els) => {
        const tinta = document.createElement("i");
        tinta.style.color = "var(--color-ink)";
        document.body.append(tinta);
        const ink = getComputedStyle(tinta).color;
        tinta.remove();
        return els.map((e) => {
          const s = getComputedStyle(e);
          return { nome: (e.textContent ?? "").replace(/\s*\d[\d.]*$/, ""), atual: e.getAttribute("aria-current") === "page" || e.hasAttribute("data-pagina"), botao: e.tagName === "BUTTON", peso: Number(s.fontWeight), tinta: s.color === ink, traco: s.borderBottomWidth };
        });
      });
    for (const [rota, nome] of [...ABAS, ["/?run=999999", "Execuções"] as const, ...MAIS]) {
      await page.goto(app.url(rota));
      const m = await itens();
      const atual = m.filter((i) => i.atual);
      expect(atual.map((i) => [i.nome, i.peso, i.traco]), `${colorScheme} ${rota}: o item atual`).toEqual([[nome, 700, "2px"]]);
      expect(atual[0]!.tinta, `${colorScheme} ${rota}: na cor do texto`).toBe(true);
      expect(m.filter((i) => !i.atual && !i.botao && i.peso !== 400).map((i) => `${i.nome} ${i.peso}`), `${colorScheme} ${rota}: as outras em 400`).toEqual([]);
      expect(m.filter((i) => !i.atual && i.botao && i.peso >= 600), `${colorScheme} ${rota}: três pontos sem negrito`).toEqual([]);
    }
    await comRecorte(page);
    await page.goto(app.url("/tarefas?factory=padaria"));
    await expect(page.locator("header.top .aba-n"), colorScheme).toHaveCount(3);
    expect(await page.locator("header.top .aba-n").evaluateAll((els) => els.map((e) => getComputedStyle(e).fontWeight)), `${colorScheme}: o número fica em 400`).toEqual(["400", "400", "400"]);
    await contexto.close();
  }
});

test("R1A-2 (B-3, B-4, A-2): a 1248, nenhuma página mostra o nome da aba como título; o leitor de tela o ouve", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  for (const [rota, nome] of [...ABAS, ...MAIS, ["/agile?visao=como", "Agile"] as const, ["/agile?visao=quadro", "Agile"] as const, ["/agile?visao=tempo", "Agile"] as const]) {
    await page.goto(app.url(rota));
    await pronta(page, rota, nome);
    expect(await titulosVisiveis(page, nome), `${rota}: título repetido`).toEqual([]);
    expect((await page.getByTestId("faixa").boundingBox())!.height, `${rota}: a faixa segue com 40 px`).toBe(40);
  }
});

test("R1A-3 (B-3, B-5): a 390, também não; em inglês o título do leitor de tela e o da tela seguem a regra", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 800 });
  for (const [rota, nome] of [...ABAS, ...MAIS]) {
    await page.goto(app.url(rota));
    await pronta(page, rota, nome);
    expect(await titulosVisiveis(page, nome), `390 ${rota}: título repetido`).toEqual([]);
  }
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await page.setViewportSize({ width: 1248, height: 790 });
  for (const rota of ["/tarefas", "/ingestao"]) {
    await page.goto(app.url(rota));
    const nome = (await page.locator('header.top nav > a[aria-current="page"], header.top nav > button.mais[data-pagina]').textContent())!.replace(/\s*\d[\d.]*$/, "");
    await pronta(page, rota, nome);
    expect(await titulosVisiveis(page, nome), `en ${rota}: título repetido`).toEqual([]);
  }
});

test("R1A-4 (B-6, B-7): com o negrito, cada aba fica no mesmo x antes e depois de trocar, sem recorte e com o mesmo recorte", async ({ page, start }) => {
  const app = await start();
  for (const largura of [1440, 1248, 390]) {
    await page.setViewportSize({ width: largura, height: 800 });
    let antes: number[] | null = null;
    for (const [rota] of ABAS) {
      await page.goto(app.url(rota));
      antes ??= await posicoes(page);
      expect(await posicoes(page), `${largura} ${rota}`).toEqual(antes);
    }
  }
  await comRecorte(page);
  for (const largura of [1440, 1200]) {
    await page.setViewportSize({ width: largura, height: 800 });
    let antes: number[] | null = null;
    for (const rota of ["/tarefas", "/execucoes", "/traces"]) {
      await page.goto(app.url(`${rota}?factory=padaria`));
      await expect(page.locator("header.top .aba-n")).toHaveCount(3);
      antes ??= await posicoes(page);
      expect(await posicoes(page), `${largura} ${rota} com recorte`).toEqual(antes);
    }
  }
});

test("R1A-5 (B-8): de 1440 a 320, nos três idiomas, o negrito não traz rolagem lateral nem linha a mais na barra", async ({ page, start }) => {
  const app = await start();
  await comRecorte(page);
  // a referência é a mesma barra sem o negrito e sem a reserva dele
  const medir = (semNegrito: boolean) =>
    page.evaluate((semNegrito) => {
      const estilo = document.createElement("style");
      estilo.textContent = semNegrito ? "header.top nav a, header.top button.mais { font-weight: 400 !important } .aba-nome::after { content: none !important }" : "";
      document.head.append(estilo);
      const h = document.querySelector("header.top")!;
      const nav = h.querySelector("nav")!;
      const m = { altura: h.getBoundingClientRect().height, linhas: new Set([...nav.children].map((e) => Math.round((e as HTMLElement).offsetTop / 10))).size, barra: h.scrollWidth - h.clientWidth, abas: nav.scrollWidth - nav.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth };
      estilo.remove();
      return m;
    }, semNegrito);
  for (const idioma of ["pt", "es", "en"]) {
    await lingua(page, app.origin, idioma);
    for (const rota of ["/tarefas?factory=padaria", "/tipos-de-tarefas"]) {
      await page.setViewportSize({ width: 1440, height: 800 });
      await page.goto(app.url(rota));
      await expect(page.locator(rota.startsWith("/tarefas") ? "header.top .aba-n" : "header.top button.mais[data-pagina]").first()).toBeVisible();
      for (const largura of [1440, 1321, 1200, 1140, 1100, 760, 721, 600, 390, 360, 320]) {
        await page.setViewportSize({ width: largura, height: 800 });
        const [com, sem] = [await medir(false), await medir(true)];
        const onde = `${idioma} ${largura} ${rota}`;
        expect(com.pagina, `${onde}: a página não rola de lado`).toBeLessThanOrEqual(0);
        expect(com.barra, `${onde}: o topo não rola`).toBeLessThanOrEqual(Math.max(0, sem.barra));
        expect(com.abas, `${onde}: as abas não rolam mais`).toBeLessThanOrEqual(Math.max(0, sem.abas));
        expect([com.altura, com.linhas], `${onde}: nenhuma linha a mais`).toEqual([sem.altura, sem.linhas]);
      }
    }
  }
});

test("R1A-6 (B-9): na Agile estreita, sem o título segurando o lugar, o Ao vivo, a busca e o seletor de visão ficam onde estavam", async ({ page, start }) => {
  const app = await start();
  for (const largura of [600, 390, 320]) {
    await page.setViewportSize({ width: largura, height: 800 });
    for (const visao of ["", "?visao=quadro", "?visao=agenda"]) {
      await page.goto(app.url(`/agile${visao}`));
      const seletor = page.locator(".agile-cab > select.agile-visao");
      await expect(seletor).toBeVisible();
      await expect(page.locator(".agile-cab > .ao-vivo")).toBeVisible();
      const temBusca = visao !== "?visao=agenda";
      if (temBusca) await expect(page.locator(".agile-cab > .agile-busca")).toBeVisible();
      const m = await page.evaluate(() => {
        const c = document.querySelector(".agile-cab")!.getBoundingClientRect();
        const r = (sel: string) => {
          const e = document.querySelector(`.agile-cab > ${sel}`)?.getBoundingClientRect();
          return e && { x: Math.round(e.x - c.x), y: Math.round(e.y - c.y), direita: Math.round(e.right - c.x) };
        };
        return { largura: Math.round(c.width), ao: r(".ao-vivo")!, busca: r(".agile-busca"), seletor: r("select.agile-visao")! };
      });
      const onde = `${largura} ${visao}`;
      // medido na base: o Ao vivo na primeira linha, à direita; a busca na segunda (y 40); o seletor abaixo dela (y 92), ou na segunda quando não há busca
      expect(m.ao.y, `${onde}: Ao vivo na primeira linha`).toBe(0);
      expect(m.ao.direita, `${onde}: Ao vivo à direita`).toBeGreaterThanOrEqual((m.busca?.direita ?? m.largura) - 1);
      if (temBusca) expect([m.busca!.x, m.busca!.y], `${onde}: busca`).toEqual([0, 40]);
      expect([m.seletor.x, m.seletor.y], `${onde}: seletor`).toEqual([0, temBusca ? 92 : 40]);
    }
  }
});

test("R1A-7 (321): a 320 e 390, nos três idiomas e com cada aba aberta, sobra vão entre os textos dos nomes, sem rolagem nem terceira linha", async ({ page, start }) => {
  const app = await start();
  for (const idioma of ["pt", "en", "es"]) {
    await lingua(page, app.origin, idioma);
    for (const largura of [320, 390]) {
      await page.setViewportSize({ width: largura, height: 800 });
      for (const [rota] of [...ABAS, ...MAIS]) {
        await page.goto(app.url(rota));
        await expect(page.locator('header.top nav > a[aria-current="page"], header.top nav > button.mais[data-pagina]')).toHaveCount(1);
        const m = await page.evaluate(() => {
          // o texto de cada item (Range), não a caixa: a área de toque pode encostar, os nomes não
          const itens = [...document.querySelectorAll<HTMLElement>("header.top nav > a, header.top nav > button.mais")].map((e) => {
            const caixas: DOMRect[] = [];
            const textos = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
            for (let n; (n = textos.nextNode()); ) {
              if (!n.textContent!.trim() || !n.parentElement!.checkVisibility()) continue;
              const r = document.createRange();
              r.selectNodeContents(n);
              caixas.push(...r.getClientRects());
            }
            // o botão de três pontos fora das quatro páginas não tem nome: valem os pontos
            if (!caixas.length) caixas.push(e.querySelector(".pontos")!.getBoundingClientRect());
            return { nome: e.textContent!.trim() || "três pontos", linha: e.offsetTop, de: Math.min(...caixas.map((c) => c.left)), ate: Math.max(...caixas.map((c) => c.right)) };
          });
          const juntos = itens.slice(1).flatMap((b, i) => (b.linha === itens[i]!.linha && b.de - itens[i]!.ate < 3 ? [`${itens[i]!.nome}|${b.nome} ${(b.de - itens[i]!.ate).toFixed(1)}`] : []));
          return { juntos, linhas: new Set(itens.map((i) => i.linha)).size, rola: Math.max(...itens.map((i) => i.ate)) - innerWidth };
        });
        const onde = `${idioma} ${largura} ${rota}`;
        expect.soft(m.juntos, `${onde}: nomes colados`).toEqual([]);
        expect.soft(m.linhas, `${onde}: linhas`).toBeLessThanOrEqual(2);
        expect.soft(m.rola, `${onde}: nenhum nome sai da tela`).toBeLessThanOrEqual(0);
      }
    }
  }
});
