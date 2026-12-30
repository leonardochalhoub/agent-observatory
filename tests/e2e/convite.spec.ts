// Folha convite-em-arquivo (R-6, A-4, R-7): a gaveta do ritual baixa um .ics montado no navegador, e nada sai para a rede.
// Testes do supervisor, commitados antes do bind. Dados inventados ("Loja Aurora"); OBS_AGILE é uma pasta nova a cada caso.
// Conta das datas: Sprint 26, de 14/12 (segunda) a 25/12 (feriado). Planning 14/12 10:00 por 120 min; Retrospectiva 24/12 16:00.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";

function registro(): string {
  const dir = mkdtempSync(join(tmpdir(), "convite-e2e-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  writeFileSync(join(dir, "factories.yaml"), `- id: ${FABRICA}\n  nome: Loja Aurora\n  resumo: Inventada.\n  repos: [f-loja]\n`);
  return dir;
}
const ambiente = (dir: string) => ({ OBS_AGILE: dir, OBS_FACTORIES: join(dir, "factories.yaml"), FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: "2026-12-22T15:00:00-03:00" });

/** Todo pedido da página, para provar que nenhum saiu do computador e que baixar não grava. */
function escuta(page: Page): { url: string; metodo: string }[] {
  const pedidos: { url: string; metodo: string }[] = [];
  page.context().on("request", (r) => pedidos.push({ url: r.url(), metodo: r.method() }));
  return pedidos;
}
const fora = (pedidos: { url: string }[], origem: string) => pedidos.filter((p) => !/^(blob|data):/.test(p.url) && new URL(p.url).origin !== origem);

async function baixa(page: Page, botao: string): Promise<{ nome: string; texto: string; linhas: string[] }> {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15_000 }), page.getByRole("dialog").getByRole("button", { name: botao, exact: true }).click()]);
  const texto = readFileSync(await download.path(), "utf8");
  return { nome: download.suggestedFilename(), texto, linhas: texto.replace(/\r\n[ \t]/g, "").split("\r\n").filter(Boolean) };
}
const campo = (linhas: string[], prefixo: string) => linhas.find((l) => l.startsWith(prefixo)) ?? "";

// CV-1 (B-1, B-4, B-5, A-4): o arquivo do Planning tem o dia, a hora e a pauta; nenhum pedido externo, nenhuma escrita.
test("CV-1 B-1 B-4 B-5 baixar o convite do Planning dá o .ics certo, sem pedido para fora e sem gravar", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  const pedidos = escuta(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}&visao=agenda`));
  await page.getByTestId("agenda-grade").locator('[data-ritual="Planning"]').click();
  const { nome, texto, linhas } = await baixa(page, "Baixar convite (.ics)");
  expect(nome).toBe("planning-2026-12-14.ics");
  expect(linhas[0]).toBe("BEGIN:VCALENDAR");
  expect(linhas).toContain("DTSTART;TZID=America/Sao_Paulo:20261214T100000");
  expect(linhas).toContain("DTEND;TZID=America/Sao_Paulo:20261214T120000");
  expect(linhas).toContain("SUMMARY:Planning");
  expect(campo(linhas, "DESCRIPTION:")).toMatch(/^DESCRIPTION:Objetivo da sprint:\\n/);
  expect(campo(linhas, "UID:")).toMatch(/^UID:.*loja-aurora.*@agent-observatory$/);
  expect(campo(linhas, "DTSTAMP:")).toMatch(/^DTSTAMP:\d{8}T\d{6}Z$/);
  for (const l of texto.split("\r\n")) expect(Buffer.byteLength(l, "utf8"), l).toBeLessThanOrEqual(75);
  expect(texto).not.toMatch(/ATTENDEE|ORGANIZER|mailto:/i);
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(fora(pedidos, app.origin)).toEqual([]);
  expect(pedidos.filter((p) => p.metodo !== "GET")).toEqual([]);
  expect(existsSync(join(dir, "rituais.jsonl"))).toBe(false);
});

// CV-2 (B-6): o arquivo leva o que está na gaveta, ainda sem salvar; o UID é o mesmo do cartão e muda de um cartão para outro.
test("CV-2 B-6 o convite leva o que está na gaveta, e o UID é do cartão", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}&visao=agenda`));
  const grade = page.getByTestId("agenda-grade");
  await grade.locator('[data-ritual="Review"]').click();
  const antes = await baixa(page, "Baixar convite (.ics)");
  const gaveta = page.getByRole("dialog");
  await gaveta.getByLabel("Título").fill("Demo; Loja Aurora, parte 1");
  await gaveta.getByLabel("Dia").selectOption("2026-12-15");
  await gaveta.getByLabel("Início").selectOption("900");
  await gaveta.getByLabel("Duração").selectOption("90");
  await gaveta.getByLabel("Pauta e notas").fill("Mostrar a vitrine\nCombinar o frete");
  const depois = await baixa(page, "Baixar convite (.ics)");
  expect(depois.nome).toBe("review-2026-12-15.ics");
  expect(depois.linhas).toContain("SUMMARY:Demo\\; Loja Aurora\\, parte 1");
  expect(depois.linhas).toContain("DTSTART;TZID=America/Sao_Paulo:20261215T150000");
  expect(depois.linhas).toContain("DTEND;TZID=America/Sao_Paulo:20261215T163000");
  expect(depois.linhas).toContain("DESCRIPTION:Mostrar a vitrine\\nCombinar o frete");
  expect(campo(depois.linhas, "UID:")).toBe(campo(antes.linhas, "UID:"));
  // título apagado: vale o nome do tipo
  await gaveta.getByLabel("Título").fill("   ");
  expect((await baixa(page, "Baixar convite (.ics)")).linhas).toContain("SUMMARY:Review");
  await page.keyboard.press("Escape");
  await grade.locator('[data-ritual="Retrospectiva"]').click();
  const retro = await baixa(page, "Baixar convite (.ics)");
  expect(campo(retro.linhas, "UID:")).not.toBe(campo(antes.linhas, "UID:"));
  expect(existsSync(join(dir, "rituais.jsonl"))).toBe(false);
});

// CV-3 (B-7, R-7): inglês e espanhol, escuro e claro; o botão cabe na janela em 390 × 844, 984 × 649 e 1272 × 649.
test("CV-3 B-7 R-7 o botão e o arquivo nos outros idiomas, e a gaveta cabe nos três tamanhos", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  const casos = [
    { idioma: "en", tema: "dark", w: 390, h: 844, botao: "Download invite (.ics)", titulo: "SUMMARY:Retrospective" },
    { idioma: "es", tema: "light", w: 984, h: 649, botao: "Descargar invitación (.ics)", titulo: "SUMMARY:Retrospectiva" },
    { idioma: "en", tema: "light", w: 1272, h: 649, botao: "Download invite (.ics)", titulo: "SUMMARY:Retrospective" },
  ];
  for (const c of casos) {
    await page.context().addCookies([["obs-idioma-escolhido", c.idioma], ["obs-tema", c.tema]].map(([name, value]) => ({ name: name!, value: value!, url: app.url("/") })));
    await page.setViewportSize({ width: c.w, height: c.h });
    await page.goto(app.url(`/agile?factory=${FABRICA}&visao=agenda`));
    // até 900 px a agenda é a lista; acima, a grade
    await page.getByTestId(c.w <= 900 ? "agenda-lista" : "agenda-grade").locator('[data-ritual="Retrospectiva"]').click();
    const botao = page.getByRole("dialog").getByRole("button", { name: c.botao, exact: true });
    await botao.scrollIntoViewIfNeeded();
    const caixa = (await botao.boundingBox())!;
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(c.w + 0.5);
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(c.h + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect((await baixa(page, c.botao)).linhas).toContain(c.titulo);
  }
});

// CV-4 (folha pessoas-como-na-amostra): a caixa do convite e o aviso com o dia e a hora escolhidos na gaveta antes de baixar.
test("CV-4 a caixa do convite tem ícone e explicação, e o aviso diz o dia e a hora baixados, nos três idiomas", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  const casos = [
    { idioma: "pt", botao: "Baixar convite (.ics)", dica: "Baixa um arquivo de agenda. Nada é enviado.", aviso: "Convite baixado: ter, 15/12/2026, 15:00 (horário de São Paulo)." },
    { idioma: "es", botao: "Descargar invitación (.ics)", dica: "Descarga un archivo de calendario. No se envía nada.", aviso: "Invitación descargada: mar, 15/12/2026, 15:00 (hora de São Paulo)." },
    { idioma: "en", botao: "Download invite (.ics)", dica: "Downloads a calendar file. Nothing is sent.", aviso: "Invite downloaded: Tue, 12/15/2026, 03:00 PM (São Paulo time)." },
  ];
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const c of casos) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: c.idioma, url: app.url("/") }]);
    await page.goto(app.url(`/agile?factory=${FABRICA}&visao=agenda`));
    const grade = page.getByTestId("agenda-grade");
    await grade.locator('[data-ritual="Planning"]').click();
    const gaveta = page.getByRole("dialog");
    const botao = gaveta.getByRole("button", { name: c.botao, exact: true });
    await expect(botao).toHaveAccessibleDescription(c.dica);
    await expect(gaveta.getByText(c.dica, { exact: true })).toBeVisible();
    await expect(botao.locator('svg[aria-hidden="true"]')).toHaveCount(1);
    expect(await botao.evaluate((el) => parseFloat(getComputedStyle(el.parentElement!).borderTopWidth)), c.idioma).toBeGreaterThanOrEqual(1);
    const status = gaveta.getByRole("status");
    await expect(status).toHaveText("");
    await gaveta.locator("#gaveta-dia").selectOption("2026-12-15");
    await gaveta.locator("#gaveta-inicio").selectOption("900");
    await baixa(page, c.botao);
    await expect(status).toHaveText(c.aviso);
    await expect(status).toBeInViewport({ ratio: 1 });
    // o aviso é do arquivo baixado: mudar o campo depois não o reescreve
    await gaveta.locator("#gaveta-inicio").selectOption("600");
    await expect(status).toHaveText(c.aviso);
    // outro cartão abre sem aviso
    await page.keyboard.press("Escape");
    await expect(gaveta).toBeHidden();
    await grade.locator('[data-ritual="Review"]').click();
    await expect(status).toHaveText("");
    await page.keyboard.press("Escape");
  }
});
