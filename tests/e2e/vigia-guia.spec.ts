import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";

const OBS_NOW = "2026-01-10T18:00:00.000Z"; // fixo: 10/01/2026 15h em São Paulo
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "vigia-guia-e2e-sintetico-"));
  const rows = Array.from({ length: 137 }, (_, i) => ({ hora_ordem: `2026-01-10T${String(3 + Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00.000Z`, tarefa: String(i + 1), efeito: i % 2 ? "nada" : "ajudou", resposta: "fixture sintética" }));
  rows.push({ hora_ordem: "2026-01-05T03:00:00.000Z", tarefa: "ordem-semanal", efeito: "ajudou", resposta: "fixture sintética" });
  writeFileSync(join(dir, "historico.jsonl"), rows.map((x) => JSON.stringify(x)).join("\n") + "\n");
  writeFileSync(join(dir, "chamadas.jsonl"), [
    { hora: "2026-01-10T03:10:00.000Z", custo: 0.000008, motivo: "fixture sintética" },
    { hora: "2026-01-05T03:10:00.000Z", custo: 0.000004, motivo: "fixture sintética" },
  ].map((x) => JSON.stringify(x)).join("\n") + "\n");
  mkdirSync(join(dir, "propostas"));
  writeFileSync(join(dir, "propostas/teste.md"), "# Fixture\nLição proposta sintética.\n");
  const fixo = new Date("2026-01-08T18:00:00.000Z");
  utimesSync(join(dir, "propostas/teste.md"), fixo, fixo);
  return dir;
}

test("VG-1 menu e período renderizam resumo do mesmo recorte", async ({ page, start }) => {
  const dir = fixture();
  try {
    const app = await start({ env: { FABRICA_VIGIA_DIR: dir, OBS_NOW } });
    await page.setViewportSize({ width: 1248, height: 790 });
    // Fixa OBS_NOW no processo iniciado; relógio da página por si só não injeta o servidor.
    await page.goto(app.url("/"));
    await page.getByRole("button", { name: /Mais páginas/ }).click();
    await page.getByRole("link", { name: /Vigia|Vigía|Watcher/ }).click();
    await expect(page).toHaveURL(/\/vigia$/);
    const periodo = page.getByTestId("periodo-semana");
    await expect(periodo).toBeVisible();
    await periodo.click();
    await expect(page.getByTestId("vigia-resumo-acoes")).toContainText("138");
    await expect(page.getByTestId("vigia-acoes").getByRole("row").filter({ has: page.getByRole("cell") })).toHaveCount(100);
    await expect(page.getByTestId("vigia-resumo-ajudou")).toContainText("70");
    await expect(page.getByTestId("vigia-custo-periodo")).toContainText(/0[,.]000012/);
    await expect(page.getByTestId("vigia-licoes")).toContainText("Lição proposta");
    await page.getByTestId("periodo-dia").click();
    await expect(page.getByTestId("vigia-resumo-acoes")).toContainText("137");
    await expect(page.getByTestId("vigia-resumo-ajudou")).toContainText("69");
    await expect(page.getByTestId("vigia-custo-periodo")).toContainText(/0[,.]000008/);
    expect(await page.locator("body").evaluate((e) => e.scrollWidth)).toBeLessThanOrEqual(1248);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("VG-2 períodos em três idiomas e larguras mantêm controles e sem overflow", async ({ page, start }) => {
  const dir = fixture();
  try {
    const app = await start({ env: { FABRICA_VIGIA_DIR: dir, OBS_NOW } });
    for (const [idioma, largura] of [["pt", 1248], ["es", 984], ["en", 390]] as const) {
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
      await page.setViewportSize({ width: largura, height: 790 });
      await page.goto(app.url("/vigia"));
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByTestId("periodo-semana")).toBeVisible();
      await page.getByTestId("periodo-semana").click();
      await expect(page.getByTestId("vigia-resumo-acoes")).toBeVisible();
      expect(await page.locator("body").evaluate((e) => e.scrollWidth), idioma).toBeLessThanOrEqual(largura);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("VG-3 comparações, casos ajudaram e sinal do olho usam fixture única", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "vigia-guia-vg3-sintetico-"));
  try {
    // OBS_NOW=2026-01-10T18:00Z corresponde a 10/01/2026 15h em São Paulo.
    // As 10 ordens cobrem 2 hoje, 1 ontem, 4 nos outros dias desta semana e 3 na semana passada.
    writeFileSync(join(dir, "historico.jsonl"), [
      { hora_ordem: "2026-01-10T12:00:00.000Z", tarefa: "ordem-ajudou-unica", efeito: "ajudou", resposta: "resposta sintética" },
      { hora_ordem: "2026-01-10T13:00:00.000Z", tarefa: "hoje-02" },
      { hora_ordem: "2026-01-09T12:00:00.000Z", tarefa: "ontem-01" },
      { hora_ordem: "2026-01-05T12:00:00.000Z", tarefa: "semana-05" },
      { hora_ordem: "2026-01-06T12:00:00.000Z", tarefa: "semana-06" },
      { hora_ordem: "2026-01-07T12:00:00.000Z", tarefa: "semana-07" },
      { hora_ordem: "2026-01-08T12:00:00.000Z", tarefa: "semana-08" },
      { hora_ordem: "2025-12-29T12:00:00.000Z", tarefa: "anterior-29" },
      { hora_ordem: "2025-12-30T12:00:00.000Z", tarefa: "anterior-30" },
      { hora_ordem: "2026-01-01T12:00:00.000Z", tarefa: "anterior-01" },
    ].map((x) => JSON.stringify(x)).join("\n") + "\n");
    // O estado existe, mas não tem batida: o sinal deve explicar a origem do olho sem afirmar que está ativo.
    writeFileSync(join(dir, "estado.json"), JSON.stringify({ estado: "olhando" }) + "\n");
    const app = await start({ env: { FABRICA_VIGIA_DIR: dir, OBS_NOW } });
    await page.setViewportSize({ width: 1248, height: 790 });
    await page.goto(app.url("/vigia"));

    const comparacoes = page.getByTestId("vigia-comparacoes");
    for (const data of ["10/01/2026", "09/01/2026", "05/01/2026", "11/01/2026", "29/12/2025", "04/01/2026"]) {
      await expect(comparacoes).toContainText(data);
    }
    await expect(comparacoes).toContainText(/parcial/i);
    await expect(comparacoes.getByTestId("vigia-comp-dia-atual")).toHaveText("2");
    await expect(comparacoes.getByTestId("vigia-comp-dia-anterior")).toHaveText("1");
    await expect(comparacoes.getByTestId("vigia-comp-semana-atual")).toHaveText("7");
    await expect(comparacoes.getByTestId("vigia-comp-semana-anterior")).toHaveText("3");

    const casos = page.getByTestId("vigia-casos-ajudaram");
    await expect(casos.getByText("ordem-ajudou-unica", { exact: true })).toHaveCount(1);
    const sinal = page.getByTestId("vigia-sinal");
    await expect(sinal).toContainText("Sem sinal");
    await expect(sinal).toContainText(/fonte/i);
    await expect(sinal).toContainText(/olho/i);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
