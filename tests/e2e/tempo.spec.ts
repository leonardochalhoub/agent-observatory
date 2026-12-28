import { join } from "node:path";
import { asstRow, CODEX_PERIODS, dateTime, duration, exact, expect, expectAbsent, expectCharts, expected, field, metric, node, openCard, openFinops, openRun, S, setProject, setRange, test, timeBuckets, writeRows } from "./app";

const { ranges, project } = expected.periods;

const ROLL = ["codex", "sessions", "2026", "12", "12"];
/** Rollout sintético mínimo; `at` null = sem carimbo de tempo em nenhuma linha. */
const rollout = (dir: string, id: string, at: string | null, extra: object[] = []) => {
  const ts = at ? { timestamp: at } : {};
  const u = { input_tokens: 1, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 1, reasoning_output_tokens: 0, total_tokens: 2 };
  writeRows(join(dir, ...ROLL, `rollout-2026-12-12T17-00-00-${id}.jsonl`), [
    { ...ts, type: "session_meta", payload: { session_id: id, id, cwd: "/home/fake/f-codex", ...ts, git: { branch: "main" } } },
    { ...ts, type: "turn_context", payload: { turn_id: "t1", model: "gpt-6.3-astra" } },
    { ...ts, type: "token_usage_record", payload: { session_id: id, thread_id: id, turn_id: "t1", response_id: `r-${id}`, model: "gpt-6.3-astra", usage: u, turn_token_usage: u, thread_token_usage: u } },
    ...extra.map((e) => ({ ...ts, ...e })),
  ]);
};

for (const tz of ["UTC", "Asia/Tokyo"]) {
  test(`E-TIME início, fim, duração e baldes iguais ao gabarito com TZ=${tz}; sem carimbo é sem dado`, async ({ browser, start }) => {
    const app = await start({
      env: { TZ: tz },
      calls: expected.totals.calls + 2,
      prepare: (dir) => {
        writeRows(join(dir, "claude", "f-time", "nots.jsonl"), [asstRow("nots", null, "m-nots", 1)]);
        rollout(dir, "cx-nots", null);
      },
    });
    const context = await browser.newContext({ timezoneId: tz });
    // o gabarito é em português; sem a escolha, o fuso de Tóquio abriria em inglês (F55)
    await context.addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
    const page = await context.newPage();

    const times = async (root: string, id: string, column: string, m: any) => {
      await openRun(page, app, root);
      const col = (await openCard(page, node(page, id))).getByTestId(column);
      await expect(metric(field(col, "inicio")), id).toHaveText(exact(dateTime(m.startedAt)));
      await expect(metric(field(col, "fim")), id).toHaveText(exact(dateTime(m.endedAt)));
      await expect(metric(field(col, "duracao")), id).toHaveText(duration(m.startedAt, m.endedAt));
    };
    for (const id of ["time-day", "time-week", "time-month", "time-year", "time-resumed", "time-parent"]) await times(id, id, "card-own", S[id]);
    await times("time-parent", "agent-time-child", "card-own", S["agent-time-child"]);
    await times("time-parent", "time-parent", "card-subtree", { startedAt: S["time-parent"].startedAt, endedAt: S["agent-time-child"].endedAt });

    for (const id of ["codex-main", "codex-dup", "codex-edge", "codex-bad", "codex-legacy", "codex-caller", "codex-exec"]) await times(id, id, "card-own", S[id]);
    await times("codex-caller", "codex-child", "card-own", S["codex-child"]);
    await times("codex-exec", "codex-judge", "card-own", S["codex-judge"]);

    for (const id of ["nots", "cx-nots"]) {
      await openRun(page, app, id);
      const own = (await openCard(page, node(page, id))).getByTestId("card-own");
      for (const f of ["inicio", "fim", "duracao"]) {
        await expectAbsent(field(own, f), `${id}.${f}`);
      }
    }

    await openFinops(page, app);
    for (const [name, periods] of [
      [project, Object.fromEntries(Object.entries<any>(ranges).map(([k, r]) => [k, timeBuckets(r.buckets)]))],
      ["f-codex", CODEX_PERIODS],
    ] as const) {
      await setProject(page, name);
      for (const [key, buckets] of Object.entries(periods)) {
        const custom = ranges[key].custom;
        if (custom) await setRange(page, custom.from, custom.to);
        else await page.getByTestId(`periodo-${key}`).click();
        await expectCharts(page, buckets, `${name} ${key}`);
        const api = await app.json(`/api/finops?period=${key}&project=${name}${custom ? `&from=${custom.from}&to=${custom.to}` : ""}`);
        expect(Object.fromEntries(api.buckets.filter((x: any) => x.metric.calls).map((x: any) => [x.key, [x.metric.tokens.input, x.metric.tokens.output, x.metric.nanoUsd]])), `${name} ${key}`)
          .toEqual(Object.fromEntries(Object.entries(buckets).map(([k, b]) => [k, [b.input, b.output, b.nano]])));
      }
    }
    await context.close();
  });
}

test("E-TIME execução aberta aparece em andamento, no Claude Code e no Codex", async ({ page, start }) => {
  const at = new Date(Date.now() - 2_000).toISOString();
  const app = await start({
    env: { OBS_NOW: undefined },
    calls: expected.totals.calls + 2,
    prepare: (dir) => {
      writeRows(join(dir, "claude", "f-time", "aberta.jsonl"), [
        { type: "user", uuid: "aberta-u", sessionId: "aberta", cwd: "/home/fake/f-time", gitBranch: "main", timestamp: at, message: { role: "user", content: "em curso" } },
        asstRow("aberta", at, "m-aberta", 1, "claude-sonnet-5-5", [{ type: "tool_use", id: "toolu_aberta", name: "Bash", input: { command: "true" } }]),
      ]);
      rollout(dir, "cx-aberta", at, [{ type: "response_item", payload: { type: "function_call", name: "shell", call_id: "c1", arguments: "{}" } }]);
    },
  });
  for (const id of ["aberta", "cx-aberta"]) {
    await openRun(page, app, id);
    await expect(node(page, id)).toHaveAttribute("data-status", "running");
    const own = (await openCard(page, node(page, id))).getByTestId("card-own");
    await expect(metric(field(own, "inicio"))).toHaveText(exact(dateTime(at)));
    await expect(field(own, "fim")).toContainText("em andamento");
    await expect(field(own, "fim")).not.toContainText(/\d/);
  }
});
