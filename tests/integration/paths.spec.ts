import { readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { asstRow, dbBytes, fixtures, tmp, userRow, writeLines } from "../unit/helpers";
import { startServer } from "./server";

describe("caminhos", () => {
  test("E-PATH symlink para fora da raiz nunca é ingerido e parâmetro não vira caminho", async () => {
    const fx = fixtures();
    const outside = tmp();
    const MARK = "FAKE-conteudo-fora-da-raiz";
    for (const id of ["fora-arquivo", "fora-pasta"])
      writeLines(join(outside, `${id}.jsonl`), [userRow(id, "2026-12-12T12:00:00.000Z", MARK), asstRow(id, "2026-12-12T12:00:01.000Z", `m-${id}`, "claude-sonnet-5-5", 1, 1)]);
    symlinkSync(join(outside, "fora-arquivo.jsonl"), join(fx.dir, "claude", "f-solo", "fora-arquivo.jsonl"));
    symlinkSync(outside, join(fx.dir, "claude", "f-link"));
    // o mesmo nas raízes do Codex: rollout válido fora da raiz, ligado como arquivo e como pasta
    const day = join(fx.dir, "codex", "sessions", "2026", "12", "12");
    const child = readdirSync(day).find((f) => f.endsWith("-codex-child.jsonl"))!;
    const foreign = readFileSync(join(day, child), "utf8").replaceAll("codex-child", "fora-codex").replaceAll("resp_child", "resp_fora");
    for (const name of ["rollout-a-fora.jsonl", "rollout-b-fora.jsonl"]) writeFileSync(join(outside, name), foreign);
    symlinkSync(join(outside, "rollout-a-fora.jsonl"), join(day, "rollout-a-fora.jsonl"));
    symlinkSync(outside, join(fx.dir, "codex", "sessions", "link"));
    const server = await startServer(fx.configPath);
    try {
      await server.ready();
      const all = await server.everything();
      for (const text of [all, dbBytes(server.dbPath)]) {
        expect(text).not.toContain(MARK);
        expect(text).not.toContain("m-fora");
        expect(text).not.toMatch(/fora-codex|resp_fora/);
      }
      for (const id of (await server.runs()).keys()) expect(id).not.toMatch(/^fora-/);
      const extra = await server.get("/api/runs?path=../../");
      expect([200, 400]).toContain(extra.status);
      if (extra.status === 200) expect(extra.body).toBe((await server.get("/api/runs")).body); // parâmetro ignorado por inteiro
      for (const bad of ["abc", "1abc", "..%2F..%2Fetc"]) {
        const status = (await server.get(`/api/runs/${bad}`)).status;
        expect([400, 404], bad).toContain(status); // 404 só quando o roteador normaliza o caminho antes
      }
      expect((await server.get("/api/runs/abc")).status).toBe(400);
      expect((await server.get("/api/runs/abc/tree")).status).toBe(400);
      for (const q of ["/api/provenance?runId=../../etc/passwd", "/api/finops?period=../../", "/?run=../../etc/passwd"]) {
        const r = await server.get(q);
        expect(r.status, q).toBeLessThan(500);
        expect(r.body, q).not.toContain("root:x:");
      }
    } finally {
      await server.stop();
    }
  }, 120_000);
});
