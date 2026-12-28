import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO, walk } from "./helpers";

describe("código-fonte", () => {
  test("E-NOHTML src sem HTML cru, sem exec de comando e sem shell", () => {
    const files = walk(join(REPO, "src")).filter((f) => /\.(ts|tsx|js|jsx|mjs)$/.test(f));
    expect(files.some((f) => f.endsWith(join("server", "redact.ts")))).toBe(true);
    for (const f of files) {
      const s = readFileSync(f, "utf8");
      expect(s, f).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
      // método `.exec(` (RegExp, SQLite) é permitido; o proibido é o exec de processo
      expect(s, f).not.toMatch(/(?<![.\w])exec(Sync)?\(/);
      expect(s, f).not.toMatch(/\bshell\s*:/);
      expect(s, f).not.toMatch(/(require|import)\(\s*["'](node:)?child_process/); // só o import nomeado, conferido abaixo
      for (const m of s.matchAll(/import\s+([^;'"]+?)\s+from\s+["'](?:node:)?child_process["']/g))
        expect(m[1], f).toMatch(/^\{\s*(execFile(Sync)?(\s+as\s+\w+)?\s*,?\s*)+\}$/);
    }
  });
});
