// Sobe o servidor de produção já buildado (`npm run build` antes) com OBS_CONFIG/OBS_DB temporários.
import { type ChildProcess, spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:net";
import { join } from "node:path";
import { expected, REPO, tmp } from "../unit/helpers";

export interface Reply { status: number; headers: Record<string, any>; body: string }

export const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function get(port: number, path: string, headers: Record<string, string> = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path, headers }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      const done = () => resolve({ status: res.statusCode!, headers: res.headers, body });
      if (String(res.headers["content-type"]).includes("text/event-stream")) {
        done(); // o stream não termina: basta o cabeçalho
        req.destroy();
        return;
      }
      res.on("data", (c) => (body += c));
      res.on("end", done);
    });
    req.setTimeout(30_000, () => req.destroy(new Error(`timeout em ${path}`)));
    req.on("error", reject);
    req.end();
  });
}

/** Abre o SSE e acumula o que chegar até close(). */
export function stream(port: number) {
  let data = "";
  const req = request({ host: "127.0.0.1", port, path: "/api/stream" }, (res) => {
    res.setEncoding("utf8");
    res.on("data", (c) => (data += c));
    res.on("error", () => {});
  });
  req.on("error", () => {});
  req.end();
  return { text: () => data, close: () => req.destroy() };
}

export function env(configPath: string, port: number, dbPath: string, extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const cfg = { ...JSON.parse(readFileSync(configPath, "utf8")), port };
  const path = join(tmp(), "observatory.json");
  writeFileSync(path, JSON.stringify(cfg));
  return {
    ...process.env, NODE_ENV: "production", TZ: "UTC", NEXT_TELEMETRY_DISABLED: "1", PORT: String(port),
    OBS_CONFIG: path, OBS_DB: dbPath, OBS_FACTORIES: join(tmp(), "factories.yaml"), OBS_AGILE: join(tmp(), "agile-inexistente"), OBS_NOW: expected.periods.now, ...extra,
  };
}

export function launch(cmd: string, args: string[], environment: NodeJS.ProcessEnv) {
  let logs = "";
  const child: ChildProcess = spawn(cmd, args, { cwd: REPO, env: environment, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout!.on("data", (c) => (logs += c));
  child.stderr!.on("data", (c) => (logs += c));
  const exited = new Promise<void>((r) => child.on("close", () => r()));
  const kill = (signal: NodeJS.Signals) => {
    try {
      process.kill(-child.pid!, signal);
    } catch {
      /* já saiu */
    }
  };
  return {
    child,
    logs: () => logs,
    async stop() {
      kill("SIGTERM");
      const hard = setTimeout(() => kill("SIGKILL"), 5_000);
      await exited;
      clearTimeout(hard);
    },
  };
}

export async function waitUp(port: number, proc: { child: ChildProcess; logs: () => string }, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (proc.child.exitCode !== null) break;
    try {
      await get(port, "/api/ingest", { host: `127.0.0.1:${port}` });
      return;
    } catch {
      await sleep(200);
    }
  }
  throw new Error(`servidor não subiu na porta ${port} (rodou "npm run build"?)\n${proc.logs()}`);
}

export async function startServer(configPath: string, opts: { dbPath?: string; env?: Record<string, string> } = {}) {
  const port = await freePort();
  const dbPath = opts.dbPath ?? join(tmp(), "obs.db");
  const proc = launch(join(REPO, "node_modules", ".bin", "next"), ["start", "-H", "127.0.0.1", "-p", String(port)], env(configPath, port, dbPath, opts.env));
  try {
    await waitUp(port, proc);
  } catch (e) {
    await proc.stop();
    throw e;
  }
  const api = {
    port,
    dbPath,
    logs: proc.logs,
    stop: proc.stop,
    get: (path: string, headers?: Record<string, string>) => get(port, path, headers),
    async json(path: string): Promise<any> {
      const r = await get(port, path);
      if (r.status !== 200) throw new Error(`${path} respondeu ${r.status}: ${r.body.slice(0, 500)}\n${proc.logs()}`);
      return JSON.parse(r.body);
    },
    /** Espera a ingestão inicial: o total de chamadas chega ao gabarito e a resposta se estabiliza. */
    async ready(calls: number = expected.totals.calls, timeoutMs = 60_000) {
      const end = Date.now() + timeoutMs;
      let last = "";
      while (Date.now() < end) {
        const body = (await get(port, "/api/runs")).body;
        if (body === last && JSON.parse(body).total.calls >= calls) return;
        last = body;
        await sleep(700);
      }
      throw new Error(`ingestão não chegou a ${calls} chamadas: ${last.slice(0, 500)}\n${proc.logs()}`);
    },
    /** externalId -> execução, pela lista e pelas árvores. */
    async runs(): Promise<Map<string, any>> {
      const map = new Map<string, any>();
      for (const r of (await api.json("/api/runs")).runs) {
        map.set(r.externalId, r);
        for (const n of (await api.json(`/api/runs/${r.id}/tree`)).nodes) if (!map.has(n.externalId)) map.set(n.externalId, n);
      }
      return map;
    },
    /** Corpo de todas as rotas de leitura, para varrer vazamentos. */
    async everything(): Promise<string> {
      const paths = ["/", "/finops", "/ingestao", "/api/runs", "/api/ingest", "/api/finops?period=mes", "/api/finops?period=6meses"];
      for (const r of (await api.runs()).values())
        paths.push(`/?run=${r.id}`, `/api/runs/${r.id}`, `/api/runs/${r.id}/tree`, `/api/provenance?runId=${r.id}`);
      let out = "";
      for (const p of paths) {
        const reply = await get(port, p);
        if (reply.status !== 200) throw new Error(`${p} respondeu ${reply.status}`);
        out += reply.body + "\n";
      }
      return out;
    },
  };
  return api;
}
