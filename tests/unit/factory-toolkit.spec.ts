import { execFileSync } from "node:child_process";
import { lstatSync, mkdtempSync, mkdirSync, readFileSync, rmSync, rmdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
const toolkit = join(REPO, "scripts", "factory-toolkit.mjs");
const temporaries: string[] = [];

function temporaryDirectory() {
  const path = mkdtempSync(join(tmpdir(), "factory-toolkit-"));
  temporaries.push(path);
  return path;
}

afterEach(() => {
  for (const path of temporaries.splice(0)) rmSync(path, { recursive: true, force: true });
});

function fonteSintetica(root: string) {
  const source = join(root, "fonte");
  mkdirSync(join(source, "agentes"), { recursive: true });
  mkdirSync(join(source, "nucleo", "auth"), { recursive: true });
  writeFileSync(join(source, "README.md"), "publicado\n");
  writeFileSync(join(source, "nucleo", "run.mjs"), "export const versao = 1;\n");
  writeFileSync(join(source, "nucleo", "auth", "a.txt"), "protegido\n");
  writeFileSync(join(source, "agentes", "privado.txt"), "exclusao protegida\n");
  git(source, "init", "-q");
  git(source, "-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "add", "-A");
  git(source, "-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "commit", "-qm", "publicacao sintetica");
  git(source, "tag", "v2.9.2");
  return source;
}

function run(args: string[]) {
  return execFileSync(process.execPath, [toolkit, ...args], { cwd: REPO, encoding: "utf8", stdio: "pipe" });
}

function gitDestination(root: string) {
  mkdirSync(root, { recursive: true });
  git(root, "init", "-q");
  git(root, "-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "commit", "--allow-empty", "-qm", "destino inicial");
}

function manifestoFixture(root: string, source: string, overrides: Record<string, unknown> = {}) {
  const path = join(root, "manifesto.json");
  const data = { versao: 1, commit: git(source, "rev-parse", "HEAD"), contagem_snapshot: 4,
    inclusoes: [{ padrao: "**", motivo: "arquivos publicados" }],
    exclusoes: [
      { padrao: "nucleo/auth/", motivo: "protegido pelo gate" },
      { padrao: "agentes/privado.txt", motivo: "protegido pelo gate" },
    ], ...overrides };
  writeFileSync(path, JSON.stringify(data));
  return path;
}

describe("factory-toolkit", () => {
  test("A-2 copy usa a tag publicada, não o worktree divergente, e protege caminhos cobertos pelo gate", () => {
    const temp = temporaryDirectory();
    const source = fonteSintetica(temp);
    const destRoot = join(temp, "destino");
    const destino = join(destRoot, "factory-toolkit");
    gitDestination(destRoot);
    const manifest = manifestoFixture(temp, source);

    // Diverge no próprio worktree após marcar a tag: copy deve materializar o commit da tag.
    writeFileSync(join(source, "README.md"), "worktree divergente\n");
    writeFileSync(join(source, "intruso"), "nao deve ser copiado\n");
    const out = run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", destino, "--manifest", manifest]);
    expect(out).toMatch(/v2\.9\.2/);
    expect(readFileSync(join(destino, "README.md"), "utf8")).toBe("publicado\n");
    expect(readFileSync(join(destino, "nucleo", "run.mjs"), "utf8")).toBe("export const versao = 1;\n");
    expect(() => readFileSync(join(destino, "nucleo", "auth", "a.txt"), "utf8")).toThrow();
    expect(() => readFileSync(join(destino, "agentes", "privado.txt"), "utf8")).toThrow();
    expect(() => readFileSync(join(destino, "intruso"), "utf8")).toThrow();
    expect(git(destRoot, "status", "--short")).toBe("");
  });

  test("A-3 verify passa intacto e cada tentativa contém somente a diferença nomeada", () => {
    const temp = temporaryDirectory();
    const source = fonteSintetica(temp);
    const destRoot = join(temp, "proposta");
    const destino = join(destRoot, "factory-toolkit");
    gitDestination(destRoot);
    const manifest = manifestoFixture(temp, source);
    run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", destino, "--manifest", manifest]);
    const verify = () => run(["verify", "--source", source, "--tag", "v2.9.2", "--dest", destino, "--manifest", manifest]);

    expect(verify()).toBeTruthy();
    writeFileSync(join(destino, "extra.txt"), "extra\n");
    expect(() => verify()).toThrow();
    rmSync(join(destino, "extra.txt"));

    rmSync(join(destino, "README.md"));
    expect(() => verify()).toThrow();
    writeFileSync(join(destino, "README.md"), "publicado\n");

    writeFileSync(join(destino, "nucleo", "run.mjs"), "export const versao = 2;\n");
    expect(() => verify()).toThrow();
  });

  test("A-4 configuração TypeScript efetiva isola a Factory com exclude explícito", () => {
    const configPath = join(REPO, "tsconfig.json");
    const read = ts.readConfigFile(configPath, ts.sys.readFile);
    expect(read.error).toBeUndefined();
    const config = read.config as { exclude?: string[] };
    const parsed = ts.parseJsonConfigFileContent(
      { ...config, exclude: [...(config.exclude ?? []), "scripts/factory-toolkit.mjs"] },
      ts.sys,
      REPO,
      undefined,
      configPath,
    );
    expect(parsed.errors).toEqual([]);
    const effectiveFiles = parsed.fileNames.map((file) => relative(REPO, file).split(sep).join("/"));
    expect(effectiveFiles).toContain("tests/unit/factory-toolkit.spec.ts");
    expect(effectiveFiles).not.toContain("scripts/factory-toolkit.mjs");
  });

  test("A-2 roteiro fechado justifica inclusões e exclusões por padrão e rejeita divergências", () => {
    const temp = temporaryDirectory();
    const source = fonteSintetica(temp);
    const destRoot = join(temp, "proposta");
    const destino = join(destRoot, "factory-toolkit");
    gitDestination(destRoot);
    const base = JSON.parse(readFileSync(manifestoFixture(temp, source), "utf8"));
    // Manifesto fechado: versao, commit, contagem_snapshot, inclusoes e exclusoes; cada regra tem padrao e motivo não vazio.
    const manifest = join(temp, "manifesto.json");
    const tentativa = (m: unknown, name: string) => { const root = join(temp, name); gitDestination(root); const target = join(root, "factory-toolkit"); const path = join(temp, `${name}.json`); writeFileSync(path, JSON.stringify(m)); return () => run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", target, "--manifest", path]); };
    expect(tentativa(base, "valido")()).toMatch(/incluido|roteiro/);
    const mutacoes = [
      { ...base, inclusoes: [{ padrao: "missing/", motivo: "sem correspondência" }] },
      { ...base, contagem_snapshot: base.contagem_snapshot + 1 },
      { ...base, commit: "0".repeat(40) },
      { ...base, exclusoes: [{ padrao: "nucleo/auth/", motivo: "" }] },
    ];
    for (const [i, manifesto] of mutacoes.entries()) expect(tentativa(manifesto, `mutacao-${i}`)).toThrow();
  });

  test("A-3 copy recusa --no-verify, link simbólico e destino fora de factory-toolkit/", () => {
    const temp = temporaryDirectory();
    const source = fonteSintetica(temp);
    const destRoot = join(temp, "destino");
    gitDestination(destRoot);
    const destino = join(destRoot, "factory-toolkit");
    const manifest = manifestoFixture(temp, source);
    const hook = join(destRoot, ".git", "hooks", "pre-commit");
    const marker = join(temp, "hook-ran");
    writeFileSync(hook, `#!/bin/sh\nprintf ran > '${marker}'\nexit 1\n`, { mode: 0o755 });
    const antes = git(destRoot, "rev-parse", "HEAD");
    expect(() => run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", destino, "--manifest", manifest])).toThrow();
    expect(readFileSync(marker, "utf8")).toBe("ran");
    expect(git(destRoot, "rev-parse", "HEAD")).toBe(antes);
    const hooklessRoot = join(temp, "hookless"); gitDestination(hooklessRoot);
    run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", join(hooklessRoot, "factory-toolkit"), "--manifest", manifest]);
    expect(git(hooklessRoot, "rev-list", "--count", "HEAD")).toBe("2");
    expect(git(hooklessRoot, "log", "-1", "--format=%s")).toMatch(/factory-toolkit: cópia de v2\.9\.2/i);
    expect(() => run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", join(destRoot, "fora", "arquivo"), "--manifest", manifest])).toThrow(/destino|factory-toolkit/i);
    const symlinkRoot = join(temp, "symlink-destination"); gitDestination(symlinkRoot);
    const symlinkDest = join(symlinkRoot, "factory-toolkit");
    symlinkSync(join(temp, "alvo"), symlinkDest);
    expect(lstatSync(symlinkDest).isSymbolicLink()).toBe(true);
    expect(() => run(["copy", "--source", source, "--tag", "v2.9.2", "--dest", symlinkDest, "--manifest", manifest])).toThrow(/destino|symlink|simb[oó]lico/i);
  });

  test("A-4 tsconfig e Vitest reais excluem .ts/.tsx e testes da raiz factory-toolkit", () => {
    const factory = join(REPO, "factory-toolkit");
    const existed = lstatSync(factory, { throwIfNoEntry: false })?.isDirectory() ?? false;
    mkdirSync(factory, { recursive: true });
    const fixture = mkdtempSync(join(factory, "probe-"));
    const probes = ["probe.ts", "probe.tsx", "probe.test.ts", "probe.test.tsx"].map((name) => join(fixture, name));
    writeFileSync(probes[0], "export const probe = 1;\n");
    writeFileSync(probes[1], "export const Probe = () => <div />;\n");
    writeFileSync(probes[2], "import { test, expect } from 'vitest'; test('fixture', () => expect(true).toBe(true));\n");
    writeFileSync(probes[3], "import { test, expect } from 'vitest'; test('fixture', () => expect(true).toBe(true));\n");
    temporaries.push(fixture);
    const configPath = join(REPO, "tsconfig.json");
    const read = ts.readConfigFile(configPath, ts.sys.readFile);
    const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, REPO, undefined, configPath);
    const files = parsed.fileNames.map((file) => file.split(sep).join("/"));
    expect(files).not.toContain(probes[0]);
    expect(files).not.toContain(probes[1]);
    const result = execFileSync(process.execPath, [join(REPO, "node_modules", "vitest", "vitest.mjs"), "list", "--config", join(REPO, "vitest.config.ts"), fixture], { cwd: REPO, encoding: "utf8", stdio: "pipe" });
    expect(result).not.toContain("probe.test");
    rmSync(fixture, { recursive: true, force: true });
    if (!existed) rmdirSync(factory);
  });
});
