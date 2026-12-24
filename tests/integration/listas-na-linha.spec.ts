// Folha listas-na-linha, LN-4: a lista de /api/finops/tarefas sai pela linha à parte (com x-dados-de) e não trava o site.
// Precisa do servidor compilado (npm run build antes). Dados 100% fictícios: 300 sessões, no molde de respostas-prontas.
// Na base, a falha prevista é "expected NaN to be greater than 0" em x-dados-de (a resposta não sai pela linha, então não tem a hora).
// NÃO RODADO: precisa do servidor compilado (npm run build), que não foi feito nesta folha. Confirmar na eval_2.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer } from "./server";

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
  // sem mudança pendente no banco: o caso abaixo mede só o caminho da resposta
  await sleep(1_500);
}, 120_000);
afterAll(() => server?.stop());

test("LN-4: a lista responde 200 com x-dados-de, e uma rota leve responde em até 1 s enquanto a lista é calculada", async () => {
  // a lista pedida sem nada guardado: a conta roda na linha à parte
  const lista = get(server.port, "/api/finops/tarefas?period=mes&medida=tempo");
  await sleep(20);
  // a rota leve: medida que não existe, responde 400 antes de qualquer conta
  const t0 = Date.now();
  const leve = await get(server.port, "/api/finops/tarefas?period=mes&medida=nada");
  const demorou = Date.now() - t0;
  expect(leve.status).toBe(400);
  expect(demorou, `rota leve: ${demorou} ms`).toBeLessThanOrEqual(1_000);
  const r = await lista;
  expect(r.status).toBe(200);
  expect(Date.parse(r.headers["x-dados-de"] ?? ""), `x-dados-de = ${r.headers["x-dados-de"]}`).toBeGreaterThan(0);
  expect(Array.isArray(JSON.parse(r.body).linhas)).toBe(true);
}, 120_000);
