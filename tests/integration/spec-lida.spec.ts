// Rota da spec (folha spec-lida): o servidor de verdade lê o registro em FACTORY_SPECS_DIR. Specs e tarefas INVENTADAS.
// `npm run build` antes: esta suíte usa o .next compilado.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config, tmp } from "../unit/helpers";
import { gravaSpec, specTexto } from "../unit/spec-fixture";
import { startServer } from "./server";

let srv: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  const dir = tmp();
  const registro = join(dir, "specs");
  gravaSpec(registro, 9101, 1, specTexto({ tarefa: 9101, versao: 1 }));
  gravaSpec(registro, 9101, 2, specTexto({ tarefa: 9101, versao: 2, titulo: "Versão dois inventada" }));
  gravaSpec(registro, 9111, 1, specTexto({ tarefa: 9111, titulo: "<script>alert(1)</script>" }));
  gravaSpec(registro, 9112, 1, Buffer.from([0xff, 0xfe, 0x41, 0x0a]));
  gravaSpec(registro, 9113, 1, "<!-- formato: livre -->\n# Antiga inventada\n\nTexto antigo.\n");
  // D8: a tarefa 9102 tem o valor do dono (5, na escala atual) no painel; as outras não têm. A 9114 é livre e leva a linha "Pontos".
  gravaSpec(registro, 9102, 1, specTexto({ tarefa: 9102, pontos: 3 }));
  gravaSpec(registro, 9114, 1, "<!-- formato: livre -->\n# Livre inventada com pontos\n\n- **Pontos:** 7\n\nTexto livre inventado.\n");
  const agile = join(dir, "agile");
  mkdirSync(agile);
  writeFileSync(join(agile, "painel.jsonl"), JSON.stringify({ v: 1, id: "00000000-0000-4000-8000-000000000301", em: "2026-12-24T17:30:00.000Z", quem: "dono", tipo: "pontos", tarefa: 9102, valor: 5, escala: "fib", antes: null, depois: 5 }) + "\n");
  srv = await startServer(config(dir), { env: { FACTORY_SPECS_DIR: registro, OBS_AGILE: agile } });
}, 120_000);

afterAll(async () => {
  await srv?.stop();
});

/** o 404 do Next (rota que não existe) também é 404: a prova é o JSON `erro` que só a rota devolve */
const erroDe = async (path: string) => {
  const r = await srv.get(path);
  return { status: r.status, erro: r.headers["content-type"]?.includes("json") ? JSON.parse(r.body).erro : null };
};

describe("GET /api/tarefas/<n>/spec", () => {
  test("I-1 200 com a última versão e a lista de versões", async () => {
    const r = await srv.json("/api/tarefas/9101/spec");
    expect(r).toMatchObject({ tipo: "spec", versao: 2, ficha: { tarefa: 9101 } });
    expect(r.versoes.map((v: any) => v.n)).toEqual([1, 2]);
  });

  test("I-2 ?versao= escolhe a versão; versão que não existe dá 404", async () => {
    const v1 = await srv.json("/api/tarefas/9101/spec?versao=1");
    expect(v1.versao).toBe(1);
    expect(await erroDe("/api/tarefas/9101/spec?versao=7")).toEqual({ status: 404, erro: "nao_encontrada" });
  });

  test("I-3 n ou versao fora de dígitos (até nove) dá 400", async () => {
    for (const p of ["/api/tarefas/abc/spec", "/api/tarefas/9101x/spec", "/api/tarefas/9101/spec?versao=1x", "/api/tarefas/9101/spec?versao=1234567890", "/api/tarefas/..%2F..%2Fetc/spec"]) {
      expect(await erroDe(p), p).toEqual({ status: 400, erro: "parâmetro inválido" });
    }
  });

  test("I-4 tarefa desconhecida dá 404", async () => {
    expect(await erroDe("/api/tarefas/9199/spec")).toEqual({ status: 404, erro: "nao_encontrada" });
  });

  test("I-5 o texto da spec sai como texto: <script> no título não vira HTML nem some", async () => {
    const r = await srv.json("/api/tarefas/9111/spec");
    expect(r.ficha.titulo).toBe("<script>alert(1)</script>");
  });

  test("I-6 arquivo que não é UTF-8 dá 503 com o motivo, e a rota segue respondendo", async () => {
    const ruim = await srv.get("/api/tarefas/9112/spec");
    expect(ruim.status).toBe(503);
    expect(JSON.parse(ruim.body)).toEqual({ erro: "nao_consegui_ler" });
    expect((await srv.get("/api/tarefas/9101/spec")).status).toBe(200);
  });

  test("I-7 spec antiga aparece como livre, sem o cabeçalho", async () => {
    const r = await srv.json("/api/tarefas/9113/spec");
    expect(r).toMatchObject({ tipo: "livre", versao: 1 });
    expect(JSON.stringify(r)).not.toContain("formato: livre");
  });

  test("I-8 D8: sem o valor do dono, o JSON cru não leva o nosso ponto (ficha.pontos null, sem a linha); a spec pequena (2 pontos) segue 'spec', com as seções que ela pede", async () => {
    // a 9101 tem 2 pontos na ficha: o servidor decide a seção obrigatória com esse 2 antes de esconder (tipo 'spec', não 'livre' nem 503)
    const cru = (await srv.get("/api/tarefas/9101/spec")).body;
    expect(JSON.parse(cru)).toMatchObject({ tipo: "spec", ficha: { tarefa: 9101, pontos: null, titulo: "Pedido inventado para o teste" } });
    expect(cru, "o número da ficha não está no JSON").not.toContain('"pontos":2');
    expect(cru).not.toContain("**Pontos:**");
  });

  test("I-9 D8: com o valor do dono (painel de teste), a rota segue como hoje: o número da ficha vai ao JSON", async () => {
    // 9102: a ficha diz 3 pontos; o dono deu 5. A resposta traz o 3 da ficha, como antes.
    const cru = (await srv.get("/api/tarefas/9102/spec")).body;
    expect(JSON.parse(cru)).toMatchObject({ tipo: "spec", ficha: { tarefa: 9102, pontos: 3 } });
    expect(cru).toContain('"pontos":3');
  });

  test("I-10 D8: spec livre sem o valor do dono não leva a linha 'Pontos' no texto; o resto do texto fica", async () => {
    // 9114 é livre e tem '- **Pontos:** 7' no meio do texto
    const cru = (await srv.get("/api/tarefas/9114/spec")).body;
    expect(JSON.parse(cru)).toMatchObject({ tipo: "livre", versao: 1 });
    expect(cru, "a linha e o número 7 da ficha saem").not.toContain("Pontos:");
    expect(cru).toContain("Texto livre inventado.");
  });
});
