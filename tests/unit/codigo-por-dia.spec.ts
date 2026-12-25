// Folha codigo-por-dia: as linhas prontas por dia e por factory, e a segunda conta do Engenheiro N vezes (R-10, R-11, R-14).
// Dados INVENTADOS: um repositório git criado no próprio teste (datas de commit fixas, identidade inventada, pasta temporária).
// Contas à mão ficam em comentário, com o passo a passo. Nenhum caminho, nome de repositório ou de projeto real aqui.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import config from "../../config/tokenomics.json";
import { contaDoCodigo, diaAnterior, linhasDoPeriodo, pessoasMes, type CodigoCfg, type DiasCodigo } from "../../src/lib/codigo";
import { openDb, type Db } from "../../src/server/db";
import { atualizaCodigo, caminhoDoCodigo, classificaArquivo, codigoDaResposta, linhasDeCodigo } from "../../src/server/codigo";
import { montaContas } from "../../src/server/tokenomics";
import { tmp } from "./helpers";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const RAMO = "ramo-inventado";
const ID = { GIT_AUTHOR_NAME: "Equipe Inventada", GIT_AUTHOR_EMAIL: "equipe@exemplo.invalido", GIT_COMMITTER_NAME: "Equipe Inventada", GIT_COMMITTER_EMAIL: "equipe@exemplo.invalido" };

function git(pasta: string, args: string[], quando?: string): void {
  const datas = quando ? { GIT_AUTHOR_DATE: quando, GIT_COMMITTER_DATE: quando } : {};
  execFileSync("git", ["-C", pasta, "-c", "commit.gpgsign=false", ...args], { env: { ...process.env, ...ID, ...datas }, stdio: "ignore" });
}

/** Um commit com os arquivos dados (texto, ou `null` para apagar), na data de São Paulo dada. */
function commit(pasta: string, quando: string, arquivos: Record<string, string | null>): void {
  for (const [nome, texto] of Object.entries(arquivos)) {
    const alvo = join(pasta, nome);
    if (texto === null) rmSync(alvo, { force: true });
    else {
      mkdirSync(dirname(alvo), { recursive: true });
      writeFileSync(alvo, texto);
    }
  }
  git(pasta, ["add", "-A"]);
  git(pasta, ["commit", "-q", "-m", "inventado"], quando);
}

// Cenário de teste, na ordem dos commits (datas de São Paulo, -03:00):
//   11/12 18:00  src/um.ts: 2 linhas de código (o cabeçalho, a linha vazia e o bloco de comentário não contam)
//   12/12 09:00  src/dois.ts: 3 de código; tests/dois.spec.ts: 2 de teste
//   13/12 23:59  src/um.ts ganha 1 de código (o 23:59 é do dia 13)
//   14/12 00:01  docs (fora: .md), src/gerado.d.ts (fora: .d.ts), src/dados.sql: 2 de código (sobram só as linhas de dado)
//   14/12 12:00  tests/dois.spec.ts some: o teste cai a 0
// Fim de cada dia (código, teste): 11/12 [2, 0]; 12/12 [5, 2]; 13/12 [6, 2]; 14/12 [8, 0]; hoje, 15/12 às 10h, [8, 0].
let db: Db;
let repo: string;
let registro: string;
const ANTES = { desempenho: process.env.FABRICA_DESEMPENHO_DIR, factories: process.env.OBS_FACTORIES };

beforeAll(() => {
  repo = tmp();
  git(repo, ["init", "-q", "-b", RAMO]);
  commit(repo, "2026-12-11T18:00:00-03:00", { "src/um.ts": "// cabeçalho inventado\nconst a = 1;\n\n/* bloco\n   de comentário */\nexport const b = 2;\n" });
  commit(repo, "2026-12-12T09:00:00-03:00", { "src/dois.ts": "export const c = 3;\nexport const d = 4;\nexport const e = 5;\n", "tests/dois.spec.ts": 'test("x", () => {\n});\n' });
  commit(repo, "2026-12-13T23:59:00-03:00", { "src/um.ts": "// cabeçalho inventado\nconst a = 1;\n\n/* bloco\n   de comentário */\nexport const b = 2;\nexport const f = 6;\n" });
  commit(repo, "2026-12-14T00:01:00-03:00", {
    "docs/leia.md": "# leia-me\n",
    "src/gerado.d.ts": "export const g = 7;\n",
    "src/dados.sql": "-- comentário\nINSERT INTO x VALUES (1);\n(1, 'a'),\nCREATE TABLE t (a INT);\nCOMMENT ON TABLE t IS 'x';\n",
  });
  commit(repo, "2026-12-14T12:00:00-03:00", { "tests/dois.spec.ts": null });
  // a segunda factory aponta para uma pasta que não é repositório: some da resposta, sem erro
  const semGit = tmp();
  registro = join(tmp(), "codigo.json");
  writeFileSync(registro, JSON.stringify({ "fabrica-a": { pasta: repo, ramo: RAMO }, "fabrica-b": { pasta: semGit, ramo: RAMO } }));
  db = openDb(join(tmp(), "obs.db"));
  process.env.FABRICA_DESEMPENHO_DIR = tmp();
  process.env.OBS_FACTORIES = join(tmp(), "sem-factories.yaml");
});

afterAll(() => {
  db.close();
  for (const [chave, valor] of [["FABRICA_DESEMPENHO_DIR", ANTES.desempenho], ["OBS_FACTORIES", ANTES.factories]] as const) {
    if (valor === undefined) delete process.env[chave];
    else process.env[chave] = valor;
  }
});

describe("B-1: a contagem por dia", () => {
  test("CD-1 (B-1): código, teste e o que fica fora, pelo caminho do arquivo", () => {
    for (const c of ["src/a.ts", "src/a.tsx", "src/a.js", "lib/a.mjs", "lib/a.cjs", "tool/a.py", "db/a.sql", "src/a.css", "bin/a.sh", "src/a.jsx"])
      expect(classificaArquivo(c), c).toBe("codigo");
    for (const t of ["tests/unit/a.ts", "src/a.spec.ts", "src/a.test.tsx", "e2e/a.ts", "fixtures/a.ts", "evals/a.py"])
      expect(classificaArquivo(t), t).toBe("teste");
    for (const f of ["README.md", "config/a.json", "cvg/tasks/a.ts", "factory/a.py", "data/a.sql", "public/a.js", "node_modules/x/a.js", "dist/a.js", "src/a.min.js", "package-lock.json", "src/types/database.types.ts", "src/a.d.ts", "src/generated/a.ts", "supabase/types/a.ts"])
      expect(classificaArquivo(f), f).toBeNull();
  });

  test("CD-2 (B-1, R-10): linha vazia, comentário e linha de dado de SQL não contam", () => {
    expect(linhasDeCodigo("a.ts", "// x\n\n/* bloco\nmais\n*/\nconst a = 1;\n/* uma linha */\nconst b = 2;\n")).toBe(2);
    expect(linhasDeCodigo("a.py", "# c\nx = 1\n\n")).toBe(1);
    expect(linhasDeCodigo("a.sh", "#!/bin/sh\necho oi\n")).toBe(1);
    expect(linhasDeCodigo("a.css", "/* a */\nbody { x: 1 }\n")).toBe(1);
    // "-- c" e "COMMENT ON" saem; "(1, 'a')," é linha de dado; INSERT e CREATE contam
    expect(linhasDeCodigo("a.sql", "-- c\nINSERT INTO x VALUES (1);\n(1, 'a'),\nCREATE TABLE t (a INT);\nCOMMENT ON TABLE t IS 'x';\n")).toBe(2);
  });

  test("CD-3 (B-1): o fim de cada dia de São Paulo, por factory, com o teste à parte; a pasta sem git não entra e não quebra", () => {
    expect(atualizaCodigo(db, new Date("2026-12-15T10:00:00-03:00"), "2026-12-12", registro)).toEqual({ status: "lido", contados: 5 });
    expect(codigoDaResposta(db, "2026-12-12", "2026-12-15")).toEqual({
      "fabrica-a": { "2026-12-11": [2, 0], "2026-12-12": [5, 2], "2026-12-13": [6, 2], "2026-12-14": [8, 0], "2026-12-15": [8, 0] },
    });
  });

  test("CD-4 (B-1): dia fechado conta uma vez só; o de hoje se atualiza no máximo de hora em hora", () => {
    // um commit datado de 13/12 chega depois: o dia 13 já está fechado e não é recontado
    commit(repo, "2026-12-13T12:00:00-03:00", { "src/tarde.ts": "export const h = 8;\n" });
    expect(atualizaCodigo(db, new Date("2026-12-15T10:30:00-03:00"), "2026-12-12", registro)).toEqual({ status: "lido", contados: 0 });
    // 10:20 de 15/12 entra; às 11:01, mais de uma hora depois da conta de hoje, o de hoje é refeito
    commit(repo, "2026-12-15T10:20:00-03:00", { "src/hoje.ts": "export const i = 9;\n" });
    expect(atualizaCodigo(db, new Date("2026-12-15T11:01:00-03:00"), "2026-12-12", registro)).toEqual({ status: "lido", contados: 1 });
    const r = codigoDaResposta(db, "2026-12-12", "2026-12-15")!;
    expect(r["fabrica-a"]!["2026-12-13"]).toEqual([6, 2]);
    expect(r["fabrica-a"]!["2026-12-15"]).toEqual([10, 0]);
  });

  test("CD-5 (B-1): o dia que fecha é contado uma vez, no fim dele, com o que entrou depois das 10h", () => {
    commit(repo, "2026-12-15T23:50:00-03:00", { "src/fim.ts": "export const j = 10;\n" });
    // 15/12 fecha agora (fim = 00h de 16/12) e 16/12 entra como hoje: duas contas
    expect(atualizaCodigo(db, new Date("2026-12-16T01:00:00-03:00"), "2026-12-12", registro)).toEqual({ status: "lido", contados: 2 });
    const r = codigoDaResposta(db, "2026-12-12", "2026-12-16")!;
    expect(r["fabrica-a"]!["2026-12-15"]).toEqual([11, 0]);
    expect(r["fabrica-a"]!["2026-12-16"]).toEqual([11, 0]);
    // uma hora depois, nada a contar
    expect(atualizaCodigo(db, new Date("2026-12-16T02:00:00-03:00"), "2026-12-12", registro)).toEqual({ status: "lido", contados: 0 });
  });

  test("CD-6 (B-1): sem codigo.json, ou com um ilegível, nada vai para a meta e a resposta é null, sem erro", () => {
    const ausente = join(tmp(), "nao-existe.json");
    expect(atualizaCodigo(db, new Date("2026-12-16T03:00:00-03:00"), "2026-12-12", ausente)).toEqual({ status: "sem-registro", contados: 0 });
    expect(codigoDaResposta(db, "2026-12-12", "2026-12-16")).toBeNull();
    const ruim = join(tmp(), "codigo.json");
    writeFileSync(ruim, "{ isto não é json");
    expect(atualizaCodigo(db, new Date("2026-12-16T03:00:00-03:00"), "2026-12-12", ruim)).toEqual({ status: "sem-registro", contados: 0 });
    expect(codigoDaResposta(db, "2026-12-12", "2026-12-16")).toBeNull();
  });

  test("CD-7 (B-1): a resposta de /api/tokenomics traz codigo: null enquanto não há contagem", () => {
    expect(montaContas(db, new Date("2026-12-16T12:00:00-03:00")).codigo).toBeNull();
  });

  test("CD-8 (B-1): o registro fica em tokenomics/codigo.json, na pasta de FABRICA_DESEMPENHO_DIR", () => {
    const pasta = tmp();
    process.env.FABRICA_DESEMPENHO_DIR = pasta;
    expect(caminhoDoCodigo()).toBe(join(pasta, "tokenomics", "codigo.json"));
  });
});

// Os fins de dia de uma factory, como a resposta da API os traz (sem o dia de hoje recontado).
const DIAS: DiasCodigo = {
  "fabrica-a": { "2026-12-11": [2, 0], "2026-12-12": [5, 2], "2026-12-13": [6, 2], "2026-12-14": [8, 0], "2026-12-15": [8, 0] },
};

describe("B-2: a conta de linhas, de pessoas-mês e do N", () => {
  test("CD-9 (B-2): linhas do período = fim menos começo, por factory, nunca abaixo de zero; sem o começo, sem dado", () => {
    expect(diaAnterior("2026-12-12")).toBe("2026-12-11");
    expect(diaAnterior("2026-03-01")).toBe("2026-02-28");
    expect(diaAnterior("2026-01-01")).toBe("2025-12-31");
    // começo: fim de 11/12 [2, 0]; fim: fim de 13/12 [6, 2]
    expect(linhasDoPeriodo(DIAS, "2026-12-12", "2026-12-13", null)).toEqual({ codigo: 4, teste: 2 });
    // começo: fim de 12/12 [5, 2]; fim: fim de 14/12 [8, 0]: o teste caiu de 2 para 0 e não vira −2
    expect(linhasDoPeriodo(DIAS, "2026-12-13", "2026-12-14", null)).toEqual({ codigo: 3, teste: 0 });
    // o fim de 19/12 não existe: sem dado, nunca zero
    expect(linhasDoPeriodo(DIAS, "2026-12-20", "2026-12-21", null)).toBeNull();
    // factory que não está no registro: sem dado
    expect(linhasDoPeriodo(DIAS, "2026-12-12", "2026-12-13", "fabrica-x")).toBeNull();
  });

  // Config de teste, igual à do config/tokenomics.json (o teste de CD-12 confere a igualdade).
  const CFG: CodigoCfg = {
    pessoasMes: 2.45,
    fator: 0.7,
    cenarios: { baixo: { B: 1.01, E: 0.443 }, provavel: { B: 1.153, E: 0.443 }, alto: { B: 1.153, E: 1 } },
    fonte: { titulo: "fonte inventada", url: "https://exemplo.invalido/modelo.pdf" },
  };

  test("CD-10 (B-2): pessoas-mês = 2,45 × E × (0,7 × k)^B, com k em mil linhas; à mão, com 10 mil linhas", () => {
    // provável: 2,45 × 0,443 × (0,7 × 10)^1,153 = 1,08535 × 7^1,153 = 1,08535 × 9,427533 = 10,232172
    expect(pessoasMes(10000, CFG, "provavel")).toBeCloseTo(10.232172, 5);
    // baixo: 1,08535 × 7^1,01 = 1,08535 × 7,137548 = 7,746737
    expect(pessoasMes(10000, CFG, "baixo")).toBeCloseTo(7.746737, 5);
    // alto (E = 1): 2,45 × 9,427533 = 23,097456
    expect(pessoasMes(10000, CFG, "alto")).toBeCloseTo(23.097455, 5);
    expect(pessoasMes(0, CFG, "provavel")).toBe(0);
  });

  test("CD-11 (B-2): as factories somam pessoas-mês; N = horas da equipe de código ÷ suas horas, cruzadas como a conta principal", () => {
    const DOIS: DiasCodigo = {
      "fabrica-a": { "2026-12-11": [0, 0], "2026-12-24": [10000, 4000] },
      "fabrica-b": { "2026-12-11": [0, 0], "2026-12-24": [3000, 1000] },
    };
    // suas horas (inventadas): baixo 40, provável 50, alto 60; 21 dias × 6,5 h = 136,5 h por pessoa-mês
    // provável: (10,232172 + 2,553222) × 136,5 = 1.745,206 h; ÷ 50 = 34,904
    // baixo: H baixo ÷ suas horas altas (60) = 22,848; alto: H alto ÷ suas horas baixas (40) = 98,488
    const filtro = { de: "2026-12-12", ate: "2026-12-24", f: null, dono: [40, 50, 60], horasPorMes: 136.5 };
    const todas = contaDoCodigo(DOIS, CFG, filtro)!;
    expect(todas.linhas).toEqual({ codigo: 13000, teste: 5000 });
    expect(todas.soDeUma).toBe(false);
    expect(todas.N![0]).toBeCloseTo(22.847702, 4);
    expect(todas.N![1]).toBeCloseTo(34.904128, 4);
    expect(todas.N![2]).toBeCloseTo(98.487946, 4);
    // com uma factory: as linhas são só dela, e o N é o de todas (R-11)
    const so = contaDoCodigo(DOIS, CFG, { ...filtro, f: "fabrica-a" })!;
    expect(so.linhas).toEqual({ codigo: 10000, teste: 4000 });
    expect(so.soDeUma).toBe(true);
    expect(so.N![1]).toBeCloseTo(34.904128, 4);
  });

  test("CD-12 (B-2): sem registro, sem o fim de alguma factory ou com uma faixa de horas zero, a conta não dá número", () => {
    const DOIS: DiasCodigo = {
      "fabrica-a": { "2026-12-11": [0, 0], "2026-12-24": [10000, 4000] },
      "fabrica-b": { "2026-12-11": [0, 0], "2026-12-24": [3000, 1000] },
    };
    const filtro = { de: "2026-12-12", ate: "2026-12-24", f: null, dono: [40, 50, 60], horasPorMes: 136.5 };
    expect(contaDoCodigo(null, CFG, filtro)).toBeNull();
    expect(contaDoCodigo(DOIS, CFG, { ...filtro, dono: [40, 0, 60] })!.N).toBeNull();
    expect(contaDoCodigo(DOIS, CFG, { ...filtro, dono: [40, null, 60] })!.N).toBeNull();
    // a factory "fabrica-c" não tem o fim do dia de ate: sem o total, sem N, e sem linhas de todas
    const falta: DiasCodigo = { ...DOIS, "fabrica-c": { "2026-12-11": [0, 0] } };
    expect(contaDoCodigo(falta, CFG, filtro)!.N).toBeNull();
    expect(contaDoCodigo(falta, CFG, filtro)!.linhas).toBeNull();
    // com a factory escolhida, as linhas dela saem; o N de todas continua sem dado
    const soA = contaDoCodigo(falta, CFG, { ...filtro, f: "fabrica-a" })!;
    expect(soA.linhas).toEqual({ codigo: 10000, teste: 4000 });
    expect(soA.N).toBeNull();
  });

  test("CD-13 (B-2): a configuração traz os números da conta e a fonte (R-10)", () => {
    expect(config.codigo.pessoasMes).toBe(2.45);
    expect(config.codigo.fator).toBe(0.7);
    expect(config.codigo.cenarios).toEqual({ baixo: { B: 1.01, E: 0.443 }, provavel: { B: 1.153, E: 0.443 }, alto: { B: 1.153, E: 1 } });
    expect(config.codigo.fonte.titulo).toContain("COCOMO II");
    expect(config.codigo.fonte.url).toMatch(/^https:\/\//);
  });
});

describe("B-4: nada seu no código publicado (R-14)", () => {
  test("CD-14 (B-4, R-14): o código e a configuração não trazem caminho pessoal nem nome de repositório", () => {
    for (const arquivo of ["src/server/codigo.ts", "src/lib/codigo.ts", "config/tokenomics.json"])
      expect(readFileSync(join(RAIZ, arquivo), "utf8"), arquivo).not.toMatch(/\/home\/|\/Users\/|\.local\/|\.orca\/|workspaces\//);
  });
});
