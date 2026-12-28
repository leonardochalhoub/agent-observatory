import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "./app";
import type { Page } from "@playwright/test";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });

const AGORA = "2026-12-27T16:45:00.000Z";
const dados = [
  // 16:14Z = 13h14 em São Paulo.
  { numero: 741, titulo: "Hora exata", fechado: "2026-12-27T16:14:00.000Z" },
  { numero: 742, titulo: "Mesmo minuto", fechado: "2026-12-27T16:14:37.000Z" },
  // 15:22Z = 12h22 em São Paulo.
  { numero: 743, titulo: "Minuto isolado", fechado: "2026-12-27T15:22:00.000Z" },
  { numero: 744, titulo: "Fallback atualização", fechado: null, atualizado: "2026-12-27T14:08:00.000Z" },
  { numero: 745, titulo: "Outra concluída", fechado: "2026-12-26T19:31:00.000Z" },
];
function estoque(dir: string) {
  const orca = `${dir}/bin/orca`;
  const itens = dados.map((x) => ({ uid: `item-${x.numero}`, number: x.numero, title: x.titulo, status: "done", createdAt: "2026-12-20T12:00:00.000Z", updatedAt: x.atualizado ?? x.fechado, closedAt: x.fechado, links: [] }));
  const corpo = readFileSync(orca, "utf8").replace(
    'else if (cmd === "worktree ps --json")',
    `else if (cmd === "bot item list --bot bot-a --all --json --limit 100") out({ items: ${JSON.stringify(itens)}, nextCursor: null });\nelse if (cmd === "bot item list --bot bot-b --all --json --limit 100") out({ items: [], nextCursor: null });\nelse if (cmd === "worktree ps --json")`,
  );
  writeFileSync(orca, corpo);
}
const card = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const horas = { pt: ["13h14:00", "13h14:37", "12h22"], es: ["13:14:00", "13:14:37", "12:22"], en: ["1:14:00 PM", "1:14:37 PM", "12:22 PM"] };

for (const idioma of ["pt", "es", "en"] as const) {
  test(`T376-H: horário de conclusão e fallback no Dashboard e Agile (${idioma})`, async ({ page, start }) => {
    await page.clock.setFixedTime(new Date(AGORA));
    const app = await start({ prepare: estoque, env: { OBS_NOW: AGORA } });
    await expect.poll(() => app.json("/api/quadro?periodo=semana").then((r) => r.colunas.find((c: any) => c.id === "concluida").cartoes.length)).toBe(5);
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.setViewportSize({ width: 1272, height: 649 });
    await page.goto(app.url("/?periodo=semana"));
    const dashboard = page.getByTestId("coluna-concluida");
    await expect(card(page, 742)).toBeVisible();
    await expect(card(page, 742)).toContainText(horas[idioma][1], { useInnerText: true });
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await page.setViewportSize({ width: 1800, height: 649 });
    await expect(card(page, 742)).toContainText(idioma === "pt" ? "há 30 min" : idioma === "es" ? "hace 30 min" : "30 min ago", { useInnerText: true });
    await dashboard.getByTestId("coluna-mais").click();
    for (const n of [741, 742, 743, 744]) await expect(card(page, n)).toBeVisible();
    for (const [n, hora] of [[741, horas[idioma][0]], [742, horas[idioma][1]], [743, horas[idioma][2]]] as const) await expect(card(page, n)).toContainText(hora, { useInnerText: true });
    await expect(card(page, 743)).not.toContainText(idioma === "pt" ? /12h22:00/ : /12:22:00(?:\s*PM)?/, { useInnerText: true });
    const semData = idioma === "pt" ? "sem data de conclusão" : idioma === "es" ? "sin fecha de finalización" : "no completion date";
    await expect(card(page, 744)).toContainText(semData);
    await expect(card(page, 744)).not.toContainText(/11h08|11:08(?: AM)?/, { useInnerText: true });

    await page.setViewportSize({ width: 1272, height: 900 });
    await page.goto(app.url("/agile?visao=quadro&por=nada"));
    for (const n of [741, 742, 743, 744]) await expect(card(page, n)).toBeVisible();
    for (const [n, hora] of [[741, horas[idioma][0]], [742, horas[idioma][1]], [743, horas[idioma][2]]] as const) await expect(card(page, n)).toContainText(hora, { useInnerText: true });
    await expect(card(page, 743)).not.toContainText(idioma === "pt" ? /12h22:00/ : /12:22:00(?:\s*PM)?/, { useInnerText: true });
    await expect(card(page, 744)).toContainText(semData);
  });
}
