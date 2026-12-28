import { join } from "node:path";
import { detailTexts, expect, expected, node, openCard, openRun, test, writeRows } from "./app";

test("E-XSS conteúdo hostil aparece como texto; nada executa, nada carrega, nada sai da origem", async ({ page, context, start }) => {
  const HOSTILE = ["<script>alert('xss')</script>", '<img src="http://127.0.0.1:9/x" onerror="alert(1)">', "[clique](javascript:alert(1))", '<svg onload="alert(1)"></svg>'];
  // o mesmo conteúdo hostil pelo caminho do Codex
  const app = await start({
    calls: expected.totals.calls,
    prepare: (dir) => {
      const at = "2026-12-12T16:31:00.000Z";
      writeRows(join(dir, "codex", "sessions", "2026", "12", "12", "rollout-2026-12-12T16-31-00-cx-xss.jsonl"), [
        { timestamp: at, type: "session_meta", payload: { session_id: "cx-xss", id: "cx-xss", timestamp: at, cwd: "/home/fake/f-codex", git: { branch: "main" } } },
        { timestamp: at, type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: HOSTILE.join("\n") }] } },
      ]);
    },
  });
  const requests: string[] = [];
  const dialogs: string[] = [];
  context.on("request", (r) => requests.push(r.url()));
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  const clean = async (where: string) => {
    const bad = await page.evaluate(() => ({
      script: [...document.scripts].filter((x) => x.text.trim().startsWith("alert(") || (x.src && new URL(x.src).origin !== location.origin)).length,
      img: document.querySelectorAll('img[src*="127.0.0.1:9/"], img[onerror]').length,
      link: [...document.querySelectorAll("a[href]")].filter((a) => /^\s*javascript:/i.test(a.getAttribute("href")!)).length,
      handler: document.querySelectorAll("[onload], [onerror]").length,
    }));
    expect(bad, where).toEqual({ script: 0, img: 0, link: 0, handler: 0 });
  };

  await page.goto(app.url("/execucoes"));
  const item = page.locator(`[data-testid="run-item"][data-run-id="${app.runId("xss-main")}"]`);
  await expect(item).toBeVisible();
  await expect(item).toContainText(HOSTILE[0]!); // o título hostil aparece como texto
  await clean("lista");

  await openRun(page, app, "xss-main");
  await openCard(page, node(page, "xss-main"));
  await clean("cartão");
  await page.keyboard.press("Escape");
  await node(page, "xss-main").click();
  const tabs = await detailTexts(page);
  for (const literal of [
    "<script>alert('xss')</script>",
    '<img src="http://127.0.0.1:9/x" onerror="alert(1)">',
    "[clique](javascript:alert(1))",
    '<svg onload="alert(1)"></svg>',
    "ANSI vermelho",
    "odnatrevni",
  ]) expect(tabs.io, literal).toContain(literal);
  for (const tab of ["contexto", "io", "decisoes", "tokens"]) {
    await page.getByTestId(`detail-tab-${tab}`).click();
    await clean(`detalhe ${tab}`);
  }
  for (const tab of ["tab-linha", "tab-tabela"]) {
    await page.getByTestId(tab).click();
    await expect(page.getByTestId(tab)).toHaveAttribute("aria-selected", "true");
    await clean(tab);
  }
  await openRun(page, app, "cx-xss");
  await node(page, "cx-xss").click();
  const codex = await detailTexts(page);
  for (const literal of HOSTILE) expect(codex.io, `codex ${literal}`).toContain(literal);
  await clean("codex");
  await page.waitForLoadState("load");
  expect(dialogs).toEqual([]);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.filter((u) => !u.startsWith(`${app.origin}/`) && !/^(data|blob):/.test(u))).toEqual([]);
});
