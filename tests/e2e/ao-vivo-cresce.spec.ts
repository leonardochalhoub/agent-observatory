// Agente em andamento: a faixa da Linha do tempo cresce até agora, sem evento nem recarga (regra da linha-r2).
import { dateTime, expect, openRun, test } from "./app";

test("faixa de agente em andamento cresce até agora", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date("2026-12-14T10:20:00.000Z"));
  await page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const root = tree.nodes.find((n: any) => n.id === tree.root);
    const no = (id: number, externalId: string, status: string, startedAt: string, endedAt: string | null) => ({ ...root, id, externalId, status, statusInferred: false, own: { ...root.own, startedAt, endedAt } });
    tree.nodes = [no(root.id, "sup-main", "done", "2026-12-14T10:00:00.000Z", "2026-12-14T10:10:00.000Z"), no(9500, "vivo", "running", "2026-12-14T10:05:00.000Z", null)];
    tree.edges = [];
    await route.fulfill({ json: tree });
  });
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-linha").click();
  const barra = page.locator('[data-testid="lane"][data-external-id="vivo"]').getByTestId("lane-bar");
  const largura = () => barra.evaluate((e) => (e.getBoundingClientRect().width / e.parentElement!.getBoundingClientRect().width) * 100);
  await expect.poll(largura).toBeCloseTo(75, 0);
  await page.clock.setFixedTime(new Date("2026-12-14T11:00:00.000Z"));
  await expect.poll(largura, { timeout: 5000 }).toBeCloseTo(91.7, 0);
  await expect(page.getByTestId("axis-end")).toHaveText(`agora, ${dateTime("2026-12-14T11:00:00.000Z")}`);
});
