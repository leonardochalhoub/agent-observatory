import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Máquina limpa: o preparar de um clone novo, com a pasta pessoal vazia.
// A cópia tem só o que o git versiona (git ls-files). Os scripts do kit rodam de verdade; só claude, orca, gh,
// systemctl e npm são falsos, na frente do PATH. HOME e TMPDIR são pastas novas: nada grava na pasta pessoal de quem roda.
const REPO = resolve(__dirname, "../..");
// Teto de cada processo: o preparar tem de terminar nesse tempo.
const TETO_MS = 60_000;
const SAIDA_MAXIMA = 16 * 1024 * 1024;
const bases: string[] = [];

interface Maquina {
  base: string;
  clone: string;
  casa: string;
  tmp: string;
  fora: string;
  bin: string;
  registro: string;
}

interface Execucao {
  codigo: number | null;
  sinal: string | null;
  saida: string;
  chamadas: string[];
}

/** Programas de fora falsos. Cada chamada vai para o registro. Sem systemd de usuário; o gh só responde ao login. */
function falsos(bin: string, codigoNpm: number): void {
  const corpos: Record<string, string> = {
    claude: "exit 0",
    orca: "exit 0",
    gh: 'case "$1 $2" in\n  "auth status" | "repo list") exit 0 ;;\n  *) exit 1 ;;\nesac',
    systemctl: "exit 1",
    npm: `exit ${codigoNpm}`,
  };
  mkdirSync(bin, { recursive: true });
  for (const [nome, corpo] of Object.entries(corpos)) {
    const caminho = join(bin, nome);
    writeFileSync(caminho, `#!/usr/bin/env bash\necho "${nome} $*" >>"$REGISTRO"\n${corpo}\n`);
    chmodSync(caminho, 0o755);
  }
}

/** Cópia dos arquivos que o git versiona, com os links como links. Com `comDependencias`, traz só o arquivo que o preparar procura para pular o npm ci. */
function copiaDoClone(destino: string, comDependencias: boolean): void {
  const arquivos = execFileSync("git", ["ls-files", "-z"], { cwd: REPO, encoding: "utf8", maxBuffer: SAIDA_MAXIMA })
    .split("\0")
    .filter(Boolean);
  for (const relativo of arquivos) {
    const origem = join(REPO, relativo);
    const alvo = join(destino, relativo);
    mkdirSync(dirname(alvo), { recursive: true });
    if (lstatSync(origem).isSymbolicLink()) {
      symlinkSync(readlinkSync(origem), alvo);
    } else {
      copyFileSync(origem, alvo);
      chmodSync(alvo, statSync(origem).mode & 0o777);
    }
  }
  if (comDependencias) {
    mkdirSync(join(destino, "node_modules"), { recursive: true });
    writeFileSync(join(destino, "node_modules", ".package-lock.json"), "{}\n");
  }
}

/** Máquina limpa nova: cópia do clone, falsos e pastas vazias (pessoal, temporária e de trabalho). */
function maquina(codigoNpm: number, comDependencias: boolean): Maquina {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "maquina-limpa-")));
  bases.push(base);
  const m: Maquina = {
    base,
    clone: join(base, "clone"),
    casa: join(base, "casa"),
    tmp: join(base, "tmp"),
    fora: join(base, "fora"),
    bin: join(base, "bin"),
    registro: join(base, "chamadas.log"),
  };
  for (const pasta of [m.casa, m.tmp, m.fora]) mkdirSync(pasta);
  falsos(m.bin, codigoNpm);
  writeFileSync(m.registro, "");
  copiaDoClone(m.clone, comDependencias);
  return m;
}

/** Ambiente montado do zero: a pasta dos falsos primeiro, depois o PATH de quem roda (node, git, python3, shellcheck, openssl, flock e timeout). HOME e TMPDIR são da máquina nova. */
function ambienteDe(m: Maquina): Record<string, string> {
  return {
    PATH: `${m.bin}:${process.env.PATH ?? "/usr/bin:/bin"}`,
    HOME: m.casa,
    TMPDIR: m.tmp,
    LANG: "C.UTF-8",
    REGISTRO: m.registro,
  };
}

/** Roda um script do kit com o ambiente da máquina, de uma pasta fora do clone. */
function roda(script: string, m: Maquina): Execucao {
  const r = spawnSync("bash", [script], {
    cwd: m.fora,
    encoding: "utf8",
    // O tipo NodeJS.ProcessEnv (do Next) exige NODE_ENV; a máquina limpa não o traz, de propósito.
    env: ambienteDe(m) as unknown as NodeJS.ProcessEnv,
    timeout: TETO_MS,
    maxBuffer: SAIDA_MAXIMA,
  });
  const chamadas = readFileSync(m.registro, "utf8").split("\n").filter(Boolean);
  return { codigo: r.status, sinal: r.signal, saida: `${r.stdout}${r.stderr}`, chamadas };
}

function saidaDe(r: Execucao): string {
  return `${r.sinal ? `sinal ${r.sinal}\n` : ""}${r.saida}`;
}

// Caminhos da pasta pessoal de quem roda que um script poderia gravar. Só o hash entra no teste: nenhum nome aparece.
const CASA_REAL = homedir();
const CAMINHOS_DA_CASA_REAL = [
  ".claude/settings.json",
  ".claude/skills",
  "fabrica",
  ".local/bin/taskspec",
  ".local/bin/cvg",
  ".config/systemd/user",
];

function digest(conteudo: string | Buffer): string {
  return createHash("sha256").update(conteudo).digest("hex");
}

function marca(caminho: string): string {
  if (!existsSync(caminho)) return "ausente";
  const info = lstatSync(caminho);
  if (info.isSymbolicLink()) return `link ${digest(readlinkSync(caminho))}`;
  if (info.isDirectory()) return `pasta ${digest(readdirSync(caminho).sort().join("\n"))}`;
  return `arquivo ${digest(readFileSync(caminho))}`;
}

function retratoDaCasaReal(): Record<string, string> {
  return Object.fromEntries(CAMINHOS_DA_CASA_REAL.map((relativo) => [relativo, marca(join(CASA_REAL, relativo))]));
}

/** Skills que o kit liga em ~/.claude/skills: pastas com SKILL.md que não são link. Em skills/, o atalho-X liga como X. */
function skillsDoKit(clone: string): string[] {
  const kit = join(clone, "factory-toolkit");
  const comSkill = (pasta: string): string[] =>
    readdirSync(pasta).filter((nome) => {
      const caminho = join(pasta, nome);
      return !lstatSync(caminho).isSymbolicLink() && statSync(caminho).isDirectory() && existsSync(join(caminho, "SKILL.md"));
    });
  return [
    ...comSkill(join(kit, "skills")).map((nome) => nome.replace(/^atalho-/, "")),
    ...comSkill(join(kit, "skills", "especialistas")),
    ...comSkill(join(kit, ".agents", "skills")),
  ];
}

afterAll(() => {
  for (const base of bases.splice(0)) rmSync(base, { recursive: true, force: true });
});

describe("factory-toolkit/preparar.sh numa máquina limpa", () => {
  let m: Maquina;
  let instalacao: Execucao;
  let casaRealAntes: Record<string, string>;

  beforeAll(() => {
    m = maquina(0, true);
    // Entrada do teste: a pasta pessoal está vazia, sem ~/fabrica.
    expect(readdirSync(m.casa)).toEqual([]);
    casaRealAntes = retratoDaCasaReal();
    instalacao = roda(join(m.clone, "factory-toolkit", "preparar.sh"), m);
  }, 2 * TETO_MS);

  it("B-1: sai 0, imprime PRONTO e cada skill do kit tem SKILL.md em ~/.claude/skills", () => {
    expect(instalacao.sinal, saidaDe(instalacao)).toBeNull();
    expect(instalacao.codigo, saidaDe(instalacao)).toBe(0);
    expect(instalacao.saida).toContain("PRONTO");
    const skills = skillsDoKit(m.clone);
    expect(skills.length).toBeGreaterThan(0);
    for (const skill of skills) {
      expect(existsSync(join(m.casa, ".claude", "skills", skill, "SKILL.md")), skill).toBe(true);
    }
  });

  it("B-2: com uma skill do kit sem o link, o confere.sh sai diferente de 0 e nomeia a skill", () => {
    const skill = "best-practices";
    expect(skillsDoKit(m.clone)).toContain(skill);
    const link = join(m.casa, ".claude", "skills", skill);
    expect(lstatSync(link).isSymbolicLink(), "o link antes de tirar").toBe(true);
    unlinkSync(link);
    // O confere roda o taskspec demo e leva perto de 5 s: o padrão do vitest (5 s) reprova o teste por tempo, mesmo com as asserções certas.
    const r = roda(join(m.clone, "factory-toolkit", "confere.sh"), m);
    expect(r.sinal, saidaDe(r)).toBeNull();
    expect(r.codigo, saidaDe(r)).not.toBe(0);
    expect(r.saida, saidaDe(r)).toContain(skill);
  }, 2 * TETO_MS);

  it("B-3: nada é gravado fora da pasta temporária e só os falsos são chamados", () => {
    expect(retratoDaCasaReal()).toEqual(casaRealAntes);
    expect(instalacao.chamadas).toContain("gh auth status");
    expect(instalacao.chamadas).toContain("systemctl --user show-environment");
    expect(instalacao.chamadas.some((linha) => linha.startsWith("npm "))).toBe(false);
    for (const linha of instalacao.chamadas) expect(linha).toMatch(/^(claude|orca|gh|systemctl|npm) /);
  });

  it("falha: npm ci que responde erro sai com o código dele, não segue e não grava fora da pasta", () => {
    const f = maquina(7, false);
    const casaRealAntesDaFalha = retratoDaCasaReal();
    const r = roda(join(f.clone, "factory-toolkit", "preparar.sh"), f);
    expect(r.sinal, saidaDe(r)).toBeNull();
    expect(r.codigo, saidaDe(r)).toBe(7);
    expect(r.chamadas).toEqual(["npm ci --no-audit --no-fund"]);
    expect(r.saida).not.toContain("PRONTO");
    expect(existsSync(join(f.casa, "fabrica")), "nenhum kit instalado").toBe(false);
    expect(retratoDaCasaReal()).toEqual(casaRealAntesDaFalha);
  }, 2 * TETO_MS);
});
