import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Pasta pessoal inventada: o script roda de verdade, sem tocar no HOME de quem testa.
const SCRIPT = resolve(__dirname, "../../factory-toolkit/bin/instala_codex.py");
const SKILLS = ["factory", "factory-licoes", "task-spec", "factory-vigia"];
const INICIO = "<!-- fabrica-codex:inicio -->";
const FIM = "<!-- fabrica-codex:fim -->";

let casa: string;
let codex: string;

function grava(caminho: string, texto: string) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, texto);
}

beforeEach(() => {
  casa = realpathSync(mkdtempSync(join(tmpdir(), "codex-")));
  codex = join(casa, ".codex");
  for (const nome of SKILLS) grava(join(casa, ".claude/skills", nome, "SKILL.md"), nome);
});

afterEach(() => rmSync(casa, { recursive: true, force: true }));

function roda(...args: string[]) {
  const env = { PATH: "/usr/bin:/bin", HOME: casa, CODEX_HOME: codex } as unknown as NodeJS.ProcessEnv;
  const r = spawnSync("python3", ["-I", SCRIPT, ...args], { encoding: "utf8", env });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const copias = () => join(casa, ".local/state/fabrica/codex-copias");
const agents = () => readFileSync(join(codex, "AGENTS.md"), "utf8");

describe("factory-toolkit/bin/instala_codex.py", () => {
  it("liga as quatro skills e grava o bloco no AGENTS.md", () => {
    expect(roda().codigo).toBe(0);
    for (const nome of SKILLS) expect(readlinkSync(join(casa, ".agents/skills", nome))).toBe(join(casa, ".claude/skills", nome));
    expect(agents()).toContain(INICIO);
    expect(agents()).toContain(FIM);
  });

  it("o bloco gravado não traz a expressão pessoal que a varredura da entrega barra", () => {
    expect(roda().codigo).toBe(0);
    expect(agents()).not.toMatch(/\b(?:o|do|ao|pelo) dono\b/i);
  });

  it("troca só o trecho entre os marcadores e copia o arquivo antes", () => {
    const antigo = `meu texto\n\n${INICIO}\nbloco velho\n${FIM}\nrodapé meu\n`;
    grava(join(codex, "AGENTS.md"), antigo);
    expect(roda().codigo).toBe(0);
    expect(agents().startsWith("meu texto\n\n")).toBe(true);
    expect(agents().endsWith(`${FIM}\nrodapé meu\n`)).toBe(true);
    expect(agents()).not.toContain("bloco velho");
    const [hora] = readdirSync(copias());
    expect(readFileSync(join(copias(), hora, "AGENTS.md"), "utf8")).toBe(antigo);
  });

  it("destino de skill ocupado vai para a cópia, sem apagar", () => {
    grava(join(casa, ".agents/skills/factory/meu.txt"), "meu");
    expect(roda().codigo).toBe(0);
    const [hora] = readdirSync(copias());
    expect(readFileSync(join(copias(), hora, "skills/factory/meu.txt"), "utf8")).toBe("meu");
  });

  it("rodar de novo não muda nada", () => {
    roda();
    const antes = agents();
    const r = roda();
    expect(r.saida).toContain("tudo já instalado");
    expect(agents()).toBe(antes);
    expect(existsSync(copias())).toBe(false);
  });

  it("--ensaio não grava nada", () => {
    const r = roda("--ensaio");
    expect(r.codigo).toBe(0);
    expect(r.saida).toContain("faria: ");
    expect(existsSync(codex)).toBe(false);
    expect(existsSync(join(casa, ".agents"))).toBe(false);
  });

  it("skill do Claude ausente: sai 1 sem mudar nada", () => {
    rmSync(join(casa, ".claude/skills/task-spec"), { recursive: true });
    expect(roda().codigo).toBe(1);
    expect(existsSync(codex)).toBe(false);
    expect(existsSync(join(casa, ".agents"))).toBe(false);
  });

  it("marcadores sem par: sai 1 sem mudar nada", () => {
    grava(join(codex, "AGENTS.md"), `${INICIO}\nsem fim\n`);
    expect(roda().codigo).toBe(1);
    expect(agents()).toBe(`${INICIO}\nsem fim\n`);
    expect(existsSync(join(casa, ".agents"))).toBe(false);
  });
});
