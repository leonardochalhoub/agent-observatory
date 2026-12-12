import { describe, expect, test } from "vitest";
import { fixtures } from "../unit/helpers";
import { startServer } from "./server";

describe("cabeçalhos", () => {
  test("E-CSP diretivas do DESIGN, nonce e nada de unsafe em script-src", async () => {
    const server = await startServer(fixtures().configPath);
    try {
      const nonces: string[] = [];
      for (const path of ["/", "/", "/finops", "/ingestao", "/api/runs"]) {
        const r = await server.get(path);
        expect(r.status, path).toBe(200);
        const csp = String(r.headers["content-security-policy"]);
        const dir = Object.fromEntries(csp.split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k, v.join(" ")]));
        expect(dir["default-src"], path).toBe("'self'");
        expect(dir["img-src"], path).toBe("'self' data:");
        expect(dir["connect-src"], path).toBe("'self'");
        expect(dir["object-src"], path).toBe("'none'");
        expect(dir["base-uri"], path).toBe("'none'");
        expect(dir["frame-ancestors"], path).toBe("'none'");
        expect(dir["script-src"], path).toContain("'self'");
        expect(dir["script-src"], path).not.toMatch(/unsafe-eval|unsafe-inline/);
        const nonce = /'nonce-([^']+)'/.exec(dir["script-src"])?.[1];
        expect(nonce, path).toBeTruthy();
        nonces.push(nonce!);
        // nenhuma fonte além das duas do DESIGN (`*`, `https:` ou `data:` abririam o script-src)
        expect(dir["script-src"].split(" ").sort(), path).toEqual(["'self'", `'nonce-${nonce}'`].sort());
        const scripts = path.startsWith("/api") ? [] : (r.body.match(/<script\b[^>]*>/g) ?? []);
        for (const tag of scripts) expect(tag, path).toContain(`nonce="${nonce}"`);
      }
      expect(new Set(nonces).size).toBe(nonces.length);
    } finally {
      await server.stop();
    }
  }, 90_000);
});
