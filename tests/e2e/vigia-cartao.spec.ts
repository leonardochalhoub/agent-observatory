// r1-vigia: controle curto, três ícones, cartão com link e a página do Vigia. Dados inventados (Loja Aurora).
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";

const escreve = (dir: string, nome: string, corpo: unknown) => writeFileSync(join(dir, nome), typeof corpo === "string" ? corpo : JSON.stringify(corpo));
const agora = () => new Date().toISOString();
function cena() {
  const dir = mkdtempSync(join(tmpdir(), "vigia-cartao-"));
  escreve(dir, "ligado.json", { ligado: true, desde: agora() });
  escreve(dir, "estado.json", { estado: "olhando", batida: agora(), custo_hoje: 0.031, custo_total: 0.2, custo_hora: 0.047, ultima_acao: "ordem tarefa 12" });
  escreve(dir, "chamadas.jsonl", `${JSON.stringify({ hora: agora(), tarefa: 12, modelo: "claude-haiku-9", custo: 0.002, motivo: "teste repetido na Loja Aurora", nivel: "low", necessario: false })}\n`);
  escreve(dir, "historico.jsonl", `${JSON.stringify({ hora_ordem: agora(), tarefa: "12", motivos: ["teste longo"], resposta: "rodei só o que falhou", efeito: "ajudou" })}\n`);
  mkdirSync(join(dir, "propostas"));
  escreve(dir, "propostas/testes.md", "# Loja Aurora\nRodar só o teste que falhou.\n");
  return dir;
}

test("B-1, B-3: só olho, custo e modelo, nos três idiomas; desligado, ligando e ligado têm desenhos diferentes", async ({ page, start }) => {
  const dir = cena();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  for (const idioma of ["pt", "es", "en"]) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/"));
    const controle = page.getByTestId("vigia");
    await expect(page.getByTestId("vigia-modelo")).toContainText(/haiku/i);
    await expect(page.getByTestId("vigia-custo")).toContainText("US$");
    await expect(controle, idioma).not.toContainText(/Vigia olhando|Vigía mirando|Vigia watching|olhando|mirando|watching/);
  }
  const desenhos = new Map<string, string>();
  const foto = async (estado: string) => {
    await page.reload();
    await expect(page.getByTestId("vigia")).toHaveAttribute("data-estado", estado);
    desenhos.set(estado, await page.getByRole("switch", { name: "Vigia" }).innerHTML());
  };
  await foto("olhando");
  escreve(dir, "estado.json", { estado: "olhando", batida: "2026-01-01T00:00:00.000Z" });
  escreve(dir, "ligado.json", { ligado: true, desde: agora() });
  await foto("ligando");
  escreve(dir, "ligado.json", { ligado: false, desde: agora() });
  await foto("desligado");
  expect(new Set(desenhos.values()).size, "três desenhos").toBe(3);
});

test("B-5, B-6: o cartão começa com Vigia, alcança o link pelo teclado e a página lista o real; o que falta se diz", async ({ page, start }) => {
  const app = await start({ env: { FABRICA_VIGIA_DIR: cena() } });
  await page.goto(app.url("/"));
  await page.getByRole("switch", { name: "Vigia" }).focus();
  const cartao = page.getByTestId("vigia-cartao");
  await expect(cartao).toBeVisible();
  expect((await cartao.innerText()).trim().startsWith("Vigia")).toBe(true);
  for (const texto of ["sinal há", "Ligado desde", "haiku", "esforço low", "Total", "US$ 0,20", "Propostas de lição"]) await expect(cartao).toContainText(texto);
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
  await page.goto(app.url("/vigia"));
  await expect(page.getByTestId("vigia-acoes")).toBeVisible();
  await expect(page.getByTestId("vigia-acoes").getByRole("columnheader")).toHaveCount(0);
  expect(await sobra()).toBeLessThanOrEqual(0);
});
