import { createHash } from "node:crypto";
import { chmodSync, existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { expected, fixtures, npmRun, tmp } from "../unit/helpers";
import { startServer } from "./server";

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
      const server = await startServer(fx.configPath);
      try {
        await server.ready();
        await server.everything();
      } finally {
        await server.stop();
      }
      // a reconciliação também só lê, inclusive o codex_state
      const config = join(tmp(), "observatory.json");
      const report = join(tmp(), "reconcile.json");
      writeFileSync(config, JSON.stringify({ ...JSON.parse(readFileSync(fx.configPath, "utf8")), codex_state: join(fx.dir, expected.codexState.path) }));
      const out = npmRun("reconcile", { OBS_CONFIG: config, OBS_DB: server.dbPath, OBS_REPORT: report });
      expect(existsSync(report), out).toBe(true);
      const text = readFileSync(report, "utf8");
      expect(JSON.parse(text).external.map((x: any) => x.source)).toContain("codex-state"); // leu o gabarito externo
      expect(out + text).not.toMatch(/EACCES|EPERM|EROFS|readonly database/i);
      expect(snapshot(fx.dir)).toEqual(before);
      expect(server.logs()).not.toMatch(/EACCES|EPERM|EROFS|readonly database/i);
    } finally {
      chmodAll(fx.dir, 0o644, 0o755);
    }
  }, 120_000);
});
