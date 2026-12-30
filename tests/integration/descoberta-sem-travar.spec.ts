// No servidor compilado, com o git lento de propósito: a varredura vencida não segura a página nem o pedido seguinte.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { expect, test } from "vitest";
import { tmp } from "../unit/helpers";
import { env, freePort, get, launch, sleep } from "./server";

const LENTO_S = 4;

test("VT-5 com a varredura lenta, a página e o outro pedido respondem sem esperar por ela", async () => {
  const dir = tmp();
  const projeto = join(dir, "raiz", "loja-aurora");
  mkdirSync(join(projeto, "factory"), { recursive: true });
  writeFileSync(join(projeto, "factory", "runs.jsonl"), "");
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...args], { cwd: projeto, stdio: "pipe" });
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "i");

  // um `git` na frente do PATH: enquanto a marca existe, cada chamada na raiz falsa demora
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  const marca = join(dir, "lento");
  const chamou = join(dir, "chamou");
  mkdirSync(join(dir, "bin"));
  writeFileSync(join(dir, "bin", "git"), `#!/bin/sh\nif [ -f "${marca}" ]; then case "$PWD" in "${dir}"*) : > "${chamou}"; sleep ${LENTO_S};; esac; fi\nexec "${real}" "$@"\n`);
  chmodSync(join(dir, "bin", "git"), 0o755);

  const config = join(dir, "observatory-base.json");
  writeFileSync(config, JSON.stringify({ claude_projects: join(dir, "claude"), codex_roots: [], factory_repos: [], orca_bin: null, orca_dados: null, nascimentos: null }));
  const porta = await freePort();
  const servidor = launch(
    "node_modules/.bin/next",
    ["start", "-H", "127.0.0.1", "-p", String(porta)],
    env(config, porta, join(dir, "obs.db"), { OBS_FACTORY_ROOTS: join(dir, "raiz"), PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}` }),
  );
  try {
    const mede = async (caminho: string) => {
      const de = performance.now();
      const r = await get(porta, caminho);
      return { status: r.status, ms: performance.now() - de };
    };
    for (let i = 0; ; i++) {
      try {
        if ((await get(porta, "/")).status === 200) break;
      } catch {
        /* ainda subindo */
      }
      if (i > 100) throw new Error(`servidor não subiu: ${servidor.logs()}`);
      await sleep(200);
    }
    await sleep(31_000); // a varredura guardada vence
    writeFileSync(marca, "");
    const [pagina, outro] = await Promise.all([mede("/"), sleep(300).then(() => mede("/api/stream"))]);
    expect(pagina.status).toBe(200);
    expect(outro.status).toBe(200);
    expect(pagina.ms).toBeLessThan((LENTO_S - 1) * 1000);
    expect(outro.ms).toBeLessThan((LENTO_S - 1) * 1000);
    await sleep(1_000);
    expect(existsSync(chamou), "a varredura nova não chamou o git").toBe(true);
  } finally {
    await servidor.stop();
  }
}, 90_000);
