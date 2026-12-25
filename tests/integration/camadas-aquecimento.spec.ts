// T-20261222-camadas-seis-rapido (B-2 e B-3): ao ligar, o aquecimento calcula o nível tudo e cada f<id> em semana e mes;
// a rota responde na hora o que já foi calculado. Servidor de verdade (`npm run build` antes). Sete factories e sessões inventadas.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer } from "./server";

const FABRICAS = ["padaria", "horta", "oficina", "biblioteca", "cafe", "estufa", "ponte"];
const ROTA = "/api/tokenomics/camadas";
/** O aquecimento começa 5 s depois de ligar e faz 17 contas, uma por vez; 40 s bastam para esta cena pequena. */
const AQUECER_MS = 40_000;
const SESSOES = 14;
const dia = (n: number) => String(n).padStart(2, "0");

let server: Awaited<ReturnType<typeof startServer>>;
let claude: string;

/** Uma conversa fictícia de 30 linhas (como em respostas-prontas.spec.ts). */
function sessao(i: number) {
  const s = `camadas-${i}`;
  const linhas: any[] = [];
  for (let n = 0; n < 15; n++) {
    const ts = `2026-12-${dia(1 + (i % 10))}T10:${dia(n)}:00.000Z`;
    linhas.push(userRow(s, ts, `pedido ${n}`, n), asstRow(s, ts, `c${i}_${n}`, "claude-sonnet-5-5", 100 + n, 20 + n));
  }
  writeLines(join(claude, `p${i % 6}`, `${s}.jsonl`), linhas);
}

const pede = (periodo: string, camada: string) => `${ROTA}?periodo=${periodo}&camada=${camada}`;

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  claude = join(dir, "claude");
  mkdirSync(claude, { recursive: true });
  for (let i = 0; i < SESSOES; i++) sessao(i);
  const fabricas = join(dir, "factories.yaml");
  writeFileSync(fabricas, FABRICAS.map((id) => `- id: ${id}\n  nome: Fabrica ${id}\n  resumo: inventada\n  repos:\n    - repo-${id}\n`).join(""));
  server = await startServer(cfg, { env: { OBS_FACTORIES: fabricas } });
  const ligadoEm = Date.now();
  // nenhum pedido de nível f<id> antes do fim da espera: o teste só mede o que o aquecimento fez sozinho
  await sleep(Math.max(0, ligadoEm + AQUECER_MS - Date.now()));
}, 150_000);
afterAll(() => server?.stop());

describe("camadas: aquecimento e resposta na hora (B-2, B-3)", () => {
  // B-3: cada factory declarada, em semana e em mes, nunca pedida antes, sai com a hora de antes do pedido (veio do aquecimento)
  test("CS-1 (B-3): cada factory declarada, em semana e em mes, responde com uma hora anterior ao pedido", async () => {
    for (const id of FABRICAS) {
      for (const periodo of ["semana", "mes"]) {
        const t0 = Date.now();
        const r = await get(server.port, pede(periodo, `f${id}`));
        expect(r.status, `${periodo} f${id}`).toBe(200);
        expect(Date.parse(r.headers["x-dados-de"] ?? ""), `${periodo} f${id}: ${r.headers["x-dados-de"]}`).toBeLessThan(t0);
      }
    }
  }, 120_000);

  // controle: um intervalo que o aquecimento não faz sai com a hora do próprio pedido; assim o teste acima mede o aquecimento
  test("CS-2 (controle): um intervalo que não é aquecido sai com a hora do próprio pedido", async () => {
    const t0 = Date.now();
    const r = await get(server.port, `${ROTA}?periodo=intervalo&camada=fpadaria&from=2026-12-01&to=2026-12-25`);
    expect(r.status).toBe(200);
    expect(Date.parse(r.headers["x-dados-de"] ?? ""), `x-dados-de = ${r.headers["x-dados-de"]}`).toBeGreaterThanOrEqual(t0);
  }, 60_000);

  // B-2: o nível tudo já calculado sai da fila da hora: em até 500 ms e com a hora de antes do pedido
  test("CS-3 (B-2): o nível tudo da semana, já calculado, responde em até 500 ms com uma hora anterior ao pedido", async () => {
    const t0 = Date.now();
    const r = await get(server.port, pede("semana", "tudo"));
    const demorou = Date.now() - t0;
    expect(r.status).toBe(200);
    expect(demorou, `${demorou} ms`).toBeLessThanOrEqual(500);
    expect(Date.parse(r.headers["x-dados-de"] ?? ""), `x-dados-de = ${r.headers["x-dados-de"]}`).toBeLessThan(t0);
  }, 60_000);

  // B-2 com o banco mudado: a resposta guardada sai na hora, sem esperar a conta nova (a fila da hora não espera a versão).
  // Não se exige a mesma hora: um pedido anterior pode ter mandado refazer a conta ao fundo
  test("CS-4 (B-2): com o banco mudado depois do aquecimento, o nível tudo sai na hora com uma resposta já guardada", async () => {
    const quantas = (await server.json("/api/runs?limit=1")).all;
    sessao(SESSOES);
    const fim = Date.now() + 30_000;
    while (Date.now() < fim && (await server.json("/api/runs?limit=1")).all === quantas) await sleep(300);
    expect((await server.json("/api/runs?limit=1")).all, "a sessão nova entrou no banco").toBe(quantas + 1);
    const t0 = Date.now();
    const r = await get(server.port, pede("semana", "tudo"));
    const demorou = Date.now() - t0;
    expect(r.status).toBe(200);
    expect(demorou, `${demorou} ms`).toBeLessThanOrEqual(500);
    expect(Date.parse(r.headers["x-dados-de"] ?? ""), "calculada antes do pedido").toBeLessThan(t0);
  }, 90_000);
});
