// Tarefa 354, folha respostas-atravessam-a-troca-aquece (SPEC_354 R-1, R-3, R-4 e R-5; provas A-2 e A-3): a volta de contas antes da troca
// (`OBS_SO_CONTAS=1`) e a leitura do arquivo ao ligar, no servidor de verdade (`npm run build` antes). Dados inventados ("Loja Aurora").
// Nenhum teste mede tempo: espera a saída do processo, com um limite só para não travar a suíte.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";
import { asstRow, config, ingest, REPO, tmp, userRow, walk, writeLines } from "../unit/helpers";
import { env, freePort, launch, startServer } from "./server";

const BUILD_ID = join(REPO, ".next", "BUILD_ID");
if (!existsSync(BUILD_ID)) throw new Error("falta o build: rode `npm run build` antes destes testes");
const BUILD = readFileSync(BUILD_ID, "utf8").trim();
const NEXT = join(REPO, "node_modules", ".bin", "next");
const DASHBOARD = "http://painel/api/dashboard?periodo=semana";
/** O nome e a pasta do arquivo são os do contrato (respostas-arquivo.ts): repetidos aqui para o teste não depender do módulo novo. */
const caminhoDoArquivo = (dbPath: string) => join(dirname(dbPath), "respostas-prontas.json");
const SEMEADA = "semeada-inventada-loja-aurora";
/** Só limite de segurança: se o processo não sair, a suíte não trava. Não é medida. */
const LIMITE_SEGURANCA_MS = 120_000;

/** Sessões inventadas, uma por pedido: o banco tem o que as contas leem. */
function sessao(claude: string, i: number) {
  const s = `sint-${i}`;
  const linhas: any[] = [];
  for (let n = 0; n < 10; n++) {
    const ts = `2026-12-${String(1 + (i % 10)).padStart(2, "0")}T10:${String(n).padStart(2, "0")}:00.000Z`;
    linhas.push(userRow(s, ts, `pedido da Loja Aurora ${n}`, n), asstRow(s, ts, `m${i}_${n}`, "claude-sonnet-5-5", 100 + n, 20 + n));
  }
  writeLines(join(claude, "p0", `${s}.jsonl`), linhas);
}

function cenario() {
  const dir = tmp();
  const cfg = config(dir);
  const claude = join(dir, "claude");
  for (let i = 0; i < 12; i++) sessao(claude, i);
  return { cfg, claude, dbPath: join(dir, "data", "obs.db") };
}

/** Digest do banco e das fontes: se algo muda, o hash muda. O -shm não entra: é o índice do WAL, que leitor pode tocar. */
function fotografia(dbPath: string, claude: string): Record<string, string> {
  const arquivos = [dbPath, ...walk(claude)].filter((p) => existsSync(p));
  return Object.fromEntries(arquivos.map((p) => [p, createHash("sha256").update(readFileSync(p)).digest("hex")]));
}

/** Sobe o servidor com `OBS_SO_CONTAS=1`, espera ele sair e devolve o código e o log. */
async function voltaSoContas(cfg: string, dbPath: string) {
  const port = await freePort();
  const proc = launch(NEXT, ["start", "-H", "127.0.0.1", "-p", String(port)], env(cfg, port, dbPath, { OBS_SO_CONTAS: "1" }));
  const codigo = await new Promise<number | null>((ok) => {
    const limite = setTimeout(() => ok(null), LIMITE_SEGURANCA_MS);
    proc.child.on("exit", (c) => {
      clearTimeout(limite);
      ok(c);
    });
  });
  if (codigo === null) await proc.stop();
  return { codigo, logs: proc.logs() };
}

describe("volta de contas antes da troca (SPEC_354 R-5, A-3)", () => {
  test("RA-1 a volta sai com 0, grava o arquivo ao lado do banco com a versão do build e não muda o banco nem as fontes", async () => {
    const c = cenario();
    const { db } = await ingest(c.cfg, c.dbPath);
    db.raw.close();
    const antes = fotografia(c.dbPath, c.claude);

    const r = await voltaSoContas(c.cfg, c.dbPath);
    expect(r.codigo, r.logs).toBe(0);
    expect(fotografia(c.dbPath, c.claude), "banco e fontes depois da volta").toEqual(antes);

    const caminho = caminhoDoArquivo(c.dbPath);
    expect(existsSync(caminho), "arquivo ao lado do banco").toBe(true);
    expect(existsSync(`${caminho}.novo`), "sem `.novo` sobrando").toBe(false);
    expect(statSync(caminho).mode & 0o777, "modo 600").toBe(0o600);
    const conteudo = JSON.parse(readFileSync(caminho, "utf8"));
    expect(conteudo.versao).toBe(BUILD);
    expect(conteudo.guardadas.length).toBeGreaterThan(0);
    expect(conteudo.guardadas.every((g: any) => g.status === 200 && typeof g.corpo === "string" && typeof g.em === "number")).toBe(true);
    const urls = conteudo.guardadas.map((g: any) => g.url);
    expect(urls).toContain(DASHBOARD);
    expect(urls).toContain("http://painel/api/tokenomics");
    expect(r.logs, "o log não cita o caminho do arquivo").not.toContain(caminho);
  }, 180_000);

  test("RA-2 arquivo de outra versão, velho de 31 min ou estragado: o site sobe, responde 200 fazendo a conta, e nada disso vai para o log", async () => {
    const agora = Date.now();
    const semeada = (em: number) => ({ url: DASHBOARD, status: 200, corpo: `{"semeada":"${SEMEADA}"}`, em });
    const casos: [string, string][] = [
      ["de outra versão", JSON.stringify({ versao: "build-de-outra-versao", guardadas: [semeada(agora - 60_000)] })],
      ["de 31 min", JSON.stringify({ versao: BUILD, guardadas: [semeada(agora - 31 * 60_000)] })],
      ["estragado", "{ isto não é json"],
    ];
    for (const [nome, texto] of casos) {
      const c = cenario();
      const caminho = caminhoDoArquivo(c.dbPath);
      mkdirSync(dirname(caminho), { recursive: true });
      writeFileSync(caminho, texto);
      const srv = await startServer(c.cfg, { dbPath: c.dbPath });
      try {
        const r = await srv.get("/api/dashboard?periodo=semana");
        expect(r.status, nome).toBe(200);
        expect(r.body, nome).not.toContain(SEMEADA);
        expect(srv.logs(), nome).not.toContain(SEMEADA);
        expect(srv.logs(), nome).not.toContain(caminho);
      } finally {
        await srv.stop();
      }
    }
  }, 240_000);

  test("RA-4 arquivo da mesma versão: ao ligar, a aba da hora responde na hora com a resposta do arquivo e com a hora dela", async () => {
    const c = cenario();
    const em = Date.now() - 60_000;
    const agile = "http://painel/api/agile";
    const caminho = caminhoDoArquivo(c.dbPath);
    mkdirSync(dirname(caminho), { recursive: true });
    writeFileSync(caminho, JSON.stringify({ versao: BUILD, guardadas: [{ url: agile, status: 200, corpo: `{"semeada":"${SEMEADA}"}`, em }] }));
    const srv = await startServer(c.cfg, { dbPath: c.dbPath });
    try {
      const r = await srv.get("/api/agile");
      expect(r.status).toBe(200);
      expect(r.body).toContain(SEMEADA);
      expect(r.headers["x-dados-de"]).toBe(new Date(em).toISOString());
    } finally {
      await srv.stop();
    }
  }, 180_000);

  test("RA-3 sem nenhuma conta que saia (banco ilegível), a volta sai com 1, não grava arquivo e não muda nada", async () => {
    const c = cenario();
    mkdirSync(dirname(c.dbPath), { recursive: true });
    writeFileSync(c.dbPath, "isto não é um banco");
    const antes = fotografia(c.dbPath, c.claude);

    const r = await voltaSoContas(c.cfg, c.dbPath);
    expect(r.codigo, r.logs).toBe(1);
    expect(existsSync(caminhoDoArquivo(c.dbPath)), "nenhum arquivo").toBe(false);
    expect(fotografia(c.dbPath, c.claude)).toEqual(antes);
  }, 180_000);
});
