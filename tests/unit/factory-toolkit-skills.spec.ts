import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const CATALOGO = join(REPO, "factory-toolkit", "config", "skills-por-papel.json");
const temporarios: string[] = [];

afterEach(() => {
  for (const pasta of temporarios.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

type Papel = { papel: string; descricao: string; skills: string[] };
type Skill = { nome: string; descricao: string; origem: string; como: string };
type Bot = { nome: string; proposito: string; papeis: string[] };
type Catalogo = { versao: number; papeis: Papel[]; skills: Skill[]; bots: Bot[] };

const achar = (programa: string) => execFileSync("bash", ["-c", `command -v ${programa}`], { encoding: "utf8" }).trim();
const pythonReal = execFileSync("python3", ["-c", "import sys; print(sys.executable)"], { encoding: "utf8" }).trim();

function escreve(arquivo: string, texto: string) {
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(arquivo, texto);
}

/** Só as linhas do catálogo: node, gh, orca e o resto faltam num clone vazio e não entram na conta aqui. */
const DO_CATALOGO = /^falta: (o catálogo|skill sem papel|o papel |skills do kit)/m;

/**
 * Roda o confere.sh num clone inventado, com PATH só de ferramentas básicas. `catalogo` null tira o arquivo;
 * `kit` são caminhos do kit copiados do repositório real para o clone; `destinoGit` põe um .git na Factory de destino.
 */
function confereCom(catalogo: string | null, kit: string[] = [], destinoGit = false) {
  const base = mkdtempSync(join(tmpdir(), "skills-"));
  temporarios.push(base);
  const clone = join(base, "clone");
  const casa = join(base, "casa");
  const fabrica = join(base, "fabrica");
  const bin = join(base, "bin");
  mkdirSync(join(casa, ".claude", "skills"), { recursive: true });
  mkdirSync(bin);
  if (destinoGit) mkdirSync(join(fabrica, ".git"), { recursive: true });
  escreve(join(clone, "AGENTS.md"), "inventado\n");
  escreve(join(clone, "factory-toolkit", "confere.sh"), readFileSync(join(REPO, "factory-toolkit", "confere.sh"), "utf8"));
  if (catalogo !== null) escreve(join(clone, "factory-toolkit", "config", "skills-por-papel.json"), catalogo);
  for (const caminho of kit) escreve(join(clone, caminho), readFileSync(join(REPO, caminho), "utf8"));
  for (const programa of ["bash", "env", "sha256sum", "sort", "head", "tail", "mktemp", "mkdir", "rm", "dirname"]) {
    symlinkSync(achar(programa), join(bin, programa));
  }
  // O tipo do Next exige NODE_ENV; o confere.sh recebe este env sem ele, de propósito. Se o tipo deixar de exigir, tire o cast.
  const r = spawnSync(join(bin, "bash"), [join(clone, "factory-toolkit", "confere.sh")], {
    cwd: base,
    encoding: "utf8",
    env: { HOME: casa, PATH: bin, FACTORY_DIR: fabrica, FABRICA_PY: pythonReal } as unknown as NodeJS.ProcessEnv,
  });
  return { codigo: r.status, tudo: `${r.stdout}${r.stderr}` };
}

const minimo = (c: Partial<Catalogo>) => JSON.stringify({ versao: 1, papeis: [], skills: [], bots: [], ...c });
const SKILL = (nome: string, extra: Partial<Skill> = {}): Skill => ({
  nome,
  descricao: "Skill inventada.",
  origem: "privada",
  como: "o kit traz só a versão pública; a completa vem do repositório privado da Factory",
  ...extra,
});

describe("factory-toolkit/config/skills-por-papel.json (repositório real)", () => {
  const real: Catalogo = JSON.parse(readFileSync(CATALOGO, "utf8"));
  const kit = real.skills.filter((s) => s.origem === "kit");

  test("B-1 tem papeis, skills e bots com os campos pedidos", () => {
    for (const p of real.papeis) expect(Object.keys(p).sort(), p.papel).toEqual(["descricao", "papel", "skills"]);
    for (const s of real.skills) expect(Object.keys(s).sort(), s.nome).toEqual(["como", "descricao", "nome", "origem"]);
    for (const b of real.bots) expect(Object.keys(b).sort(), b.nome).toEqual(["nome", "papeis", "proposito"]);
  });

  test("B-1 toda skill está em pelo menos um papel", () => {
    const citadas = new Set(real.papeis.flatMap((p) => p.skills));
    expect(real.skills.map((s) => s.nome).filter((n) => !citadas.has(n))).toEqual([]);
  });

  test("B-1 todo papel só cita skill do catálogo", () => {
    const nomes = new Set(real.skills.map((s) => s.nome));
    for (const p of real.papeis) expect(p.skills.filter((n) => !nomes.has(n)), p.papel).toEqual([]);
  });

  test("todo papel tem um bot, e todo bot só cita papel existente", () => {
    const papeis = new Set(real.papeis.map((p) => p.papel));
    const comBot = new Set(real.bots.flatMap((b) => b.papeis));
    expect(real.papeis.map((p) => p.papel).filter((p) => !comBot.has(p))).toEqual([]);
    for (const b of real.bots) expect(b.papeis.filter((p) => !papeis.has(p)), b.nome).toEqual([]);
  });

  test("B-2 cada skill de origem kit tem o caminho em como no repositório", () => {
    expect(kit.length).toBeGreaterThan(0);
    expect(kit.filter((s) => !existsSync(join(REPO, s.como))).map((s) => s.como)).toEqual([]);
  });

  test("colisao: um nome repetido só aparece em origens diferentes", () => {
    const origens = new Map<string, string[]>();
    for (const s of real.skills) origens.set(s.nome, [...(origens.get(s.nome) ?? []), s.origem]);
    for (const [nome, lista] of origens) expect(new Set(lista).size, nome).toBe(lista.length);
  });

  test("B-1 nenhum nome aparece duas vezes em skills", () => {
    const nomes = real.skills.map((s) => s.nome);
    expect(nomes.filter((nome, i) => nomes.indexOf(nome) !== i)).toEqual([]);
  });

  test("B-2 skill-creator tem uma entrada só, de origem anthropic, e o como diz as duas formas", () => {
    const entradas = real.skills.filter((s) => s.nome === "skill-creator");
    expect(entradas.map((s) => s.origem)).toEqual(["anthropic"]);
    expect(entradas[0].como).toContain("claude-plugins-official");
    expect(entradas[0].como).toContain("Codex CLI");
  });

  test("real: o confere aceita este catálogo com o kit no clone e um clone Git como destino", () => {
    const r = confereCom(readFileSync(CATALOGO, "utf8"), kit.map((s) => s.como), true);
    expect(r.tudo).toContain("ok: catálogo de skills por papel");
    expect(r.tudo).not.toMatch(DO_CATALOGO);
  });
});

describe("factory-toolkit/confere.sh com catálogo inventado", () => {
  test("entrada: sem catálogo reprova e diz onde ele deveria estar", () => {
    const r = confereCom(null);
    expect(r.tudo).toMatch(/^falta: o catálogo de skills por papel \(factory-toolkit\/config\/skills-por-papel\.json\) não existe$/m);
    expect(r.codigo).toBe(1);
  });

  test("entrada: catálogo que não é JSON reprova", () => {
    const r = confereCom("{");
    expect(r.tudo).toMatch(/^falta: o catálogo de skills por papel não é um JSON legível$/m);
    expect(r.codigo).toBe(1);
  });

  test("entrada: JSON que não tem a forma pedida reprova", () => {
    const r = confereCom(JSON.stringify({ papeis: 1, skills: [] }));
    expect(r.tudo).toMatch(/^falta: o catálogo de skills por papel não tem a forma esperada/m);
    expect(r.codigo).toBe(1);
  });

  test("falha: skill sem papel reprova e diz qual", () => {
    const r = confereCom(minimo({ papeis: [{ papel: "coordenador", descricao: "Abre.", skills: ["viva"] }], skills: [SKILL("viva"), SKILL("orfa")] }));
    expect(r.tudo).toMatch(/^falta: skill sem papel: orfa$/m);
    expect(r.codigo).toBe(1);
  });

  test("falha: papel que cita skill fora do catálogo reprova e diz qual", () => {
    const r = confereCom(minimo({ papeis: [{ papel: "coordenador", descricao: "Abre.", skills: ["viva", "fantasma"] }], skills: [SKILL("viva")] }));
    expect(r.tudo).toMatch(/^falta: o papel coordenador cita skill fora do catálogo: fantasma$/m);
    expect(r.codigo).toBe(1);
  });

  test("falha: skill do kit sem arquivo no clone reprova e diz qual", () => {
    const r = confereCom(minimo({
      papeis: [{ papel: "worker", descricao: "Executa.", skills: ["kit-x"] }],
      skills: [SKILL("kit-x", { origem: "kit", como: "factory-toolkit/skills/kit-x/SKILL.md" })],
    }));
    expect(r.tudo).toMatch(/^falta: skills do kit sem arquivo no clone: kit-x$/m);
    expect(r.codigo).toBe(1);
  });

  test("colisao: o mesmo nome em duas origens não reprova, e cada origem aparece no aviso", () => {
    const r = confereCom(minimo({
      papeis: [{ papel: "coordenador", descricao: "Abre.", skills: ["dupla"] }],
      skills: [SKILL("dupla", { origem: "terceiro", como: "instale A" }), SKILL("dupla", { origem: "anthropic", como: "instale B" })],
    }));
    expect(r.tudo).not.toMatch(DO_CATALOGO);
    expect(r.tudo).toMatch(/^aviso: sem SKILL\.md em ~\/\.claude\/skills \(instalar com instale A\): dupla$/m);
    expect(r.tudo).toMatch(/^aviso: sem SKILL\.md em ~\/\.claude\/skills \(instalar com instale B\): dupla$/m);
  });

  test("catálogo válido: o item fica ok e nenhuma falta do catálogo", () => {
    const r = confereCom(minimo({ papeis: [{ papel: "coordenador", descricao: "Abre.", skills: ["viva"] }], skills: [SKILL("viva")] }));
    expect(r.tudo).toContain("ok: catálogo de skills por papel");
    expect(r.tudo).not.toMatch(DO_CATALOGO);
  });
});
