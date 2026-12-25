// F60 horas-da-factory: o total de horas da factory, atualizado a cada versão nova. Dados inventados.
// Tarefa 316 (tempo-so-trabalho): as horas da factory são o trabalho de agente, a mesma conta de `trabalhoDeAgente` (tokenomics.ts), sem as esperas.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { factoryDasExecucoes } from "../../src/server/factories";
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
/** Sinais de uso nos instantes dados: cada um é uma chamada com uso, como as que a ingestão grava (a conta lê o instante). */
function sinais(db: Db, id: number, instantes: string[]) {
  instantes.forEach((ts, k) =>
    db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins)
      VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', 100, 10, 'fake.jsonl', 1, ?, '{}')`).run(`s${id}-${k}`, id, ts, hora(0)),
  );
}

/**
 * O exemplo da conta (dados inventados). "agent-observatory": 17 + 4 + 9 + 4 = 34 min de trabalho; a espera de 38 min entre 10h12 e 10h50 não entra,
 * e a execução 1 dura 2 h no relógio. "loja-aurora": 20 min (10h30 a 10h50), a outra factory.
 */
function exemplo(db: Db) {
  run(db, 1, "agent-observatory", hora(10), hora(12), 0); // 10h–12h no relógio; sinais de 6, 6 e 38 min de intervalo
  sinais(db, 1, [hora(10, 0), hora(10, 6), hora(10, 12), hora(10, 50), hora(10, 55)]); // 12 + 5 = 17 min
  run(db, 2, "loja-aurora", hora(10, 30), hora(11), 0); // filha de quem é da factory: herda
  sinais(db, 2, [hora(11, 0), hora(11, 4)]); // 4 min
  liga(db, 1, 2);
  run(db, 3, "agent-observatory", hora(10), hora(11), 0); // ao mesmo tempo que a 1: conta também
  sinais(db, 3, [hora(13, 0), hora(13, 9)]); // 9 min
  run(db, 4, "agent-observatory", hora(10), hora(15), 0); // sem uso: nada
  run(db, 5, "agent-observatory", null, null, 0); // sem começo nem fim: a conta é só o sinal
  sinais(db, 5, [hora(10, 0), hora(10, 4)]); // 4 min
  run(db, 7, "loja-aurora", hora(10), hora(19), 0); // outra factory
  sinais(db, 7, [hora(10, 0), hora(10, 30), hora(10, 40), hora(10, 50)]); // [10h00] vale 0; 10h30–10h50, de 10 em 10 min, vale 20 min
}

describe("a conta das horas", () => {
  test("H-1 soma o trabalho de agente de cada execução da factory: a espera de mais de 10 min sem sinal não entra, e começo e fim não contam", async () => {
    const db = openDb(join(tmp(), "obs.db"));
    exemplo(db);
    const { horasDaFactory } = await modulo();
    // 17 + 4 + 9 + 4 = 34 min = 0,5666… h → 0,57; loja: 20 min = 0,333… h → 0,33; factory sem execução: 0
    expect(horasDaFactory(db, "agent-observatory", DECLARADAS)).toBe(0.57);
    expect(horasDaFactory(db, "loja", DECLARADAS)).toBe(0.33);
    expect(horasDaFactory(db, "nao-existe", DECLARADAS)).toBe(0);
    db.close();
  });

  test("H-1b o número da factory é o do painel: a mesma conta de trabalhoDeAgente no mesmo corte, arredondada a 2 casas (A-4, R-6)", async () => {
    const db = openDb(join(tmp(), "obs.db"));
    exemplo(db);
    const { horasDaFactory } = await modulo();
    const { trabalhoDeAgente } = await import("../../src/server/tokenomics");
    const painel = trabalhoDeAgente(db, { from: new Date("2026-01-01T00:00:00Z"), to: new Date("2027-01-01T00:00:00Z") }, factoryDasExecucoes(db, DECLARADAS));
    // 2.040.000 ms = 34 min: 2.040.000 / 3.600.000 = 0,5666… → 0,57
    expect(painel["agent-observatory"]).toBe(34 * 60_000);
    expect(horasDaFactory(db, "agent-observatory", DECLARADAS)).toBe(Math.round((painel["agent-observatory"]! / 3_600_000) * 100) / 100);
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
    // sinais de 10 em 10 min, das 10h às 12h: sem espera, 2 h de trabalho
    run(db, 1, comHoras ? "agent-observatory" : "loja-aurora", hora(10), hora(12), 0);
    sinais(db, 1, Array.from({ length: 13 }, (_, k) => hora(10, 10 * k)));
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
