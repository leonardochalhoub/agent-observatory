import { describe, expect, test } from "vitest";
import { fixtures } from "../unit/helpers";
import { startServer } from "./server";

describe("guarda de Host e Origin", () => {
  test("E-HOST toda rota e o SSE recusam Host ou Origin alheios e aceitam os legítimos", async () => {
    const server = await startServer(fixtures().configPath);
    try {
      await server.ready();
      const id = (await server.json("/api/runs")).runs[0].id;
      const paths = ["/", "/execucoes", "/finops", "/ingestao", "/api/runs", `/api/runs/${id}`, `/api/runs/${id}/tree`,
        "/api/finops?period=mes", `/api/provenance?runId=${id}`, "/api/ingest", "/api/stream"];
      const p = server.port;
      const local = `127.0.0.1:${p}`;
      const bad: Record<string, string>[] = [
        { host: "evil.test" },
        { host: `evil.test:${p}` },
        { host: "127.0.0.1:1" },
        { host: local, origin: "http://evil.test" },
        { host: local, origin: "null" },
        { host: local, origin: "http://127.0.0.1:1" },
        { host: local, origin: `http://localhost:${p}` },
        { host: `localhost:${p}`, origin: `http://${local}` },
      ];
      const good: Record<string, string>[] = [
        { host: local },
        { host: `localhost:${p}` },
        { host: local, origin: `http://${local}` },
        { host: `localhost:${p}`, origin: `http://localhost:${p}` },
      ];
      for (const path of paths) {
        for (const h of bad) expect((await server.get(path, h)).status, `${path} ${JSON.stringify(h)}`).toBe(403);
        for (const h of good) expect((await server.get(path, h)).status, `${path} ${JSON.stringify(h)}`).toBe(200);
      }
    } finally {
      await server.stop();
    }
  }, 120_000);
});
