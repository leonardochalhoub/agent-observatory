// F38 respostas-prontas: as contas das telas pesadas rodam numa linha à parte, uma por vez, e não se repetem à toa.
// O servidor é o de verdade (`npm run build` antes), porque é nele que essa linha existe. Dados 100% fictícios.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer, stream } from "./server";

/** Um endereço de cada rota que faz conta grande. */
const PESADAS = [
  "/api/dashboard?periodo=semana",
  "/api/quadro?periodo=semana",
  "/api/factories?periodo=mes",
  "/api/tarefas",
  "/api/runs?limit=50",
  "/api/traces?periodo=mes",
  "/api/finops?period=mes",
  "/api/caminho?run=1",
];
const SESSOES = 300;
const dia = (n: number) => String(n).padStart(2, "0");

let server: Awaited<ReturnType<typeof startServer>>;
let claude: string;

/** Uma conversa fictícia de 60 linhas, espalhadas pelos dias de dezembro. */
function sessao(i: number) {
  const s = `sint-${i}`;
  const linhas: any[] = [];
  for (let n = 0; n < 30; n++) {
    const ts = `2026-12-${dia(1 + (i % 10))}T10:${dia(n)}:00.000Z`;
    linhas.push(userRow(s, ts, `pedido ${n}`, n), asstRow(s, ts, `m${i}_${n}`, "claude-sonnet-5-5", 100 + n, 20 + n));
  }
  writeLines(join(claude, `p${i % 6}`, `${s}.jsonl`), linhas);
}

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  claude = join(dir, "claude");
  mkdirSync(claude, { recursive: true });
  for (let i = 0; i < SESSOES; i++) sessao(i);
  server = await startServer(cfg);
  const fim = Date.now() + 90_000;
  while (Date.now() < fim && (await server.json("/api/runs?limit=1")).all < SESSOES) await sleep(300);
  // sem mudança pendente no banco: os casos abaixo medem só o caminho da resposta
  await sleep(1_500);
}, 120_000);
afterAll(() => server?.stop());

describe("respostas prontas", () => {
  test("RI-1 as oito respostas pesadas dizem de que hora são os números", async () => {
    for (const url of PESADAS) {
      const r = await get(server.port, url);
      expect(r.status, url).toBe(200);
      const hora = Date.parse(r.headers["x-dados-de"] ?? "");
      expect(hora, `${url}: x-dados-de = ${r.headers["x-dados-de"]}`).toBeGreaterThan(Date.now() - 30_000);
      expect(hora, url).toBeLessThanOrEqual(Date.now());
      expect(JSON.parse(r.body), url).toBeTypeOf("object");
    }
  }, 60_000);

  test("RI-2 sem mudança no banco, o mesmo pedido não refaz a conta", async () => {
    const url = "/api/finops?period=semana";
    const [a, b, c] = [await get(server.port, url), await get(server.port, url), await get(server.port, url)];
    expect(a.headers["x-dados-de"], "a primeira diz a hora").toBeTruthy();
    expect([b.headers["x-dados-de"], c.headers["x-dados-de"]]).toEqual([a.headers["x-dados-de"], a.headers["x-dados-de"]]);
    expect([b.body, c.body]).toEqual([a.body, a.body]);
  }, 60_000);

  test("RI-3 com 24 contas diferentes na fila, a página abre antes de metade delas ficar pronta", async () => {
    let prontas = 0;
    const contas = Array.from({ length: 24 }, (_, i) =>
      get(server.port, `/api/finops?period=intervalo&from=2026-11-${dia(1 + i)}&to=2026-12-12`).then((r) => {
        expect(r.status).toBe(200);
        prontas++;
      }),
    );
    await sleep(40);
    const pagina = await get(server.port, "/");
    const jaProntas = prontas;
    await Promise.all(contas);
    expect(pagina.status).toBe(200);
    expect(jaProntas, "contas que terminaram antes de a página abrir").toBeLessThan(12);
  }, 90_000);

  test("RI-4 quem pede por causa do aviso de mudança recebe o número novo", async () => {
    const url = "/api/runs?limit=50";
    const antes = (await server.json(url)).all;
    expect(antes).toBe(SESSOES);
    const canal = stream(server.port);
    try {
      const fim = Date.now() + 25_000;
      let [vistos, agora] = [0, antes];
      sessao(SESSOES);
      while (Date.now() < fim && agora === antes) {
        const avisos = canal.text().split("event: change").length - 1;
        if (avisos > vistos) {
          vistos = avisos;
          agora = (await server.json(url)).all;
        }
        await sleep(20);
      }
      expect(vistos, "avisos de mudança").toBeGreaterThan(0);
      expect(agora).toBe(antes + 1);
    } finally {
      canal.close();
    }
  }, 60_000);

  test("RI-5 pedido inválido continua 400, na hora e sem conta", async () => {
    for (const url of ["/api/dashboard?periodo=x", "/api/quadro?periodo=x", "/api/factories?periodo=x", "/api/runs?limit=abc", "/api/traces?periodo=x", "/api/finops?period=x", "/api/caminho"]) {
      const r = await get(server.port, url);
      expect(r.status, url).toBe(400);
      expect(r.headers["x-dados-de"], url).toBeUndefined();
    }
  }, 30_000);
});
