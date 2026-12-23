import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeSecrets, notSecrets } from "../fixtures/make";
import { detailTexts, expect, expected, node, openCard, openFinops, openRun, test, writeRows } from "./app";

test("E-SEC-3 nenhum segredo no HTML, no payload RSC nem no DOM, em todas as abas", async ({ page, start }) => {
  const s = fakeSecrets();
  const AUTH = "FAKE-auth-json-nunca-lido";
  const app = await start({
    calls: expected.totals.calls,
    prepare: (dir) => {
      writeFileSync(join(dir, "codex", "auth.json"), JSON.stringify({ token: AUTH }));
      const at = "2026-12-12T16:00:40.000Z";
      const text = `codex-segredo chave ${s.openai} ${s.anthropic} ${s.cpf} ${s.card}`;
      writeRows(join(dir, "codex", "sessions", "2026", "12", "12", "rollout-2026-12-12T16-00-40-codex-sec.jsonl"), [
        { timestamp: at, type: "session_meta", payload: { session_id: "codex-sec", id: "codex-sec", timestamp: at, cwd: "/home/fake/f-codex", base_instructions: { text }, git: { branch: `b-${s.github}` } } },
        { timestamp: at, type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } },
      ]);
    },
  });
  // toda resposta (menos o SSE, que não termina) é lida aqui antes de chegar à página: falha de leitura reprova o teste
  const bodies: { url: string; body: string }[] = [];
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.includes("/api/stream")) return route.continue();
    const response = await route.fetch({ maxRedirects: 0 });
    const body = (await response.body()).toString("utf8");
    bodies.push({ url, body });
    await route.fulfill({ response });
  });
  let seen = "";
  const grab = async () => {
    seen += (await page.content()) + (await page.locator("body").innerText());
    seen += await page.evaluate(() => [...document.querySelectorAll("input,textarea")].map((e) => (e as HTMLInputElement).value).join("\n"));
  };

  for (const root of ["sec-main", "codex-sec", "codex-main"]) {
    await openRun(page, app, root);
    await grab();
    const card = await openCard(page, node(page, root));
    await grab();
    await card.getByTestId("ver-fonte").or(card.locator("button[data-metric]")).first().click();
    await expect(page.getByTestId("provenance")).toBeVisible();
    await grab();
    await page.keyboard.press("Escape");
    await node(page, root).click();
    const tabs = await detailTexts(page);
    seen += Object.values(tabs).join("\n");
    if (root === "sec-main") expect(tabs.io).toContain("[REDIGIDO:");
    if (root === "codex-sec") expect(tabs.io).toContain("codex-segredo chave [REDIGIDO:");
    if (root === "codex-main") expect(tabs.io).toContain("pedido sintético ao codex");
    for (const tab of ["contexto", "io", "decisoes", "tokens"]) {
      await page.getByTestId(`detail-tab-${tab}`).click();
      await grab();
    }
    for (const tab of ["tab-linha", "tab-tabela"]) {
      await page.getByTestId(tab).click();
      await expect(page.getByTestId(tab)).toHaveAttribute("aria-selected", "true");
      await grab();
    }
  }
  await openFinops(page, app);
  await grab();
  await page.goto(app.url("/ingestao"));
  await expect(page.locator("main")).toBeVisible();
  await grab();
  for (const path of ["/", "/execucoes", "/finops", "/ingestao", `/?run=${app.runId("sec-main")}`, `/?run=${app.runId("codex-sec")}`]) {
    const r = await fetch(app.url(path), { headers: { RSC: "1" } });
    expect(r.status, path).toBe(200);
    expect(r.headers.get("content-type"), path).toContain("text/x-component");
    const payload = await r.text();
    expect(payload, path).toContain("__PAGE__"); // a árvore de rotas do flight
    expect(payload, path).toContain('"lang":"pt-BR"'); // o layout raiz
    seen += payload;
  }
  await page.unrouteAll({ behavior: "wait" });
  expect(bodies.some((b) => b.url.includes(`?run=${app.runId("sec-main")}`) && b.body.includes("<html")), "HTML da execução lido").toBe(true);
  expect(bodies.some((b) => b.url.includes("/api/") && b.body.includes("[REDIGIDO:")), "API com o conteúdo lida").toBe(true);
  seen += bodies.map((b) => b.body).join("\n");

  expect(seen).toContain("[REDIGIDO:");
  expect(seen).toContain(notSecrets[0]!);
  for (const [name, value] of Object.entries(s)) {
    const needle = name === "pem" ? value.split("\n")[1]! : value;
    expect(seen.includes(needle), name).toBe(false);
  }
  expect(seen).not.toContain(AUTH);
});
