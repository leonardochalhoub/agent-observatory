import { dateTime, expect, openRun, test } from "./app";
import { CASES, NOW } from "../fixtures/linha-cases";

for (const c of CASES) {
  test(`E-R2-${c.id} ${c.name}`, async ({ page, start }) => {
    const app = await start();
    await page.clock.setFixedTime(new Date(NOW));
    await page.route("**/api/runs/*/tree", async (route) => {
      const tree = await (await route.fetch()).json();
      const root = tree.nodes.find((n: any) => n.id === tree.root);
      tree.nodes = c.agents.map((a, i) => ({
        ...root,
        id: i ? 9500 + i : root.id,
        externalId: i ? `s${i}` : "solo-main",
        role: "worker",
        status: a.status ?? "done",
        statusInferred: a.inferred ?? false,
        own: { ...root.own, startedAt: a.start, endedAt: a.end },
      }));
      tree.edges = [];
      await route.fulfill({ json: tree });
    });
    await openRun(page, app, "solo-main");
    await page.getByTestId("tab-linha").click();

    for (const [i, want] of c.lanes.entries()) {
      const lane = page.locator(`[data-testid="lane"][data-external-id="${i ? `s${i}` : "solo-main"}"]`);
      if (want.text) await expect(lane).toContainText(want.text);
      else await expect(lane).not.toContainText(/sem início|sem fim|inferido|em andamento|inconsistentes/);
      const bar = lane.getByTestId("lane-bar");
      if (!want.bar) {
        await expect(bar).toHaveCount(0);
        continue;
      }
      await expect(bar).toHaveAttribute("data-nostart", String(want.noStart ?? false));
      await expect(bar).toHaveAttribute("data-inferred", String(c.agents[i]!.inferred ?? false));
      const [left, width] = await bar.evaluate((e) => {
        const b = e.getBoundingClientRect();
        const t = e.parentElement!.getBoundingClientRect();
        return [((b.left - t.left) / t.width) * 100, (b.width / t.width) * 100];
      });
      expect(left).toBeCloseTo(want.bar[0], 0);
      expect(width).toBeCloseTo(want.bar[1], 0);
      // o traço marca o único instante conhecido e nunca sai da faixa
      const tick = (await lane.getByTestId("lane-start").boundingBox())!;
      const track = (await lane.locator(".lane").boundingBox())!;
      expect(tick.width).toBeCloseTo(2, 0);
      expect(tick.x + tick.width).toBeLessThanOrEqual(track.x + track.width + 0.5);
    }

    const start_ = page.getByTestId("axis-start");
    const end = page.getByTestId("axis-end");
    await expect(start_).toHaveText(c.from ? `${c.from.before ? "antes de " : ""}${dateTime(c.from.iso)}` : "sem dado");
    await expect(end).toHaveText(c.to ? `${c.to.now ? "agora, " : ""}${dateTime(c.to.iso)}` : "sem dado");
    // instante gravado tem fonte; "agora" não veio de fonte nenhuma
    await expect(end.getByRole("button")).toHaveCount(c.to && !c.to.now ? 1 : 0);
    await expect(start_.getByRole("button")).toHaveCount(c.from ? 1 : 0);
  });
}
