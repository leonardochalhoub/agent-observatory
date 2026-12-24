// F60 horas-da-factory: o total de horas da factory, atualizado a cada versão nova. Dados inventados.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { REPO, tmp } from "./helpers";

// importado dentro do teste: sem o arquivo, cada teste diz o que falta e a trava continua rodando
const modulo = () => import("../../src/server/horas");

const REPOS = ["agent-observatory"];
const DECLARADAS = [
  { id: "agent-observatory", nome: "Agent Observatory", resumo: "O painel.", repos: REPOS },
  { id: "loja", nome: "Loja Aurora", resumo: "A loja de exemplo.", repos: ["loja-aurora"] },
];
const YAML = `
- id: agent-observatory
  nome: Agent Observatory
  repos: [agent-observatory]
- id: loja
  nome: Loja Aurora
  repos: [loja-aurora]
`;

const hora = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 20, h, m)).toISOString();
function run(db: Db, id: number, repo: string, ini: string | null, fim: string | null, chamadas = 1) {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, project, cwd, started_at, ended_at) VALUES (?, ?, 'claude-code', 'main', '', ?, ?, ?)")
    .run(id, `r${id}`, `/srv/${repo}`, ini, fim);
  for (let i = 0; i < chamadas; i++)
    db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins)
      VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 100, 10, 'fake.jsonl', 1, ?, '{}')`).run(`m${id}-${i}`, id, ini, hora(0));
}
const liga = (db: Db, de: number, para: number) =>
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'teste')").run(de, para);

describe("a conta das horas", () => {
  test("H-1 soma a duração de cada execução com uso da factory, pela mesma regra da aba Factories", async () => {
    const db = openDb(join(tmp(), "obs.db"));
    run(db, 1, "agent-observatory", hora(10), hora(12), 3); // 2 h, e várias chamadas não somam duas vezes
    run(db, 2, "loja-aurora", hora(10, 30), hora(11)); // filha de quem é da factory: herda, 0,5 h
    liga(db, 1, 2);
    run(db, 3, "agent-observatory", hora(10), hora(11)); // ao mesmo tempo que a 1: conta também, 1 h
    run(db, 4, "agent-observatory", hora(10), hora(15), 0); // sem uso
    run(db, 5, "agent-observatory", hora(10), null); // sem fim
    run(db, 6, "agent-observatory", null, hora(12)); // sem começo
    run(db, 7, "loja-aurora", hora(10), hora(19)); // outra factory
    run(db, 8, "agent-observatory", hora(12), hora(11)); // fim antes do começo não tira horas
    run(db, 9, "agent-observatory", hora(13), hora(13, 20)); // 20 min: 3,8333... h no total
    const { horasDaFactory } = await modulo();
    expect(horasDaFactory(db, "agent-observatory", DECLARADAS)).toBe(3.83);
    expect(horasDaFactory(db, "loja", DECLARADAS)).toBe(9);
    expect(horasDaFactory(db, "nao-existe", DECLARADAS)).toBe(0);
    db.close();
  });
});

const MARCADO = [
  "# Título com 1.234 que não muda",
  "",
  "São <!-- horas -->0<!-- /horas --> horas, versão <!-- versao -->0.0.0<!-- /versao -->, em <!-- data -->ontem<!-- /data -->.\r",
  "fim sem quebra  ",
].join("\n");
const com = (horas: string, data: string) =>
  MARCADO.replace("-->0<!--", `-->${horas}<!--`).replace("-->0.0.0<!--", "-->1.2.3<!--").replace("-->ontem<!--", `-->${data}<!--`);
const VALORES = { horas: 3386.14, versao: "1.2.3", data: "2026-12-23" };

describe("as marcas dos README", () => {
  test("H-2 cada idioma com o seu formato, e o resto do arquivo fica igual", async () => {
    const { trocaMarcas } = await modulo();
    expect(trocaMarcas(MARCADO, VALORES, "pt")).toBe(com("3.386,14", "23/12/2026"));
    expect(trocaMarcas(MARCADO, VALORES, "es")).toBe(com("3.386,14", "23/12/2026"));
    expect(trocaMarcas(MARCADO, VALORES, "en")).toBe(com("3,386.14", "2026-12-23"));
    expect(trocaMarcas(MARCADO, { ...VALORES, horas: 100 }, "pt")).toBe(com("100,00", "23/12/2026"));
    // rodar de novo sobre o que já foi trocado
    expect(trocaMarcas(com("1,00", "01/01/2026"), VALORES, "pt")).toBe(com("3.386,14", "23/12/2026"));
  });

  test("H-3 marca que falta, repetida ou invertida dá erro com o nome dela", async () => {
    const { trocaMarcas } = await modulo();
    for (const nome of ["horas", "versao", "data"]) {
      const erro = new RegExp(`\\b${nome}\\b`);
      expect(() => trocaMarcas(MARCADO.replace(`<!-- ${nome} -->`, ""), VALORES, "pt"), `sem a abertura de ${nome}`).toThrow(erro);
      expect(() => trocaMarcas(MARCADO.replace(`<!-- /${nome} -->`, ""), VALORES, "pt"), `sem o fecho de ${nome}`).toThrow(erro);
      expect(() => trocaMarcas(`${MARCADO}\n<!-- ${nome} -->x<!-- /${nome} -->`, VALORES, "pt"), `${nome} repetida`).toThrow(erro);
      expect(() => trocaMarcas(MARCADO.replace(`<!-- ${nome} -->`, "@@").replace(`<!-- /${nome} -->`, `<!-- ${nome} -->`).replace("@@", `<!-- /${nome} -->`), VALORES, "pt"), `${nome} invertida`).toThrow(erro);
    }
  });
});

const READMES = ["README.md", "README.pt-BR.md", "README.es.md"];
const TSX = join(REPO, "node_modules/.bin/tsx");
const SCRIPT = join(REPO, "scripts/horas.ts");

/** Pasta de mentira com o que o comando lê e grava; o banco tem 2 h da factory, ou nenhuma. */
function pasta({ banco = true, comHoras = true, yaml = YAML } = {}) {
  const dir = tmp();
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "exemplo", version: "1.2.3", type: "module", scripts: { horas: `"${TSX}" "${SCRIPT}"` } }));
  mkdirSync(join(dir, "docs"));
  writeFileSync(join(dir, "docs/horas.json"), "antes\n");
  for (const f of READMES) writeFileSync(join(dir, f), MARCADO);
  writeFileSync(join(dir, "factories.yaml"), yaml);
  if (banco) {
    mkdirSync(join(dir, "data"));
    const db = openDb(join(dir, "data/obs.db"));
    run(db, 1, comHoras ? "agent-observatory" : "loja-aurora", hora(10), hora(12));
    db.close();
  }
  return dir;
}
function ambiente(dir: string, extra: Record<string, string> = {}) {
  const env: NodeJS.ProcessEnv = { ...process.env, OBS_FACTORIES: join(dir, "factories.yaml"), OBS_NOW: "2026-12-24T02:00:00.000Z" };
  delete env.OBS_DB;
  return { ...env, ...extra };
}
const comando = (dir: string, extra?: Record<string, string>) =>
  spawnSync(TSX, [SCRIPT], { cwd: dir, encoding: "utf8", env: ambiente(dir, extra), timeout: 60_000 });
const linhas = (s: string) => s.split("\n").filter((l) => l.trim() && !/ExperimentalWarning|--trace-warnings/.test(l));
function intocados(dir: string) {
  expect(readFileSync(join(dir, "docs/horas.json"), "utf8")).toBe("antes\n");
  for (const f of READMES) if (f !== "README.es.md") expect(readFileSync(join(dir, f), "utf8"), f).toBe(MARCADO);
}
function falha(dir: string, extra?: Record<string, string>) {
  const r = comando(dir, extra);
  expect(r.status, r.stdout + r.stderr).not.toBe(0);
  expect(linhas(r.stderr), r.stderr).toHaveLength(1);
  intocados(dir);
  return r.stderr;
}
const JSON_NOVO = '{\n  "versao": "1.2.3",\n  "horas": 2,\n  "data": "2026-12-23"\n}\n';

describe("o comando", () => {
  test("H-4 grava o horas.json e os três README, com a data de São Paulo, e diz uma linha", () => {
    const dir = pasta();
    const r = comando(dir); // sem OBS_DB: data/obs.db da pasta atual
    expect(r.status, r.stderr).toBe(0);
    expect(linhas(r.stdout), r.stdout).toHaveLength(1);
    expect(r.stdout).toMatch(/2[.,]00/);
    expect(r.stdout).toContain("1.2.3");
    expect(r.stdout).toMatch(/2026-12-23|23\/12\/2026/);
    expect(readFileSync(join(dir, "docs/horas.json"), "utf8")).toBe(JSON_NOVO);
    expect(readFileSync(join(dir, "README.md"), "utf8")).toBe(com("2.00", "2026-12-23"));
    expect(readFileSync(join(dir, "README.pt-BR.md"), "utf8")).toBe(com("2,00", "23/12/2026"));
    expect(readFileSync(join(dir, "README.es.md"), "utf8")).toBe(com("2,00", "23/12/2026"));
  });

  test("H-5 banco que não existe é erro de uma linha que fala em OBS_DB, e nada é criado", () => {
    const dir = pasta({ banco: false });
    expect(falha(dir)).toContain("OBS_DB");
    expect(existsSync(join(dir, "data"))).toBe(false);
    const outro = join(dir, "outro.db");
    expect(falha(dir, { OBS_DB: outro })).toContain("OBS_DB");
    expect(existsSync(outro)).toBe(false);
  });

  test("H-6 soma zero ou factory não declarada é erro, e o total não vira zero", () => {
    falha(pasta({ comHoras: false }));
    falha(pasta({ yaml: "- id: loja\n  nome: Loja Aurora\n  repos: [loja-aurora]\n" }));
  });

  test("H-7 marca que falta no último README não deixa gravar nenhum arquivo", () => {
    const dir = pasta();
    const semData = MARCADO.replace("<!-- data -->", "");
    writeFileSync(join(dir, "README.es.md"), semData);
    expect(falha(dir)).toMatch(/\bdata\b/);
    expect(readFileSync(join(dir, "README.es.md"), "utf8")).toBe(semData);
  });
});

describe("a versão nova", () => {
  function versaoSh(dir: string) {
    mkdirSync(join(dir, "factory"));
    copyFileSync(join(REPO, "factory/versao.sh"), join(dir, "factory/versao.sh"));
    // chamado de outra pasta: o script é que vai à raiz
    return spawnSync("bash", [join(dir, "factory/versao.sh"), "1.2.3"], { cwd: join(dir, "docs"), encoding: "utf8", env: ambiente(dir), timeout: 60_000 });
  }

  test("H-8 factory/versao.sh vai à raiz e atualiza as horas; se falha, sai com erro", () => {
    const dir = pasta();
    const r = versaoSh(dir);
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(join(dir, "docs/horas.json"), "utf8")).toBe(JSON_NOVO);
    const ruim = pasta({ banco: false });
    const f = versaoSh(ruim);
    expect(f.status, f.stdout + f.stderr).not.toBe(0);
    expect(f.stderr).toContain("OBS_DB");
    intocados(ruim);
  });

  test("H-9 o package.json tem o comando e o passo do npm version", () => {
    const { scripts } = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8"));
    expect(scripts.horas).toBe("tsx scripts/horas.ts");
    expect(scripts.version).toBe("npm run horas && git add docs/horas.json README.md README.pt-BR.md README.es.md");
  });

  test("H-10 trava: a versão do package.json é a do docs/horas.json", () => {
    const { version } = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8"));
    const { versao } = JSON.parse(readFileSync(join(REPO, "docs/horas.json"), "utf8"));
    expect(versao, "rode npm run horas").toBe(version);
  });
});
