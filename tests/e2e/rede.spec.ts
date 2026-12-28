import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, node, openCard, openFinops, openRun, REPO, test } from "./app";

test("E-NET navegador e servidor só falam com 127.0.0.1; telemetria desligada pelo próprio script", async ({ page, context, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "obs-net-"));
  const log = join(dir, "net.log");
  writeFileSync(log, "");
  try {
    // sem a variável no ambiente: quem desliga a telemetria tem de ser o `npm run start`
    const app = await start({
      npm: true,
      env: { NEXT_TELEMETRY_DISABLED: undefined, OBS_NET_LOG: log, NODE_OPTIONS: `--require "${join(REPO, "tests", "e2e", "netspy.cjs")}"` },
    });
    const requests: string[] = [];
    context.on("request", (r) => requests.push(r.url()));
    await page.goto(app.url("/execucoes"));
    await expect(page.getByTestId("run-item").first()).toBeVisible();
    await openRun(page, app, "sup-main");
    await openCard(page, node(page, "sup-main"));
    await openFinops(page, app);
    await page.goto(app.url("/ingestao"));
    await expect(page.locator("main")).toBeVisible();

    expect(requests.some((u) => u.includes("/api/"))).toBe(true);
    expect(requests.filter((u) => !u.startsWith(`${app.origin}/`) && !/^(data|blob):/.test(u))).toEqual([]);
    const hosts = readFileSync(log, "utf8").split("\n").filter(Boolean);
    expect(hosts.length, "o espião de rede rodou no servidor").toBeGreaterThan(0);
    expect(hosts.filter((h) => !["127.0.0.1", "localhost", "::1", "unix"].includes(h))).toEqual([]);
    const scripts = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8")).scripts;
    expect(scripts.start).toContain("NEXT_TELEMETRY_DISABLED=1");
    expect(scripts.dev).toContain("NEXT_TELEMETRY_DISABLED=1");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
