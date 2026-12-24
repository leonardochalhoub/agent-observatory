// Rota da spec (folha spec-lida): o servidor de verdade lê o registro em FACTORY_SPECS_DIR. Specs e tarefas INVENTADAS.
// `npm run build` antes: esta suíte usa o .next compilado.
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
  srv = await startServer(config(dir), { env: { FACTORY_SPECS_DIR: registro } });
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
});
