// Onboarding (npm run onboarding) e a trava (--confere): roda o script de verdade, em pasta temporária, com dados inventados.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, test } from "vitest";
import { REPO, tmp, walk } from "./helpers";

const TSX = join(REPO, "node_modules", ".bin", "tsx");
const SCRIPT = join(REPO, "scripts", "onboarding.ts");
const ROOT = process.getuid?.() === 0; // root escreve mesmo em pasta sem permissão: o B-6 não se aplica

/** Roda o script numa pasta, com a entrada dada. OBS_DB sai do ambiente, a não ser que venha em `env`. */
function roda(pasta: string, args: string[] = [], opcoes: { entrada?: string; env?: Record<string, string> } = {}) {
  const env: NodeJS.ProcessEnv = { ...process.env, ...opcoes.env };
  if (!opcoes.env?.OBS_DB) delete env.OBS_DB;
  const r = spawnSync(TSX, [SCRIPT, ...args], { cwd: pasta, env, input: opcoes.entrada ?? "", encoding: "utf8", timeout: 60_000 });
  return { status: r.status, saida: `${r.stdout}${r.stderr}` };
}

describe("npm run onboarding", { timeout: 60_000 }, () => {
  test("B-1: com s cria o banco, grava, lê de volta e sai 0, sem sobra", () => {
    const pasta = tmp();
    const r = roda(pasta, [], { entrada: "s\n" });
    expect(r.status, r.saida).toBe(0);
    expect(walk(pasta)).toEqual([join(pasta, "data", "obs.db")]);
    const banco = new DatabaseSync(join(pasta, "data", "obs.db"), { readOnly: true });
    const linha = banco.prepare("SELECT value FROM meta WHERE key = ?").get("onboarding");
    banco.close();
    expect(String(linha?.value)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(r.saida).toContain("Pronto: gravei e li de volta");
  });

  test("confirma com SIM ou Sim, sem diferenciar maiúsculas", () => {
    for (const entrada of ["SIM\n", "Sim\n"]) {
      const pasta = tmp();
      const r = roda(pasta, [], { entrada });
      expect(r.status, r.saida).toBe(0);
    }
  });

  test("B-2: sem s (n, nao, ou entrada que acaba) sai 1, diz que nada foi gravado e não cria arquivo", () => {
    for (const entrada of ["n\n", "nao\n", ""]) {
      const pasta = tmp();
      const r = roda(pasta, [], { entrada });
      expect(r.status, `entrada ${JSON.stringify(entrada)}`).toBe(1);
      expect(r.saida).toContain("Nada foi gravado");
      expect(walk(pasta), r.saida).toEqual([]);
    }
  });

  test("B-3: banco que já existe segue sem pergunta e fica igual byte a byte", () => {
    const pasta = tmp();
    mkdirSync(join(pasta, "data"));
    const banco = join(pasta, "data", "obs.db");
    writeFileSync(banco, "registro inventado");
    const antes = readFileSync(banco);
    for (const args of [[], ["--confere"]]) {
      const r = roda(pasta, args, { entrada: "s\n" });
      expect(r.status, r.saida).toBe(0);
      expect(r.saida).not.toContain("Confirma?");
    }
    expect(readFileSync(banco).equals(antes)).toBe(true);
  });

  test("B-3: OBS_DB apontando para um banco que já existe não muda nada", () => {
    const pasta = tmp();
    const banco = join(pasta, "antigo.db");
    writeFileSync(banco, "registro inventado");
    const antes = readFileSync(banco);
    const r = roda(pasta, [], { entrada: "", env: { OBS_DB: banco } });
    expect(r.status, r.saida).toBe(0);
    expect(readFileSync(banco).equals(antes)).toBe(true);
    expect(walk(pasta)).toEqual([banco]);
  });

  test("B-4: Node sem node:sqlite sai 1, mostra o passo com a versão 22.13 e não cria nada", () => {
    const pasta = tmp();
    const r = roda(pasta, [], { entrada: "s\n", env: { NODE_OPTIONS: "--no-experimental-sqlite" } });
    expect(r.status, r.saida).toBe(1);
    expect(r.saida).toContain("22.13");
    expect(r.saida).toContain("nvm install 22");
    expect(r.saida).toContain("Nada foi instalado nem gravado");
    expect(walk(pasta)).toEqual([]);
  });

  test("B-5: a trava para e diz o comando sem banco; com OBS_DB ou com data/obs.db, deixa seguir", () => {
    const pasta = tmp();
    const parada = roda(pasta, ["--confere"]);
    expect(parada.status, parada.saida).toBe(1);
    expect(parada.saida).toContain("npm run onboarding");
    expect(walk(pasta)).toEqual([]);
    expect(roda(pasta, ["--confere"], { env: { OBS_DB: join(pasta, "outro.db") } }).status).toBe(0);
    mkdirSync(join(pasta, "data"));
    writeFileSync(join(pasta, "data", "obs.db"), "registro inventado");
    expect(roda(pasta, ["--confere"]).status).toBe(0);
  });

  test.skipIf(ROOT)("B-6: pasta sem permissão, com s: sai 1 e não fica banco nem temporário", () => {
    const pasta = tmp();
    const trancada = join(pasta, "trancada");
    mkdirSync(trancada);
    chmodSync(trancada, 0o500);
    try {
      const r = roda(trancada, [], { entrada: "s\n", env: { OBS_DB: join(trancada, "obs.db") } });
      expect(r.status, r.saida).toBe(1);
      expect(walk(trancada)).toEqual([]);
    } finally {
      chmodSync(trancada, 0o700);
    }
  });

  test("OBS_DB manda o banco para o caminho dado, criando as pastas", () => {
    const pasta = tmp();
    const banco = join(pasta, "sub", "meu.db");
    const r = roda(pasta, [], { entrada: "s\n", env: { OBS_DB: banco } });
    expect(r.status, r.saida).toBe(0);
    expect(walk(pasta)).toEqual([banco]);
  });

  test("package.json: npm run onboarding, e a trava antes de ingest, start e dev", () => {
    const scripts = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8")).scripts as Record<string, string>;
    expect(scripts.onboarding).toBe("tsx scripts/onboarding.ts");
    for (const gancho of ["preingest", "prestart", "predev"]) expect(scripts[gancho], gancho).toBe("tsx scripts/onboarding.ts --confere");
  });

  test("o script não importa node:sqlite nem src/server/db no topo", () => {
    expect(readFileSync(SCRIPT, "utf8")).not.toMatch(/^import[^\n]*(node:sqlite|server\/db)/m);
  });
});
