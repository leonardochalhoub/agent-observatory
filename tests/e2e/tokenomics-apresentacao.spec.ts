// Tokenomics, folha tokenomics-apresentacao (tarefa 293, parte 5): o botão, o diálogo e o arquivo que se abre sem rede.
// Dados INVENTADOS (tokenomics-dados.ts: "Padaria Aurora", "Horta Vizinha", "Oficina do Vale"). O servidor sobe com `start`.
// Seletores fixos do contrato: botão e confirmação por data-testid (baixar-apresentacao, baixar-ir); no arquivo, section.slide com
// data-l, a classe .on no slide visível, .stage no palco, #contador e #grade. Textos da aba variam por idioma, por isso não se usa nome.
import { pathToFileURL } from "node:url";
import type { Download, Locator, Page, Route } from "@playwright/test";
import { expect, test, type App } from "./app";
import { cena, quadroFalso } from "./dashboard-cena";
import { DADOS } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo", hasTouch: true });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

// Recorte de 21/12 a 23/12: a conta do total está no TP-2.
const CAMINHO = "/tokenomics?periodo=intervalo&de=2026-12-21&ate=2026-12-23";

const fabrica = (id: string, nome: string) => ({ id, nome, resumo: "", repos: [], estado: "trabalhando", agentesAgora: 1, ultimaAtividade: "2026-12-24T14:55:00Z", execucoes: 5, concluidas: 1, tarefas: [], partes: [], listas: { execucoes: 0, traces: 0 } });
const fabricas = (periodo: string) => ({
  periodo: { chave: periodo, rotulo: periodo },
  avisos: [],
  factories: [fabrica("padaria", "Padaria Aurora"), fabrica("horta", "Horta Vizinha")],
  sem: { ...fabrica("sem-factory", "Sem factory"), estado: "parada", agentesAgora: 0, ultimaAtividade: null, execucoes: 0, concluidas: 0 },
});

async function abre(page: Page, app: App, idioma = "pt", dados: unknown = DADOS) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: dados }));
  await page.route(/\/api\/factories(\?.*)?$/, (r: Route) => r.fulfill({ json: fabricas(new URL(r.request().url()).searchParams.get("periodo") ?? "intervalo") }));
  await cena(page, { quadro: (p) => quadroFalso(p) });
  await page.goto(app.url(CAMINHO));
  await expect(page.getByTestId("baixar-apresentacao")).toBeVisible();
}

/** O caminho temporário do download não tem extensão, e o Chromium abriria o arquivo como texto: salva com o nome sugerido. */
async function salvo(arquivo: Download) {
  const destino = test.info().outputPath(arquivo.suggestedFilename());
  await arquivo.saveAs(destino);
  return destino;
}

/** Escolhe a orientação (pelo texto que tem 16:9 ou 9:16, em qualquer idioma), baixa e devolve o arquivo. */
async function baixa(page: Page, orientacao: RegExp) {
  await page.getByTestId("baixar-apresentacao").click();
  await page.locator("dialog[open]").getByText(orientacao).click();
  const [arquivo] = await Promise.all([page.waitForEvent("download"), page.getByTestId("baixar-ir").click()]);
  return arquivo;
}

test("TP-1 (B-1, B-2): o botão fica à direita dos filtros; o diálogo oferece deitado e em pé, com deitado marcado; Esc fecha e devolve o foco", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const botao = page.getByTestId("baixar-apresentacao");
  await expect(botao).toHaveText("Baixar apresentação");
  const data = await page.locator("#f-ate").boundingBox();
  const caixa = await botao.boundingBox();
  expect(caixa!.x).toBeGreaterThan(data!.x + data!.width);
  await botao.click();
  const dialogo = page.locator("dialog[open]");
  await expect(dialogo.getByRole("radio", { name: /16:9/ })).toBeChecked();
  await expect(dialogo.getByRole("radio", { name: /9:16/ })).not.toBeChecked();
  await expect(dialogo).toContainText("O arquivo é salvo no seu computador e não vai a lugar nenhum.");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(botao).toBeFocused();
});

test("TP-2 (B-3, B-4, B-13): em pé baixa com o nome pela data; sem rede abre com dez slides, o total da aba e nenhum pedido para fora", async ({ page, start, context }) => {
  const app = await start();
  await abre(page, app);
  const arquivo = await baixa(page, /9:16/);
  expect(arquivo.suggestedFilename()).toMatch(/^tokenomics-\d{4}-\d{2}-\d{2}-em-pe\.html$/);
  const caminho = await salvo(arquivo);
  await context.setOffline(true);
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(r.url()));
  await page.goto(pathToFileURL(caminho).href);
  const pt = page.locator('section.slide[data-l="pt"]');
  await expect(pt).toHaveCount(10);
  // Total do recorte 21/12 a 23/12 = 9 + 12 + 15 = 36 h (linhas "todas" de DADOS.dias). A aba precisa mostrar o mesmo número; se não mostrar, investigar a conta, não trocar este valor.
  await expect(pt.nth(1)).toContainText("36,0 h");
  await expect(pt.nth(0)).toContainText("21/12/2026");
  expect(pedidos.filter((u) => !u.startsWith("file:"))).toEqual([]);
});

test("TP-3 (B-9): setas, End, número e Enter, G e o toque mudam o slide; o contador diz n / 10", async ({ page, start, context }) => {
  const app = await start();
  await abre(page, app);
  const arquivo = await baixa(page, /16:9/);
  await page.goto(pathToFileURL(await salvo(arquivo)).href);
  const contador = page.locator("#contador");
  await expect(contador).toHaveText("1 / 10");
  await page.keyboard.press("ArrowRight");
  await expect(contador).toHaveText("2 / 10");
  await page.keyboard.press("End");
  await expect(contador).toHaveText("10 / 10");
  await page.keyboard.press("Home");
  await page.keyboard.type("3");
  await page.keyboard.press("Enter");
  await expect(contador).toHaveText("3 / 10");
  await page.keyboard.press("g");
  await expect(page.locator("#grade")).toBeVisible();
  await expect(page.locator("#gradeGrid .mini")).toHaveCount(10);
  await page.keyboard.press("Escape");
  await expect(page.locator("#grade")).toBeHidden();
  // toque: deslizar da direita para a esquerda, no meio da tela, passa para o seguinte
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 900, y: 300 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 500, y: 305 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(contador).toHaveText("4 / 10");
});

test("TP-4 (B-10, B-14, B-15, B-16, B-17): em pé a 1272 × 649 e a 390 × 844, nada sai do slide, o texto tem 12 px reais ou mais, e os ajustes da terceira nota estão no lugar", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const arquivo = await baixa(page, /9:16/);
  const url = pathToFileURL(await salvo(arquivo)).href;
  for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    for (let i = 1; i <= 10; i++) {
      await page.goto(`${url}#${i}`);
      const r = await page.evaluate(() => {
        const palco = document.querySelector<HTMLElement>(".stage")!;
        const escala = palco.getBoundingClientRect().width / palco.offsetWidth;
        const s = document.querySelector<HTMLElement>('section.slide.on[data-l="pt"]')!;
        const caixa = s.getBoundingClientRect();
        let menor = Infinity;
        const fora: string[] = [];
        for (const e of Array.from(s.querySelectorAll<HTMLElement>("*"))) {
          const b = e.getBoundingClientRect();
          if (b.width === 0) continue;
          if (b.right > caixa.right + 1 || b.bottom > caixa.bottom + 1 || b.left < caixa.left - 1) fora.push(e.className || e.tagName);
          const tem = Array.from(e.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "");
          if (tem) menor = Math.min(menor, parseFloat(getComputedStyle(e).fontSize) * escala);
        }
        return { menor, fora };
      });
      expect(r.fora, `slide ${i} a ${largura}×${altura}: nada pode sair do slide`).toEqual([]);
      expect(r.menor, `slide ${i} a ${largura}×${altura}: texto de 12 px reais ou mais`).toBeGreaterThanOrEqual(12);
    }
    // B-14: slide 4 em pé: o rótulo fica numa linha e o valor na de baixo
    await page.goto(`${url}#4`);
    const rotulo = await page.locator('section.slide.on[data-l="pt"] [data-testid="custo-rotulo"]').first().boundingBox();
    const valor = await page.locator('section.slide.on[data-l="pt"] [data-testid="custo-valor"]').first().boundingBox();
    expect(rotulo!.y + rotulo!.height, `custo a ${largura}×${altura}`).toBeLessThanOrEqual(valor!.y + 1);
    // B-16: slide 6 com a caixa "Hora do dia" do tamanho do texto (no celular, até 100 px na tela) e sem corte
    await page.goto(`${url}#6`);
    const caixaHora = await page.locator('section.slide.on[data-l="pt"] [data-testid="hora-caixa"]').boundingBox();
    if (largura === 390) expect(caixaHora!.height).toBeLessThanOrEqual(100);
  }
  // B-17: no celular, "Mais" (44 px) recolhe tema, idioma e Baixar
  await page.goto(url);
  const mais = page.getByRole("button", { name: "Mais" });
  await expect(mais).toBeVisible();
  expect((await mais.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await mais.click();
  await expect(page.getByRole("button", { name: "Baixar", exact: true })).toBeVisible();
  await expect(page.locator('[data-lang="en"]')).toBeVisible();
});

test("TP-5 (B-11, B-12): o arquivo nasce no idioma e no tema da aba; troca para português sem recarregar; o texto tem 4,5:1 nos dois temas", async ({ page, start, context }) => {
  const app = await start();
  await abre(page, app, "en");
  // o arquivo abre numa segunda página: a aba segue onde está, para baixar de novo no outro tema
  const arq = await context.newPage();
  const contraste = (a: string, b: string) => {
    const luz = (c: string) => {
      const [r, g, v] = (c.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map((x) => {
        const s = Number(x) / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * v!;
    };
    const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };
  const medidas = async (p: Page) =>
    p.evaluate(() => {
      const s = document.querySelector('section.slide.on[data-l="pt"]') ?? document.querySelector('section.slide.on');
      const texto = getComputedStyle(s!.querySelector("h2")!).color;
      const fundo = getComputedStyle(s!).backgroundColor;
      return { texto, fundo };
    });
  for (const tema of ["dark", "light"] as const) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema);
    const arquivo = await baixa(page, /16:9/);
    await arq.goto(pathToFileURL(await salvo(arquivo)).href);
    await expect(arq.locator("html")).toHaveAttribute("lang", "en");
    await expect(arq.locator("html")).toHaveAttribute("data-tema", tema === "dark" ? "escuro" : "claro");
    const { texto, fundo } = await medidas(arq);
    expect(contraste(texto, fundo), `contraste no tema ${tema}`).toBeGreaterThanOrEqual(4.5);
    await expect(arq.getByRole("button", { name: "Next" })).toBeVisible();
    await arq.locator('[data-lang="pt"]').click();
    await expect(arq.getByRole("button", { name: "Próximo" })).toBeVisible();
  }
});

// ---- Segundo ciclo (folha c2). Dados INVENTADOS: "Padaria Aurora", "Horta Vizinha", "Bot Aurora". Cada caso deve falhar no primeiro ciclo.
const HORA = (h: number, minutos: number) => Array.from({ length: 24 }, (_, i) => (i === h ? minutos : 0));
// Gastos no recorte 21/12 a 23/12: dentro das factories 3,00; bots 0,50; avulsos 0,25; total 3,75 (em nano-dólar, 1 dólar = 1e9).
// Horas de conversa aberta na linha "todas": 4 + 2 + 3 = 9 h.
const COM_NUMEROS = {
  ...DADOS,
  gastos: {
    corte: null,
    chegada: null,
    linhas: [
      { dia: "2026-12-21", factory: "padaria", papel: "worker", quem: "Caixa", nano: 2_000_000_000, chamadas: 4, semPreco: 0 },
      { dia: "2026-12-22", factory: "horta", papel: "supervisor", quem: "Plantio", nano: 1_000_000_000, chamadas: 2, semPreco: 0 },
      { dia: "2026-12-22", factory: null, papel: "bot", quem: "Bot Aurora", nano: 500_000_000, chamadas: 1, semPreco: 0 },
      { dia: "2026-12-23", factory: null, papel: "agente", quem: null, nano: 250_000_000, chamadas: 1, semPreco: 0 },
    ],
  },
  horasDoDia: {
    padaria: { "2026-12-21": HORA(10, 60), "2026-12-22": HORA(10, 60), "2026-12-23": HORA(10, 60) },
    horta: { "2026-12-22": HORA(11, 60) },
  },
  // as linhas "todas" têm a forma do servidor (usd e horasAgente sempre vêm); aqui só se acrescentam as horas abertas
  dias: DADOS.dias.map((l) => (l.factory === "todas" ? { ...l, horasAbertas: ({ "2026-12-21": 4, "2026-12-22": 2, "2026-12-23": 3 } as Record<string, number>)[l.dia] ?? null } : l)),
};

test("TC2-1 (B-18): o slide 4 mostra o total, as conversas com bots e as factories com os números que a aba mostra", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "pt", COM_NUMEROS);
  // o total da aba é o primeiro número de centavo (data-total); só os dígitos entram na comparação
  const totalAba = (await page.locator("[data-total]").first().innerText()).replace(/\D/g, "");
  const arquivo = await baixa(page, /16:9/);
  await page.goto(`${pathToFileURL(await salvo(arquivo)).href}#4`);
  const linha = (rotulo: RegExp): Locator => page.locator('section.slide.on[data-l="pt"] [data-testid="custo-linha"]').filter({ has: page.locator('[data-testid="custo-rotulo"]', { hasText: rotulo }) }).locator('[data-testid="custo-valor"]');
  expect((await linha(/^Custo total$/).innerText()).replace(/\D/g, ""), "total do slide = total da aba").toBe(totalAba);
  // 0,50 de bots e 3,00 nas factories, em nano 500.000.000 e 2.000.000.000 + 1.000.000.000 (sem recorte de factory)
  await expect(linha(/Conversas com os bots/), "bots não é sem dado").toHaveText(/0[.,]50/);
  await expect(linha(/^Nas factories$/), "factories não é sem dado").toHaveText(/3[.,]00/);
});

test("TC2-2 (B-19): o slide 3 mostra o tempo de conversa aberta que a aba mostra (9,0 h), não sem dado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "pt", COM_NUMEROS);
  await expect(page.getByTestId("duas-contas")).toContainText("Conversa aberta: 9,0 h");
  const arquivo = await baixa(page, /16:9/);
  await page.goto(`${pathToFileURL(await salvo(arquivo)).href}#3`);
  await expect(page.locator('section.slide.on[data-l="pt"]')).toContainText("9,0 h");
});

test("TC2-4 (B-21): no slide 6 em pé a 390 px, todas as barras têm a mesma linha de base, cada rótulo tem a mesma altura e o valor cabe em uma linha", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "pt", COM_NUMEROS);
  const arquivo = await baixa(page, /9:16/);
  const url = pathToFileURL(await salvo(arquivo)).href;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${url}#6`);
  const medidas = await page.evaluate(() => {
    const s = document.querySelector('section.slide.on[data-l="pt"]')!;
    const rotulos = Array.from(s.querySelectorAll<HTMLElement>(".gcol .glbl"));
    return {
      tops: rotulos.map((r) => Math.round(r.getBoundingClientRect().top)),
      alturas: rotulos.map((r) => Math.round(r.getBoundingClientRect().height)),
      // linhas visuais de cada rótulo: o nome do dia e o valor, cada um em uma linha
      linhas: rotulos.map((r) => {
        const rg = document.createRange();
        rg.selectNodeContents(r);
        return new Set(Array.from(rg.getClientRects()).map((x) => Math.round(x.top))).size;
      }),
      fundos: Array.from(s.querySelectorAll<HTMLElement>(".gcol .b")).map((b) => Math.round(b.getBoundingClientRect().bottom)),
    };
  });
  expect(new Set(medidas.tops).size, "rótulos na mesma linha").toBe(1);
  expect(new Set(medidas.alturas).size, "rótulos com a mesma altura").toBe(1);
  expect(medidas.linhas.every((n) => n === 2), "valor do dia em uma linha").toBe(true);
  expect(new Set(medidas.fundos).size, "barras na mesma linha de base").toBeLessThanOrEqual(1);
});

test("TC2-5 (B-22, nota item 6): Baixar é o botão preenchido; Cancelar e Baixar têm 44 px e fundos diferentes", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.getByTestId("baixar-apresentacao").click();
  const dialogo = page.locator("dialog[open]");
  const ir = dialogo.getByTestId("baixar-ir");
  const cancelar = dialogo.getByRole("button", { name: "Cancelar", exact: true });
  expect((await ir.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await cancelar.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const fundo = (l: Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await fundo(ir), "Baixar tem fundo de botão principal").not.toBe(await fundo(cancelar));
});

test("TC2-6 (B-23, nota item 8): no arquivo a 390 px, o texto de Mais fica centrado no botão e Grade tem a mesma altura", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const arquivo = await baixa(page, /9:16/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pathToFileURL(await salvo(arquivo)).href);
  const mais = page.getByRole("button", { name: "Mais", exact: true });
  const grade = page.getByRole("button", { name: "Grade", exact: true });
  await expect(mais).toBeVisible();
  const centro = await mais.evaluate((b) => {
    const caixa = b.getBoundingClientRect();
    const rg = document.createRange();
    rg.selectNodeContents(b);
    const texto = rg.getBoundingClientRect();
    return (texto.top + texto.height / 2) - (caixa.top + caixa.height / 2);
  });
  expect(Math.abs(centro), "texto de Mais no centro vertical").toBeLessThanOrEqual(3);
  expect(Math.abs((await grade.boundingBox())!.height - (await mais.boundingBox())!.height), "Grade e Mais com a mesma altura").toBeLessThanOrEqual(1);
});

test("TC2-7 (B-24): deitado a 1272 × 649, o texto dos slides 9 e 10 e o rodapé do 7 têm 16 px reais ou mais", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "pt", COM_NUMEROS);
  const arquivo = await baixa(page, /16:9/);
  const url = pathToFileURL(await salvo(arquivo)).href;
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const [i, seletor] of [[7, ".eixoEq *"], [9, "*"], [10, "*"]] as const) {
    await page.goto(`${url}#${i}`);
    const menor = await page.evaluate((sel) => {
      const palco = document.querySelector<HTMLElement>(".stage")!;
      const escala = palco.getBoundingClientRect().width / palco.offsetWidth;
      const s = document.querySelector<HTMLElement>('section.slide.on[data-l="pt"]')!;
      let m = Infinity;
      for (const e of Array.from(s.querySelectorAll<HTMLElement>(sel))) {
        const tem = Array.from(e.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "");
        if (tem) m = Math.min(m, parseFloat(getComputedStyle(e).fontSize) * escala);
      }
      return m;
    }, seletor);
    expect(menor, `slide ${i} a 1272×649: texto de 16 px reais`).toBeGreaterThanOrEqual(16);
  }
});

test("TC2-8 (B-31, nota item 7): o botão Baixar apresentação tem 36 px em 1272 e traz uma seta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const botao = page.getByTestId("baixar-apresentacao");
  expect((await botao.boundingBox())!.height).toBe(36);
  await expect(botao.locator("svg")).toHaveCount(1);
});

// Semana cheia (18/12 a 24/12, a janela dos dados), com valores de três algarismos, como numa semana puxada.
const SEMANA_CHEIA = {
  ...DADOS,
  dias: [18, 19, 20, 21, 22, 23, 24].map((d) => ({ dia: `2026-12-${d}`, factory: "todas", horasAgente: 100 + d, horasRelogio: 20, media: 3, pico: 6, usd: 11 })),
};

test("TD-1 (B-33): no slide 6, os valores dos dias não se encostam e a frase sem dado fica fora do hachurado", async ({ page, start }) => {
  const app = await start();
  for (const [nome, dados, consulta] of [["três dias", DADOS, CAMINHO], ["semana cheia", SEMANA_CHEIA, CAMINHO.replace("de=2026-12-21&ate=2026-12-23", "de=2026-12-18&ate=2026-12-24")]] as const) {
    await page.unrouteAll();
    await abre(page, app, "pt", dados);
    for (const [formato, largura, altura] of [[/16:9/, 1272, 649], [/9:16/, 390, 844]] as const) {
      await page.setViewportSize({ width: 1272, height: 649 });
      await page.goto(app.url(consulta));
      const url = pathToFileURL(await salvo(await baixa(page, formato))).href;
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto(`${url}#6`);
      const r = await page.evaluate(() => {
        const s = document.querySelector('section.slide.on[data-l="pt"]')!;
        const texto = (e: Element) => {
          const rg = document.createRange();
          rg.selectNodeContents(e);
          return rg.getBoundingClientRect();
        };
        const dias = Array.from(s.querySelectorAll(".gcol .glbl")).map(texto);
        const faixas = Array.from(s.querySelectorAll(".faixaSem")).map((f) => {
          const h = f.querySelector(".hach")?.getBoundingClientRect();
          const l = f.querySelector(".glbl");
          const t = l ? texto(l) : null;
          return { partes: !!h && !!t, fora: !!h && !!t && t.top >= h.bottom - 1 };
        });
        return { folgas: dias.slice(1).map((t, i) => t.left - dias[i]!.right), dias: dias.length, faixas };
      });
      const onde = `${nome}, ${largura}×${altura}`;
      expect(r.dias, `${onde}: colunas com dado`).toBe(nome === "três dias" ? 3 : 7);
      expect(Math.min(...r.folgas), `${onde}: folga entre os valores`).toBeGreaterThanOrEqual(4);
      expect(r.faixas, `${onde}: faixa sem dado`).toEqual(nome === "três dias" ? [{ partes: true, fora: true }] : []);
    }
  }
});
