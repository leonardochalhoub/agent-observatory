// Tarefa 328: cada passo abre curto, o detalhe vem pelos botões, e o caminho diz o número da execução. Dados inventados ("Loja Aurora").
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { cena, ENTREGOU, msg, RECEBEU, TRACE_ID, trace } from "./trace-na-ordem-cena";
import { expect, test } from "./app";

const LONGO = Array.from({ length: 30 }, (_, i) => `linha ${i + 1}`).join("\n");
const feito = (id: string, o: object) => ({ id, kind: "ferramenta", ferramenta: "Bash", inicioMs: 1_000, duracaoMs: 1_000 as number | null, erro: false, resumo: `trecho de ${id}` as string | null, tem: { entrada: true, saida: true }, frase: { tipo: "rodou", texto: id }, ...o });
const PASSOS = {
  recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], total: 5, ferramentas: 4, erros: 1,
  passos: [
    feito("m1", { kind: "modelo", frase: { tipo: "texto", texto: "Vou montar a vitrine" }, duracaoMs: 8_000, nanoUsd: 90_000_000, filhos: [feito("f1", { duracaoMs: 80 }), feito("f2", { duracaoMs: null, resumo: null, tem: { entrada: true, saida: false } })] }),
    feito("f3", { erro: true, resumo: "Coluna frete não encontrada" }),
    feito("f4", { resumo: null, tem: { entrada: false, saida: false } }),
  ],
};
const IO = (p: string) => ({ kind: p.startsWith("m") ? "modelo" : "ferramenta", input: [msg("user", `Entrada de ${p}`)], output: [msg("assistant", p === "m1" ? LONGO : `Saída de ${p}`)] });
const CAMINHO = [
  { tipo: "factory", nome: "Factory da Loja Aurora", href: "/factories/loja-aurora" },
  { tipo: "execucao", nome: "das 16:42", href: "/?run=8751" },
  { tipo: "trace", nome: "Agente da Loja Aurora", href: null },
];
const aba = { href: "/x", n: 1, por: "Execução das 16:42" };

const passo = (page: Page, id: string) => page.locator(`[data-testid="passo"][data-id="${id}"]`);
const botao = (l: Locator, nome: string) => l.getByTestId("passo-botoes").getByRole("button", { name: nome, exact: true });
const nomes = (l: Locator) => l.getByTestId("passo-botoes").getByRole("button");
async function abre(page: Page, app: { url: (p: string) => string }, query = "") {
  const c = await cena(page, { passos: PASSOS, io: IO, trace: { ...trace, tools: 4, spans: 5 } });
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: CAMINHO, abas: { tarefas: aba, execucoes: aba, traces: aba } } }));
  await page.goto(app.url(`/traces/${TRACE_ID}${query}`));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  return c;
}

test("TL-1: cada passo abre curto: tipo, nome, duração, estado, custo e o trecho; só o que falhou vem com a Saída aberta", async ({ page, start }) => {
  const app = await start();
  const c = await abre(page, app);
  const m1 = passo(page, "m1");
  await expect(m1.getByTestId("passo-tipo")).toHaveText("Resposta");
  await expect(m1.getByTestId("passo-estado")).toHaveText(/Concluído/);
  await expect(m1.getByTestId("passo-resumo")).toHaveText("trecho de m1");
  await expect(m1).toContainText("≈ US$ 0,09");
  await expect(m1.getByTestId("painel")).toHaveCount(0);
  await expect(passo(page, "f3").getByTestId("passo-estado")).toHaveText(/Falhou/);
  await expect(passo(page, "f3").locator('[data-parte="saida"]')).toContainText("Saída de f3");
  await expect(passo(page, "f3").locator('[data-parte="entrada"]')).toHaveCount(0);
  await expect.poll(() => c.apis().filter((p) => p.endsWith("/io"))).toEqual([`/api/runs/${TRACE_ID}/spans/f3/io`]);
});

test("TL-2: só há botão do que tem conteúdo; sem dado é dito uma vez, na duração", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(nomes(passo(page, "m1"))).toHaveText(["Entrada", "Saída", "Metadados"]);
  await expect(nomes(passo(page, "f2"))).toHaveText(["Entrada", "Metadados"]);
  await expect(nomes(passo(page, "f4"))).toHaveCount(0);
  const semDado = passo(page, "f2");
  await expect(semDado.getByTestId("passo-duracao")).toHaveText("sem dado");
  expect((await semDado.innerText()).match(/sem dado/gi)).toHaveLength(1);
  await expect(semDado.getByTestId("passo-barra")).toHaveCount(0);
  await expect(semDado.getByTestId("passo-resumo")).toHaveText("sem resumo no registro");
});

test("TL-3: os botões abrem e fecham; 'Tudo' só depois de abrir um; Esc fecha o último; recarregar e ?span=", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const m1 = passo(page, "m1");
  await expect(botao(m1, "Tudo")).toHaveCount(0);
  const entrada = botao(m1, "Entrada");
  await expect(entrada).toHaveAttribute("aria-expanded", "false");
  await entrada.click();
  const aberta = botao(m1, "Ocultar entrada");
  await expect(aberta).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(`#${await aberta.getAttribute("aria-controls")}`)).toContainText("Entrada de m1");
  await expect(page).toHaveURL(/\?span=m1$/);
  await botao(m1, "Tudo").click();
  for (const parte of ["entrada", "saida", "metadados"]) await expect(m1.locator(`[data-parte="${parte}"]`)).toBeVisible();
  await botao(m1, "Ocultar tudo").click();
  await expect(m1.getByTestId("painel")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/traces/${TRACE_ID}$`));
  await botao(m1, "Entrada").click();
  await botao(m1, "Saída").click();
  await page.keyboard.press("Escape");
  await expect(m1.locator('[data-parte="saida"]')).toHaveCount(0);
  await expect(botao(m1, "Saída")).toBeFocused();
  await expect(m1.locator('[data-parte="entrada"]')).toBeVisible();
});

test("TL-4: nada se perde: o texto longo abre inteiro, 'Copiar' leva tudo, e Metadados guarda os dados brutos e o JSON do passo", async ({ page, context, start }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const app = await start();
  await abre(page, app, "?span=m1");
  const saida = passo(page, "m1").locator('[data-parte="saida"]');
  const caixa = saida.getByTestId("bloco-texto");
  await expect(caixa).toBeVisible();
  expect((await caixa.boundingBox())!.height).toBeLessThanOrEqual(400);
  await saida.getByRole("button", { name: /^Copiar/ }).click();
  expect((await page.evaluate(() => navigator.clipboard.readText())).split("\n")).toHaveLength(30);
  await saida.getByRole("button", { name: /^Ver tudo/ }).click();
  expect((await caixa.boundingBox())!.height).toBeGreaterThan(400);
  const meta = passo(page, "m1").locator('[data-parte="metadados"]');
  await expect(meta.getByRole("button", { name: /^Dados brutos · JSON/ })).toBeVisible();
  await expect(meta.getByRole("link", { name: "Baixar JSON" })).toHaveAttribute("href", `/api/traces/${TRACE_ID}/json?passo=m1`);
});

test("TL-5: a seta recolhe os passos de dentro; a barra tem 64 px; 'O trabalho inteiro' fica preso no alto", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 600 });
  await abre(page, app);
  const seta = passo(page, "m1").getByRole("button", { name: "Ocultar os 2 passos dentro" });
  await expect(seta).toHaveAttribute("aria-expanded", "true");
  expect((await seta.boundingBox())!.width).toBeGreaterThanOrEqual(24);
  await seta.click();
  await expect(passo(page, "f1")).toHaveCount(0);
  await passo(page, "m1").getByRole("button", { name: "Mostrar os 2 passos dentro" }).click();
  await expect(passo(page, "f1")).toBeVisible();
  const barra = passo(page, "m1").getByTestId("passo-barra");
  expect((await barra.boundingBox())!.width).toBe(64);
  expect((await passo(page, "f1").getByTestId("passo-barra").locator("> *").boundingBox())!.width).toBeGreaterThanOrEqual(3);
  await botao(passo(page, "m1"), "Entrada").click();
  await botao(passo(page, "m1"), "Tudo").click();
  await page.getByTestId("passo").last().scrollIntoViewIfNeeded();
  await expect(page.getByTestId("inteiro")).toBeInViewport();
});

test("TL-6: o caminho, o rótulo da aba e a data dizem o número da execução nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const CASOS = [
    ["pt", "Execução 8751 das 16h42", "duração total"],
    ["es", "Ejecución 8751 de las 16:42", "duración total"],
    ["en", "Run 8751 at 04:42 PM", "total duration"],
  ] as const;
  for (const [idioma, execucao, duracao] of CASOS) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await abre(page, app);
    const faixa = page.getByTestId("caminho");
    await expect(faixa.getByRole("listitem").nth(1), idioma).toHaveText(execucao);
    await expect(page.getByTestId("caminho-quando"), idioma).toContainText(duracao);
    await expect(page.locator(`header.top nav a[aria-label*="${execucao}"]`).first(), idioma).toBeVisible();
  }
});

test("TL-7: botões de 24 px a 1248 e de 44 px a 984 e a 390, sem rolar para o lado, e o axe passa nos dois temas", async ({ page, start }) => {
  const app = await start();
  for (const [width, height, alto, tema] of [[1248, 790, 24, "dark"], [984, 662, 44, "light"], [390, 844, 44, "dark"]] as const) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: tema });
    await abre(page, app);
    const b = botao(passo(page, "m1"), "Entrada");
    expect((await b.boundingBox())!.height, `${width}`).toBe(alto);
    if (width === 1248) {
      const nome = (await passo(page, "m1").getByTestId("passo-nome").boundingBox())!;
      const caixa = (await b.boundingBox())!;
      expect(caixa.x, "à direita do nome").toBeGreaterThan(nome.x);
      expect(Math.abs(caixa.y + caixa.height / 2 - (nome.y + 10)), "na linha do título").toBeLessThanOrEqual(12);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`).toBe(true);
    const r = await new AxeBuilder({ page }).include('[data-testid="trace-na-ordem"]').analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), `${width} ${tema}`).toEqual([]);
  }
});
