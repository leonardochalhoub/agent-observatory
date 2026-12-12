import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

describe("documentação", () => {
  test("E-DOC README com como rodar e pré-deploy; dados, bancos e screenshots ignorados", () => {
    const readme = readFileSync(join(REPO, "README.md"), "utf8");
    expect(readme).toMatch(/^#{1,4} .*Como rodar/m);
    expect(readme).toMatch(/^#{1,4} .*Antes de qualquer deploy/m);
    // título sem conteúdo não conta
    const section = (title: string) => readme.split(new RegExp(`^#{1,4} .*${title}.*$`, "m"))[1];
    expect(section("Como rodar")).toMatch(/npm (ci|install|run|start)/);
    expect(section("Antes de qualquer deploy")).toMatch(/autentica/i);
    for (const path of ["data/obs.db", "data/reconcile.json", "data/tela-claro.png", "x.db", "x.db-wal", "x.db-shm", "test-results/tela.png"]) {
      const r = spawnSync("git", ["check-ignore", "--no-index", "-q", path], { cwd: REPO });
      expect(r.status, path).toBe(0);
    }
  });
});
