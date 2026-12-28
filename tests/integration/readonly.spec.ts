import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { expected, fixtures, REPO, tmp } from "../unit/helpers";
import { startServer } from "./server";

const C_LOCALE = { LC_ALL: "C", LANG: "C" }; // mensagens do sistema em inglês
const ROOTS = ["claude", "codex", "codex-state", "fabrica"];
function entries(dir: string): string[] {
  return [dir, ...readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? entries(join(dir, e.name)) : [join(dir, e.name)]))];
}
const snapshot = (dir: string) =>
  ROOTS.flatMap((r) => entries(join(dir, r))).sort().map((p) => {
    const s = lstatSync(p);
    return `${p} ${s.mtimeMs} ${s.isDirectory() ? "dir" : createHash("sha256").update(readFileSync(p)).digest("hex")}`;
  });
const chmodAll = (dir: string, fileMode: number, dirMode: number) => {
  for (const p of ROOTS.flatMap((r) => entries(join(dir, r)))) chmodSync(p, lstatSync(p).isDirectory() ? dirMode : fileMode);
};

describe("somente leitura", () => {
  test("E-RO raízes sem permissão de escrita não mudam e não geram erro de permissão", async () => {
    const fx = fixtures();
    chmodAll(fx.dir, 0o444, 0o555);
    try {
      const before = snapshot(fx.dir);
      const server = await startServer(fx.configPath, { env: C_LOCALE });
      const DENIED = /EACCES|EPERM|EROFS|PermissionError|permission denied|read-only file system|operation not permitted|readonly database|unable to open database|permissão negada/i;
      const notDenied = (text: string, label: string) => expect(text, label).not.toMatch(DENIED);
      try {
        await server.ready();
        notDenied(await server.everything(), "rotas");
        const { leitura } = await server.json("/api/ingest");
        expect(Array.isArray(leitura.avisos)).toBe(true);
        notDenied(JSON.stringify(leitura), "leitura");
      } finally {
        await server.stop();
      }
      // a reconciliação também só lê, inclusive o codex_state
      const config = join(tmp(), "observatory.json");
      const report = join(tmp(), "reconcile.json");
      writeFileSync(config, JSON.stringify({ ...JSON.parse(readFileSync(fx.configPath, "utf8")), codex_state: join(fx.dir, expected.codexState.path) }));
      const run = spawnSync("npm", ["run", "reconcile"], {
        cwd: REPO, encoding: "utf8", timeout: 90_000,
        env: { ...process.env, OBS_CONFIG: config, OBS_DB: server.dbPath, OBS_REPORT: report, ...C_LOCALE },
      });
      const out = `${run.stdout}\n${run.stderr}`;
      notDenied(out, "saída da reconciliação");
      expect(run.status, out).toBe(0); // só há divergência externa: ok, sem diffs
      expect(existsSync(report), out).toBe(true);
      const text = readFileSync(report, "utf8");
      expect(JSON.parse(text)).toMatchObject({ ok: true, diffs: [] });
      expect(JSON.parse(text).external.map((x: any) => x.source)).toContain("codex-state"); // leu o gabarito externo
      notDenied(text, "relatório");
      expect(snapshot(fx.dir)).toEqual(before);
      notDenied(server.logs(), "log do servidor");
    } finally {
      chmodAll(fx.dir, 0o644, 0o755);
    }
  }, 120_000);
});
