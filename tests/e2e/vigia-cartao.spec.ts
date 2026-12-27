// r1-vigia: controle curto, três ícones, cartão com link e a página do Vigia. Dados inventados (Loja Aurora).
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";

const escreve = (dir: string, nome: string, corpo: unknown) => writeFileSync(join(dir, nome), typeof corpo === "string" ? corpo : JSON.stringify(corpo));
const agora = () => new Date().toISOString();
function cena(instante = agora()) {
  const dir = mkdtempSync(join(tmpdir(), "vigia-cartao-"));
  escreve(dir, "ligado.json", { ligado: true, desde: agora() });
  escreve(dir, "estado.json", { estado: "olhando", batida: agora(), custo_hoje: 0.031, custo_total: 0.2, custo_hora: 0.047, ultima_acao: "ordem tarefa 12" });
  escreve(dir, "chamadas.jsonl", `${JSON.stringify({ hora: instante, tarefa: 12, modelo: "claude-haiku-5-5", custo: 0.002, motivo: "teste repetido na Loja Aurora", nivel: "low", necessario: false })}\n`);
  escreve(dir, "historico.jsonl", `${JSON.stringify({ hora_ordem: instante, tarefa: "12", motivos: ["teste longo"], resposta: "rodei só o que falhou", efeito: "ajudou" })}\n`);
  mkdirSync(join(dir, "propostas"));
  escreve(dir, "propostas/testes.md", "# Loja Aurora\nRodar só o teste que falhou.\n");
  utimesSync(join(dir, "propostas/testes.md"), new Date(instante), new Date(instante));
  return dir;
}

test("B-1, B-3: só olho, custo e modelo, nos três idiomas; desligado, ligando e ligado têm desenhos diferentes", async ({ page, start }) => {
  const dir = cena();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  for (const idioma of ["pt", "es", "en"]) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/"));
    const controle = page.getByTestId("vigia");
    await expect(page.getByTestId("vigia-modelo")).toHaveText("Claude Haiku 5.5 · low");
    await expect(page.getByRole("switch"), idioma).toHaveAccessibleName({ pt: "Vigia olhando", es: "Vigía mirando", en: "Vigia watching" }[idioma]);
    await expect(controle.locator(".vg-selo, .vg-off, .ao-sinal"), "sem selo").toHaveCount(0);
    await expect(controle, idioma).not.toContainText(/ao vivo|en vivo|\blive\b/i);
    await expect(page.getByTestId("vigia-custo")).toContainText("US$");
    await expect(controle, idioma).not.toContainText(/Vigia olhando|Vigía mirando|Vigia watching|olhando|mirando|watching/);
  }
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  const desenhos = new Map<string, string>();
  const foto = async (estado: string) => {
    await page.reload();
    await expect(page.getByTestId("vigia")).toHaveAttribute("data-estado", estado);
    const olho = page.getByRole("switch", { name: "Vigia" });
    // aberto tem íris; fechado não tem íris nem barra
    await expect(olho.locator("svg circle"), estado).toHaveCount(estado === "desligado" ? 0 : 1);
    await expect(olho.locator(".vigia-corte"), "sem barra").toHaveCount(0);
    const nome = { olhando: "olhando", ligando: "ligando", "sem-sinal": "sem sinal", desligado: "desligado" }[estado]!;
    await expect(olho).toHaveAccessibleName(`Vigia ${nome}`);
    await olho.focus();
    await expect(page.getByTestId("vigia-cartao")).toContainText(nome);
    desenhos.set(estado, await olho.innerHTML());
  };
  await foto("olhando");
  escreve(dir, "estado.json", { estado: "olhando", batida: "2026-01-01T00:00:00.000Z" });
  escreve(dir, "ligado.json", { ligado: true, desde: agora() });
  await foto("ligando");
  await expect(page.getByTestId("vigia-custo")).toContainText(/ligando há \d+ s/);
  escreve(dir, "ligado.json", { ligado: true, desde: "2026-01-01T00:00:00.000Z" });
  await foto("sem-sinal");
  escreve(dir, "ligado.json", { ligado: false, desde: agora() });
  await foto("desligado");
  expect(new Set(desenhos.values()).size, "quatro desenhos").toBe(4);
});

test("A-1: esforço de chamadas.jsonl no cabeçalho e cartão, nos três idiomas", async ({ page, start }) => {
  const dir = cena();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/"));
    const cartao = page.getByTestId("vigia-cartao");
    await page.getByRole("switch", { name: "Vigia" }).focus();
    await expect(page.getByRole("switch"), idioma).toHaveAccessibleName({ pt: "Vigia olhando", es: "Vigía mirando", en: "Vigia watching" }[idioma]);
    for (const nivel of ["low", "medium", "high", "xhigh", "max"] as const) {
      escreve(dir, "chamadas.jsonl", `${JSON.stringify({ hora: agora(), tarefa: 12, modelo: "claude-haiku-5-5", nivel })}\n`);
      await page.reload();
      await page.getByRole("switch", { name: { pt: "Vigia olhando", es: "Vigía mirando", en: "Vigia watching" }[idioma] }).focus();
      await expect(page.getByTestId("vigia-modelo")).toHaveText(`Claude Haiku 5.5 · ${nivel}`);
      const rotuloModelo = { pt: "Modelo", es: "Modelo", en: "Model" }[idioma];
      const campoModelo = cartao.locator("dl > div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${rotuloModelo}$`) }) }).locator("dd");
      await expect(campoModelo).toHaveText(`Claude Haiku 5.5 · ${nivel}`);
    }
  }
});

test("texto do modelo sem caixa, meio transparente com AA nos dois temas, inteiro a 1272 x 649 sem linha mais alta; sem esforço é só o nome", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  const dir = cena();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  await page.goto(app.url("/"));
  const modelo = page.getByTestId("vigia-modelo");
  await expect(modelo).toHaveText("Claude Haiku 5.5 · low");
  expect(await modelo.evaluate((e) => [getComputedStyle(e).borderTopWidth, getComputedStyle(e).backgroundColor]), "sem caixa").toEqual(["0px", "rgba(0, 0, 0, 0)"]);
  for (const tema of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), tema);
    for (const id of ["vigia-modelo", "vigia-custo"]) {
      const { alfa, contraste } = await page.getByTestId(id).evaluate((e) => {
        const rgba = (cor: string) => cor.match(/[\d.]+/g)!.map(Number);
        let alfa = 1;
        for (let n: Element | null = e; n; n = n.parentElement) alfa *= Number(getComputedStyle(n).opacity);
        const [r, g, b, a = 1] = rgba(getComputedStyle(e).color);
        alfa *= a;
        const fundo = rgba(getComputedStyle(document.body).backgroundColor);
        const luz = (c: number[]) => c.slice(0, 3).reduce((soma, v, i) => soma + [0.2126, 0.7152, 0.0722][i]! * (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0);
        const texto = [r!, g!, b!].map((v, i) => v * alfa + fundo[i]! * (1 - alfa));
        const [x, y] = [luz(texto), luz(fundo)];
        return { alfa, contraste: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) };
      });
      expect(contraste, `${tema} ${id}: AA`).toBeGreaterThanOrEqual(4.5);
      if (id === "vigia-modelo") expect(alfa, `${tema}: meio transparente`).toBeLessThan(1);
    }
  }
  const caixa = (await modelo.boundingBox())!;
  expect(caixa.x + caixa.width, "dentro da janela").toBeLessThanOrEqual(1272);
  expect(await modelo.evaluate((e) => e.scrollWidth - e.clientWidth), "sem corte").toBeLessThanOrEqual(0);
  const [com, sem] = await page.locator(".quadro-cab").evaluate((e) => {
    const v = e.querySelector<HTMLElement>('[data-testid="vigia"]')!;
    const com = e.getBoundingClientRect().height;
    v.style.display = "none";
    const sem = e.getBoundingClientRect().height;
    v.style.display = "";
    return [com, sem];
  });
  expect(com, "linha não fica mais alta").toBeLessThanOrEqual(sem! + 0.5);
  escreve(dir, "chamadas.jsonl", `${JSON.stringify({ hora: agora(), modelo: "claude-haiku-5-5" })}\n`);
  await page.reload();
  await expect(modelo).toHaveText("Claude Haiku 5.5");
});

test("B-5, B-6: o cartão começa com Vigia, alcança o link pelo teclado e a página lista o real; o que falta se diz", async ({ page, start }) => {
  const OBS_NOW = agora();
  const dir = cena(OBS_NOW);
  escreve(dir, "parados.jsonl", "");
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir, OBS_NOW } });
  await page.goto(app.url("/"));
  await page.getByRole("switch", { name: "Vigia" }).focus();
  const cartao = page.getByTestId("vigia-cartao");
  await expect(cartao).toBeVisible();
  expect((await cartao.innerText()).trim().startsWith("Vigia")).toBe(true);
  for (const texto of ["sinal há", "Ligado desde", "Claude Haiku 5.5", "low", "Total", "US$ 0,20", "Propostas de lição"]) await expect(cartao).toContainText(texto);
  await page.keyboard.press("Tab");
  const link = cartao.getByRole("link");
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/vigia$/);
  await expect(page.getByTestId("vigia-acoes")).toContainText("rodei só o que falhou");
  await expect(page.getByTestId("vigia-analises")).toContainText("teste repetido na Loja Aurora");
  const licoes = page.getByTestId("vigia-licoes");
  await expect(licoes).toContainText("Rodar só o teste que falhou.");
  await expect(licoes).toContainText("proposta");
  await expect(licoes).not.toContainText(/aplicada/i);
  await expect(page.getByTestId("vigia-parados")).toContainText("Nada parou de cobrar.");
  await expect(page.getByTestId("vigia-acoes").getByRole("columnheader").first()).toBeVisible();
});

test("B-8: a 390 px o cartão e a página cabem sem rolagem de lado", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const app = await start({ env: { FABRICA_VIGIA_DIR: cena() } });
  const sobra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto(app.url("/"));
  await page.getByRole("switch", { name: "Vigia" }).focus();
  await expect(page.getByTestId("vigia-cartao")).toBeVisible();
  expect(await sobra()).toBeLessThanOrEqual(0);
  await page.goto(app.url("/vigia?periodo=geral"));
  await expect(page.getByTestId("vigia-acoes")).toBeVisible();
  await expect(page.getByTestId("vigia-acoes").getByRole("columnheader")).toHaveCount(0);
  expect(await sobra()).toBeLessThanOrEqual(0);
});

test("VC-2: olho, cartão e histórico distinguem custo positivo, zero e ausência", async ({ page, start }) => {
  const instante = agora();
  const dir = cena(instante);
  escreve(dir, "estado.json", {
    estado: "olhando",
    batida: instante,
    custo_hoje: 0.000008,
    custo_hora: 0,
    custo_total: 0.000008,
  });
  escreve(dir, "chamadas.jsonl", [
    { hora: instante, tarefa: 1, custo: 1e-21 },
    { hora: instante, tarefa: 2, custo: 0 },
    { hora: instante, tarefa: 3 },
  ].map((linha) => JSON.stringify(linha)).join("\n"));
  await page.setViewportSize({ width: 1272, height: 790 });
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir, OBS_NOW: instante } });
  const custo = page.getByTestId("vigia-custo");
  const cartao = page.getByTestId("vigia-cartao");
  for (const [idioma, valor, zero, rotulo] of [
    ["pt", "0,000008", "0,00", "Custo na última hora"],
    ["es", "0,000008", "0,00", "Coste en la última hora"],
    ["en", "0.000008", "0.00", "Cost in the last hour"],
  ] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/"));
    await expect(custo).toContainText(`US$ ${valor}`);
    await expect(custo).not.toContainText("/h");
    await custo.click();
    await expect(cartao.locator("dl > div").filter({ has: page.getByText(rotulo, { exact: true }) })).toContainText(`US$ ${zero}`);
    await expect(cartao).toContainText(`US$ ${valor}`);
  }
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.goto(app.url("/vigia?periodo=geral"));
  const analises = page.getByTestId("vigia-analises");
  await expect(analises.getByText("≈ US$ 1E-21", { exact: true })).toBeVisible();
  await expect(analises.getByText("≈ US$ 0,00", { exact: true })).toBeVisible();
  await expect(analises.getByRole("row").filter({ has: page.getByRole("cell", { name: "3", exact: true }) }).locator('[data-rotulo="Custo"]')).toHaveText("sem dado");
});
