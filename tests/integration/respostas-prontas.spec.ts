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

/** As dez contas que o servidor aquece ao ligar (a ordem é a de runtime.ts): a de Traces é a tabela da lista, e a Agile entra com /api/agile e /api/agile/trabalho. */
const OITO = ["/api/dashboard?periodo=semana", "/api/traces", "/api/quadro?periodo=semana", "/api/finops?period=mes", "/api/runs?limit=50", "/api/factories?periodo=mes", "/api/desempenho?periodo=mes", "/api/agile", "/api/agile/trabalho", "/api/tokenomics"];

let server: Awaited<ReturnType<typeof startServer>>;
let claude: string;
let ligadoEm = 0;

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
  ligadoEm = Date.now();
  const fim = Date.now() + 90_000;
  while (Date.now() < fim && (await server.json("/api/runs?limit=1")).all < SESSOES) await sleep(300);
  // sem mudança pendente no banco: os casos abaixo medem só o caminho da resposta
  await sleep(1_500);
}, 120_000);
afterAll(() => server?.stop());

describe("respostas prontas", () => {
  // tem de ser o primeiro: as dez abas ainda não podem ter sido pedidas
  // as dez abas abertas juntas, como o dono abre o site: cada uma tem de sair em até 2 s
  test("RI-6 sessenta segundos depois de ligar, as dez abas pedidas juntas respondem cada uma em até 2 s, sem pedido anterior", async () => {
    await sleep(Math.max(0, ligadoEm + 60_000 - Date.now()));
    const feitas = await Promise.all(
      OITO.map(async (url) => {
        const t0 = Date.now();
        const r = await get(server.port, url);
        return { url, status: r.status, demorou: Date.now() - t0 };
      }),
    );
    for (const f of feitas) {
      expect(f.status, f.url).toBe(200);
      expect(f.demorou, `${f.url}: ${f.demorou} ms`).toBeLessThanOrEqual(2_000);
    }
  }, 120_000);

  // a mesma chave para qualquer host: o pedido por `localhost` acha a resposta guardada do `127.0.0.1`
  test("RI-7 o mesmo caminho por outro host recebe a mesma resposta guardada", async () => {
    const url = "/api/runs?limit=50";
    const a = await get(server.port, url);
    const b = await get(server.port, url, { host: `localhost:${server.port}` });
    expect(b.status).toBe(200);
    expect(b.headers["x-dados-de"], "hora da resposta por outro host").toBe(a.headers["x-dados-de"]);
  }, 60_000);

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

  // a aba Agile sai da fila da hora, como Desempenho: a resposta é a dos números prontos, em até 1 s, mesmo com o banco mudando
  test("RI-8 /api/agile responde na hora: 200, com x-dados-de, em até 1 s", async () => {
    const t0 = Date.now();
    const r = await get(server.port, "/api/agile");
    const demorou = Date.now() - t0;
    expect(r.status).toBe(200);
    expect(demorou, `${demorou} ms`).toBeLessThanOrEqual(1_000);
    expect(Date.parse(r.headers["x-dados-de"] ?? ""), "x-dados-de").toBeGreaterThan(0);
  }, 60_000);

  test("A-1/A-2 duas chaves válidas do quadro expõem métricas opcionais da máquina", async () => {
    const a = await get(server.port, "/api/quadro?periodo=semana");
    const b = await get(server.port, "/api/quadro?periodo=mes");
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    const maquina = (JSON.parse(b.body) as any).maquina;
    expect(maquina).toBeDefined();
    expect(Object.keys(maquina).every((k) => ["cpuPct", "ramPct", "ramTotalGb"].includes(k))).toBe(true);
    if (process.platform === "linux") {
      expect(maquina.ramPct).toBeTypeOf("number");
      expect(maquina.ramTotalGb).toBeTypeOf("number");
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
