import { readFileSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { fixtures, REPO, tmp } from "../unit/helpers";
import { env, freePort, launch, waitUp } from "./server";

/** Endereços locais em LISTEN na porta, segundo o kernel (Linux). */
function listening(port: number): string[] {
  const hex = port.toString(16).toUpperCase().padStart(4, "0");
  return ["/proc/net/tcp", "/proc/net/tcp6"].flatMap((f) =>
    readFileSync(f, "utf8").split("\n").slice(1).map((l) => l.trim().split(/\s+/))
      .filter((c) => c[3] === "0A" && c[1].endsWith(`:${hex}`)).map((c) => c[1].split(":")[0]));
}
const reaches = (host: string, port: number) =>
  new Promise<boolean>((resolve) => {
    const s = connect({ host, port, timeout: 2_000 });
    const end = (v: boolean) => {
      s.destroy();
      resolve(v);
    };
    s.on("connect", () => end(true)).on("error", () => end(false)).on("timeout", () => end(false));
  });

describe("escuta local", () => {
  test("E-BIND npm start e npm run dev escutam só em 127.0.0.1", async () => {
    const fx = fixtures();
    const external = Object.values(networkInterfaces()).flat().filter((i) => i && !i.internal && i.family === "IPv4").map((i) => i!.address);
    // o `next dev` reescreve estes arquivos; devolvemos como estavam
    const saved = ["next-env.d.ts", "tsconfig.json"].map((f) => [join(REPO, f), readFileSync(join(REPO, f), "utf8")] as const);
    try {
      for (const script of ["start", "dev"]) {
        const port = await freePort();
        const environment = env(fx.configPath, port, join(tmp(), "obs.db"), script === "dev" ? { NODE_ENV: "development" } : {});
        const proc = launch("npm", ["run", script], environment);
        try {
          await waitUp(port, proc, 90_000);
          const addresses = listening(port);
          expect(addresses, script).toEqual(["0100007F"]);
          for (const ip of external) expect(await reaches(ip, port), `${script} em ${ip}`).toBe(false);
        } finally {
          await proc.stop();
        }
      }
    } finally {
      for (const [path, content] of saved) writeFileSync(path, content);
    }
  }, 240_000);
});
