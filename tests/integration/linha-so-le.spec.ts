// linha-so-le: a linha das contas pesadas só lê o banco, e uma gravação em curso não a derruba.
// O servidor é o de verdade (`npm run build` antes), porque é nele que essa linha existe. Dados 100% fictícios.
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer } from "./server";

const FALHOU = "linha das contas pesadas falhou";
/** uma de cada linha à parte: a das respostas prontas e a da aba Desempenho */
const PESADAS = ["/api/finops?period=mes", "/api/desempenho?periodo=mes"];
const SESSOES = 3;

let server: Awaited<ReturnType<typeof startServer>>;
let claude: string;

function sessao(i: number) {
  const s = `sint-${i}`;
  writeLines(join(claude, "p", `${s}.jsonl`), [userRow(s, "2026-12-10T10:00:00.000Z", "pedido"), asstRow(s, "2026-12-10T10:00:01.000Z", `m${i}`, "claude-sonnet-5-5", 100, 20)]);
}

/** Laço com prazo: nada de espera cega. */
async function ate(o: string, vale: () => boolean | Promise<boolean>, prazo = 15_000) {
  const fim = Date.now() + prazo;
  while (!(await vale())) {
    if (Date.now() > fim) throw new Error(`não chegou: ${o}\n${server.logs()}`);
    await sleep(100);
  }
}

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  claude = join(dir, "claude");
  for (let i = 0; i < SESSOES; i++) sessao(i);
  // a aba Desempenho lê o arquivo de fatos da Factory: aqui, uma pasta vazia
  server = await startServer(cfg, { env: { FABRICA_DESEMPENHO_DIR: dir } });
  // a primeira leitura é conferida no banco: pedir uma rota pesada abriria a linha antes da hora
  const banco = new DatabaseSync(server.dbPath, { readOnly: true });
  try {
    await ate("primeira leitura", () => (banco.prepare("SELECT COUNT(*) AS n FROM usage").get() as { n: number }).n >= SESSOES);
  } finally {
    banco.close();
  }
}, 40_000);
afterAll(() => server?.stop());

test("com uma gravação em curso, as contas pesadas respondem e a linha não cai; solta, o servidor segue lendo", async () => {
  const banco = new DatabaseSync(server.dbPath);
  banco.exec("PRAGMA busy_timeout = 10000");
  banco.exec("BEGIN IMMEDIATE");
  try {
    const inicio = Date.now();
    const respostas = await Promise.all(PESADAS.map(async (url) => ({ url, status: (await get(server.port, url)).status, ms: Date.now() - inicio })));
    expect(server.logs(), "a linha caiu com a gravação segura").not.toContain(FALHOU);
    for (const r of respostas) {
      expect(r.status, r.url).toBe(200);
      expect(r.ms, `${r.url}: ms com a gravação segura`).toBeLessThan(4_000);
    }
  } finally {
    banco.exec("ROLLBACK");
    banco.close();
  }
  // a conexão que só lê enxerga o que for gravado depois
  sessao(SESSOES);
  await ate("a conversa nova na conta pesada", async () => (await server.json("/api/runs?limit=1")).all === SESSOES + 1);
  expect(server.logs()).not.toContain(FALHOU);
}, 45_000);
