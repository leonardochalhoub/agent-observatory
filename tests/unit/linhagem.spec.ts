// Linhagem (tarefa 350, eval_1): o mapa confere com o esquema que openDb cria; a página só lê o esquema; nenhum código chama modelo; o parecer traz data, autor e esforço médio. Dados inventados: só nomes do esquema.
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";

const RAIZ = join(__dirname, "..", "..");
// import dinâmico com caminho em variável: o tsconfig compila tests/, e um import estático de módulo que ainda não existe derruba o build da base
const RUTA_MAPA = "../../src/server/linhagem";

type Esquema = Record<string, string[]>;
type Relacao = { de: string; coluna: string; para: string; prova: string };
type Mapa = { tabelas: { nome: string; colunas: { nome: string }[] }[]; relacoes: Relacao[]; fontes: unknown[] };
type Modulo = { MAPA: Mapa; confereMapa: (m: Mapa, e: Esquema, raiz: string) => string[] };

const lido = (p: string) => readFileSync(join(RAIZ, p), "utf8");
let db: Db;
let dir: string;
let esquema: Esquema;
let modulo: Modulo;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "linhagem-"));
  db = openDb(join(dir, "obs.db"));
  const tabelas = db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[];
  esquema = Object.fromEntries(tabelas.map(({ name }) => [name, (db.raw.prepare(`PRAGMA table_info(${name})`).all() as { name: string }[]).map((c) => c.name)]));
  modulo = (await import(/* @vite-ignore */ RUTA_MAPA)) as Modulo;
});
afterAll(() => {
  db?.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("LU-1 (A-1, B-2): o mapa é o esquema real", () => {
  test("cada tabela e cada coluna que openDb cria estão no mapa, nem uma a mais nem a menos; mudanca_situacao está lá", () => {
    expect(modulo.MAPA.tabelas.map((t) => t.nome).sort()).toEqual(Object.keys(esquema).sort());
    expect(modulo.MAPA.tabelas.map((t) => t.nome)).toContain("mudanca_situacao");
    for (const t of modulo.MAPA.tabelas) expect(t.colunas.map((c) => c.nome).sort(), t.nome).toEqual([...esquema[t.nome]!].sort());
  });
});

describe("LU-2 (A-4, B-5): o mapa não aponta para o que não existe", () => {
  test("o mapa real não tem problema contra o esquema real", () => {
    expect(modulo.confereMapa(modulo.MAPA, esquema, RAIZ)).toEqual([]);
  });
  test("tabela que falta no mapa é apontada", () => {
    const copia = { ...modulo.MAPA, tabelas: modulo.MAPA.tabelas.filter((t) => t.nome !== "run") };
    expect(modulo.confereMapa(copia, esquema, RAIZ).join("\n")).toMatch(/\brun\b/);
  });
  test("relação para coluna que não existe é apontada", () => {
    const relacao: Relacao = { de: "event", coluna: "coluna_inventada", para: "run", prova: "src/server/db.ts" };
    const copia = { ...modulo.MAPA, relacoes: [...modulo.MAPA.relacoes, relacao] };
    expect(modulo.confereMapa(copia, esquema, RAIZ).join("\n")).toMatch(/coluna_inventada/);
  });
  test("prova que cita arquivo inexistente é apontada", () => {
    const relacao: Relacao = { de: "event", coluna: "run_id", para: "run", prova: "src/server/nao-existe.ts" };
    const copia = { ...modulo.MAPA, relacoes: [...modulo.MAPA.relacoes, relacao] };
    expect(modulo.confereMapa(copia, esquema, RAIZ).join("\n")).toMatch(/nao-existe/);
  });
});

describe("LU-3 (A-5, B-7): a página só lê o esquema", () => {
  const pagina = "src/app/linhagem/page.tsx";
  test("roda no servidor, sempre atual, e abre o banco só para leitura", () => {
    expect(existsSync(join(RAIZ, pagina)), `${pagina} existe`).toBe(true);
    expect(lido(pagina)).toMatch(/export const dynamic = "force-dynamic"/);
    expect(lido(pagina)).toMatch(/openDb\(/);
    expect(lido(pagina)).toMatch(/readOnly:\s*true/);
  });
  test("não escreve e não lê linha de nenhuma tabela", () => {
    const fonte = lido(pagina);
    expect(fonte).not.toMatch(/\b(INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|DROP\s+TABLE|ALTER\s+TABLE|CREATE\s+(TABLE|INDEX|TRIGGER))\b/i);
    for (const nome of Object.keys(esquema)) expect(fonte, nome).not.toMatch(new RegExp(`FROM\\s+${nome}\\b`, "i"));
  });
});

describe("LU-4 (A-6, B-6): nenhuma chamada a modelo; o parecer é texto com data e autor", () => {
  const ARQUIVOS = ["src/server/linhagem.ts", "src/app/linhagem/page.tsx", "src/components/Linhagem.tsx"];
  test("nenhum arquivo da linhagem chama modelo nem processo externo", () => {
    for (const a of ARQUIVOS) expect(lido(a), a).not.toMatch(/@anthropic-ai|api\.anthropic|api\.openai|openai|messages\.create|child_process|execFile|spawn\(/);
  });
  test("o parecer tem data, autor e esforço médio nas três línguas, e a pergunta e a resposta", () => {
    const tabela = JSON.parse(lido("src/i18n/linhagem.json")) as Record<string, string[]>;
    const linha = tabela["26/12/2026 · autor: Claude Sonnet 5.6, esforço médio · versão 1 · revisado por outro WORKER"];
    expect(linha, "linha do autor").toHaveLength(2);
    expect(linha![0]).toContain("esfuerzo medio");
    expect(linha![1]).toContain("medium effort");
    expect(tabela["Há star schema?"], "pergunta").toHaveLength(2);
    expect(tabela["Em parte"], "resposta").toHaveLength(2);
  });
});

describe("LU-5 (B-1): o menu leva à página", () => {
  test("MaisPaginas tem Linhagem por último, no formato que docs.spec lê", () => {
    const menu = lido("src/components/MaisPaginas.tsx");
    expect(menu).toMatch(/nome: "Linhagem", href: "\/linhagem"/);
    expect(menu.indexOf('nome: "Linhagem"')).toBeGreaterThan(menu.indexOf('nome: "Tipos de Tarefas"'));
  });
});
